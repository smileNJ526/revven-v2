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

    const body = await req.text();

    let payload: any;
    try {
      const wh = new Webhook(signingSecret);
      payload = wh.verify(body, {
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

    const {
      to_email,
      from_email,
      from_name,
      subject,
      html_body,
      text_body,
      received_date,
    } = payload;

    console.log("Received email webhook:", { to_email, from_email, subject });

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Extract user ID from email (format: user-{uuid}@revven.app)
    const emailMatch = to_email.match(/user-([a-f0-9-]+)@/);
    if (!emailMatch) {
      console.error("Invalid email format:", to_email);
      return new Response(
        JSON.stringify({ error: "Invalid email format" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const userId = emailMatch[1];
    console.log("Extracted user ID:", userId);

    // Verify user exists and has email coaching enabled
    const { data: settings, error: settingsError } = await supabase
      .from("user_comparison_settings")
      .select("*")
      .eq("user_id", userId)
      .single();

    if (settingsError || !settings) {
      console.error("User settings not found:", settingsError);
      return new Response(
        JSON.stringify({ error: "Email coaching not enabled for this user" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Calculate basic metrics
    const wordCount = text_body.split(/\s+/).length;
    const sendDate = new Date(received_date);

    // Save email to my_emails table
    const { data: email, error: emailError } = await supabase
      .from("my_emails")
      .insert({
        user_id: userId,
        subject_line: subject,
        from_email,
        from_name: from_name || from_email,
        send_datetime: sendDate.toISOString(),
        html_body,
        plain_text_body: text_body,
        word_count: wordCount,
        is_analyzed: false,
      })
      .select()
      .single();

    if (emailError) {
      console.error("Error saving email:", emailError);
      throw emailError;
    }

    console.log("Email saved with ID:", email.id);

    // Trigger AI analysis
    const { error: analysisError } = await supabase.functions.invoke("analyze-my-email", {
      body: { myEmailId: email.id },
    });

    if (analysisError) {
      console.error("Error triggering analysis:", analysisError);
    } else {
      console.log("Analysis triggered successfully");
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
