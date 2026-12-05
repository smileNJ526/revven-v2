export type FlowStep = "intake" | "questions" | "generating" | "results";

export interface Question {
  id: string;
  intro: string;
  question: string;
  options?: string[];
  textOnly?: boolean;
  placeholder?: string;
}

export interface QuestionAnswers {
  scope: string;
  experience: string;
  budget: string;
  goals: string;
}

export interface HirePackageContent {
  jobPosting: string;
  whereToPost: string;
  sourcingStrategy: string;
  screeningProcess: string;
  interviewScript: string;
  testProject: string;
  onboarding: string;
  quickReference: string;
}

export interface HirePosting {
  id: string;
  user_id: string;
  created_at: string;
  initial_description: string;
  budget_range: string | null;
  generated_content: HirePackageContent | string;
}
