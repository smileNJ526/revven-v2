import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, XCircle, Download, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2LoadingState } from "@/components/v2/states/V2States";

/**
 * v2 port of src/components/landing-page-studio/LeadsSubmissionsTable.tsx.
 * Same `form_submissions` query (+joins), `send-lead-magnet` resend,
 * CSV export, and query key `['form-submissions', userId]`. Restyle only:
 * sonner -> v2Toast; spinner -> V2LoadingState.
 */

interface V2LeadsSubmissionsTableProps {
  userId?: string;
}

export function V2LeadsSubmissionsTable({
  userId,
}: V2LeadsSubmissionsTableProps) {
  const {
    data: submissions,
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ["form-submissions", userId],
    queryFn: async () => {
      if (!userId) return [];

      const { data, error } = await supabase
        .from("form_submissions")
        .select(
          `
          *,
          landing_page:landing_page_projects(business_name, template_id),
          lead_magnet:lead_magnet_projects(title, pdf_url)
        `,
        )
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!userId,
  });

  const resendEmail = async (
    submissionId: string,
    email: string,
    firstName: string,
  ) => {
    try {
      v2Toast({ title: "Resending email..." });
      await supabase.functions.invoke("send-lead-magnet", {
        body: { submissionId, email, firstName },
      });
      v2Toast.success({ title: "Email resent successfully!" });
      refetch();
    } catch (error) {
      console.error("Failed to resend email:", error);
      v2Toast.error({ title: "Failed to resend email" });
    }
  };

  const exportToCSV = () => {
    if (!submissions || submissions.length === 0) {
      v2Toast.error({ title: "No submissions to export" });
      return;
    }

    const headers = [
      "Email",
      "First Name",
      "Last Name",
      "Phone",
      "Company",
      "Landing Page",
      "Lead Magnet Sent",
      "Date",
    ];
    const rows = submissions.map((sub) => [
      sub.email,
      sub.first_name || "",
      sub.last_name || "",
      sub.phone || "",
      sub.company || "",
      sub.landing_page?.business_name || "",
      sub.lead_magnet_sent ? "Yes" : "No",
      new Date(sub.created_at).toLocaleDateString(),
    ]);

    const csv = [headers, ...rows].map((row) => row.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `leads-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    v2Toast.success({ title: "CSV exported!" });
  };

  if (isLoading) {
    return (
      <Card className="p-6">
        <V2LoadingState message="Loading submissions..." />
      </Card>
    );
  }

  return (
    <Card className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="mb-2 text-2xl font-bold">Form Submissions</h2>
          <div className="flex gap-4 text-sm">
            <div>
              Total Leads:{" "}
              <span className="font-semibold">{submissions?.length || 0}</span>
            </div>
            <div>
              Emails Sent:{" "}
              <span className="font-semibold">
                {submissions?.filter((s) => s.lead_magnet_sent).length || 0}
              </span>
            </div>
            <div>
              This Week:{" "}
              <span className="font-semibold">
                {submissions?.filter((s) => {
                  const weekAgo = new Date();
                  weekAgo.setDate(weekAgo.getDate() - 7);
                  return new Date(s.created_at) > weekAgo;
                }).length || 0}
              </span>
            </div>
          </div>
        </div>
        <Button onClick={exportToCSV} variant="outline" size="sm">
          <Download className="mr-2 h-4 w-4" />
          Export CSV
        </Button>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Email</TableHead>
            <TableHead>Name</TableHead>
            <TableHead>Landing Page</TableHead>
            <TableHead>Lead Magnet</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Date</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {submissions?.map((submission) => (
            <TableRow key={submission.id}>
              <TableCell className="font-medium">{submission.email}</TableCell>
              <TableCell>
                {[submission.first_name, submission.last_name]
                  .filter(Boolean)
                  .join(" ") || "-"}
              </TableCell>
              <TableCell>
                <span className="text-sm">
                  {submission.landing_page?.business_name || "Unknown"}
                </span>
              </TableCell>
              <TableCell>
                {submission.lead_magnet ? (
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="text-xs">
                      {submission.lead_magnet.title.substring(0, 30)}...
                    </Badge>
                  </div>
                ) : (
                  <span className="text-sm text-muted-foreground">
                    No lead magnet
                  </span>
                )}
              </TableCell>
              <TableCell>
                {submission.lead_magnet_sent ? (
                  <Badge variant="default" className="gap-1">
                    <CheckCircle className="h-3 w-3" />
                    Sent
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="gap-1">
                    <XCircle className="h-3 w-3" />
                    Pending
                  </Badge>
                )}
              </TableCell>
              <TableCell>
                <span className="text-sm">
                  {new Date(submission.created_at).toLocaleDateString()}
                </span>
              </TableCell>
              <TableCell className="text-right">
                {submission.lead_magnet && !submission.lead_magnet_sent && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      resendEmail(
                        submission.id,
                        submission.email,
                        submission.first_name || "",
                      )
                    }
                    aria-label="Resend lead magnet email"
                  >
                    <Mail className="h-4 w-4" />
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {!submissions ||
        (submissions.length === 0 && (
          <div className="py-12 text-center text-muted-foreground">
            No form submissions yet. Share your landing pages to start capturing
            leads!
          </div>
        ))}
    </Card>
  );
}
