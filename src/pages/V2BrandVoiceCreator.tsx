import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router";
import {
  ChevronLeft,
  ChevronRight,
  Save,
  RotateCcw,
  Check,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import {
  BRAND_VOICE_QUESTIONS,
  BRAND_VOICE_LITE_QUESTIONS,
  getTotalQuestions,
  getTotalLiteQuestions,
} from "@/data/brand-voice-questions";
import V2Layout, { useV2Shell } from "@/components/v2/V2Layout";
import V2PageHeader from "@/components/v2/V2PageHeader";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2VoiceRecorder } from "@/components/v2/brandvoice/V2VoiceRecorder";

/**
 * v2 port of src/pages/BrandVoiceCreator.tsx
 * (Brand Voice Selection > "Create New Voice"; v1 routes
 * "/brand-voice-creator", "/brand-voice-creator/:id", "/:id/:version").
 *
 * Strict behavior parity (backend OUT OF SCOPE — tables/edge fns/payloads
 * reused verbatim):
 *  - Question content: BRAND_VOICE_QUESTIONS / BRAND_VOICE_LITE_QUESTIONS
 *    unchanged (`version === 'lite'` selects the lite set), same totals.
 *  - Progress math: responses.size / totalQuestions * 100.
 *  - Autosave: 2s debounce (autoSaveTimeoutRef) after typing on text answers
 *    when brandVoiceId exists; upsert-by-lookup into brand_voice_responses
 *    (select id -> update|insert), then brand_voices.completion_percentage
 *    update; opens completion dialog when all answered. Flushed timeout is
 *    cleared on unmount.
 *  - saveResponse (Next/Finish/Save&Exit): lazily creates brand_voices row on
 *    first save (name `Brand Voice {Lite|Full} - {date}`, version lite|full),
 *    replaces URL with /v2/brand-voice-creator/:id/:version, upserts response,
 *    updates completion; opens completion dialog on last question.
 *  - Resume: loadBrandVoice hydrates responses, jumps to first unanswered
 *    (or last question if complete), same >10 answered gap toast.
 *  - Versioning: switching between incomplete voices via handleSwitchBrandVoice
 *    navigates to /v2/brand-voice-creator/:id/:version (same semantics as v1).
 *  - Reset (destructive AlertDialog, same as v1): deletes responses + resets
 *    completion to 0.
 *  - Save to KB completion: identical KB insert/upload/document insert +
 *    process-kb-document invoke + mark brand voice 100%. Redirects mapped from
 *    v1 "/knowledge-bases?tab=brand-voices" -> "/v2/knowledge-bases?tab=brand-voices"
 *    and "/knowledge-bases" -> "/v2/knowledge-bases". (NOTE: v2 KB page does not
 *    yet implement the brand-voices tab — separate ticket.)
 * Restyle only: Navigation -> V2Layout; sonner -> v2Toast (per-callsite);
 * native <select> in the Save-to-KB dialog kept for parity but tokenized via
 * bg-background/border-input/text-foreground (no raw colors); portals
 * re-themed via useV2Shell. v1 files left untouched.
 */

export default function V2BrandVoiceCreator() {
  return (
    <V2Layout>
      <V2BrandVoiceCreatorContent />
    </V2Layout>
  );
}

function V2BrandVoiceCreatorContent() {
  const { id, version } = useParams();
  const navigate = useNavigate();
  const { isDark, scale } = useV2Shell();
  const [brandVoiceId, setBrandVoiceId] = useState<string | null>(
    id && id !== "new" ? id : null,
  );
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [responses, setResponses] = useState<Map<number, string>>(new Map());
  const [currentResponse, setCurrentResponse] = useState("");
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [showCompletionDialog, setShowCompletionDialog] = useState(false);
  const [showSaveToKBDialog, setShowSaveToKBDialog] = useState(false);
  const [loading, setLoading] = useState(false);
  const [brandVoiceName, setBrandVoiceName] = useState("");
  const [selectedKbId, setSelectedKbId] = useState<string>("");
  const [newKbName, setNewKbName] = useState("");
  const [knowledgeBases, setKnowledgeBases] = useState<
    { id: string; name: string }[]
  >([]);
  const [incompleteBrandVoices, setIncompleteBrandVoices] = useState<
    { id: string; name: string; completion_percentage: number }[]
  >([]);

  const isLiteVersion = version === "lite";
  const QUESTIONS = isLiteVersion
    ? BRAND_VOICE_LITE_QUESTIONS
    : BRAND_VOICE_QUESTIONS;
  const totalQuestions = isLiteVersion
    ? getTotalLiteQuestions()
    : getTotalQuestions();
  const currentQuestion = QUESTIONS[currentQuestionIndex];
  const progress = (responses.size / totalQuestions) * 100;
  const autoSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);

  // Focus target for the answer control on step change (a11y).
  const questionHeadingRef = useRef<HTMLHeadingElement | null>(null);

  useEffect(() => {
    if (id === "new") {
      setBrandVoiceId(null);
      setBrandVoiceName("");
      setResponses(new Map());
      setCurrentResponse("");
      setCurrentQuestionIndex(0);
    } else {
      loadBrandVoice();
    }
    loadKnowledgeBases();
    loadIncompleteBrandVoices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Flush pending auto-save on unmount (navigation away)
  useEffect(() => {
    return () => {
      if (autoSaveTimeoutRef.current) {
        clearTimeout(autoSaveTimeoutRef.current);
        autoSaveTimeoutRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const savedResponse = responses.get(currentQuestion.id);
    setCurrentResponse(savedResponse || "");
    // Move focus to the question heading on step change (keyboard/SR users).
    questionHeadingRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentQuestionIndex]);

  // Auto-save as user types - using ref to avoid stale closure issues
  useEffect(() => {
    if (!currentResponse.trim() || !brandVoiceId) return;

    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
    }

    autoSaveTimeoutRef.current = setTimeout(() => {
      autoSaveCurrentResponse();
    }, 2000);

    return () => {
      if (autoSaveTimeoutRef.current) clearTimeout(autoSaveTimeoutRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentResponse, brandVoiceId, currentQuestionIndex]);

  const autoSaveCurrentResponse = async () => {
    if (!brandVoiceId || !currentResponse.trim()) return;

    setIsSaving(true);
    try {
      const { data: existing } = await supabase
        .from("brand_voice_responses")
        .select("id")
        .eq("brand_voice_id", brandVoiceId)
        .eq("question_id", currentQuestion.id)
        .maybeSingle();

      let respError;
      if (existing) {
        const { error } = await supabase
          .from("brand_voice_responses")
          .update({
            response_text: currentResponse,
            response_method: "text",
            answered_at: new Date().toISOString(),
          })
          .eq("id", existing.id);
        respError = error;
      } else {
        const { error } = await supabase.from("brand_voice_responses").insert({
          brand_voice_id: brandVoiceId,
          question_id: currentQuestion.id,
          question_text: currentQuestion.question,
          response_text: currentResponse,
          response_method: "text",
        });
        respError = error;
      }

      if (respError) {
        console.error("Brand voice save error:", respError);
        v2Toast.error({ title: "Failed to save response. Please try again." });
        throw respError;
      }

      console.log(
        `[Brand Voice] Saved response for question ${currentQuestion.id}`,
      );
      setLastSavedAt(new Date());

      const updatedResponses = new Map(responses);
      updatedResponses.set(currentQuestion.id, currentResponse);
      setResponses(updatedResponses);

      const completionPercentage = Math.round(
        (updatedResponses.size / totalQuestions) * 100,
      );

      await supabase
        .from("brand_voices")
        .update({ completion_percentage: completionPercentage })
        .eq("id", brandVoiceId);

      if (updatedResponses.size === totalQuestions) {
        setShowCompletionDialog(true);
      }
    } catch (error) {
      console.error("Error auto-saving response:", error);
      // Don't show error toast for auto-save to avoid annoying user
    } finally {
      setIsSaving(false);
    }
  };

  const loadBrandVoice = async () => {
    if (!id || id === "new") return;

    try {
      const { data: brandVoice, error: bvError } = await supabase
        .from("brand_voices")
        .select("*")
        .eq("id", id)
        .single();

      if (bvError) throw bvError;

      setBrandVoiceName(brandVoice.name);

      const { data: responseData, error: respError } = await supabase
        .from("brand_voice_responses")
        .select("*")
        .eq("brand_voice_id", id);

      if (respError) throw respError;

      console.log(
        `[Brand Voice] Loading ${responseData?.length || 0} saved responses`,
      );

      const responseMap = new Map<number, string>();
      responseData?.forEach((r) => {
        if (r.response_text) {
          responseMap.set(r.question_id, r.response_text);
        }
      });
      setResponses(responseMap);

      const firstUnanswered = QUESTIONS.findIndex((q) => !responseMap.has(q.id));

      if (firstUnanswered !== -1) {
        console.log(
          `[Brand Voice] First unanswered question: ${firstUnanswered + 1} (ID: ${QUESTIONS[firstUnanswered].id})`,
        );
        console.log(
          `[Brand Voice] ${responseMap.size} questions answered out of ${totalQuestions}`,
        );

        if (responseMap.size > 10 && firstUnanswered < responseMap.size) {
          v2Toast({
            title: `Resuming at first unanswered question. ${responseMap.size} of ${totalQuestions} questions completed.`,
            duration: 5000,
          });
        }

        setCurrentQuestionIndex(firstUnanswered);
      } else {
        console.log(`[Brand Voice] All ${totalQuestions} questions answered`);
        setCurrentQuestionIndex(totalQuestions - 1);
      }
    } catch (error) {
      console.error("Error loading brand voice:", error);
      v2Toast.error({ title: "Failed to load brand voice" });
    }
  };

  const loadKnowledgeBases = async () => {
    try {
      const { data, error } = await supabase
        .from("knowledge_bases")
        .select("id, name")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setKnowledgeBases(data || []);
    } catch (error) {
      console.error("Error loading knowledge bases:", error);
    }
  };

  const loadIncompleteBrandVoices = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("brand_voices")
        .select("id, name, completion_percentage")
        .eq("user_id", user.id)
        .lt("completion_percentage", 100)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setIncompleteBrandVoices(data || []);
    } catch (error) {
      console.error("Error loading incomplete brand voices:", error);
    }
  };

  const handleSwitchBrandVoice = (newId: string) => {
    navigate(
      `/v2/brand-voice-creator/${newId}/${isLiteVersion ? "lite" : "full"}`,
    );
  };

  const saveResponse = async (): Promise<boolean> => {
    if (!currentResponse.trim()) {
      v2Toast.error({ title: "Please provide a response before continuing" });
      return false;
    }

    setLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      let currentBrandVoiceId = brandVoiceId;

      if (!currentBrandVoiceId) {
        const name = `Brand Voice ${isLiteVersion ? "Lite" : "Full"} - ${new Date().toLocaleDateString()}`;
        const { data: newBV, error: bvError } = await supabase
          .from("brand_voices")
          .insert({
            user_id: user.id,
            name,
            completion_percentage: 0,
            version: isLiteVersion ? "lite" : "full",
          })
          .select()
          .single();

        if (bvError) throw bvError;
        currentBrandVoiceId = newBV.id;
        setBrandVoiceId(currentBrandVoiceId);
        setBrandVoiceName(name);
        navigate(
          `/v2/brand-voice-creator/${currentBrandVoiceId}/${isLiteVersion ? "lite" : "full"}`,
          { replace: true },
        );
      }

      const { data: existing } = await supabase
        .from("brand_voice_responses")
        .select("id")
        .eq("brand_voice_id", currentBrandVoiceId)
        .eq("question_id", currentQuestion.id)
        .maybeSingle();

      let respError;
      if (existing) {
        const { error } = await supabase
          .from("brand_voice_responses")
          .update({
            response_text: currentResponse,
            response_method: "text",
            answered_at: new Date().toISOString(),
          })
          .eq("id", existing.id);
        respError = error;
      } else {
        const { error } = await supabase.from("brand_voice_responses").insert({
          brand_voice_id: currentBrandVoiceId,
          question_id: currentQuestion.id,
          question_text: currentQuestion.question,
          response_text: currentResponse,
          response_method: "text",
        });
        respError = error;
      }

      if (respError) throw respError;

      const updatedResponses = new Map(responses);
      updatedResponses.set(currentQuestion.id, currentResponse);
      setResponses(updatedResponses);

      const completionPercentage = Math.round(
        (updatedResponses.size / totalQuestions) * 100,
      );

      await supabase
        .from("brand_voices")
        .update({ completion_percentage: completionPercentage })
        .eq("id", currentBrandVoiceId);

      if (currentQuestionIndex === totalQuestions - 1) {
        setShowCompletionDialog(true);
      }
      return true;
    } catch (error) {
      console.error("Error saving response:", error);
      v2Toast.error({ title: "Failed to save response" });
      return false;
    } finally {
      setLoading(false);
    }
  };

  const handleNext = async () => {
    const saved = await saveResponse();
    if (saved && currentQuestionIndex < totalQuestions - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    }
  };

  const handlePrevious = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(currentQuestionIndex - 1);
    }
  };

  const handleReset = async () => {
    if (!brandVoiceId) return;

    try {
      await supabase
        .from("brand_voice_responses")
        .delete()
        .eq("brand_voice_id", brandVoiceId);

      await supabase
        .from("brand_voices")
        .update({ completion_percentage: 0 })
        .eq("id", brandVoiceId);

      setResponses(new Map());
      setCurrentResponse("");
      setCurrentQuestionIndex(0);
      setShowResetDialog(false);
      v2Toast.success({ title: "Brand voice reset successfully" });
    } catch (error) {
      console.error("Error resetting brand voice:", error);
      v2Toast.error({ title: "Failed to reset brand voice" });
    }
  };

  const handleSaveAndExit = async () => {
    const saved = await saveResponse();
    if (saved) {
      v2Toast.success({
        title: "Progress saved! You can resume anytime from Brand Voices.",
      });
      navigate("/v2/knowledge-bases?tab=brand-voices");
    }
  };

  const handleSaveToKB = async () => {
    setLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      let targetKbId = selectedKbId;

      if (newKbName.trim()) {
        const { data: newKB, error: kbError } = await supabase
          .from("knowledge_bases")
          .insert({
            user_id: user.id,
            name: newKbName,
            description: `Brand Voice: ${brandVoiceName}`,
            color: "#3B82F6",
          })
          .select()
          .single();

        if (kbError) throw kbError;
        targetKbId = newKB.id;
      }

      if (!targetKbId) {
        v2Toast.error({ title: "Please select or create a knowledge base" });
        return;
      }

      let content = `# Brand Voice: ${brandVoiceName}\n\n`;
      QUESTIONS.forEach((q) => {
        const response = responses.get(q.id);
        if (response) {
          content += `## ${q.module} - ${q.section}\n\n`;
          content += `**Q${q.id}: ${q.question}**\n\n`;
          content += `${response}\n\n---\n\n`;
        }
      });

      const blob = new Blob([content], { type: "text/markdown" });
      const fileName = `${brandVoiceName.replace(/\s+/g, "-")}.md`;
      const filePath = `${targetKbId}/${Date.now()}-${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("knowledge-base-docs")
        .upload(filePath, blob);

      if (uploadError) throw uploadError;

      const { data: docData, error: docError } = await supabase
        .from("knowledge_base_documents")
        .insert({
          kb_id: targetKbId,
          title: brandVoiceName,
          file_name: fileName,
          file_path: filePath,
          file_type: "text/markdown",
          mime_type: "text/markdown",
          content: content,
          status: "pending",
          file_size: blob.size,
        })
        .select()
        .single();

      if (docError) throw docError;

      const { error: processError } = await supabase.functions.invoke(
        "process-kb-document",
        {
          body: { documentId: docData.id },
        },
      );

      if (processError) {
        console.error("Failed to process document:", processError);
        // Don't throw - document is saved, processing can retry later
      }

      if (brandVoiceId) {
        const { error: updateError } = await supabase
          .from("brand_voices")
          .update({ completion_percentage: 100 })
          .eq("id", brandVoiceId);

        if (updateError) {
          console.error("Error marking brand voice complete:", updateError);
          // Don't throw - the KB save was successful
        }
      }

      v2Toast.success({
        title:
          "Brand voice saved! It's now in both Brand Voices and your Knowledge Base.",
      });
      setShowSaveToKBDialog(false);
      navigate("/v2/knowledge-bases?tab=brand-voices");
    } catch (error) {
      console.error("Error saving to KB:", error);
      v2Toast.error({ title: "Failed to save to knowledge base" });
    } finally {
      setLoading(false);
    }
  };

  const portalClass = cn("v2-theme", isDark && "dark");
  const progressPct = Math.round(progress);

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
      {incompleteBrandVoices.length > 0 && !brandVoiceId && (
        <Card className="mb-6 bg-muted/50 p-6">
          <div className="space-y-4">
            <div>
              <h2 className="mb-2 text-lg font-semibold">
                Resume Previous Brand Voice
              </h2>
              <p className="mb-4 text-sm text-muted-foreground">
                You have {incompleteBrandVoices.length} incomplete brand voice
                {incompleteBrandVoices.length > 1 ? "s" : ""}. Resume one to
                continue where you left off.
              </p>
            </div>
            <Select onValueChange={handleSwitchBrandVoice}>
              <SelectTrigger aria-label="Select a brand voice to resume">
                <SelectValue placeholder="Select a brand voice to resume..." />
              </SelectTrigger>
              <SelectContent className={portalClass} style={{ zoom: scale }}>
                {incompleteBrandVoices.map((bv) => (
                  <SelectItem key={bv.id} value={bv.id}>
                    {bv.name} - {bv.completion_percentage}% complete
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Or continue below to start a new brand voice
            </p>
          </div>
        </Card>
      )}

      <div className="mb-8">
        <V2PageHeader
          className="mb-4"
          title="Brand Voice Creator"
          breadcrumbs={[
            { label: "Knowledge Bases", to: "/v2/knowledge-bases" },
            { label: "Brand Voice" },
          ]}
          description={
            isLiteVersion
              ? "Lite Version - 10 Essential Questions"
              : "Full Version - Complete Brand DNA"
          }
          actions={
            incompleteBrandVoices.length > 1 &&
            brandVoiceId && (
              <Select
                value={brandVoiceId}
                onValueChange={handleSwitchBrandVoice}
              >
                <SelectTrigger
                  className="w-[280px]"
                  aria-label="Switch to another voice"
                >
                  <SelectValue placeholder="Switch to another voice..." />
                </SelectTrigger>
                <SelectContent className={portalClass} style={{ zoom: scale }}>
                  {incompleteBrandVoices.map((bv) => (
                    <SelectItem key={bv.id} value={bv.id}>
                      {bv.name} ({bv.completion_percentage}%)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )
          }
        />
        <div className="flex items-center justify-between">
          <p className="text-muted-foreground">
            Question {currentQuestionIndex + 1} of {totalQuestions}
          </p>
          <div aria-live="polite" role="status">
            {isSaving ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <span className="animate-pulse" aria-hidden>
                  ●
                </span>{" "}
                Saving...
              </p>
            ) : lastSavedAt ? (
              <p className="flex items-center gap-1.5 text-sm text-primary">
                <Check className="h-3.5 w-3.5" aria-hidden /> Saved
              </p>
            ) : null}
          </div>
        </div>
        <Progress
          value={progress}
          className="mt-4"
          aria-label={`Progress: ${progressPct}% complete`}
        />
      </div>

      <Card className="mb-6 p-6">
        <div className="mb-6">
          <div className="mb-4">
            <p className="mb-2 text-sm text-muted-foreground">
              {currentQuestion.module} • {currentQuestion.section}
            </p>
            {currentQuestion.introText && (
              <p className="mb-4 text-sm italic text-muted-foreground">
                {currentQuestion.introText}
              </p>
            )}
            <h2
              ref={questionHeadingRef}
              tabIndex={-1}
              className="mb-4 text-xl font-semibold outline-none"
            >
              {currentQuestion.question}
            </h2>
          </div>

          {currentQuestion.options ? (
            <RadioGroup
              value={currentResponse}
              onValueChange={setCurrentResponse}
              className="space-y-3"
            >
              {currentQuestion.options.map((option, idx) => (
                <div key={idx} className="flex items-center space-x-2">
                  <RadioGroupItem value={option} id={`v2-bv-option-${idx}`} />
                  <Label
                    htmlFor={`v2-bv-option-${idx}`}
                    className="cursor-pointer"
                  >
                    {option}
                  </Label>
                </div>
              ))}
            </RadioGroup>
          ) : (
            <>
              <Label htmlFor="v2-bv-response" className="sr-only">
                Your response
              </Label>
              <Textarea
                id="v2-bv-response"
                value={currentResponse}
                onChange={(e) => setCurrentResponse(e.target.value)}
                placeholder="Type your response here..."
                className="mb-2 min-h-[200px]"
                maxLength={10000}
              />
              <p className="mb-4 text-xs text-muted-foreground">
                {currentResponse.length} / 10,000 characters
              </p>
            </>
          )}

          <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
            <V2VoiceRecorder
              onTranscription={(text) => {
                setCurrentResponse((prev) => prev + " " + text);
              }}
            />
          </div>
        </div>
      </Card>

      <div className="flex items-center justify-between gap-4">
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={handlePrevious}
            disabled={currentQuestionIndex === 0}
          >
            <ChevronLeft className="mr-2 h-4 w-4" aria-hidden />
            Previous
          </Button>
          <Button onClick={handleNext} disabled={loading}>
            {currentQuestionIndex === totalQuestions - 1 ? (
              <>
                <Check className="mr-2 h-4 w-4" aria-hidden />
                Finish
              </>
            ) : (
              <>
                Next
                <ChevronRight className="ml-2 h-4 w-4" aria-hidden />
              </>
            )}
          </Button>
        </div>

        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={handleSaveAndExit}
            disabled={loading}
          >
            <Save className="mr-2 h-4 w-4" aria-hidden />
            Save &amp; Exit
          </Button>
          <Button
            variant="destructive"
            onClick={() => setShowResetDialog(true)}
          >
            <RotateCcw className="mr-2 h-4 w-4" aria-hidden />
            Restart
          </Button>
        </div>
      </div>

      <AlertDialog open={showResetDialog} onOpenChange={setShowResetDialog}>
        <AlertDialogContent className={portalClass} style={{ zoom: scale }}>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset brand voice interview?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete all answers you've provided for this
              Brand Voice. This action cannot be undone. Other Brand Voices in
              your account will not be affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleReset}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Reset
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog
        open={showCompletionDialog}
        onOpenChange={setShowCompletionDialog}
      >
        <DialogContent className={portalClass} style={{ zoom: scale }}>
          <DialogHeader>
            <DialogTitle>🎉 Brand Voice Complete!</DialogTitle>
            <DialogDescription>
              You've successfully completed your Brand Voice Creator interview.
              <br />
              <br />
              Would you like to save this to your Knowledge Base?
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 flex gap-4">
            <Button
              onClick={() => {
                setShowCompletionDialog(false);
                setShowSaveToKBDialog(true);
              }}
            >
              Save to Knowledge Base
            </Button>
            <Button
              variant="outline"
              onClick={() => navigate("/v2/knowledge-bases")}
            >
              Return to Dashboard
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showSaveToKBDialog} onOpenChange={setShowSaveToKBDialog}>
        <DialogContent className={portalClass} style={{ zoom: scale }}>
          <DialogHeader>
            <DialogTitle>Save to Knowledge Base</DialogTitle>
            <DialogDescription>
              Choose an existing knowledge base or create a new one
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="v2-kb-select">Select Knowledge Base</Label>
              <select
                id="v2-kb-select"
                className="w-full rounded-md border border-input bg-background p-2 text-sm text-foreground ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                value={selectedKbId}
                onChange={(e) => {
                  setSelectedKbId(e.target.value);
                  setNewKbName("");
                }}
              >
                <option value="">Select existing KB...</option>
                {knowledgeBases.map((kb) => (
                  <option key={kb.id} value={kb.id}>
                    {kb.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="text-center text-sm text-muted-foreground">
              - OR -
            </div>

            <div className="space-y-2">
              <Label htmlFor="v2-new-kb-name">Create New Knowledge Base</Label>
              <Input
                id="v2-new-kb-name"
                value={newKbName}
                onChange={(e) => {
                  setNewKbName(e.target.value);
                  setSelectedKbId("");
                }}
                placeholder="Enter new KB name..."
              />
            </div>

            <Button
              onClick={handleSaveToKB}
              disabled={loading || (!selectedKbId && !newKbName.trim())}
              className="w-full"
            >
              Save to Knowledge Base
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}
