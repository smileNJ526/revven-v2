import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, Download, Eye, Code, Globe, Sparkles, ExternalLink, ArrowDown, CheckCircle, Circle } from "lucide-react";
import jsPDF from "jspdf";
import { LeadMagnetPreview, StructuredLeadMagnetContent } from "@/components/lead-magnet/LeadMagnetPreview";
import { getLanguageConfig, getLanguageName } from "@/config/languages";
import { TemplateGallery } from "@/components/lead-magnet/TemplateGallery";
import { TemplateBadge } from "@/components/lead-magnet/TemplateBadge";
import { TemplateDetailsModal } from "@/components/lead-magnet/TemplateDetailsModal";
import { getTemplateById, type IndustryTemplate } from "@/data/industry-templates";
import { useAuth } from "@/contexts/AuthContext";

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
  "Finalizing your premium content..."
];

export default function LeadMagnetGenerator() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [step, setStep] = useState(1);
  const [progressMessage, setProgressMessage] = useState(PROGRESS_MESSAGES[0]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<IndustryTemplate | null>(null);
  const [showTemplateGallery, setShowTemplateGallery] = useState(true);
  const [showTemplateDetailsModal, setShowTemplateDetailsModal] = useState(false);
  const [businessInfo, setBusinessInfo] = useState<BusinessInfo>({
    industry: "",
    idealCustomer: "",
    mainProblem: "",
    customerJourney: "",
    preferredType: "",
    targetLanguage: typeof navigator !== 'undefined' ? navigator.language : "en-US",
  });
  const [recommendations, setRecommendations] = useState<string[]>([]);
  const [introText, setIntroText] = useState("");
  const [selectedRecommendation, setSelectedRecommendation] = useState("");
  const [titleOptions, setTitleOptions] = useState<string[]>([]);
  const [selectedTitle, setSelectedTitle] = useState("");
  const [generatedContent, setGeneratedContent] = useState("");
  const [structuredContent, setStructuredContent] = useState<StructuredLeadMagnetContent | null>(null);
  const [coverImage, setCoverImage] = useState<string>("");
  const [showPreview, setShowPreview] = useState(true);
  const [brandingInfo, setBrandingInfo] = useState<BrandingInfo>({
    businessName: "",
    additionalBranding: "",
  });
  const [savedProjectId, setSavedProjectId] = useState<string | null>(null);
  const [generatedLandingPageId, setGeneratedLandingPageId] = useState<string | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);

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

    setBusinessInfo(prev => ({
      ...prev,
      industry: template.name,
      idealCustomer: template.defaultContext.idealCustomerProfile,
      mainProblem: template.defaultContext.commonPainPoints[0],
      customerJourney: template.defaultContext.typicalJourneyStages[1] || template.defaultContext.typicalJourneyStages[0],
      preferredType: template.contentStrategy.recommendedType === "both" ? "" : template.contentStrategy.recommendedType
    }));

    setSelectedTemplate(template);
    setShowTemplateGallery(false);
    toast.success(`Applied ${template.name} best practices!`);
  };

  const handleRemoveTemplate = () => {
    setSelectedTemplate(null);
    toast.info("Template removed. You can now customize manually.");
  };

  const handleSwitchTemplate = () => {
    setShowTemplateDetailsModal(false);
    setShowTemplateGallery(true);
  };

  // Helper function to extract title from recommendation
  const extractTitleFromRecommendation = (recommendation: string): string => {
    const lines = recommendation.split('\n').filter(line => line.trim());
    const firstLine = lines[0]?.trim() || '';
    
    // Check if first line is a title (short and likely ends with colon or is under 100 chars)
    const isTitle = firstLine.length < 100 && (firstLine.endsWith(':') || !firstLine.match(/[.!?]$/));
    
    if (isTitle) {
      return firstLine.replace(/:$/, '');
    }
    
    // If no clear title, use first 80 chars as title
    return firstLine.substring(0, 80);
  };

  const handleUseOriginalTitle = async () => {
    if (!selectedRecommendation) {
      toast.error("Please select a recommendation");
      return;
    }

    const extractedTitle = extractTitleFromRecommendation(selectedRecommendation);
    setSelectedTitle(extractedTitle);
    toast.success("Using original title!");
    
    // Skip to content generation with new structured approach
    await generateStructuredContent(extractedTitle);
  };

  const generateStructuredContent = async (title: string) => {
    setIsLoading(true);
    setStep(4);
    setProgressMessage(PROGRESS_MESSAGES[0]); // Reset to first message
    
    const langName = getLanguageName(businessInfo.targetLanguage);
    const toastId = toast.loading(`Generating premium content in ${langName}...`);
    
    // Setup timeout warning
    const timeoutWarning = setTimeout(() => {
      toast.info("Generation is taking longer than expected. Please wait...", { id: toastId });
    }, 30000); // Show message after 30 seconds
    
    try {
      // Use multilingual function if language is not English
      const contentFunction = businessInfo.targetLanguage === 'en-US' 
        ? 'generate-lead-magnet-content'
        : 'generate-lead-magnet-multilingual';
      
      // Generate content and image in parallel with timeout handling
      const [contentResponse, imageResponse] = await Promise.all([
        supabase.functions.invoke(contentFunction, {
          body: { 
            title, 
            businessInfo,
            targetLanguage: businessInfo.targetLanguage,
            templateId: selectedTemplate?.id
          }
        }),
        supabase.functions.invoke('generate-lead-magnet-image', {
          body: { 
            title, 
            industry: businessInfo.industry,
            targetLanguage: businessInfo.targetLanguage
          }
        })
      ]);

      clearTimeout(timeoutWarning);

      if (contentResponse.error) {
        console.error("Content generation error:", contentResponse.error);
        throw new Error(contentResponse.error.message || "Failed to generate content");
      }
      
      if (imageResponse.error) {
        console.warn("Image generation failed, using fallback:", imageResponse.error);
      }

      const content = contentResponse.data.content as StructuredLeadMagnetContent;
      const image = imageResponse.data?.image || "";

      setStructuredContent(content);
      setCoverImage(image);
      setGeneratedContent(JSON.stringify(content, null, 2)); // Keep for JSON view
      
      toast.success(`Lead magnet generated in ${langName}!`, { id: toastId });
    } catch (error) {
      clearTimeout(timeoutWarning);
      console.error("Generation error:", error);
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      const errorMessage = getFriendlyErrorMessage(error instanceof Error ? error.message : null, "Lead magnet generation");
      toast.error(errorMessage, { id: toastId });
    } finally {
      setIsLoading(false);
    }
  };

  const handleGetRecommendations = async () => {
    if (!businessInfo.industry || !businessInfo.idealCustomer || !businessInfo.mainProblem) {
      toast.error("Please fill in all required fields");
      return;
    }

    setIsLoading(true);
    setRecommendations([]);
    setIntroText("");
    
    try {
      const prompt = `Based on this business information, provide exactly 3-5 specific lead magnet ideas (provide at least 3):
      
Industry: ${businessInfo.industry}
${selectedTemplate ? `Industry Template: ${selectedTemplate.name}` : ''}
Ideal Customer: ${businessInfo.idealCustomer}
Main Problem Solved: ${businessInfo.mainProblem}
Customer Journey: ${businessInfo.customerJourney}
Preferred Type: ${businessInfo.preferredType || "Your recommendation"}

${selectedTemplate ? `
INDUSTRY-SPECIFIC REQUIREMENTS:
- Focus on these key metrics: ${selectedTemplate.industryIntelligence.keyMetrics.slice(0, 5).join(', ')}
- Reference these common tools: ${selectedTemplate.industryIntelligence.commonTools.slice(0, 5).join(', ')}
- Must include topics: ${selectedTemplate.contentStrategy.mustIncludeTopics.join(', ')}
- Proven format types for this industry: ${selectedTemplate.contentStrategy.provenFormats.join(', ')}

REAL-WORLD EXAMPLES IN THIS INDUSTRY:
${selectedTemplate.promptEnhancements.exampleScenarios.join('\n')}
` : ''}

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
          body: JSON.stringify({ messages: [{ role: "user", content: prompt }] }),
        }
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
                  
                  // Parse accumulated content
                  const sections = accumulated.split(/IDEA:/);
                  
                  // Clean intro - only keep complete sentences, filter out fragments
                  let intro = sections[0].trim();
                  // Remove incomplete sentence fragments at the end (no period)
                  const sentences = intro.split(/[.!?]\s+/);
                  if (sentences.length > 1 && !intro.match(/[.!?]\s*$/)) {
                    // Last sentence is incomplete, remove it
                    intro = sentences.slice(0, -1).join('. ') + '.';
                  }
                  // Only keep intro if it's substantial (at least 50 chars) and complete
                  if (intro.length < 50 || !intro.match(/[.!?]\s*$/)) {
                    intro = '';
                  }
                  
                  const ideas = sections.slice(1).map(s => s.trim()).filter(s => s.length > 20);
                  
                  setIntroText(intro);
                  setRecommendations(ideas);
                }
              } catch (e) {
                // Skip invalid JSON
              }
            }
          }
        }
      }

      setStep(2);
      toast.success("Recommendations generated!");
    } catch (error) {
      console.error("Error:", error);
      toast.error("Failed to generate recommendations");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateTitles = async () => {
    if (!selectedRecommendation) {
      toast.error("Please select a recommendation");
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
          body: JSON.stringify({ messages: [{ role: "user", content: prompt }] }),
        }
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
                  
                  // Parse titles - split by newlines and filter out empty/intro lines
                  const allLines = accumulated.split('\n').map(l => l.trim()).filter(l => l.length > 0);
                  const titles: string[] = [];
                  
                  for (const line of allLines) {
                    // Skip intro/explanation/commentary lines
                    const lowerLine = line.toLowerCase();
                    const isCommentary = 
                      lowerLine.match(/^(here|these|below|based|excellent|great|perfect|wonderful|good|nice|this|that|i've|now|let|the|each)/i) ||
                      lowerLine.includes('points') ||
                      lowerLine.includes('positions') ||
                      lowerLine.includes('service as') ||
                      lowerLine.includes('solution') && line.length < 100 ||
                      lowerLine.includes('designed to') ||
                      lowerLine.includes('tailored for') ||
                      lowerLine.includes('created specifically');
                    
                    // Look for actual title patterns
                    if (!isCommentary && (
                        line.match(/^\d+[\.\):]/) || // Numbered: "1.", "1)", "1:"
                        line.startsWith('-') || // Bullet: "- Title"
                        line.startsWith('•') || // Bullet: "• Title"
                        (line.length > 20 && line.split(' ').length >= 4))) { // Substantial lines with multiple words
                      
                      // Clean up the title
                      let cleanTitle = line
                        .replace(/^\d+[\.\):\s]+/, '') // Remove numbering
                        .replace(/^[-•]\s*/, '') // Remove bullets
                        .replace(/\*\*/g, '') // Remove markdown bold
                        .trim();
                      
                      if (cleanTitle.length > 15) { // Must be substantial
                        titles.push(cleanTitle);
                      }
                    }
                  }
                  
                  setTitleOptions(titles);
                }
              } catch (e) {
                // Skip invalid JSON
              }
            }
          }
        }
      }

      setStep(3);
      toast.success("Title options generated!");
    } catch (error) {
      console.error("Error:", error);
      toast.error("Failed to generate titles");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateContent = async () => {
    if (!selectedTitle) {
      toast.error("Please select a title");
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
        structured_content: structuredContent as any,
        cover_image_url: coverImage || null,
        pdf_url: pdfUrl || null,
        status: 'completed' as const
      };

      if (savedProjectId) {
        // Update existing project
        const { error } = await supabase
          .from('lead_magnet_projects')
          .update(projectData)
          .eq('id', savedProjectId);
        
        if (error) throw error;
        return savedProjectId;
      } else {
        // Create new project
        const { data, error } = await supabase
          .from('lead_magnet_projects')
          .insert([projectData])
          .select()
          .single();
        
        if (error) throw error;
        setSavedProjectId(data.id);
        return data.id;
      }
    } catch (error) {
      console.error('Failed to save lead magnet:', error);
      toast.error("Failed to save project");
      return null;
    }
  };

  const handleGenerateLandingPage = async () => {
    if (!structuredContent || !user) {
      toast.error("Please generate content first");
      return;
    }
    
    setIsLoading(true);
    toast.info("Creating your complete funnel...");
    
    try {
      // Step 1: Save lead magnet project
      const leadMagnetId = await saveLeadMagnetProject();
      if (!leadMagnetId) throw new Error('Failed to save lead magnet');
      
      toast.info("Generating landing page copy...");
      
      // Step 2: Generate landing page copy using AI
      const { data: lpCopyData, error: lpError } = await supabase.functions.invoke(
        'generate-landing-page-from-lead-magnet',
        {
          body: {
            leadMagnetContent: structuredContent,
            businessInfo,
            brandingInfo,
            languageCode: businessInfo.targetLanguage
          }
        }
      );
      
      if (lpError) throw lpError;
      
      toast.info("Creating landing page project...");
      
      // Step 3: Create landing page project
      const { data: landingPage, error: lpProjectError } = await supabase
        .from('landing_page_projects')
        .insert({
          user_id: user.id,
          lead_magnet_id: leadMagnetId,
          business_name: brandingInfo.businessName || businessInfo.industry,
          industry: businessInfo.industry,
          landing_page_goal: 'Download Lead Magnet',
          target_audience: businessInfo.idealCustomer,
          main_offer: `Free Download: ${structuredContent.title}`,
          template_id: 'convert',
          generated_copy: lpCopyData.landingPageCopy,
          form_config: {
            fields: ['email', 'first_name'],
            submitText: `Download ${structuredContent.title}`,
            redirectUrl: null
          },
          brand_colors: { primary: '#667eea', secondary: '#764ba2' },
          status: 'draft'
        })
        .select()
        .single();
        
      if (lpProjectError) throw lpProjectError;
      
      // Step 4: Link lead magnet to landing page
      await supabase
        .from('lead_magnet_projects')
        .update({ landing_page_id: landingPage.id })
        .eq('id', leadMagnetId);
      
      setGeneratedLandingPageId(landingPage.id);
      toast.success("Landing page created! Click below to customize and publish.");
      
    } catch (error) {
      console.error('Funnel generation error:', error);
      toast.error('Failed to generate landing page');
    } finally {
      setIsLoading(false);
    }
  };

  const handleExport = async () => {
    if (!structuredContent) {
      toast.error("No content to export");
      return;
    }
    
    // Save project when exporting
    if (user) {
      await saveLeadMagnetProject();
    }

    const langConfig = getLanguageConfig(businessInfo.targetLanguage);
    
    const pdf = new jsPDF({
      orientation: 'p',
      unit: 'mm',
      format: 'a4',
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
      pdf.text(`Page ${pageNumber}`, pageWidth - margin, footerY, { align: "right" });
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
        pdf.addImage(coverImage, 'PNG', 0, 0, pageWidth, 120);
        
        // Add title overlay on cover
        pdf.setTextColor(255, 255, 255);
        pdf.setFontSize(28);
        pdf.setFont("helvetica", "bold");
        const titleLines = pdf.splitTextToSize(structuredContent.title, pageWidth - 60);
        let titleY = 70;
        titleLines.forEach((line: string) => {
          pdf.text(line, pageWidth / 2, titleY, { align: "center" });
          titleY += 12;
        });
        
        if (brandingInfo.businessName) {
          pdf.setFontSize(14);
          pdf.text(brandingInfo.businessName, pageWidth / 2, titleY + 8, { align: "center" });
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

    [structuredContent.introduction.hook, structuredContent.introduction.problem, structuredContent.introduction.solution_preview].forEach(text => {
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
    structuredContent.main_sections.forEach(section => {
      checkNewPage(30);
      
      pdf.setFontSize(16);
      pdf.setFont("helvetica", "bold");
      pdf.setTextColor(30, 58, 138);
      const sectionTitleLines = pdf.splitTextToSize(section.section_title, maxWidth - 5);
      sectionTitleLines.forEach((line: string) => {
        pdf.text(line, margin, yPos);
        yPos += 8;
      });
      yPos += 2;

      section.items.forEach(item => {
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
          const boxHeight = labelHeight + (tipLines.length * lineHeight) + boxPadding;
          
          checkNewPage(boxHeight + 5);
          
          pdf.setFillColor(255, 250, 230);
          pdf.setDrawColor(255, 193, 7);
          pdf.roundedRect(margin + 5, yPos - 3, maxWidth - 10, boxHeight, 2, 2, 'FD');
          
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

      [structuredContent.conclusion.summary, structuredContent.conclusion.next_steps, structuredContent.conclusion.cta].forEach(text => {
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
      ? structuredContent.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + `-${langConfig.code}.pdf`
      : `lead-magnet-${langConfig.code}.pdf`;
    
    pdf.save(fileName);
    toast.success(`PDF downloaded in ${langConfig.name}!`);
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            Lead Magnet Generator
          </h1>
          <p className="text-muted-foreground">
            Create high-converting checklists and cheat sheets for your business
          </p>
        </div>

        {/* Template Details Modal */}
        <TemplateDetailsModal
          template={selectedTemplate}
          open={showTemplateDetailsModal}
          onOpenChange={setShowTemplateDetailsModal}
          onSwitchTemplate={handleSwitchTemplate}
        />

        {/* Step 0: Template Selection */}
        {showTemplateGallery && step === 1 && (
          <Card className="p-6">
            <TemplateGallery
              selectedTemplateId={selectedTemplate?.id || null}
              onSelectTemplate={applyTemplateDefaults}
              onSkip={() => setShowTemplateGallery(false)}
            />
          </Card>
        )}

        {/* Template Badge */}
        {selectedTemplate && !showTemplateGallery && (
          <div className="mb-6">
            <TemplateBadge
              template={selectedTemplate}
              onViewDetails={() => setShowTemplateDetailsModal(true)}
              onRemove={handleRemoveTemplate}
            />
          </div>
        )}

        {!showTemplateGallery && step === 1 && (
          <Card className="p-6 space-y-4">
            <h2 className="text-2xl font-semibold mb-4">Step 1: Tell us about your business</h2>
            
            <div className="space-y-2">
              <Label htmlFor="industry">Industry/Niche *</Label>
              <Input
                id="industry"
                placeholder="e.g., Real estate investor, Roofing company"
                value={businessInfo.industry}
                onChange={(e) => setBusinessInfo({ ...businessInfo, industry: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="idealCustomer">Ideal Customer *</Label>
              <Textarea
                id="idealCustomer"
                placeholder="Demographics, pain points, goals..."
                value={businessInfo.idealCustomer}
                onChange={(e) => setBusinessInfo({ ...businessInfo, idealCustomer: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="mainProblem">Main Problem You Solve *</Label>
              <Textarea
                id="mainProblem"
                placeholder="What's the primary problem you solve?"
                value={businessInfo.mainProblem}
                onChange={(e) => setBusinessInfo({ ...businessInfo, mainProblem: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="customerJourney">Customer Journey</Label>
              <Textarea
                id="customerJourney"
                placeholder="How do they find you and what's next after downloading?"
                value={businessInfo.customerJourney}
                onChange={(e) => setBusinessInfo({ ...businessInfo, customerJourney: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="preferredType">Preferred Type</Label>
              <Input
                id="preferredType"
                placeholder="Checklist, Cheat Sheet, or leave blank for recommendation"
                value={businessInfo.preferredType}
                onChange={(e) => setBusinessInfo({ ...businessInfo, preferredType: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="targetLanguage">Target Language & Market</Label>
              <Select 
                value={businessInfo.targetLanguage} 
                onValueChange={(value) => setBusinessInfo({ ...businessInfo, targetLanguage: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select language..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectLabel>Major Business Languages</SelectLabel>
                    <SelectItem value="en-US">English (United States)</SelectItem>
                    <SelectItem value="en-GB">English (United Kingdom)</SelectItem>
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
                Content will be generated natively in your selected language with culturally-relevant examples
              </p>
            </div>

            <Button onClick={handleGetRecommendations} disabled={isLoading} className="w-full">
              {isLoading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Generating...</> : "Get Recommendations"}
            </Button>
          </Card>
        )}

        {step === 2 && (
          <Card className="p-6 space-y-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-semibold">Step 2: Choose a recommendation</h2>
              <Button 
                onClick={handleGetRecommendations} 
                disabled={isLoading}
                variant="outline"
                size="sm"
              >
                {isLoading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Generating...</> : "Regenerate 3 More"}
              </Button>
            </div>
            
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-4">
                <div className="h-1 w-1 rounded-full bg-primary animate-pulse" />
                <h3 className="text-lg font-semibold text-foreground">AI Recommendations</h3>
              </div>
              {recommendations.length > 0 ? (
                <div className="space-y-6">
                  {introText && (
                    <div className="prose prose-sm max-w-none p-4 rounded-lg bg-muted/30 border border-border/50">
                      <p className="text-foreground/80 leading-relaxed m-0 whitespace-pre-wrap">
                        {introText}
                      </p>
                    </div>
                  )}
                  
                  <div className="grid gap-4">
                    {recommendations.map((idea, idx) => (
                      <Card 
                        key={idx}
                        className="group relative p-6 cursor-pointer transition-all duration-300 hover:scale-[1.01] active:scale-[0.99] border-2 border-primary/20 hover:border-primary/40 bg-gradient-to-br from-card via-card to-primary/5 hover:shadow-2xl hover:shadow-primary/20 overflow-hidden"
                        onClick={() => setSelectedRecommendation(idea)}
                      >
                        <div className="absolute inset-0 bg-gradient-to-br from-primary/0 via-primary/5 to-primary/10 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                        <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full blur-3xl group-hover:bg-primary/10 transition-colors duration-500" />
                        
                        <div className="relative flex items-start gap-4">
                          <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-gradient-to-br from-primary/20 to-primary/10 group-hover:from-primary/30 group-hover:to-primary/20 flex items-center justify-center transition-all duration-300 shadow-lg group-hover:shadow-primary/30">
                            <span className="text-base font-bold text-primary group-hover:scale-110 transition-transform">{idx + 1}</span>
                          </div>
                          <div className="flex-1 space-y-3">
                            {(() => {
                              // Parse the idea text for better formatting
                              const lines = idea.split('\n').filter(line => line.trim());
                              const firstLine = lines[0]?.trim() || '';
                              const restLines = lines.slice(1);
                              
                              // Check if first line is a title (short and likely ends with colon or is under 100 chars)
                              const isTitle = firstLine.length < 100 && (firstLine.endsWith(':') || !firstLine.match(/[.!?]$/));
                              
                              return (
                                <>
                                  {isTitle ? (
                                    <>
                                      <h4 className="text-base font-bold text-foreground group-hover:text-primary transition-colors leading-tight">
                                        {firstLine.replace(/:$/, '')}
                                      </h4>
                                      {restLines.length > 0 && (
                                        <div className="space-y-2">
                                          {restLines.map((line, i) => (
                                            <p key={i} className="text-sm leading-relaxed text-foreground/80 group-hover:text-foreground/90 transition-colors">
                                              {line.trim()}
                                            </p>
                                          ))}
                                        </div>
                                      )}
                                    </>
                                  ) : (
                                    <div className="space-y-2">
                                      {lines.map((line, i) => (
                                        <p key={i} className="text-sm leading-relaxed text-foreground/80 group-hover:text-foreground/90 transition-colors">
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
                <div className="text-center py-8">
                  <p className="text-muted-foreground italic">No recommendations generated yet</p>
                </div>
              )}
            </div>
            
            <div className="space-y-2">
              <Label>Selected concept (click a box above or write your own)</Label>
              <Textarea
                placeholder="Your chosen concept will appear here, or write your own..."
                value={selectedRecommendation}
                onChange={(e) => setSelectedRecommendation(e.target.value)}
                rows={4}
              />
            </div>

            <div className="flex gap-2">
              <Button onClick={() => setStep(1)} variant="outline">Back</Button>
              <Button 
                onClick={handleUseOriginalTitle} 
                disabled={isLoading || !selectedRecommendation} 
                variant="outline"
                className="flex-1"
              >
                {isLoading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Generating...</> : "Use Original Title"}
              </Button>
              <Button 
                onClick={handleGenerateTitles} 
                disabled={isLoading || !selectedRecommendation} 
                className="flex-1"
              >
                {isLoading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Generating...</> : "Generate New Titles"}
              </Button>
            </div>
          </Card>
        )}

        {step === 3 && (
          <Card className="p-6 space-y-4">
            <h2 className="text-2xl font-semibold mb-4">Step 3: Choose a title</h2>
            
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-4">
                <div className="h-1 w-1 rounded-full bg-primary animate-pulse" />
                <h3 className="text-lg font-semibold text-foreground">Title Options</h3>
              </div>
              
              {titleOptions.length > 0 ? (
                <div className="grid gap-3">
                  {titleOptions.map((title, idx) => (
                    <Card 
                      key={idx}
                      className={`group relative p-4 cursor-pointer transition-all duration-300 hover:scale-[1.01] active:scale-[0.99] border-2 ${
                        selectedTitle === title 
                          ? 'border-primary bg-primary/5' 
                          : 'border-border hover:border-primary/40'
                      } bg-gradient-to-br from-card via-card to-primary/5 hover:shadow-lg hover:shadow-primary/10`}
                      onClick={() => setSelectedTitle(title)}
                    >
                      <div className="absolute inset-0 bg-gradient-to-br from-primary/0 via-primary/5 to-primary/10 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                      
                      <div className="relative">
                        <p className="text-sm leading-relaxed text-foreground/90 group-hover:text-foreground transition-colors">
                          {title}
                        </p>
                      </div>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <p className="text-muted-foreground italic">Generating title options...</p>
                </div>
              )}
            </div>
            
            <div className="space-y-2">
              <Label>Selected title (or customize it)</Label>
              <Textarea
                placeholder="Your chosen title will appear here, or customize it..."
                value={selectedTitle}
                onChange={(e) => setSelectedTitle(e.target.value)}
                rows={3}
              />
            </div>

            <div className="flex gap-2">
              <Button onClick={() => setStep(2)} variant="outline">Back</Button>
              <Button onClick={handleGenerateContent} disabled={isLoading} className="flex-1">
                {isLoading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Generating...</> : "Generate Full Content"}
              </Button>
            </div>
          </Card>
        )}

        {step === 4 && (
          <div className="space-y-6">
            {isLoading ? (
              <Card className="p-12 bg-gradient-to-br from-primary/5 to-secondary/5 border-2">
                <div className="flex flex-col items-center justify-center space-y-6">
                  <div className="relative">
                    <Loader2 className="h-16 w-16 animate-spin text-primary" />
                    <div className="absolute inset-0 h-16 w-16 rounded-full bg-primary/10 animate-pulse" />
                  </div>
                  
                  <div className="text-center space-y-3 max-w-md">
                    <h3 className="text-2xl font-bold bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
                      Generating Your Premium Lead Magnet
                    </h3>
                    <p className="text-base text-foreground font-medium animate-pulse">
                      {progressMessage}
                    </p>
                    <p className="text-sm text-muted-foreground flex items-center justify-center gap-2">
                      <span className="inline-block w-2 h-2 bg-primary rounded-full animate-pulse" />
                      This usually takes 2-3 minutes
                    </p>
                  </div>

                  <div className="flex gap-2 mt-4">
                    {PROGRESS_MESSAGES.map((_, index) => (
                      <div 
                        key={index} 
                        className={`h-1.5 w-8 rounded-full transition-all duration-500 ${
                          index === PROGRESS_MESSAGES.indexOf(progressMessage)
                            ? 'bg-primary scale-110'
                            : 'bg-primary/20'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </Card>
            ) : structuredContent ? (
              <>
                <Card className="p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-2xl font-semibold">Step 4: Review & Brand</h2>
                  <div className="flex items-center gap-2 mt-2">
                    <Badge variant="secondary" className="flex items-center gap-2">
                      <Globe className="w-3 h-3" />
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
                    {showPreview ? <><Code className="mr-2 h-4 w-4" /> JSON</> : <><Eye className="mr-2 h-4 w-4" /> Preview</>}
                  </Button>
                </div>
              </div>

              {showPreview ? (
                <LeadMagnetPreview 
                  content={structuredContent}
                  coverImage={coverImage}
                  brandingInfo={brandingInfo}
                  languageCode={businessInfo.targetLanguage}
                />
              ) : (
                <div className="bg-muted p-4 rounded-lg">
                  <pre className="text-xs overflow-auto max-h-96">
                    {JSON.stringify(structuredContent, null, 2)}
                  </pre>
                </div>
              )}
            </Card>

            {/* Branding Section */}
            <Card className="p-6">
              <h3 className="text-xl font-semibold mb-4">Add Branding (Optional)</h3>
              
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="businessName">Business Name</Label>
                  <Input
                    id="businessName"
                    placeholder="Your Business Name"
                    value={brandingInfo.businessName}
                    onChange={(e) => setBrandingInfo({ ...brandingInfo, businessName: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="additionalBranding">Additional Branding Text</Label>
                  <Textarea
                    id="additionalBranding"
                    placeholder="Website, tagline, or other branding..."
                    value={brandingInfo.additionalBranding}
                    onChange={(e) => setBrandingInfo({ ...brandingInfo, additionalBranding: e.target.value })}
                    rows={3}
                  />
                </div>
              </div>

              <div className="flex gap-2 mt-6">
                <Button onClick={() => setStep(3)} variant="outline">Back</Button>
                <Button onClick={handleExport} className="flex-1">
                  <Download className="mr-2 h-4 w-4" /> Download PDF
                </Button>
              </div>
            </Card>

            {/* Complete Funnel Card */}
            <Card className="p-6 bg-gradient-to-br from-primary/5 via-background to-secondary/5 border-2 border-primary/20">
              <h3 className="text-xl font-bold mb-2">🚀 Complete Your Funnel</h3>
              <p className="text-muted-foreground mb-6">
                Generate a matching landing page to capture leads and deliver this lead magnet automatically
              </p>
              
              {/* Funnel Visualization */}
              <div className="space-y-3 mb-6 p-4 bg-background/50 rounded-lg">
                <div className="flex items-center gap-3">
                  <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
                  <div className="flex-1">
                    <p className="font-medium">Lead Magnet Created</p>
                    <p className="text-sm text-muted-foreground">{structuredContent.title}</p>
                  </div>
                </div>
                
                <div className="flex justify-center">
                  <ArrowDown className="w-5 h-5 text-muted-foreground" />
                </div>
                
                <div className="flex items-center gap-3">
                  {generatedLandingPageId ? (
                    <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
                  ) : (
                    <Circle className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                  )}
                  <div className="flex-1">
                    <p className="font-medium">Landing Page</p>
                    <p className="text-sm text-muted-foreground">Captures email addresses with opt-in form</p>
                  </div>
                </div>
                
                <div className="flex justify-center">
                  <ArrowDown className="w-5 h-5 text-muted-foreground" />
                </div>
                
                <div className="flex items-center gap-3">
                  {generatedLandingPageId ? (
                    <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
                  ) : (
                    <Circle className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                  )}
                  <div className="flex-1">
                    <p className="font-medium">Email Delivery</p>
                    <p className="text-sm text-muted-foreground">Automatically sends download link</p>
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
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Creating Landing Page...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 mr-2" />
                      Generate Landing Page & Email Automation
                    </>
                  )}
                </Button>
              ) : (
                <div className="space-y-3">
                  <div className="p-3 bg-green-500/10 border border-green-500/20 rounded-lg">
                    <p className="text-sm text-center font-medium text-green-700 dark:text-green-400">
                      ✓ Your funnel is ready!
                    </p>
                  </div>
                  <Button 
                    variant="default"
                    size="lg"
                    className="w-full"
                    onClick={() => navigate(`/landing-page-studio?project=${generatedLandingPageId}`)}
                  >
                    <ExternalLink className="w-4 h-4 mr-2" />
                    Customize Landing Page
                  </Button>
                </div>
              )}
            </Card>
                </>
              ) : (
                <Card className="p-12">
                  <div className="text-center space-y-4">
                    <div className="mx-auto w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center">
                      <Circle className="h-8 w-8 text-destructive" />
                    </div>
                    <h3 className="text-xl font-semibold">Generation Failed</h3>
                    <p className="text-muted-foreground">
                      There was an error generating your lead magnet content.
                    </p>
                    <Button onClick={() => setStep(3)} variant="outline" className="mt-4">
                      Go Back & Try Again
                    </Button>
                  </div>
                </Card>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }
