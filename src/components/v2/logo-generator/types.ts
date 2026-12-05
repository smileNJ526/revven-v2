export interface GeneratedLogo {
  png: string;
  svg: string | null;
}

export interface LogoFormState {
  companyName: string;
  industry: string;
  tagline: string;
  style: string;
  primaryColor: string;
  secondaryColor: string;
  aiPickColors: boolean;
  iconStyle: string;
  additionalDetails: string;
  aspectRatio: string;
  variationCount: number;
  useAIEnhancement: boolean;
}
