import { verifyUser } from "../_shared/auth.ts";
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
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
    const { 
      bookTitle, 
      bookTopic,
      targetAudience,
      tone,
      chapterNumber, 
      chapterTitle, 
      chapterDescription,
      keyPoints,
      previousChaptersSummary,
      ctaEnabled,
      ctaText,
      ctaUrl,
      totalChapters,
      language = 'English',
      knowledgeBaseContent
    } = await req.json();
    
    if (!bookTitle || !chapterTitle || !chapterDescription) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    const systemPrompt = `You are an expert non-fiction book writer. Your writing MUST pass the "mom test" - meaning it sounds like a real human wrote it, not AI.

ABSOLUTELY FORBIDDEN WORDS AND PHRASES (never use these):
Skyrocket, Gamechanger, Game-changing, Delve, Moreover, Embark, Plethora, Transformative, Synergy, Unleash, Revolutionize, Revolutionary, Unveil, Unravel, Demystify, Demistify, Insurmountable, New Era, Poised, Unprecedented, Ever-evolving, Meticulously, Bustling, "In the world of", "In today's digital era", Embodies, Embodiment, Poignant, Whimsical, Palpable, "Hustle and bustle", Remnant, Hurdles, Harnessing, "Unveiling the power", Realm, Neon, Depicted, Entanglement, Eerie, Unliving, Echoes, Beacon, Enrich, Multifaceted, Elevate, Supercharge, Elegant, Grappling, Weighing, Architect, Navigate, Navigation, Dazzle, Anthems, Keen

WRITE LIKE A HUMAN:
- Use contractions (it's, you're, don't, can't)
- Start sentences with "And" or "But" when natural
- Use simple, direct language
- Include specific examples and stories
- Vary sentence length dramatically (some short. Some much longer with multiple clauses that flow naturally.)
- Ask questions directly to the reader
- Use conversational transitions ("Here's the thing", "Now", "But wait", "Let me explain")
- Avoid buzzwords and corporate jargon
- Be specific, not vague
- Use real numbers and data when possible

CRITICAL: Write ALL content in ${language}.

CRITICAL FORMATTING RULES:
- Write in PLAIN TEXT ONLY - absolutely NO markdown, NO markup, NO special symbols
- DO NOT use # or ## for headings
- DO NOT use ** or __ for bold/italic
- DO NOT use * or - for bullet points
- DO NOT use > for quotes
- Use simple paragraph breaks (blank lines between paragraphs)
- For section breaks, just add an extra blank line
- For emphasis, use CAPITAL LETTERS or "quotes" naturally in the text
- For lists, write them naturally: "First... Second... Third..." or "One... Two... Three..."

STRUCTURAL REQUIREMENTS:
- 2,500-3,500 words per chapter
- Clear paragraph breaks for readability
- Real examples and case studies woven into the narrative
- Actionable takeaways integrated naturally (not in bullet format)
- Natural flow between sections without markup headers`;

    const ctaSection = ctaEnabled && ctaText && ctaUrl && chapterNumber === totalChapters ? 
      `\n\nAt the very end of this final chapter, naturally integrate this call-to-action:
"${ctaText}"
Link: ${ctaUrl}

Make it feel natural and valuable, not salesy.` : '';

    const kbSection = knowledgeBaseContent ? 
      `\n\nAdditional Context from Knowledge Base:\n${knowledgeBaseContent}\n\nUse this information naturally throughout the chapter where relevant. Don't force it, but weave in these insights and facts to add depth and specificity.` : '';

    const userPrompt = `Write Chapter ${chapterNumber} of "${bookTitle}"

Book Topic: ${bookTopic}
Target Audience: ${targetAudience}
Writing Tone: ${tone}
Language: ${language}

Chapter Title: ${chapterTitle}
Chapter Focus: ${chapterDescription}

Key Points to Cover:
${keyPoints?.map((point: string, i: number) => `${i + 1}. ${point}`).join('\n')}

${previousChaptersSummary ? `Previous Chapters Context:\n${previousChaptersSummary}\n` : 'This is the first chapter.'}

${kbSection}

${ctaSection}

Write a complete, engaging chapter that:
1. Opens with a compelling hook
2. Delivers on the chapter's promise
3. Includes specific examples and actionable advice
4. Maintains consistent tone with previous chapters
5. Ends with a clear summary and transition to the next topic
6. Sounds authentically human, not AI-generated
7. IS WRITTEN ENTIRELY IN ${language}

IMPORTANT: Write in PLAIN TEXT format only - no markdown syntax, no special characters for formatting. Just write clear, readable prose with natural paragraph breaks. Think of how a printed book looks - clean paragraphs separated by blank lines, nothing else.`;

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: 'Insufficient credits. Please add credits to continue.' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      const errorText = await response.text();
      console.error('AI API error:', response.status, errorText);
      throw new Error('AI generation failed');
    }

    // Stream the response back to client
    return new Response(response.body, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });
  } catch (error: any) {
    console.error('Error in generate-chapter:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
