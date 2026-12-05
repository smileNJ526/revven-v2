import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Require authenticated user (verify_jwt=false in config.toml, so verify manually)
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false, autoRefreshToken: false } }
    );

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    {
      const { data: u, error: authErr } = await supabaseAdmin.auth.getUser(authHeader.replace('Bearer ', ''));
      if (authErr || !u?.user) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
    }

    const { articles, project } = await req.json();

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY not configured");
    }

    console.log("Generating newsletter with", articles.length, "articles");

    // Fetch knowledge base content if kbId is provided (includes brand voice data)
    let kbContext = "";
    if (project.kbId) {
      const { data: kbChunks } = await supabaseAdmin
        .from("knowledge_base_chunks")
        .select("content")
        .eq("kb_id", project.kbId)
        .limit(10);
      
      if (kbChunks && kbChunks.length > 0) {
        kbContext = "\n\nKNOWLEDGE BASE CONTEXT (includes brand voice if available):\n" + 
          kbChunks.map(chunk => chunk.content).join("\n\n");
      }
    }

    const articlesText = articles
      .map(
        (article: any, i: number) => `
[ARTICLE ${i + 1}]
Title: ${article.title}
Description: ${article.description}
Source: ${article.source}
Published: ${article.publishedAt}
URL: ${article.url}
`
      )
      .join("\n");

    const currentDate = new Date().toLocaleDateString('en-US', { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });

    const systemPrompt = `You are an expert newsletter writer creating engaging, insightful content for professional audiences.

Generate a newsletter based on these selected articles:

${articlesText}

Newsletter Project Details:
- Newsletter Name: ${project.newsletterName}
- Industry/Topic: ${project.industry}
- Target Audience: ${project.targetAudience}
- Tone: ${project.tone}
${project.brandContext ? `- Brand Context: ${project.brandContext}` : ""}
${kbContext}

CRITICAL FORMATTING RULES:
1. DO NOT use "What Happened", "Why It Matters", or "Key Takeaway" headers
2. DO NOT use blockquotes (>) for article summaries
3. DO NOT use rigid template sections
4. DO write each article as 2-3 flowing paragraphs with natural narrative
5. DO make it read like a magazine feature, not a template

Requirements:
1. Create a compelling newsletter title that captures the key theme
2. Write an executive summary highlighting the main trends
3. For each article, write a natural, flowing summary that:
   - Captures the essence of the story in an engaging narrative style
   - Explains why it's relevant to ${project.targetAudience}
   - Weaves in analysis and insights naturally without rigid sections
   - Reads like a magazine article, not a template
4. Synthesize insights across all articles
5. Provide forward-looking perspective
6. Use a ${project.tone} tone throughout
7. Make it valuable and engaging for ${project.targetAudience}
8. Keep paragraphs short and scannable
9. Include all article source links
10. Use emojis strategically for visual interest

Use this exact markdown format with proper spacing and visual hierarchy:

# 📰 [Catchy Newsletter Title]

*📅 ${currentDate} | 📊 ${project.newsletterName} | ⏱️ [X] min read*

---

> 💡 **TL;DR**: [One punchy sentence summarizing the entire newsletter]

&nbsp;

## 📋 Executive Summary

[2-3 well-spaced sentences highlighting the main trends and themes. Use line breaks between sentences for better readability.]

&nbsp;

---

## 🔥 Top Stories

&nbsp;

### 📌 1. [Compelling Article Headline]

[First paragraph: Set the scene with what's happening in the story. Make it engaging and draw the reader in with compelling details and context.]

[Second paragraph: Explain the significance and implications for ${project.targetAudience}. Connect it to their world and interests naturally.]

[Optional third paragraph: Conclude with the key insight or forward-looking perspective. Make it thought-provoking.]

📎 **Source**: [Read the full story at Source Name](article-url)

&nbsp;

---

&nbsp;

### 📌 2. [Compelling Article Headline]

[Write 2-3 flowing paragraphs with natural narrative flow. Avoid rigid structures - instead, tell a cohesive story that engages the reader while delivering the essential information and analysis.]

📎 **Source**: [Read the full story at Source Name](article-url)

&nbsp;

[Repeat structure for remaining articles with proper spacing]

---

&nbsp;

## 🎯 What This Means For You

[2-3 well-crafted paragraphs synthesizing insights across all articles. Identify common threads, emerging trends, and provide strategic perspective specifically tailored to ${project.targetAudience}. Use double line breaks between paragraphs for breathing room.]

&nbsp;

## 🔮 Looking Ahead

[Forward-looking analysis discussing future implications, trends to watch, and what ${project.targetAudience} should prepare for. Make it actionable and thought-provoking.]

&nbsp;

---

&nbsp;

## 📢 Share This Newsletter

Found this valuable? Share it with your network!

&nbsp;

---

*📧 This newsletter was curated from ${articles.length} trending articles*  
*⚡ Powered by Revven | Generated on ${currentDate}*

Generate the newsletter now. Make sure to use proper spacing with &nbsp; entities and maintain visual hierarchy. Write article summaries as engaging narratives, not rigid templates.`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "openai/gpt-5-mini",
        messages: [
          {
            role: "user",
            content: systemPrompt,
          },
        ],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limits exceeded, please try again later." }),
          {
            status: 429,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({
            error: "Payment required, please add funds to your Lovable AI workspace.",
          }),
          {
            status: 402,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      throw new Error("AI gateway error");
    }

    const data = await response.json();
    const newsletter = data.choices?.[0]?.message?.content;

    if (!newsletter) {
      throw new Error("No newsletter generated");
    }

    // Note: Usage tracking requires user ID from JWT - not implemented yet

    console.log("Newsletter generated successfully");

    return new Response(JSON.stringify({ newsletter }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error in generate-newsletter:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Failed to generate newsletter",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
