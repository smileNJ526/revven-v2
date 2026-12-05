import { useState, useEffect, useMemo } from "react";
import { ProjectModal } from "@/components/content-calendar/ProjectModal";
import { ProjectSelector } from "@/components/content-calendar/ProjectSelector";
import { CalendarDisplay } from "@/components/content-calendar/CalendarDisplay";
import { NewsFetcher, NewsArticle } from "@/components/content-calendar/NewsFetcher";
import { ArticleSelector } from "@/components/content-calendar/ArticleSelector";
import { ConnectedAccountsManager } from "@/components/content-calendar/ConnectedAccountsManager";
import { SchedulingModal } from "@/components/content-calendar/SchedulingModal";
import { ScheduledPostsView } from "@/components/content-calendar/ScheduledPostsView";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Calendar, Plus, Newspaper, Save, History, Send, Loader2, FileText, Sparkles } from "lucide-react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/AuthContext";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ConnectedAccount, getOrCreateProfile } from "@/lib/late-api";
import { getFunctionAuthHeaders } from "@/lib/functionAuth";
import { useV2PortalClass } from "@/hooks/v2-theme";

export interface BusinessProject {
  id: string;
  projectName: string;
  businessName: string;
  industry: string;
  targetAudience: string;
  mainOffering: string;
  uniqueValue: string;
  brandVoice: string;
  primaryGoal: string;
  knowledgeBase?: string;
  platform: string;
  createdAt: string;
  updatedAt: string;
  lateProfileId?: string;
  autoScheduleEnabled?: boolean;
  useQueue?: boolean;
  brandVoiceId?: string;
}

export interface GeneratedCalendar {
  businessName: string;
  weekRange: string;
  days: Array<{
    day: string;
    angle: string;
    visualConcept: string;
    caption: string;
    engagementAngle: string;
    bestPostTime: string;
    imageUrl?: string;
    scheduledPostId?: string;
  }>;
  strategyNotes: {
    contentMix: string;
    keyThemes: string;
    conversionPath: string;
  };
}

const STORAGE_KEY = "revven_content_calendar_projects";
const WEEK_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
const CONTENT_ANGLE_LABELS: Record<(typeof WEEK_DAYS)[number], string> = {
  Monday: "MOTIVATION & INSPIRATION",
  Tuesday: "EDUCATION & VALUE",
  Wednesday: "BEHIND-THE-SCENES & AUTHENTICITY",
  Thursday: "ENGAGEMENT & COMMUNITY",
  Friday: "ENTERTAINMENT & PERSONALITY",
  Saturday: "SOCIAL PROOF & RESULTS",
  Sunday: "PROMOTION & OFFERS",
};

const getCurrentWeekRange = () => {
  const today = new Date();
  const nextWeek = new Date(today);
  nextWeek.setDate(today.getDate() + 6);
  return `${today.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${nextWeek.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
};

const toHashtag = (value: string, fallback: string) => {
  const cleaned = value.replace(/[^a-zA-Z0-9\s]/g, " ").split(/\s+/).filter(Boolean).slice(0, 3).join("");
  return `#${cleaned || fallback}`;
};

const FALLBACK_ANGLE_COPY: Record<(typeof WEEK_DAYS)[number], { hook: (a: string) => string; body: (o: string, g: string) => string; cta: string; visual: (o: string, a: string) => string; engagement: string; time: string }> = {
  Monday: {
    hook: (a) => `New week, new momentum for ${a}.`,
    body: (o, g) => `Pick ONE small action tied to ${o} and do it before noon. Small reps compound — that's how ${g} actually happens.`,
    cta: `What's your one move today?`,
    visual: (o, a) => `A bright Monday-morning flat lay: notebook with one bold action written down, coffee, phone showing ${o}, natural window light — ${a} energy.`,
    engagement: "Ask followers to comment their ONE Monday action.",
    time: "8:00 AM",
  },
  Tuesday: {
    hook: (a) => `Most ${a} overcomplicate this.`,
    body: (o, g) => `Here are 3 simple steps to get more out of ${o}: 1) Name the outcome. 2) Remove one blocker. 3) Take the smallest next step toward ${g}. That's it.`,
    cta: `Which step do you skip most often?`,
    visual: (o, _a) => `A clean educational graphic: three numbered steps on a soft background, minimal icons, product/service reference to ${o}.`,
    engagement: "Invite followers to reply with the step they skip.",
    time: "12:00 PM",
  },
  Wednesday: {
    hook: () => `Behind the scenes of how we actually work.`,
    body: (o, _g) => `Here's the unfiltered process behind ${o} — the parts nobody sees: the tools, the mistakes, the tiny decisions that end up mattering the most.`,
    cta: `What part of the process are you curious about?`,
    visual: (o, _a) => `An authentic behind-the-scenes shot: workspace in real use, hands working, screens/props showing ${o} in progress — not staged.`,
    engagement: "Ask followers what they want to see behind the scenes next.",
    time: "1:00 PM",
  },
  Thursday: {
    hook: (a) => `Real talk for ${a}:`,
    body: (o, _g) => `Unpopular opinion — most people don't need more information about ${o}. They need permission to start. Consider this your permission slip.`,
    cta: `Agree or disagree? Tell me why.`,
    visual: (_o, a) => `A bold-text quote graphic on a high-contrast background, designed to stop the scroll for ${a}.`,
    engagement: "Ask for agree/disagree in the comments to boost engagement.",
    time: "5:00 PM",
  },
  Friday: {
    hook: () => `Friday confession…`,
    body: (o, _g) => `The thing I wish I'd known sooner about ${o}: it's less about hustle and more about the boring reps you do when nobody's watching. Save this for later.`,
    cta: `What's your Friday confession?`,
    visual: (o, _a) => `A relaxed lifestyle shot with warm Friday-afternoon lighting, subtle nod to ${o}, playful and personality-forward.`,
    engagement: "Invite followers to share their own confession.",
    time: "4:00 PM",
  },
  Saturday: {
    hook: (a) => `Here's what happened when ${a} committed to this for 30 days.`,
    body: (o, g) => `Real results, real story: someone leaned into ${o} and got closer to ${g} than a year of "thinking about it" ever produced. Proof beats promises.`,
    cta: `What result are you working toward?`,
    visual: (o, _a) => `A before/after or results-style visual — clean split layout, honest imagery tied to ${o}.`,
    engagement: "Ask followers to share the result they're chasing.",
    time: "10:00 AM",
  },
  Sunday: {
    hook: () => `Sunday planning mode.`,
    body: (o, g) => `If ${g} is on your list this week, ${o} is built for exactly that. This week only, take one step and we'll meet you where you are.`,
    cta: `Ready to start this week? Reply "YES".`,
    visual: (o, _a) => `A calm Sunday-planning scene: planner, coffee, soft light, subtle mention of ${o} as the week's focus.`,
    engagement: "Invite direct replies to move the conversation to DM.",
    time: "6:00 PM",
  },
};

const buildFallbackCalendarDay = (
  project: BusinessProject,
  day: (typeof WEEK_DAYS)[number],
  weeklyFocus: string
): GeneratedCalendar["days"][number] => {
  const audience = project.targetAudience || "your audience";
  const offer = project.mainOffering || project.uniqueValue || project.businessName;
  const goal = project.primaryGoal || "your next milestone";
  const spec = FALLBACK_ANGLE_COPY[day];
  const hashtags = [
    toHashtag(project.industry || project.businessName, "BusinessGrowth"),
    toHashtag(project.mainOffering || project.uniqueValue || "Marketing", "MarketingTips"),
    `#${day}Motivation`,
    "#SmallBusiness",
    "#GrowthMindset",
  ];
  const focusLine = weeklyFocus.trim() ? `\n\nThis week's focus: ${weeklyFocus.trim()}.` : "";

  return {
    day,
    angle: CONTENT_ANGLE_LABELS[day],
    visualConcept: spec.visual(offer, audience),
    caption: `${spec.hook(audience)}\n\n${spec.body(offer, goal)}${focusLine}\n\n${spec.cta} ${hashtags.join(" ")}`,
    engagementAngle: spec.engagement,
    bestPostTime: spec.time,
  };
};

const getScheduledPostsMap = (calendar: GeneratedCalendar | null) => {
  const map = new Map<string, string>();
  calendar?.days?.forEach((day) => {
    if (day.scheduledPostId) map.set(day.day, day.scheduledPostId);
  });
  return map;
};

const getWeekStartFromRange = (weekRange?: string) => {
  const fallback = new Date();
  fallback.setHours(0, 0, 0, 0);
  if (!weekRange) return fallback;

  const match = weekRange.match(/^([A-Za-z]+)\s+(\d{1,2})/);
  if (!match) return fallback;

  const parsed = new Date(`${match[1]} ${match[2]}, ${fallback.getFullYear()}`);
  if (Number.isNaN(parsed.getTime())) return fallback;
  parsed.setHours(0, 0, 0, 0);
  return parsed;
};

const getScheduledDateTime = (weekRange: string, dayName: string, bestPostTime: string) => {
  const weekStart = getWeekStartFromRange(weekRange);
  const dayMap: Record<string, number> = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };
  const targetDay = dayMap[dayName.toLowerCase()] ?? weekStart.getDay();
  const offset = (targetDay - weekStart.getDay() + 7) % 7;
  const date = new Date(weekStart);
  date.setDate(weekStart.getDate() + offset);

  const match = bestPostTime.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?/i);
  if (match) {
    let hours = Number(match[1]);
    const minutes = Number(match[2] || 0);
    const period = match[3]?.toUpperCase();
    if (period === "PM" && hours !== 12) hours += 12;
    if (period === "AM" && hours === 12) hours = 0;
    date.setHours(hours, minutes, 0, 0);
  }

  return date.toISOString();
};

const rowToProject = (row: any): BusinessProject => ({
  id: row.id,
  projectName: row.project_name,
  businessName: row.business_name,
  industry: row.industry || "",
  targetAudience: row.target_audience || "",
  mainOffering: row.main_offering || "",
  uniqueValue: row.unique_value || "",
  brandVoice: row.brand_voice || "",
  primaryGoal: row.primary_goal || "",
  knowledgeBase: row.knowledge_base || undefined,
  platform: row.platform || "",
  lateProfileId: row.late_profile_id || undefined,
  autoScheduleEnabled: row.auto_schedule_enabled ?? false,
  useQueue: row.use_queue ?? false,
  brandVoiceId: row.brand_voice_id || undefined,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const projectToDbPayload = (p: Partial<BusinessProject> & { businessName: string; projectName: string }) => ({
  project_name: p.projectName,
  business_name: p.businessName,
  industry: p.industry || "",
  target_audience: p.targetAudience || "",
  main_offering: p.mainOffering || "",
  unique_value: p.uniqueValue || "",
  brand_voice: p.brandVoice || "",
  primary_goal: p.primaryGoal || "",
  knowledge_base: p.knowledgeBase || null,
  platform: p.platform || "",
  late_profile_id: p.lateProfileId || null,
  auto_schedule_enabled: p.autoScheduleEnabled ?? false,
  use_queue: p.useQueue ?? false,
  brand_voice_id: p.brandVoiceId || null,
});

const ContentCalendar = ({ embedded = false }: { embedded?: boolean }) => {
  const portalClass = useV2PortalClass();
  const [projects, setProjects] = useState<BusinessProject[]>([]);
  const [selectedProject, setSelectedProject] = useState<BusinessProject | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<BusinessProject | null>(null);
  const [generatedCalendar, setGeneratedCalendar] = useState<GeneratedCalendar | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [newsArticles, setNewsArticles] = useState<NewsArticle[]>([]);
  const [selectedArticles, setSelectedArticles] = useState<NewsArticle[]>([]);
  const [savedCalendars, setSavedCalendars] = useState<any[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  
  const [syncStartDate, setSyncStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSavedCalendarId, setLastSavedCalendarId] = useState<string | null>(null);
  
  // Social Media Scheduling Integration
  const [connectedAccounts, setConnectedAccounts] = useState<ConnectedAccount[]>([]);
  const [schedulingDay, setSchedulingDay] = useState<any | null>(null);
  const [schedulingImageUrl, setSchedulingImageUrl] = useState<string | undefined>(undefined);
  const [scheduledPosts, setScheduledPosts] = useState<Map<string, string>>(new Map());
  const [activeTab, setActiveTab] = useState("calendar");
  const [brandVoices, setBrandVoices] = useState<any[]>([]);
  const [generationMode, setGenerationMode] = useState<"week" | "single">("week");
  const [selectedContentAngle, setSelectedContentAngle] = useState<string>("Monday");
  const [weeklyFocus, setWeeklyFocus] = useState("");
  
  const { toast } = useToast();
  const { user, session } = useAuth();

  const scheduledWeekStart = useMemo(
    () => getWeekStartFromRange(generatedCalendar?.weekRange),
    [generatedCalendar?.weekRange]
  );

  const fallbackScheduledPosts = useMemo(() => {
    if (!generatedCalendar) return [];
    return generatedCalendar.days
      .filter((day) => day.scheduledPostId)
      .map((day) => ({
        _id: day.scheduledPostId,
        content: day.caption,
        scheduledFor: getScheduledDateTime(generatedCalendar.weekRange, day.day, day.bestPostTime),
        status: "scheduled",
        platforms: connectedAccounts.map((account) => ({
          platform: account.platform,
          accountId: account.accountId,
        })),
      }));
  }, [generatedCalendar, connectedAccounts]);

  // Load brand voices
  useEffect(() => {
    if (user) {
      loadBrandVoices();
    }
  }, [user]);

  // Load projects from DB (and migrate any legacy localStorage entries)
  useEffect(() => {
    if (user) {
      loadProjects();
    }
  }, [user]);

  const loadProjects = async () => {
    if (!user) return;
    try {
      // Migrate legacy localStorage projects (one-time)
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        try {
          const legacy: BusinessProject[] = JSON.parse(stored);
          if (Array.isArray(legacy) && legacy.length > 0) {
            const rows = legacy.map(p => ({ ...projectToDbPayload(p), user_id: user.id }));
            const { error: insErr } = await supabase
              .from('content_calendar_projects')
              .insert(rows);
            if (!insErr) {
              localStorage.removeItem(STORAGE_KEY);
              toast({ title: "Projects synced to cloud", description: `${legacy.length} project(s) moved to your account.` });
            }
          } else {
            localStorage.removeItem(STORAGE_KEY);
          }
        } catch (e) {
          console.error("Migration parse error", e);
        }
      }

      const { data, error } = await supabase
        .from('content_calendar_projects')
        .select('*')
        .order('updated_at', { ascending: false });
      if (error) throw error;
      const loaded = (data || []).map(rowToProject);
      setProjects(loaded);
      if (!selectedProject && loaded.length > 0) setSelectedProject(loaded[0]);
    } catch (err) {
      console.error("Load projects error:", err);
    }
  };

  const loadBrandVoices = async () => {
    if (!user) return;

    try {
      // Get ALL knowledge bases (both brand voices and document-based)
      const { data: kbs, error } = await supabase
        .from("knowledge_bases")
        .select("id, name, brand_voice_id, created_at")
        .order("created_at", { ascending: false });

      if (error) throw error;

      // Transform KB format to include type information
      const voices = (kbs || []).map(kb => ({
        id: kb.id,
        name: kb.name,
        user_id: user.id,
        created_at: kb.created_at,
        brand_voice_id: kb.brand_voice_id,
        type: kb.brand_voice_id ? 'brand_voice' : 'knowledge_base'
      }));

      setBrandVoices(voices);
    } catch (error) {
      console.error("Error loading knowledge bases:", error);
    }
  };

  const handleSaveProject = async (project: Omit<BusinessProject, "id" | "createdAt" | "updatedAt">) => {
    let projectToSave = project;

    // If scheduling integration enabled and no profile ID exists, create one
    if ((project as any).lateEnabled && !(project as any).lateProfileId) {
      // Check if user is logged in first
      if (!user) {
        toast({
          title: "Login Required",
          description: "You must be logged in to enable social media scheduling. Please sign in and try again.",
          variant: "destructive",
        });
        return;
      }

      try {
        toast({
          title: "Setting up Scheduling",
          description: "Creating your scheduling profile...",
        });
        
        const profileId = await getOrCreateProfile(project.businessName, session?.access_token || '');
        
        projectToSave = {
          ...project,
          lateProfileId: profileId,
        } as any;
        
        toast({
          title: "Scheduling Ready",
          description: "You can now connect social accounts!",
        });
      } catch (error: any) {
        console.error('Failed to create scheduling profile:', error);
        toast({
          title: "Setup Error",
          description: error.message || "Failed to set up scheduling profile. Please try logging out and back in.",
          variant: "destructive",
        });
        return;
      }
    }

    if (!user) {
      toast({ title: "Login Required", description: "Please sign in to save projects.", variant: "destructive" });
      return;
    }

    try {
      if (editingProject) {
        const { data, error } = await supabase
          .from('content_calendar_projects')
          .update(projectToDbPayload(projectToSave as any))
          .eq('id', editingProject.id)
          .select()
          .single();
        if (error) throw error;
        const updatedProj = rowToProject(data);
        setProjects(projects.map(p => p.id === editingProject.id ? updatedProj : p));
        if (selectedProject?.id === editingProject.id) setSelectedProject(updatedProj);
        toast({ title: "Project Updated", description: `${updatedProj.projectName} has been updated successfully.` });
      } else {
        const { data, error } = await supabase
          .from('content_calendar_projects')
          .insert({ ...projectToDbPayload(projectToSave as any), user_id: user.id })
          .select()
          .single();
        if (error) throw error;
        const newProject = rowToProject(data);
        setProjects([newProject, ...projects]);
        setSelectedProject(newProject);
        toast({ title: "Project Created", description: `${newProject.projectName} has been created successfully.` });
      }
    } catch (err: any) {
      console.error("Save project error:", err);
      toast({ title: "Save Failed", description: err.message || "Could not save project.", variant: "destructive" });
      return;
    }

    setIsModalOpen(false);
    setEditingProject(null);
  };

  const handleEditProject = (project: BusinessProject) => {
    setEditingProject(project);
    setIsModalOpen(true);
  };

  const handleDeleteProject = async (projectId: string) => {
    const project = projects.find(p => p.id === projectId);
    if (!project) return;

    if (!window.confirm(`Delete ${project.projectName}? This cannot be undone.`)) return;

    const { error } = await supabase
      .from('content_calendar_projects')
      .delete()
      .eq('id', projectId);

    if (error) {
      toast({ title: "Delete Failed", description: error.message, variant: "destructive" });
      return;
    }

    const updated = projects.filter(p => p.id !== projectId);
    setProjects(updated);
    if (selectedProject?.id === projectId) {
      setSelectedProject(null);
      setGeneratedCalendar(null);
    }

    toast({ title: "Project Deleted", description: `${project.projectName} has been deleted.` });
  };

  const fetchKnowledgeBaseContent = async (kbId: string) => {
    try {
      // Fetch all chunks for this knowledge base
      const { data: chunks, error } = await supabase
        .from("knowledge_base_chunks")
        .select("content, metadata")
        .eq("kb_id", kbId)
        .limit(50); // Reasonable limit to avoid token overflow

      if (error) throw error;

      // Combine all chunk content
      return chunks?.map(c => c.content).join('\n\n') || '';
    } catch (error) {
      console.error("Error fetching knowledge base content:", error);
      return '';
    }
  };

  const handleGenerateCalendar = async () => {
    if (!selectedProject) {
      console.log("No project selected");
      return;
    }

    console.log("Starting calendar generation for project:", selectedProject.projectName);
    setIsGenerating(true);
    setGeneratedCalendar(null);

    try {
      // Fetch brand voice data if it's a brand voice KB
      let brandVoiceData = null;
      let knowledgeBaseContent = '';

      if (selectedProject.brandVoiceId) {
        // Find the selected KB to determine its type
        const selectedKB = brandVoices.find(v => v.id === selectedProject.brandVoiceId);
        
        if (selectedKB?.brand_voice_id) {
          // This is a brand voice KB - fetch structured brand voice data
          console.log("Fetching brand voice data...");
          const { data: responses, error: voiceError } = await supabase
            .from("brand_voice_responses")
            .select("*")
            .eq("brand_voice_id", selectedKB.brand_voice_id);

          if (voiceError) {
            console.error("Error loading brand voice:", voiceError);
          } else if (responses && responses.length > 0) {
            // Import BRAND_VOICE_QUESTIONS to access question metadata
            const { BRAND_VOICE_QUESTIONS } = await import("@/data/brand-voice-questions");
            
            // Organize responses by module
            const moduleResponses: { [key: string]: Array<{ question: string; answer: string }> } = {};
            
            responses.forEach((response: any) => {
              const question = BRAND_VOICE_QUESTIONS.find(q => q.id === response.question_id);
              if (question && response.response_text) {
                const module = question.module;
                if (!moduleResponses[module]) {
                  moduleResponses[module] = [];
                }
                moduleResponses[module].push({
                  question: question.question,
                  answer: response.response_text
                });
              }
            });

            // Create formatted strings for each module
            brandVoiceData = {
              productDetails: moduleResponses["Product/Offer Details"]
                ?.map(r => `Q: ${r.question}\nA: ${r.answer}`).join('\n\n') || "",
              audienceInsights: moduleResponses["Audience Intelligence"]
                ?.map(r => `Q: ${r.question}\nA: ${r.answer}`).join('\n\n') || "",
              storyCredibility: moduleResponses["Your Story & Credibility"]
                ?.map(r => `Q: ${r.question}\nA: ${r.answer}`).join('\n\n') || "",
              proofResults: moduleResponses["Proof & Results"]
                ?.map(r => `Q: ${r.question}\nA: ${r.answer}`).join('\n\n') || "",
              stylePreferences: moduleResponses["Copywriting Style Selection"]
                ?.map(r => `Q: ${r.question}\nA: ${r.answer}`).join('\n\n') || "",
              positioning: moduleResponses["Competitive Positioning"]
                ?.map(r => `Q: ${r.question}\nA: ${r.answer}`).join('\n\n') || "",
            };
            console.log("Brand voice data loaded and organized by module");
          }
        } else {
          // This is a regular KB - fetch document content
          console.log("Fetching knowledge base content...");
          knowledgeBaseContent = await fetchKnowledgeBaseContent(selectedProject.brandVoiceId);
          console.log("Knowledge base content loaded:", knowledgeBaseContent.length, "characters");
        }
      }

      // Fetch previous week's calendar to avoid duplicate content
      let previousCalendarSummary = '';
      if (user && selectedProject && generationMode !== "single") {
        try {
          const { data: prevCalendars } = await supabase
            .from('content_calendars')
            .select('calendar_data, week_range')
            .eq('user_id', user.id)
            .eq('project_id', selectedProject.id)
            .order('created_at', { ascending: false })
            .limit(5);
          
          if (prevCalendars && prevCalendars.length > 0) {
            previousCalendarSummary = prevCalendars.map((cal: any) => {
              const calData = cal.calendar_data as any;
              const daySummaries = calData?.days?.map((d: any) => 
                `${d.day}: ${d.angle} - "${(d.caption || '').substring(0, 150)}..."`
              ).join('\n') || '';
              return `Week: ${cal.week_range}\n${daySummaries}`;
            }).join('\n\n');
            console.log("Previous calendar data loaded for deduplication");
          }
        } catch (err) {
          console.error("Error fetching previous calendars:", err);
        }
      }

      const authHeaders = await getFunctionAuthHeaders();
      const invokeCalendarGeneration = async (body: Record<string, unknown>) => {
        const invokeStart = Date.now();
        console.log("[CCAL-client] invoking generate-content-calendar", {
          userId: user?.id,
          userEmail: user?.email,
          projectId: selectedProject.id,
          projectName: selectedProject.projectName,
          platform: selectedProject.platform,
          generationMode: body.generationMode,
          articleCount: selectedArticles.length,
          hasBrandVoice: !!brandVoiceData,
          hasKB: !!knowledgeBaseContent,
          kbLen: knowledgeBaseContent?.length ?? 0,
          contentAngle: body.contentAngle,
          hasPrevSummary: !!previousCalendarSummary,
          hasCustomInstructions: !!weeklyFocus.trim(),
        });

        const { data, error } = await supabase.functions.invoke('generate-content-calendar', {
          headers: authHeaders,
          body,
        });
        const invokeMs = Date.now() - invokeStart;

        let errorStatus = (error as any)?.context?.status ?? (error as any)?.status;
        let errorBody: any = (error as any)?.context?.body;
        if (error?.context instanceof Response) {
          errorStatus = error.context.status;
          try {
            errorBody = await error.context.clone().json();
          } catch {
            errorBody = await error.context.clone().text().catch(() => undefined);
          }
        }

        console.log("[CCAL-client] response", {
          ms: invokeMs,
          reqId: (data as any)?.reqId ?? (errorBody as any)?.reqId,
          hasCalendar: !!(data as any)?.calendar,
          days: (data as any)?.calendar?.days?.length,
          errorMessage: error?.message,
          errorName: (error as any)?.name,
          errorStatus,
          errorBody,
          dataError: (data as any)?.error,
        });

        if (error) {
          console.error("[CCAL-client] invoke error", {
            userId: user?.id,
            userEmail: user?.email,
            error,
            context: (error as any)?.context,
            errorStatus,
            errorBody,
          });
          const realMessage = typeof errorBody === "string"
            ? errorBody
            : errorBody?.error || error.message;
          const reqId = (errorBody as any)?.reqId ?? (data as any)?.reqId;
          const wrapped = new Error(realMessage || "Unable to generate calendar. Please try again.");
          (wrapped as any).reqId = reqId;
          (wrapped as any).status = errorStatus;
          throw wrapped;
        }

        return data as { calendar?: GeneratedCalendar; reqId?: string };
      };

      const baseGenerationBody = {
        project: selectedProject,
        newsArticles: selectedArticles.length > 0 ? selectedArticles : undefined,
        brandVoice: brandVoiceData,
        knowledgeBaseContent: knowledgeBaseContent ? knowledgeBaseContent.slice(0, 12000) : "",
        previousCalendarSummary: previousCalendarSummary || undefined,
        customInstructions: weeklyFocus.trim() || undefined,
      };

      let data: { calendar?: GeneratedCalendar; reqId?: string } | null = null;
      if (generationMode === "single") {
        data = await invokeCalendarGeneration({
          ...baseGenerationBody,
          generationMode: "single",
          contentAngle: selectedContentAngle,
        });
      } else {
        // Single week call: the edge function generates all 7 unique days at once.
        // Previously we fanned out into 7 parallel single-post calls which, on any
        // Anthropic error, silently fell back to an identical deterministic template
        // for every day — producing 7 duplicate posts.
        data = await invokeCalendarGeneration({
          ...baseGenerationBody,
          generationMode: "week",
        });

        // Defensive: if the AI returned fewer than 7 days, fill remaining with
        // angle-specific fallbacks so days aren't duplicated.
        if (data?.calendar?.days) {
          const returnedByDay = new Map(data.calendar.days.map((d: any) => [d.day, d]));
          const filledDays = WEEK_DAYS.map((day) =>
            returnedByDay.get(day) || buildFallbackCalendarDay(selectedProject, day, weeklyFocus)
          );
          data.calendar.days = filledDays;
        }
      }


      if (data?.calendar) {
        console.log("Calendar generated successfully:", data.calendar);
        const nextCalendar = data.calendar as GeneratedCalendar;
        setGeneratedCalendar(nextCalendar);
        setScheduledPosts(getScheduledPostsMap(nextCalendar));
        
        // Auto-save to database
        if (user && selectedProject) {
          try {
            const { data: savedData, error: saveError } = await supabase.from('content_calendars').insert({
              user_id: user.id,
              project_id: selectedProject.id,
              project_name: selectedProject.projectName,
              business_name: selectedProject.businessName,
              week_range: data.calendar.weekRange,
              calendar_data: data.calendar as any
            }).select().single();

            if (saveError) {
              console.error("Auto-save error:", saveError);
              toast({
                title: "Warning: Calendar Not Saved",
                description: "Calendar was generated but failed to save. Use the Save button to try again.",
                variant: "destructive",
              });
            } else if (savedData) {
              setLastSavedCalendarId(savedData.id);
              console.log("Calendar auto-saved with ID:", savedData.id);
              loadSavedCalendars();
            }
          } catch (autoSaveError) {
            console.error("Auto-save failed:", autoSaveError);
            toast({
              title: "Warning: Calendar Not Saved",
              description: "Calendar was generated but failed to save. Use the Save button to try again.",
              variant: "destructive",
            });
          }
        }
        
        toast({
          title: generationMode === "single" ? "Post Generated & Saved!" : "Calendar Generated & Saved!",
          description: generationMode === "single" 
            ? "Your content post is ready and saved."
            : selectedArticles.length > 0 
              ? `Your 7-day calendar is ready, inspired by ${selectedArticles.length} trending articles.`
              : "Your 7-day content calendar is ready and saved.",
        });
      } else {
        console.error("No calendar data in response:", data);
        throw new Error("No calendar data received");
      }
    } catch (error: any) {
      const reqId = error?.reqId;
      console.error("[CCAL-client] Generation error", {
        userId: user?.id,
        userEmail: user?.email,
        reqId,
        message: error?.message,
        error,
      });
      toast({
        title: "Generation Failed",
        description: `${error.message || "Unable to generate calendar. Please try again."}${reqId ? ` (ref: ${reqId})` : ""}`,
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveCalendar = async () => {
    if (!generatedCalendar) {
      toast({
        title: "No Calendar to Save",
        description: "Please generate a calendar first before saving.",
        variant: "destructive",
      });
      return;
    }
    if (!selectedProject || !user) {
      toast({
        title: "No Project Selected",
        description: "Please select a project first.",
        variant: "destructive",
      });
      return;
    }

    setIsSaving(true);
    try {
      const { data, error } = await supabase.from('content_calendars').insert({
        user_id: user.id,
        project_id: selectedProject.id,
        project_name: selectedProject.projectName,
        business_name: selectedProject.businessName,
        week_range: generatedCalendar.weekRange,
        calendar_data: generatedCalendar as any
      }).select().single();

      if (error) throw error;

      if (data) {
        setLastSavedCalendarId(data.id);
      }

      toast({
        title: "Calendar Saved!",
        description: "Your content calendar has been saved successfully.",
      });
      
      loadSavedCalendars();
    } catch (error: any) {
      console.error("Save error:", error);
      toast({
        title: "Save Failed",
        description: error.message || "Unable to save calendar. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Persist updated calendar_data to the most recent saved calendar
  const persistCalendarData = async (updatedCalendar: GeneratedCalendar) => {
    if (!user || !lastSavedCalendarId) return;
    try {
      await supabase
        .from('content_calendars')
        .update({ calendar_data: updatedCalendar as any, updated_at: new Date().toISOString() })
        .eq('id', lastSavedCalendarId);
    } catch (err) {
      console.error("Failed to persist calendar update:", err);
    }
  };

  const loadSavedCalendars = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from('content_calendars')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error("Load calendars error:", error);
      return;
    }

    setSavedCalendars(data || []);
  };

  const handleLoadCalendar = (calendar: any) => {
    const loadedCalendar = calendar.calendar_data as GeneratedCalendar;
    setGeneratedCalendar(loadedCalendar);
    setScheduledPosts(getScheduledPostsMap(loadedCalendar));
    setLastSavedCalendarId(calendar.id);
    toast({
      title: "Calendar Loaded",
      description: `Loaded ${calendar.project_name} calendar from ${new Date(calendar.created_at).toLocaleDateString()}`,
    });
  };

  const [deletingCalendarId, setDeletingCalendarId] = useState<string | null>(null);

  const handleDeleteSavedCalendar = async (id: string) => {
    setDeletingCalendarId(id);
  };

  const confirmDeleteCalendar = async (id: string) => {
    setDeletingCalendarId(null);
    const { error } = await supabase.from('content_calendars').delete().eq('id', id);

    if (error) {
      toast({
        title: "Delete Failed",
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    // Clear the displayed calendar immediately
    setGeneratedCalendar(null);
    setScheduledPosts(new Map());
    
    // Update the saved calendars list
    setSavedCalendars(prev => prev.filter(cal => cal.id !== id));

    toast({
      title: "Calendar Deleted",
      description: "Saved calendar has been removed.",
    });
  };

  useEffect(() => {
    console.log("User auth state:", user ? "logged in" : "not logged in");
    if (user) {
      console.log("Loading saved calendars for user:", user.id);
      loadSavedCalendarsAndRestoreLast();
    }
  }, [user]);

  // Load saved calendars and auto-restore the most recent one
  const loadSavedCalendarsAndRestoreLast = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from('content_calendars')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error("Load calendars error:", error);
      return;
    }

    setSavedCalendars(data || []);
    
    // Auto-restore the most recent calendar if none is currently displayed
    if (data && data.length > 0 && !generatedCalendar) {
      const mostRecent = data[0];
      console.log("Auto-restoring most recent calendar:", mostRecent.project_name);
      const restoredCalendar = mostRecent.calendar_data as unknown as GeneratedCalendar;
      setGeneratedCalendar(restoredCalendar);
      setScheduledPosts(getScheduledPostsMap(restoredCalendar));
      setLastSavedCalendarId(mostRecent.id);
      
      // Also select the matching project if available
      const matchingProject = projects.find(p => p.id === mostRecent.project_id);
      if (matchingProject && !selectedProject) {
        setSelectedProject(matchingProject);
      }
    }
  };

  useEffect(() => {
    console.log("Generated calendar state changed:", generatedCalendar ? "has calendar" : "no calendar");
  }, [generatedCalendar]);

  useEffect(() => {
    console.log("Selected project changed:", {
      hasProject: !!selectedProject,
      projectName: selectedProject?.projectName,
      hasLateProfileId: !!selectedProject?.lateProfileId,
      lateProfileId: selectedProject?.lateProfileId
    });
  }, [selectedProject]);

  return (
    <div className={embedded ? undefined : "min-h-screen rounded-2xl bg-background"}>
      <div className={embedded ? "mx-auto max-w-6xl" : "container mx-auto px-4 py-8 max-w-6xl"}>
        {/* Header */}
        <div className="mb-8">
          {!embedded && (
            <>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                7-Day Content Calendar Generator
              </h1>
              <p className="text-muted-foreground">
                Create AI-powered social media content calendars for your business profiles
              </p>
            </>
          )}
          
          {/* Scheduling Integration Banner */}
          {selectedProject && !selectedProject.lateProfileId ? (
            <div className="mt-4 p-4 rounded-sm bg-gradient-to-r from-primary/10 to-secondary/10 border border-primary/30 flex items-center justify-between flex-wrap gap-3">
              <div>
                <p className="text-sm font-medium flex items-center gap-2">
                  <Sparkles className="h-4 w-4 shrink-0 text-primary" /><span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">NEW:</span> Schedule posts directly to Instagram, LinkedIn, Reddit & more!
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Edit your project and enable "Automated Scheduling" to connect social accounts
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleEditProject(selectedProject)}
              >
                Enable Scheduling
              </Button>
            </div>
          ) : !selectedProject ? (
            <div className="mt-4 p-4 rounded-sm bg-gradient-to-r from-primary/10 to-secondary/10 border border-primary/30">
              <p className="text-sm font-medium flex items-center gap-2">
                <Sparkles className="h-4 w-4 shrink-0 text-primary" /><span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">NEW:</span> Schedule posts directly to Instagram, LinkedIn, Reddit & more!
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Select or create a project, then enable scheduling to connect social accounts
              </p>
            </div>
          ) : null}
        </div>

        {/* Project Management Section */}
        <Card className="glass-card mb-8">
          <CardContent className="p-6">
            {projects.length === 0 ? (
              embedded ? (
                <div className="text-center py-12">
                  <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <Calendar className="h-8 w-8" />
                  </div>
                  <h3 className="text-xl font-semibold mb-2">Create your first content calendar</h3>
                  <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                    Set up a business profile once, then generate a full week of on-brand social posts — captions, hashtags, and visuals included — in seconds.
                  </p>
                  <div className="mx-auto mb-8 grid max-w-xl gap-3 sm:grid-cols-3 text-left">
                    <div className="rounded-xl border border-border bg-muted/40 p-3">
                      <p className="mb-0.5 text-xs font-semibold text-primary">1. Add your profile</p>
                      <p className="text-xs text-muted-foreground">Tell us about your business and brand voice.</p>
                    </div>
                    <div className="rounded-xl border border-border bg-muted/40 p-3">
                      <p className="mb-0.5 text-xs font-semibold text-primary">2. Generate</p>
                      <p className="text-xs text-muted-foreground">Get a week of posts tailored to your goals.</p>
                    </div>
                    <div className="rounded-xl border border-border bg-muted/40 p-3">
                      <p className="mb-0.5 text-xs font-semibold text-primary">3. Edit & schedule</p>
                      <p className="text-xs text-muted-foreground">Fine-tune, create visuals, then schedule.</p>
                    </div>
                  </div>
                  <Button
                    onClick={() => setIsModalOpen(true)}
                    size="lg"
                    className="btn-glow"
                  >
                    <Plus className="h-5 w-5 mr-2" />
                    Create Your First Project
                  </Button>
                </div>
              ) : (
                <div className="text-center py-12">
                  <Calendar className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
                  <h3 className="text-xl font-semibold mb-2">No saved projects yet</h3>
                  <p className="text-muted-foreground mb-6">
                    Create your first business profile to get started
                  </p>
                  <Button
                    onClick={() => setIsModalOpen(true)}
                    size="lg"
                    className="btn-glow"
                  >
                    <Plus className="h-5 w-5 mr-2" />
                    Create Your First Project
                  </Button>
                </div>
              )
            ) : (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold">Select a Project</h3>
                  <Button
                    onClick={() => {
                      setEditingProject(null);
                      setIsModalOpen(true);
                    }}
                    variant="outline"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    New Project
                  </Button>
                </div>

                <ProjectSelector
                  projects={projects}
                  selectedProject={selectedProject}
                  onSelectProject={setSelectedProject}
                  onEditProject={handleEditProject}
                  onDeleteProject={handleDeleteProject}
                />

                {selectedProject && (
                  <div className="pt-4 border-t border-border space-y-6">
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <p className="text-sm text-muted-foreground">Business Name</p>
                        <p className="font-medium">{selectedProject.businessName}</p>
                      </div>
                      <div className="space-y-2">
                        <p className="text-sm text-muted-foreground">Platform</p>
                        <p className="font-medium">{selectedProject.platform}</p>
                      </div>
                      <div className="space-y-2">
                        <p className="text-sm text-muted-foreground">Brand Voice</p>
                        <p className="font-medium">{selectedProject.brandVoice}</p>
                      </div>
                      <div className="space-y-2">
                        <p className="text-sm text-muted-foreground">Primary Goal</p>
                        <p className="font-medium">{selectedProject.primaryGoal}</p>
                      </div>
                    </div>

                    <NewsFetcher 
                      project={selectedProject} 
                      onArticlesFetched={setNewsArticles}
                      onClearArticles={() => {
                        setNewsArticles([]);
                        setSelectedArticles([]);
                      }}
                    />

                    {newsArticles.length > 0 && (
                      <ArticleSelector 
                        articles={newsArticles}
                        onSelectionChange={setSelectedArticles}
                      />
                    )}

                    {/* Generation Mode Toggle */}
                    <div className={embedded ? "space-y-4 pt-4 border-t border-border" : "space-y-4"}>
                      {embedded && <h4 className="text-sm font-semibold">Create your calendar</h4>}
                      <div className="space-y-3">
                        <Label className="text-sm font-medium">Generation Mode</Label>
                        <RadioGroup
                          value={generationMode}
                          onValueChange={(value: "week" | "single") => setGenerationMode(value)}
                          className={embedded ? "flex flex-wrap gap-4" : "flex gap-4"}
                        >
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="week" id="week" />
                            <Label htmlFor="week" className="flex items-center gap-2 cursor-pointer">
                              <Calendar className="h-4 w-4" />
                              Full Week (7 days)
                            </Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="single" id="single" />
                            <Label htmlFor="single" className="flex items-center gap-2 cursor-pointer">
                              <FileText className="h-4 w-4" />
                              Single Post
                            </Label>
                          </div>
                        </RadioGroup>
                      </div>

                      {/* Content Angle Selector - Only show for single post mode */}
                      {generationMode === "single" && (
                        <div className="space-y-2">
                          <Label className="text-sm font-medium">Content Angle</Label>
                          <Select value={selectedContentAngle} onValueChange={setSelectedContentAngle}>
                            <SelectTrigger>
                              <SelectValue placeholder="Select content angle" />
                            </SelectTrigger>
                            <SelectContent className={portalClass}>
                              <SelectItem value="Monday">Monday - Motivation & Inspiration</SelectItem>
                              <SelectItem value="Tuesday">Tuesday - Education & Value</SelectItem>
                              <SelectItem value="Wednesday">Wednesday - Behind-the-Scenes</SelectItem>
                              <SelectItem value="Thursday">Thursday - Engagement & Community</SelectItem>
                              <SelectItem value="Friday">Friday - Entertainment & Personality</SelectItem>
                              <SelectItem value="Saturday">Saturday - Social Proof & Results</SelectItem>
                              <SelectItem value="Sunday">Sunday - Promotion & Offers</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                    </div>

                    {/* Weekly Focus / Custom Instructions */}
                    <div className="space-y-2">
                      <Label className="text-sm font-medium">Weekly Focus / Custom Instructions (optional)</Label>
                      <Textarea
                        value={weeklyFocus}
                        onChange={(e) => setWeeklyFocus(e.target.value.slice(0, 500))}
                        placeholder={generationMode === "single" 
                          ? "e.g. 'Focus on our new product launch' or 'Tie into summer sale this weekend'"
                          : "e.g. 'Focus on summer promotions this week' or 'Highlight our new service launch and customer testimonials'"
                        }
                        className="min-h-[80px] resize-none"
                      />
                      <p className="text-xs text-muted-foreground">{weeklyFocus.length}/500 — Tell the AI what to focus on this week</p>
                    </div>

                    <div className="space-y-3">
                      <Button
                        onClick={handleGenerateCalendar}
                        disabled={isGenerating}
                        size="lg"
                        className="w-full btn-glow"
                      >
                        {isGenerating ? (
                          <>
                            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2" />
                            {generationMode === "single" ? "Generating your post..." : "Generating your 7-day calendar..."}
                          </>
                        ) : (
                          <>
                            {generationMode === "single" ? <FileText className="h-5 w-5 mr-2" /> : <Calendar className="h-5 w-5 mr-2" />}
                            {generationMode === "single" 
                              ? `Generate Post ${selectedArticles.length > 0 ? `(with ${selectedArticles.length} articles)` : ""}`
                              : `Generate Calendar ${selectedArticles.length > 0 ? `(with ${selectedArticles.length} articles)` : ""}`
                            }
                          </>
                        )}
                      </Button>

                      {savedCalendars.length > 0 && (
                        <div className="pt-4 border-t border-border">
                          <div className="flex items-center justify-between mb-3">
                            <h4 className="text-sm font-semibold flex items-center gap-2">
                              <History className="h-4 w-4" />
                              Saved Calendars
                            </h4>
                          </div>
                          <div className="space-y-2 max-h-40 overflow-y-auto">
                            {savedCalendars.map((cal) => (
                              <div key={cal.id} className="flex items-center justify-between p-2 rounded-sm bg-muted/50 hover:bg-muted">
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium truncate">{cal.project_name}</p>
                                  <p className="text-xs text-muted-foreground">{new Date(cal.created_at).toLocaleDateString()}</p>
                                </div>
                                <div className="flex gap-2">
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleLoadCalendar(cal)}
                                  >
                                    Load
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleDeleteSavedCalendar(cal.id)}
                                  >
                                    Delete
                                  </Button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Connected Accounts Section - Show when project has scheduling enabled */}
        {selectedProject?.lateProfileId && (
          <ConnectedAccountsManager
            profileId={selectedProject.lateProfileId}
            onAccountsUpdated={setConnectedAccounts}
          />
        )}

        {/* Generated Calendar Display */}
        {generatedCalendar && (
          <div className="space-y-4">
            <div className="flex justify-end gap-2">
              <Button
                onClick={handleSaveCalendar}
                disabled={isSaving}
                variant="outline"
                size="sm"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 mr-2" />
                    Save Calendar
                  </>
                )}
              </Button>
            </div>
            

            {/* Tabs for Calendar and Scheduled Posts */}
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="calendar">Generated Calendar</TabsTrigger>
                <TabsTrigger value="scheduled">Scheduled Posts</TabsTrigger>
              </TabsList>
              
              <TabsContent value="calendar" className="mt-6">
                <CalendarDisplay 
                  calendar={generatedCalendar}
                  connectedAccounts={connectedAccounts}
                  onScheduleDay={(day, imageUrl) => {
                    setSchedulingDay(day);
                    setSchedulingImageUrl(imageUrl);
                  }}
                  scheduledPosts={scheduledPosts}
                  onUpdateDayCaption={(dayName, newCaption) => {
                    const updated = {
                      ...generatedCalendar,
                      days: generatedCalendar.days.map(d => 
                        d.day === dayName ? { ...d, caption: newCaption } : d
                      )
                    };
                    setGeneratedCalendar(updated);
                    persistCalendarData(updated);
                  }}
                  onImageGenerated={(dayName, imageUrl) => {
                    const updated = {
                      ...generatedCalendar,
                      days: generatedCalendar.days.map(d =>
                        d.day === dayName ? { ...d, imageUrl } : d
                      )
                    };
                    setGeneratedCalendar(updated);
                    persistCalendarData(updated);
                  }}
                  onUpdateVisualConcept={(dayName, newConcept) => {
                    const updated = {
                      ...generatedCalendar,
                      days: generatedCalendar.days.map(d =>
                        d.day === dayName ? { ...d, visualConcept: newConcept } : d
                      )
                    };
                    setGeneratedCalendar(updated);
                    persistCalendarData(updated);
                  }}
                />
              </TabsContent>
              
              <TabsContent value="scheduled" className="mt-6">
                {selectedProject?.lateProfileId ? (
                  <ScheduledPostsView
                    weekStart={scheduledWeekStart}
                    connectedAccounts={connectedAccounts}
                    profileId={selectedProject.lateProfileId}
                    fallbackPosts={fallbackScheduledPosts}
                  />
                ) : (
                  <Card className="glass-card">
                    <CardContent className="text-center py-12">
                      <p className="text-muted-foreground">
                        Enable Late scheduling in project settings to view scheduled posts
                      </p>
                    </CardContent>
                  </Card>
                )}
              </TabsContent>
            </Tabs>
          </div>
        )}

      </div>

      {/* Project Modal */}
        <ProjectModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setEditingProject(null);
          }}
          onSave={handleSaveProject}
          editingProject={editingProject}
          brandVoices={brandVoices}
        />

      {/* Scheduling Modal */}
      {schedulingDay && selectedProject?.lateProfileId && (
        <SchedulingModal
          isOpen={!!schedulingDay}
          onClose={() => {
            setSchedulingDay(null);
            setSchedulingImageUrl(undefined);
          }}
          onScheduled={(postId) => {
            const updatedCalendar = generatedCalendar ? {
              ...generatedCalendar,
              days: generatedCalendar.days.map((day) =>
                day.day === schedulingDay.day ? { ...day, scheduledPostId: postId } : day
              ),
            } : generatedCalendar;

            if (updatedCalendar) {
              setGeneratedCalendar(updatedCalendar);
              persistCalendarData(updatedCalendar);
            }

            setScheduledPosts(new Map(scheduledPosts).set(schedulingDay.day, postId));
            setSchedulingDay(null);
            setSchedulingImageUrl(undefined);
          }}
          dayData={schedulingDay}
          connectedAccounts={connectedAccounts}
          profileId={selectedProject.lateProfileId}
          useQueue={selectedProject.useQueue || false}
          imageUrl={schedulingImageUrl}
        />
      )}

      {/* Delete confirmation dialog */}
      <Dialog open={!!deletingCalendarId} onOpenChange={(open) => { if (!open) setDeletingCalendarId(null); }}>
        <DialogContent className={portalClass}>
          <DialogHeader>
            <DialogTitle>Delete Saved Calendar</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this saved calendar? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingCalendarId(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => deletingCalendarId && confirmDeleteCalendar(deletingCalendarId)}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ContentCalendar;