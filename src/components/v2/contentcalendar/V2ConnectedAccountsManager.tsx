import { useState, useEffect } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  connectPlatform,
  getConnectedAccounts,
  disconnectPlatform,
  type ConnectedAccount,
} from "@/lib/late-api";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

interface V2ConnectedAccountsManagerProps {
  profileId: string;
  onAccountsUpdated?: (accounts: ConnectedAccount[]) => void;
  portalClass?: string;
  scale?: number;
}

const SUPPORTED_PLATFORMS = [
  { name: "Instagram", icon: "📷" },
  { name: "LinkedIn", icon: "💼" },
  { name: "Facebook", icon: "📘" },
  { name: "Reddit", icon: "🔴" },
  { name: "Bluesky", icon: "☁️" },
];

/**
 * v2 port of src/components/content-calendar/ConnectedAccountsManager.tsx.
 * Same OAuth connect/disconnect flows (popup/new-tab/redirect + polling),
 * BYOK dialog, and Late API calls. sonner -> v2Toast; friendly-errors reused;
 * portals re-themed; raw green statuses tokenized to primary.
 */
export const V2ConnectedAccountsManager = ({
  profileId,
  onAccountsUpdated,
  portalClass,
  scale = 1,
}: V2ConnectedAccountsManagerProps) => {
  const [accounts, setAccounts] = useState<ConnectedAccount[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [connectingPlatform, setConnectingPlatform] = useState<string | null>(
    null,
  );
  const [showByokDialog, setShowByokDialog] = useState(false);
  const [byokPlatform, setByokPlatform] = useState<string>("");
  const [byokCredentials, setByokCredentials] = useState({
    apiKey: "",
    apiSecret: "",
    accessToken: "",
    accessTokenSecret: "",
  });
  const { user } = useAuth();

  const removeAccountOwnership = async (accountId: string) => {
    if (!user) return;
    await supabase
      .from("user_connected_accounts")
      .delete()
      .eq("user_id", user.id)
      .eq("account_id", accountId);
  };

  useEffect(() => {
    if (profileId) {
      loadAccounts();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileId]);

  useEffect(() => {
    const checkOAuthReturn = async () => {
      const justReturned = sessionStorage.getItem("oauth_just_returned");
      if (justReturned && profileId) {
        sessionStorage.removeItem("oauth_just_returned");

        await new Promise((resolve) => setTimeout(resolve, 1000));

        const updatedAccounts = await getConnectedAccounts(profileId);
        setAccounts(updatedAccounts);
        onAccountsUpdated?.(updatedAccounts);

        v2Toast.success({
          title: "Account Connected",
          description: "Your Instagram account has been connected successfully",
        });
      }
    };

    checkOAuthReturn();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileId]);

  const loadAccounts = async () => {
    try {
      setIsLoading(true);
      const fetchedAccounts = await getConnectedAccounts(profileId);
      setAccounts(fetchedAccounts);
      onAccountsUpdated?.(fetchedAccounts);
    } catch (error: any) {
      console.error("Failed to load accounts:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleConnect = async (platform: string) => {
    try {
      setConnectingPlatform(platform);
      const { authUrl } = await connectPlatform(
        platform.toLowerCase(),
        profileId,
      );

      const platformLower = platform.toLowerCase();

      if (platformLower === "threads") {
        localStorage.setItem("oauth_platform", platform);
        localStorage.setItem("oauth_profile_id", profileId);
        localStorage.setItem("oauth_return_url", window.location.pathname);

        window.location.href = authUrl;
        return;
      }

      if (platformLower === "instagram" || platformLower === "reddit") {
        const newTab = window.open(authUrl, "_blank");

        if (!newTab) {
          v2Toast.error({
            title: "Popup Blocked",
            description: "Please allow popups and try again",
          });
          setConnectingPlatform(null);
          return;
        }

        let pollCount = 0;
        const maxPolls = 120;

        const pollTimer = setInterval(async () => {
          pollCount++;

          try {
            const updatedAccounts = await getConnectedAccounts(
              profileId,
              platformLower,
            );
            const wasConnected = updatedAccounts.some(
              (acc) => acc.platform.toLowerCase() === platformLower,
            );

            if (wasConnected) {
              clearInterval(pollTimer);
              setConnectingPlatform(null);
              setAccounts(updatedAccounts);
              onAccountsUpdated?.(updatedAccounts);

              v2Toast.success({
                title: "Account Connected",
                description: `${platform} has been connected successfully`,
              });
            } else if (pollCount >= maxPolls) {
              clearInterval(pollTimer);
              setConnectingPlatform(null);

              v2Toast.error({
                title: "Connection Status Unknown",
                description: `Please refresh the page to see if ${platform} was connected`,
              });
            }
          } catch (error) {
            console.error(`Error polling for ${platform} connection:`, error);
            if (pollCount >= maxPolls) {
              clearInterval(pollTimer);
              setConnectingPlatform(null);
            }
          }
        }, 1000);

        return;
      }

      const popup = window.open(
        authUrl,
        "Connect Platform",
        "width=600,height=700,left=200,top=100",
      );

      const pollTimer = setInterval(async () => {
        if (popup?.closed) {
          clearInterval(pollTimer);

          await new Promise((resolve) => setTimeout(resolve, 2000));

          let wasConnected = false;
          let updatedAccounts: ConnectedAccount[] = [];

          for (let attempt = 0; attempt < 3; attempt++) {
            updatedAccounts = await getConnectedAccounts(
              profileId,
              platform.toLowerCase(),
            );
            wasConnected = updatedAccounts.some(
              (acc) => acc.platform.toLowerCase() === platform.toLowerCase(),
            );

            if (wasConnected) break;

            if (attempt < 2) {
              await new Promise((resolve) => setTimeout(resolve, 2000));
            }
          }

          setConnectingPlatform(null);
          setAccounts(updatedAccounts);
          onAccountsUpdated?.(updatedAccounts);

          if (wasConnected) {
            v2Toast.success({
              title: "Account Connected",
              description: `${platform} has been connected successfully`,
            });
          } else {
            let hint = `${platform} did not appear in your connected accounts.`;
            if (platform.toLowerCase() === "facebook") {
              hint +=
                " Facebook requires a Business or Creator account linked to a Facebook Page.";
            } else if (platform.toLowerCase() === "instagram") {
              hint +=
                " Instagram requires a Business or Creator account linked to a Facebook Page.";
            }

            v2Toast.error({
              title: "Connection Not Verified",
              description: hint + " Please try again or check your account type.",
              duration: 8000,
            });
          }
        }
      }, 1000);
    } catch (error: any) {
      console.log("Connect error caught:", error);
      console.log("Error requiresByok:", error.requiresByok);
      console.log("Error message:", error.message);

      if (
        error.requiresByok ||
        error.message?.includes("BYOK") ||
        error.message?.includes("Bring Your Own Key")
      ) {
        console.log("Showing BYOK dialog for platform:", platform);
        setByokPlatform(platform);
        setShowByokDialog(true);
        setConnectingPlatform(null);
      } else {
        const { getFriendlyErrorMessage } = await import(
          "@/utils/friendly-errors"
        );
        v2Toast.error({
          title: "Connection Failed",
          description: getFriendlyErrorMessage(
            error.message,
            "Account connection",
          ),
        });
        setConnectingPlatform(null);
      }
    }
  };

  const handleDisconnect = async (accountId: string, platform: string) => {
    try {
      await disconnectPlatform(accountId);
      await removeAccountOwnership(accountId);
      await loadAccounts();
      v2Toast.success({
        title: "Account Disconnected",
        description: `${platform} has been disconnected`,
      });
    } catch (error: any) {
      const { getFriendlyErrorMessage } = await import(
        "@/utils/friendly-errors"
      );
      v2Toast.error({
        title: "Error",
        description: getFriendlyErrorMessage(
          error.message,
          "Account disconnection",
        ),
      });
    }
  };

  const getAccountForPlatform = (platform: string) => {
    return accounts.find(
      (acc) => acc.platform.toLowerCase() === platform.toLowerCase(),
    );
  };

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              🔗 Connected Accounts
            </CardTitle>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsModalOpen(true)}
            >
              Manage Connections
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-4">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : accounts.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No accounts connected. Click "Manage Connections" to get started.
            </p>
          ) : (
            <div className="space-y-2">
              {accounts.map((account) => (
                <div
                  key={account.accountId}
                  className="flex items-center justify-between p-2 rounded-sm bg-muted/50"
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-primary" />
                    <span className="font-medium capitalize">
                      {account.platform}
                    </span>
                    <span className="text-muted-foreground">
                      @{account.username}
                    </span>
                  </div>
                  <Badge
                    variant="outline"
                    className="text-primary border-primary"
                  >
                    Connected
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent
          className={`${portalClass ?? ""} max-w-md`}
          style={{ zoom: scale }}
        >
          <DialogHeader>
            <DialogTitle>Manage Social Accounts</DialogTitle>
            <DialogDescription>
              Connect your social media accounts to schedule posts directly
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-4">
            {SUPPORTED_PLATFORMS.map((platform) => {
              const connectedAccount = getAccountForPlatform(platform.name);
              const isConnected = !!connectedAccount;
              const isConnecting = connectingPlatform === platform.name;

              return (
                <div
                  key={platform.name}
                  className="flex items-center justify-between p-3 rounded-sm border border-border"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{platform.icon}</span>
                    <div>
                      <p className="font-medium">{platform.name}</p>
                      {isConnected && (
                        <p className="text-sm text-muted-foreground">
                          @{connectedAccount.username}
                        </p>
                      )}
                    </div>
                  </div>

                  {isConnecting ? (
                    <Button size="sm" disabled>
                      <Loader2 className="h-4 w-4 animate-spin" />
                    </Button>
                  ) : isConnected ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        handleDisconnect(
                          connectedAccount.accountId,
                          platform.name,
                        )
                      }
                    >
                      Disconnect
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() => handleConnect(platform.name)}
                    >
                      Connect
                    </Button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-border">
            <p className="text-xs text-muted-foreground">
              📡 Powered by advanced scheduling technology
            </p>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showByokDialog} onOpenChange={setShowByokDialog}>
        <DialogContent
          className={`${portalClass ?? ""} max-w-md`}
          style={{ zoom: scale }}
        >
          <DialogHeader>
            <DialogTitle>
              Configure {byokPlatform} API Credentials
            </DialogTitle>
            <DialogDescription>
              {byokPlatform} requires you to provide your own API credentials
              (BYOK - Bring Your Own Key). You'll need to create a developer app
              on {byokPlatform} to get these credentials.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="apiKey">API Key</Label>
              <Input
                id="apiKey"
                type="text"
                value={byokCredentials.apiKey}
                onChange={(e) =>
                  setByokCredentials((prev) => ({
                    ...prev,
                    apiKey: e.target.value,
                  }))
                }
                placeholder="Enter your API Key"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="apiSecret">API Secret</Label>
              <Input
                id="apiSecret"
                type="password"
                value={byokCredentials.apiSecret}
                onChange={(e) =>
                  setByokCredentials((prev) => ({
                    ...prev,
                    apiSecret: e.target.value,
                  }))
                }
                placeholder="Enter your API Secret"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="accessToken">Access Token</Label>
              <Input
                id="accessToken"
                type="text"
                value={byokCredentials.accessToken}
                onChange={(e) =>
                  setByokCredentials((prev) => ({
                    ...prev,
                    accessToken: e.target.value,
                  }))
                }
                placeholder="Enter your Access Token"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="accessTokenSecret">Access Token Secret</Label>
              <Input
                id="accessTokenSecret"
                type="password"
                value={byokCredentials.accessTokenSecret}
                onChange={(e) =>
                  setByokCredentials((prev) => ({
                    ...prev,
                    accessTokenSecret: e.target.value,
                  }))
                }
                placeholder="Enter your Access Token Secret"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowByokDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                v2Toast.error({
                  title: "Not Yet Supported",
                  description:
                    "BYOK credential storage is not yet implemented. Please check back later.",
                });
                setShowByokDialog(false);
              }}
              disabled={!byokCredentials.apiKey || !byokCredentials.apiSecret}
            >
              Connect with BYOK
            </Button>
          </div>

          <div className="pt-4 border-t border-border">
            <p className="text-xs text-muted-foreground">
              🔐 Your credentials are stored securely and only used to post on
              your behalf
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
