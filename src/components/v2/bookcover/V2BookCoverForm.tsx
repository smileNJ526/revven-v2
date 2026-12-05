import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/**
 * v2 port of the Book Cover Generator input form
 * (extracted from src/pages/BookCoverGenerator.tsx).
 *
 * Strict behavior parity: same field set (title/author/genre/style/details),
 * same genre + style options, same required-title validation gating the
 * generate button. Restyle only — v2 semantic tokens, Select portals
 * re-themed via portalClass. No confirmations added.
 */

const genres = [
  "Fiction",
  "Non-Fiction",
  "Mystery",
  "Romance",
  "Science Fiction",
  "Fantasy",
  "Thriller",
  "Horror",
  "Biography",
  "Self-Help",
  "Business",
  "Children's",
] as const;

const styles = [
  { value: "Modern and Professional", label: "Modern & Professional" },
  { value: "Classic and Elegant", label: "Classic & Elegant" },
  { value: "Bold and Dramatic", label: "Bold & Dramatic" },
  { value: "Minimalist", label: "Minimalist" },
  { value: "Artistic and Abstract", label: "Artistic & Abstract" },
  { value: "Photographic", label: "Photographic" },
  { value: "Illustrated", label: "Illustrated" },
  { value: "Vintage", label: "Vintage" },
] as const;

interface V2BookCoverFormProps {
  title: string;
  author: string;
  genre: string;
  style: string;
  additionalDetails: string;
  isGenerating: boolean;
  onTitleChange: (value: string) => void;
  onAuthorChange: (value: string) => void;
  onGenreChange: (value: string) => void;
  onStyleChange: (value: string) => void;
  onAdditionalDetailsChange: (value: string) => void;
  onGenerate: () => void;
  portalClass: string;
}

export function V2BookCoverForm({
  title,
  author,
  genre,
  style,
  additionalDetails,
  isGenerating,
  onTitleChange,
  onAuthorChange,
  onGenreChange,
  onStyleChange,
  onAdditionalDetailsChange,
  onGenerate,
  portalClass,
}: V2BookCoverFormProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Book Details</CardTitle>
        <CardDescription>
          Fill in the details about your book to generate a custom cover
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="title">Book Title *</Label>
          <Input
            id="title"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder="Enter your book title"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="author">Author Name</Label>
          <Input
            id="author"
            value={author}
            onChange={(e) => onAuthorChange(e.target.value)}
            placeholder="Your name or pen name"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="genre">Genre</Label>
          <Select value={genre} onValueChange={onGenreChange}>
            <SelectTrigger id="genre">
              <SelectValue placeholder="Select a genre" />
            </SelectTrigger>
            <SelectContent className={portalClass}>
              {genres.map((g) => (
                <SelectItem key={g} value={g}>
                  {g}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="style">Cover Style</Label>
          <Select value={style} onValueChange={onStyleChange}>
            <SelectTrigger id="style">
              <SelectValue placeholder="Select a style" />
            </SelectTrigger>
            <SelectContent className={portalClass}>
              {styles.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="details">Additional Details (Optional)</Label>
          <Textarea
            id="details"
            value={additionalDetails}
            onChange={(e) => onAdditionalDetailsChange(e.target.value)}
            placeholder="Describe specific elements, colors, mood, or imagery you want on the cover..."
            rows={4}
          />
        </div>

        <Button
          onClick={onGenerate}
          disabled={isGenerating || !title.trim()}
          className="w-full"
        >
          {isGenerating ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
              Generating Cover...
            </>
          ) : (
            "Generate Book Cover"
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
