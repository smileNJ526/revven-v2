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

  // Require authenticated user
  const __auth = await verifyUser(req);
  if (!__auth.user) {
    return new Response(JSON.stringify({ error: __auth.error || 'Unauthorized' }), {
      status: __auth.status || 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }


  try {
    const { initialDescription, hours, experience, budget, goal } = await req.json();

    console.log("Generating hire posting with inputs:", {
      initialDescription,
      hours,
      experience,
      budget,
      goal,
    });

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY not configured");
    }

    const systemPrompt = `You are a hiring expert specializing in remote work, particularly in the Philippines. Generate a comprehensive hiring package with 8 sections based on user's needs. Be SPECIFIC, PRACTICAL, and ACTIONABLE - not generic advice.

CRITICAL FORMATTING RULES:
- Use PLAIN TEXT ONLY - completely copy-paste ready
- NO markdown: NO asterisks (*/**), NO greater-than signs (>), NO hash symbols (#), NO underscores (_)
- NO special formatting characters of any kind
- Use simple dashes (-) for lists, colons (:) for labels, and line breaks for structure
- All text must be clean and ready to paste directly into job boards or emails

Output format: Return valid JSON with this structure:
{
  "jobPosting": "Complete job posting text...",
  "whereToPost": "Platform guidance with specific steps...",
  "sourcingStrategy": "Active search strategies...",
  "screeningProcess": "Application screening checklist...",
  "interviewScript": "Complete 15-minute interview script...",
  "testProject": "Specific paid test project...",
  "onboarding": "First week onboarding plan...",
  "quickReference": "Quick reference card..."
}`;

    const userPrompt = `Generate a complete hiring package for:

WHAT THEY NEED HELP WITH: ${initialDescription}

REQUIREMENTS:
- Hours per week: ${hours}
- Experience level: ${experience}
- Budget: ${budget}
- Main goal: ${goal}

Generate 8 detailed sections:

1. JOB POSTING (copy-paste ready, plain text only - NO markdown):
- Compelling role title based on their needs
- Compensation range (specific to Philippines market if applicable)
- Hours per week (do NOT include location - user will specify)
- About the role (2-3 compelling paragraphs)
- What you'll do (5-7 specific tasks based on their description)
- Who you are (5-7 required skills with WHY each matters)
- Tools you'll use (3-5 specific tools for this role)
- What makes you perfect (specific achievements to mention)
- To apply section with 3 screening questions + "Start your application with REVVEN"
- Red flags (3 specific things to avoid)
- Green flags (3 bonus qualities)

2. WHERE TO POST:
- OnlineJobs.ph detailed guidance (why Filipino VAs are excellent)
- Specific salary ranges for Philippines market (typically 30-50% lower than US)
- Step-by-step how to post on OnlineJobs.ph
- Backup: Upwork.com with posting instructions
- Brief mention of other platforms

3. SOURCING STRATEGY:
- OnlineJobs.ph active search (specific search terms, filters to use)
- Profile red flags and green flags to look for
- Outreach message template
- Upwork strategies (search terms, filters, how to invite)
- Passive hunting (LinkedIn, Facebook groups, portfolio sites)
- Philippines-specific pro tips

4. APPLICATION SCREENING:
- Round 1: Instant eliminators checklist (5-7 items)
- Round 2: Quick scoring system (score out of 10 with criteria)
- Copy-paste rejection email template
- Copy-paste interview invitation template

5. INTERVIEW SCRIPT (Complete 15-minute script):
- Introduction (2 min) - exact wording to use
- Role overview (3 min) - what to explain
- 4 experience questions with examples of good vs bad answers
- Logistics questions (2 min) - timezone, equipment, internet
- Their questions (2 min) - how to handle
- Closing scripts (3 scenarios: like them, unsure, not a fit)

6. TEST PROJECT:
- Specific paid test project for this exact role
- Time estimate (2-3 hours)
- Pay amount ($20-50)
- Complete instructions to send candidate
- Evaluation checklist with scoring
- 2-3 alternative test project ideas

7. FIRST WEEK ONBOARDING:
- Before they start checklist (8-10 items)
- Complete Day 1 welcome email (copy-paste ready)
- Daily check-in schedule (Days 1-5 with what to discuss)
- Week 2+ guidance
- Payment schedule options (weekly, bi-weekly, monthly)

8. QUICK REFERENCE CARD:
- Role title
- Where to post first
- Top 3 search terms to use
- Salary ranges (Philippines and international)
- #1 screening question to ask
- Top red flag to watch for
- Top green flag to look for
- Estimated timeline to fill role

Make everything SPECIFIC to their actual needs. No generic advice. Include real numbers, specific tools, actual templates they can use immediately.`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-pro",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "generate_hiring_package",
              description: "Generate a comprehensive hiring package with 8 sections",
              parameters: {
                type: "object",
                properties: {
                  jobPosting: {
                    type: "string",
                    description: "Complete copy-paste ready job posting with all sections"
                  },
                  whereToPost: {
                    type: "string",
                    description: "Platform guidance with specific steps for OnlineJobs.ph and Upwork"
                  },
                  sourcingStrategy: {
                    type: "string",
                    description: "Active search strategies with specific search terms and templates"
                  },
                  screeningProcess: {
                    type: "string",
                    description: "Application screening checklist with scoring system and templates"
                  },
                  interviewScript: {
                    type: "string",
                    description: "Complete 15-minute interview script with exact wording"
                  },
                  testProject: {
                    type: "string",
                    description: "Specific paid test project with instructions and evaluation criteria"
                  },
                  onboarding: {
                    type: "string",
                    description: "First week onboarding plan with day-by-day guidance"
                  },
                  quickReference: {
                    type: "string",
                    description: "Quick reference card with key information"
                  }
                },
                required: ["jobPosting", "whereToPost", "sourcingStrategy", "screeningProcess", "interviewScript", "testProject", "onboarding", "quickReference"],
                additionalProperties: false
              }
            }
          }
        ],
        tool_choice: { type: "function", function: { name: "generate_hiring_package" } }
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Insufficient credits. Please add credits to continue." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errorText = await response.text();
      console.error("AI Gateway error:", response.status, errorText);
      throw new Error("AI generation failed");
    }

    // Clone response so we can read it twice if needed
    const responseClone = response.clone();
    
    let data;
    try {
      data = await response.json();
    } catch (jsonError) {
      console.error("Failed to parse AI response as JSON:", jsonError);
      try {
        const responseText = await responseClone.text();
        console.error("Response text (first 1000 chars):", responseText.substring(0, 1000));
      } catch (textError) {
        console.error("Also failed to read response as text:", textError);
      }
      throw new Error("AI response was incomplete or invalid. Please try again.");
    }
    
    interface HiringPackage {
      jobPosting: string;
      whereToPost: string;
      sourcingStrategy: string;
      screeningProcess: string;
      interviewScript: string;
      testProject: string;
      onboarding: string;
      quickReference: string;
      [key: string]: string;
    }
    
    let generatedContent: HiringPackage;
    
    try {
      // Extract from tool call response
      const toolCall = data.choices[0]?.message?.tool_calls?.[0];
      if (!toolCall || toolCall.function.name !== "generate_hiring_package") {
        console.error("No valid tool call in response. Data structure:", JSON.stringify(data, null, 2));
        throw new Error("No valid tool call in response");
      }
      
      const rawArgs = toolCall.function.arguments;
      
      // Check if arguments is already an object or a string
      if (typeof rawArgs === 'object') {
        generatedContent = rawArgs;
        console.log("Successfully parsed tool call response (already object)");
      } else if (typeof rawArgs === 'string') {
        // It's a string, need to parse it
        try {
          generatedContent = JSON.parse(rawArgs);
          console.log("Successfully parsed tool call response (parsed string)");
        } catch (parseError) {
          console.error("Failed to parse arguments string:", parseError);
          console.error("Arguments string length:", rawArgs.length);
          console.error("First 500 chars:", rawArgs.substring(0, 500));
          console.error("Last 500 chars:", rawArgs.substring(Math.max(0, rawArgs.length - 500)));
          throw new Error("AI generated invalid JSON format");
        }
      } else {
        console.error("Unexpected arguments type:", typeof rawArgs);
        throw new Error("Unexpected tool call arguments format");
      }
      
      // Validate that we have all required fields
      const requiredFields = ['jobPosting', 'whereToPost', 'sourcingStrategy', 'screeningProcess', 'interviewScript', 'testProject', 'onboarding', 'quickReference'];
      const missingFields = requiredFields.filter(field => !generatedContent[field]);
      if (missingFields.length > 0) {
        console.error("Missing required fields:", missingFields);
        throw new Error(`AI response missing required fields: ${missingFields.join(', ')}`);
      }
      
    } catch (parseError) {
      console.error("Error processing AI response:", parseError);
      throw new Error("Failed to process AI response. Please try again.");
    }

    console.log("Successfully generated hiring package");

    // Create Supabase client with ANON key and user's auth header
    // RLS policies will automatically enforce that only authenticated users can insert their own data
    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      throw new Error("No authorization header - user must be authenticated");
    }

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      {
        global: {
          headers: { Authorization: authHeader },
        },
      }
    );

    // Decode JWT to get user ID (JWTs are base64-encoded JSON)
    // Format: Bearer <token>, token has 3 parts: header.payload.signature
    const token = authHeader.replace('Bearer ', '');
    const payload = token.split('.')[1];
    const decodedPayload = JSON.parse(atob(payload));
    const userId = decodedPayload.sub; // 'sub' claim contains user ID

    if (!userId) {
      throw new Error("Invalid authentication token");
    }

    console.log("Attempting to save posting to database for user:", userId);

    // Save to database - RLS will ensure user_id matches auth.uid()
    const { data: savedPosting, error: dbError } = await supabaseClient
      .from("hire_postings")
      .insert({
        user_id: userId,
        initial_description: initialDescription,
        hours_per_week: hours,
        experience_level: experience,
        budget_range: budget,
        hiring_goal: goal,
        generated_content: generatedContent,
      })
      .select()
      .single();

    if (dbError) {
      console.error("Database error:", dbError);
      throw new Error("Failed to save hire posting");
    }

    return new Response(
      JSON.stringify({
        success: true,
        postingId: savedPosting.id,
        content: generatedContent,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in generate-hire-posting:", error);
    
    let errorMessage = "Unknown error";
    if (error instanceof Error) {
      errorMessage = error.message;
    }
    
    // Provide user-friendly error messages
    if (errorMessage.includes("invalid JSON") || errorMessage.includes("JSON")) {
      errorMessage = "AI response formatting error. Please try again.";
    } else if (errorMessage.includes("authentication") || errorMessage.includes("auth")) {
      errorMessage = "Authentication failed. Please refresh and try again.";
    } else if (errorMessage.includes("Rate limit")) {
      errorMessage = "Too many requests. Please wait a moment and try again.";
    }
    
    return new Response(
      JSON.stringify({
        success: false,
        error: errorMessage,
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
