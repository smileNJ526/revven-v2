import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router";
import { Trash2, Mail, Clock, FileText } from "lucide-react";
import DOMPurify from "dompurify";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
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
import V2Layout, { useV2Shell } from "@/components/v2/V2Layout";
import V2PageHeader from "@/components/v2/V2PageHeader";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2LoadingState, V2ErrorState } from "@/components/v2/states/V2States";
import { V2EmailScoreBar } from "@/components/v2/emails/V2EmailScoreBar";

/**
 * v2 tracked-email detail view. In v1 the "View Comparison & Feedback →" row in
 * MyEmails.tsx is not wired to a route, so there is no v1 page to copy verbatim;
 * this detail view is modelled on the sibling CompetitorEmailDetail.tsx data
 * flow (maybeSingle loads, DOMPurify-sanitized html body, AlertDialog delete)
 * but against the my_emails / my_email_analysis tables (the exact tables/columns
 * MyEmails already reads). Route param name mirrors v1's competitor detail (:id).
 *
 * Data flow (backend OUT OF SCOPE — tables reused):
 *  - my_emails select("*, my_email_analysis(*)").eq("id", id).maybeSingle().
 *  - Delete: my_emails delete().eq("id", id) then navigate back to /v2/my-emails
 *    (behind an AlertDialog — no confirm() involved).
 *  - Score treatments map to v2 tokens (primary / foreground / destructive by
 *    the same >=70 / >=60 thresholds MyEmails uses). cancelledRef guards the
 *    async load on unmount. No polling/realtime in this flow.
 * Restyled with shadcn primitives + v2 semantic tokens only.
 */

interface MyEmailAnalysis {
  id: string;
  overall_score: number | null;
  hook_type: string | null;
  copy_framework: string | null;
  cta_primary: string | null;
  cta_count: number | null;
  offer_detected: boolean | null;
  key_insights: unknown;
  analyzed_at: string | null;
}

interface MyEmail {
  id: string;
  subject_line: string;
  preview_text: string | null;
  send_datetime: string;
  html_body: string | null;
  plain_text_body: string | null;
  word_count: number | null;
  reading_level: number | null;
  email_platform: string | null;
  is_analyzed: boolean | null;
  my_email_analysis: MyEmailAnalysis[];
}

export default function V2EmailDetail() {
  return (
    <V2Layout>
      <V2EmailDetailContent />
    </V2Layout>
  );
}

function V2EmailDetailContent() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { isDark, scale } = useV2Shell();

  const [email, setEmail] = useState<MyEmail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const cancelledRef = useRef(false);

  useEffect(() => {
    cancelledRef.current = false;
    if (id) loadEmailData();
    return () => {
      cancelledRef.current = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const loadEmailData = async () => {
    setLoading(true);
    setNotFound(false);
    try {
      const { data, error } = await supabase
        .from("my_emails")
        .select("*, my_email_analysis(*)")
        .eq("id", id)
        .maybeSingle();

      if (error) throw error;

      if (cancelledRef.current) return;

      if (!data) {
        setNotFound(true);
        return;
      }

      setEmail(data as unknown as MyEmail);
    } catch (err) {
      console.error("Error loading email:", err);
      if (cancelledRef.current) return;
      v2Toast.error({ title: "Failed to load email" });
      setNotFound(true);
    } finally {
      if (!cancelledRef.current) setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!email?.id) return;
    setDeleting(true);
    try {
      const { error } = await supabase
        .from("my_emails")
        .delete()
        .eq("id", email.id);

      if (error) throw error;

      v2Toast.success({ title: "Email deleted" });
      navigate("/v2/my-emails");
    } catch (err) {
      console.error("Error deleting email:", err);
      v2Toast.error({ title: "Failed to delete email" });
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  const portalClass = cn("v2-theme", isDark && "dark");

  if (loading) {
    return (
      <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
        <V2LoadingState message="Loading email…" />
      </main>
    );
  }

  if (notFound || !email) {
    return (
      <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
        <V2ErrorState
          title="Email not found"
          description="This tracked email doesn't exist or you don't have access to it."
          onRetry={() => navigate("/v2/my-emails")}
          retryLabel="Back to My Emails"
        />
      </main>
    );
  }

  const analysis = email.my_email_analysis?.[0];
  const score = analysis?.overall_score ?? 0;
  const scoreColor =
    score >= 70
      ? "text-primary"
      : score >= 60
        ? "text-foreground"
        : "text-destructive";
  const sanitizedBody = DOMPurify.sanitize(
    email.html_body || email.plain_text_body || "",
    { USE_PROFILES: { html: true } },
  );

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
      {/* Header / actions */}
      <V2PageHeader
        title="Email detail"
        breadcrumbs={[
          { label: "My Emails", to: "/v2/my-emails" },
          { label: email.subject_line || "Email" },
        ]}
        actions={
          <Button
            variant="outline"
            onClick={() => setConfirmDelete(true)}
            className="gap-2 text-destructive"
            aria-label="Delete this email"
          >
            <Trash2 className="h-4 w-4" aria-hidden />
            Delete
          </Button>
        }
      />

      {/* Summary */}
      <Card className="mb-6 p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {email.subject_line}
            </h2>
            {email.preview_text && (
              <p className="mt-2 text-muted-foreground">{email.preview_text}</p>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4" aria-hidden />
                {new Date(email.send_datetime).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
              {email.email_platform && (
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-4 w-4" aria-hidden />
                  {email.email_platform}
                </span>
              )}
              {typeof email.word_count === "number" && (
                <span className="inline-flex items-center gap-1.5">
                  <FileText className="h-4 w-4" aria-hidden />
                  {email.word_count} words
                </span>
              )}
            </div>
          </div>
          <div className="text-right">
            {email.is_analyzed && analysis ? (
              <>
                <p className={`text-3xl font-bold ${scoreColor}`}>
                  {score}/100
                </p>
                {score < 60 && (
                  <Badge variant="destructive">Needs Work</Badge>
                )}
                {score >= 60 && score < 70 && (
                  <Badge variant="secondary">OK</Badge>
                )}
                {score >= 70 && <Badge>Good</Badge>}
              </>
            ) : (
              <Badge variant="secondary">Awaiting analysis</Badge>
            )}
          </div>
        </div>
      </Card>

      {/* Analysis */}
      {email.is_analyzed && analysis ? (
        <Card className="mb-6 p-6 sm:p-8">
          <h2 className="mb-6 text-xl font-bold">Comparison &amp; Feedback</h2>

          <div className="mb-6 space-y-4">
            <V2EmailScoreBar label="Overall score" score={score} />
            <div>
              <div className="mb-1 flex justify-between text-sm">
                <span>Competitor benchmark (avg)</span>
                <span className="text-muted-foreground">84/100</span>
              </div>
              <Progress value={84} className="h-2" />
            </div>
          </div>

          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {analysis.hook_type && (
              <div className="rounded-lg border border-border p-4">
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  Hook type
                </dt>
                <dd className="mt-1 font-medium">{analysis.hook_type}</dd>
              </div>
            )}
            {analysis.copy_framework && (
              <div className="rounded-lg border border-border p-4">
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  Copy framework
                </dt>
                <dd className="mt-1 font-medium">{analysis.copy_framework}</dd>
              </div>
            )}
            {analysis.cta_primary && (
              <div className="rounded-lg border border-border p-4">
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  Primary CTA
                </dt>
                <dd className="mt-1 font-medium">{analysis.cta_primary}</dd>
              </div>
            )}
            {typeof analysis.cta_count === "number" && (
              <div className="rounded-lg border border-border p-4">
                <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                  CTA count
                </dt>
                <dd className="mt-1 font-medium">{analysis.cta_count}</dd>
              </div>
            )}
            <div className="rounded-lg border border-border p-4">
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                Offer detected
              </dt>
              <dd className="mt-1 font-medium">
                {analysis.offer_detected ? "Yes" : "No"}
              </dd>
            </div>
          </dl>
        </Card>
      ) : (
        <Card className="mb-6 p-6 sm:p-8">
          <p className="text-muted-foreground">
            This email hasn't been analyzed yet. Check back here for feedback
            (24hrs).
          </p>
        </Card>
      )}

      {/* Email body */}
      {sanitizedBody && (
        <Card className="p-6 sm:p-8">
          <h2 className="mb-4 text-xl font-bold">Email Content</h2>
          <div
            className="prose prose-sm max-w-none text-foreground dark:prose-invert"
            // eslint-disable-next-line react/no-danger
            dangerouslySetInnerHTML={{ __html: sanitizedBody }}
          />
        </Card>
      )}

      {/* Delete confirmation */}
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent className={portalClass} style={{ zoom: scale }}>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this email?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove this tracked email and its analysis.
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleDelete();
              }}
              disabled={deleting}
            >
              {deleting ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
