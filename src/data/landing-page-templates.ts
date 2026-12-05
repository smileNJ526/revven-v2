export interface LandingPageTemplate {
  id: string;
  name: string;
  style: string;
  industry: string[];
  conversionRate: string;
  thumbnailUrl: string;
  sections: string[];
  defaultColors: {
    primary: string;
    secondary: string;
  };
  description: string;
}

export const landingPageTemplates: LandingPageTemplate[] = [
  {
    id: 'apex',
    name: 'Apex',
    style: 'Bold',
    industry: ['SaaS', 'Startup', 'Tech'],
    conversionRate: '22%',
    thumbnailUrl: '/template-thumbnails/apex.jpg',
    sections: ['hero', 'benefits', 'social-proof', 'features', 'faq', 'final-cta'],
    defaultColors: {
      primary: '#1a1a1a',
      secondary: '#f59e0b'
    },
    description: 'Bold, dark theme with gradient hero and modern design'
  },
  {
    id: 'clarity',
    name: 'Clarity',
    style: 'Minimal',
    industry: ['Consulting', 'Coaching', 'Professional Services'],
    conversionRate: '19%',
    thumbnailUrl: '/template-thumbnails/clarity.jpg',
    sections: ['hero', 'benefits', 'social-proof', 'features', 'faq', 'final-cta'],
    defaultColors: {
      primary: '#2563eb',
      secondary: '#64748b'
    },
    description: 'Minimal design with white space and clean typography'
  },
  {
    id: 'impact',
    name: 'Impact',
    style: 'Corporate',
    industry: ['Financial Services', 'Corporate', 'Legal'],
    conversionRate: '20%',
    thumbnailUrl: '/template-thumbnails/impact.jpg',
    sections: ['hero', 'benefits', 'social-proof', 'features', 'faq', 'final-cta'],
    defaultColors: {
      primary: '#1e40af',
      secondary: '#0ea5e9'
    },
    description: 'Professional corporate design with blue tones'
  },
  {
    id: 'momentum',
    name: 'Momentum',
    style: 'Modern',
    industry: ['Agency', 'Creative', 'Marketing'],
    conversionRate: '24%',
    thumbnailUrl: '/template-thumbnails/momentum.jpg',
    sections: ['hero', 'benefits', 'social-proof', 'features', 'faq', 'final-cta'],
    defaultColors: {
      primary: '#ec4899',
      secondary: '#8b5cf6'
    },
    description: 'Modern design with animations and bright colors'
  },
  {
    id: 'trust',
    name: 'Trust',
    style: 'Professional',
    industry: ['Health & Wellness', 'Local Services', 'Real Estate'],
    conversionRate: '21%',
    thumbnailUrl: '/template-thumbnails/trust.jpg',
    sections: ['hero', 'benefits', 'social-proof', 'features', 'faq', 'final-cta'],
    defaultColors: {
      primary: '#059669',
      secondary: '#14b8a6'
    },
    description: 'Trust-focused design for professional services'
  },
  {
    id: 'convert',
    name: 'Convert',
    style: 'E-commerce',
    industry: ['E-commerce', 'Retail', 'Product'],
    conversionRate: '26%',
    thumbnailUrl: '/template-thumbnails/convert.jpg',
    sections: ['hero', 'benefits', 'social-proof', 'features', 'faq', 'final-cta'],
    defaultColors: {
      primary: '#dc2626',
      secondary: '#f97316'
    },
    description: 'E-commerce optimized with product showcase'
  },
  {
    id: 'authority',
    name: 'Authority',
    style: 'Expert',
    industry: ['Coaching', 'Consulting', 'Education'],
    conversionRate: '23%',
    thumbnailUrl: '/template-thumbnails/authority.jpg',
    sections: ['hero', 'benefits', 'social-proof', 'features', 'faq', 'final-cta'],
    defaultColors: {
      primary: '#7c3aed',
      secondary: '#a78bfa'
    },
    description: 'Expert positioning with testimonial focus'
  },
  {
    id: 'velocity',
    name: 'Velocity',
    style: 'Startup',
    industry: ['SaaS', 'Startup', 'Tech'],
    conversionRate: '25%',
    thumbnailUrl: '/template-thumbnails/velocity.jpg',
    sections: ['hero', 'benefits', 'social-proof', 'features', 'faq', 'final-cta'],
    defaultColors: {
      primary: '#0891b2',
      secondary: '#06b6d4'
    },
    description: 'Startup style with feature-focused layout'
  }
];