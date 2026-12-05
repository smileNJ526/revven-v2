import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  CheckCircle2,
  Clock,
  Crown,
  Loader2,
  User,
  XCircle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useClone, type CloneInfo } from "@/contexts/CloneContext";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2EmptyState, V2LoadingState } from "@/components/v2/states/V2States";

/**
 * v2 Creator — Clones tab.
 *
 * v1 behavior (src/pages/Creator.tsx): the "clones" TabsTrigger simply
 * navigates to /clones (no in-tab UI). In v2 this is a real, always-mounted
 * tab that mirrors the clones page's list (same trained_loras query,
 * select-for-use → CloneContext, same status polling cadence) restyled to v2,
 * plus a link to /v2/clones for the full training / management flow.
 *
 * Page-access gating is already handled at the V2Creator page level
 * (<V2TierGate requiredTier="elite" adminOverride> — mirrors v1's
 * isProOrAdmin = is_beast || is_admin || is_elite), which is the exact tier v1
 * requires for clones, so no additional gate is needed inside this tab.
 */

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

export function V2ClonesTab() {
  const { user } = useAuth();
  const { activeClone, setActiveClone } = useClone();
  const navigate = useNavigate();

  const [loras, setLoras] = useState<TrainedLora[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Unmount-safe guard for the polling loops (forceMount keeps this mounted).
  const cancelledRef = useRef(false);
  useEffect(() => {
    cancelledRef.current = false;
    return () => {
      cancelledRef.current = true;
    };
  }, []);

  const fetchLoras = async () => {
    try {
      const { data, error } = await supabase
        .from("trained_loras")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      if (!cancelledRef.current) setLoras(data || []);
    } catch (error: any) {
      console.error("Error fetching LoRAs:", error);
      v2Toast.error({
        title: "Failed to load Clones",
        description: error.message,
      });
    } finally {
      if (!cancelledRef.current) setIsLoading(false);
    }
  };

  const checkTrainingStatus = async () => {
    try {
      const { error } = await supabase.functions.invoke("check-lora-status");
      if (error) {
        console.error("Error checking training status:", error);
      } else {
        await fetchLoras();
      }
    } catch (error: any) {
      console.error("Error checking training status:", error);
    }
  };

  useEffect(() => {
    fetchLoras();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Derive a STABLE boolean so the polling effect only re-runs on the
  // training→not-training transition (not on every loras identity change).
  const hasTrainingLoras = loras.some((lora) => lora.status === "training");

  // Auto-check training status every 30 seconds if there are training LoRAs
  // (mirrors v1 LoraManager polling cadence). Keyed on hasTrainingLoras only:
  // the check-lora-status → fetchLoras refresh mutates `loras` but does NOT
  // flip this boolean while a clone is still training, so the interval keeps
  // ticking strictly every 30s without re-entry or extra immediate checks.
  useEffect(() => {
    if (!hasTrainingLoras) return;

    // ONE immediate check on transition into training state.
    checkTrainingStatus();
    const interval = setInterval(() => {
      checkTrainingStatus();
    }, 30000);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasTrainingLoras]);

  const handleSelectLora = (clone: CloneInfo) => {
    setActiveClone(clone);
    sessionStorage.setItem("creator-active-tab", "image");
    v2Toast.success({ title: `Clone "${clone.name}" selected!` });
    navigate("/v2/creator?tab=image");
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed":
        return <CheckCircle2 className="h-4 w-4 text-success" aria-hidden />;
      case "failed":
        return <XCircle className="h-4 w-4 text-destructive" aria-hidden />;
      case "training":
        return <Clock className="h-4 w-4 text-warning" aria-hidden />;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Crown className="h-5 w-5 text-primary" aria-hidden />
              My Clones
            </CardTitle>
            <CardDescription>
              Select a trained Clone to generate personalized images, or open
              the full manager to train new ones.
            </CardDescription>
          </div>
          <Button asChild size="sm" variant="outline" className="shrink-0">
            <Link to="/v2/clones">Manage Clones</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <V2LoadingState message="Loading your Clones…" />
          ) : loras.length === 0 ? (
            <V2EmptyState
              icon={Crown}
              title="No trained Clones yet"
              description="Train a personalized AI model on your photos to generate images of yourself."
              action={
                <Button asChild size="sm">
                  <Link to="/v2/clones">Train a Clone</Link>
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {loras.map((lora) => (
                <div
                  key={lora.id}
                  className={cn(
                    "rounded-lg border p-3 transition-colors",
                    activeClone?.id === lora.id
                      ? "border-primary bg-primary/10"
                      : lora.status === "training"
                        ? "animate-pulse border-warning bg-warning/5"
                        : "border-border hover:border-primary/50",
                  )}
                >
                  <div className="flex items-start gap-3">
                    <div className="shrink-0">
                      {lora.thumbnail_url ? (
                        <img
                          src={lora.thumbnail_url}
                          alt={lora.name}
                          className="h-16 w-16 rounded-sm border border-border object-cover"
                        />
                      ) : (
                        <div className="flex h-16 w-16 items-center justify-center rounded-sm border border-border bg-muted">
                          <User
                            className="h-8 w-8 text-muted-foreground"
                            aria-hidden
                          />
                        </div>
                      )}
                    </div>
                    <div className="flex flex-1 items-start justify-between gap-2">
                      <div className="flex-1 space-y-1">
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-medium">{lora.name}</h4>
                          <Badge
                            variant="outline"
                            className="flex items-center gap-1"
                          >
                            {getStatusIcon(lora.status)}
                            {lora.status}
                          </Badge>
                        </div>
                        {lora.trigger_phrase && (
                          <p className="text-xs text-muted-foreground">
                            Trigger:{" "}
                            <code className="rounded bg-muted px-1">
                              {lora.trigger_phrase}
                            </code>
                          </p>
                        )}
                        {lora.status === "training" && (
                          <p className="text-xs font-medium text-warning">
                            Training in progress... This may take 10-20 minutes
                          </p>
                        )}
                        {lora.error_message && (
                          <p className="text-xs text-destructive">
                            {lora.error_message}
                          </p>
                        )}
                        <p className="text-xs text-muted-foreground">
                          {lora.status === "completed"
                            ? "Completed"
                            : "Created"}
                          : {new Date(lora.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      {lora.status === "completed" && (
                        <Button
                          size="sm"
                          variant={
                            activeClone?.id === lora.id ? "default" : "outline"
                          }
                          onClick={() =>
                            handleSelectLora({
                              id: lora.id,
                              name: lora.name,
                              loraUrl: lora.lora_url,
                              triggerPhrase: lora.trigger_phrase,
                              thumbnailUrl: lora.thumbnail_url,
                            })
                          }
                        >
                          {activeClone?.id === lora.id ? "Selected" : "Use"}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
