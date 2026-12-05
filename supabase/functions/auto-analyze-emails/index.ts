import { createClient } from "npm:@supabase/supabase-js@2.58.0";
import { verifyUser } from "../_shared/auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Require authenticated user
  const __auth = await verifyUser(req);
  if (!__auth.user) {
    return new Response(JSON.stringify({ error: __auth.error || 'Unauthorized' }), {
      status: __auth.status || 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }


  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    console.log("🔍 Starting auto-analysis scan...");

    // Get unanalyzed emails (limit to 5 per run to avoid timeouts)
    const { data: unanalyzedEmails, error: emailsError } = await supabase
      .from("competitor_emails")
      .select("id, subject_line, competitor_id")
      .eq("is_analyzed", false)
      .order("send_datetime", { ascending: false })
      .limit(5);

    if (emailsError) {
      console.error("Error fetching emails:", emailsError);
      throw emailsError;
    }

    if (!unanalyzedEmails || unanalyzedEmails.length === 0) {
      console.log("✅ No unanalyzed emails found");
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: "No emails to analyze",
          processed: 0 
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`📧 Found ${unanalyzedEmails.length} unanalyzed emails`);

    // Process each email in the background
    const analysisPromises = unanalyzedEmails.map(async (email) => {
      try {
        console.log(`📊 Analyzing email: ${email.subject_line}`);
        
        const { error: invokeError } = await supabase.functions.invoke(
          'analyze-competitor-email',
          {
            body: { email_id: email.id }
          }
        );

        if (invokeError) {
          console.error(`❌ Failed to analyze ${email.id}:`, invokeError);
          return { id: email.id, success: false, error: invokeError.message };
        }

        console.log(`✅ Successfully analyzed: ${email.subject_line}`);
        return { id: email.id, success: true };
      } catch (error) {
        console.error(`❌ Error analyzing ${email.id}:`, error);
        return { 
          id: email.id, 
          success: false, 
          error: error instanceof Error ? error.message : 'Unknown error' 
        };
      }
    });

    // Wait for all analyses to complete (with timeout protection)
    const results = await Promise.allSettled(analysisPromises);
    
    const successful = results.filter(r => r.status === 'fulfilled' && r.value.success).length;
    const failed = results.length - successful;

    console.log(`✅ Auto-analysis complete: ${successful} successful, ${failed} failed`);

    return new Response(
      JSON.stringify({ 
        success: true,
        processed: unanalyzedEmails.length,
        successful,
        failed,
        results: results.map(r => r.status === 'fulfilled' ? r.value : { success: false, error: 'Promise rejected' })
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Auto-analysis error:", error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "Unknown error",
        success: false
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
