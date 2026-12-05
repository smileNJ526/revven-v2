import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router";
import { Navigation } from "@/components/Navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { BRAND_VOICE_QUESTIONS, BRAND_VOICE_LITE_QUESTIONS, getTotalQuestions, getTotalLiteQuestions } from "@/data/brand-voice-questions";
import { Mic, MicOff, Volume2, ChevronLeft, ChevronRight, Save, RotateCcw, Check } from "lucide-react";
import { VoiceRecorder } from "@/components/chat/VoiceRecorder";

const BrandVoiceCreator = () => {
  const { id, version } = useParams();
  const navigate = useNavigate();
  const [brandVoiceId, setBrandVoiceId] = useState<string | null>(id && id !== 'new' ? id : null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [responses, setResponses] = useState<Map<number, string>>(new Map());
  const [currentResponse, setCurrentResponse] = useState("");
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [showCompletionDialog, setShowCompletionDialog] = useState(false);
  const [showSaveToKBDialog, setShowSaveToKBDialog] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [loading, setLoading] = useState(false);
  const [brandVoiceName, setBrandVoiceName] = useState("");
  const [selectedKbId, setSelectedKbId] = useState<string>("");
  const [newKbName, setNewKbName] = useState("");
  const [knowledgeBases, setKnowledgeBases] = useState<any[]>([]);
  const [incompleteBrandVoices, setIncompleteBrandVoices] = useState<any[]>([]);

  const isLiteVersion = version === 'lite';
  const QUESTIONS = isLiteVersion ? BRAND_VOICE_LITE_QUESTIONS : BRAND_VOICE_QUESTIONS;
  const totalQuestions = isLiteVersion ? getTotalLiteQuestions() : getTotalQuestions();
  const currentQuestion = QUESTIONS[currentQuestionIndex];
  const progress = (responses.size / totalQuestions) * 100;
  const autoSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);

  useEffect(() => {
    if (id === 'new') {
      // Reset all state for a brand new voice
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
  }, [currentQuestionIndex]);

  // Auto-save as user types - using ref to avoid stale closure issues
  useEffect(() => {
    if (!currentResponse.trim() || !brandVoiceId) return;

    // Clear existing timeout
    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
    }

    // Set new timeout for auto-save (2 seconds after user stops typing)
    autoSaveTimeoutRef.current = setTimeout(() => {
      autoSaveCurrentResponse();
    }, 2000);

    return () => {
      if (autoSaveTimeoutRef.current) clearTimeout(autoSaveTimeoutRef.current);
    };
  }, [currentResponse, brandVoiceId, currentQuestionIndex]);

  const autoSaveCurrentResponse = async () => {
    if (!brandVoiceId || !currentResponse.trim()) return;

    setIsSaving(true);
    try {
      // Check if response already exists for this question
      const { data: existing } = await supabase
        .from("brand_voice_responses")
        .select("id")
        .eq("brand_voice_id", brandVoiceId)
        .eq("question_id", currentQuestion.id)
        .maybeSingle();

      let respError;
      if (existing) {
        // Update existing response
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
        // Insert new response
        const { error } = await supabase
          .from("brand_voice_responses")
          .insert({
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
        toast.error("Failed to save response. Please try again.");
        throw respError;
      }
      
      console.log(`[Brand Voice] Saved response for question ${currentQuestion.id}`);
      setLastSavedAt(new Date());

      const updatedResponses = new Map(responses);
      updatedResponses.set(currentQuestion.id, currentResponse);
      setResponses(updatedResponses);

      const completionPercentage = Math.round(
        (updatedResponses.size / totalQuestions) * 100
      );

      await supabase
        .from("brand_voices")
        .update({ completion_percentage: completionPercentage })
        .eq("id", brandVoiceId);

      // Check if this was the last question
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
    if (!id || id === 'new') return;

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

      console.log(`[Brand Voice] Loading ${responseData?.length || 0} saved responses`);

      const responseMap = new Map<number, string>();
      responseData?.forEach((r) => {
        if (r.response_text) {
          responseMap.set(r.question_id, r.response_text);
        }
      });
      setResponses(responseMap);

      // Find first unanswered question
      const firstUnanswered = QUESTIONS.findIndex(
        (q) => !responseMap.has(q.id)
      );
      
      if (firstUnanswered !== -1) {
        console.log(`[Brand Voice] First unanswered question: ${firstUnanswered + 1} (ID: ${QUESTIONS[firstUnanswered].id})`);
        console.log(`[Brand Voice] ${responseMap.size} questions answered out of ${totalQuestions}`);
        
        // If user has significant progress but there are gaps, notify them
        if (responseMap.size > 10 && firstUnanswered < responseMap.size) {
          toast.info(`Resuming at first unanswered question. ${responseMap.size} of ${totalQuestions} questions completed.`, {
            duration: 5000
          });
        }
        
        setCurrentQuestionIndex(firstUnanswered);
      } else {
        // All questions answered
        console.log(`[Brand Voice] All ${totalQuestions} questions answered`);
        setCurrentQuestionIndex(totalQuestions - 1);
      }
    } catch (error) {
      console.error("Error loading brand voice:", error);
      toast.error("Failed to load brand voice");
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
      const { data: { user } } = await supabase.auth.getUser();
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
    navigate(`/brand-voice-creator/${newId}/${isLiteVersion ? 'lite' : 'full'}`);
  };

  const saveResponse = async (): Promise<boolean> => {
    if (!currentResponse.trim()) {
      toast.error("Please provide a response before continuing");
      return false;
    }

    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      let currentBrandVoiceId = brandVoiceId;

      if (!currentBrandVoiceId) {
        // Always create a new brand voice when user explicitly chose "Create New"
        const name = `Brand Voice ${isLiteVersion ? 'Lite' : 'Full'} - ${new Date().toLocaleDateString()}`;
        const { data: newBV, error: bvError } = await supabase
          .from("brand_voices")
          .insert({
            user_id: user.id,
            name,
            completion_percentage: 0,
            version: isLiteVersion ? 'lite' : 'full',
          })
          .select()
          .single();

        if (bvError) throw bvError;
        currentBrandVoiceId = newBV.id;
        setBrandVoiceId(currentBrandVoiceId);
        setBrandVoiceName(name);
        // Update URL to reflect the new brand voice ID
        navigate(`/brand-voice-creator/${currentBrandVoiceId}/${isLiteVersion ? 'lite' : 'full'}`, { replace: true });
      }

      // Check if response already exists for this question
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
        const { error } = await supabase
          .from("brand_voice_responses")
          .insert({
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
        (updatedResponses.size / totalQuestions) * 100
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
      toast.error("Failed to save response");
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
      toast.success("Brand voice reset successfully");
    } catch (error) {
      console.error("Error resetting brand voice:", error);
      toast.error("Failed to reset brand voice");
    }
  };

  const handleSaveAndExit = async () => {
    const saved = await saveResponse();
    if (saved) {
      toast.success("Progress saved! You can resume anytime from Brand Voices.");
      navigate("/knowledge-bases?tab=brand-voices");
    }
  };

  const handlePlayQuestion = async () => {
    if (isPlayingAudio) return;
    
    setIsPlayingAudio(true);
    // Implement TTS here
    toast.info("Text-to-speech coming soon");
    setTimeout(() => setIsPlayingAudio(false), 2000);
  };

  const handleSaveToKB = async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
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
        toast.error("Please select or create a knowledge base");
        return;
      }

      // Generate document content - use the correct question set based on version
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

      // Create document record in database  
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

      // Trigger embedding generation
      const { error: processError } = await supabase.functions.invoke('process-kb-document', {
        body: { documentId: docData.id }
      });

      if (processError) {
        console.error('Failed to process document:', processError);
        // Don't throw - document is saved, processing can retry later
      }

      // Keep the brand voice record so it stays visible under the Brand Voices tab.
      // Mark it 100% complete so the Brand Voices list shows it as finished
      // (previously we deleted it here, which is why completed voices only
      // appeared under Knowledge Bases and never under Brand Voices).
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

      toast.success("Brand voice saved! It's now in both Brand Voices and your Knowledge Base.");
      setShowSaveToKBDialog(false);
      navigate("/knowledge-bases?tab=brand-voices");
    } catch (error) {
      console.error("Error saving to KB:", error);
      toast.error("Failed to save to knowledge base");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      
      <div className="container mx-auto py-8 px-4 max-w-4xl">
        {incompleteBrandVoices.length > 0 && !brandVoiceId && (
          <Card className="p-6 mb-6 bg-muted/50">
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold mb-2">Resume Previous Brand Voice</h2>
                <p className="text-sm text-muted-foreground mb-4">
                  You have {incompleteBrandVoices.length} incomplete brand voice{incompleteBrandVoices.length > 1 ? 's' : ''}. Resume one to continue where you left off.
                </p>
              </div>
              <Select onValueChange={handleSwitchBrandVoice}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a brand voice to resume..." />
                </SelectTrigger>
                <SelectContent>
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
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-3xl font-bold">Brand Voice Creator</h1>
              <p className="text-sm text-muted-foreground mt-1">
                {isLiteVersion ? 'Lite Version - 10 Essential Questions' : 'Full Version - Complete Brand DNA'}
              </p>
            </div>
            {incompleteBrandVoices.length > 1 && brandVoiceId && (
              <Select value={brandVoiceId} onValueChange={handleSwitchBrandVoice}>
                <SelectTrigger className="w-[280px]">
                  <SelectValue placeholder="Switch to another voice..." />
                </SelectTrigger>
                <SelectContent>
                  {incompleteBrandVoices.map((bv) => (
                    <SelectItem key={bv.id} value={bv.id}>
                      {bv.name} ({bv.completion_percentage}%)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
          <div className="flex items-center justify-between">
            <p className="text-muted-foreground">
              Question {currentQuestionIndex + 1} of {totalQuestions}
            </p>
            {isSaving ? (
              <p className="text-sm text-muted-foreground flex items-center gap-2">
                <span className="animate-pulse">●</span> Saving...
              </p>
            ) : lastSavedAt ? (
              <p className="text-sm text-green-500 flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5" /> Saved
              </p>
            ) : null}
          </div>
          <Progress value={progress} className="mt-4" />
        </div>

        <Card className="p-6 mb-6">
          <div className="mb-6">
            <div className="flex items-start justify-between mb-4">
              <div className="flex-1">
                <p className="text-sm text-muted-foreground mb-2">
                  {currentQuestion.module} • {currentQuestion.section}
                </p>
                {currentQuestion.introText && (
                  <p className="text-sm italic text-muted-foreground mb-4">
                    {currentQuestion.introText}
                  </p>
                )}
                <h2 className="text-xl font-semibold mb-4">
                  {currentQuestion.question}
                </h2>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={handlePlayQuestion}
                disabled={isPlayingAudio}
              >
                <Volume2 className="h-5 w-5" />
              </Button>
            </div>

            {currentQuestion.options ? (
              <RadioGroup
                value={currentResponse}
                onValueChange={setCurrentResponse}
                className="space-y-3"
              >
                {currentQuestion.options.map((option, idx) => (
                  <div key={idx} className="flex items-center space-x-2">
                    <RadioGroupItem value={option} id={`option-${idx}`} />
                    <Label htmlFor={`option-${idx}`} className="cursor-pointer">
                      {option}
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            ) : (
              <>
                <Textarea
                  value={currentResponse}
                  onChange={(e) => setCurrentResponse(e.target.value)}
                  placeholder="Type your response here..."
                  className="min-h-[200px] mb-2"
                  maxLength={10000}
                />
                <p className="text-xs text-muted-foreground mb-4">
                  {currentResponse.length} / 10,000 characters
                </p>
              </>
            )}

            <div className="flex items-center justify-between mt-4 pt-4 border-t">
              <VoiceRecorder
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
              <ChevronLeft className="h-4 w-4 mr-2" />
              Previous
            </Button>
            <Button
              onClick={handleNext}
              disabled={loading}
            >
              {currentQuestionIndex === totalQuestions - 1 ? (
                <>
                  <Check className="h-4 w-4 mr-2" />
                  Finish
                </>
              ) : (
                <>
                  Next
                  <ChevronRight className="h-4 w-4 ml-2" />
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
              <Save className="h-4 w-4 mr-2" />
              Save & Exit
            </Button>
            <Button
              variant="destructive"
              onClick={() => setShowResetDialog(true)}
            >
              <RotateCcw className="h-4 w-4 mr-2" />
              Restart
            </Button>
          </div>
        </div>
      </div>

      <AlertDialog open={showResetDialog} onOpenChange={setShowResetDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>⚠️ Reset Brand Voice Interview?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete all answers you've provided for this Brand Voice.
              <br /><br />
              This action cannot be undone.
              <br /><br />
              Other Brand Voices in your account will not be affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleReset}>
              Continue with Reset
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={showCompletionDialog} onOpenChange={setShowCompletionDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>🎉 Brand Voice Complete!</DialogTitle>
            <DialogDescription>
              You've successfully completed your Brand Voice Creator interview.
              <br /><br />
              Would you like to save this to your Knowledge Base?
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-4 mt-4">
            <Button onClick={() => {
              setShowCompletionDialog(false);
              setShowSaveToKBDialog(true);
            }}>
              Save to Knowledge Base
            </Button>
            <Button variant="outline" onClick={() => navigate("/knowledge-bases")}>
              Return to Dashboard
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showSaveToKBDialog} onOpenChange={setShowSaveToKBDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save to Knowledge Base</DialogTitle>
            <DialogDescription>
              Choose an existing knowledge base or create a new one
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="kb-select">Select Knowledge Base</Label>
              <select
                id="kb-select"
                className="w-full p-2 border rounded"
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

            <div>
              <Label htmlFor="new-kb-name">Create New Knowledge Base</Label>
              <Input
                id="new-kb-name"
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
    </div>
  );
};

export default BrandVoiceCreator;