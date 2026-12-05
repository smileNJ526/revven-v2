import { MessageSquare } from "lucide-react";

interface EmptyStateProps {
  onSuggestionClick: (prompt: string) => void;
}

export const EmptyState = ({ onSuggestionClick }: EmptyStateProps) => {
  return (
    <div className="flex flex-col items-center justify-center h-full px-4">
      <div className="max-w-2xl w-full text-center">
        <div className="space-y-6">
          <div className="flex justify-center">
            <MessageSquare className="h-20 w-20 text-primary" />
          </div>
          <h1 className="text-4xl font-bold">How can I help you today?</h1>
        </div>
      </div>
    </div>
  );
};