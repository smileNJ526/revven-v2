import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router";
import {
  Loader2,
  Download,
  Eye,
  Code,
  Globe,
  Sparkles,
  ExternalLink,
  ArrowDown,
  CheckCircle,
  Circle,
} from "lucide-react";
import jsPDF from "jspdf";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { getLanguageConfig, getLanguageName } from "@/config/languages";
import { getTemplateById, type IndustryTemplate } from "@/data/industry-templates";
import V2Layout, { useV2Shell } from "@/components/v2/V2Layout";
import V2PageHeader from "@/components/v2/V2PageHeader";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import {
  V2LeadMagnetPreview,
  type StructuredLeadMagnetContent,
} from "@/components/v2/leadmagnet/V2LeadMagnetPreview";
import { V2TemplateGallery } from "@/components/v2/leadmagnet/V2TemplateGallery";
import { V2TemplateBadge } from "@/components/v2/leadmagnet/V2TemplateBadge";
import { V2TemplateDetailsModal } from "@/components/v2/leadmagnet/V2TemplateDetailsModal";

/**
 * v2 port of src/pages/LeadMagnetGenerator.tsx
 * (Tools > "Lead Magnet Generator"; v1 route "/lead", v2 route "/v2/lead").
 *
 * Strict behavior parity (backend OUT OF SCOPE — edge fns/tables/payloads
 * reused verbatim):
 *  - Step machine (1 template+business, 2 recommendations, 3 titles, 4
 *    review/brand/funnel), same validation and toast copy.
 *  - Recommendations & titles: streamed via fetch() to the `lead-magnet-chat`
 *    edge function with the SAME prompts and SSE parsing (IDEA: splitting,
 *    intro cleaning, title-line heuristics) as v1.
 *  - Content generation: parallel invoke of `generate-lead-magnet-content` /
 *    `generate-lead-magnet-multilingual` (by language) + `generate-lead-magnet-image`,
 *    identical bodies, 30s "taking longer" toast, progress-message cycling
 *    (8s interval on step 4), friendly-errors mapping.
 *  - Save: lead_magnet_projects insert/update; funnel:
 *    generate-landing-page-from-lead-magnet invoke + landing_page_projects insert
 *    + lead_magnet_projects landing_page_id link — all payloads verbatim. Funnel
 *    "Customize" navigates to /v2/landing-page-studio (v2 route, identical
 *    query param) now that the v2 Landing Page Studio route exists.
 *  - Export: identical jsPDF layout/logic (unchanged raw RGB PDF colors are
 *    canvas output, not UI utilities).
 *
 * Restyle only: wrapped in V2Layout; sonner -> v2Toast (per-callsite handles;
 * loading toasts use a persistent handle .update()/.dismiss() to mirror
 * toast.loading + id updates); portal Selects/Dialog re-themed via useV2Shell;
 * v1 gradient heading + raw `text-green-*`/`text-white` funnel colors tokenized.
 * v1 files left untouched.
 */

interface BusinessInfo {
  industry: string;
  idealCustomer: string;
  mainProblem: string;
  customerJourney: string;
  preferredType: string;
  targetLanguage: string;
}

interface BrandingInfo {
  businessName: string;
  additionalBranding: string;
}

const PROGRESS_MESSAGES = [
  "Analyzing your business context...",
  "Researching industry best practices...",
  "Crafting compelling content...",
  "Structuring your lead magnet...",
  "Generating professional cover image...",
  "Finalizing your premium content...",
];

// Draft persistence: keeps the multi-step flow alive across refreshes.
const DRAFT_STORAGE_KEY = "v2-lead-magnet-draft";
const DRAFT_VERSION = 1;

interface LeadMagnetDraft {
  version: number;
  step: number;
  selectedTemplateId: string | null;
  showTemplateGallery: boolean;
  businessInfo: BusinessInfo;
  recommendations: string[];
  introText: string;
  selectedRecommendation: string;
  titleOptions: string[];
  selectedTitle: string;
  structuredContent: StructuredLeadMagnetContent | null;
  coverImage: string;
  brandingInfo: BrandingInfo;
  savedProjectId: string | null;
  generatedLandingPageId: string | null;
}

function loadDraft(): LeadMagnetDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LeadMagnetDraft>;
    // Robust to schema drift: ignore drafts from other versions.
    if (!parsed || parsed.version !== DRAFT_VERSION) return null;
    return parsed as LeadMagnetDraft;
  } catch {
    return null;
  }
}

function clearDraft() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors (e.g. private mode).
  }
}

export default function V2LeadMagnetGenerator() {
  return (
    <V2Layout>
      <V2LeadMagnetGeneratorContent />
    </V2Layout>
  );
}

function V2LeadMagnetGeneratorContent() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isDark, scale } = useV2Shell();
  const portalClass = cn("v2-theme", isDark && "dark");

  const [step, setStep] = useState(1);
  const [progressMessage, setProgressMessage] = useState(PROGRESS_MESSAGES[0]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedTemplate, setSelectedTemplate] =
    useState<IndustryTemplate | null>(null);
  const [showTemplateGallery, setShowTemplateGallery] = useState(true);
  const [showTemplateDetailsModal, setShowTemplateDetailsModal] =
    useState(false);
  const [businessInfo, setBusinessInfo] = useState<BusinessInfo>({
    industry: "",
    idealCustomer: "",
    mainProblem: "",
    customerJourney: "",
    preferredType: "",
    targetLanguage:
      typeof navigator !== "undefined" ? navigator.language : "en-US",
  });
  const [recommendations, setRecommendations] = useState<string[]>([]);
  const [introText, setIntroText] = useState("");
  const [selectedRecommendation, setSelectedRecommendation] = useState("");
  const [titleOptions, setTitleOptions] = useState<string[]>([]);
  const [selectedTitle, setSelectedTitle] = useState("");
  const [, setGeneratedContent] = useState("");
  const [structuredContent, setStructuredContent] =
    useState<StructuredLeadMagnetContent | null>(null);
  const [coverImage, setCoverImage] = useState<string>("");
  const [showPreview, setShowPreview] = useState(true);
  const [brandingInfo, setBrandingInfo] = useState<BrandingInfo>({
    businessName: "",
    additionalBranding: "",
  });
  const [savedProjectId, setSavedProjectId] = useState<string | null>(null);
  const [generatedLandingPageId, setGeneratedLandingPageId] = useState<
    string | null
  >(null);
  const [pdfUrl] = useState<string | null>(null);

  // Draft persistence: has an in-progress draft been restored this session?
  const [draftRestored, setDraftRestored] = useState(false);
  const draftHydrated = useRef(false);

  // Restore an in-progress draft on mount (silent restore + discard banner).
  useEffect(() => {
    const draft = loadDraft();
    draftHydrated.current = true;
    if (!draft) return;

    setStep(draft.step);
    setShowTemplateGallery(draft.showTemplateGallery);
    if (draft.selectedTemplateId) {
      const template = getTemplateById(draft.selectedTemplateId);
      if (template) setSelectedTemplate(template);
    }
    setBusinessInfo(draft.businessInfo);
    setRecommendations(draft.recommendations);
    setIntroText(draft.introText);
    setSelectedRecommendation(draft.selectedRecommendation);
    setTitleOptions(draft.titleOptions);
    setSelectedTitle(draft.selectedTitle);
    if (draft.structuredContent) {
      setStructuredContent(draft.structuredContent);
      setGeneratedContent(JSON.stringify(draft.structuredContent, null, 2));
    }
    setCoverImage(draft.coverImage);
    setBrandingInfo(draft.brandingInfo);
    setSavedProjectId(draft.savedProjectId);
    setGeneratedLandingPageId(draft.generatedLandingPageId);
    setDraftRestored(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist the draft (debounced) whenever meaningful state changes. Skip while
  // a generation is in-flight to avoid saving transient/partial state.
  // Once a flow completes successfully, stop persisting so a pending debounce
  // (or the isLoading→false re-run) can't re-save the just-cleared draft.
  const draftFinalized = useRef(false);
  const finalizeDraft = () => {
    draftFinalized.current = true;
    clearDraft();
  };

  useEffect(() => {
    if (!draftHydrated.current || isLoading || draftFinalized.current) return;

    const timeout = setTimeout(() => {
      if (draftFinalized.current) return;
      const draft: LeadMagnetDraft = {
        version: DRAFT_VERSION,
        step,
        selectedTemplateId: selectedTemplate?.id ?? null,
        showTemplateGallery,
        businessInfo,
        recommendations,
        introText,
        selectedRecommendation,
        titleOptions,
        selectedTitle,
        structuredContent,
        coverImage,
        brandingInfo,
        savedProjectId,
        generatedLandingPageId,
      };
      try {
        window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
      } catch {
        // Ignore storage errors (e.g. quota exceeded / private mode).
      }
    }, 500);

    return () => clearTimeout(timeout);
  }, [
    isLoading,
    step,
    selectedTemplate,
    showTemplateGallery,
    businessInfo,
    recommendations,
    introText,
    selectedRecommendation,
    titleOptions,
    selectedTitle,
    structuredContent,
    coverImage,
    brandingInfo,
    savedProjectId,
    generatedLandingPageId,
  ]);

  const handleDiscardDraft = () => {
    clearDraft();
    setDraftRestored(false);
    window.location.reload();
  };

  // Cycle through progress messages during loading
  useEffect(() => {
    if (!isLoading || step !== 4) return;

    let messageIndex = 0;
    const interval = setInterval(() => {
      messageIndex = (messageIndex + 1) % PROGRESS_MESSAGES.length;
      setProgressMessage(PROGRESS_MESSAGES[messageIndex]);
    }, 8000); // Change message every 8 seconds

    return () => clearInterval(interval);
  }, [isLoading, step]);

  const applyTemplateDefaults = (templateId: string) => {
    const template = getTemplateById(templateId);
    if (!template) return;

    setBusinessInfo((prev) => ({
      ...prev,
      industry: template.name,
      idealCustomer: template.defaultContext.idealCustomerProfile,
      mainProblem: template.defaultContext.commonPainPoints[0],
      customerJourney:
        template.defaultContext.typicalJourneyStages[1] ||
        template.defaultContext.typicalJourneyStages[0],
      preferredType:
        template.contentStrategy.recommendedType === "both"
          ? ""
          : template.contentStrategy.recommendedType,
    }));

    setSelectedTemplate(template);
    setShowTemplateGallery(false);
    v2Toast.success({ title: `Applied ${template.name} best practices!` });
  };

  const handleRemoveTemplate = () => {
    setSelectedTemplate(null);
    v2Toast({ title: "Template removed. You can now customize manually." });
  };

  const handleSwitchTemplate = () => {
    setShowTemplateDetailsModal(false);
    setShowTemplateGallery(true);
  };

  // Helper function to extract title from recommendation
  const extractTitleFromRecommendation = (recommendation: string): string => {
    const lines = recommendation.split("\n").filter((line) => line.trim());
    const firstLine = lines[0]?.trim() || "";

    const isTitle =
      firstLine.length < 100 &&
      (firstLine.endsWith(":") || !firstLine.match(/[.!?]$/));

    if (isTitle) {
      return firstLine.replace(/:$/, "");
    }

    return firstLine.substring(0, 80);
  };

  const handleUseOriginalTitle = async () => {
    if (!selectedRecommendation) {
      v2Toast.error({ title: "Please select a recommendation" });
      return;
    }

    const extractedTitle = extractTitleFromRecommendation(
      selectedRecommendation,
    );
    setSelectedTitle(extractedTitle);
    v2Toast.success({ title: "Using original title!" });

    await generateStructuredContent(extractedTitle);
  };

  const generateStructuredContent = async (title: string) => {
    setIsLoading(true);
    setStep(4);
    setProgressMessage(PROGRESS_MESSAGES[0]); // Reset to first message

    const langName = getLanguageName(businessInfo.targetLanguage);
    const loadingToast = v2Toast({
      title: `Generating premium content in ${langName}...`,
      duration: Infinity,
    });

    // Setup timeout warning
    const timeoutWarning = setTimeout(() => {
      loadingToast.update({
        title: "Generation is taking longer than expected. Please wait...",
      });
    }, 30000); // Show message after 30 seconds

    try {
      const contentFunction =
        businessInfo.targetLanguage === "en-US"
          ? "generate-lead-magnet-content"
          : "generate-lead-magnet-multilingual";

      const [contentResponse, imageResponse] = await Promise.all([
        supabase.functions.invoke(contentFunction, {
          body: {
            title,
            businessInfo,
            targetLanguage: businessInfo.targetLanguage,
            templateId: selectedTemplate?.id,
          },
        }),
        supabase.functions.invoke("generate-lead-magnet-image", {
          body: {
            title,
            industry: businessInfo.industry,
            targetLanguage: businessInfo.targetLanguage,
          },
        }),
      ]);

      clearTimeout(timeoutWarning);

      if (contentResponse.error) {
        console.error("Content generation error:", contentResponse.error);
        throw new Error(
          contentResponse.error.message || "Failed to generate content",
        );
      }

      if (imageResponse.error) {
        console.warn(
          "Image generation failed, using fallback:",
          imageResponse.error,
        );
      }

      const content = contentResponse.data
        .content as StructuredLeadMagnetContent;
      const image = imageResponse.data?.image || "";

      setStructuredContent(content);
      setCoverImage(image);
      setGeneratedContent(JSON.stringify(content, null, 2)); // Keep for JSON view

      loadingToast.dismiss();
      v2Toast.success({ title: `Lead magnet generated in ${langName}!` });
    } catch (error) {
      clearTimeout(timeoutWarning);
      console.error("Generation error:", error);
      const { getFriendlyErrorMessage } = await import(
        "@/utils/friendly-errors"
      );
      const errorMessage = getFriendlyErrorMessage(
        error instanceof Error ? error.message : null,
        "Lead magnet generation",
      );
      loadingToast.dismiss();
      v2Toast.error({ title: errorMessage });
    } finally {
      setIsLoading(false);
    }
  };

  const handleGetRecommendations = async () => {
    if (
      !businessInfo.industry ||
      !businessInfo.idealCustomer ||
      !businessInfo.mainProblem
    ) {
      v2Toast.error({ title: "Please fill in all required fields" });
      return;
    }

    setIsLoading(true);
    setRecommendations([]);
    setIntroText("");

    try {
      const prompt = `Based on this business information, provide exactly 3-5 specific lead magnet ideas (provide at least 3):
      
Industry: ${businessInfo.industry}
${selectedTemplate ? `Industry Template: ${selectedTemplate.name}` : ""}
Ideal Customer: ${businessInfo.idealCustomer}
Main Problem Solved: ${businessInfo.mainProblem}
Customer Journey: ${businessInfo.customerJourney}
Preferred Type: ${businessInfo.preferredType || "Your recommendation"}

${
  selectedTemplate
    ? `
INDUSTRY-SPECIFIC REQUIREMENTS:
- Focus on these key metrics: ${selectedTemplate.industryIntelligence.keyMetrics.slice(0, 5).join(", ")}
- Reference these common tools: ${selectedTemplate.industryIntelligence.commonTools.slice(0, 5).join(", ")}
- Must include topics: ${selectedTemplate.contentStrategy.mustIncludeTopics.join(", ")}
- Proven format types for this industry: ${selectedTemplate.contentStrategy.provenFormats.join(", ")}

REAL-WORLD EXAMPLES IN THIS INDUSTRY:
${selectedTemplate.promptEnhancements.exampleScenarios.join("\n")}
`
    : ""
}

IMPORTANT:
- You MUST provide at least 3 complete ideas, preferably 5.
- Use PLAIN TEXT ONLY - NO markdown formatting (no **, no #, no other markup)
- Write naturally without bold, italics, or special formatting

Format your response as:
- First, a brief intro paragraph explaining the strategy
- Then list each idea starting with "IDEA:" followed by the complete description on multiple lines
- Separate each idea with a blank line

Example format:
[Intro paragraph here in plain text]

IDEA: First recommendation with detailed description
that can span multiple lines in plain text

IDEA: Second recommendation with detailed description
that can span multiple lines in plain text

IDEA: Third recommendation with detailed description
that can span multiple lines in plain text`;

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/lead-magnet-chat`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            messages: [{ role: "user", content: prompt }],
          }),
        },
      );

      if (!response.ok) throw new Error("Failed to generate recommendations");

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value);
          const lines = chunk.split("\n");

          for (const line of lines) {
            if (line.startsWith("data: ") && !line.includes("[DONE]")) {
              try {
                const json = JSON.parse(line.slice(6));
                const content = json.choices?.[0]?.delta?.content;
                if (content) {
                  accumulated += content;

                  const sections = accumulated.split(/IDEA:/);

                  let intro = sections[0].trim();
                  const sentences = intro.split(/[.!?]\s+/);
                  if (sentences.length > 1 && !intro.match(/[.!?]\s*$/)) {
                    intro = sentences.slice(0, -1).join(". ") + ".";
                  }
                  if (intro.length < 50 || !intro.match(/[.!?]\s*$/)) {
                    intro = "";
                  }

                  const ideas = sections
                    .slice(1)
                    .map((s) => s.trim())
                    .filter((s) => s.length > 20);

                  setIntroText(intro);
                  setRecommendations(ideas);
                }
              } catch {
                // Skip invalid JSON
              }
            }
          }
        }
      }

      setStep(2);
      v2Toast.success({ title: "Recommendations generated!" });
    } catch (error) {
      console.error("Error:", error);
      v2Toast.error({ title: "Failed to generate recommendations" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateTitles = async () => {
    if (!selectedRecommendation) {
      v2Toast.error({ title: "Please select a recommendation" });
      return;
    }

    setIsLoading(true);
    setTitleOptions([]);

    try {
      const prompt = `I've selected this concept: "${selectedRecommendation}"
      
Please generate 5-7 title variations following the PHASE 3 format from your instructions.`;

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/lead-magnet-chat`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            messages: [{ role: "user", content: prompt }],
          }),
        },
      );

      if (!response.ok) throw new Error("Failed to generate titles");

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value);
          const lines = chunk.split("\n");

          for (const line of lines) {
            if (line.startsWith("data: ") && !line.includes("[DONE]")) {
              try {
                const json = JSON.parse(line.slice(6));
                const content = json.choices?.[0]?.delta?.content;
                if (content) {
                  accumulated += content;

                  const allLines = accumulated
                    .split("\n")
                    .map((l) => l.trim())
                    .filter((l) => l.length > 0);
                  const titles: string[] = [];

                  for (const rawLine of allLines) {
                    const lowerLine = rawLine.toLowerCase();
                    const isCommentary =
                      lowerLine.match(
                        /^(here|these|below|based|excellent|great|perfect|wonderful|good|nice|this|that|i've|now|let|the|each)/i,
                      ) ||
                      lowerLine.includes("points") ||
                      lowerLine.includes("positions") ||
                      lowerLine.includes("service as") ||
                      (lowerLine.includes("solution") && rawLine.length < 100) ||
                      lowerLine.includes("designed to") ||
                      lowerLine.includes("tailored for") ||
                      lowerLine.includes("created specifically");

                    if (
                      !isCommentary &&
                      (rawLine.match(/^\d+[\.\):]/) ||
                        rawLine.startsWith("-") ||
                        rawLine.startsWith("•") ||
                        (rawLine.length > 20 &&
                          rawLine.split(" ").length >= 4))
                    ) {
                      const cleanTitle = rawLine
                        .replace(/^\d+[\.\):\s]+/, "")
                        .replace(/^[-•]\s*/, "")
                        .replace(/\*\*/g, "")
                        .trim();

                      if (cleanTitle.length > 15) {
                        titles.push(cleanTitle);
                      }
                    }
                  }

                  setTitleOptions(titles);
                }
              } catch {
                // Skip invalid JSON
              }
            }
          }
        }
      }

      setStep(3);
      v2Toast.success({ title: "Title options generated!" });
    } catch (error) {
      console.error("Error:", error);
      v2Toast.error({ title: "Failed to generate titles" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateContent = async () => {
    if (!selectedTitle) {
      v2Toast.error({ title: "Please select a title" });
      return;
    }

    await generateStructuredContent(selectedTitle);
  };

  const saveLeadMagnetProject = async (): Promise<string | null> => {
    if (!user || !structuredContent) return null;

    try {
      const projectData = {
        user_id: user.id,
        industry_template_id: selectedTemplate?.id || null,
        language_code: businessInfo.targetLanguage,
        business_name: brandingInfo.businessName || null,
        industry: businessInfo.industry || null,
        ideal_customer: businessInfo.idealCustomer || null,
        main_problem: businessInfo.mainProblem || null,
        customer_journey: businessInfo.customerJourney || null,
        preferred_type: businessInfo.preferredType || null,
        title: structuredContent.title,
        structured_content: structuredContent as never,
        cover_image_url: coverImage || null,
        pdf_url: pdfUrl || null,
        status: "completed" as const,
      };

      if (savedProjectId) {
        const { error } = await supabase
          .from("lead_magnet_projects")
          .update(projectData)
          .eq("id", savedProjectId);

        if (error) throw error;
        return savedProjectId;
      } else {
        const { data, error } = await supabase
          .from("lead_magnet_projects")
          .insert([projectData])
          .select()
          .single();

        if (error) throw error;
        setSavedProjectId(data.id);
        return data.id;
      }
    } catch (error) {
      console.error("Failed to save lead magnet:", error);
      v2Toast.error({ title: "Failed to save project" });
      return null;
    }
  };

  const handleGenerateLandingPage = async () => {
    if (!structuredContent || !user) {
      v2Toast.error({ title: "Please generate content first" });
      return;
    }

    setIsLoading(true);
    const funnelToast = v2Toast({
      title: "Creating your complete funnel...",
      duration: Infinity,
    });

    try {
      // Step 1: Save lead magnet project
      const leadMagnetId = await saveLeadMagnetProject();
      if (!leadMagnetId) throw new Error("Failed to save lead magnet");

      funnelToast.update({ title: "Generating landing page copy..." });

      // Step 2: Generate landing page copy using AI
      const { data: lpCopyData, error: lpError } =
        await supabase.functions.invoke(
          "generate-landing-page-from-lead-magnet",
          {
            body: {
              leadMagnetContent: structuredContent,
              businessInfo,
              brandingInfo,
              languageCode: businessInfo.targetLanguage,
            },
          },
        );

      if (lpError) throw lpError;

      funnelToast.update({ title: "Creating landing page project..." });

      // Step 3: Create landing page project
      const { data: landingPage, error: lpProjectError } = await supabase
        .from("landing_page_projects")
        .insert({
          user_id: user.id,
          lead_magnet_id: leadMagnetId,
          business_name: brandingInfo.businessName || businessInfo.industry,
          industry: businessInfo.industry,
          landing_page_goal: "Download Lead Magnet",
          target_audience: businessInfo.idealCustomer,
          main_offer: `Free Download: ${structuredContent.title}`,
          template_id: "convert",
          generated_copy: lpCopyData.landingPageCopy,
          form_config: {
            fields: ["email", "first_name"],
            submitText: `Download ${structuredContent.title}`,
            redirectUrl: null,
          },
          brand_colors: { primary: "#667eea", secondary: "#764ba2" },
          status: "draft",
        })
        .select()
        .single();

      if (lpProjectError) throw lpProjectError;

      // Step 4: Link lead magnet to landing page
      await supabase
        .from("lead_magnet_projects")
        .update({ landing_page_id: landingPage.id })
        .eq("id", leadMagnetId);

      setGeneratedLandingPageId(landingPage.id);
      // Funnel completed & everything persisted server-side — drop the draft.
      finalizeDraft();
      setDraftRestored(false);
      funnelToast.dismiss();
      v2Toast.success({
        title: "Landing page created! Click below to customize and publish.",
      });
    } catch (error) {
      console.error("Funnel generation error:", error);
      funnelToast.dismiss();
      v2Toast.error({ title: "Failed to generate landing page" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleExport = async () => {
    if (!structuredContent) {
      v2Toast.error({ title: "No content to export" });
      return;
    }

    // Save project when exporting
    if (user) {
      await saveLeadMagnetProject();
    }

    const langConfig = getLanguageConfig(businessInfo.targetLanguage);

    const pdf = new jsPDF({
      orientation: "p",
      unit: "mm",
      format: "a4",
    });

    // RTL support
    if (langConfig.rtl) {
      pdf.setR2L(true);
    }

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = langConfig.rtl ? pageWidth - 20 : 20;
    const maxWidth = pageWidth - 40;
    let yPos = 20;
    let pageNumber = 1;

    const addPageFooter = () => {
      const footerY = pageHeight - 15;
      pdf.setFontSize(9);
      pdf.setFont("helvetica", "normal");
      pdf.setTextColor(120, 120, 120);
      if (brandingInfo.businessName) {
        pdf.text(brandingInfo.businessName, margin, footerY);
      }
      pdf.text(`Page ${pageNumber}`, pageWidth - margin, footerY, {
        align: "right",
      });
      pageNumber++;
    };

    const checkNewPage = (neededSpace: number = 20) => {
      if (yPos > pageHeight - 35 - neededSpace) {
        addPageFooter();
        pdf.addPage();
        yPos = margin + 10;
        return true;
      }
      return false;
    };

    // Add cover image if available
    if (coverImage) {
      try {
        pdf.addImage(coverImage, "PNG", 0, 0, pageWidth, 120);

        pdf.setTextColor(255, 255, 255);
        pdf.setFontSize(28);
        pdf.setFont("helvetica", "bold");
        const titleLines = pdf.splitTextToSize(
          structuredContent.title,
          pageWidth - 60,
        );
        let titleY = 70;
        titleLines.forEach((line: string) => {
          pdf.text(line, pageWidth / 2, titleY, { align: "center" });
          titleY += 12;
        });

        if (brandingInfo.businessName) {
          pdf.setFontSize(14);
          pdf.text(brandingInfo.businessName, pageWidth / 2, titleY + 8, {
            align: "center",
          });
        }

        pdf.addPage();
        yPos = margin;
      } catch (error) {
        console.error("Error adding cover image:", error);
      }
    }

    // Introduction
    pdf.setFontSize(18);
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(30, 58, 138);
    pdf.text("Introduction", margin, yPos);
    yPos += 12;

    pdf.setFontSize(11);
    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(50, 50, 50);

    [
      structuredContent.introduction.hook,
      structuredContent.introduction.problem,
      structuredContent.introduction.solution_preview,
    ].forEach((text) => {
      const lines = pdf.splitTextToSize(text, maxWidth - 20);
      lines.forEach((line: string) => {
        checkNewPage();
        pdf.text(line, margin, yPos);
        yPos += 6;
      });
      yPos += 4;
    });

    yPos += 8;

    // Main sections
    structuredContent.main_sections.forEach((section) => {
      checkNewPage(30);

      pdf.setFontSize(16);
      pdf.setFont("helvetica", "bold");
      pdf.setTextColor(30, 58, 138);
      const sectionTitleLines = pdf.splitTextToSize(
        section.section_title,
        maxWidth - 5,
      );
      sectionTitleLines.forEach((line: string) => {
        pdf.text(line, margin, yPos);
        yPos += 8;
      });
      yPos += 2;

      section.items.forEach((item) => {
        checkNewPage(40);

        // Item title
        pdf.setFontSize(13);
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(59, 130, 246);
        const titleLines = pdf.splitTextToSize(item.item_title, maxWidth - 20);
        titleLines.forEach((line: string) => {
          pdf.text(line, margin + 5, yPos);
          yPos += 7;
        });
        yPos += 2;

        // Why
        pdf.setFontSize(10);
        pdf.setFont("helvetica", "normal");
        pdf.setTextColor(50, 50, 50);
        const textWidth = maxWidth - 25;
        const whyLines = pdf.splitTextToSize(item.why, textWidth);
        whyLines.forEach((line: string) => {
          checkNewPage();
          pdf.text(line, margin + 5, yPos);
          yPos += 5;
        });
        yPos += 3;

        // Pro tip box
        if (item.pro_tip) {
          const tipTextWidth = maxWidth - 30;
          const tipLines = pdf.splitTextToSize(item.pro_tip, tipTextWidth);

          const lineHeight = 4;
          const boxPadding = 10;
          const labelHeight = 5;
          const boxHeight =
            labelHeight + tipLines.length * lineHeight + boxPadding;

          checkNewPage(boxHeight + 5);

          pdf.setFillColor(255, 250, 230);
          pdf.setDrawColor(255, 193, 7);
          pdf.roundedRect(
            margin + 5,
            yPos - 3,
            maxWidth - 10,
            boxHeight,
            2,
            2,
            "FD",
          );

          pdf.setFontSize(9);
          pdf.setFont("helvetica", "bold");
          pdf.setTextColor(100, 100, 100);
          pdf.text("PRO TIP:", margin + 10, yPos);
          yPos += labelHeight;

          pdf.setFont("helvetica", "italic");
          tipLines.forEach((line: string) => {
            pdf.text(line, margin + 10, yPos);
            yPos += lineHeight;
          });
          yPos += 5;
        }

        yPos += 6;
      });

      yPos += 8;
    });

    // Conclusion
    if (structuredContent.conclusion) {
      checkNewPage(40);

      pdf.setFontSize(18);
      pdf.setFont("helvetica", "bold");
      pdf.setTextColor(30, 58, 138);
      pdf.text("Conclusion", margin, yPos);
      yPos += 12;

      pdf.setFontSize(11);
      pdf.setFont("helvetica", "normal");
      pdf.setTextColor(50, 50, 50);

      [
        structuredContent.conclusion.summary,
        structuredContent.conclusion.next_steps,
        structuredContent.conclusion.cta,
      ].forEach((text) => {
        const lines = pdf.splitTextToSize(text, maxWidth - 20);
        lines.forEach((line: string) => {
          checkNewPage();
          pdf.text(line, margin, yPos);
          yPos += 6;
        });
        yPos += 4;
      });
    }

    addPageFooter();

    const fileName = structuredContent.title
      ? structuredContent.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") + `-${langConfig.code}.pdf`
      : `lead-magnet-${langConfig.code}.pdf`;

    pdf.save(fileName);
    // Final export succeeded — drop the in-progress draft.
    finalizeDraft();
    setDraftRestored(false);
    v2Toast.success({ title: `PDF downloaded in ${langConfig.name}!` });
  };

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8">
      <V2PageHeader
        title="Lead Magnet Generator"
        description="Create high-converting checklists and cheat sheets for your business"
      />

      {/* Restored draft banner */}
      {draftRestored && (
        <Card className="mb-6 flex flex-col gap-3 border-primary/30 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-foreground">
            We restored your in-progress lead magnet from a previous session.
          </p>
          <Button variant="outline" size="sm" onClick={handleDiscardDraft}>
            Discard draft &amp; start over
          </Button>
        </Card>
      )}

      {/* Template Details Modal */}
      <V2TemplateDetailsModal
        template={selectedTemplate}
        open={showTemplateDetailsModal}
        onOpenChange={setShowTemplateDetailsModal}
        onSwitchTemplate={handleSwitchTemplate}
        portalClass={portalClass}
        scale={scale}
      />

      {/* Step 0: Template Selection */}
      {showTemplateGallery && step === 1 && (
        <Card className="p-6">
          <V2TemplateGallery
            selectedTemplateId={selectedTemplate?.id || null}
            onSelectTemplate={applyTemplateDefaults}
            onSkip={() => setShowTemplateGallery(false)}
            portalClass={portalClass}
            scale={scale}
          />
        </Card>
      )}

      {/* Template Badge */}
      {selectedTemplate && !showTemplateGallery && (
        <div className="mb-6">
          <V2TemplateBadge
            template={selectedTemplate}
            onViewDetails={() => setShowTemplateDetailsModal(true)}
            onRemove={handleRemoveTemplate}
          />
        </div>
      )}

      {!showTemplateGallery && step === 1 && (
        <Card className="space-y-4 p-6">
          <h2 className="mb-4 text-2xl font-semibold">
            Step 1: Tell us about your business
          </h2>

          <div className="space-y-2">
            <Label htmlFor="industry">Industry/Niche *</Label>
            <Input
              id="industry"
              placeholder="e.g., Real estate investor, Roofing company"
              value={businessInfo.industry}
              onChange={(e) =>
                setBusinessInfo({ ...businessInfo, industry: e.target.value })
              }
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="idealCustomer">Ideal Customer *</Label>
            <Textarea
              id="idealCustomer"
              placeholder="Demographics, pain points, goals..."
              value={businessInfo.idealCustomer}
              onChange={(e) =>
                setBusinessInfo({
                  ...businessInfo,
                  idealCustomer: e.target.value,
                })
              }
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="mainProblem">Main Problem You Solve *</Label>
            <Textarea
              id="mainProblem"
              placeholder="What's the primary problem you solve?"
              value={businessInfo.mainProblem}
              onChange={(e) =>
                setBusinessInfo({
                  ...businessInfo,
                  mainProblem: e.target.value,
                })
              }
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="customerJourney">Customer Journey</Label>
            <Textarea
              id="customerJourney"
              placeholder="How do they find you and what's next after downloading?"
              value={businessInfo.customerJourney}
              onChange={(e) =>
                setBusinessInfo({
                  ...businessInfo,
                  customerJourney: e.target.value,
                })
              }
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="preferredType">Preferred Type</Label>
            <Input
              id="preferredType"
              placeholder="Checklist, Cheat Sheet, or leave blank for recommendation"
              value={businessInfo.preferredType}
              onChange={(e) =>
                setBusinessInfo({
                  ...businessInfo,
                  preferredType: e.target.value,
                })
              }
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="targetLanguage">Target Language &amp; Market</Label>
            <Select
              value={businessInfo.targetLanguage}
              onValueChange={(value) =>
                setBusinessInfo({ ...businessInfo, targetLanguage: value })
              }
            >
              <SelectTrigger id="targetLanguage">
                <SelectValue placeholder="Select language..." />
              </SelectTrigger>
              <SelectContent className={portalClass} style={{ zoom: scale }}>
                <SelectGroup>
                  <SelectLabel>Major Business Languages</SelectLabel>
                  <SelectItem value="en-US">English (United States)</SelectItem>
                  <SelectItem value="en-GB">
                    English (United Kingdom)
                  </SelectItem>
                  <SelectItem value="es-ES">Spanish (Spain)</SelectItem>
                  <SelectItem value="es-MX">Spanish (Mexico/LATAM)</SelectItem>
                  <SelectItem value="fr-FR">French (France)</SelectItem>
                  <SelectItem value="fr-CA">French (Canada)</SelectItem>
                  <SelectItem value="de-DE">German</SelectItem>
                  <SelectItem value="pt-BR">Portuguese (Brazil)</SelectItem>
                  <SelectItem value="pt-PT">Portuguese (Portugal)</SelectItem>
                  <SelectItem value="zh-CN">Chinese (Simplified)</SelectItem>
                  <SelectItem value="ja-JP">Japanese</SelectItem>
                  <SelectItem value="ko-KR">Korean</SelectItem>
                  <SelectItem value="it-IT">Italian</SelectItem>
                  <SelectItem value="nl-NL">Dutch</SelectItem>
                </SelectGroup>
                <SelectSeparator />
                <SelectGroup>
                  <SelectLabel>Emerging Markets</SelectLabel>
                  <SelectItem value="ar-SA">Arabic</SelectItem>
                  <SelectItem value="hi-IN">Hindi</SelectItem>
                  <SelectItem value="ru-RU">Russian</SelectItem>
                  <SelectItem value="tr-TR">Turkish</SelectItem>
                  <SelectItem value="pl-PL">Polish</SelectItem>
                  <SelectItem value="sv-SE">Swedish</SelectItem>
                  <SelectItem value="th-TH">Thai</SelectItem>
                  <SelectItem value="vi-VN">Vietnamese</SelectItem>
                  <SelectItem value="id-ID">Indonesian</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Content will be generated natively in your selected language with
              culturally-relevant examples
            </p>
          </div>

          <Button
            onClick={handleGetRecommendations}
            disabled={isLoading}
            className="w-full"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />{" "}
                Generating...
              </>
            ) : (
              "Get Recommendations"
            )}
          </Button>
        </Card>
      )}

      {step === 2 && (
        <Card className="space-y-4 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-2xl font-semibold">
              Step 2: Choose a recommendation
            </h2>
            <Button
              onClick={handleGetRecommendations}
              disabled={isLoading}
              variant="outline"
              size="sm"
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />{" "}
                  Generating...
                </>
              ) : (
                "Regenerate 3 More"
              )}
            </Button>
          </div>

          <div className="space-y-4">
            <div className="mb-4 flex items-center gap-2">
              <div className="h-1 w-1 animate-pulse rounded-full bg-primary" />
              <h3 className="text-lg font-semibold text-foreground">
                AI Recommendations
              </h3>
            </div>
            {recommendations.length > 0 ? (
              <div className="space-y-6">
                {introText && (
                  <div className="rounded-lg border border-border/50 bg-muted/30 p-4">
                    <p className="m-0 whitespace-pre-wrap leading-relaxed text-foreground/80">
                      {introText}
                    </p>
                  </div>
                )}

                <div className="grid gap-4">
                  {recommendations.map((idea, idx) => (
                    <Card
                      key={idx}
                      className="group relative cursor-pointer overflow-hidden border-2 border-primary/20 bg-gradient-to-br from-card via-card to-primary/5 p-6 transition-all duration-300 hover:border-primary/40 hover:shadow-2xl hover:shadow-primary/20 active:scale-[0.99]"
                      onClick={() => setSelectedRecommendation(idea)}
                    >
                      <div className="absolute inset-0 bg-gradient-to-br from-primary/0 via-primary/5 to-primary/10 opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
                      <div className="absolute right-0 top-0 h-32 w-32 rounded-full bg-primary/5 blur-3xl transition-colors duration-500 group-hover:bg-primary/10" />

                      <div className="relative flex items-start gap-4">
                        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary/20 to-primary/10 shadow-lg transition-all duration-300 group-hover:from-primary/30 group-hover:to-primary/20 group-hover:shadow-primary/30">
                          <span className="text-base font-bold text-primary transition-transform group-hover:scale-110">
                            {idx + 1}
                          </span>
                        </div>
                        <div className="flex-1 space-y-3">
                          {(() => {
                            const lines = idea
                              .split("\n")
                              .filter((line) => line.trim());
                            const firstLine = lines[0]?.trim() || "";
                            const restLines = lines.slice(1);

                            const isTitle =
                              firstLine.length < 100 &&
                              (firstLine.endsWith(":") ||
                                !firstLine.match(/[.!?]$/));

                            return (
                              <>
                                {isTitle ? (
                                  <>
                                    <h4 className="text-base font-bold leading-tight text-foreground transition-colors group-hover:text-primary">
                                      {firstLine.replace(/:$/, "")}
                                    </h4>
                                    {restLines.length > 0 && (
                                      <div className="space-y-2">
                                        {restLines.map((line, i) => (
                                          <p
                                            key={i}
                                            className="text-sm leading-relaxed text-foreground/80 transition-colors group-hover:text-foreground/90"
                                          >
                                            {line.trim()}
                                          </p>
                                        ))}
                                      </div>
                                    )}
                                  </>
                                ) : (
                                  <div className="space-y-2">
                                    {lines.map((line, i) => (
                                      <p
                                        key={i}
                                        className="text-sm leading-relaxed text-foreground/80 transition-colors group-hover:text-foreground/90"
                                      >
                                        {line.trim()}
                                      </p>
                                    ))}
                                  </div>
                                )}
                              </>
                            );
                          })()}
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            ) : (
              <div className="py-8 text-center">
                <p className="italic text-muted-foreground">
                  No recommendations generated yet
                </p>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="selectedRecommendation">
              Selected concept (click a box above or write your own)
            </Label>
            <Textarea
              id="selectedRecommendation"
              placeholder="Your chosen concept will appear here, or write your own..."
              value={selectedRecommendation}
              onChange={(e) => setSelectedRecommendation(e.target.value)}
              rows={4}
            />
          </div>

          <div className="flex gap-2">
            <Button onClick={() => setStep(1)} variant="outline">
              Back
            </Button>
            <Button
              onClick={handleUseOriginalTitle}
              disabled={isLoading || !selectedRecommendation}
              variant="outline"
              className="flex-1"
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />{" "}
                  Generating...
                </>
              ) : (
                "Use Original Title"
              )}
            </Button>
            <Button
              onClick={handleGenerateTitles}
              disabled={isLoading || !selectedRecommendation}
              className="flex-1"
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />{" "}
                  Generating...
                </>
              ) : (
                "Generate New Titles"
              )}
            </Button>
          </div>
        </Card>
      )}

      {step === 3 && (
        <Card className="space-y-4 p-6">
          <h2 className="mb-4 text-2xl font-semibold">Step 3: Choose a title</h2>

          <div className="space-y-4">
            <div className="mb-4 flex items-center gap-2">
              <div className="h-1 w-1 animate-pulse rounded-full bg-primary" />
              <h3 className="text-lg font-semibold text-foreground">
                Title Options
              </h3>
            </div>

            {titleOptions.length > 0 ? (
              <div className="grid gap-3">
                {titleOptions.map((title, idx) => (
                  <Card
                    key={idx}
                    className={cn(
                      "group relative cursor-pointer border-2 bg-gradient-to-br from-card via-card to-primary/5 p-4 transition-all duration-300 hover:shadow-lg hover:shadow-primary/10 active:scale-[0.99]",
                      selectedTitle === title
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-primary/40",
                    )}
                    onClick={() => setSelectedTitle(title)}
                  >
                    <div className="absolute inset-0 bg-gradient-to-br from-primary/0 via-primary/5 to-primary/10 opacity-0 transition-opacity duration-500 group-hover:opacity-100" />

                    <div className="relative">
                      <p className="text-sm leading-relaxed text-foreground/90 transition-colors group-hover:text-foreground">
                        {title}
                      </p>
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center">
                <p className="italic text-muted-foreground">
                  Generating title options...
                </p>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="selectedTitle">
              Selected title (or customize it)
            </Label>
            <Textarea
              id="selectedTitle"
              placeholder="Your chosen title will appear here, or customize it..."
              value={selectedTitle}
              onChange={(e) => setSelectedTitle(e.target.value)}
              rows={3}
            />
          </div>

          <div className="flex gap-2">
            <Button onClick={() => setStep(2)} variant="outline">
              Back
            </Button>
            <Button
              onClick={handleGenerateContent}
              disabled={isLoading}
              className="flex-1"
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />{" "}
                  Generating...
                </>
              ) : (
                "Generate Full Content"
              )}
            </Button>
          </div>
        </Card>
      )}

      {step === 4 && (
        <div className="space-y-6">
          {isLoading ? (
            <Card className="border-2 bg-gradient-to-br from-primary/5 to-secondary/5 p-12">
              <div
                className="flex flex-col items-center justify-center space-y-6"
                role="status"
                aria-live="polite"
                aria-busy="true"
              >
                <div className="relative">
                  <Loader2
                    className="h-16 w-16 animate-spin text-primary"
                    aria-hidden
                  />
                  <div className="absolute inset-0 h-16 w-16 animate-pulse rounded-full bg-primary/10" />
                </div>

                <div className="max-w-md space-y-3 text-center">
                  <h3 className="text-2xl font-bold text-primary">
                    Generating Your Premium Lead Magnet
                  </h3>
                  <p className="animate-pulse text-base font-medium text-foreground">
                    {progressMessage}
                  </p>
                  <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                    <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-primary" />
                    This usually takes 2-3 minutes
                  </p>
                </div>

                <div className="mt-4 flex gap-2">
                  {PROGRESS_MESSAGES.map((_, index) => (
                    <div
                      key={index}
                      className={cn(
                        "h-1.5 w-8 rounded-full transition-all duration-500",
                        index === PROGRESS_MESSAGES.indexOf(progressMessage)
                          ? "scale-110 bg-primary"
                          : "bg-primary/20",
                      )}
                    />
                  ))}
                </div>
              </div>
            </Card>
          ) : structuredContent ? (
            <>
              <Card className="p-6">
                <div className="mb-6 flex items-center justify-between">
                  <div>
                    <h2 className="text-2xl font-semibold">
                      Step 4: Review &amp; Brand
                    </h2>
                    <div className="mt-2 flex items-center gap-2">
                      <Badge
                        variant="secondary"
                        className="flex items-center gap-2"
                      >
                        <Globe className="h-3 w-3" aria-hidden />
                        {getLanguageName(businessInfo.targetLanguage)}
                      </Badge>
                      {getLanguageConfig(businessInfo.targetLanguage).rtl && (
                        <Badge variant="outline">RTL Layout</Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      onClick={() => setShowPreview(!showPreview)}
                      variant="outline"
                      size="sm"
                    >
                      {showPreview ? (
                        <>
                          <Code className="mr-2 h-4 w-4" aria-hidden /> JSON
                        </>
                      ) : (
                        <>
                          <Eye className="mr-2 h-4 w-4" aria-hidden /> Preview
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                {showPreview ? (
                  <V2LeadMagnetPreview
                    content={structuredContent}
                    coverImage={coverImage}
                    brandingInfo={brandingInfo}
                    languageCode={businessInfo.targetLanguage}
                  />
                ) : (
                  <div className="rounded-lg bg-muted p-4">
                    <pre className="max-h-96 overflow-auto text-xs">
                      {JSON.stringify(structuredContent, null, 2)}
                    </pre>
                  </div>
                )}
              </Card>

              {/* Branding Section */}
              <Card className="p-6">
                <h3 className="mb-4 text-xl font-semibold">
                  Add Branding (Optional)
                </h3>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="businessName">Business Name</Label>
                    <Input
                      id="businessName"
                      placeholder="Your Business Name"
                      value={brandingInfo.businessName}
                      onChange={(e) =>
                        setBrandingInfo({
                          ...brandingInfo,
                          businessName: e.target.value,
                        })
                      }
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="additionalBranding">
                      Additional Branding Text
                    </Label>
                    <Textarea
                      id="additionalBranding"
                      placeholder="Website, tagline, or other branding..."
                      value={brandingInfo.additionalBranding}
                      onChange={(e) =>
                        setBrandingInfo({
                          ...brandingInfo,
                          additionalBranding: e.target.value,
                        })
                      }
                      rows={3}
                    />
                  </div>
                </div>

                <div className="mt-6 flex gap-2">
                  <Button onClick={() => setStep(3)} variant="outline">
                    Back
                  </Button>
                  <Button onClick={handleExport} className="flex-1">
                    <Download className="mr-2 h-4 w-4" aria-hidden /> Download PDF
                  </Button>
                </div>
              </Card>

              {/* Complete Funnel Card */}
              <Card className="border-2 border-primary/20 bg-gradient-to-br from-primary/5 via-background to-secondary/5 p-6">
                <h3 className="mb-2 text-xl font-bold">
                  🚀 Complete Your Funnel
                </h3>
                <p className="mb-6 text-muted-foreground">
                  Generate a matching landing page to capture leads and deliver
                  this lead magnet automatically
                </p>

                {/* Funnel Visualization */}
                <div className="mb-6 space-y-3 rounded-lg bg-background/50 p-4">
                  <div className="flex items-center gap-3">
                    <CheckCircle
                      className="h-5 w-5 flex-shrink-0 text-primary"
                      aria-hidden
                    />
                    <div className="flex-1">
                      <p className="font-medium">Lead Magnet Created</p>
                      <p className="text-sm text-muted-foreground">
                        {structuredContent.title}
                      </p>
                    </div>
                  </div>

                  <div className="flex justify-center">
                    <ArrowDown
                      className="h-5 w-5 text-muted-foreground"
                      aria-hidden
                    />
                  </div>

                  <div className="flex items-center gap-3">
                    {generatedLandingPageId ? (
                      <CheckCircle
                        className="h-5 w-5 flex-shrink-0 text-primary"
                        aria-hidden
                      />
                    ) : (
                      <Circle
                        className="h-5 w-5 flex-shrink-0 text-muted-foreground"
                        aria-hidden
                      />
                    )}
                    <div className="flex-1">
                      <p className="font-medium">Landing Page</p>
                      <p className="text-sm text-muted-foreground">
                        Captures email addresses with opt-in form
                      </p>
                    </div>
                  </div>

                  <div className="flex justify-center">
                    <ArrowDown
                      className="h-5 w-5 text-muted-foreground"
                      aria-hidden
                    />
                  </div>

                  <div className="flex items-center gap-3">
                    {generatedLandingPageId ? (
                      <CheckCircle
                        className="h-5 w-5 flex-shrink-0 text-primary"
                        aria-hidden
                      />
                    ) : (
                      <Circle
                        className="h-5 w-5 flex-shrink-0 text-muted-foreground"
                        aria-hidden
                      />
                    )}
                    <div className="flex-1">
                      <p className="font-medium">Email Delivery</p>
                      <p className="text-sm text-muted-foreground">
                        Automatically sends download link
                      </p>
                    </div>
                  </div>
                </div>

                {!generatedLandingPageId ? (
                  <Button
                    size="lg"
                    className="w-full"
                    onClick={handleGenerateLandingPage}
                    disabled={isLoading || !structuredContent}
                  >
                    {isLoading ? (
                      <>
                        <Loader2
                          className="mr-2 h-4 w-4 animate-spin"
                          aria-hidden
                        />
                        Creating Landing Page...
                      </>
                    ) : (
                      <>
                        <Sparkles className="mr-2 h-4 w-4" aria-hidden />
                        Generate Landing Page &amp; Email Automation
                      </>
                    )}
                  </Button>
                ) : (
                  <div className="space-y-3">
                    <div className="rounded-lg border border-primary/20 bg-primary/10 p-3">
                      <p className="text-center text-sm font-medium text-primary">
                        ✓ Your funnel is ready!
                      </p>
                    </div>
                    <Button
                      variant="default"
                      size="lg"
                      className="w-full"
                      onClick={() =>
                        navigate(
                          `/v2/landing-page-studio?project=${generatedLandingPageId}`,
                        )
                      }
                    >
                      <ExternalLink className="mr-2 h-4 w-4" aria-hidden />
                      Customize Landing Page
                    </Button>
                  </div>
                )}
              </Card>
            </>
          ) : (
            <Card className="p-12">
              <div className="space-y-4 text-center" role="alert">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
                  <Circle className="h-8 w-8 text-destructive" aria-hidden />
                </div>
                <h3 className="text-xl font-semibold">Generation Failed</h3>
                <p className="text-muted-foreground">
                  There was an error generating your lead magnet content.
                </p>
                <Button
                  onClick={() => setStep(3)}
                  variant="outline"
                  className="mt-4"
                >
                  Go Back &amp; Try Again
                </Button>
              </div>
            </Card>
          )}
        </div>
      )}
    </main>
  );
}
