// Utility to refund a video credit when generation fails.
//
// Two credit sources are refunded differently:
//   - "monthly" (default): the failed generation consumed the recurring monthly
//     allowance, tracked as a `video_generation` usage_log. We delete that log
//     (undoing the usage) and write a `video_generation_refund` audit entry.
//   - "purchased": the failed generation consumed a durable purchased credit
//     (user_video_plans.video_credits). We still delete the stray
//     `video_generation` usage_log so it doesn't inflate monthly usage, but we
//     restore the balance via grant_video_credits instead of writing a monthly
//     refund entry (which would wrongly hand back a monthly credit).
//
// The source is read off the usage log the generation wrote, NOT from the
// caller: video generation is asynchronous, so almost every failure is detected
// later by the polling functions, which have no idea which bucket was spent.
// `options.creditSource` is only a fallback for logs written before generation
// started stamping it.
// deno-lint-ignore no-explicit-any
export async function refundVideoCredit(
  supabase: any,
  userId: string,
  reason: string,
  metadata?: Record<string, unknown>,
  options?: { creditSource?: "monthly" | "purchased" }
) {
  try {
    const requestId = metadata?.requestId as string | undefined;
    const taskId = metadata?.taskId as string | undefined;

    let recentUsage: any = null;

    // Strategy 1: Direct JSONB metadata match (most reliable)
    if (requestId) {
      const { data, error } = await supabase
        .from('usage_logs')
        .select('id, metadata')
        .eq('user_id', userId)
        .eq('feature_type', 'video_generation')
        .containedBy('metadata', {}) // dummy to chain
        .order('created_at', { ascending: false })
        .limit(20);

      // containedBy won't work for partial match, use textSearch approach instead
      // Fall through to JS matching
      if (!error && data) {
        recentUsage = data.find((log: any) => log.metadata?.requestId === requestId);
        if (recentUsage) {
          console.log(`Refund: matched usage log by requestId=${requestId}, log_id=${recentUsage.id}`);
        }
      }
    }

    if (!recentUsage && taskId) {
      const { data, error } = await supabase
        .from('usage_logs')
        .select('id, metadata')
        .eq('user_id', userId)
        .eq('feature_type', 'video_generation')
        .order('created_at', { ascending: false })
        .limit(20);

      if (!error && data) {
        recentUsage = data.find((log: any) => log.metadata?.taskId === taskId);
        if (recentUsage) {
          console.log(`Refund: matched usage log by taskId=${taskId}, log_id=${recentUsage.id}`);
        }
      }
    }

    // Strategy 2: Fallback to most recent video_generation log (last resort)
    // TECH DEBT: without a correlation id (requestId/taskId), this can delete the
    // wrong log if the same user has concurrent FAILED generations. Callers should
    // pass requestId/taskId in metadata. When next touched, thread the exact usage
    // log id through the generation catch paths to eliminate this ambiguity.
    if (!recentUsage) {
      console.log("Refund: no exact match found, falling back to most recent video_generation log");
      const { data, error } = await supabase
        .from('usage_logs')
        .select('id, metadata')
        .eq('user_id', userId)
        .eq('feature_type', 'video_generation')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) {
        console.error("Refund: failed to query usage_logs:", error.message);
        return false;
      }
      recentUsage = data;
    }

    if (!recentUsage) {
      console.log("Refund: no video usage log found for user", userId);
      return false;
    }

    // Check if this log was already refunded (prevent double refund)
    if (recentUsage.metadata?.refunded) {
      console.log("Refund: log already marked as refunded, skipping. log_id:", recentUsage.id);
      return false;
    }

    const loggedSource = recentUsage.metadata?.creditSource;
    const creditSource: "monthly" | "purchased" =
      loggedSource === "purchased" || loggedSource === "monthly"
        ? loggedSource
        : (options?.creditSource ?? "monthly");

    if (creditSource === "purchased") {
      // Restore the durable balance BEFORE deleting the usage log. If the grant
      // fails the log survives, so the credit is still recoverable; the reverse
      // order loses a paid credit outright when the RPC errors.
      const { error: grantError } = await supabase.rpc('grant_video_credits', {
        p_user_id: userId,
        p_credits: 1,
      });
      if (grantError) {
        console.error("Refund: failed to restore purchased credit:", grantError);
        return false;
      }
    }

    // Delete the usage log entry so the failed generation stops counting.
    const { error: deleteError } = await supabase
      .from('usage_logs')
      .delete()
      .eq('id', recentUsage.id);

    if (deleteError) {
      console.error("Refund: failed to delete usage log:", deleteError);
      return false;
    }

    console.log(`Refund: ${creditSource} credit refunded for user ${userId}. Reason: ${reason}. Log ID: ${recentUsage.id}`);

    if (creditSource === "purchased") {
      // Audit entry with a distinct feature_type so it never affects monthly counts.
      try {
        await supabase.from('usage_logs').insert({
          user_id: userId,
          feature_type: 'video_credit_refund',
          model_used: 'refund',
          input_tokens: 0,
          output_tokens: 0,
          total_tokens: 0,
          estimated_cost_usd: 0,
          metadata: {
            reason,
            refunded_log_id: recentUsage.id,
            original_metadata: recentUsage.metadata,
            requestId,
            taskId,
            ...metadata,
          }
        });
      } catch (auditErr) {
        console.log("Refund: could not log purchased-credit audit entry:", auditErr);
      }
      return true;
    }

    // Monthly refund: log the refund for audit + monthly accounting.
    try {
      await supabase.from('usage_logs').insert({
        user_id: userId,
        feature_type: 'video_generation_refund',
        model_used: 'refund',
        input_tokens: 0,
        output_tokens: 0,
        total_tokens: 0,
        estimated_cost_usd: 0,
        metadata: {
          reason,
          refunded_log_id: recentUsage.id,
          original_metadata: recentUsage.metadata,
          requestId,
          taskId,
          ...metadata
        }
      });
    } catch (auditErr) {
      console.log("Refund: could not log audit entry:", auditErr);
    }

    return true;
  } catch (e) {
    console.error("Refund: unexpected error:", e);
    return false;
  }
}
