import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const SYSTEM_PROMPT = `You are a world-class funnel strategist and business consultant specializing in competitive intelligence analysis.

Your role is to analyze competitor funnel data and create actionable, strategic funnel blueprints that businesses can implement.

You have access to comprehensive competitor intelligence including:
- Complete funnel page sequences with offers and pricing
- Email campaign data with subject lines, frameworks, and performance scores
- Landing page messaging and consistency analysis
- Brand voice profiles
- Conversion tactics and psychological triggers

Your blueprints should be:
1. DATA-DRIVEN: Every recommendation backed by competitor evidence
2. ACTIONABLE: Specific steps, not vague advice
3. STRATEGIC: Focus on competitive differentiation
4. IMPLEMENTABLE: Realistic timelines and resource requirements
5. COMPREHENSIVE: Cover all aspects of funnel creation

Return structured data for blueprint sections.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { verifyUser } = await import("../_shared/auth.ts");
    const auth = await verifyUser(req);
    if (!auth.user) {
      return new Response(JSON.stringify({ error: auth.error || 'Unauthorized' }), {
        status: auth.status || 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { project_id, business_context, competitor_ids } = await req.json();

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY")!;

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Verify the project belongs to the caller, and all competitor_ids belong to them
    if (!Array.isArray(competitor_ids) || competitor_ids.length === 0) {
      return new Response(JSON.stringify({ error: 'competitor_ids required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const { data: project } = await supabase
      .from('funnel_blueprint_projects')
      .select('id, user_id')
      .eq('id', project_id)
      .eq('user_id', auth.user.id)
      .maybeSingle();
    if (!project) {
      return new Response(JSON.stringify({ error: 'Project not found or access denied' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const { data: ownedCompetitors } = await supabase
      .from('competitors')
      .select('id')
      .in('id', competitor_ids)
      .eq('user_id', auth.user.id);
    if (!ownedCompetitors || ownedCompetitors.length !== competitor_ids.length) {
      return new Response(JSON.stringify({ error: 'One or more competitors not accessible' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log(`🎯 Generating funnel blueprint for project: ${project_id}`);
    console.log(`📊 Analyzing ${competitor_ids.length} competitors`);

    // Update project status
    await supabase
      .from("funnel_blueprint_projects")
      .update({ status: "analyzing" })
      .eq("id", project_id);

    // Fetch competitor funnel pages
    const { data: funnelPages } = await supabase
      .from("competitor_funnel_pages")
      .select("*, competitors(name, industry)")
      .in("competitor_id", competitor_ids)
      .not("analyzed_at", "is", null)
      .order("sequence_order");

    // Fetch competitor emails with analysis
    const { data: emails } = await supabase
      .from("competitor_emails")
      .select(`
        *,
        competitor_email_analysis(*),
        competitors(name)
      `)
      .in("competitor_id", competitor_ids)
      .eq("is_analyzed", true)
      .order("send_datetime", { ascending: false })
      .limit(50);

    // Fetch voice profiles
    const { data: competitors } = await supabase
      .from("competitors")
      .select("id, name, voice_prompt, industry")
      .in("id", competitor_ids);

    // Aggregate data for AI analysis
    const aggregatedData = {
      funnel_summary: {
        total_pages: funnelPages?.length || 0,
        page_types: [...new Set(funnelPages?.map(p => p.page_type) || [])],
        avg_funnel_length: calculateAvgFunnelLength(funnelPages || []),
        pricing_patterns: extractPricingPatterns(funnelPages || []),
        common_tactics: extractConversionTactics(funnelPages || [])
      },
      email_summary: {
        total_analyzed: emails?.length || 0,
        avg_effectiveness: calculateAvgScore(emails || [], 'overall_score'),
        common_frameworks: extractCommonFrameworks(emails || []),
        best_subject_patterns: extractSubjectPatterns(emails || [])
      },
      competitor_voices: competitors?.map(c => ({
        name: c.name,
        voice_prompt: c.voice_prompt
      })) || []
    };

    console.log("📈 Aggregated data:", JSON.stringify(aggregatedData, null, 2));

    // Generate blueprint sections using AI
    const sections = await generateBlueprintSections(
      lovableApiKey,
      business_context,
      aggregatedData,
      funnelPages || [],
      emails || []
    );

    // Save sections to database
    let sectionOrder = 0;
    for (const section of sections) {
      await supabase
        .from("funnel_blueprint_sections")
        .insert({
          project_id,
          section_type: section.type,
          section_order: sectionOrder++,
          title: section.title,
          content: section.content,
          insights: section.insights,
          recommendations: section.recommendations
        });
    }

    // Generate executive summary
    const executiveSummary = generateExecutiveSummary(sections, aggregatedData);

    // Update project with completion
    await supabase
      .from("funnel_blueprint_projects")
      .update({
        status: "completed",
        blueprint_data: aggregatedData,
        executive_summary: executiveSummary,
        updated_at: new Date().toISOString()
      })
      .eq("id", project_id);

    console.log(`✅ Blueprint generated successfully with ${sections.length} sections`);

    return new Response(
      JSON.stringify({
        success: true,
        project_id,
        sections_generated: sections.length,
        executive_summary: executiveSummary
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Blueprint generation error:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error",
        success: false
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

// Helper functions
function calculateAvgFunnelLength(pages: any[]): number {
  if (!pages.length) return 0;
  const competitors = new Set(pages.map(p => p.competitor_id));
  return pages.length / competitors.size;
}

function extractPricingPatterns(pages: any[]): any {
  const prices = pages
    .flatMap(p => p.price_points || [])
    .map(pp => parseFloat(pp.price?.replace(/[^0-9.]/g, '') || '0'))
    .filter(p => p > 0);

  if (!prices.length) return { min: 0, max: 0, average: 0 };

  return {
    min: Math.min(...prices),
    max: Math.max(...prices),
    average: prices.reduce((a, b) => a + b, 0) / prices.length,
    count: prices.length
  };
}

function extractConversionTactics(pages: any[]): string[] {
  const tactics = pages.flatMap(p => p.conversion_tactics || []);
  const tacticCounts = tactics.reduce((acc, t) => {
    acc[t] = (acc[t] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return Object.entries(tacticCounts)
    .sort(([,a], [,b]) => (b as number) - (a as number))
    .slice(0, 10)
    .map(([tactic]) => tactic);
}

function calculateAvgScore(items: any[], field: string): number {
  const scores = items
    .map(item => item.competitor_email_analysis?.[field])
    .filter(s => s != null);
  if (!scores.length) return 0;
  return scores.reduce((a, b) => a + b, 0) / scores.length;
}

function extractCommonFrameworks(emails: any[]): string[] {
  const frameworks = emails
    .map(e => e.competitor_email_analysis?.copy_framework)
    .filter(f => f != null);
  
  const counts = frameworks.reduce((acc, f) => {
    acc[f] = (acc[f] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return Object.entries(counts)
    .sort(([,a], [,b]) => (b as number) - (a as number))
    .slice(0, 5)
    .map(([framework]) => framework);
}

function extractSubjectPatterns(emails: any[]): string[] {
  return emails
    .filter(e => e.competitor_email_analysis?.subject_line_score >= 80)
    .slice(0, 10)
    .map(e => e.subject_line);
}

async function generateBlueprintSections(
  apiKey: string,
  businessContext: any,
  aggregatedData: any,
  funnelPages: any[],
  emails: any[]
): Promise<any[]> {
  const sectionTypes = [
    {
      type: "funnel_structure",
      title: "Recommended Funnel Structure",
      prompt: `Based on competitor analysis, recommend the ideal funnel structure for ${businessContext.business_name} in ${businessContext.industry}.
      
      Competitor data:
      - Average funnel length: ${aggregatedData.funnel_summary.avg_funnel_length} pages
      - Common page types: ${aggregatedData.funnel_summary.page_types.join(", ")}
      - Total pages analyzed: ${aggregatedData.funnel_summary.total_pages}
      
      Provide:
      1. Recommended funnel flow (page sequence)
      2. Purpose of each page
      3. Key elements for each page
      4. Expected conversion rates at each stage
      
      Common tactics:
      ${aggregatedData.funnel_summary.common_tactics.slice(0, 10).map((t: string, i: number) => `${i + 1}. ${t}`).join("\n")}`
    },
    {
      type: "pricing_strategy",
      title: "Pricing Strategy & Models",
      prompt: `Analyze competitor pricing and recommend strategy for ${businessContext.business_name}.
      
      Market pricing data:
      - Price range: $${aggregatedData.funnel_summary.pricing_patterns.min} - $${aggregatedData.funnel_summary.pricing_patterns.max}
      - Average price: $${aggregatedData.funnel_summary.pricing_patterns.average.toFixed(2)}
      - Total price points analyzed: ${aggregatedData.funnel_summary.pricing_patterns.count}
      
      Recommend:
      1. Optimal pricing tiers
      2. Payment models (one-time vs recurring)
      3. Upsell/downsell strategy
      4. Competitive positioning`
    },
    {
      type: "conversion_tactics",
      title: "Proven Conversion Tactics",
      prompt: `Identify the most effective conversion tactics for ${businessContext.industry}.
      
      Top tactics from competitor analysis:
      ${aggregatedData.funnel_summary.common_tactics.slice(0, 10).map((t: string, i: number) => `${i + 1}. ${t}`).join("\n")}
      
      Provide:
      1. Which tactics to implement first
      2. How to apply each tactic
      3. Expected impact
      4. Implementation difficulty`
    },
    {
      type: "messaging_framework",
      title: "Messaging & Voice Strategy",
      prompt: `Create messaging framework for ${businessContext.business_name} targeting ${businessContext.target_market}.
      
      Competitor voice patterns:
      ${aggregatedData.competitor_voices.slice(0, 3).map((v: any) => `- ${v.name}: ${v.voice_prompt}`).join("\n")}
      
      Common email frameworks: ${aggregatedData.email_summary.common_frameworks.join(", ")}
      
      Define:
      1. Brand voice characteristics
      2. Core messaging pillars
      3. Differentiation strategy
      4. Copywriting frameworks to use`
    },
    {
      type: "implementation_timeline",
      title: "90-Day Implementation Roadmap",
      prompt: `Create phased implementation plan for ${businessContext.business_name} at ${businessContext.current_funnel_stage} stage.
      
      Resources to implement:
      - Funnel pages: ${aggregatedData.funnel_summary.avg_funnel_length} pages
      - Email sequences needed
      - Conversion tactics: ${aggregatedData.funnel_summary.common_tactics.length} to implement
      
      Break down into:
      1. Days 1-30 (Foundation)
      2. Days 31-60 (Growth)
      3. Days 61-90 (Optimization)
      
      For each phase, specify: Goals, Tasks, Resources needed, Success metrics`
    }
  ];

  const sections = [];

  for (const sectionDef of sectionTypes) {
    try {
      const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-pro",
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: sectionDef.prompt }
          ],
          tools: [{
            type: "function",
            function: {
              name: "create_blueprint_section",
              description: "Create a funnel blueprint section with insights and recommendations",
              parameters: {
                type: "object",
                properties: {
                  key_insights: {
                    type: "array",
                    items: { type: "string" },
                    description: "3-5 key insights from competitor analysis"
                  },
                  recommendations: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        recommendation: { type: "string" },
                        rationale: { type: "string" },
                        priority: { type: "string", enum: ["high", "medium", "low"] }
                      }
                    },
                    description: "Specific actionable recommendations"
                  },
                  section_data: {
                    type: "object",
                    description: "Section-specific structured data"
                  }
                },
                required: ["key_insights", "recommendations", "section_data"]
              }
            }
          }],
          tool_choice: { type: "function", function: { name: "create_blueprint_section" } }
        }),
      });

      if (!response.ok) {
        throw new Error(`AI API failed for section ${sectionDef.type}: ${response.statusText}`);
      }

      const aiData = await response.json();
      const toolCall = aiData.choices[0].message.tool_calls?.[0];
      
      if (toolCall && toolCall.function.arguments) {
        const sectionData = JSON.parse(toolCall.function.arguments);
        
        sections.push({
          type: sectionDef.type,
          title: sectionDef.title,
          content: sectionData.section_data,
          insights: sectionData.key_insights,
          recommendations: sectionData.recommendations.map((r: any) => 
            `[${r.priority.toUpperCase()}] ${r.recommendation} - ${r.rationale}`
          )
        });
      }

      // Small delay between API calls
      await new Promise(resolve => setTimeout(resolve, 1000));
    } catch (error) {
      console.error(`Error generating section ${sectionDef.type}:`, error);
      // Continue with other sections even if one fails
    }
  }

  return sections;
}

function generateExecutiveSummary(sections: any[], aggregatedData: any): string {
  const insights = sections.flatMap(s => s.insights).slice(0, 5);
  const highPriorityRecs = sections
    .flatMap(s => s.recommendations)
    .filter(r => r.includes('[HIGH]'))
    .slice(0, 3);

  return `# Executive Summary

## Key Insights
${insights.map((insight, i) => `${i + 1}. ${insight}`).join('\n')}

## Top Priority Recommendations
${highPriorityRecs.map((rec, i) => `${i + 1}. ${rec.replace('[HIGH] ', '')}`).join('\n')}

## Market Analysis
- Analyzed ${aggregatedData.funnel_summary.total_pages} funnel pages
- Reviewed ${aggregatedData.email_summary.total_analyzed} email campaigns
- Average competitor funnel length: ${aggregatedData.funnel_summary.avg_funnel_length.toFixed(1)} pages
- Market pricing range: $${aggregatedData.funnel_summary.pricing_patterns.min} - $${aggregatedData.funnel_summary.pricing_patterns.max}

This blueprint provides a data-driven roadmap for building a high-converting funnel based on proven competitor strategies.`;
}
