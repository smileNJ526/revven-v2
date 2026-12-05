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
    const { competitor_id } = await req.json();

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY")!;
    const firecrawlKey = Deno.env.get("EBOOK_FIRECRAWL_API_KEY");
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get competitor (owned by user)
    const { data: competitor, error: competitorError } = await supabase
      .from("competitors")
      .select("*")
      .eq("id", competitor_id)
      .eq("user_id", auth.user.id)
      .single();

    if (competitorError || !competitor || !competitor.website) {
      throw new Error("Competitor not found or has no website");
    }

    console.log(`🔍 Analyzing opt-in page: ${competitor.website}`);

    if (!firecrawlKey) {
      throw new Error("Firecrawl API key not configured");
    }

    // Scrape the opt-in page
    const scrapeResponse = await fetch('https://api.firecrawl.dev/v1/scrape', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${firecrawlKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url: competitor.website,
        formats: ['markdown', 'html'],
      }),
    });

    if (!scrapeResponse.ok) {
      throw new Error(`Failed to scrape page: ${scrapeResponse.statusText}`);
    }

    const scrapeData = await scrapeResponse.json();
    const pageContent = scrapeData.data?.markdown || scrapeData.data?.content || '';
    const htmlContent = scrapeData.data?.html || '';
    
    if (!pageContent) {
      throw new Error("Failed to extract page content");
    }

    // Analyze the opt-in page with AI
    const analysisPrompt = `Analyze this opt-in/landing page content. Focus on how it captures email signups.

COMPETITOR: ${competitor.name}
INDUSTRY: ${competitor.industry || 'Unknown'}
PAGE URL: ${competitor.website}

PAGE CONTENT:
${pageContent.substring(0, 15000)}

Return ONLY a valid JSON object with this structure:
{
  "page_title": "extracted page title",
  "headline": "main headline text",
  "subheadline": "subheadline or subtitle if present",
  "value_proposition": "the core value proposition or promise made to visitors",
  "form_fields": [
    {"type": "email|name|phone|other", "label": "field label", "required": true/false}
  ],
  "cta_buttons": ["text of all CTA buttons found"],
  "trust_elements": [
    {"type": "guarantee|security|privacy|certification", "text": "the trust element text"}
  ],
  "social_proof": [
    {"type": "testimonial|user_count|company_logos|rating|media_mention", "text": "the proof text"}
  ],
  "page_structure": {
    "has_video": true/false,
    "has_countdown_timer": true/false,
    "has_exit_intent_popup": true/false,
    "has_pricing": true/false,
    "number_of_sections": 0
  },
  "conversion_tactics": ["list of persuasion/conversion tactics used"],
  "design_notes": "brief notes on visual design and layout approach"
}`;

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${lovableApiKey}`,
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [{ role: "user", content: analysisPrompt }],
      }),
    });

    if (!aiResponse.ok) {
      throw new Error(`AI analysis failed: ${aiResponse.statusText}`);
    }

    const aiData = await aiResponse.json();
    let analysisText = aiData.choices[0].message.content
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();
    
    const analysis = JSON.parse(analysisText);

    // Extract images from scraped content
    const images = scrapeData.data?.metadata?.images || [];

    // Check if analysis already exists
    const { data: existingAnalysis } = await supabase
      .from("competitor_optin_page_analysis")
      .select("id")
      .eq("competitor_id", competitor_id)
      .maybeSingle();

    if (existingAnalysis) {
      // Update existing
      const { error: updateError } = await supabase
        .from("competitor_optin_page_analysis")
        .update({
          page_url: competitor.website,
          page_title: analysis.page_title,
          headline: analysis.headline,
          subheadline: analysis.subheadline,
          value_proposition: analysis.value_proposition,
          form_fields: analysis.form_fields,
          cta_buttons: analysis.cta_buttons,
          trust_elements: analysis.trust_elements,
          social_proof: analysis.social_proof,
          page_structure: analysis.page_structure,
          scraped_content: pageContent.substring(0, 50000),
          html_content: htmlContent.substring(0, 100000),
          images_found: images,
          analyzed_at: new Date().toISOString(),
        })
        .eq("competitor_id", competitor_id);

      if (updateError) throw updateError;
    } else {
      // Insert new
      const { error: insertError } = await supabase
        .from("competitor_optin_page_analysis")
        .insert({
          competitor_id: competitor_id,
          page_url: competitor.website,
          page_title: analysis.page_title,
          headline: analysis.headline,
          subheadline: analysis.subheadline,
          value_proposition: analysis.value_proposition,
          form_fields: analysis.form_fields,
          cta_buttons: analysis.cta_buttons,
          trust_elements: analysis.trust_elements,
          social_proof: analysis.social_proof,
          page_structure: analysis.page_structure,
          scraped_content: pageContent.substring(0, 50000),
          html_content: htmlContent.substring(0, 100000),
          images_found: images,
        });

      if (insertError) throw insertError;
    }

    console.log(`✅ Opt-in page analyzed successfully for ${competitor.name}`);

    return new Response(
      JSON.stringify({ success: true, analysis }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Opt-in page analysis error:", error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "Unknown error",
        success: false 
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
