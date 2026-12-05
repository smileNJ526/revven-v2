import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Search, MessageCircle } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useStartConversation } from "@/hooks/useDirectMessages";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { useV2Shell } from "@/components/v2/V2Layout";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 new-conversation modal — port of
 * src/components/community/StartConversationModal.tsx.
 *
 * Data parity:
 *  - User search: queryKey ["search-users", search], profiles select
 *    (id, display_name, email) with OR ilike on display_name/email, limit 10,
 *    enabled when search.length >= 2 (identical to v1).
 *  - useStartConversation(): find-or-create dedupe on sorted participants,
 *    invalidates ["dm-conversations"].
 *  - On success calls onConversationStarted(id), closes, clears search.
 *
 * Restyle only: shadcn Dialog re-themed for the portal via useV2Shell()
 * (cn("v2-theme", isDark && "dark") + zoom style). v2Toast for errors.
 */

interface V2NewConversationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConversationStarted: (conversationId: string) => void;
}

export function V2NewConversationModal({
  open,
  onOpenChange,
  onConversationStarted,
}: V2NewConversationModalProps) {
  const { isDark, scale } = useV2Shell();
  const [search, setSearch] = useState("");
  const startConversation = useStartConversation();

  const { data: users, isLoading } = useQuery({
    queryKey: ["search-users", search],
    queryFn: async () => {
      if (!search.trim() || search.length < 2) return [];

      const { data, error } = await supabase
        .from("profiles")
        .select("id, display_name, email")
        .or(`display_name.ilike.%${search}%,email.ilike.%${search}%`)
        .limit(10);

      if (error) throw error;
      return data;
    },
    enabled: search.length >= 2,
  });

  const handleStartConversation = async (userId: string) => {
    try {
      const conversationId = await startConversation.mutateAsync(userId);
      onConversationStarted(conversationId);
      onOpenChange(false);
      setSearch("");
    } catch {
      v2Toast.error({ title: "Failed to start conversation" });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn("v2-theme max-w-md", isDark && "dark")}
        style={{ zoom: scale }}
      >
        <DialogHeader>
          <DialogTitle>Start New Conversation</DialogTitle>
        </DialogHeader>

        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email…"
            className="pl-10"
            aria-label="Search users"
            autoFocus
          />
        </div>

        <div className="max-h-64 overflow-y-auto">
          {isLoading && (
            <div className="flex justify-center py-4">
              <Loader2
                className="h-6 w-6 animate-spin text-muted-foreground"
                aria-label="Searching"
              />
            </div>
          )}

          {users?.length === 0 && search.length >= 2 && !isLoading && (
            <p className="py-4 text-center text-sm text-muted-foreground">
              No users found
            </p>
          )}

          {search.length < 2 && !isLoading && (
            <p className="py-4 text-center text-sm text-muted-foreground">
              Type at least 2 characters to search
            </p>
          )}

          <div className="space-y-2">
            {users?.map((u) => {
              const displayName =
                u.display_name || u.email?.split("@")[0] || "User";
              const initials = displayName.slice(0, 2).toUpperCase();

              return (
                <Button
                  key={u.id}
                  variant="ghost"
                  className="h-auto w-full justify-start py-3"
                  onClick={() => handleStartConversation(u.id)}
                  disabled={startConversation.isPending}
                >
                  <Avatar className="mr-3 h-8 w-8">
                    <AvatarFallback className="bg-primary/10 text-xs text-primary">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="text-left">
                    <p className="font-medium">{displayName}</p>
                    <p className="text-xs text-muted-foreground">{u.email}</p>
                  </div>
                  <MessageCircle
                    className="ml-auto h-4 w-4 text-muted-foreground"
                    aria-hidden
                  />
                </Button>
              );
            })}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
