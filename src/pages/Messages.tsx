import { DirectMessagePanel } from "@/components/community/DirectMessagePanel";
import { Button } from "@/components/ui/button";
import { ArrowLeft, MessageCircle } from "lucide-react";
import { Link } from "react-router";

export default function Messages() {
  return (
    <div className="container mx-auto py-8 px-4 max-w-5xl">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <Link to="/community-hub">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <div className="flex items-center gap-2 mb-1">
            <MessageCircle className="h-6 w-6 text-primary" />
            <h1 className="text-3xl font-bold">Messages</h1>
          </div>
          <p className="text-muted-foreground">
            Direct messages with community members
          </p>
        </div>
      </div>

      {/* Messages Panel */}
      <div className="h-[calc(100vh-250px)] min-h-[500px]">
        <DirectMessagePanel />
      </div>
    </div>
  );
}
