import { createClient } from "npm:@supabase/supabase-js@2.58.0";
import { verifyUser } from "../_shared/auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const auth = await verifyUser(req);
    if (!auth.user) {
      return new Response(JSON.stringify({ error: auth.error || 'Unauthorized' }), {
        status: auth.status || 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { email_id } = await req.json();

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const lovableApiKey = Deno.env.get("LOVABLE_API_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get email + verify ownership via the parent competitor
    const { data: email, error: emailError } = await supabase
      .from("competitor_emails")
      .select("*, competitors!inner(user_id)")
      .eq("id", email_id)
      .single();

    if (emailError || !email) {
      throw new Error("Email not found");
    }
    if ((email as any).competitors?.user_id !== auth.user.id) {
      return new Response(JSON.stringify({ error: 'Access denied' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const prompt = `You are a world-class direct response copywriter analyzing a competitor's email.

EMAIL CONTENT:
Subject: ${email.subject_line}
Body: ${email.plain_text_body}

Analyze this email and provide detailed scoring with actionable recommendations. Return ONLY a valid JSON object with this exact structure:

{
  "offer_analysis": {
    "price_point": "number or null",
    "offer_type": "product|course|service|consultation|lead_magnet|none",
    "urgency_level": "none|low|medium|high|critical"
  },
  "copy_mechanics": {
    "framework": "PAS|AIDA|FAB|Story|Other",
    "emotional_triggers": ["array of trigger names"],
    "hook_type": "curiosity|problem|story|stat|question|other",
    "cta_primary": "text of main call to action",
    "cta_count": 0,
    "proof_elements": ["testimonial|case_study|stats|credentials"]
  },
  "voice_characteristics": {
    "sentence_length_avg": 0,
    "tone": ["conversational|urgent|educational|bold"],
    "reading_level": 0
  },
  "scoring": {
    "subject_line_score": 0,
    "subject_line_feedback": "specific feedback on subject line strength, length, curiosity, clarity",
    "copy_quality_score": 0,
    "copy_quality_feedback": "feedback on storytelling, flow, persuasiveness, clarity",
    "cta_score": 0,
    "cta_feedback": "feedback on CTA clarity, urgency, placement, effectiveness",
    "effectiveness_score": 0
  },
  "recommendations": {
    "subject_line": [
      {"issue": "specific problem found", "suggestion": "how to fix it", "priority": "high|medium|low"}
    ],
    "copy_quality": [
      {"issue": "specific problem found", "suggestion": "how to fix it", "priority": "high|medium|low"}
    ],
    "cta": [
      {"issue": "specific problem found", "suggestion": "how to fix it", "priority": "high|medium|low"}
    ],
    "overall": [
      {"issue": "specific problem found", "suggestion": "how to fix it", "priority": "high|medium|low"}
    ]
  },
  "key_insights": ["insight 1", "insight 2", "insight 3"],
  "overall_score": 0
}

Score each category 0-100 where:
- 0-30: Poor (needs major improvement)
- 31-60: Fair (needs improvement)
- 61-80: Good (solid performance)
- 81-100: Excellent (best practices)

For recommendations, provide 2-4 specific, actionable suggestions per category based on the scores. Each recommendation should:
- Identify a concrete issue
- Provide a clear fix
- Be prioritized as high (critical fix), medium (important improvement), or low (nice to have)

Return ONLY the JSON, no other text.`;

    // Call Lovable AI
    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${lovableApiKey}`,
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Lovable AI error:", response.status, errorText);
      
      if (response.status === 429) {
        throw new Error("Rate limit exceeded. Please try again later.");
      }
      if (response.status === 402) {
        throw new Error("AI usage limit reached. Please add credits to continue.");
      }
      
      throw new Error("AI analysis failed");
    }

    const data = await response.json();
    let analysisText = data.choices[0].message.content;
    
    // Strip markdown code blocks if present - handle all variations
    analysisText = analysisText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();
    
    console.log("Cleaned analysis text:", analysisText.substring(0, 200));
    
    const analysis = JSON.parse(analysisText);
    
    // Log AI usage
    const { logAIUsage } = await import('../_shared/usage-tracking.ts');
    
    // Get competitor to get user_id
    const { data: competitor } = await supabase
      .from('competitors')
      .select('user_id')
      .eq('id', email.competitor_id)
      .single();
    
    if (competitor) {
      await logAIUsage(supabase, {
        userId: competitor.user_id,
        featureType: 'analyze_competitor_email',
        model: 'google/gemini-2.5-flash',
        inputTokens: 0, // Lovable AI doesn't provide token counts in the same way
        outputTokens: 0,
        metadata: { email_id: email.id, subject: email.subject_line }
      });
    }

    // Extract image and link URLs
    const extractImageUrls = (html: string): string[] => {
      const imgRegex = /<img[^>]+src="([^">]+)"/g;
      const urls: string[] = [];
      let match;
      while ((match = imgRegex.exec(html)) !== null) {
        urls.push(match[1]);
      }
      return urls;
    };

    const extractLinks = (html: string): string[] => {
      const linkRegex = /<a[^>]+href="([^">]+)"/g;
      const urls: string[] = [];
      let match;
      while ((match = linkRegex.exec(html)) !== null) {
        urls.push(match[1]);
      }
      return urls;
    };

    const images = extractImageUrls(email.html_body || "");
    const links = extractLinks(email.html_body || "");

    // Save analysis
    const { error: analysisError } = await supabase
      .from("competitor_email_analysis")
      .insert({
        email_id: email.id,
        copy_framework: analysis.copy_mechanics.framework,
        emotional_triggers: analysis.copy_mechanics.emotional_triggers,
        hook_type: analysis.copy_mechanics.hook_type,
        cta_primary: analysis.copy_mechanics.cta_primary,
        cta_count: analysis.copy_mechanics.cta_count,
        proof_elements: analysis.copy_mechanics.proof_elements,
        voice_characteristics: analysis.voice_characteristics,
        offer_detected: analysis.offer_analysis.price_point !== null,
        offer_price: analysis.offer_analysis.price_point,
        offer_type: analysis.offer_analysis.offer_type,
        urgency_level: analysis.offer_analysis.urgency_level,
        images_urls: images,
        links_extracted: links,
        key_insights: analysis.key_insights,
        overall_score: analysis.overall_score,
        subject_line_score: analysis.scoring.subject_line_score,
        subject_line_feedback: analysis.scoring.subject_line_feedback,
        copy_quality_score: analysis.scoring.copy_quality_score,
        copy_quality_feedback: analysis.scoring.copy_quality_feedback,
        cta_score: analysis.scoring.cta_score,
        cta_feedback: analysis.scoring.cta_feedback,
        effectiveness_score: analysis.scoring.effectiveness_score,
        recommendations: analysis.recommendations || {},
      });

    if (analysisError) throw analysisError;

    // Mark email as analyzed
    const { error: updateError } = await supabase
      .from("competitor_emails")
      .update({ is_analyzed: true })
      .eq("id", email.id);

    if (updateError) throw updateError;

    console.log(`✅ Email ${email.id} analyzed successfully`);

    // Track offer if detected
    if (analysis.offer_analysis.price_point !== null) {
      try {
        await supabase.functions.invoke('track-offer', {
          body: { email_id }
        });
        console.log(`📊 Offer tracking initiated for email ${email.id}`);
      } catch (offerError) {
        console.error('Offer tracking failed (non-fatal):', offerError);
      }
    }

    // Analyze landing page from primary CTA link
    if (links.length > 0) {
      try {
        // Filter out signature/footer links
        const signaturePatterns = [
          'facebook.com', 'twitter.com', 'instagram.com', 'linkedin.com',
          'unsubscribe', 'manage-preferences', 'privacy', 'terms',
          'emailbadge.com', 'mailchimp.com', 'constant-contact.com'
        ];
        
        const primaryLink = links.find(link => 
          !signaturePatterns.some(pattern => link.toLowerCase().includes(pattern))
        );

        if (primaryLink) {
          await supabase.functions.invoke('analyze-landing-page', {
            body: { 
              email_id: email.id,
              cta_url: primaryLink,
              email_subject: email.subject_line
            }
          });
          console.log(`🔗 Landing page analysis initiated: ${primaryLink}`);
        }
      } catch (lpError) {
        console.error('Landing page analysis failed (non-fatal):', lpError);
      }
    }

    return new Response(
      JSON.stringify({ success: true }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Analysis error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
