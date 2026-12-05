import { useEffect, useState } from "react";
import {
  Gift,
  Copy,
  Check,
  Send,
  Link2,
  Save,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useUserProfile } from "@/hooks/useUserProfile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import V2Layout from "@/components/v2/V2Layout";
import V2PageHeader from "@/components/v2/V2PageHeader";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 port of src/pages/Invites.tsx (referral / invites).
 * Strict behavior parity: same `invite_codes`, `invite_requests`, and
 * `profiles` queries/mutations with identical payloads, same invite code
 * generator, same clipboard share URL, same affiliate-link validation, and
 * equivalent query invalidations. Reward logic untouched.
 * Restyled with shadcn primitives + v2 semantic tokens.
 * v1 file is left untouched.
 */

export default function V2Invites() {
  return (
    <V2Layout>
      <V2InvitesContent />
    </V2Layout>
  );
}

function V2InvitesContent() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [requestMessage, setRequestMessage] = useState("");
  const [affiliateLink, setAffiliateLink] = useState("");

  const { data: profile } = useUserProfile();

  // Sync affiliate link state with profile data (parity with v1)
  useEffect(() => {
    if (profile?.affiliate_link) {
      setAffiliateLink(profile.affiliate_link);
    } else if (profile && !profile.affiliate_link) {
      setAffiliateLink("");
    }
  }, [profile?.affiliate_link]);

  const { data: myCodes } = useQuery({
    queryKey: ["my-invite-codes", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("invite_codes")
        .select("*")
        .eq("created_by", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const { data: myRequests } = useQuery({
    queryKey: ["my-invite-requests", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("invite_requests")
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const generateInviteCode = () => {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let code = "";
    for (let i = 0; i < 8; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  };

  const createCodeMutation = useMutation({
    mutationFn: async () => {
      // Pro and Beast members have unlimited invites, basic members need available invites
      if (
        !profile?.is_elite &&
        !profile?.is_beast &&
        (!profile || profile.available_invites <= 0)
      ) {
        throw new Error("No invites available");
      }
      const code = generateInviteCode();
      const { error } = await supabase.from("invite_codes").insert({
        code,
        created_by: user!.id,
        membership_tier: "basic", // Pro members can only create basic codes
      });
      if (error) throw error;
      return code;
    },
    onSuccess: (code) => {
      queryClient.invalidateQueries({ queryKey: ["my-invite-codes"] });
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      v2Toast.success({ title: `Invite code created: ${code}` });
    },
    onError: (error: Error) => {
      v2Toast.error({ title: error.message || "Failed to create invite code" });
    },
  });

  const requestMoreMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("invite_requests").insert({
        user_id: user!.id,
        message: requestMessage,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-invite-requests"] });
      v2Toast.success({ title: "Request submitted! We'll review it shortly." });
      setRequestMessage("");
    },
    onError: () => {
      v2Toast.error({ title: "Failed to submit request" });
    },
  });

  const saveAffiliateLinkMutation = useMutation({
    mutationFn: async (link: string) => {
      const REQUIRED_BASE =
        "https://go.aiforbusiness.com/revven-summit-register";

      if (link) {
        // Validate URL structure
        try {
          new URL(link);
        } catch {
          throw new Error("Please enter a valid URL starting with https://");
        }

        // Check if it starts with the required base
        if (!link.startsWith(REQUIRED_BASE)) {
          throw new Error(`Affiliate link must start with: ${REQUIRED_BASE}`);
        }

        // Require affiliate parameter (must have query params beyond just ?ref=revven)
        const urlObj = new URL(link);
        const params = new URLSearchParams(urlObj.search);

        // Check if there are any parameters besides 'ref'
        const hasAffiliateParam = Array.from(params.keys()).some(
          (key) => key !== "ref",
        );

        if (!hasAffiliateParam) {
          throw new Error(
            "Please include your unique affiliate tracking parameter (e.g., ?_go=yourcode)",
          );
        }

        // Check length
        if (link.length > 500) {
          throw new Error("URL is too long (max 500 characters)");
        }

        const { error } = await supabase
          .from("profiles")
          .update({ affiliate_link: link })
          .eq("id", user!.id);

        if (error) throw error;
      } else {
        // If empty, clear the affiliate link
        const { error } = await supabase
          .from("profiles")
          .update({ affiliate_link: null })
          .eq("id", user!.id);

        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      v2Toast.success({ title: "Affiliate link saved successfully!" });
    },
    onError: (error: Error) => {
      v2Toast.error({ title: error.message || "Failed to save affiliate link" });
    },
  });

  const copyToClipboard = (code: string) => {
    const shareUrl = `${window.location.origin}/?code=${encodeURIComponent(code)}`;
    navigator.clipboard.writeText(shareUrl);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
    v2Toast.success({ title: "Invite link copied to clipboard!" });
  };

  const isUnlimited = profile?.is_elite || profile?.is_beast;

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-10">
      <V2PageHeader
        title="Your Exclusive Invites"
        description="Share the magic of Revven with your inner circle"
      />

      {isUnlimited && (
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Link2 className="h-5 w-5 text-primary" aria-hidden />
              AI For Business Summit - Affiliate Link
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Add your personal affiliate link for the AI For Business Summit.
              Your link must start with
              https://go.aiforbusiness.com/revven-summit-register and include
              your unique affiliate tracking parameter (e.g., ?_go=yourcode).
            </p>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="affiliate-link">
                  Your Affiliate Link (Optional)
                </Label>
                <Input
                  id="affiliate-link"
                  type="url"
                  value={affiliateLink}
                  onChange={(e) => setAffiliateLink(e.target.value)}
                  placeholder="https://go.aiforbusiness.com/revven-summit-register?_go=yourcode"
                />
                <p className="text-xs text-muted-foreground">
                  Must include your unique affiliate parameter like
                  ?_go=yourcode.
                </p>
              </div>
              <Button
                onClick={() => saveAffiliateLinkMutation.mutate(affiliateLink)}
                disabled={saveAffiliateLinkMutation.isPending}
                className="w-full gap-2"
              >
                <Save className="h-4 w-4" aria-hidden />
                Save Affiliate Link
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="mb-8 grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Gift className="h-5 w-5 text-primary" aria-hidden />
              Available Invites
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="py-4 text-center">
              <div className="mb-2 text-6xl font-bold text-primary">
                {isUnlimited ? "∞" : profile?.available_invites || 0}
              </div>
              <p className="mb-4 text-sm text-muted-foreground">
                {isUnlimited
                  ? "Unlimited invites to share"
                  : "Invites ready to share"}
              </p>
              <Button
                onClick={() => createCodeMutation.mutate()}
                disabled={createCodeMutation.isPending}
                className="w-full"
              >
                Generate Invite Code
              </Button>
            </div>
          </CardContent>
        </Card>

        {!profile?.is_elite && !profile?.is_beast && (
          <Card>
            <CardHeader>
              <CardTitle>Request More Invites</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="message">
                    Why do you need more invites?
                  </Label>
                  <Textarea
                    id="message"
                    value={requestMessage}
                    onChange={(e) => setRequestMessage(e.target.value)}
                    placeholder="Tell us why you'd like more invites..."
                    className="min-h-[100px]"
                  />
                </div>
                <Button
                  onClick={() => requestMoreMutation.mutate()}
                  disabled={
                    requestMoreMutation.isPending || !requestMessage.trim()
                  }
                  className="w-full gap-2"
                >
                  <Send className="h-4 w-4" aria-hidden />
                  Request More Invites
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Your Invite Codes</CardTitle>
          <p className="text-sm text-muted-foreground">
            Share these codes with people you trust
          </p>
        </CardHeader>
        <CardContent>
          {!myCodes?.length ? (
            <p className="py-8 text-center text-muted-foreground">
              No invite codes yet. Generate one above!
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Uses</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {myCodes.map((invite: any) => (
                    <TableRow key={invite.id}>
                      <TableCell className="font-mono font-bold text-primary">
                        {invite.code}
                      </TableCell>
                      <TableCell>
                        {invite.use_count >= invite.max_uses ? (
                          <span className="rounded-full bg-muted px-2 py-1 text-xs text-muted-foreground">
                            Used
                          </span>
                        ) : invite.is_active ? (
                          <span className="rounded-full bg-primary/20 px-2 py-1 text-xs text-primary">
                            Active
                          </span>
                        ) : (
                          <span className="rounded-full bg-destructive/20 px-2 py-1 text-xs text-destructive">
                            Inactive
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        {invite.use_count} / {invite.max_uses}
                      </TableCell>
                      <TableCell>
                        {new Date(invite.created_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => copyToClipboard(invite.code)}
                          className="gap-2"
                          aria-label={`Copy invite link for code ${invite.code}`}
                        >
                          {copiedCode === invite.code ? (
                            <>
                              <Check className="h-3 w-3" aria-hidden />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" aria-hidden />
                              Copy
                            </>
                          )}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Your Requests</CardTitle>
        </CardHeader>
        <CardContent>
          {!myRequests?.length ? (
            <p className="py-8 text-center text-muted-foreground">
              No requests yet
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Message</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {myRequests.map((request: any) => (
                    <TableRow key={request.id}>
                      <TableCell>{request.message || "—"}</TableCell>
                      <TableCell>
                        <span
                          className={cn(
                            "rounded-full px-2 py-1 text-xs",
                            request.status === "approved"
                              ? "bg-primary/20 text-primary"
                              : request.status === "rejected"
                                ? "bg-destructive/20 text-destructive"
                                : "bg-muted text-muted-foreground",
                          )}
                        >
                          {request.status}
                        </span>
                      </TableCell>
                      <TableCell>
                        {new Date(request.created_at).toLocaleDateString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
