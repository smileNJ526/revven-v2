/**
 * @file Industry template catalog for the Lead Magnet Generator (ported v1 data).
 * @layer feature:lead-magnet-generator (data)
 *
 * Allowed imports: none (dependency-free leaf — pure data + selectors).
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Verbatim copy of src/data/industry-templates.ts (v1) so v2 owns its own data
 * without importing across the strangler-fig seam. Keep in sync only if the v1
 * catalog changes; otherwise this is a stable, self-contained leaf.
 */

export interface IndustryTemplate {
  id: string;
  name: string;
  category: string;
  icon: string;
  description: string;
  
  defaultContext: {
    idealCustomerProfile: string;
    commonPainPoints: string[];
    typicalJourneyStages: string[];
    competitiveFactors: string[];
  };
  
  contentStrategy: {
    recommendedType: "checklist" | "cheat-sheet" | "both";
    optimalItemCount: number;
    sectionStructure: string[];
    mustIncludeTopics: string[];
    provenFormats: string[];
  };
  
  industryIntelligence: {
    keyMetrics: string[];
    commonTools: string[];
    regulations: string[];
    seasonality: string;
    exampleCompanies: string[];
    culturalNuances: string;
  };
  
  promptEnhancements: {
    systemPromptAddition: string;
    exampleScenarios: string[];
    avoidPatterns: string[];
  };
}

export const industryTemplates: IndustryTemplate[] = [
  {
    id: "saas-b2b",
    name: "SaaS (B2B)",
    category: "Technology",
    icon: "Cpu",
    description: "Product adoption, user onboarding, and feature utilization strategies",
    defaultContext: {
      idealCustomerProfile: "Mid-market companies (50-500 employees) looking to improve team productivity and streamline operations",
      commonPainPoints: [
        "Low user adoption rates",
        "Difficulty proving ROI to stakeholders",
        "Complex onboarding processes",
        "Feature discovery and utilization"
      ],
      typicalJourneyStages: ["Free trial sign-up", "Product exploration", "Team rollout", "Renewal decision"],
      competitiveFactors: ["Ease of use", "Integration capabilities", "Customer support", "Pricing flexibility"]
    },
    contentStrategy: {
      recommendedType: "checklist",
      optimalItemCount: 20,
      sectionStructure: [
        "Pre-Launch Preparation",
        "User Onboarding Excellence",
        "Feature Adoption Tactics",
        "ROI Demonstration",
        "Expansion & Upsell"
      ],
      mustIncludeTopics: [
        "Time-to-value optimization",
        "User activation metrics",
        "Product-led growth tactics",
        "Customer success touchpoints"
      ],
      provenFormats: [
        "The Complete [Product Type] Adoption Checklist",
        "The 30-Day SaaS Implementation Blueprint",
        "[Number]-Step Framework for [Outcome] Success"
      ]
    },
    industryIntelligence: {
      keyMetrics: ["MRR", "Churn Rate", "CAC", "LTV", "Activation Rate", "Feature Usage", "NPS"],
      commonTools: ["Slack", "HubSpot", "Salesforce", "Mixpanel", "Intercom", "Zapier"],
      regulations: ["GDPR compliance", "SOC 2 certification", "Data privacy laws"],
      seasonality: "Q4 budget planning season, January new initiatives",
      exampleCompanies: ["Notion", "Monday.com", "Asana", "ClickUp", "Airtable"],
      culturalNuances: "Focus on metrics, efficiency, and scalability. Use tech terminology confidently."
    },
    promptEnhancements: {
      systemPromptAddition: `This is for a B2B SaaS business. Emphasize:
- Product adoption and activation metrics
- Integration with existing tech stack
- Team rollout strategies
- ROI calculation frameworks
- Time-to-value optimization
Use SaaS terminology like "activation," "feature flags," "product-led growth," and "user onboarding."`,
      exampleScenarios: [
        "A project management SaaS company increasing team adoption from 40% to 85% using a structured onboarding checklist",
        "A CRM platform reducing churn by 15% through better feature discovery and usage tracking"
      ],
      avoidPatterns: [
        "Generic tech advice applicable to any software",
        "Consumer-focused language (B2C vs B2B)",
        "Overly technical implementation details without business context"
      ]
    }
  },
  {
    id: "ecommerce-retail",
    name: "E-commerce & Retail",
    category: "Technology",
    icon: "ShoppingCart",
    description: "Conversion optimization, cart abandonment, and customer lifetime value",
    defaultContext: {
      idealCustomerProfile: "Online shoppers aged 25-45 looking for quality products with convenient shopping experience",
      commonPainPoints: [
        "High cart abandonment rates",
        "Low repeat purchase rates",
        "Product discovery challenges",
        "Trust and credibility concerns"
      ],
      typicalJourneyStages: ["Product discovery", "Add to cart", "Checkout", "Post-purchase", "Repeat purchase"],
      competitiveFactors: ["Product quality", "Shipping speed", "Return policy", "Customer service", "Pricing"]
    },
    contentStrategy: {
      recommendedType: "both",
      optimalItemCount: 15,
      sectionStructure: [
        "Product Page Optimization",
        "Cart & Checkout Experience",
        "Trust & Social Proof",
        "Post-Purchase Engagement",
        "Retention & Loyalty"
      ],
      mustIncludeTopics: [
        "Cart abandonment recovery",
        "Product photography best practices",
        "Trust signals and social proof",
        "Email follow-up sequences"
      ],
      provenFormats: [
        "The Ultimate E-commerce Conversion Checklist",
        "[Number] Ways to Reduce Cart Abandonment",
        "The Complete Guide to [Product Category] Shopping"
      ]
    },
    industryIntelligence: {
      keyMetrics: ["Conversion Rate", "AOV", "Cart Abandonment Rate", "Customer LTV", "Return Rate", "Email Open Rate"],
      commonTools: ["Shopify", "WooCommerce", "Klaviyo", "Google Analytics", "Stripe", "Mailchimp"],
      regulations: ["PCI compliance", "Consumer protection laws", "GDPR/CCPA"],
      seasonality: "Q4 holiday season, Black Friday/Cyber Monday, seasonal product trends",
      exampleCompanies: ["Warby Parker", "Allbirds", "Glossier", "Casper", "Away"],
      culturalNuances: "Focus on convenience, trust, and value. Emphasize customer experience and social proof."
    },
    promptEnhancements: {
      systemPromptAddition: `This is for an e-commerce/retail business. Emphasize:
- Conversion rate optimization
- Cart abandonment strategies
- Product page best practices
- Trust-building elements
- Customer retention tactics
Use e-commerce terminology like "AOV," "cart recovery," "product imagery," and "checkout friction."`,
      exampleScenarios: [
        "An online fashion retailer reducing cart abandonment from 70% to 45% with optimized checkout flow",
        "A home goods store increasing repeat purchases by 30% through post-purchase email sequences"
      ],
      avoidPatterns: [
        "B2B sales language",
        "Complex technical jargon",
        "Ignoring mobile shopping experience"
      ]
    }
  },
  {
    id: "professional-services",
    name: "Professional Services",
    category: "Professional Services",
    icon: "Briefcase",
    description: "Client acquisition, project scoping, and trust-building for consulting, legal, and accounting",
    defaultContext: {
      idealCustomerProfile: "Business owners and executives needing expert professional guidance for complex challenges",
      commonPainPoints: [
        "Finding trustworthy service providers",
        "Unclear pricing and scope",
        "Communication gaps during projects",
        "Measuring ROI of services"
      ],
      typicalJourneyStages: ["Problem awareness", "Provider research", "Consultation", "Proposal review", "Engagement"],
      competitiveFactors: ["Expertise and credentials", "Case studies", "Communication style", "Pricing transparency"]
    },
    contentStrategy: {
      recommendedType: "both",
      optimalItemCount: 18,
      sectionStructure: [
        "Client Discovery & Qualification",
        "Scope Definition & Pricing",
        "Proposal & Agreement",
        "Project Execution",
        "Results & Follow-up"
      ],
      mustIncludeTopics: [
        "Discovery call frameworks",
        "Scope creep prevention",
        "Value-based pricing",
        "Client communication cadence"
      ],
      provenFormats: [
        "The Professional's Guide to [Service] Success",
        "[Number]-Point Client Onboarding Checklist",
        "The Complete [Service Type] Engagement Framework"
      ]
    },
    industryIntelligence: {
      keyMetrics: ["Billable Hours", "Client Retention Rate", "Project Margin", "Referral Rate", "Revenue per Client"],
      commonTools: ["Monday.com", "Asana", "QuickBooks", "Calendly", "DocuSign", "Zoom"],
      regulations: ["Professional liability insurance", "Confidentiality agreements", "Industry-specific certifications"],
      seasonality: "Q1 planning season, tax season for accounting, year-end for consulting",
      exampleCompanies: ["McKinsey", "Deloitte", "KPMG", "Baker Tilly"],
      culturalNuances: "Emphasize expertise, trust, and results. Professional tone with clear value demonstration."
    },
    promptEnhancements: {
      systemPromptAddition: `This is for a professional services business (consulting, legal, accounting). Emphasize:
- Client qualification and discovery
- Scope definition and clarity
- Value-based pricing models
- Trust-building through expertise
- Clear deliverables and timelines
Use professional services terminology like "engagement," "deliverables," "scope," and "retainer."`,
      exampleScenarios: [
        "A consulting firm reducing scope creep by 40% with a structured project intake checklist",
        "A legal practice increasing client satisfaction scores through improved communication protocols"
      ],
      avoidPatterns: [
        "Product-focused language",
        "Transactional sales terminology",
        "Overly casual tone"
      ]
    }
  },
  {
    id: "real-estate",
    name: "Real Estate",
    category: "Professional Services",
    icon: "Home",
    description: "Lead qualification, property marketing, and deal closing",
    defaultContext: {
      idealCustomerProfile: "Homebuyers and sellers aged 30-55 looking for reliable guidance through the transaction process",
      commonPainPoints: [
        "Navigating complex buying/selling process",
        "Pricing properties correctly",
        "Finding the right agent",
        "Timeline uncertainty"
      ],
      typicalJourneyStages: ["Initial research", "Agent selection", "Property search/listing", "Negotiation", "Closing"],
      competitiveFactors: ["Local market knowledge", "Negotiation skills", "Marketing reach", "Responsiveness"]
    },
    contentStrategy: {
      recommendedType: "checklist",
      optimalItemCount: 25,
      sectionStructure: [
        "Pre-Market Preparation",
        "Property Marketing",
        "Showing & Negotiation",
        "Inspection & Appraisal",
        "Closing Process"
      ],
      mustIncludeTopics: [
        "Home staging essentials",
        "Pricing strategies",
        "Negotiation tactics",
        "Closing timeline"
      ],
      provenFormats: [
        "The Complete [Buyer/Seller] Checklist",
        "[Number] Steps to Sell Your Home Fast",
        "The Ultimate Home Buying/Selling Guide"
      ]
    },
    industryIntelligence: {
      keyMetrics: ["Days on Market", "List-to-Sale Price Ratio", "Commission Rate", "Lead Conversion Rate", "Referral Rate"],
      commonTools: ["MLS", "Zillow", "Realtor.com", "DocuSign", "Showing Time", "Follow Up Boss"],
      regulations: ["Fair Housing Act", "State licensing requirements", "Disclosure laws"],
      seasonality: "Spring/summer peak season, slower in winter",
      exampleCompanies: ["Keller Williams", "RE/MAX", "Compass", "Redfin"],
      culturalNuances: "Focus on trust, local expertise, and smooth transactions. Emphasize personal touch."
    },
    promptEnhancements: {
      systemPromptAddition: `This is for a real estate business. Emphasize:
- Home buying/selling process steps
- Market analysis and pricing
- Property preparation and staging
- Negotiation and offer strategies
- Closing timeline and requirements
Use real estate terminology like "MLS," "comps," "inspection," "appraisal," and "closing costs."`,
      exampleScenarios: [
        "A real estate agent reducing time-to-sale by 20% using a comprehensive seller preparation checklist",
        "A buyer's agent improving client satisfaction by providing a detailed home search and offer process guide"
      ],
      avoidPatterns: [
        "Generic home improvement advice",
        "Legal advice (recommend attorney consultation)",
        "Overly technical real estate jargon"
      ]
    }
  },
  {
    id: "health-wellness",
    name: "Health & Wellness",
    category: "Professional Services",
    icon: "Heart",
    description: "Client transformation, program adherence, and results tracking",
    defaultContext: {
      idealCustomerProfile: "Health-conscious individuals aged 25-55 seeking sustainable lifestyle improvements",
      commonPainPoints: [
        "Lack of sustainable habits",
        "Confusion about nutrition/fitness",
        "Difficulty staying motivated",
        "Not seeing expected results"
      ],
      typicalJourneyStages: ["Awareness", "Program selection", "Onboarding", "Active participation", "Results maintenance"],
      competitiveFactors: ["Proven results", "Personalization", "Support and accountability", "Scientific approach"]
    },
    contentStrategy: {
      recommendedType: "both",
      optimalItemCount: 20,
      sectionStructure: [
        "Goal Setting & Assessment",
        "Nutrition Fundamentals",
        "Exercise & Movement",
        "Habit Formation",
        "Progress Tracking"
      ],
      mustIncludeTopics: [
        "SMART goal frameworks",
        "Nutrition basics",
        "Exercise programming",
        "Accountability systems"
      ],
      provenFormats: [
        "The [Number]-Day [Goal] Challenge",
        "The Complete [Health Goal] Transformation Guide",
        "[Number] Essential Steps to [Health Outcome]"
      ]
    },
    industryIntelligence: {
      keyMetrics: ["Client Results", "Program Completion Rate", "Retention Rate", "Referral Rate", "Client Satisfaction"],
      commonTools: ["MyFitnessPal", "Trainerize", "Mindbody", "Zoom", "Calendly", "Google Forms"],
      regulations: ["HIPAA (if applicable)", "Scope of practice limitations", "Liability waivers"],
      seasonality: "January (New Year's resolutions), pre-summer (May-June)",
      exampleCompanies: ["Noom", "Peloton", "Beachbody", "Weight Watchers"],
      culturalNuances: "Emphasize sustainable change, not quick fixes. Supportive and motivational tone."
    },
    promptEnhancements: {
      systemPromptAddition: `This is for a health and wellness business. Emphasize:
- Sustainable habit formation
- Evidence-based approaches
- Personalization and individual needs
- Progress tracking and accountability
- Long-term lifestyle change
Use health/wellness terminology like "macros," "progressive overload," "habit stacking," and "mindfulness."`,
      exampleScenarios: [
        "A nutrition coach increasing client adherence from 60% to 85% with a structured meal planning checklist",
        "A fitness trainer improving client results by implementing a comprehensive progress tracking system"
      ],
      avoidPatterns: [
        "Medical advice or diagnosis",
        "Unrealistic promises or quick fixes",
        "One-size-fits-all approaches"
      ]
    }
  },
  {
    id: "financial-services",
    name: "Financial Services",
    category: "Professional Services",
    icon: "DollarSign",
    description: "Financial planning, investment strategies, and risk management",
    defaultContext: {
      idealCustomerProfile: "Individuals and families seeking professional guidance for wealth building and financial security",
      commonPainPoints: [
        "Retirement planning uncertainty",
        "Investment portfolio complexity",
        "Tax optimization challenges",
        "Risk management concerns"
      ],
      typicalJourneyStages: ["Financial assessment", "Goal setting", "Strategy development", "Implementation", "Ongoing management"],
      competitiveFactors: ["Credentials and experience", "Fee structure", "Investment performance", "Communication frequency"]
    },
    contentStrategy: {
      recommendedType: "both",
      optimalItemCount: 15,
      sectionStructure: [
        "Financial Assessment",
        "Goal Planning",
        "Investment Strategy",
        "Risk Management",
        "Tax Optimization"
      ],
      mustIncludeTopics: [
        "Retirement planning",
        "Portfolio diversification",
        "Tax-advantaged accounts",
        "Insurance coverage"
      ],
      provenFormats: [
        "The Complete [Life Stage] Financial Planning Guide",
        "[Number] Essential Steps to Financial Freedom",
        "The [Goal] Planning Checklist"
      ]
    },
    industryIntelligence: {
      keyMetrics: ["AUM", "Client Portfolio Growth", "Retention Rate", "New Client Acquisition", "Fee Revenue"],
      commonTools: ["eMoney", "MoneyGuidePro", "Morningstar", "Schwab", "Fidelity", "Riskalyze"],
      regulations: ["SEC regulations", "FINRA compliance", "Fiduciary standards", "CFP requirements"],
      seasonality: "Tax season (Q1), year-end planning (Q4)",
      exampleCompanies: ["Vanguard", "Fidelity", "Charles Schwab", "Edward Jones"],
      culturalNuances: "Professional, trustworthy tone. Focus on security, growth, and peace of mind."
    },
    promptEnhancements: {
      systemPromptAddition: `This is for a financial services business. Emphasize:
- Long-term financial planning
- Risk assessment and mitigation
- Tax efficiency strategies
- Retirement readiness
- Investment diversification
Use financial terminology like "asset allocation," "compound growth," "tax-loss harvesting," and "rebalancing."`,
      exampleScenarios: [
        "A financial advisor increasing client retention by providing a comprehensive annual planning checklist",
        "An investment firm improving client satisfaction through clear risk assessment and goal tracking frameworks"
      ],
      avoidPatterns: [
        "Specific investment recommendations",
        "Guaranteed return promises",
        "Overly complex financial jargon without explanation"
      ]
    }
  },
  {
    id: "marketing-agency",
    name: "Marketing Agency",
    category: "Professional Services",
    icon: "TrendingUp",
    description: "Campaign management, client reporting, and creative processes",
    defaultContext: {
      idealCustomerProfile: "Small to medium businesses looking to scale their marketing efforts and improve ROI",
      commonPainPoints: [
        "Inconsistent marketing results",
        "Difficulty measuring ROI",
        "Limited in-house expertise",
        "Keeping up with platform changes"
      ],
      typicalJourneyStages: ["Discovery", "Strategy development", "Campaign launch", "Optimization", "Reporting"],
      competitiveFactors: ["Proven results", "Industry expertise", "Communication transparency", "Service offerings"]
    },
    contentStrategy: {
      recommendedType: "checklist",
      optimalItemCount: 22,
      sectionStructure: [
        "Campaign Strategy",
        "Creative Development",
        "Launch Execution",
        "Performance Monitoring",
        "Client Reporting"
      ],
      mustIncludeTopics: [
        "Campaign goal setting",
        "Audience targeting",
        "A/B testing frameworks",
        "ROI tracking"
      ],
      provenFormats: [
        "The Complete [Channel] Campaign Checklist",
        "[Number] Steps to [Marketing Goal] Success",
        "The Ultimate [Campaign Type] Launch Guide"
      ]
    },
    industryIntelligence: {
      keyMetrics: ["ROAS", "CPL", "Conversion Rate", "Client LTV", "Campaign ROI", "Client Retention"],
      commonTools: ["Google Ads", "Facebook Ads Manager", "HubSpot", "SEMrush", "Hootsuite", "Google Analytics"],
      regulations: ["FTC advertising guidelines", "Platform advertising policies", "Data privacy laws"],
      seasonality: "Q4 budget planning, Black Friday/holiday season peak",
      exampleCompanies: ["Wieden+Kennedy", "Ogilvy", "VMLY&R", "Huge"],
      culturalNuances: "Results-driven, creative, data-focused. Emphasize ROI and measurable outcomes."
    },
    promptEnhancements: {
      systemPromptAddition: `This is for a marketing agency. Emphasize:
- Campaign planning and execution
- Performance tracking and optimization
- Client communication and reporting
- Multi-channel marketing strategies
- ROI and performance metrics
Use marketing terminology like "ROAS," "CTR," "conversion funnel," "attribution," and "A/B testing."`,
      exampleScenarios: [
        "A digital agency improving campaign launch success rate by 35% with a comprehensive pre-launch checklist",
        "A marketing firm increasing client retention through transparent reporting and optimization frameworks"
      ],
      avoidPatterns: [
        "Vague marketing buzzwords without substance",
        "One-channel-only focus",
        "Ignoring client goals and business context"
      ]
    }
  },
  {
    id: "online-education",
    name: "Online Education",
    category: "Technology",
    icon: "GraduationCap",
    description: "Student success, course completion, and learning outcomes",
    defaultContext: {
      idealCustomerProfile: "Professionals and learners seeking skill development and career advancement through online courses",
      commonPainPoints: [
        "Low course completion rates",
        "Difficulty applying learned skills",
        "Lack of accountability",
        "Information overload"
      ],
      typicalJourneyStages: ["Course discovery", "Enrollment", "Active learning", "Skill application", "Certification"],
      competitiveFactors: ["Course quality", "Instructor expertise", "Community support", "Practical application"]
    },
    contentStrategy: {
      recommendedType: "both",
      optimalItemCount: 18,
      sectionStructure: [
        "Course Planning",
        "Content Creation",
        "Student Engagement",
        "Progress Tracking",
        "Certification & Outcomes"
      ],
      mustIncludeTopics: [
        "Learning objectives",
        "Engagement strategies",
        "Assessment methods",
        "Student support systems"
      ],
      provenFormats: [
        "The Complete [Skill] Learning Roadmap",
        "[Number] Steps to Course Completion Success",
        "The Ultimate [Subject] Mastery Guide"
      ]
    },
    industryIntelligence: {
      keyMetrics: ["Completion Rate", "Student Satisfaction", "Knowledge Retention", "Career Outcomes", "Referral Rate"],
      commonTools: ["Teachable", "Thinkific", "Kajabi", "Zoom", "Loom", "Google Classroom"],
      regulations: ["FERPA (if applicable)", "Accessibility requirements", "Copyright compliance"],
      seasonality: "January (New Year's goals), September (back-to-school mindset)",
      exampleCompanies: ["Coursera", "Udemy", "MasterClass", "Skillshare"],
      culturalNuances: "Supportive, encouraging tone. Focus on transformation and skill acquisition."
    },
    promptEnhancements: {
      systemPromptAddition: `This is for an online education business. Emphasize:
- Learning outcomes and skill development
- Student engagement and motivation
- Course structure and progression
- Practical application of knowledge
- Community and support systems
Use education terminology like "learning objectives," "assessments," "competency," and "mastery."`,
      exampleScenarios: [
        "An online course creator increasing completion rates from 15% to 45% with structured learning paths",
        "A coaching program improving student results through comprehensive accountability frameworks"
      ],
      avoidPatterns: [
        "Information dump without structure",
        "Lack of actionable steps",
        "Ignoring different learning styles"
      ]
    }
  },
  {
    id: "fitness-training",
    name: "Fitness & Personal Training",
    category: "Local Business",
    icon: "Dumbbell",
    description: "Client transformations, workout programming, and progress tracking",
    defaultContext: {
      idealCustomerProfile: "Individuals seeking personalized fitness guidance to achieve specific body composition or performance goals",
      commonPainPoints: [
        "Not seeing results from workouts",
        "Lack of accountability",
        "Confusion about proper technique",
        "Difficulty staying motivated"
      ],
      typicalJourneyStages: ["Goal consultation", "Assessment", "Program design", "Training sessions", "Progress reviews"],
      competitiveFactors: ["Trainer expertise", "Results track record", "Training style", "Location/accessibility"]
    },
    contentStrategy: {
      recommendedType: "checklist",
      optimalItemCount: 20,
      sectionStructure: [
        "Goal Setting & Assessment",
        "Program Design",
        "Nutrition Integration",
        "Progress Tracking",
        "Habit Formation"
      ],
      mustIncludeTopics: [
        "Fitness assessments",
        "Progressive overload",
        "Recovery protocols",
        "Nutrition basics"
      ],
      provenFormats: [
        "The [Number]-Week [Goal] Transformation Program",
        "The Complete [Training Type] Guide",
        "[Number] Essential Steps to [Fitness Goal]"
      ]
    },
    industryIntelligence: {
      keyMetrics: ["Client Results", "Retention Rate", "Session Attendance", "Referral Rate", "Program Completion"],
      commonTools: ["Trainerize", "MyFitnessPal", "TrueCoach", "Mindbody", "Zoom", "Instagram"],
      regulations: ["Liability insurance", "CPR/First Aid certification", "Scope of practice"],
      seasonality: "January (New Year's), May-June (summer prep)",
      exampleCompanies: ["Equinox", "F45", "Orangetheory", "Barry's Bootcamp"],
      culturalNuances: "Motivational, supportive, results-focused. Emphasize sustainable fitness."
    },
    promptEnhancements: {
      systemPromptAddition: `This is for a fitness and personal training business. Emphasize:
- Exercise programming and progression
- Proper form and technique
- Injury prevention
- Nutrition and recovery
- Goal-specific training approaches
Use fitness terminology like "progressive overload," "periodization," "compound movements," and "rest-pause."`,
      exampleScenarios: [
        "A personal trainer improving client adherence by 40% with structured workout planning and accountability",
        "A fitness studio increasing member retention through comprehensive progress tracking systems"
      ],
      avoidPatterns: [
        "One-size-fits-all programs",
        "Extreme or unsustainable approaches",
        "Ignoring individual limitations or injuries"
      ]
    }
  },
  {
    id: "restaurant-food",
    name: "Restaurant & Food Service",
    category: "Local Business",
    icon: "UtensilsCrossed",
    description: "Menu optimization, cost control, and customer experience",
    defaultContext: {
      idealCustomerProfile: "Diners seeking quality food experiences, from quick service to fine dining",
      commonPainPoints: [
        "Food cost management",
        "Inconsistent quality",
        "Staff training challenges",
        "Customer retention"
      ],
      typicalJourneyStages: ["Discovery", "First visit", "Order experience", "Service", "Repeat visit"],
      competitiveFactors: ["Food quality", "Service speed", "Ambiance", "Value for money", "Uniqueness"]
    },
    contentStrategy: {
      recommendedType: "checklist",
      optimalItemCount: 25,
      sectionStructure: [
        "Menu Development",
        "Kitchen Operations",
        "Service Excellence",
        "Customer Experience",
        "Marketing & Loyalty"
      ],
      mustIncludeTopics: [
        "Food cost calculations",
        "Staff training protocols",
        "Quality consistency",
        "Customer feedback systems"
      ],
      provenFormats: [
        "The Complete Restaurant Operations Checklist",
        "[Number] Steps to [Restaurant Type] Excellence",
        "The Ultimate [Service Type] Success Guide"
      ]
    },
    industryIntelligence: {
      keyMetrics: ["Food Cost %", "Labor Cost %", "Table Turnover", "Average Check Size", "Customer Satisfaction", "Repeat Visit Rate"],
      commonTools: ["Square", "Toast POS", "OpenTable", "Yelp", "Instagram", "Google My Business"],
      regulations: ["Health department codes", "Food safety certifications", "Liquor licensing"],
      seasonality: "Holiday seasons, summer outdoor dining, local events",
      exampleCompanies: ["Chipotle", "Shake Shack", "Sweetgreen", "Panera"],
      culturalNuances: "Focus on consistency, hospitality, and memorable experiences."
    },
    promptEnhancements: {
      systemPromptAddition: `This is for a restaurant or food service business. Emphasize:
- Food quality and consistency
- Operational efficiency
- Customer service excellence
- Cost management
- Marketing and customer retention
Use restaurant terminology like "food cost," "ticket time," "table turns," and "mise en place."`,
      exampleScenarios: [
        "A restaurant reducing food cost from 35% to 28% through better inventory management",
        "A cafe increasing repeat customers by 50% with improved service protocols and loyalty programs"
      ],
      avoidPatterns: [
        "Generic hospitality advice",
        "Ignoring operational realities",
        "Overly complex systems for small operations"
      ]
    }
  },
  {
    id: "home-services",
    name: "Home Services",
    category: "Local Business",
    icon: "Wrench",
    description: "Job estimation, customer satisfaction, and seasonal maintenance for HVAC, plumbing, electrical",
    defaultContext: {
      idealCustomerProfile: "Homeowners needing reliable service for maintenance, repairs, and installations",
      commonPainPoints: [
        "Finding trustworthy contractors",
        "Unexpected costs",
        "Scheduling difficulties",
        "Quality concerns"
      ],
      typicalJourneyStages: ["Problem awareness", "Provider research", "Quote request", "Service completion", "Follow-up"],
      competitiveFactors: ["Reliability", "Pricing transparency", "Quality workmanship", "Response time"]
    },
    contentStrategy: {
      recommendedType: "checklist",
      optimalItemCount: 20,
      sectionStructure: [
        "Service Request & Assessment",
        "Estimation & Pricing",
        "Job Execution",
        "Quality Assurance",
        "Customer Follow-up"
      ],
      mustIncludeTopics: [
        "Accurate estimating",
        "Safety protocols",
        "Customer communication",
        "Warranty and guarantees"
      ],
      provenFormats: [
        "The Complete [Service] Maintenance Checklist",
        "[Number] Signs You Need [Service]",
        "The Homeowner's Guide to [System] Care"
      ]
    },
    industryIntelligence: {
      keyMetrics: ["Job Completion Time", "Customer Satisfaction", "First-Time Fix Rate", "Average Ticket Size", "Repeat Customer Rate"],
      commonTools: ["ServiceTitan", "Jobber", "Housecall Pro", "Google Calendar", "QuickBooks"],
      regulations: ["State licensing", "Insurance requirements", "Safety certifications", "Permit requirements"],
      seasonality: "HVAC peaks in summer/winter, plumbing in winter freeze season",
      exampleCompanies: ["Benjamin Franklin Plumbing", "Mr. Rooter", "One Hour Heating & Air Conditioning"],
      culturalNuances: "Professional, reliable, safety-focused. Emphasize trust and expertise."
    },
    promptEnhancements: {
      systemPromptAddition: `This is for a home services business (HVAC, plumbing, electrical). Emphasize:
- Safety and compliance
- Clear pricing and estimates
- Professional communication
- Quality workmanship
- Preventive maintenance
Use home services terminology like "load calculation," "code compliance," "BTU," and "amp rating."`,
      exampleScenarios: [
        "An HVAC company increasing customer retention by 35% through seasonal maintenance programs",
        "A plumbing service reducing callbacks by 50% with comprehensive quality checklists"
      ],
      avoidPatterns: [
        "DIY advice that could be dangerous",
        "Overly technical jargon without explanation",
        "Ignoring permit and code requirements"
      ]
    }
  },
  {
    id: "beauty-salon",
    name: "Beauty & Salon Services",
    category: "Local Business",
    icon: "Sparkles",
    description: "Client retention, service upselling, and seasonal beauty trends",
    defaultContext: {
      idealCustomerProfile: "Beauty-conscious clients seeking professional hair, nail, and skincare services",
      commonPainPoints: [
        "Finding consistent service quality",
        "Managing beauty routines",
        "Keeping up with trends",
        "Service pricing concerns"
      ],
      typicalJourneyStages: ["Service discovery", "First appointment", "Regular visits", "Product purchases", "Loyalty"],
      competitiveFactors: ["Stylist expertise", "Service quality", "Ambiance", "Product selection", "Convenience"]
    },
    contentStrategy: {
      recommendedType: "both",
      optimalItemCount: 15,
      sectionStructure: [
        "Service Consultation",
        "Treatment Planning",
        "Application & Technique",
        "Home Care",
        "Maintenance Schedule"
      ],
      mustIncludeTopics: [
        "Skin/hair analysis",
        "Product recommendations",
        "Seasonal adjustments",
        "Maintenance intervals"
      ],
      provenFormats: [
        "The Complete [Service] Care Guide",
        "[Number] Steps to Perfect [Beauty Goal]",
        "The [Season/Event] Beauty Prep Checklist"
      ]
    },
    industryIntelligence: {
      keyMetrics: ["Client Retention Rate", "Average Ticket Size", "Rebooking Rate", "Product Sales", "Service Utilization"],
      commonTools: ["Square Appointments", "Vagaro", "Mindbody", "Instagram", "Pinterest", "Canva"],
      regulations: ["Cosmetology licensing", "Health and safety codes", "Product ingredient regulations"],
      seasonality: "Wedding season (May-October), prom season, holiday parties",
      exampleCompanies: ["Drybar", "Sephora", "Ulta Beauty", "Sally Beauty"],
      culturalNuances: "Trend-aware, personalized service, focus on self-care and confidence."
    },
    promptEnhancements: {
      systemPromptAddition: `This is for a beauty and salon services business. Emphasize:
- Personalized consultations
- Trend awareness and education
- Home care maintenance
- Product recommendations
- Service customization
Use beauty industry terminology like "toner," "balayage," "keratin treatment," and "facial massage."`,
      exampleScenarios: [
        "A hair salon increasing rebooking rates from 60% to 85% with customized maintenance schedules",
        "A nail salon boosting product sales by 40% through education and home care guides"
      ],
      avoidPatterns: [
        "Generic beauty advice",
        "One-size-fits-all recommendations",
        "Ignoring skin/hair type differences"
      ]
    }
  },
  {
    id: "event-planning",
    name: "Event Planning",
    category: "Local Business",
    icon: "Calendar",
    description: "Event timelines, vendor management, and guest experience",
    defaultContext: {
      idealCustomerProfile: "Individuals and organizations planning weddings, corporate events, and special celebrations",
      commonPainPoints: [
        "Overwhelming planning details",
        "Vendor coordination",
        "Budget management",
        "Timeline stress"
      ],
      typicalJourneyStages: ["Event concept", "Vendor selection", "Planning & coordination", "Event day", "Post-event"],
      competitiveFactors: ["Creativity", "Organization", "Vendor network", "Attention to detail", "Budget management"]
    },
    contentStrategy: {
      recommendedType: "checklist",
      optimalItemCount: 30,
      sectionStructure: [
        "Initial Planning",
        "Vendor Coordination",
        "Timeline Management",
        "Day-of Execution",
        "Post-Event Follow-up"
      ],
      mustIncludeTopics: [
        "Budget tracking",
        "Vendor contracts",
        "Timeline milestones",
        "Contingency planning"
      ],
      provenFormats: [
        "The Complete [Event Type] Planning Checklist",
        "The [Time Period] [Event] Timeline",
        "[Number] Steps to a Flawless [Event]"
      ]
    },
    industryIntelligence: {
      keyMetrics: ["Client Satisfaction", "Budget Adherence", "Vendor Performance", "Event Timeline Accuracy", "Referral Rate"],
      commonTools: ["Planning Pod", "HoneyBook", "Asana", "Google Sheets", "Canva", "Pinterest"],
      regulations: ["Venue permits", "Liability insurance", "Vendor licensing", "Food service permits"],
      seasonality: "Wedding season (May-October), holiday parties (November-December), corporate events Q1/Q4",
      exampleCompanies: ["Colin Cowie", "David Tutera", "Mindy Weiss"],
      culturalNuances: "Detail-oriented, creative, stress-management focused. Emphasize seamless execution."
    },
    promptEnhancements: {
      systemPromptAddition: `This is for an event planning business. Emphasize:
- Comprehensive timeline management
- Vendor coordination and communication
- Budget tracking and optimization
- Contingency planning
- Guest experience focus
Use event planning terminology like "load-in," "floor plan," "run-of-show," and "vendor coordination."`,
      exampleScenarios: [
        "An event planner reducing client stress by 60% with comprehensive 12-month wedding planning checklist",
        "A corporate event coordinator improving vendor coordination with detailed briefing documents"
      ],
      avoidPatterns: [
        "Overly generic event advice",
        "Ignoring budget constraints",
        "Lack of contingency planning"
      ]
    }
  },
  {
    id: "construction",
    name: "Construction & Contracting",
    category: "Local Business",
    icon: "HardHat",
    description: "Project estimation, safety compliance, and timeline management",
    defaultContext: {
      idealCustomerProfile: "Property owners planning renovations, additions, or new construction projects",
      commonPainPoints: [
        "Project scope uncertainty",
        "Cost overruns",
        "Timeline delays",
        "Quality control"
      ],
      typicalJourneyStages: ["Project conception", "Bid process", "Contract", "Construction", "Completion & warranty"],
      competitiveFactors: ["Reputation", "Portfolio", "Pricing", "Timeline reliability", "Quality workmanship"]
    },
    contentStrategy: {
      recommendedType: "checklist",
      optimalItemCount: 25,
      sectionStructure: [
        "Pre-Construction Planning",
        "Permitting & Approvals",
        "Construction Execution",
        "Quality Control",
        "Project Closeout"
      ],
      mustIncludeTopics: [
        "Scope definition",
        "Permit requirements",
        "Safety protocols",
        "Change order management"
      ],
      provenFormats: [
        "The Complete [Project Type] Planning Checklist",
        "[Number] Steps to Successful [Construction Type]",
        "The [Project] Homeowner's Guide"
      ]
    },
    industryIntelligence: {
      keyMetrics: ["Project Margin", "On-Time Completion", "Change Order Rate", "Safety Incidents", "Customer Satisfaction"],
      commonTools: ["Buildertrend", "CoConstruct", "Procore", "Jobber", "QuickBooks"],
      regulations: ["Building codes", "OSHA safety requirements", "Contractor licensing", "Insurance requirements"],
      seasonality: "Spring-fall construction season, winter for indoor projects",
      exampleCompanies: ["Toll Brothers", "Lennar", "KB Home"],
      culturalNuances: "Professional, detail-oriented, safety-focused. Emphasize quality and reliability."
    },
    promptEnhancements: {
      systemPromptAddition: `This is for a construction and contracting business. Emphasize:
- Detailed project planning and scoping
- Safety and compliance
- Timeline and budget management
- Quality control processes
- Clear communication with clients
Use construction terminology like "change order," "punch list," "load-bearing," and "code compliance."`,
      exampleScenarios: [
        "A general contractor reducing change orders by 40% with comprehensive pre-construction checklists",
        "A renovation specialist improving customer satisfaction through detailed project communication protocols"
      ],
      avoidPatterns: [
        "Underestimating project complexity",
        "Ignoring code and permit requirements",
        "Vague scope definitions"
      ]
    }
  },
  {
    id: "it-services",
    name: "IT Services & MSPs",
    category: "Specialized",
    icon: "Server",
    description: "Security audits, system optimization, and disaster recovery",
    defaultContext: {
      idealCustomerProfile: "Small to medium businesses needing reliable IT infrastructure and support",
      commonPainPoints: [
        "System downtime",
        "Security vulnerabilities",
        "Data backup concerns",
        "Technology planning"
      ],
      typicalJourneyStages: ["IT assessment", "Service agreement", "Implementation", "Ongoing support", "Strategic planning"],
      competitiveFactors: ["Response time", "Technical expertise", "Proactive monitoring", "Business understanding"]
    },
    contentStrategy: {
      recommendedType: "checklist",
      optimalItemCount: 22,
      sectionStructure: [
        "IT Infrastructure Assessment",
        "Security & Compliance",
        "Backup & Disaster Recovery",
        "User Support",
        "Strategic Planning"
      ],
      mustIncludeTopics: [
        "Cybersecurity measures",
        "Backup strategies",
        "User training",
        "Technology roadmap"
      ],
      provenFormats: [
        "The Complete IT Security Audit Checklist",
        "[Number] Essential IT Best Practices",
        "The [Company Size] Technology Planning Guide"
      ]
    },
    industryIntelligence: {
      keyMetrics: ["Uptime %", "Mean Time to Resolution", "Security Incidents", "Client Retention", "MRR per Client"],
      commonTools: ["ConnectWise", "Datto", "SolarWinds", "Microsoft 365", "Veeam", "KnowBe4"],
      regulations: ["HIPAA (for healthcare clients)", "PCI DSS (for payment processing)", "SOC 2", "GDPR"],
      seasonality: "Budget planning Q4, implementation Q1",
      exampleCompanies: ["Accenture", "IBM", "Deloitte", "CompuCom"],
      culturalNuances: "Technical but accessible, proactive, security-focused. Emphasize business continuity."
    },
    promptEnhancements: {
      systemPromptAddition: `This is for an IT services or MSP business. Emphasize:
- Proactive monitoring and maintenance
- Security and compliance
- Business continuity planning
- User support and training
- Strategic technology planning
Use IT terminology like "endpoint security," "RMM," "backup rotation," and "network segmentation."`,
      exampleScenarios: [
        "An MSP reducing client downtime by 70% through proactive monitoring and maintenance protocols",
        "An IT firm improving security posture with comprehensive cybersecurity assessment frameworks"
      ],
      avoidPatterns: [
        "Overly technical jargon without business context",
        "Reactive-only approach",
        "One-size-fits-all solutions"
      ]
    }
  },
  {
    id: "nonprofit",
    name: "Nonprofit & Associations",
    category: "Specialized",
    icon: "Heart",
    description: "Fundraising, volunteer management, and grant applications",
    defaultContext: {
      idealCustomerProfile: "Donors, volunteers, and grant organizations supporting mission-driven causes",
      commonPainPoints: [
        "Fundraising challenges",
        "Volunteer coordination",
        "Grant writing complexity",
        "Mission communication"
      ],
      typicalJourneyStages: ["Awareness", "Engagement", "Support", "Involvement", "Advocacy"],
      competitiveFactors: ["Mission clarity", "Impact demonstration", "Transparency", "Community engagement"]
    },
    contentStrategy: {
      recommendedType: "both",
      optimalItemCount: 18,
      sectionStructure: [
        "Mission & Impact",
        "Fundraising Strategy",
        "Volunteer Management",
        "Grant Applications",
        "Donor Relations"
      ],
      mustIncludeTopics: [
        "Impact measurement",
        "Donor stewardship",
        "Volunteer engagement",
        "Grant requirements"
      ],
      provenFormats: [
        "The Complete [Campaign Type] Fundraising Guide",
        "[Number] Steps to Successful Grant Writing",
        "The Volunteer Engagement Playbook"
      ]
    },
    industryIntelligence: {
      keyMetrics: ["Donation Rate", "Donor Retention", "Volunteer Hours", "Grant Success Rate", "Program Impact"],
      commonTools: ["DonorPerfect", "Bloomerang", "VolunteerLocal", "GrantHub", "Mailchimp", "GiveWP"],
      regulations: ["501(c)(3) compliance", "IRS reporting", "State charitable registration", "Grant requirements"],
      seasonality: "Year-end giving (Q4), Giving Tuesday, seasonal campaigns",
      exampleCompanies: ["United Way", "Red Cross", "Habitat for Humanity", "Local food banks"],
      culturalNuances: "Mission-driven, empathetic, impact-focused. Emphasize transparency and community."
    },
    promptEnhancements: {
      systemPromptAddition: `This is for a nonprofit or association. Emphasize:
- Mission-driven messaging
- Impact measurement and storytelling
- Donor stewardship and engagement
- Volunteer coordination
- Grant compliance and reporting
Use nonprofit terminology like "donor acquisition," "mission impact," "stewardship," and "capacity building."`,
      exampleScenarios: [
        "A nonprofit increasing donor retention from 45% to 70% with comprehensive stewardship programs",
        "An association improving grant success rate by 50% through structured application processes"
      ],
      avoidPatterns: [
        "Corporate sales language",
        "Vague impact claims",
        "Overly emotional appeals without substance"
      ]
    }
  }
];

export const getTemplateById = (id: string): IndustryTemplate | undefined => {
  return industryTemplates.find((template) => template.id === id);
};

export const getAllTemplates = (): IndustryTemplate[] => {
  return industryTemplates;
};

export const getTemplatesByCategory = (category: string): IndustryTemplate[] => {
  return industryTemplates.filter((template) => template.category === category);
};

export const getTemplateCategories = (): string[] => {
  return Array.from(new Set(industryTemplates.map((t) => t.category)));
};
