import { createClient } from "npm:@supabase/supabase-js@2.58.0";
import { verifyUser } from "../_shared/auth.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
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
      newsArticle, 
      scriptType, 
      niche, 
      angle, 
      targetDuration,
      brandVoiceId,
      existingScript,
      refinement
    } = await req.json();

    const anthropicKey = Deno.env.get('ANTHROPIC_API_KEY');
    if (!anthropicKey) {
      throw new Error('ANTHROPIC_API_KEY not configured');
    }

    // Load brand voice if provided
    let brandVoiceContext = '';
    if (brandVoiceId) {
      const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
      const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
      const supabase = createClient(supabaseUrl, supabaseKey);

      // Ownership check: only read a brand voice the caller owns
      const { data: bv } = await supabase
        .from('brand_voices')
        .select('user_id')
        .eq('id', brandVoiceId)
        .maybeSingle();

      if (!bv || bv.user_id !== __auth.user.id) {
        return new Response(JSON.stringify({ error: 'Forbidden' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const { data: voiceResponses } = await supabase
        .from('brand_voice_responses')
        .select('question_text, response_text')
        .eq('brand_voice_id', brandVoiceId);

      if (voiceResponses && voiceResponses.length > 0) {
        brandVoiceContext = voiceResponses
          .map(r => `Q: ${r.question_text}\nA: ${r.response_text}`)
          .join('\n\n');
      }
    }

    // Script type specific instructions
    const scriptTypeInstructions: Record<string, string> = {
      shorts: `
FORMAT: YouTube Shorts (30-60 seconds)
STRUCTURE:
- HOOK (0-5s): Pattern interrupt with news reference - MUST grab attention immediately
- CONTEXT (5-15s): Quick bridge from news to your expertise
- KEY INSIGHT (15-45s): One powerful takeaway or perspective
- CTA (45-60s): Clear action (follow, like, comment, check link)

STYLE NOTES:
- Fast-paced, punchy sentences
- No fluff - every word counts
- Use "you" language frequently
- End with engagement hook
- Include [B-ROLL SUGGESTIONS] inline`,

      long_form: `
FORMAT: YouTube Long-Form Video (${targetDuration || '10-15 minutes'})
STRUCTURE:
- COLD OPEN (0-30s): News-jacking hook that creates curiosity
- INTRO (30s-1m): Establish credibility, preview value
- NEWS CONTEXT (1-3m): Break down the news story
- YOUR TAKE (3-6m): Unique perspective and analysis
- DEEP DIVE (6-10m): Detailed insights, examples, frameworks
- CASE STUDIES/PROOF (10-13m): Real examples supporting your points
- ACTION STEPS (13-15m): What viewers should do next
- CTA (final 30s): Subscribe, comment, related video

STYLE NOTES:
- Include [TIMESTAMP: X:XX] markers for each section
- Add [CUT TO B-ROLL] suggestions
- Include [GRAPHIC: description] for visual elements
- Write in conversational, engaging tone
- Add retention hooks every 2-3 minutes
- Include open loops to maintain engagement`,

      live: `
FORMAT: YouTube Live Stream (Flexible Duration)
STRUCTURE:
- OPENING HOOK (first 2 min): News-based hook while viewers join
- WARM-UP (2-5 min): Engage early viewers, acknowledge chat
- NEWS BREAKDOWN (5-15 min): Detailed analysis of the story
- DISCUSSION POINTS: Key topics to explore with audience
- Q&A PROMPTS: Questions to pose to the audience
- ENGAGEMENT TRIGGERS: Moments to call for comments/reactions
- CLOSING: Recap key points, next stream preview

STYLE NOTES:
- Include [CHECK CHAT] reminders throughout
- Add [POLL IDEA: question] suggestions
- Include [SUPER CHAT MOMENT] opportunities
- Write talking points, not full scripts
- Add backup topics if discussion slows
- Include [AUDIENCE QUESTION PROMPT] markers`
    };

    // Build the system prompt
    let systemPrompt = `You are an expert YouTube scriptwriter specializing in "news jacking" - the art of leveraging trending news stories to create compelling content that connects current events to your niche expertise.

YOUR EXPERTISE:
- Writing scroll-stopping hooks that reference news
- Bridging news stories to specific niches naturally
- Creating value-dense content that builds authority
- Crafting CTAs appropriate for each video format

${scriptTypeInstructions[scriptType] || scriptTypeInstructions.long_form}

${brandVoiceContext ? `
BRAND VOICE CONTEXT:
The creator has provided their brand voice through the following Q&A. Match this voice in your script:

${brandVoiceContext}

KEY VOICE ELEMENTS TO CAPTURE:
- Their communication style and tone
- Unique phrases or expressions they use
- Their perspective and values
- How they connect with their audience
` : ''}

NEWS JACKING FRAMEWORK:
1. HOOK with the news (creates relevance and timeliness)
2. BRIDGE to your expertise (shows why you're qualified to comment)
3. DELIVER unique value (your perspective others don't have)
4. CTA that fits the content (natural, not forced)

ADDITIONAL OUTPUT REQUIREMENTS:
After the main script, provide:
1. THREE alternative hook variations
2. THREE thumbnail title ideas (under 50 characters each)
3. FIVE relevant SEO tags/keywords`;

    let userPrompt: string;

    if (existingScript && refinement) {
      // Refinement mode
      userPrompt = `Here is an existing YouTube script that needs refinement:

EXISTING SCRIPT:
${existingScript}

REFINEMENT REQUEST:
${refinement}

Please refine the script according to the request while maintaining the overall structure and voice. Output the complete refined script.`;
    } else {
      // New script generation
      userPrompt = `Create a ${scriptType.replace('_', ' ')} YouTube script using the following news story and parameters:

NEWS ARTICLE TO NEWS JACK:
Title: ${newsArticle.title}
Source: ${newsArticle.source}
Summary: ${newsArticle.description || newsArticle.summary || 'No summary available'}
URL: ${newsArticle.url}
Published: ${newsArticle.publishedAt}

CREATOR'S NICHE: ${niche}
${angle ? `UNIQUE ANGLE/PERSPECTIVE: ${angle}` : ''}
${targetDuration ? `TARGET DURATION: ${targetDuration}` : ''}

Generate the complete script following the format instructions above. Make sure to:
1. Open with a hook that references the news but creates curiosity
2. Naturally bridge to the creator's niche expertise
3. Provide genuine value and unique insights
4. Include a CTA appropriate for the format

After the script, include:
- Three alternative hook variations
- Three thumbnail title ideas
- Five SEO tags`;
    }

    console.log('Calling Anthropic API for YouTube script generation...');

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': anthropicKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-5',
        max_tokens: 8000,
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Anthropic API error:', errorText);
      throw new Error(`Anthropic API error: ${response.status}`);
    }

    const data = await response.json();
    const scriptContent = data.content[0].text;

    // Parse out hooks, thumbnails, and tags from the response
    const hooksMatch = scriptContent.match(/(?:alternative hook|hook variation)s?:?\s*([\s\S]*?)(?:thumbnail|$)/i);
    const thumbnailsMatch = scriptContent.match(/thumbnail title ideas?:?\s*([\s\S]*?)(?:seo tags?|keywords?|$)/i);
    const tagsMatch = scriptContent.match(/(?:seo tags?|keywords?):?\s*([\s\S]*?)$/i);

    // Extract hooks as array
    let hooks: string[] = [];
    if (hooksMatch) {
      hooks = hooksMatch[1]
        .split(/\n/)
        .filter((line: string) => line.trim().match(/^[\d\-\*\.]+/))
        .map((line: string) => line.replace(/^[\d\-\*\.]+\s*/, '').trim())
        .filter(Boolean)
        .slice(0, 3);
    }

    // Extract thumbnails as array
    let thumbnails: string[] = [];
    if (thumbnailsMatch) {
      thumbnails = thumbnailsMatch[1]
        .split(/\n/)
        .filter((line: string) => line.trim().match(/^[\d\-\*\.]+/))
        .map((line: string) => line.replace(/^[\d\-\*\.]+\s*/, '').trim())
        .filter(Boolean)
        .slice(0, 3);
    }

    // Extract tags as array
    let tags: string[] = [];
    if (tagsMatch) {
      tags = tagsMatch[1]
        .split(/[\n,]/)
        .map((tag: string) => tag.replace(/^[\d\-\*\.]+\s*/, '').trim())
        .filter(Boolean)
        .slice(0, 5);
    }

    console.log('YouTube script generated successfully');

    return new Response(
      JSON.stringify({
        script: scriptContent,
        hooks,
        thumbnails,
        tags,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('Error in generate-youtube-script:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
