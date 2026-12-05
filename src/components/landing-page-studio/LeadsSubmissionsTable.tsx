import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, XCircle, Download, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

interface LeadsSubmissionsTableProps {
  userId?: string;
}

export function LeadsSubmissionsTable({ userId }: LeadsSubmissionsTableProps) {
  const { data: submissions, isLoading, refetch } = useQuery({
    queryKey: ['form-submissions', userId],
    queryFn: async () => {
      if (!userId) return [];
      
      const { data, error } = await supabase
        .from('form_submissions')
        .select(`
          *,
          landing_page:landing_page_projects(business_name, template_id),
          lead_magnet:lead_magnet_projects(title, pdf_url)
        `)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data;
    },
    enabled: !!userId
  });

  const resendEmail = async (submissionId: string, email: string, firstName: string) => {
    try {
      toast.info("Resending email...");
      await supabase.functions.invoke('send-lead-magnet', {
        body: { submissionId, email, firstName }
      });
      toast.success("Email resent successfully!");
      refetch();
    } catch (error) {
      console.error("Failed to resend email:", error);
      toast.error("Failed to resend email");
    }
  };

  const exportToCSV = () => {
    if (!submissions || submissions.length === 0) {
      toast.error("No submissions to export");
      return;
    }

    const headers = ['Email', 'First Name', 'Last Name', 'Phone', 'Company', 'Landing Page', 'Lead Magnet Sent', 'Date'];
    const rows = submissions.map(sub => [
      sub.email,
      sub.first_name || '',
      sub.last_name || '',
      sub.phone || '',
      sub.company || '',
      sub.landing_page?.business_name || '',
      sub.lead_magnet_sent ? 'Yes' : 'No',
      new Date(sub.created_at).toLocaleDateString()
    ]);

    const csv = [headers, ...rows].map(row => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `leads-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    toast.success("CSV exported!");
  };

  if (isLoading) {
    return (
      <Card className="p-6">
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary mx-auto"></div>
          <p className="text-muted-foreground mt-4">Loading submissions...</p>
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold mb-2">Form Submissions</h2>
          <div className="flex gap-4 text-sm">
            <div>Total Leads: <span className="font-semibold">{submissions?.length || 0}</span></div>
            <div>Emails Sent: <span className="font-semibold">{submissions?.filter(s => s.lead_magnet_sent).length || 0}</span></div>
            <div>This Week: <span className="font-semibold">
              {submissions?.filter(s => {
                const weekAgo = new Date();
                weekAgo.setDate(weekAgo.getDate() - 7);
                return new Date(s.created_at) > weekAgo;
              }).length || 0}
            </span></div>
          </div>
        </div>
        <Button onClick={exportToCSV} variant="outline" size="sm">
          <Download className="w-4 h-4 mr-2" />
          Export CSV
        </Button>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Email</TableHead>
            <TableHead className="hidden sm:table-cell">Name</TableHead>
            <TableHead className="hidden lg:table-cell">Landing Page</TableHead>
            <TableHead className="hidden lg:table-cell">Lead Magnet</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="hidden md:table-cell">Date</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {submissions?.map((submission) => (
            <TableRow key={submission.id}>
              <TableCell className="font-medium">{submission.email}</TableCell>
              <TableCell className="hidden sm:table-cell">{[submission.first_name, submission.last_name].filter(Boolean).join(' ') || '-'}</TableCell>
              <TableCell className="hidden lg:table-cell">
                <span className="text-sm">{submission.landing_page?.business_name || 'Unknown'}</span>
              </TableCell>
              <TableCell className="hidden lg:table-cell">
                {submission.lead_magnet ? (
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="text-xs">
                      {submission.lead_magnet.title.substring(0, 30)}...
                    </Badge>
                  </div>
                ) : (
                  <span className="text-muted-foreground text-sm">No lead magnet</span>
                )}
              </TableCell>
              <TableCell>
                {submission.lead_magnet_sent ? (
                  <Badge variant="default" className="gap-1">
                    <CheckCircle className="w-3 h-3" />
                    Sent
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="gap-1">
                    <XCircle className="w-3 h-3" />
                    Pending
                  </Badge>
                )}
              </TableCell>
              <TableCell className="hidden md:table-cell">
                <span className="text-sm">{new Date(submission.created_at).toLocaleDateString()}</span>
              </TableCell>
              <TableCell className="text-right">
                {submission.lead_magnet && !submission.lead_magnet_sent && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => resendEmail(submission.id, submission.email, submission.first_name || '')}
                  >
                    <Mail className="w-4 h-4" />
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {(!submissions || submissions.length === 0) && (
        <div className="text-center py-12 text-muted-foreground">
          No form submissions yet. Share your landing pages to start capturing leads!
        </div>
      )}
    </Card>
  );
}
