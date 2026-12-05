export interface BrandVoiceQuestion {
  id: number;
  module: string;
  section: string;
  question: string;
  options?: string[];
  introText?: string;
}

export const BRAND_VOICE_LITE_QUESTIONS: BrandVoiceQuestion[] = [
  { 
    id: 1, 
    module: "Brand DNA", 
    section: "Origin Story", 
    question: "Tell me the complete story of why you started this business. What problem were you trying to solve, what frustration did you experience personally, and what transformation do you want to create in the world? Don't just tell me what you do - tell me WHY you do it.",
    introText: "Recording Instructions: Find a quiet space with minimal background noise. Either click microphone button and speak clearly at a conversational pace or type answers. Answer each question completely - don't rush. Aim for 2-3 minutes per question minimum."
  },
  { 
    id: 2, 
    module: "Brand DNA", 
    section: "Customer Pain Points", 
    question: "Describe your ideal customer at 2 AM when they can't sleep because of the problem you solve. What are they worried about? What are they desperately wanting? What words do THEY use to describe their problem - not industry jargon, but their actual language?"
  },
  { 
    id: 3, 
    module: "Brand DNA", 
    section: "Transformation Promise", 
    question: "If someone uses your product or service and gets the absolute best possible result, paint me a picture of their life 6 months later. How do they feel? What's different? What can they now do that they couldn't before? Be specific and emotional."
  },
  { 
    id: 4, 
    module: "Brand DNA", 
    section: "Unique Mechanism", 
    question: "What's your 'secret sauce'? What do you do differently than everyone else in your space? If a competitor tried to copy you tomorrow, what's the one thing they couldn't replicate? What's your unfair advantage?"
  },
  { 
    id: 5, 
    module: "Brand DNA", 
    section: "Customer Avatar", 
    question: "Describe your best customer like they're sitting across from you at dinner. What do they do for work? What do they worry about? What do they value? What websites do they visit? What keeps them up at night? What makes them feel successful?"
  },
  { 
    id: 6, 
    module: "Brand DNA", 
    section: "Brand Personality", 
    question: "If your brand was a person at a party, describe their personality. Are they the wise mentor, the rebellious disruptor, the trusted friend, the no-nonsense expert? How do they speak? What would they never say? What's their energy like?"
  },
  { 
    id: 7, 
    module: "Brand DNA", 
    section: "Objections & Skepticism", 
    question: "What's the biggest reason people DON'T buy from you? What objections do you hear most often? What are they skeptical about? What bad experiences have they had with competitors? What's their biggest fear about making the wrong choice?"
  },
  { 
    id: 8, 
    module: "Brand DNA", 
    section: "Success Stories", 
    question: "Tell me about your best success story - not just the results, but the emotional journey. How did the customer feel before, during, and after? What did they say about their experience? What transformation surprised even you?"
  },
  { 
    id: 9, 
    module: "Brand DNA", 
    section: "Market Position", 
    question: "Who do people currently turn to when they have the problem you solve? Who do you consider your biggest competitors, and what do customers complain about with those options? How do you position yourself against the status quo?"
  },
  { 
    id: 10, 
    module: "Brand DNA", 
    section: "Values & Beliefs", 
    question: "What do you believe about your industry that others don't? What myths do you want to bust? What standards do you hold that others compromise on? What would you never do for money? What principles guide every decision you make?"
  }
];

export const BRAND_VOICE_QUESTIONS: BrandVoiceQuestion[] = [
  // MODULE 1: PRODUCT/OFFER DETAILS
  { id: 1, module: "Product/Offer Details", section: "About What You're Selling", question: "What exactly are you selling? Describe it in detail." },
  { id: 2, module: "Product/Offer Details", section: "About What You're Selling", question: "What are ALL the features of your product/service?" },
  { id: 3, module: "Product/Offer Details", section: "About What You're Selling", question: "What are the BENEFITS of each feature? What does each feature actually do for the customer?" },
  { id: 4, module: "Product/Offer Details", section: "About What You're Selling", question: "What is the #1 benefit or transformation your product delivers?" },
  { id: 5, module: "Product/Offer Details", section: "About What You're Selling", question: "What problem does your product solve?" },
  { id: 6, module: "Product/Offer Details", section: "About What You're Selling", question: "How is your product different from competitors? What makes it unique?" },
  { id: 7, module: "Product/Offer Details", section: "About What You're Selling", question: "What do you do better than anyone else?" },
  { id: 8, module: "Product/Offer Details", section: "About What You're Selling", question: "Why did you create this product/service?" },
  { id: 9, module: "Product/Offer Details", section: "The Offer Details", question: "What exactly will they receive when they purchase?" },
  { id: 10, module: "Product/Offer Details", section: "The Offer Details", question: "What's the price?" },
  { id: 11, module: "Product/Offer Details", section: "The Offer Details", question: "Are there payment options available?" },
  { id: 12, module: "Product/Offer Details", section: "The Offer Details", question: "What bonuses or extras are included?" },
  { id: 13, module: "Product/Offer Details", section: "The Offer Details", question: "Is there a guarantee? What are the terms?" },
  { id: 14, module: "Product/Offer Details", section: "The Offer Details", question: "Is this a limited-time offer? Any scarcity or urgency elements?" },
  { id: 15, module: "Product/Offer Details", section: "The Offer Details", question: "What's the call-to-action? What do you want them to do?" },

  // MODULE 2: AUDIENCE INTELLIGENCE
  { id: 16, module: "Audience Intelligence", section: "Who They Are", question: "Who is your ideal customer? Tell me about their age, gender, income, location, what they do for work." },
  { id: 17, module: "Audience Intelligence", section: "Who They Are", question: "What does a typical day look like for them?" },
  { id: 18, module: "Audience Intelligence", section: "Who They Are", question: "What are they struggling with right now? What keeps them up at night?" },
  { id: 19, module: "Audience Intelligence", section: "Who They Are", question: "What are their biggest frustrations related to the problem you solve?" },
  { id: 20, module: "Audience Intelligence", section: "Who They Are", question: "What have they already tried that didn't work?" },
  { id: 21, module: "Audience Intelligence", section: "Who They Are", question: "What are their goals and aspirations?" },
  { id: 22, module: "Audience Intelligence", section: "Who They Are", question: "What are their fears related to this purchase?" },
  { id: 23, module: "Audience Intelligence", section: "Who They Are", question: "What would their life look like if their problem was solved?" },
  { id: 24, module: "Audience Intelligence", section: "Who They Are", question: "Where do they hang out online? What do they read?" },
  { id: 25, module: "Audience Intelligence", section: "Who They Are", question: "What objections might prevent them from buying?" },
  { id: 26, module: "Audience Intelligence", section: "Voice of Customer", question: "When your customers are complaining about their problem - before they find you - what exact words do they use? How do they describe it?" },
  { id: 27, module: "Audience Intelligence", section: "Voice of Customer", question: "And when they talk about what they WANT - their dream outcome - how do they say it?" },
  { id: 28, module: "Audience Intelligence", section: "Voice of Customer", question: "What are the questions they ask you over and over again?" },
  { id: 29, module: "Audience Intelligence", section: "Voice of Customer", question: "Do they ever use metaphors or comparisons? Like 'it feels like...' or 'it's worse than...'" },

  // MODULE 3: YOUR STORY & CREDIBILITY
  { id: 30, module: "Your Story & Credibility", section: "Your Journey", question: "What's your personal story? How did you get into this field?" },
  { id: 31, module: "Your Story & Credibility", section: "Your Journey", question: "What was YOUR struggle with this problem before you found/created the solution?" },
  { id: 32, module: "Your Story & Credibility", section: "Your Journey", question: "What was your 'rock bottom' or turning point moment?" },
  { id: 33, module: "Your Story & Credibility", section: "Your Journey", question: "What did you try that failed before you discovered what works?" },
  { id: 34, module: "Your Story & Credibility", section: "Your Journey", question: "When did you realize you had figured it out?" },
  { id: 35, module: "Your Story & Credibility", section: "Your Journey", question: "What was your first success? How did it feel?" },
  { id: 36, module: "Your Story & Credibility", section: "Your Journey", question: "Why are you so passionate about helping people with this specific problem?" },
  { id: 37, module: "Your Story & Credibility", section: "Your Journey", question: "What personal experience makes you uniquely qualified to help?" },
  { id: 38, module: "Your Story & Credibility", section: "Your Journey", question: "Have you overcome any adversity or obstacles in your journey?" },
  { id: 39, module: "Your Story & Credibility", section: "Your Journey", question: "What do people misunderstand about you or your journey?" },
  { id: 40, module: "Your Story & Credibility", section: "Your Journey", question: "What's a vulnerable truth you're willing to share?" },
  { id: 41, module: "Your Story & Credibility", section: "Your Journey", question: "What mistakes did you make along the way?" },
  { id: 42, module: "Your Story & Credibility", section: "Your Journey", question: "Who were your mentors or influences?" },
  { id: 43, module: "Your Story & Credibility", section: "Story Scenes", question: "Tell me about a specific moment from your journey that really stands out. Where were you? What was happening? How did you feel? Give me the scene with details." },
  { id: 44, module: "Your Story & Credibility", section: "Story Scenes", question: "Walk me through another moment - maybe your rock bottom, or your first win, or when everything clicked. Paint the picture for me." },
  { id: 45, module: "Your Story & Credibility", section: "Story Scenes", question: "Tell me about a time when you helped someone and saw their transformation. What happened? Be specific." },
  { id: 46, module: "Your Story & Credibility", section: "Story Scenes", question: "Is there a mentor, a customer, or even a doubter who played a big role in your story? Tell me about them." },
  { id: 47, module: "Your Story & Credibility", section: "Story Scenes", question: "How did this whole thing start? Take me back to day one." },

  // MODULE 4: PROOF & RESULTS
  { id: 48, module: "Proof & Results", section: "Evidence", question: "Do you have customer testimonials? Tell me about your best ones." },
  { id: 49, module: "Proof & Results", section: "Evidence", question: "Do you have any case studies or success stories? Walk me through one." },
  { id: 50, module: "Proof & Results", section: "Evidence", question: "What specific results have customers achieved? Give me numbers and outcomes." },
  { id: 51, module: "Proof & Results", section: "Evidence", question: "Do you have any credentials, certifications, or awards?" },
  { id: 52, module: "Proof & Results", section: "Evidence", question: "How long have you been in business?" },
  { id: 53, module: "Proof & Results", section: "Evidence", question: "Have you been featured in any media outlets?" },
  { id: 54, module: "Proof & Results", section: "Evidence", question: "Do you have any impressive statistics? Customers served, success rate, years in business?" },

  // MODULE 5: COMPETITIVE POSITIONING
  { id: 55, module: "Competitive Positioning", section: "Market Analysis", question: "Who are your main competitors?" },
  { id: 56, module: "Competitive Positioning", section: "Market Analysis", question: "What do they charge?" },
  { id: 57, module: "Competitive Positioning", section: "Market Analysis", question: "What do they promise?" },
  { id: 58, module: "Competitive Positioning", section: "Market Analysis", question: "What are their weaknesses?" },
  { id: 59, module: "Competitive Positioning", section: "Market Analysis", question: "Why should someone choose you over them?" },
  { id: 60, module: "Competitive Positioning", section: "Market Analysis", question: "What do you stand FOR? Your core values and beliefs?" },
  { id: 61, module: "Competitive Positioning", section: "Market Analysis", question: "What do you stand AGAINST? What are you rebelling against in your industry?" },
  { id: 62, module: "Competitive Positioning", section: "Market Analysis", question: "Complete this sentence: 'Unlike other [your industry], we believe...'" },
  { id: 63, module: "Competitive Positioning", section: "Market Analysis", question: "What's your brand's mission beyond making money?" },

  // MODULE 6: COPYWRITING STYLE SELECTION
  {
    id: 64,
    module: "Copywriting Style Selection",
    section: "Style Preferences",
    introText: "Let's figure out what style of copy fits your brand best. These questions will help us match you with a legendary copywriting style.",
    question: "When it comes to tone, what feels more like you?",
    options: [
      "A) Casual and conversational - like talking to a friend over coffee",
      "B) Professional and authoritative - like a trusted expert or advisor",
      "C) Bold and direct - no-nonsense, straight-shooter"
    ]
  },
  {
    id: 65,
    module: "Copywriting Style Selection",
    section: "Style Preferences",
    question: "What approach resonates with your audience?",
    options: [
      "A) Story-driven - taking them on a journey, sharing experiences",
      "B) Benefit-focused - clear, direct about what they'll get",
      "C) Problem-agitation - really digging into their pain before offering the solution",
      "D) Educational - teaching them something valuable first"
    ]
  },
  {
    id: 66,
    module: "Copywriting Style Selection",
    section: "Style Preferences",
    question: "How do you want to come across?",
    options: [
      "A) Relatable and personal - 'I've been where you are'",
      "B) Expert authority figure - 'I've mastered this and can show you'",
      "C) Rebel/disruptor - 'The industry is lying to you, here's the truth'",
      "D) Caring mentor - 'Let me guide you through this'"
    ]
  },
  {
    id: 67,
    module: "Copywriting Style Selection",
    section: "Style Preferences",
    question: "Energy level - what feels right?",
    options: [
      "A) High energy, urgent, exciting - 'ACT NOW! This is huge!'",
      "B) Calm, thoughtful, steady - 'Let's think this through together'",
      "C) Confident, assured - 'Here's what works, take it or leave it'"
    ]
  },
  {
    id: 68,
    module: "Copywriting Style Selection",
    section: "Style Preferences",
    question: "Length preference for your typical copy:",
    options: [
      "A) Long-form - detailed, comprehensive (think 3000+ word sales letters)",
      "B) Medium - enough to convince but not exhaustive (500-1000 words)",
      "C) Short and punchy - get to the point fast (under 500 words)"
    ]
  },
  {
    id: 69,
    module: "Copywriting Style Selection",
    section: "Style Preferences",
    question: "Do you want your copy to feel more:",
    options: [
      "A) Emotional and inspirational - tugging at heartstrings",
      "B) Logical and data-driven - facts, stats, proof",
      "C) Balanced mix of both"
    ]
  },
  {
    id: 70,
    module: "Copywriting Style Selection",
    section: "Style Preferences",
    question: "Which example feels more like what you'd want to say?",
    options: [
      "Option A (Conversational/Story): \"Here's the thing nobody tells you about [problem]... I learned this the hard way when I [specific story]. And it changed everything.\"",
      "Option B (Direct/Authority): \"After 15 years in this industry, I can tell you with certainty: [solution] is the fastest way to [result]. Here's why...\"",
      "Option C (Problem-Agitation/Emotional): \"You're tired of [problem]. You've tried [failed solution]. And every day you don't fix this, it's costing you [consequence]. But what if there was a way...\""
    ]
  },

  // MODULE 7: PERFORMANCE & CONTEXT
  { id: 71, module: "Performance & Context", section: "What's Worked", question: "Tell me about any marketing materials you currently have - website, emails, ads." },
  { id: 72, module: "Performance & Context", section: "What's Worked", question: "What's worked well in your past marketing? What got the best response?" },
  { id: 73, module: "Performance & Context", section: "What's Worked", question: "What hasn't worked? What flopped?" },
  { id: 74, module: "Performance & Context", section: "What's Worked", question: "What's the goal for this copy? Sales? Leads? Awareness?" },
  { id: 75, module: "Performance & Context", section: "What's Worked", question: "What would make this campaign a success for you? Give me specific metrics." },
  { id: 76, module: "Performance & Context", section: "Quick Fire Round", question: "If you had to write a subject line right now for your business, what would you write? Just off the top of your head." },
  { id: 77, module: "Performance & Context", section: "Quick Fire Round", question: "Pretend I'm your ideal customer and I just landed on your website. What's the first sentence I see? Say it out loud." },
  { id: 78, module: "Performance & Context", section: "Quick Fire Round", question: "Give me your elevator pitch. 30 seconds. Go." },

  // FINAL QUESTIONS
  { id: 79, module: "Final Questions", section: "Wrap Up", question: "Is there anything else I should know that I haven't asked about?" },
  { id: 80, module: "Final Questions", section: "Complete", question: "🎉 Congratulations! You've completed all questions. Click 'Finish' to save your Brand Voice." }
];

export const getTotalQuestions = () => BRAND_VOICE_QUESTIONS.length;

export const getQuestionById = (id: number) => 
  BRAND_VOICE_QUESTIONS.find(q => q.id === id);

export const getModuleProgress = (responses: Map<number, string>) => {
  const modules = new Map<string, { answered: number; total: number }>();
  
  BRAND_VOICE_QUESTIONS.forEach(q => {
    if (!modules.has(q.module)) {
      modules.set(q.module, { answered: 0, total: 0 });
    }
    const module = modules.get(q.module)!;
    module.total++;
    if (responses.has(q.id)) {
      module.answered++;
    }
  });
  
  return modules;
};

// Lite version helper functions
export const getTotalLiteQuestions = () => BRAND_VOICE_LITE_QUESTIONS.length;

export const getLiteQuestionById = (id: number) => {
  return BRAND_VOICE_LITE_QUESTIONS.find(q => q.id === id);
};

export const getLiteModuleProgress = (responses: Map<number, string>) => {
  const modules = new Map<string, { answered: number; total: number }>();
  
  BRAND_VOICE_LITE_QUESTIONS.forEach(q => {
    if (!modules.has(q.module)) {
      modules.set(q.module, { answered: 0, total: 0 });
    }
    const module = modules.get(q.module)!;
    module.total++;
    if (responses.has(q.id)) {
      module.answered++;
    }
  });
  
  return modules;
};