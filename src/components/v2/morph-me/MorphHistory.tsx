import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Clock, Download, Image as ImageIcon, Loader2 } from "lucide-react";
import { format } from "date-fns";
import type { MorphHistoryItem } from "./types";

interface MorphHistoryProps {
  history: MorphHistoryItem[];
  historyLoading: boolean;
  onDownloadItem: (item: MorphHistoryItem) => void;
}

export function MorphHistory({
  history,
  historyLoading,
  onDownloadItem,
}: MorphHistoryProps) {
  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2">
        <Clock className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold tracking-tight text-foreground">
          My morph history
        </h2>
      </div>

      {historyLoading ? (
        <div className="flex justify-center py-8">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : history.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <ImageIcon className="h-6 w-6" />
            </div>
            <p className="text-sm text-muted-foreground">
              No morph history yet. Transform a selfie to get started.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {history.map((item) => (
            <Card key={item.id} className="overflow-hidden">
              <div className="aspect-square overflow-hidden bg-muted">
                <img
                  src={item.image_url}
                  alt={item.title || "Morph result"}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="space-y-1 p-3">
                <p className="truncate text-sm font-medium text-foreground">
                  {item.title?.replace("Morph Me - ", "") || "Untitled"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {format(new Date(item.created_at), "MMM d, yyyy")}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-1 w-full"
                  onClick={() => onDownloadItem(item)}
                >
                  <Download className="mr-1 h-3 w-3" />
                  Download
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
