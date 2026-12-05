import { useState } from "react";
import { Upload, X, Sparkles, PenTool } from "lucide-react";

import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { V2LoraSelector } from "./V2LoraSelector";
import type { ColoringBookProject } from "./types";

/**
 * v2 port of src/components/coloring-book/SetupForm.tsx.
 * Same validation (title + author required), theme/size/pages/mode options,
 * upload + LoRA wiring. Select portals re-themed via portalClass.
 */

interface V2SetupFormProps {
  project: ColoringBookProject;
  onUpdate: (updates: Partial<ColoringBookProject>) => void;
  onNext: () => void;
  portalClass: string;
}

const themes = [
  { value: "animals", label: "Animals" },
  { value: "nature", label: "Nature & Plants" },
  { value: "fantasy", label: "Fantasy & Magic" },
  { value: "ocean", label: "Ocean Life" },
  { value: "vehicles", label: "Vehicles & Transportation" },
  { value: "space", label: "Space & Planets" },
  { value: "mandalas", label: "Mandalas & Patterns" },
  { value: "dinosaurs", label: "Dinosaurs" },
  { value: "holidays", label: "Holidays & Celebrations" },
  { value: "fairytales", label: "Fairy Tales" },
];

const bookSizes = [
  { value: "8.5x11", label: '8.5" × 11" (Letter - US Standard)' },
  { value: "8x10", label: '8" × 10" (Popular Kids Size)' },
  { value: "6x9", label: '6" × 9" (Compact/Travel)' },
  { value: "11x8.5", label: '11" × 8.5" (Landscape)' },
];

export const V2SetupForm = ({
  project,
  onUpdate,
  onNext,
  portalClass,
}: V2SetupFormProps) => {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [customTheme, setCustomTheme] = useState("");
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const [themeType, setThemeType] = useState<"predefined" | "custom">(
    "predefined",
  );

  const validate = () => {
    const newErrors: Record<string, string> = {};

    if (!project.title.trim()) {
      newErrors.title = "Title is required";
    }

    if (!project.authorName.trim()) {
      newErrors.authorName = "Author name is required";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (validate()) {
      if (themeType === "custom" && customTheme) {
        onUpdate({ theme: customTheme });
      }
      if (uploadedFiles.length > 0) {
        onUpdate({ uploadedImages: uploadedFiles });
      }
      onNext();
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setUploadedFiles((prev) => [...prev, ...files]);
  };

  const removeFile = (index: number) => {
    setUploadedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  return (
    <Card className="p-6">
      <h2 className="mb-6 text-2xl font-bold">Coloring Book Setup</h2>

      <div className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="title">Book Title *</Label>
          <Input
            id="title"
            value={project.title}
            onChange={(e) => onUpdate({ title: e.target.value })}
            placeholder="e.g., Magical Animals Coloring Book"
          />
          {errors.title && (
            <p className="text-sm text-destructive">{errors.title}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="author">Author Name *</Label>
          <Input
            id="author"
            value={project.authorName}
            onChange={(e) => onUpdate({ authorName: e.target.value })}
            placeholder="Your name"
          />
          {errors.authorName && (
            <p className="text-sm text-destructive">{errors.authorName}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="theme">Theme</Label>

          <RadioGroup
            value={themeType}
            onValueChange={(value: "predefined" | "custom") => {
              setThemeType(value);
              if (value === "predefined") {
                setCustomTheme("");
                onUpdate({ theme: "animals" });
              }
            }}
            className="mb-4 flex gap-4"
          >
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="predefined" id="predefined" />
              <Label
                htmlFor="predefined"
                className="cursor-pointer font-normal"
              >
                Predefined Themes
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="custom" id="custom" />
              <Label htmlFor="custom" className="cursor-pointer font-normal">
                Custom Theme
              </Label>
            </div>
          </RadioGroup>

          {themeType === "predefined" ? (
            <Select
              value={project.theme}
              onValueChange={(value) => onUpdate({ theme: value })}
            >
              <SelectTrigger id="theme">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className={portalClass}>
                {themes.map((theme) => (
                  <SelectItem key={theme.value} value={theme.value}>
                    {theme.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <Textarea
              placeholder="Describe your custom theme (e.g., cute cats in different poses, underwater castles, magical gardens...)"
              value={customTheme}
              onChange={(e) => setCustomTheme(e.target.value)}
              rows={3}
            />
          )}

          <p className="text-sm text-muted-foreground">
            {themeType === "custom"
              ? "Describe the theme you want for your coloring book pages"
              : "Choose a theme for your coloring book pages"}
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="size">Book Size</Label>
          <Select
            value={project.size}
            onValueChange={(value) => onUpdate({ size: value })}
          >
            <SelectTrigger id="size">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className={portalClass}>
              {bookSizes.map((size) => (
                <SelectItem key={size.value} value={size.value}>
                  {size.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-sm text-muted-foreground">
            Choose the page dimensions for your coloring book
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="num-pages">Number of Pages: {project.numPages}</Label>
          <Slider
            id="num-pages"
            value={[project.numPages]}
            onValueChange={([value]) => onUpdate({ numPages: value })}
            min={5}
            max={15}
            step={1}
            className="w-full"
          />
          <p className="text-sm text-muted-foreground">
            Choose between 5-15 coloring pages
          </p>
        </div>

        <div className="space-y-2 border-t pt-4">
          <Label htmlFor="upload" className="text-lg font-semibold">
            Add Your Own Images (Optional)
          </Label>
          <p className="mb-2 text-sm text-muted-foreground">
            Upload images to convert them into coloring pages
          </p>
          <div className="flex items-center gap-4">
            <Input
              id="upload"
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileUpload}
              className="flex-1"
            />
            <Upload className="h-5 w-5 text-muted-foreground" aria-hidden />
          </div>

          {uploadedFiles.length > 0 && (
            <div className="mt-4 space-y-2">
              <p className="text-sm font-medium">
                {uploadedFiles.length} image(s) ready to convert
              </p>
              <div className="space-y-1">
                {uploadedFiles.map((file, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between rounded bg-muted p-2 text-sm"
                  >
                    <span className="flex-1 truncate">{file.name}</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeFile(index)}
                      className="h-6 w-6 p-0"
                      aria-label={`Remove ${file.name}`}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-3">
          <Label className="text-lg font-semibold">Generation Mode</Label>
          <RadioGroup
            value={project.generationMode}
            onValueChange={(value) =>
              onUpdate({
                generationMode: value as "automatic" | "page-by-page",
              })
            }
            className="space-y-3"
          >
            <div className="flex items-start space-x-3 rounded-lg border p-4 transition-colors hover:bg-muted/50">
              <RadioGroupItem value="automatic" id="automatic" className="mt-1" />
              <div className="flex-1">
                <Label
                  htmlFor="automatic"
                  className="flex cursor-pointer items-center gap-2 font-medium"
                >
                  <Sparkles className="h-4 w-4" aria-hidden />
                  Automatic Generation
                </Label>
                <p className="mt-1 text-sm text-muted-foreground">
                  Generate all pages at once based on your theme
                </p>
              </div>
            </div>
            <div className="flex items-start space-x-3 rounded-lg border p-4 transition-colors hover:bg-muted/50">
              <RadioGroupItem
                value="page-by-page"
                id="page-by-page"
                className="mt-1"
              />
              <div className="flex-1">
                <Label
                  htmlFor="page-by-page"
                  className="flex cursor-pointer items-center gap-2 font-medium"
                >
                  <PenTool className="h-4 w-4" aria-hidden />
                  Page-by-Page Creation
                </Label>
                <p className="mt-1 text-sm text-muted-foreground">
                  Customize each page with unique descriptions or photos
                </p>
              </div>
            </div>
          </RadioGroup>
        </div>

        <div className="border-t pt-6">
          <V2LoraSelector
            selectedLoraUrl={project.loraUrl}
            selectedLoraTrigger={project.loraTriggerPhrase}
            onSelectLora={(loraUrl, triggerPhrase) =>
              onUpdate({ loraUrl, loraTriggerPhrase: triggerPhrase })
            }
          />
        </div>

        <Button onClick={handleNext} className="w-full" size="lg">
          Start Generating
        </Button>
      </div>
    </Card>
  );
};
