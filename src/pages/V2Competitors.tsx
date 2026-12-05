import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Plus, Search, Edit, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import V2Layout, { useV2Shell } from "@/components/v2/V2Layout";
import V2PageHeader from "@/components/v2/V2PageHeader";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2AddCompetitorModal } from "@/components/v2/competitors/V2AddCompetitorModal";
import { V2CompetitorLeaderboard } from "@/components/v2/competitors/V2CompetitorLeaderboard";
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
import { V2LoadingState, V2EmptyState } from "@/components/v2/states/V2States";

/**
 * v2 port of src/pages/CompetitorsList.tsx. Same queries (competitors eq
 * user_id + is_active + order name), soft-delete (is_active:false), client-side
 * search, and the ?from=setup flow. Restyled to v2 tokens; sonner -> v2Toast;
 * AlertDialog portal re-themed via useV2Shell. Nav points at /v2 routes.
 */

interface Competitor {
  id: string;
  name: string;
  industry: string;
  website: string;
  monitoring_email: string;
  total_emails: number;
  last_email_date: string;
  notes: string;
}

function V2CompetitorsContent() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { isDark, scale } = useV2Shell();
  const [competitors, setCompetitors] = useState<Competitor[]>([]);
  const [filteredCompetitors, setFilteredCompetitors] = useState<Competitor[]>(
    [],
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingCompetitor, setEditingCompetitor] =
    useState<Competitor | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fromSetup =
    new URLSearchParams(window.location.search).get("from") === "setup";

  useEffect(() => {
    if (user) {
      loadCompetitors();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    if (searchQuery) {
      setFilteredCompetitors(
        competitors.filter(
          (c) =>
            c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            c.industry?.toLowerCase().includes(searchQuery.toLowerCase()),
        ),
      );
    } else {
      setFilteredCompetitors(competitors);
    }
  }, [searchQuery, competitors]);

  const loadCompetitors = async () => {
    try {
      const { data, error } = await supabase
        .from("competitors")
        .select("*")
        .eq("user_id", user?.id)
        .eq("is_active", true)
        .order("name");

      if (error) throw error;
      setCompetitors(data || []);
    } catch (error) {
      console.error("Error loading competitors:", error);
      v2Toast.error({ title: "Failed to load competitors" });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase
        .from("competitors")
        .update({ is_active: false })
        .eq("id", id);

      if (error) throw error;

      v2Toast.success({ title: "Competitor deleted" });
      loadCompetitors();
    } catch (error) {
      console.error("Error deleting competitor:", error);
      v2Toast.error({ title: "Failed to delete competitor" });
    }
    setDeleteConfirm(null);
  };

  const formatRelativeDate = (date: string) => {
    if (!date) return "Never";
    const now = new Date();
    const then = new Date(date);
    const diffDays = Math.floor(
      (now.getTime() - then.getTime()) / (1000 * 60 * 60 * 24),
    );

    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    return then.toLocaleDateString();
  };

  if (loading) {
    return <V2LoadingState />;
  }

  return (
    <div className="container mx-auto max-w-7xl p-6">
      {fromSetup && (
        <Card className="mb-6 border-primary bg-primary/10 p-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="mb-1 font-semibold">
                📧 Completing Email Coaching Setup
              </h3>
              <p className="text-sm text-muted-foreground">
                Add at least 2 competitors, then return to setup to continue
              </p>
            </div>
            <Button onClick={() => navigate("/v2/my-emails/setup")}>
              Back to Setup
            </Button>
          </div>
        </Card>
      )}

      <V2PageHeader
        title="Competitors"
        breadcrumbs={[
          {
            label: "Competitor Intelligence",
            to: "/v2/competitor-intelligence",
          },
          { label: "Competitors" },
        ]}
        actions={
          <Button
            onClick={() => {
              setEditingCompetitor(null);
              setIsAddModalOpen(true);
            }}
          >
            <Plus className="mr-2 h-4 w-4" aria-hidden />
            Add New
          </Button>
        }
      />

      <div className="mb-6">
        <V2CompetitorLeaderboard />
      </div>

      <div className="mb-6">
        <div className="relative">
          <Search
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            placeholder="Search competitors..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      <div className="space-y-4">
        {filteredCompetitors.map((competitor) => (
          <Card key={competitor.id} className="p-6">
            <div className="flex items-start justify-between">
              <div
                className="flex-1 cursor-pointer"
                onClick={() =>
                  navigate(
                    `/v2/competitor-intelligence/competitors/${competitor.id}`,
                  )
                }
              >
                <h3 className="mb-1 text-xl font-semibold">{competitor.name}</h3>
                {competitor.industry && (
                  <p className="mb-2 text-sm text-muted-foreground">
                    Industry: {competitor.industry}
                  </p>
                )}
                <div className="flex gap-4 text-sm">
                  <span>
                    <span className="font-medium">
                      {competitor.total_emails}
                    </span>{" "}
                    emails
                  </span>
                  <span>•</span>
                  <span>
                    Last: {formatRelativeDate(competitor.last_email_date)}
                  </span>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    navigate(
                      `/v2/competitor-intelligence/competitors/${competitor.id}`,
                    )
                  }
                >
                  View Profile
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Edit competitor"
                  onClick={() => {
                    setEditingCompetitor(competitor);
                    setIsAddModalOpen(true);
                  }}
                >
                  <Edit className="h-4 w-4" aria-hidden />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Delete competitor"
                  onClick={() => setDeleteConfirm(competitor.id)}
                >
                  <Trash2 className="h-4 w-4 text-destructive" aria-hidden />
                </Button>
              </div>
            </div>
          </Card>
        ))}

        {filteredCompetitors.length === 0 && (
          <V2EmptyState
            title="No competitors found"
            description="Add a competitor to start tracking their email campaigns."
            action={
              <Button
                onClick={() => {
                  setEditingCompetitor(null);
                  setIsAddModalOpen(true);
                }}
              >
                <Plus className="mr-2 h-4 w-4" aria-hidden />
                Add New
              </Button>
            }
          />
        )}
      </div>

      <V2AddCompetitorModal
        open={isAddModalOpen}
        onOpenChange={setIsAddModalOpen}
        competitor={editingCompetitor}
        onSuccess={loadCompetitors}
      />

      <AlertDialog
        open={!!deleteConfirm}
        onOpenChange={() => setDeleteConfirm(null)}
      >
        <AlertDialogContent
          className={cn("v2-theme", isDark && "dark")}
          style={{ zoom: scale }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Delete competitor?</AlertDialogTitle>
            <AlertDialogDescription>
              This will also permanently remove all associated emails and
              analysis. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteConfirm && handleDelete(deleteConfirm)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function V2Competitors() {
  return (
    <V2Layout>
      <V2CompetitorsContent />
    </V2Layout>
  );
}
