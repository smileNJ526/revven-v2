import { createClient } from "npm:@supabase/supabase-js@2.58.0";
import { verifyUser, unauthorizedResponse } from "../_shared/auth.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const auth = await verifyUser(req);
  if (!auth.user) return unauthorizedResponse(corsHeaders, auth.error);

  try {
    const { competitor_id } = await req.json();

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Verify competitor ownership
    const { data: comp, error: compErr } = await supabase
      .from('competitors')
      .select('id')
      .eq('id', competitor_id)
      .eq('user_id', auth.user.id)
      .single();
    if (compErr || !comp) {
      return unauthorizedResponse(corsHeaders, "Forbidden");
    }

    // Get all emails for this competitor
    const { data: emails, error: emailsError } = await supabase
      .from('competitor_emails')
      .select('send_datetime, day_of_week, time_of_day')
      .eq('competitor_id', competitor_id)
      .order('send_datetime', { ascending: true });

    if (emailsError) throw emailsError;

    if (!emails || emails.length < 2) {
      return new Response(
        JSON.stringify({ error: 'Need at least 2 emails to calculate patterns' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Calculate frequency
    const firstDate = new Date(emails[0].send_datetime);
    const lastDate = new Date(emails[emails.length - 1].send_datetime);
    const daysDiff = (lastDate.getTime() - firstDate.getTime()) / (1000 * 60 * 60 * 24);
    
    // Need at least 7 days of data for meaningful weekly average
    let avg_emails_per_week: number;
    if (daysDiff < 7) {
      // For less than a week, use actual count as estimate
      avg_emails_per_week = emails.length;
    } else {
      const weeksDiff = daysDiff / 7;
      avg_emails_per_week = Math.round((emails.length / weeksDiff) * 10) / 10;
    }

    // Day of week analysis
    const dayCount: Record<string, number> = {};
    emails.forEach(email => {
      const day = email.day_of_week;
      if (day) {
        dayCount[day] = (dayCount[day] || 0) + 1;
      }
    });
    const most_common_send_day = Object.entries(dayCount)
      .sort((a, b) => b[1] - a[1])[0]?.[0] || null;

    // Time of day analysis
    const timeCount: Record<string, number> = {};
    emails.forEach(email => {
      const time = email.time_of_day;
      if (time) {
        const hour = time.split(':')[0];
        timeCount[hour] = (timeCount[hour] || 0) + 1;
      }
    });
    const most_common_hour = Object.entries(timeCount)
      .sort((a, b) => b[1] - a[1])[0]?.[0];
    const most_common_send_time = most_common_hour ? `${most_common_hour}:00:00` : null;

    // Calculate day distribution
    const dayDistribution = Object.entries(dayCount)
      .sort((a, b) => {
        const dayOrder = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
        return dayOrder.indexOf(a[0]) - dayOrder.indexOf(b[0]);
      })
      .map(([day, count]) => ({
        day,
        count: count as number,
        percentage: Math.round((count as number) / emails.length * 100)
      }));

    // Calculate time distribution
    const timeDistribution = Object.entries(timeCount)
      .sort((a, b) => parseInt(a[0]) - parseInt(b[0]))
      .map(([hour, count]) => ({
        hour: parseInt(hour),
        time: `${hour}:00`,
        count: count as number,
        percentage: Math.round((count as number) / emails.length * 100)
      }));

    // Update competitor
    const { error: updateError } = await supabase
      .from('competitors')
      .update({
        avg_emails_per_week,
        most_common_send_day,
        most_common_send_time
      })
      .eq('id', competitor_id);

    if (updateError) throw updateError;

    return new Response(
      JSON.stringify({
        avg_emails_per_week,
        most_common_send_day,
        most_common_send_time,
        day_distribution: dayDistribution,
        time_distribution: timeDistribution,
        total_emails: emails.length,
        date_range: {
          first: firstDate.toISOString(),
          last: lastDate.toISOString()
        }
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});