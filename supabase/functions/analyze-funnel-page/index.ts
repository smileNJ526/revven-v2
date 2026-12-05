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
    const { funnel_page_id } = await req.json();

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY")!;
    const firecrawlKey = Deno.env.get("EBOOK_FIRECRAWL_API_KEY");
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get funnel page details (with ownership check via competitor)
    const { data: funnelPage, error: pageError } = await supabase
      .from("competitor_funnel_pages")
      .select("*, competitors!inner(name, industry, user_id)")
      .eq("id", funnel_page_id)
      .single();

    if (pageError || !funnelPage) {
      throw new Error("Funnel page not found");
    }

    if ((funnelPage as any).competitors?.user_id !== auth.user.id) {
      return unauthorizedResponse(corsHeaders, "Forbidden");
    }

    console.log(`🔍 Analyzing funnel page: ${funnelPage.page_url}`);

    if (!firecrawlKey) {
      throw new Error("Firecrawl API key not configured");
    }

    // Scrape the funnel page
    const scrapeResponse = await fetch('https://api.firecrawl.dev/v1/scrape', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${firecrawlKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url: funnelPage.page_url,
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

    // Analyze the funnel page with AI
    const analysisPrompt = `Analyze this ${funnelPage.page_type} page from a sales funnel. Focus on offers, pricing, and conversion tactics.

COMPETITOR: ${funnelPage.competitors?.name || 'Unknown'}
INDUSTRY: ${funnelPage.competitors?.industry || 'Unknown'}
PAGE TYPE: ${funnelPage.page_type}
PAGE URL: ${funnelPage.page_url}

PAGE CONTENT:
${pageContent.substring(0, 15000)}

Return ONLY a valid JSON object with this structure:
{
  "page_title": "extracted page title",
  "headline": "main headline text",
  "subheadline": "subheadline or subtitle if present",
  "offer_details": {
    "main_offer": "description of the offer",
    "product_name": "name of product/service",
    "offer_type": "upsell|downsell|bump|oto|main_offer",
    "urgency_elements": ["countdown timer", "limited quantity", etc],
    "guarantee": "money-back guarantee text if present"
  },
  "price_points": [
    {
      "price": "$XX",
      "payment_type": "one-time|recurring",
      "original_price": "$XX if shown",
      "discount_percentage": "XX% if applicable"
    }
  ],
  "cta_buttons": [
    {"text": "button text", "type": "primary|secondary", "position": "above_fold|below_fold"}
  ],
  "page_structure": {
    "has_video": true/false,
    "video_length": "X:XX if present",
    "has_testimonials": true/false,
    "testimonial_count": 0,
    "has_comparison_table": true/false,
    "has_faq": true/false,
    "number_of_sections": 0
  },
  "conversion_tactics": [
    "list of specific persuasion techniques used: scarcity, social proof, authority, reciprocity, etc"
  ],
  "bonuses": [
    {"name": "bonus name", "value": "stated value", "description": "brief description"}
  ],
  "design_notes": "brief notes on visual design, layout, and user experience"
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

    // Update the funnel page with analysis
    const { error: updateError } = await supabase
      .from("competitor_funnel_pages")
      .update({
        page_title: analysis.page_title,
        headline: analysis.headline,
        subheadline: analysis.subheadline,
        offer_details: analysis.offer_details,
        price_points: analysis.price_points,
        cta_buttons: analysis.cta_buttons,
        page_structure: analysis.page_structure,
        conversion_tactics: analysis.conversion_tactics,
        scraped_content: pageContent.substring(0, 50000),
        html_content: htmlContent.substring(0, 100000),
        images_found: images,
        analyzed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", funnel_page_id);

    if (updateError) throw updateError;

    console.log(`✅ Funnel page analyzed successfully: ${funnelPage.page_url}`);

    return new Response(
      JSON.stringify({ success: true, analysis }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Funnel page analysis error:", error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "Unknown error",
        success: false 
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
