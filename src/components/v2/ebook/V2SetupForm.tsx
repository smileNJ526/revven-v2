import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { V2KBSelector } from "./V2KBSelector";
import type { EbookProject } from "./types";

/**
 * v2 port of src/components/ebook/SetupForm.tsx.
 * Same fields, validation (topic + authorName + targetAudience required),
 * tone/language options, chapter slider (6-15) and optional CTA. Select
 * portals re-themed via portalClass.
 */

interface V2SetupFormProps {
  project: EbookProject;
  onUpdate: (updates: Partial<EbookProject>) => void;
  onNext: () => void;
  portalClass: string;
}

export const V2SetupForm = ({
  project,
  onUpdate,
  onNext,
  portalClass,
}: V2SetupFormProps) => {
  const isValid = project.topic && project.authorName && project.targetAudience;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Create Your Non-Fiction Ebook</CardTitle>
        <CardDescription>
          Provide some basic information about your book. Our AI will handle the rest.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="topic">Book Topic/Idea *</Label>
          <Textarea
            id="topic"
            placeholder="What is your book about? Be as specific as possible..."
            value={project.topic}
            onChange={(e) => onUpdate({ topic: e.target.value })}
            rows={4}
            className="resize-none"
          />
          <p className="text-sm text-muted-foreground">
            200-500 characters recommended
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="authorName">Author Name *</Label>
            <Input
              id="authorName"
              placeholder="Your name"
              value={project.authorName}
              onChange={(e) => onUpdate({ authorName: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="targetAudience">Target Audience *</Label>
            <Input
              id="targetAudience"
              placeholder="Who is this book for?"
              value={project.targetAudience}
              onChange={(e) => onUpdate({ targetAudience: e.target.value })}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="tone">Writing Tone</Label>
            <Select
              value={project.tone}
              onValueChange={(value) => onUpdate({ tone: value })}
            >
              <SelectTrigger id="tone">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className={portalClass}>
                <SelectItem value="professional">Professional</SelectItem>
                <SelectItem value="conversational">Conversational</SelectItem>
                <SelectItem value="inspirational">Inspirational</SelectItem>
                <SelectItem value="academic">Academic</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="language">Language</Label>
            <Select
              value={project.language}
              onValueChange={(value) => onUpdate({ language: value })}
            >
              <SelectTrigger id="language">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className={portalClass}>
                <SelectItem value="English">English</SelectItem>
                <SelectItem value="Spanish">Spanish (Español)</SelectItem>
                <SelectItem value="French">French (Français)</SelectItem>
                <SelectItem value="German">German (Deutsch)</SelectItem>
                <SelectItem value="Italian">Italian (Italiano)</SelectItem>
                <SelectItem value="Portuguese">Portuguese (Português)</SelectItem>
                <SelectItem value="Chinese">Chinese (中文)</SelectItem>
                <SelectItem value="Japanese">Japanese (日本語)</SelectItem>
                <SelectItem value="Korean">Korean (한국어)</SelectItem>
                <SelectItem value="Arabic">Arabic (العربية)</SelectItem>
                <SelectItem value="Russian">Russian (Русский)</SelectItem>
                <SelectItem value="Hindi">Hindi (हिन्दी)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label>Number of Chapters: {project.numChapters}</Label>
          <Slider
            value={[project.numChapters]}
            onValueChange={([value]) => onUpdate({ numChapters: value })}
            min={6}
            max={15}
            step={1}
            className="w-full"
          />
          <p className="text-sm text-muted-foreground">
            Recommended: 8-12 chapters
          </p>
        </div>

        <div className="space-y-2">
          <Label>Knowledge Base / Brand Voice (Optional)</Label>
          <V2KBSelector
            selectedKbId={project.kbId || null}
            onSelect={(kbId) => onUpdate({ kbId: kbId || undefined })}
            portalClass={portalClass}
          />
          <p className="text-sm text-muted-foreground">
            Select a knowledge base or brand voice to provide additional context for your book content
          </p>
        </div>

        <div className="space-y-4 border-t pt-4">
          <div className="flex items-center space-x-2">
            <Checkbox
              id="ctaEnabled"
              checked={project.ctaEnabled}
              onCheckedChange={(checked) =>
                onUpdate({ ctaEnabled: checked as boolean })
              }
            />
            <Label htmlFor="ctaEnabled" className="cursor-pointer">
              Include a Call-to-Action (CTA) at the end of the book
            </Label>
          </div>

          {project.ctaEnabled && (
            <div className="ml-6 space-y-4 border-l-2 pl-4">
              <div className="space-y-2">
                <Label htmlFor="ctaText">CTA Text</Label>
                <Textarea
                  id="ctaText"
                  placeholder="What do you want readers to do? (e.g., 'Visit my website for more resources...')"
                  value={project.ctaText || ""}
                  onChange={(e) => onUpdate({ ctaText: e.target.value })}
                  rows={3}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="ctaUrl">CTA URL</Label>
                <Input
                  id="ctaUrl"
                  type="url"
                  placeholder="https://yourwebsite.com"
                  value={project.ctaUrl || ""}
                  onChange={(e) => onUpdate({ ctaUrl: e.target.value })}
                />
              </div>
            </div>
          )}
        </div>

        <Button onClick={onNext} disabled={!isValid} className="w-full" size="lg">
          Continue to Title Generation
        </Button>
      </CardContent>
    </Card>
  );
};
