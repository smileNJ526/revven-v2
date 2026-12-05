import { CheckCircle2, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface ResultCardProps {
  pptxUrl: string;
}

export function ResultCard({ pptxUrl }: ResultCardProps) {
  return (
    <Card className="border-primary/40 bg-primary/5">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-primary">
          <CheckCircle2 className="h-6 w-6" />
          Your PowerPoint is ready
        </CardTitle>
        <CardDescription>
          Download your presentation and start presenting.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button asChild size="lg" className="w-full">
          <a href={pptxUrl} download target="_blank" rel="noopener noreferrer">
            <Download className="mr-2 h-5 w-5" />
            Download PowerPoint
          </a>
        </Button>
      </CardContent>
    </Card>
  );
}
