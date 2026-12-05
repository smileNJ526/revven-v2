import { createClient } from "npm:@supabase/supabase-js@2.58.0";
import { Webhook } from "https://esm.sh/svix@1.24.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, svix-id, svix-timestamp, svix-signature, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const signingSecret = Deno.env.get("RESEND_SIGNING_SECRET");
    const svixId = req.headers.get("svix-id");
    const svixTimestamp = req.headers.get("svix-timestamp");
    const svixSignature = req.headers.get("svix-signature");

    if (!signingSecret || !svixId || !svixTimestamp || !svixSignature) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const rawBody = await req.text();
    let webhook: any;
    try {
      const wh = new Webhook(signingSecret);
      webhook = wh.verify(rawBody, {
        "svix-id": svixId,
        "svix-timestamp": svixTimestamp,
        "svix-signature": svixSignature,
      }) as any;
    } catch (err) {
      console.error("Svix signature verification failed:", err);
      return new Response(
        JSON.stringify({ error: "Invalid signature" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("Verified webhook:", webhook?.type);

    // Verify it's an email.received event
    if (webhook.type !== "email.received") {
      return new Response(
        JSON.stringify({ error: "Invalid webhook type" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { email_id, from, to, subject, created_at } = webhook.data;
    
    if (!email_id || !to || to.length === 0) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get full email content from Resend API
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    if (!resendApiKey) {
      throw new Error("RESEND_API_KEY not configured");
    }

    console.log("Fetching email content for:", email_id);

    const emailResponse = await fetch(`https://api.resend.com/emails/receiving/${email_id}`, {
      headers: {
        "Authorization": `Bearer ${resendApiKey}`,
      },
    });

    if (!emailResponse.ok) {
      const error = await emailResponse.text();
      console.error("Failed to fetch email content:", error);
      throw new Error(`Failed to fetch email content: ${error}`);
    }

    const emailData = await emailResponse.json();
    console.log("Retrieved email data:", JSON.stringify(emailData, null, 2));

    // Extract email details
    const to_email = to[0]; // First recipient
    const from_email = emailData.from || from;
    const from_name = from_email.split("<")[0].trim() || from_email;
    const html_body = emailData.html || "";
    const text_body = emailData.text || "";
    const received_date = created_at;

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Find competitor by monitoring email
    const { data: competitor, error: competitorError } = await supabase
      .from("competitors")
      .select("*")
      .eq("monitoring_email", to_email)
      .eq("is_active", true)
      .single();

    if (competitorError || !competitor) {
      return new Response(
        JSON.stringify({ error: "Competitor not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Calculate reading level (Flesch-Kincaid)
    const calculateReadingLevel = (text: string): number => {
      const sentences = text.split(/[.!?]+/).length;
      const words = text.split(/\s+/).length;
      const syllables = text.split(/\s+/).reduce((count, word) => {
        return count + countSyllables(word);
      }, 0);

      if (sentences === 0 || words === 0) return 0;

      const grade = 0.39 * (words / sentences) + 11.8 * (syllables / words) - 15.59;
      return Math.round(grade * 10) / 10;
    };

    const countSyllables = (word: string): number => {
      word = word.toLowerCase();
      if (word.length <= 3) return 1;
      word = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "");
      word = word.replace(/^y/, "");
      const matches = word.match(/[aeiouy]{1,2}/g);
      return matches ? matches.length : 1;
    };

    const wordCount = text_body.split(/\s+/).length;
    const readingLevel = calculateReadingLevel(text_body);
    const sendDate = new Date(received_date);

    // Check if this email was already ingested (deduplication)
    const { data: existingEmail } = await supabase
      .from("competitor_emails")
      .select("id")
      .eq("competitor_id", competitor.id)
      .eq("external_email_id", email_id)
      .maybeSingle();

    if (existingEmail) {
      console.log(`Email ${email_id} already exists, skipping duplicate`);
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: "Email already processed",
          email_id: existingEmail.id,
          duplicate: true
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Save email with external_email_id for future deduplication
    const { data: email, error: emailError } = await supabase
      .from("competitor_emails")
      .insert({
        competitor_id: competitor.id,
        external_email_id: email_id,
        subject_line: subject,
        preview_text: text_body.substring(0, 150),
        from_name,
        from_email,
        send_datetime: sendDate.toISOString(),
        day_of_week: sendDate.toLocaleDateString("en-US", { weekday: "long" }),
        time_of_day: sendDate.toTimeString().substring(0, 5),
        html_body,
        plain_text_body: text_body,
        word_count: wordCount,
        reading_level: readingLevel,
        is_analyzed: false,
      })
      .select()
      .single();

    if (emailError) throw emailError;

    // Update competitor stats
    const { error: updateError } = await supabase
      .from("competitors")
      .update({
        total_emails: competitor.total_emails + 1,
        last_email_date: sendDate.toISOString(),
        first_email_date: competitor.first_email_date || sendDate.toISOString(),
      })
      .eq("id", competitor.id);

    if (updateError) throw updateError;

    // Trigger AI analysis with retry logic
    try {
      const { error: analyzeError } = await supabase.functions.invoke("analyze-competitor-email", {
        body: { email_id: email.id },
      });
      
      if (analyzeError) {
        console.error("Analysis invocation failed:", analyzeError);
        // Mark email for retry
        await supabase
          .from("competitor_emails")
          .update({ is_analyzed: false })
          .eq("id", email.id);
      }
    } catch (analyzeError) {
      console.error("Failed to trigger analysis (will retry later):", analyzeError);
      // Email remains is_analyzed: false for auto-retry
    }

    return new Response(
      JSON.stringify({ success: true, email_id: email.id }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Email ingestion error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
