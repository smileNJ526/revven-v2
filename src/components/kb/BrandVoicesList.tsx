import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { Play, Eye, Trash2, ChevronDown, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { BRAND_VOICE_QUESTIONS, BRAND_VOICE_LITE_QUESTIONS } from "@/data/brand-voice-questions";
import { BrandVoiceContentModal } from "./BrandVoiceContentModal";
import { EditNameDialog } from "./EditNameDialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface BrandVoice {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
  completion_percentage: number;
  response_count: number;
  version: string;
}

export const BrandVoicesList = () => {
  const navigate = useNavigate();
  const [brandVoices, setBrandVoices] = useState<BrandVoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [selectedVoice, setSelectedVoice] = useState<BrandVoice | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingVoice, setEditingVoice] = useState<BrandVoice | null>(null);

  useEffect(() => {
    loadBrandVoices();
  }, []);

  const loadBrandVoices = async () => {
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      
      if (authError) {
        console.error("Auth error:", authError);
        toast.error("Authentication error. Please try logging in again.");
        return;
      }
      
      if (!user) {
        console.error("No user found");
        toast.error("Not authenticated. Please log in.");
        return;
      }

      console.log("Loading brand voices for user:", user.id);

      // Get all brand voices
      const { data: voices, error } = await supabase
        .from("brand_voices")
        .select("*")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false });

      if (error) {
        console.error("Database error loading brand voices:", error);
        toast.error(`Failed to load brand voices: ${error.message}`);
        return;
      }

      console.log("Loaded brand voices:", voices?.length || 0);

      // Get response counts and KB info for each brand voice
      const voicesWithData = await Promise.all(
        (voices || []).map(async (voice) => {
          const { count, error: countError } = await supabase
            .from("brand_voice_responses")
            .select("*", { count: "exact", head: true })
            .eq("brand_voice_id", voice.id);

          if (countError) {
            console.error(`Error counting responses for voice ${voice.id}:`, countError);
          }

          const totalQuestions = voice.version === 'lite' 
            ? BRAND_VOICE_LITE_QUESTIONS.length 
            : BRAND_VOICE_QUESTIONS.length;
          const completionPercentage = Math.round(((count || 0) / totalQuestions) * 100);

          return {
            ...voice,
            response_count: count || 0,
            completion_percentage: completionPercentage,
          };
        })
      );

      setBrandVoices(voicesWithData);
    } catch (error) {
      console.error("Unexpected error loading brand voices:", error);
      toast.error(`Unexpected error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setLoading(false);
    }
  };

  const handleResume = (id: string, version: string) => {
    navigate(`/brand-voice-creator/${id}/${version}`);
  };

  const handleView = (voice: BrandVoice) => {
    setSelectedVoice(voice);
    setViewModalOpen(true);
  };

  const handleEdit = (voice: BrandVoice) => {
    setEditingVoice(voice);
    setEditDialogOpen(true);
  };

  const handleSaveName = async (newName: string) => {
    if (!editingVoice) return;

    const { error } = await supabase
      .from("brand_voices")
      .update({ name: newName })
      .eq("id", editingVoice.id);

    if (error) {
      toast.error("Failed to update name");
      throw error;
    }

    toast.success("Name updated successfully");
    loadBrandVoices();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure? This will delete this brand voice and all its responses.")) {
      return;
    }

    try {
      const { error } = await supabase
        .from("brand_voices")
        .delete()
        .eq("id", id);

      if (error) throw error;

      toast.success("Brand voice deleted");
      loadBrandVoices();
    } catch (error) {
      console.error("Error deleting brand voice:", error);
      toast.error("Failed to delete brand voice");
    }
  };

  const getStatusColor = (percentage: number) => {
    if (percentage === 100) return "text-green-600";
    if (percentage >= 50) return "text-yellow-600";
    return "text-orange-600";
  };

  const getStatusText = (percentage: number) => {
    if (percentage === 100) return "Completed";
    if (percentage >= 50) return "In Progress";
    return "Just Started";
  };

  if (loading) {
    return <div className="text-center py-12">Loading brand voices...</div>;
  }

  if (brandVoices.length === 0) {
    return (
      <Card className="text-center py-12">
        <CardContent>
          <h3 className="text-lg font-semibold mb-2">No Brand Voices Yet</h3>
          <p className="text-muted-foreground mb-4">
            Create your first brand voice to define your unique communication style
          </p>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button>
                <Play className="mr-2 h-4 w-4" />
                Create Brand Voice
                <ChevronDown className="ml-2 h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72">
              <DropdownMenuItem onClick={() => navigate("/brand-voice-creator/new/full")}>
                <div className="flex flex-col gap-1">
                  <div className="font-semibold">Full Version (80+ questions)</div>
                  <div className="text-xs text-muted-foreground">
                    Complete deep dive into your brand voice
                  </div>
                </div>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate("/brand-voice-creator/new/lite")}>
                <div className="flex flex-col gap-1">
                  <div className="font-semibold">Lite Version (10 questions)</div>
                  <div className="text-xs text-muted-foreground">
                    Quick essentials to capture your brand DNA
                  </div>
                </div>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button>
              <Play className="mr-2 h-4 w-4" />
              Create New Brand Voice
              <ChevronDown className="ml-2 h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72">
            <DropdownMenuItem onClick={() => navigate("/brand-voice-creator/new/full")}>
              <div className="flex flex-col gap-1">
                <div className="font-semibold">Full Version (80+ questions)</div>
                <div className="text-xs text-muted-foreground">
                  Complete deep dive into your brand voice
                </div>
              </div>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate("/brand-voice-creator/new/lite")}>
              <div className="flex flex-col gap-1">
                <div className="font-semibold">Lite Version (10 questions)</div>
                <div className="text-xs text-muted-foreground">
                  Quick essentials to capture your brand DNA
                </div>
              </div>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {brandVoices.map((voice) => {
          const totalQuestions = voice.version === 'lite' 
            ? BRAND_VOICE_LITE_QUESTIONS.length 
            : BRAND_VOICE_QUESTIONS.length;
          
          return (
          <Card key={voice.id} className="hover:shadow-lg transition-shadow">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span className="truncate">{voice.name}</span>
                <span className={`text-sm font-normal ${getStatusColor(voice.completion_percentage)}`}>
                  {getStatusText(voice.completion_percentage)}
                </span>
              </CardTitle>
              <CardDescription>
                {voice.response_count} of {totalQuestions} questions answered
                {voice.version === 'lite' && (
                  <span className="ml-1 text-xs bg-primary/10 text-primary px-2 py-0.5 rounded">Lite</span>
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Progress</span>
                  <span className="font-medium">{voice.completion_percentage}%</span>
                </div>
                <Progress value={voice.completion_percentage} className="h-2" />
              </div>

              <div className="flex gap-2 pt-2">
                {voice.completion_percentage < 100 ? (
                  <>
                    <Button
                      className="flex-1"
                      onClick={() => handleResume(voice.id, voice.version)}
                    >
                      <Play className="mr-2 h-4 w-4" />
                      Resume
                    </Button>
                    {voice.response_count > 0 && (
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => handleView(voice)}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                    )}
                  </>
                ) : (
                  <Button
                    className="flex-1"
                    variant="secondary"
                    onClick={() => handleView(voice)}
                  >
                    <Eye className="mr-2 h-4 w-4" />
                    View
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleEdit(voice)}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDelete(voice.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )})}
      </div>

      {selectedVoice && (
        <BrandVoiceContentModal
          brandVoiceId={selectedVoice.id}
          brandVoiceName={selectedVoice.name}
          open={viewModalOpen}
          onOpenChange={setViewModalOpen}
        />
      )}

      <EditNameDialog
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        currentName={editingVoice?.name || ""}
        onSave={handleSaveName}
        title="Edit Brand Voice Name"
      />
    </div>
  );
};
