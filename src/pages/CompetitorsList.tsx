import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Plus, Search, SearchX, Edit, Trash2, ArrowLeft, Mail, Clock, Radar } from "lucide-react";
import { toast } from "sonner";
import { AddCompetitorModal } from "@/components/competitor-intelligence/AddCompetitorModal";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { CompetitorLeaderboard } from "@/components/competitor-intelligence/CompetitorLeaderboard";
import { useV2PortalClass } from "@/hooks/v2-theme";
import { useCompetitorBasePath } from "@/components/competitor-intelligence/basePath";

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

export default function CompetitorsList() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const competitorBase = useCompetitorBasePath();
  const portalClass = useV2PortalClass();
  const [competitors, setCompetitors] = useState<Competitor[]>([]);
  const [filteredCompetitors, setFilteredCompetitors] = useState<Competitor[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingCompetitor, setEditingCompetitor] = useState<Competitor | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Check if coming from setup flow
  const fromSetup = new URLSearchParams(window.location.search).get('from') === 'setup';

  useEffect(() => {
    if (user) {
      loadCompetitors();
    }
  }, [user]);

  useEffect(() => {
    if (searchQuery) {
      setFilteredCompetitors(
        competitors.filter((c) =>
          c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          c.industry?.toLowerCase().includes(searchQuery.toLowerCase())
        )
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
      toast.error("Failed to load competitors");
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

      toast.success("Competitor deleted");
      loadCompetitors();
    } catch (error) {
      console.error("Error deleting competitor:", error);
      toast.error("Failed to delete competitor");
    }
    setDeleteConfirm(null);
  };

  const formatRelativeDate = (date: string) => {
    if (!date) return "No emails yet";
    const now = new Date();
    const then = new Date(date);
    const diffDays = Math.floor((now.getTime() - then.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
    return then.toLocaleDateString();
  };

  const openAdd = () => {
    setEditingCompetitor(null);
    setIsAddModalOpen(true);
  };

  if (loading) {
    return (
      <div
        className="flex items-center justify-center py-24"
        role="status"
        aria-label="Loading competitors"
      >
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  const hasCompetitors = competitors.length > 0;

  return (
    <div className="space-y-8">
      {fromSetup && (
        <Card className="border-primary/50 bg-primary/5 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div>
                <h3 className="font-semibold text-foreground">Finish your email coaching setup</h3>
                <p className="text-sm text-muted-foreground">
                  Add at least 2 competitors, then head back to continue.
                </p>
              </div>
            </div>
            <Button className="w-full shrink-0 sm:w-auto" onClick={() => navigate('/my-emails/setup')}>
              Back to setup
            </Button>
          </div>
        </Card>
      )}

      <Button
        variant="ghost"
        size="sm"
        className="-ml-2 h-8 gap-1.5 text-muted-foreground"
        onClick={() => navigate(fromSetup ? "/my-emails/setup" : competitorBase)}
      >
        <ArrowLeft className="h-4 w-4" />
        {fromSetup ? "Back to setup" : "Back to dashboard"}
      </Button>

      {!hasCompetitors ? (
        <Card className="flex flex-col items-center px-6 py-16 text-center">
          <span className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Radar className="h-8 w-8" />
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Track your first competitor
          </h1>
          <p className="mt-2 max-w-md text-muted-foreground">
            Add a competitor to start capturing their emails and analyzing their subject
            lines, cadence, and campaigns — all in one place.
          </p>
          <Button size="lg" className="mt-6" onClick={openAdd}>
            <Plus className="mr-2 h-4 w-4" />
            Add your first competitor
          </Button>
        </Card>
      ) : (
        <>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Competitors</h1>
                <p className="text-sm text-muted-foreground">
                  {competitors.length} {competitors.length === 1 ? "competitor" : "competitors"} tracked
                </p>
              </div>
              <Button className="w-full sm:w-auto" onClick={openAdd}>
                <Plus className="mr-2 h-4 w-4" />
                Add competitor
              </Button>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by name or industry..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          {filteredCompetitors.length === 0 ? (
            <Card className="flex flex-col items-center px-6 py-12 text-center">
              <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                <SearchX className="h-6 w-6" />
              </span>
              <p className="font-medium text-foreground">No competitors match "{searchQuery}"</p>
              <p className="mt-1 text-sm text-muted-foreground">Try a different name or industry.</p>
              <Button variant="outline" className="mt-4" onClick={() => setSearchQuery("")}>
                Clear search
              </Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredCompetitors.map((competitor) => {
                const openProfile = () =>
                  navigate(`${competitorBase}/competitors/${competitor.id}`);
                return (
                  <Card
                    key={competitor.id}
                    role="button"
                    tabIndex={0}
                    onClick={openProfile}
                    onKeyDown={(e) => {
                      // Only activate when the card itself is focused, so
                      // Enter/Space on the nested Edit/Delete buttons runs
                      // those actions instead of navigating to the profile.
                      if (
                        e.target === e.currentTarget &&
                        (e.key === "Enter" || e.key === " ")
                      ) {
                        e.preventDefault();
                        openProfile();
                      }
                    }}
                    className="group cursor-pointer p-5 transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate font-semibold text-foreground">{competitor.name}</h3>
                        {competitor.industry && (
                          <p className="mt-0.5 truncate text-xs text-muted-foreground">
                            {competitor.industry}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          aria-label={`Edit ${competitor.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingCompetitor(competitor);
                            setIsAddModalOpen(true);
                          }}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          aria-label={`Delete ${competitor.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteConfirm(competitor.id);
                          }}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <Mail className="h-4 w-4" />
                        <span className="font-medium text-foreground">{competitor.total_emails ?? 0}</span>
                        emails
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <Clock className="h-4 w-4" />
                        {formatRelativeDate(competitor.last_email_date)}
                      </span>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          <CompetitorLeaderboard />
        </>
      )}

      <AddCompetitorModal
        open={isAddModalOpen}
        onOpenChange={setIsAddModalOpen}
        competitor={editingCompetitor}
        onSuccess={loadCompetitors}
      />

      <AlertDialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <AlertDialogContent className={portalClass}>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Competitor</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this competitor? This will also remove all associated emails and analysis.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteConfirm && handleDelete(deleteConfirm)}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
