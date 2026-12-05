import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useStartConversation } from "@/hooks/useDirectMessages";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Loader2, Search, MessageCircle } from "lucide-react";
import { toast } from "sonner";

interface StartConversationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConversationStarted: (conversationId: string) => void;
}

export function StartConversationModal({ 
  open, 
  onOpenChange,
  onConversationStarted 
}: StartConversationModalProps) {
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
    } catch (error) {
      toast.error("Failed to start conversation");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Start New Conversation</DialogTitle>
        </DialogHeader>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email..."
            className="pl-10"
          />
        </div>

        <div className="max-h-64 overflow-y-auto">
          {isLoading && (
            <div className="flex justify-center py-4">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          )}

          {users?.length === 0 && search.length >= 2 && !isLoading && (
            <p className="text-center text-muted-foreground py-4">
              No users found
            </p>
          )}

          {search.length < 2 && !isLoading && (
            <p className="text-center text-muted-foreground py-4">
              Type at least 2 characters to search
            </p>
          )}

          <div className="space-y-2">
            {users?.map((user) => {
              const displayName = user.display_name || user.email?.split("@")[0] || "User";
              const initials = displayName.slice(0, 2).toUpperCase();
              
              return (
                <Button
                  key={user.id}
                  variant="ghost"
                  className="w-full justify-start h-auto py-3"
                  onClick={() => handleStartConversation(user.id)}
                  disabled={startConversation.isPending}
                >
                  <Avatar className="h-8 w-8 mr-3">
                    <AvatarFallback className="bg-primary/10 text-primary text-xs">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="text-left">
                    <p className="font-medium">{displayName}</p>
                    <p className="text-xs text-muted-foreground">{user.email}</p>
                  </div>
                  <MessageCircle className="h-4 w-4 ml-auto text-muted-foreground" />
                </Button>
              );
            })}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
