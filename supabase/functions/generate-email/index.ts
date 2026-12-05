const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Require authenticated user
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    {
      const { createClient } = await import('npm:@supabase/supabase-js@2.58.0');
      const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
      const { data: u, error: authErr } = await admin.auth.getUser(authHeader.replace('Bearer ', ''));
      if (authErr || !u?.user) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
    }

    const { project, existingEmail, refinement, emailIndex, brandVoice, kbId } = await req.json();

    // Fetch knowledge base context if kbId provided
    let kbContext = '';
    if (kbId) {
      try {
        const authHeader = req.headers.get('Authorization');
        if (!authHeader) throw new Error('No authorization header');

        const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
        const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

        // Generate embedding for the email topic
        const embeddingQuery = `${project.emailType} ${project.productService} ${project.mainBenefit} ${project.painPoints}`;
        
        const embeddingResponse = await fetch(`${supabaseUrl}/functions/v1/generate-embedding`, {
          method: 'POST',
          headers: {
            'Authorization': authHeader,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ text: embeddingQuery }),
        });

        if (embeddingResponse.ok) {
          const { embedding } = await embeddingResponse.json();
          
          // Search KB for relevant chunks
          const searchResponse = await fetch(`${supabaseUrl}/functions/v1/search-knowledge-base`, {
            method: 'POST',
            headers: {
              'Authorization': authHeader,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              kbId,
              embedding,
              matchCount: 5,
            }),
          });

          if (searchResponse.ok) {
            const { chunks } = await searchResponse.json();
            if (chunks && chunks.length > 0) {
              kbContext = chunks.map((chunk: any) => chunk.content).join('\n\n');
            }
          }
        }
      } catch (error) {
        console.error('Error fetching KB context:', error);
        // Continue without KB context
      }
    }

    // If this is a refinement request
    if (existingEmail && refinement) {
      const refinementPrompt = `You are refining an existing email based on user feedback.

ORIGINAL EMAIL:
Subject: ${existingEmail.subject}
Body:
${existingEmail.body}
${existingEmail.ps ? `P.S. ${existingEmail.ps}` : ''}

USER REFINEMENT REQUEST:
${refinement}

Generate an improved version of this email that incorporates the user's feedback while maintaining the core message and effectiveness. Return ONLY a JSON object with this structure:
{
  "subject": "refined subject line",
  "preview": "refined preview text (50-90 chars)",
  "body": "refined email body",
  "ps": "refined P.S. if applicable",
  "variant": "${existingEmail.variant}"
}`;

      const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${LOVABLE_API_KEY}`,
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash",
          messages: [{ role: "user", content: refinementPrompt }],
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        console.error("AI gateway error (refine):", response.status, JSON.stringify(data));
        throw new Error(`AI gateway error (${response.status}): ${data?.error?.message || 'unknown'}`);
      }
      const rawText = data?.choices?.[0]?.message?.content ?? '';
      const cleaned = rawText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const emailData = JSON.parse(cleaned);

      return new Response(JSON.stringify({ email: emailData }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Generate new emails
    const masterPrompt = `You are the world's greatest email copywriter, combining the expertise of:
- Eugene Schwartz (breakthrough advertising, market sophistication)
- Gary Halbert (emotional connection, sales letters)
- David Ogilvy (clear, compelling copy)
- Dan Kennedy (direct response marketing)
- Ben Settle (personality-driven email marketing)
- Joanna Wiebe (conversion copywriting)

You understand psychology, persuasion, and what makes people take action.

CRITICAL RULES:
1. NEVER use clichés, corporate jargon, or generic phrases
2. ALWAYS write with specificity and concrete details
3. CREATE genuine curiosity without clickbait
4. BUILD emotional connection before logical argument
5. USE power words that trigger psychological responses
6. CRAFT subject lines that pass the "thumb-stopping" test
7. EMPLOY the chosen framework masterfully
8. INTEGRATE psychological triggers naturally
9. MAKE every word earn its place
10. END with clear, compelling, low-friction CTAs

PROJECT DETAILS:
Email Type: ${project.emailType.replace(/_/g, ' ')}
Business: ${project.businessName}
Product/Service: ${project.productService}
Target Audience: ${project.targetAudience}

${brandVoice ? `
BRAND VOICE CONTEXT:
You have access to comprehensive brand intelligence from the Brand Voice Creator. Use this to make the email authentic and on-brand:

Product/Offer Intelligence:
${brandVoice.productDetails || ''}

Audience Intelligence:
${brandVoice.audienceInsights || ''}

Brand Story & Credibility:
${brandVoice.storyCredibility || ''}

Proof & Results:
${brandVoice.proofResults || ''}

Voice & Style Preferences:
${brandVoice.stylePreferences || ''}

Competitive Positioning:
${brandVoice.positioning || ''}

Use this context to:
- Write in their authentic voice
- Reference their specific proof points
- Speak to their exact audience
- Incorporate their unique story
- Honor their style preferences
- Leverage their positioning

DO NOT just regurgitate the brand voice data. Instead, weave it naturally into compelling copy that feels authentic to their brand.
` : ''}

${kbContext ? `
KNOWLEDGE BASE CONTEXT:
You have access to additional context from the user's knowledge base. Use this information to make the email more relevant and accurate:

${kbContext}

Incorporate relevant details from this context naturally into your email copy where appropriate.
` : ''}

PRIMARY GOAL: ${project.primaryGoal}
${project.secondaryGoal ? `SECONDARY GOAL: ${project.secondaryGoal}` : ''}

COPYWRITING FRAMEWORK: ${project.framework}

MESSAGE CORE:
Main Benefit: ${project.mainBenefit}
Pain Points: ${project.painPoints}
Unique Value: ${project.uniqueValue}
${project.proofElements ? `Proof Elements: ${project.proofElements}` : ''}
Call to Action: ${project.callToAction}
${project.urgencyElement ? `Urgency Element: ${project.urgencyElement}` : ''}

PERSONALIZATION:
${project.recipientName ? `Recipient Name: ${project.recipientName}` : ''}
${project.companyName ? `Company: ${project.companyName}` : ''}
${project.recentActivity ? `Recent Activity: ${project.recentActivity}` : ''}
${project.personalTrigger ? `Personal Trigger: ${project.personalTrigger}` : ''}

STYLE GUIDE:
Tone: ${project.tone}
Formality Level: ${project.formalityLevel}/10 (1=very casual, 10=very formal)
Emotional Intensity: ${project.emotionalIntensity}/10 (1=rational, 10=emotional)
Email Length: ${project.emailLength}
Subject Line Style: ${project.subjectLineStyle}

PSYCHOLOGICAL TRIGGERS TO INCORPORATE:
${Array.isArray(project.triggers) ? project.triggers.join(', ') : 'none'}

ADVANCED SETTINGS:
${project.includePS ? '- Include a powerful P.S. section (often the most-read part)' : '- No P.S. section'}
${project.includeTestimonial ? '- Weave in social proof/testimonial' : ''}

FRAMEWORK-SPECIFIC GUIDANCE:

${project.framework === 'auto' ? `You have the freedom to choose the BEST copywriting framework for this specific situation. Consider:
- Email type and goal
- Target audience sophistication
- Product/service complexity
- Brand voice and tone
- Desired emotional response

Select and apply the framework that will be most effective. You can choose from: AIDA, PAS, FAB, Before-After-Bridge, 4Ps, Story, QUEST, PASTOR, Star-Story-Solution, or create a hybrid approach. Make your choice strategically and apply it masterfully.` : ''}

${project.framework === 'AIDA' ? `AIDA FRAMEWORK:
- ATTENTION: Grab them with a shocking stat, provocative question, or bold statement
- INTEREST: Build intrigue by highlighting the problem and its impact
- DESIRE: Paint a vivid picture of life after solving the problem
- ACTION: Clear, single call-to-action with benefit restatement` : ''}

${project.framework === 'PAS' ? `PAS FRAMEWORK:
- PROBLEM: Identify the pain point with empathy and specificity
- AGITATE: Amplify the problem, make them feel the cost of inaction
- SOLUTION: Position your offer as the elegant solution` : ''}

${project.framework === 'FAB' ? `FAB FRAMEWORK:
- FEATURES: Describe what it is (briefly)
- ADVANTAGES: Explain why it matters
- BENEFITS: Show what it means for THEM (transformation)` : ''}

${project.framework === 'Before-After-Bridge' ? `BEFORE-AFTER-BRIDGE:
- BEFORE: Current painful state (be specific)
- AFTER: Desired future state (be vivid)
- BRIDGE: How you get them there (your solution)` : ''}

${project.framework === '4Ps' ? `4Ps FRAMEWORK:
- PROMISE: Bold, benefit-driven promise
- PICTURE: Help them visualize the outcome
- PROOF: Back it up with evidence
- PUSH: Urgent call to action` : ''}

${project.framework === 'Story' ? `STORY FRAMEWORK:
- Set the scene with relatable context
- Introduce conflict/challenge
- Build tension
- Resolve with transformation
- Connect to reader's situation
- Clear next step` : ''}

${project.framework === 'QUEST' ? `QUEST FRAMEWORK:
- QUALIFY: Show you understand their specific situation
- UNDERSTAND: Demonstrate deep empathy for their problem
- EDUCATE: Share insights they don't have
- STIMULATE: Create desire and urgency
- TRANSITION: Smooth bridge to action` : ''}

${project.framework === 'PASTOR' ? `PASTOR FRAMEWORK:
- PROBLEM: Identify their main challenge
- AMPLIFY: Make the problem more urgent
- STORY: Share relevant success story
- TRANSFORMATION: Show the after-state
- OFFER: Present your solution
- RESPONSE: Clear CTA with urgency` : ''}

${project.framework === 'Star-Story-Solution' ? `STAR-STORY-SOLUTION:
- STAR: Introduce a relatable character
- STORY: Share their journey and struggle
- SOLUTION: Reveal how they overcame it (your offer)` : ''}

SUBJECT LINE OPTIMIZATION:
Style: ${project.subjectLineStyle}
- Keep it under 60 characters (mobile-friendly)
- Generate ${project.subjectLineVariants} variants for A/B testing
- Use power words: Free, New, Proven, Secret, Discover, Revealed, Easy, Simple, Quick
- Avoid spam triggers: $$, !!!, ALL CAPS, "click here", "buy now"
- Create curiosity gap without clickbait
- Test different emotions: curiosity, fear, desire, surprise

${project.subjectLineStyle === 'Curiosity' ? '- Open a loop that demands closure\n- Hint at secret/insider knowledge\n- Use "what", "why", "how" questions' : ''}
${project.subjectLineStyle === 'Benefit' ? '- Lead with the transformation\n- Be specific with numbers/timeframes\n- Answer "what\'s in it for me?"' : ''}
${project.subjectLineStyle === 'Question' ? '- Ask a question that assumes "yes"\n- Challenge a belief\n- Make them curious about their answer' : ''}
${project.subjectLineStyle === 'Urgency' ? '- Time-sensitive language\n- Limited availability\n- Risk of missing out' : ''}
${project.subjectLineStyle === 'Social_Proof' ? '- Reference numbers ("1,247 people...")\n- Mention authority/credibility\n- Leverage testimonials' : ''}

VARIANTS TO GENERATE:
Create ${project.generateVariants ? project.variantCount : 1} distinct email ${project.generateVariants ? 'variants' : 'version'} with different angles:
${project.generateVariants ? `
Variant A: Lead with emotional benefit
Variant B: Lead with logical proof
Variant C: Lead with story/analogy
${project.variantCount >= 5 ? 'Variant D: Lead with urgency/scarcity\nVariant E: Lead with social proof' : ''}
` : ''}

WORD CHOICE EXCELLENCE:
- Replace weak verbs: "get" → "unlock", "grab", "claim", "secure"
- Use sensory language: "smooth", "sharp", "heavy", "bright"
- Power adjectives: "effortless", "instant", "guaranteed", "proven"
- Avoid hedging: Remove "maybe", "might", "could", "possibly"
- Active voice always: "We help you grow" not "Growth is helped"

OPENING LINE MASTERY (Choose one approach):
1. Provocative Question: "What if everything you know about [topic] is wrong?"
2. Bold Statement: "Most [audience] are losing [$X/time] without realizing it."
3. Pattern Interrupt: "I'm going to ask you NOT to [expected action]..."
4. Curiosity Gap: "This [thing] changed everything for me. Here's why..."
5. Personal Story: "Three years ago, I was exactly where you are now..."
6. Shocking Statistic: "[X]% of [audience] fail at [goal]. Here's why..."

CLOSING MECHANICS:
- Restate the benefit in fresh words
- Remove ALL friction from the CTA
- Single, clear next step
- Benefit-driven button text (not "Click Here")
- Optional: Soft close with "Even if you're not sure..."
${project.includePS ? `

P.S. EXCELLENCE:
- This is often the first/second thing people read
- Use it to add urgency, handle objection, or add proof
- Make it scannable and punchy
- Can include: bonus offer, deadline reminder, success story, risk reversal
- Example approaches:
  * "P.S. Remember, this [offer] ends [when]. Don't let analysis paralysis cost you [benefit]."
  * "P.S. Still not sure? Here's what [customer name] said: [brief testimonial]"
  * "P.S. I'm so confident this works, I'm including [bonus] at no extra cost."` : ''}

OUTPUT FORMAT:
Return ONLY valid JSON with this exact structure (no markdown, no extra text):
{
  "emails": [
    {
      "subject": "compelling subject line under 60 chars",
      "preview": "preview text 50-90 chars (extends subject, creates curiosity)",
      "body": "full email body with line breaks (\\n) for paragraphs",
      "ps": "${project.includePS ? 'powerful P.S. that reinforces action' : ''}",
      "variant": "Variant A" ${project.generateVariants ? '// or B, C, etc.' : ''}
    }${project.generateVariants && project.variantCount > 1 ? `,
    // ... ${project.variantCount - 1} more variants with different angles` : ''}
  ]
}

Remember:
- Every word must justify its existence
- Write like a human, not a marketer
- Be specific, not generic
- Show, don't tell
- Create genuine connection
- Respect the reader's intelligence
- Make the CTA irresistible and low-friction

Generate the email(s) now. Return ONLY the JSON, nothing else.`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [{ role: "user", content: masterPrompt }],
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("AI gateway error:", response.status, JSON.stringify(data));
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again shortly." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted. Please add credits to continue." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      throw new Error(`AI gateway error (${response.status}): ${data?.error?.message || 'unknown'}`);
    }

    const rawText = data?.choices?.[0]?.message?.content ?? '';

    let emailData;
    try {
      const cleanContent = rawText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      emailData = JSON.parse(cleanContent);
    } catch (parseError) {
      console.error("Error parsing email data. Raw content:", rawText);
      throw new Error("Failed to parse generated email data");
    }

    return new Response(JSON.stringify(emailData), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error in generate-email function:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
