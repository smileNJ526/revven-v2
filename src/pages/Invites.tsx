import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useUserProfile } from "@/hooks/useUserProfile";
import { toast } from "sonner";
import { Gift, Copy, Check, Send, Link2, Save } from "lucide-react";

export default function Invites() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [requestMessage, setRequestMessage] = useState("");
  const [affiliateLink, setAffiliateLink] = useState("");

  const { data: profile } = useUserProfile();

  // Sync affiliate link state with profile data
  useEffect(() => {
    console.log("Profile affiliate_link changed:", profile?.affiliate_link);
    if (profile?.affiliate_link) {
      console.log("Setting affiliate link to:", profile.affiliate_link);
      setAffiliateLink(profile.affiliate_link);
    } else if (profile && !profile.affiliate_link) {
      console.log("Clearing affiliate link");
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
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 8; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  };

  const createCodeMutation = useMutation({
    mutationFn: async () => {
      // Pro and Beast members have unlimited invites, basic members need available invites
      if (!profile?.is_elite && !profile?.is_beast && (!profile || profile.available_invites <= 0)) {
        throw new Error("No invites available");
      }
      const code = generateInviteCode();
      const { error } = await supabase.from("invite_codes").insert({
        code,
        created_by: user!.id,
        membership_tier: 'basic', // Pro members can only create basic codes
      });
      if (error) throw error;
      return code;
    },
    onSuccess: (code) => {
      queryClient.invalidateQueries({ queryKey: ["my-invite-codes"] });
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      toast.success(`Invite code created: ${code}`);
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to create invite code");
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
      toast.success("Request submitted! We'll review it shortly.");
      setRequestMessage("");
    },
    onError: () => {
      toast.error("Failed to submit request");
    },
  });

  const saveAffiliateLinkMutation = useMutation({
    mutationFn: async (link: string) => {
      const REQUIRED_BASE = "https://go.aiforbusiness.com/revven-summit-register";
      
      if (link) {
        // Validate URL structure
        let url;
        try {
          url = new URL(link);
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
        const hasAffiliateParam = Array.from(params.keys()).some(key => key !== 'ref');
        
        if (!hasAffiliateParam) {
          throw new Error("Please include your unique affiliate tracking parameter (e.g., ?_go=yourcode)");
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
      toast.success("Affiliate link saved successfully!");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to save affiliate link");
    },
  });

  const copyToClipboard = (code: string) => {
    const shareUrl = `${window.location.origin}/?code=${encodeURIComponent(code)}`;
    navigator.clipboard.writeText(shareUrl);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
    toast.success("Invite link copied to clipboard!");
  };

  return (
    <div className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="mb-8">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent mb-2">Your Exclusive Invites</h1>
          <p className="text-muted-foreground">
            Share the magic of Revven with your inner circle
          </p>
        </div>

        {(profile?.is_elite || profile?.is_beast) && (
          <Card className="glass-card border-primary/30 mb-8">
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Link2 className="h-5 w-5 text-primary" />
                  AI For Business Summit - Affiliate Link
                </CardTitle>
              <p className="text-sm text-muted-foreground">
                Add your personal affiliate link for the AI For Business Summit. Your link must start with https://go.aiforbusiness.com/revven-summit-register 
                and include your unique affiliate tracking parameter (e.g., ?_go=yourcode).
              </p>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="affiliate-link">Your Affiliate Link (Optional)</Label>
                  <Input
                    id="affiliate-link"
                    type="url"
                    value={affiliateLink}
                    onChange={(e) => setAffiliateLink(e.target.value)}
                    placeholder="https://go.aiforbusiness.com/revven-summit-register?_go=yourcode"
                    className="input-glow"
                  />
                  <p className="text-xs text-muted-foreground">
                    Must include your unique affiliate parameter like ?_go=yourcode.
                  </p>
                </div>
                <Button
                  onClick={() => saveAffiliateLinkMutation.mutate(affiliateLink)}
                  disabled={saveAffiliateLinkMutation.isPending}
                  className="btn-glow w-full gap-2"
                >
                  <Save className="h-4 w-4" />
                  Save Affiliate Link
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="grid gap-6 md:grid-cols-2 mb-8">
          <Card className="glass-card border-primary/30">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Gift className="h-5 w-5 text-primary" />
                Available Invites
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center py-4">
                <div className="text-6xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent mb-2">
                  {(profile?.is_elite || profile?.is_beast) ? '∞' : (profile?.available_invites || 0)}
                </div>
                <p className="text-sm text-muted-foreground mb-4">
                  {(profile?.is_elite || profile?.is_beast) ? 'Unlimited invites to share' : 'Invites ready to share'}
                </p>
                <Button
                  onClick={() => createCodeMutation.mutate()}
                  disabled={createCodeMutation.isPending}
                  className="btn-glow w-full"
                >
                  Generate Invite Code
                </Button>
              </div>
            </CardContent>
          </Card>

          {!profile?.is_elite && !profile?.is_beast && (
            <Card className="glass-card border-primary/30">
              <CardHeader>
                <CardTitle>Request More Invites</CardTitle>
              </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="message">Why do you need more invites?</Label>
                  <Textarea
                    id="message"
                    value={requestMessage}
                    onChange={(e) => setRequestMessage(e.target.value)}
                    placeholder="Tell us why you'd like more invites..."
                    className="input-glow min-h-[100px]"
                  />
                </div>
                <Button
                  onClick={() => requestMoreMutation.mutate()}
                  disabled={requestMoreMutation.isPending || !requestMessage.trim()}
                  className="btn-glow w-full gap-2"
                >
                  <Send className="h-4 w-4" />
                  Request More Invites
                </Button>
              </div>
            </CardContent>
          </Card>
          )}
        </div>

        <Card className="glass-card border-white/20 mb-8">
          <CardHeader>
            <CardTitle>Your Invite Codes</CardTitle>
            <p className="text-sm text-muted-foreground">
              Share these codes with people you trust
            </p>
          </CardHeader>
          <CardContent>
            {!myCodes?.length ? (
              <p className="text-center text-muted-foreground py-8">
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
                            <span className="text-xs px-2 py-1 rounded-full bg-muted text-muted-foreground">
                              Used
                            </span>
                          ) : invite.is_active ? (
                            <span className="text-xs px-2 py-1 rounded-full bg-primary/20 text-primary">
                              Active
                            </span>
                          ) : (
                            <span className="text-xs px-2 py-1 rounded-full bg-destructive/20 text-destructive">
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
                          >
                            {copiedCode === invite.code ? (
                              <>
                                <Check className="h-3 w-3" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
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

        <Card className="glass-card border-white/20">
          <CardHeader>
            <CardTitle>Your Requests</CardTitle>
          </CardHeader>
          <CardContent>
            {!myRequests?.length ? (
              <p className="text-center text-muted-foreground py-8">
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
                          <span className={`text-xs px-2 py-1 rounded-full ${
                            request.status === 'approved' 
                              ? 'bg-primary/20 text-primary'
                              : request.status === 'rejected'
                              ? 'bg-destructive/20 text-destructive'
                              : 'bg-muted text-muted-foreground'
                          }`}>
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
      </div>
    </div>
  );
}
