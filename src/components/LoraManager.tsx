import { useEffect, useState, useRef } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Trash2, CheckCircle2, XCircle, Clock, User, Camera } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import type { CloneInfo } from "@/contexts/CloneContext";

interface TrainedLora {
  id: string;
  name: string;
  trigger_phrase: string | null;
  lora_url: string;
  status: string;
  error_message: string | null;
  created_at: string;
  completed_at: string | null;
  thumbnail_url: string | null;
}

interface LoraManagerProps {
  onSelectLora: (clone: CloneInfo) => void;
  selectedLoraId?: string;
  refreshTrigger?: number;
}

export const LoraManager = ({ onSelectLora, selectedLoraId, refreshTrigger }: LoraManagerProps) => {
  const [loras, setLoras] = useState<TrainedLora[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  const fetchLoras = async () => {
    try {
      const { data, error } = await supabase
        .from('trained_loras')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setLoras(data || []);
    } catch (error: any) {
      console.error('Error fetching LoRAs:', error);
      toast({
        title: "Failed to load LoRAs",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const checkTrainingStatus = async () => {
    try {
      const { error } = await supabase.functions.invoke('check-lora-status');
      if (error) {
        console.error('Error checking training status:', error);
      } else {
        // Refresh the list after checking status
        await fetchLoras();
      }
    } catch (error: any) {
      console.error('Error checking training status:', error);
    }
  };

  useEffect(() => {
    fetchLoras();
  }, [refreshTrigger]);

  // Auto-fix missing thumbnails for completed clones
  useEffect(() => {
    const fixMissingThumbnails = async () => {
      const needsFix = loras.filter(l => l.status === 'completed' && !l.thumbnail_url);
      for (const lora of needsFix) {
        try {
          const { data, error } = await supabase.functions.invoke('fix-clone-thumbnail', {
            body: { loraId: lora.id },
          });
          if (!error && data?.thumbnailUrl) {
            setLoras(prev => prev.map(l => l.id === lora.id ? { ...l, thumbnail_url: data.thumbnailUrl } : l));
          }
        } catch (e) {
          console.error('Failed to fix thumbnail for', lora.name, e);
        }
      }
    };
    if (loras.length > 0) fixMissingThumbnails();
  }, [loras.length]);

  // Auto-check training status every 30 seconds if there are training LoRAs
  useEffect(() => {
    const hasTrainingLoras = loras.some(lora => lora.status === 'training');
    
    if (!hasTrainingLoras) return;

    // Check immediately
    checkTrainingStatus();

    // Then check every 30 seconds
    const interval = setInterval(() => {
      checkTrainingStatus();
    }, 30000); // 30 seconds

    return () => clearInterval(interval);
  }, [loras]);

  const deleteLora = async (id: string) => {
    try {
      const { error } = await supabase
        .from('trained_loras')
        .delete()
        .eq('id', id);

      if (error) throw error;

      toast({
        title: "Clone deleted",
        description: "Your trained Clone has been removed",
      });

      fetchLoras();
    } catch (error: any) {
      toast({
        title: "Failed to delete Clone",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingLoraId, setUploadingLoraId] = useState<string | null>(null);

  const handleThumbnailUpload = async (loraId: string, file: File) => {
    setUploadingLoraId(loraId);
    try {
      const fileExt = file.name.split('.').pop();
      const filePath = `clone-thumbnails/${loraId}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('user-images')
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('user-images')
        .getPublicUrl(filePath);

      const { error: updateError } = await supabase
        .from('trained_loras')
        .update({ thumbnail_url: publicUrl })
        .eq('id', loraId);

      if (updateError) throw updateError;

      toast({ title: "Thumbnail updated!" });
      fetchLoras();
    } catch (error: any) {
      toast({ title: "Upload failed", description: error.message, variant: "destructive" });
    } finally {
      setUploadingLoraId(null);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle2 className="h-4 w-4 text-success" />;
      case 'failed':
        return <XCircle className="h-4 w-4 text-destructive" />;
      case 'training':
        return <Clock className="h-4 w-4 text-warning" />;
      default:
        return null;
    }
  };

  if (isLoading) {
    return (
      <Card className="bg-card/50 backdrop-blur">
        <CardContent className="pt-6 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-card/50 backdrop-blur">
      <CardHeader>
        <CardTitle>My Clones</CardTitle>
        <CardDescription>
          Manage your trained AI models
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loras.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            No trained Clones yet. Train your first one above!
          </p>
        ) : (
          <div className="space-y-3">
            {loras.map((lora) => (
              <div
                key={lora.id}
                 className={`p-3 rounded-sm border transition-colors ${
                  selectedLoraId === lora.id
                    ? 'border-primary bg-primary/10'
                    : lora.status === 'training'
                    ? 'border-warning bg-warning/5 animate-pulse'
                    : 'border-border hover:border-primary/50'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className="flex-shrink-0 relative group cursor-pointer"
                    onClick={() => {
                      if (lora.status === 'completed') {
                        setUploadingLoraId(lora.id);
                        fileInputRef.current?.click();
                      }
                    }}
                  >
                    {lora.thumbnail_url ? (
                      <>
                        <img 
                          src={lora.thumbnail_url} 
                          alt={lora.name}
                          className="w-16 h-16 rounded-sm object-cover border border-border"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).style.display = 'none';
                            (e.currentTarget.nextElementSibling as HTMLElement)?.classList.remove('hidden');
                          }}
                        />
                        <div className="w-16 h-16 rounded-sm border border-border bg-muted items-center justify-center hidden">
                          <User className="w-8 h-8 text-muted-foreground" />
                        </div>
                      </>
                    ) : (
                      <div className="w-16 h-16 rounded-sm border border-border bg-muted flex items-center justify-center">
                        <User className="w-8 h-8 text-muted-foreground" />
                      </div>
                    )}
                    {lora.status === 'completed' && (
                      <div className="absolute inset-0 bg-black/50 rounded-sm opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Camera className="w-4 h-4 text-white" />
                      </div>
                    )}
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file && uploadingLoraId) {
                        handleThumbnailUpload(uploadingLoraId, file);
                      }
                      e.target.value = '';
                    }}
                  />
                  <div className="flex-1 flex items-start justify-between gap-2">
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <h4 className="font-medium text-sm">{lora.name}</h4>
                        <Badge variant="outline" className="flex items-center gap-1">
                          {getStatusIcon(lora.status)}
                          {lora.status}
                        </Badge>
                      </div>
                      {lora.trigger_phrase && (
                        <p className="text-xs text-muted-foreground">
                          Trigger: <code className="bg-muted px-1 rounded">{lora.trigger_phrase}</code>
                        </p>
                      )}
                       {lora.status === 'training' && (
                        <p className="text-xs text-warning font-medium">
                          Training in progress... This may take 10-20 minutes
                        </p>
                      )}
                      {lora.error_message && (
                        <p className="text-xs text-destructive">{lora.error_message}</p>
                      )}
                      <p className="text-xs text-muted-foreground">
                        {lora.status === 'completed' ? 'Completed' : 'Created'}: {new Date(lora.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {lora.status === 'completed' && (
                        <Button
                          size="sm"
                          variant={selectedLoraId === lora.id ? "default" : "outline"}
                          onClick={() => onSelectLora({
                            id: lora.id,
                            name: lora.name,
                            loraUrl: lora.lora_url,
                            triggerPhrase: lora.trigger_phrase,
                            thumbnailUrl: lora.thumbnail_url
                          })}
                        >
                          {selectedLoraId === lora.id ? 'Selected' : 'Use'}
                        </Button>
                      )}
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button size="sm" variant="ghost">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete Clone?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This will permanently delete "{lora.name}". This action cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={() => deleteLora(lora.id)}>
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};