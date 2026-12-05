import { MessageSquare } from "lucide-react";

/**
 * v2 restyle of src/components/chat/EmptyState.tsx.
 * Behavior parity: renders a simple hero. The v1 `onSuggestionClick` prop is
 * accepted for signature parity but (as in v1) no suggestions are rendered.
 */
interface V2EmptyStateProps {
  onSuggestionClick?: (prompt: string) => void;
}

export const V2EmptyState = (_props: V2EmptyStateProps) => {
  return (
    <div className="flex h-full flex-col items-center justify-center px-4">
      <div className="w-full max-w-2xl text-center">
        <div className="space-y-6">
          <div className="flex justify-center">
            <MessageSquare className="h-20 w-20 text-primary" />
          </div>
          <h1 className="text-4xl font-bold text-foreground">
            How can I help you today?
          </h1>
        </div>
      </div>
    </div>
  );
};
