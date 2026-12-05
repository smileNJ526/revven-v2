import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { useState, useRef } from "react";
import {
  Edit,
  Check,
  BookOpen,
  RefreshCw,
  Edit3,
  Sparkles,
  Image as ImageIcon,
  Loader2,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { cn } from "@/lib/utils";
import type { EbookProject } from "./types";

/**
 * v2 port of src/components/ebook/BookPreview.tsx.
 * Same chapter view/inline editing, title editing, TOC editing (title sync),
 * chapter reorder (renumber + rebuild TOC), inline image upload to the
 * `ebook-images` storage bucket, and cover regenerate via `generate-book-cover`
 * (same payload). useToast -> v2Toast; Select portal re-themed via portalClass.
 */

// Parse chapter content to render images inline
const renderContentWithImages = (content: string) => {
  // Match markdown-style images: ![alt](url)
  const parts = content.split(/(!\[.*?\]\(.*?\))/g);

  return parts.map((part, idx) => {
    const imgMatch = part.match(/!\[(.*?)\]\((.*?)\)/);
    if (imgMatch) {
      return (
        <div key={idx} className="my-4 text-center">
          <img
            src={imgMatch[2]}
            alt={imgMatch[1] || "Chapter image"}
            className="mx-auto h-auto max-w-full rounded-sm shadow-md"
            style={{ maxHeight: "400px" }}
          />
          {imgMatch[1] && (
            <p className="mt-1 text-sm italic text-muted-foreground">
              {imgMatch[1]}
            </p>
          )}
        </div>
      );
    }
    // Regular text paragraphs
    if (!part.trim()) return null;
    return part
      .split("\n\n")
      .map(
        (paragraph, pIdx) =>
          paragraph.trim() && (
            <p key={`${idx}-${pIdx}`} className="mb-4 text-justify">
              {paragraph}
            </p>
          ),
      );
  });
};

interface V2BookPreviewProps {
  project: EbookProject;
  onUpdate: (updates: Partial<EbookProject>) => void;
  onNext: () => void;
  onBack: () => void;
  portalClass: string;
}

export const V2BookPreview = ({
  project,
  onUpdate,
  onNext,
  onBack,
  portalClass,
}: V2BookPreviewProps) => {
  const [editingChapter, setEditingChapter] = useState<number | null>(null);
  const [editedContent, setEditedContent] = useState("");
  const [editedChapterTitle, setEditedChapterTitle] = useState("");
  const [editingTitle, setEditingTitle] = useState(false);
  const [newTitle, setNewTitle] = useState(project.title || "");
  const [generatingCover, setGeneratingCover] = useState(false);
  const [customDirections, setCustomDirections] = useState("");
  const [showCoverEditMode, setShowCoverEditMode] = useState(false);
  const [editingToc, setEditingToc] = useState(false);
  const [tocEdits, setTocEdits] = useState<
    Array<{ chapterNumber: number; title: string }>
  >([]);
  const [uploadingImage, setUploadingImage] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const chapterRefs = useRef<{ [key: number]: HTMLDivElement | null }>({});

  const scrollToChapter = (chapterNumber: number) => {
    const chapterElement = chapterRefs.current[chapterNumber];
    if (chapterElement) {
      chapterElement.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleEdit = (chapterIndex: number) => {
    setEditingChapter(chapterIndex);
    setEditedContent(project.chapters![chapterIndex].content);
    setEditedChapterTitle(project.chapters![chapterIndex].title);
  };

  const handleSave = () => {
    if (editingChapter !== null && project.chapters) {
      const updatedChapters = [...project.chapters];
      const oldTitle = updatedChapters[editingChapter].title;
      const newChapterTitle = editedChapterTitle.trim() || oldTitle;

      updatedChapters[editingChapter] = {
        ...updatedChapters[editingChapter],
        content: editedContent,
        title: newChapterTitle,
      };

      // Sync TOC if title changed
      let updatedToc = project.tableOfContents;
      if (newChapterTitle !== oldTitle && updatedToc) {
        updatedToc = updatedToc.map((tocItem) =>
          tocItem.chapterNumber ===
          updatedChapters[editingChapter].chapterNumber
            ? { ...tocItem, title: newChapterTitle }
            : tocItem,
        );
      }

      onUpdate({ chapters: updatedChapters, tableOfContents: updatedToc });
      setEditingChapter(null);
      v2Toast({
        title: "Chapter saved",
        description:
          newChapterTitle !== oldTitle
            ? "Chapter content and title updated (TOC synced)"
            : "Chapter content updated",
      });
    }
  };

  const handleSaveTitle = () => {
    if (newTitle.trim()) {
      onUpdate({ title: newTitle.trim() });
      setEditingTitle(false);
      v2Toast({
        title: "Title updated",
        description: "Your book title has been updated successfully",
      });
    }
  };

  // TOC editing
  const startEditingToc = () => {
    if (project.tableOfContents) {
      setTocEdits(
        project.tableOfContents.map((item) => ({
          chapterNumber: item.chapterNumber,
          title: item.title,
        })),
      );
      setEditingToc(true);
    }
  };

  const handleSaveToc = () => {
    if (!project.tableOfContents) return;

    const updatedToc = project.tableOfContents.map((item) => {
      const edit = tocEdits.find((e) => e.chapterNumber === item.chapterNumber);
      return edit ? { ...item, title: edit.title } : item;
    });

    // Sync chapter titles from TOC edits
    let updatedChapters = project.chapters;
    if (updatedChapters) {
      updatedChapters = updatedChapters.map((ch) => {
        const edit = tocEdits.find((e) => e.chapterNumber === ch.chapterNumber);
        return edit ? { ...ch, title: edit.title } : ch;
      });
    }

    onUpdate({ tableOfContents: updatedToc, chapters: updatedChapters });
    setEditingToc(false);
    v2Toast({
      title: "Table of Contents updated",
      description: "Chapter titles have been synced across the book",
    });
  };

  const updateTocEdit = (chapterNumber: number, newTitleValue: string) => {
    setTocEdits((prev) =>
      prev.map((e) =>
        e.chapterNumber === chapterNumber ? { ...e, title: newTitleValue } : e,
      ),
    );
  };

  // Image upload for chapters
  const handleImageUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file || editingChapter === null) return;

    const validTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!validTypes.includes(file.type)) {
      v2Toast.error({
        title: "Invalid file",
        description: "Please upload a JPG, PNG, or WEBP image",
      });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      v2Toast.error({
        title: "File too large",
        description: "Image must be less than 10MB",
      });
      return;
    }

    setUploadingImage(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        v2Toast.error({
          title: "Not logged in",
          description: "You must be logged in to upload images",
        });
        return;
      }

      const sanitizedName = file.name
        .toLowerCase()
        .replace(/\s+/g, "_")
        .replace(/[^a-z0-9._-]/g, "");
      const fileName = `${user.id}/${Date.now()}-${sanitizedName}`;

      const { error: uploadError } = await supabase.storage
        .from("ebook-images")
        .upload(fileName, file, { contentType: file.type, upsert: false });

      if (uploadError) throw new Error(`Upload failed: ${uploadError.message}`);

      const {
        data: { publicUrl },
      } = supabase.storage.from("ebook-images").getPublicUrl(fileName);

      // Insert markdown image at cursor position (or end)
      const imageMarkdown = `\n\n![${file.name.replace(/\.[^.]+$/, "")}](${publicUrl})\n\n`;
      setEditedContent((prev) => prev + imageMarkdown);

      v2Toast({
        title: "Image added!",
        description: "The image has been inserted into your chapter",
      });
    } catch (error: any) {
      console.error("Image upload error:", error);
      v2Toast.error({ title: "Upload failed", description: error.message });
    } finally {
      setUploadingImage(false);
      if (imageInputRef.current) imageInputRef.current.value = "";
    }
  };

  const handleRegenerateCover = async (withCustomDirections = false) => {
    setGeneratingCover(true);
    try {
      const requestBody: any = {
        title: project.title,
        author: project.authorName,
        genre: project.topic,
        style: "Modern and Professional",
      };

      if (withCustomDirections && customDirections.trim()) {
        requestBody.additionalDetails = customDirections.trim();
      }

      const { data, error } = await supabase.functions.invoke(
        "generate-book-cover",
        {
          body: requestBody,
        },
      );

      if (error) throw error;

      if (data.imageUrl) {
        onUpdate({ bookCoverUrl: data.imageUrl });

        if (withCustomDirections) {
          setShowCoverEditMode(false);
          setCustomDirections("");
        }

        v2Toast({
          title: "Cover regenerated!",
          description: withCustomDirections
            ? "Your new cover with custom directions is ready"
            : "Your ebook now has a new professional cover design",
        });
      }
    } catch (error: any) {
      console.error("Book cover generation error:", error);
      v2Toast.error({
        title: "Cover generation failed",
        description: error.message || "Could not generate book cover",
      });
    } finally {
      setGeneratingCover(false);
    }
  };

  const moveChapter = (index: number, direction: "up" | "down") => {
    if (!project.chapters || !project.tableOfContents) return;
    const swapIndex = direction === "up" ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= project.chapters.length) return;

    const updatedChapters = [...project.chapters];
    [updatedChapters[index], updatedChapters[swapIndex]] = [
      updatedChapters[swapIndex],
      updatedChapters[index],
    ];
    // Renumber sequentially
    updatedChapters.forEach((ch, i) => {
      ch.chapterNumber = i + 1;
    });

    // Rebuild TOC to match new chapter order, preserving description/keyPoints
    const oldTocMap = new Map(
      project.tableOfContents.map((t) => [t.title, t]),
    );
    const updatedToc = updatedChapters.map((ch, i) => {
      const existing = oldTocMap.get(ch.title);
      return {
        chapterNumber: i + 1,
        title: ch.title,
        description: existing?.description || "",
        keyPoints: existing?.keyPoints || [],
      };
    });

    onUpdate({ chapters: updatedChapters, tableOfContents: updatedToc });
    v2Toast({
      title: "Chapter moved",
      description: `"${updatedChapters[swapIndex].title}" moved ${direction}`,
    });
  };

  const totalWords =
    project.chapters?.reduce(
      (acc, ch) => acc + ch.content.split(" ").length,
      0,
    ) || 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Preview & Edit Your Book</CardTitle>
        <CardDescription>
          Review your complete manuscript • {totalWords.toLocaleString()} words •{" "}
          {project.chapters?.length} chapters
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Chapter Navigation */}
        <Card className="bg-muted/50">
          <CardContent className="p-4">
            <div className="flex items-center gap-4">
              <BookOpen className="h-5 w-5 text-primary" aria-hidden />
              <span className="font-medium">Jump to Chapter:</span>
              <Select
                onValueChange={(value) => scrollToChapter(parseInt(value))}
              >
                <SelectTrigger className="w-[300px]">
                  <SelectValue placeholder="Select a chapter..." />
                </SelectTrigger>
                <SelectContent className={portalClass}>
                  {project.chapters?.map((chapter) => (
                    <SelectItem
                      key={chapter.chapterNumber}
                      value={chapter.chapterNumber.toString()}
                    >
                      Chapter {chapter.chapterNumber}: {chapter.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          {/* Title Page Preview */}
          <Card className="bg-gradient-to-br from-primary/10 to-primary/5">
            <CardContent className="space-y-4 p-8 text-center">
              {project.bookCoverUrl && (
                <div className="mb-6 space-y-4">
                  <div className="group relative">
                    <img
                      src={project.bookCoverUrl}
                      alt="Book Cover"
                      className="mx-auto h-auto w-64 rounded-sm shadow-lg"
                    />
                  </div>

                  {showCoverEditMode && (
                    <div className="mx-auto max-w-md space-y-3 rounded-lg border bg-muted/30 p-4">
                      <div className="space-y-2">
                        <label className="text-sm font-medium">
                          Describe your changes:
                        </label>
                        <Textarea
                          value={customDirections}
                          onChange={(e) => setCustomDirections(e.target.value)}
                          placeholder="e.g., 'Use a dark blue background with golden text, add a mystical forest scene' or 'Make the title bigger and add a sunset'"
                          className="min-h-[80px] resize-none"
                        />
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={() => handleRegenerateCover(true)}
                          disabled={generatingCover || !customDirections.trim()}
                          className="flex-1"
                        >
                          <Sparkles className="mr-2 h-4 w-4" aria-hidden />
                          {generatingCover
                            ? "Generating..."
                            : "Regenerate with Changes"}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setShowCoverEditMode(false);
                            setCustomDirections("");
                          }}
                          disabled={generatingCover}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}

                  <div className="flex justify-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setShowCoverEditMode(!showCoverEditMode)}
                      disabled={generatingCover}
                    >
                      <Edit3 className="mr-2 h-4 w-4" aria-hidden />
                      {showCoverEditMode ? "Hide Editor" : "Edit & Regenerate"}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleRegenerateCover(false)}
                      disabled={generatingCover}
                    >
                      <RefreshCw
                        className={cn(
                          "mr-2 h-4 w-4",
                          generatingCover && "animate-spin",
                        )}
                        aria-hidden
                      />
                      {generatingCover ? "Generating..." : "Regenerate Cover"}
                    </Button>
                  </div>
                </div>
              )}

              {editingTitle ? (
                <div className="space-y-2">
                  <Input
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    className="h-auto py-2 text-center text-4xl font-bold"
                    placeholder="Enter book title"
                  />
                  <div className="flex justify-center gap-2">
                    <Button size="sm" onClick={handleSaveTitle}>
                      <Check className="mr-1 h-4 w-4" aria-hidden />
                      Save
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setNewTitle(project.title || "");
                        setEditingTitle(false);
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="group/title relative inline-block">
                  <h1 className="mb-4 text-4xl font-bold">{project.title}</h1>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setEditingTitle(true)}
                    className="absolute -right-10 top-1/2 -translate-y-1/2 opacity-0 transition-opacity group-hover/title:opacity-100"
                    aria-label="Edit book title"
                  >
                    <Edit className="h-4 w-4" aria-hidden />
                  </Button>
                </div>
              )}

              <p className="text-xl text-muted-foreground">
                By {project.authorName}
              </p>
            </CardContent>
          </Card>

          {/* Table of Contents - now editable */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-2xl">Table of Contents</CardTitle>
                {!editingToc ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={startEditingToc}
                    className="gap-2"
                  >
                    <Edit className="h-3 w-3" aria-hidden />
                    Edit TOC
                  </Button>
                ) : (
                  <div className="flex gap-2">
                    <Button size="sm" onClick={handleSaveToc} className="gap-2">
                      <Check className="h-3 w-3" aria-hidden />
                      Save TOC
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setEditingToc(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {editingToc
                  ? tocEdits.map((item) => (
                      <div
                        key={item.chapterNumber}
                        className="flex items-center gap-2"
                      >
                        <span className="min-w-[5rem] text-sm font-medium text-muted-foreground">
                          Ch. {item.chapterNumber}
                        </span>
                        <Input
                          value={item.title}
                          onChange={(e) =>
                            updateTocEdit(item.chapterNumber, e.target.value)
                          }
                          className="flex-1"
                        />
                      </div>
                    ))
                  : project.tableOfContents?.map((chapter) => (
                      <div
                        key={chapter.chapterNumber}
                        className="flex items-start gap-2"
                      >
                        <span className="min-w-[4rem] font-medium">
                          Chapter {chapter.chapterNumber}
                        </span>
                        <span>{chapter.title}</span>
                      </div>
                    ))}
              </div>
            </CardContent>
          </Card>

          {/* Chapters */}
          {project.chapters?.map((chapter, index) => (
            <Card
              key={chapter.chapterNumber}
              ref={(el) => (chapterRefs.current[chapter.chapterNumber] = el)}
            >
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-2">
                    <div className="mt-1 flex flex-col gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        onClick={() => moveChapter(index, "up")}
                        disabled={index === 0 || editingChapter !== null}
                        title="Move chapter up"
                        aria-label="Move chapter up"
                      >
                        <ArrowUp className="h-3 w-3" aria-hidden />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        onClick={() => moveChapter(index, "down")}
                        disabled={
                          index === (project.chapters?.length || 1) - 1 ||
                          editingChapter !== null
                        }
                        title="Move chapter down"
                        aria-label="Move chapter down"
                      >
                        <ArrowDown className="h-3 w-3" aria-hidden />
                      </Button>
                    </div>
                    <div>
                      <CardTitle className="text-2xl">
                        Chapter {chapter.chapterNumber}: {chapter.title}
                      </CardTitle>
                      <CardDescription>
                        {chapter.content.split(" ").length} words
                      </CardDescription>
                    </div>
                  </div>
                  {editingChapter !== index && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleEdit(index)}
                      className="gap-2"
                    >
                      <Edit className="h-3 w-3" aria-hidden />
                      Edit
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {editingChapter === index ? (
                  <div className="space-y-4">
                    {/* Chapter title edit */}
                    <div className="space-y-1">
                      <label className="text-sm font-medium text-muted-foreground">
                        Chapter Title
                      </label>
                      <Input
                        value={editedChapterTitle}
                        onChange={(e) => setEditedChapterTitle(e.target.value)}
                        placeholder="Chapter title"
                        className="text-lg font-semibold"
                      />
                    </div>

                    {/* Chapter content edit */}
                    <div className="space-y-1">
                      <label className="text-sm font-medium text-muted-foreground">
                        Chapter Content
                      </label>
                      <Textarea
                        value={editedContent}
                        onChange={(e) => setEditedContent(e.target.value)}
                        rows={20}
                        className="font-serif"
                      />
                    </div>

                    {/* Action buttons */}
                    <div className="flex flex-wrap gap-2">
                      <Button onClick={handleSave} className="gap-2">
                        <Check className="h-4 w-4" aria-hidden />
                        Save Changes
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => setEditingChapter(null)}
                      >
                        Cancel
                      </Button>

                      {/* Image upload button */}
                      <input
                        ref={imageInputRef}
                        type="file"
                        accept="image/jpeg,image/jpg,image/png,image/webp"
                        onChange={handleImageUpload}
                        className="hidden"
                      />
                      <Button
                        variant="outline"
                        onClick={() => imageInputRef.current?.click()}
                        disabled={uploadingImage}
                        className="gap-2"
                      >
                        {uploadingImage ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                        ) : (
                          <ImageIcon className="h-4 w-4" aria-hidden />
                        )}
                        {uploadingImage ? "Uploading..." : "Insert Image"}
                      </Button>
                    </div>

                    <p className="text-xs text-muted-foreground">
                      💡 Tip: Images are inserted as markdown references and will
                      appear in your exported PDF, DOCX, and EPUB files.
                    </p>
                  </div>
                ) : (
                  <ScrollArea className="h-96">
                    <div className="max-w-none font-serif text-base leading-relaxed">
                      {renderContentWithImages(chapter.content)}
                    </div>
                  </ScrollArea>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="flex gap-2">
          <Button variant="outline" onClick={onBack}>
            Back to Generation
          </Button>
          <Button onClick={onNext} className="flex-1">
            Continue to Export
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};
