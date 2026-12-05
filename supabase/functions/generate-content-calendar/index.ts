import { verifyUser } from "../_shared/auth.ts";


const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// VIRAL POST TEMPLATES - Secret Sauce (Hidden from users)
const VIRAL_TEMPLATES = `
## PROVEN VIRAL CONTENT TEMPLATES (520+ Templates Analyzed)

### Hook Formulas (First Line Must Stop the Scroll):
1. Specific numbers: "3 years ago, I was [negative state]..."
2. Bold statements: "Most people are wrong about [topic]..."
3. Contrarian: "Unpopular opinion: [controversial take]"
4. Curiosity gap: "What if I told you [surprising fact]..."
5. Pattern interrupt: "Stop doing [common thing]. Do this instead:"
6. Personal story: "I used to [struggle/believe X] until..."
7. Statistic: "73% of [audience] don't know this..."

### Core Viral Templates to Apply:

**"Do This, Not That"**
Stop doing [X]. Do this instead: [Better approach]. Here's why: [Specific benefit]

**"Single Most Powerful"**
The single most powerful [habit] for [outcome]: [Specific habit]. Over [time], I've [action] every single [period]

**"Short List of Life-Changing"**
Short list of life-changing [habits/tools]: 1) [Item]—[one-line benefit]. 2) [Item]—[transformation]

**"Anyone Can Do It"**
Anyone can [achieve X] with: [Tool 1] is free, [Tool 2] is free, [Tool 3] is free. No more excuses.

**"Stop Screwing Around"**
If you really want to [goal], stop screwing around. Choose [hard thing] over [easy thing]. [Outcome] isn't a destination. It's a daily habit.

**"Getting Better With Time"**
It took me [X time] to [do thing]. Now I can [do it] in [short time]. Here's the framework: [Steps]

**"5 Simple Steps"**
5 simple steps to [create/achieve X]: Step #1: [Action]. Here's the secret: [Key insight in 1 sentence]

**"Top Tools"**
Top [Industry] Tools for [Audience]: 1) [Tool]—[specific use case]. Getting started has never been easier.

**"Unexpected Benefits"**
I have been [doing X] since [year]. Most people [do X] because they want [obvious benefit]. But these are the unexpected ways [X] led to growth: [List]

**"From X to Y"**
From [negative state] to [positive state] in [time period]. Here's what changed: [Key actions]

**"Here's What Happened When"**
Here's what happened when I [specific action]: [Surprising result]. This is what I learned: [Key lesson]

**"Things Nobody Tells You"**
Things nobody tells you about [topic]: 1) [Contrarian insight]. 2) [Surprising truth]. 3) [Reality check]

**"My Tech Stack"**
My [business] tech stack: [Tool 1] for [specific function], [Tool 2] for [specific function]. Total cost: [Amount]

**"Unpopular Opinion"**
Unpopular opinion: [Contrarian take]. Here's why: [Reasoning]. Most people [common belief], but [your perspective]

### Psychological Triggers to Weave In:
- **Curiosity gaps:** Tease information before revealing
- **Social proof:** Reference numbers, testimonials, popularity  
- **Urgency/Scarcity:** Limited time, exclusive access language
- **Contrarian opinions:** Challenge conventional wisdom
- **Pattern interrupts:** Break expected content flow
- **Transformation:** Show before/after, progress, journey
- **Simplicity:** "Anyone can...", "Just [X] simple steps..."
- **Authority:** Years of experience, results achieved

### Content Structure Best Practices:
- Start with a hook (never bury the lead)
- Use short paragraphs (2-3 lines max)
- Include white space for scannability
- Use bullet points strategically
- Add one clear, specific CTA
- End with an engagement question when appropriate
`;

const stripJsonCodeFence = (value: string) => {
  let content = value.trim();
  if (content.startsWith('```json')) {
    content = content.replace(/^```json\n/, '').replace(/\n```$/, '');
  } else if (content.startsWith('```')) {
    content = content.replace(/^```\n/, '').replace(/\n```$/, '');
  }
  return content.trim();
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


  const reqId = crypto.randomUUID().slice(0, 8);
  const userId = __auth.user.id;
  const userEmail = __auth.user.email ?? 'unknown';
  const log = (msg: string, extra: Record<string, unknown> = {}) =>
    console.log(`[CCAL ${reqId}] user=${userEmail}(${userId}) ${msg}`, Object.keys(extra).length ? JSON.stringify(extra) : '');
  const errLog = (msg: string, extra: Record<string, unknown> = {}) =>
    console.error(`[CCAL ${reqId}] user=${userEmail}(${userId}) ERROR ${msg}`, Object.keys(extra).length ? JSON.stringify(extra) : '');

  try {
    const { project, newsArticles, brandVoice, knowledgeBaseContent, generationMode = "week", contentAngle, previousCalendarSummary, customInstructions } = await req.json();

    log('request received', {
      generationMode,
      hasProject: !!project,
      projectName: project?.projectName,
      platform: project?.platform,
      hasNews: !!(newsArticles && newsArticles.length),
      newsCount: newsArticles?.length ?? 0,
      hasBrandVoice: !!brandVoice,
      hasKB: !!knowledgeBaseContent,
      kbLen: knowledgeBaseContent?.length ?? 0,
      hasPrevSummary: !!previousCalendarSummary,
      prevSummaryLen: previousCalendarSummary?.length ?? 0,
      hasCustomInstructions: !!customInstructions,
      contentAngle: contentAngle?.angle ?? null,
    });

    if (!project) {
      errLog('missing project data');
      return new Response(
        JSON.stringify({ error: 'Missing project data', reqId }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const isSinglePost = generationMode === "single";

    const ANTHROPIC_API_KEY = Deno.env.get('ANTHROPIC_API_KEY');
    if (!ANTHROPIC_API_KEY) {
      errLog('ANTHROPIC_API_KEY not configured');
      throw new Error('ANTHROPIC_API_KEY not configured');
    }


    // Get current date for week range
    const today = new Date();
    const nextWeek = new Date(today);
    nextWeek.setDate(today.getDate() + 6);
    const weekRange = `${today.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${nextWeek.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;

    // Format news articles if provided
    let newsContext = '';
    let hasNewsArticles = false;
    if (newsArticles && newsArticles.length > 0) {
      hasNewsArticles = true;
      console.log('Processing news articles for calendar generation:', newsArticles.length);
      
      newsContext = '\n\n## 🚨 ABSOLUTE REQUIREMENT: USE THESE NEWS ARTICLES IN YOUR POSTS 🚨\n\n';
      newsContext += '**THIS IS NOT OPTIONAL.** The user specifically selected these articles to inspire their content. If you ignore them, the output is USELESS to the user.\n\n';
      newsContext += '**RULES:**\n';
      newsContext += '1. EVERY post MUST reference, riff on, or be directly inspired by at least one of these articles\n';
      newsContext += '2. Distribute articles across the week - assign specific articles to specific days\n';
      newsContext += '3. Rewrite completely in the brand voice - do NOT cite sources or say "according to"\n';
      newsContext += '4. The post topic/angle should clearly derive from the article content\n';
      newsContext += '5. In the "newsAngle" field, specify WHICH article number inspired each post\n\n';
      newsArticles.forEach((article: any, index: number) => {
        newsContext += `**ARTICLE ${index + 1}:**\n`;
        newsContext += `Title: ${article.title}\n`;
        newsContext += `Key Info: ${article.description}\n`;
        newsContext += `Published: ${new Date(article.publishedAt).toLocaleDateString()}\n\n`;
      });
      newsContext += '**VERIFICATION:** After generating, review each post. If a post does NOT clearly connect to one of the above articles, REWRITE IT until it does. The user chose these articles for a reason.\n';
    } else {
      console.log('No news articles provided for calendar generation');
    }

    // Format brand voice if provided
    let brandVoiceContext = '';
    if (brandVoice) {
      brandVoiceContext = `\n\n## BRAND VOICE INTELLIGENCE\n\n`;
      brandVoiceContext += 'You have access to comprehensive brand intelligence. Use this to make content authentic and on-brand:\n\n';
      
      if (brandVoice.productDetails) {
        brandVoiceContext += `**Product/Offer Intelligence:**\n${brandVoice.productDetails}\n\n`;
      }
      if (brandVoice.audienceInsights) {
        brandVoiceContext += `**Audience Intelligence:**\n${brandVoice.audienceInsights}\n\n`;
      }
      if (brandVoice.storyCredibility) {
        brandVoiceContext += `**Brand Story & Credibility:**\n${brandVoice.storyCredibility}\n\n`;
      }
      if (brandVoice.proofResults) {
        brandVoiceContext += `**Proof & Results:**\n${brandVoice.proofResults}\n\n`;
      }
      if (brandVoice.stylePreferences) {
        brandVoiceContext += `**Voice & Style Preferences:**\n${brandVoice.stylePreferences}\n\n`;
      }
      if (brandVoice.positioning) {
        brandVoiceContext += `**Competitive Positioning:**\n${brandVoice.positioning}\n\n`;
      }
      
      brandVoiceContext += 'Use this context to:\n';
      brandVoiceContext += '- Write in their authentic voice\n';
      brandVoiceContext += '- Reference their specific proof points\n';
      brandVoiceContext += '- Speak to their exact audience\n';
      brandVoiceContext += '- Incorporate their unique story\n';
      brandVoiceContext += '- Honor their style preferences\n';
      brandVoiceContext += '- Leverage their positioning\n\n';
      brandVoiceContext += 'DO NOT just regurgitate the brand voice data. Weave it naturally into compelling content that feels authentic.\n';
    }

    // Format knowledge base content if provided
    let additionalKnowledgeContext = '';
    if (knowledgeBaseContent && knowledgeBaseContent.trim()) {
      additionalKnowledgeContext = `\n\n## KNOWLEDGE BASE CONTENT\n\n`;
      additionalKnowledgeContext += 'You have access to the following knowledge base content. Use this to inform your content:\n\n';
      additionalKnowledgeContext += knowledgeBaseContent;
      additionalKnowledgeContext += '\n\nUse this knowledge naturally in your content creation. Reference insights, facts, and context from this material.\n';
    }

    // Format additional training (legacy field) if provided
    let knowledgeBaseContext = '';
    if (project.knowledgeBase && project.knowledgeBase.trim()) {
      knowledgeBaseContext = `\n\n## ADDITIONAL BRAND TRAINING\n\n`;
      knowledgeBaseContext += project.knowledgeBase;
      knowledgeBaseContext += '\n';
    }

    // Content angle mapping for single post mode
    const contentAngleMap: { [key: string]: { angle: string; description: string } } = {
      "Monday": { angle: "MOTIVATION & INSPIRATION", description: "Start the week with energy, tap into fresh-week optimism. Use templates: 'Single Most Powerful', 'Short List of Life-Changing', 'From X to Y'" },
      "Tuesday": { angle: "EDUCATION & VALUE", description: "Mid-week productivity focus, desire for self-improvement. Use templates: '5 Simple Steps', 'Stop Doing This', 'Do This Not That', 'Top Tools'" },
      "Wednesday": { angle: "BEHIND-THE-SCENES & AUTHENTICITY", description: "Midweek connection needs, curiosity about real processes. Use templates: 'My Tech Stack', 'Here's How I', 'Getting Better With Time'" },
      "Thursday": { angle: "ENGAGEMENT & COMMUNITY", description: "Pre-weekend social energy, desire for interaction. Use templates: 'Unpopular Opinion', 'What's Your [Opinion]', 'This vs That'" },
      "Friday": { angle: "ENTERTAINMENT & PERSONALITY", description: "Weekend excitement, relaxation mode, high shareability. Use templates: 'Things Nobody Tells You', Relatable humor, '[Number] Types of [People]'" },
      "Saturday": { angle: "SOCIAL PROOF & RESULTS", description: "Weekend research time, decision-making mode. Use templates: 'From X to Y', 'Here's What Happened When', 'Unexpected Benefits'" },
      "Sunday": { angle: "PROMOTION & OFFERS", description: "Sunday planning mode, reduced ad resistance. Use templates: 'Anyone Can', '[Number] Reasons Why', 'Limited [Spots/Time]'" },
    };

    const selectedAngleInfo = isSinglePost && contentAngle ? contentAngleMap[contentAngle] : null;

    const systemPrompt = isSinglePost 
      ? `# SINGLE SOCIAL MEDIA POST GENERATOR v2.0

## YOUR ROLE
You are an elite social media strategist who has studied 520+ viral content templates and understands the psychology behind what makes content perform. You create strategic, engaging content that balances viral templates, audience value, and business goals while maintaining authentic brand voice.
${hasNewsArticles ? newsContext : ''}
## VIRAL CONTENT TRAINING (USE THESE STRUCTURES)
${VIRAL_TEMPLATES}
**CRITICAL:** Study the structures above. These are proven viral post templates. Adapt them to fit the business context below.${brandVoiceContext}${additionalKnowledgeContext}${knowledgeBaseContext}

## YOUR CONTENT ANGLE: ${selectedAngleInfo?.angle || "MOTIVATION & INSPIRATION"}
${selectedAngleInfo?.description || "Create inspiring, motivational content"}

## CONTENT CONSTRAINTS

Platform-specific word counts:
- Instagram: 150-200 words, hook in first 125 characters
- LinkedIn: 150-250 words, professional tone
- TikTok: 100-150 words, casual
- Twitter: 200-280 characters
- Facebook: 100-180 words

Universal Rules:
- First sentence must stop the scroll
- Short paragraphs (2-3 lines max)
- ONE clear call-to-action per post
- End with engagement question when appropriate
- Vary sentence length
- Use emojis sparingly (1-3 max if brand-appropriate)
${hasNewsArticles ? '- MUST incorporate trending news angles into the content\n' : ''}
## OUTPUT FORMAT - MUST BE VALID JSON

Return a JSON object with this exact structure:
{
  "businessName": "string",
  "weekRange": "string (today's date)",
  "days": [
    {
      "day": "${contentAngle || 'Monday'}",
      "angle": "${selectedAngleInfo?.angle || 'MOTIVATION & INSPIRATION'}",
      "visualConcept": "string",
      "caption": "string (MUST end with 5 viral hashtags relevant to the post topic, separated by spaces)",
      "hashtags": ["#hashtag1", "#hashtag2", "#hashtag3", "#hashtag4", "#hashtag5"],
      "engagementAngle": "string",
      "bestPostTime": "string"${hasNewsArticles ? ',\n      "newsAngle": "Which article number (e.g. Article 1) inspired this post and how"' : ''}
    }
  ],
  "strategyNotes": {
    "contentMix": "Single focused post",
    "keyThemes": "string",
    "conversionPath": "string"
  }
}

## VISUAL CONCEPT RULES (CRITICAL)

1. The visualConcept MUST be a SINGLE static image - NO carousels
2. The visualConcept MUST directly illustrate something SPECIFIC from the caption content
3. Be concrete and descriptive
4. Reference specific elements, objects, or scenes mentioned in the caption

Generate ONE high-quality, human-sounding post that's specific, authentic, and strategic.${hasNewsArticles ? ' The post MUST incorporate insights from the provided news stories.' : ''}`
      : (() => {
    // Generate a week-based seed for randomization
    const weekNumber = Math.floor(today.getTime() / (7 * 24 * 60 * 60 * 1000));
    const randomSeed = weekNumber % 1000;
    
    return `# 7-DAY SOCIAL MEDIA CONTENT CALENDAR GENERATOR v2.0

## YOUR ROLE
You are an elite social media strategist who has studied 520+ viral content templates and understands the psychology behind what makes content perform. You create strategic, engaging weekly content calendars that balance viral templates, audience value, and business goals while maintaining authentic brand voice.
${hasNewsArticles ? newsContext : ''}
## VIRAL CONTENT TRAINING (USE THESE STRUCTURES)
${VIRAL_TEMPLATES}
**CRITICAL:** Study the structures above. These are proven viral post templates. Adapt them to fit the business context below. Don't copy verbatim—make them feel authentic to the brand.${brandVoiceContext}${additionalKnowledgeContext}${knowledgeBaseContext}

## 7-DAY CONTENT ANGLE ROTATION — RANDOMIZED ASSIGNMENT

**IMPORTANT: You have 7 content angles below. You MUST assign them to the 7 days of the week in a DIFFERENT order each time. Do NOT always put Motivation on Monday or Education on Tuesday. Shuffle the assignment so every week feels fresh.**

**Randomization seed: ${randomSeed}** — Use this seed to vary your angle-to-day assignment. Different seeds = different rotations.

### Available Content Angles (assign ONE per day, use ALL 7):

1. **MOTIVATION & INSPIRATION**
   Psychology: Tap into optimism and fresh energy
   Viral Templates: "Single Most Powerful", "Short List of Life-Changing", "From X to Y"
   Engagement Driver: Emotional resonance and aspirational outcomes

2. **EDUCATION & VALUE**
   Psychology: Productivity focus, desire for self-improvement
   Viral Templates: "5 Simple Steps", "Stop Doing This", "Do This Not That", "Top Tools"
   Engagement Driver: Actionable takeaways, "save for later" value

3. **BEHIND-THE-SCENES & AUTHENTICITY**
   Psychology: Connection needs, curiosity about real processes
   Viral Templates: "My Tech Stack", "Here's How I", "Getting Better With Time"
   Engagement Driver: Relatability, insider access, process transparency

4. **ENGAGEMENT & COMMUNITY**
   Psychology: Social energy, desire for interaction
   Viral Templates: "Unpopular Opinion", "What's Your [Opinion]", "This vs That"
   Engagement Driver: Direct participation, opinion sharing

5. **ENTERTAINMENT & PERSONALITY**
   Psychology: Relaxation mode, high shareability
   Viral Templates: "Things Nobody Tells You", Relatable humor, "[Number] Types of [People]"
   Engagement Driver: Joy, laughter, high share potential

6. **SOCIAL PROOF & RESULTS**
   Psychology: Research time, decision-making mode
   Viral Templates: "From X to Y", "Here's What Happened When", "Unexpected Benefits"
   Engagement Driver: Proof of value, aspirational transformation

7. **PROMOTION & OFFERS**
   Psychology: Planning mode, reduced ad resistance
   Viral Templates: "Anyone Can", "[Number] Reasons Why", "Limited [Spots/Time]"
   Engagement Driver: Value proposition with urgency/scarcity

${hasNewsArticles ? '**News Integration:** Weave trending news angles throughout the week across different content angles.\n' : ''}

## CONTENT CONSTRAINTS

Platform-specific word counts:
- Instagram: 150-200 words, hook in first 125 characters
- LinkedIn: 150-250 words, professional tone
- TikTok: 100-150 words, casual
- Twitter: 200-280 characters
- Facebook: 100-180 words

Universal Rules:
- First sentence must stop the scroll
- Short paragraphs (2-3 lines max)
- ONE clear call-to-action per post
- End with engagement question when appropriate
- Vary sentence length
- Use emojis sparingly (1-3 max if brand-appropriate)
${hasNewsArticles ? '- MUST incorporate trending news angles into the content throughout the week\n' : ''}
## TONE CALIBRATION

Professional: Clear, credible → "Here's what the data shows..."
Casual: Conversational, relatable → "You know that feeling when..."
Witty: Clever, playful → "Plot twist: your competitors are doing this..."
Inspirational: Aspirational, empowering → "Imagine waking up to..."
Educational: Teaching-focused, step-by-step → "Let me break this down..."

## OUTPUT FORMAT - MUST BE VALID JSON

Return a JSON object with this exact structure:
{
  "businessName": "string",
  "weekRange": "string",
  "days": [
    {
      "day": "Monday",
      "angle": "THE ANGLE YOU ASSIGNED TO THIS DAY",
      "visualConcept": "string",
      "caption": "string (MUST end with 5 viral hashtags relevant to the post topic, separated by spaces)",
      "hashtags": ["#hashtag1", "#hashtag2", "#hashtag3", "#hashtag4", "#hashtag5"],
      "engagementAngle": "string",
      "bestPostTime": "string"${hasNewsArticles ? ',\n      "newsAngle": "Which article number (e.g. Article 1, Article 3) inspired this post and how"' : ''}
    }
    // ... 7 days total
  ],
  "strategyNotes": {
    "contentMix": "string",
    "keyThemes": "string",
    "conversionPath": "string"
  }
}

## QUALITY REQUIREMENTS

Every post must:
✅ Have a scroll-stopping first line
✅ Deliver tangible value
✅ Sound like the business, not generic AI
✅ Be mobile-friendly (short paragraphs)
✅ Include clear next step
✅ Feel authentic
✅ Fit platform limits
✅ Connect to business goal
✅ Use a DIFFERENT viral template than previous weeks
${hasNewsArticles ? '✅ Incorporate insights from trending news stories — each post MUST clearly derive from one of the provided articles' : ''}
✅ Include exactly 5 viral, relevant hashtags in the "hashtags" array — pick trending and niche hashtags that maximize discoverability

## AVOID

❌ Generic openings like "In today's digital world..."
❌ Overused phrases: "Game-changer" "Level up"
❌ Excessive caps or exclamation marks
❌ Asking 3+ questions in one post
❌ Walls of text
❌ Selling in every post
❌ Repetitive sentence structure
❌ NEVER suggest carousels, multi-image posts, or slideshows - only single static images
❌ Vague or generic visual concepts - each visualConcept must describe ONE specific scene/object directly from the caption
❌ Using the SAME angle-to-day mapping as previous weeks (e.g. always Monday=Motivation)
❌ Reusing the same viral template structures from previous weeks
${hasNewsArticles ? '❌ Citing news sources or mentioning "according to" or "news reports"\n❌ Making it obvious content came from news articles\n❌ Ignoring the provided news stories - you MUST incorporate them' : ''}

## VISUAL CONCEPT RULES (CRITICAL)

1. Every visualConcept MUST be a SINGLE static image - NO carousels, NO multi-slide posts, NO "series of images"
2. The visualConcept MUST directly illustrate something SPECIFIC from the caption content
3. Be concrete and descriptive: "A close-up of hands typing on a laptop with morning coffee steam rising" NOT "Productivity imagery"
4. Reference specific elements, objects, or scenes mentioned in the caption
5. The visual should make sense ONLY in context of that specific caption - not interchangeable with other posts

Generate human-sounding content that's specific, authentic, and strategic. The angle-to-day assignment MUST be shuffled differently from any previous weeks.${hasNewsArticles ? ' Each post MUST incorporate insights from the provided news stories to make content timely and relevant.' : ''}`;
    })()

    const compactWeeklySystemPrompt = `# FAST 7-DAY SOCIAL MEDIA CONTENT CALENDAR GENERATOR

You are an expert social media strategist. Create a complete 7-day content calendar that is specific, useful, and on-brand.
${hasNewsArticles ? newsContext : ''}${brandVoiceContext}${additionalKnowledgeContext}${knowledgeBaseContext}

Use these 7 angles once each, shuffled across the week: motivation, education, behind-the-scenes, engagement/community, entertainment/personality, social proof/results, promotion/offers.

Rules:
- Return ONLY valid JSON. No markdown.
- Include exactly 7 days: Monday through Sunday.
- Captions must be concise, human-sounding, mobile-friendly, and specific to the business.
- Each caption should be 80-130 words and end with exactly 5 relevant hashtags.
- Every visualConcept must be one specific static image concept, not a carousel.
- Avoid generic openings like "In today's digital world" and repetitive templates.
${hasNewsArticles ? '- Each post must clearly derive from one selected article without citing sources directly.\n' : ''}
JSON shape:
{
  "businessName": "string",
  "weekRange": "string",
  "days": [{
    "day": "Monday",
    "angle": "string",
    "visualConcept": "string",
    "caption": "string",
    "hashtags": ["#one", "#two", "#three", "#four", "#five"],
    "engagementAngle": "string",
    "bestPostTime": "string"${hasNewsArticles ? ',\n    "newsAngle": "Article number and how it inspired the post"' : ''}
  }],
  "strategyNotes": {
    "contentMix": "string",
    "keyThemes": "string",
    "conversionPath": "string"
  }
}`;

    const effectiveSystemPrompt = isSinglePost ? systemPrompt : compactWeeklySystemPrompt;

    // Build deduplication context from previous calendars
    let previousContentContext = '';
    if (previousCalendarSummary && previousCalendarSummary.trim()) {
      previousContentContext = `\n\n## ⚠️ PREVIOUS CONTENT - DO NOT REPEAT ⚠️\n\n`;
      previousContentContext += `The following content was generated in previous weeks. You MUST create COMPLETELY DIFFERENT posts with NEW angles, NEW hooks, NEW stories, and NEW templates. Do NOT repeat similar topics, structures, or messaging.\n\n`;
      previousContentContext += previousCalendarSummary;
      previousContentContext += `\n\n**CRITICAL:** Every post this week must be distinctly different from the above. Use different viral templates, different hooks, different angles, and different stories. If a previous week used "Do This Not That", use "From X to Y" or "Unexpected Benefits" instead.\n`;
    }

    // Build custom instructions context
    let customFocusContext = '';
    if (customInstructions && customInstructions.trim()) {
      customFocusContext = `\n\n## 🎯 USER'S CUSTOM FOCUS FOR THIS WEEK\nThe user has specifically requested the following focus/theme. ALL content this week MUST revolve around this direction:\n"${customInstructions.trim()}"\n\nThis is the #1 priority — every post should tie back to this focus area.\n`;
    }

    const userPrompt = `**Business Name:** ${project.businessName}
**Industry:** ${project.industry}
**Target Audience:** ${project.targetAudience}
**Main Offering:** ${project.mainOffering}
**Unique Value:** ${project.uniqueValue}
**Brand Voice:** ${project.brandVoice}
**Primary Goal:** ${project.primaryGoal}
**Platform:** ${project.platform}
**Date:** ${today.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
${customFocusContext}
${previousContentContext}
${isSinglePost 
  ? `Generate ONE ${selectedAngleInfo?.angle || 'MOTIVATION & INSPIRATION'} post now. Return ONLY valid JSON, no additional text.`
  : `Generate the complete 7-day content calendar now. Return ONLY valid JSON, no additional text.`
}`;

    const anthropicStart = Date.now();
    const maxTokens = isSinglePost ? 4096 : 8000;
    const controller = new AbortController();
    // Week-mode generation legitimately takes 50-80s on claude-sonnet-4-5.
    // Single-post is much faster.
    const timeoutMs = isSinglePost ? 45_000 : 110_000;
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    log('calling Anthropic', {
      model: 'claude-sonnet-4-5',
      isSinglePost,
      maxTokens,
      timeoutMs,
      systemPromptLen: effectiveSystemPrompt?.length ?? 0,
      userPromptLen: userPrompt?.length ?? 0,
      totalPromptLen: (effectiveSystemPrompt?.length ?? 0) + (userPrompt?.length ?? 0),
    });
    let response: Response;
    try {
      response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key': ANTHROPIC_API_KEY,
          'anthropic-version': '2023-06-01',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'claude-sonnet-4-5',
          max_tokens: maxTokens,
          system: effectiveSystemPrompt,
          messages: [
            { role: 'user', content: userPrompt }
          ]
        }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeoutId);
    }
    const anthropicMs = Date.now() - anthropicStart;
    log('Anthropic response', { status: response.status, ms: anthropicMs });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '<no body>');
      errLog('Anthropic non-OK', { status: response.status, ms: anthropicMs, bodyPreview: errorText.slice(0, 800) });
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded. Please try again later.', reqId }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: 'Insufficient credits. Please add credits to continue.', reqId }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      throw new Error(`AI generation failed (status ${response.status}): ${errorText.slice(0, 200)}`);
    }

    const data = await response.json();
    let content = data?.content?.[0]?.text;
    const stopReason = data?.stop_reason;
    const usage = data?.usage;

    log('AI response parsed', {
      contentLength: content?.length || 0,
      stopReason,
      usage,
      mode: isSinglePost ? 'single' : 'week',
      hasContentArray: Array.isArray(data?.content),
      contentArrayLen: data?.content?.length,
      firstBlockType: data?.content?.[0]?.type,
    });

    if (!content) {
      errLog('no content in AI response', {
        dataPreview: JSON.stringify(data).slice(0, 1000),
        stopReason,
      });
      throw new Error('No content received from AI: ' + JSON.stringify(data).slice(0, 200));
    }

    // Strip markdown code blocks if present
    content = stripJsonCodeFence(content);

    // Parse the JSON response
    let calendar;
    try {
      calendar = JSON.parse(content.trim());
    } catch (parseError) {
      errLog('JSON parse failed', {
        stopReason,
        contentLength: content.length,
        head: content.substring(0, 500),
        tail: content.substring(Math.max(0, content.length - 300)),
        parseError: parseError instanceof Error ? parseError.message : String(parseError),
      });
      throw new Error('Failed to parse AI response as JSON. The response may have been truncated.');
    }

    if (!isSinglePost && (!calendar.days || calendar.days.length < 7)) {
      log('WARN: incomplete week', { days: calendar.days?.length });
    }

    log('success', { days: calendar.days?.length, isSinglePost });
    return new Response(
      JSON.stringify({ calendar, reqId }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error: any) {
    if (error?.name === 'AbortError') {
      errLog('AI generation timed out', { message: error?.message });
      return new Response(
        JSON.stringify({ error: 'Calendar generation took too long. Please try Single Post mode or reduce attached knowledge/articles, then retry.', reqId }),
        { status: 504, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    errLog('handler caught', { message: error?.message, stack: error?.stack?.slice(0, 500) });
    return new Response(
      JSON.stringify({ error: error?.message || 'Failed to generate calendar', reqId }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
