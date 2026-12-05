import { createClient } from "npm:@supabase/supabase-js@2.58.0";
import { verifyUser, unauthorizedResponse } from "../_shared/auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const auth = await verifyUser(req);
  if (!auth.user) return unauthorizedResponse(corsHeaders, auth.error);

  try {
    const { email_id, cta_url, email_subject } = await req.json();

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY")!;
    const firecrawlKey = Deno.env.get("EBOOK_FIRECRAWL_API_KEY");
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify email_id ownership via competitor relationship
    const { data: ownEmail, error: ownErr } = await supabase
      .from("competitor_emails")
      .select("id, competitors!inner(user_id)")
      .eq("id", email_id)
      .single();
    if (ownErr || !ownEmail || (ownEmail as any).competitors?.user_id !== auth.user.id) {
      return unauthorizedResponse(corsHeaders, "Forbidden");
    }


    if (!firecrawlKey) {
      console.log("Firecrawl API key not configured, skipping landing page analysis");
      return new Response(
        JSON.stringify({ success: false, message: "Firecrawl not configured" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`🔗 Scraping landing page: ${cta_url}`);
    
    // Scrape the landing page
    const scrapeResponse = await fetch('https://api.firecrawl.dev/v1/scrape', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${firecrawlKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url: cta_url,
        formats: ['markdown', 'html'],
      }),
    });

    if (!scrapeResponse.ok) {
      const errorText = await scrapeResponse.text();
      console.error("Firecrawl error:", scrapeResponse.status, errorText);
      throw new Error(`Failed to scrape landing page: ${scrapeResponse.status}`);
    }

    const scrapeData = await scrapeResponse.json();
    const landingPageContent = scrapeData.data?.markdown || scrapeData.data?.content || '';
    const htmlContent = scrapeData.data?.html || '';
    
    if (!landingPageContent) {
      throw new Error("No content extracted from landing page");
    }

    // Analyze the landing page
    const lpAnalysisPrompt = `Analyze this landing page in the context of the email that linked to it.

EMAIL SUBJECT: ${email_subject}
EMAIL CTA URL: ${cta_url}

LANDING PAGE CONTENT:
${landingPageContent.substring(0, 10000)} 

Return ONLY a valid JSON object with this structure:
{
  "page_title": "extracted title",
  "headline": "main headline text",
  "subheadline": "subheadline or subtitle if present",
  "offer_details": {
    "main_offer": "description of the offer",
    "price": "price if mentioned or null",
    "guarantee": "money-back guarantee text if present",
    "bonuses": ["list of bonuses mentioned"]
  },
  "page_structure": {
    "sections": ["section names in order"],
    "has_video": true/false,
    "has_testimonials": true/false,
    "has_pricing_table": true/false
  },
  "cta_buttons": ["text of all CTA buttons found"],
  "messaging_consistency_score": 0-100,
  "consistency_notes": "how well the landing page messaging matches the email"
}`;

    const lpResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${lovableApiKey}`,
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [{ role: "user", content: lpAnalysisPrompt }],
      }),
    });

    if (!lpResponse.ok) {
      const errorText = await lpResponse.text();
      console.error("Lovable AI error:", lpResponse.status, errorText);
      
      if (lpResponse.status === 429) {
        throw new Error("Rate limit exceeded. Please try again later.");
      }
      if (lpResponse.status === 402) {
        throw new Error("AI usage limit reached. Please add credits to continue.");
      }
      
      throw new Error("Landing page AI analysis failed");
    }

    const lpData = await lpResponse.json();
    let lpAnalysisText = lpData.choices[0].message.content
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();
    
    const lpAnalysis = JSON.parse(lpAnalysisText);

    // Extract images from scraped content
    const lpImages = scrapeData.data?.metadata?.images || [];

    // Save landing page analysis
    const { error: insertError } = await supabase
      .from("landing_page_analysis")
      .insert({
        email_id,
        cta_url,
        page_title: lpAnalysis.page_title,
        headline: lpAnalysis.headline,
        subheadline: lpAnalysis.subheadline,
        offer_details: lpAnalysis.offer_details,
        page_structure: lpAnalysis.page_structure,
        cta_buttons: lpAnalysis.cta_buttons,
        messaging_consistency_score: lpAnalysis.messaging_consistency_score,
        scraped_content: landingPageContent.substring(0, 50000),
        html_content: htmlContent.substring(0, 100000),
        images_found: lpImages,
      });

    if (insertError) throw insertError;

    console.log(`✅ Landing page analyzed: ${cta_url}`);

    return new Response(
      JSON.stringify({ success: true, analysis: lpAnalysis }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Landing page analysis error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
