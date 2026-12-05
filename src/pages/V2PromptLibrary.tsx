import { useState } from "react";
import {
  BookOpen,
  FileText,
  Image as ImageIcon,
  ScrollText,
  Video,
} from "lucide-react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import V2Layout from "@/components/v2/V2Layout";
import { V2LibraryPromptsContent } from "@/components/v2/promptlibrary/V2LibraryPromptsContent";
import { V2LibraryImagesContent } from "@/components/v2/promptlibrary/V2LibraryImagesContent";
import { V2LibraryVideosContent } from "@/components/v2/promptlibrary/V2LibraryVideosContent";
import { V2LibraryVslContent } from "@/components/v2/promptlibrary/V2LibraryVslContent";
import { V2LibraryEbooksContent } from "@/components/v2/promptlibrary/V2LibraryEbooksContent";
import { V2LibraryTabs } from "@/components/v2/library/V2LibraryTabs";

/**
 * v2 port of the shared Library (browse / filter / search) page.
 *
 * v1 source: src/pages/Library.tsx (Sidebar > Library, v1 route "/library").
 * v2 route: "/v2/library" (mirrors the v1 path name, additive in App.tsx).
 *
 * The v1 page is a 5-tab shell (Images, Videos, Prompts, Ebooks, VSL Scripts).
 * Each tab is ported 1:1 into a component under
 * src/components/v2/promptlibrary/ - see each component's header for its data
 * parity, delete-behavior, and cross-link notes. Tab set + order + default tab
 * ("prompts") match v1 EXACTLY.
 *
 * The "Prompts" tab (the browse/filter/search flow that is the heart of this
 * ticket) is ported from src/components/PromptsContent.tsx and shares the same
 * tables/queryKeys/mutations as V2MyPrompts (["my-prompts"], ["custom-
 * categories"], "prompts" / "custom_categories" tables).
 *
 * Restyle only: ApplicationLayout shell -> V2Layout; gradient-text heading and
 * glass-card TabsList -> tokenized shadcn primitives; behavior parity is exact
 * (no added confirmations beyond v1's own AlertDialogs / window.confirm).
 */

export default function V2PromptLibrary() {
  return (
    <V2Layout>
      <V2PromptLibraryContent />
    </V2Layout>
  );
}

type LibraryTab = "prompts" | "images" | "videos" | "vsl" | "ebooks";

function V2PromptLibraryContent() {
  const [activeTab, setActiveTab] = useState<LibraryTab>("prompts");

  return (
    <main className="container mx-auto max-w-6xl px-4 py-8">
      <V2LibraryTabs />
      <div className="mb-8">
        <h1 className="mb-2 text-2xl font-semibold tracking-tight sm:text-3xl lg:text-4xl">
          Community Library
        </h1>
        <p className="text-muted-foreground">
          Manage your prompts, videos, ebooks, and images
        </p>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as LibraryTab)}
        className="space-y-6"
      >
        <TabsList className="grid w-full max-w-3xl grid-cols-5 rounded-xl">
          <TabsTrigger value="images" className="gap-2">
            <ImageIcon className="h-4 w-4" aria-hidden />
            Images
          </TabsTrigger>
          <TabsTrigger value="videos" className="gap-2">
            <Video className="h-4 w-4" aria-hidden />
            Videos
          </TabsTrigger>
          <TabsTrigger value="prompts" className="gap-2">
            <FileText className="h-4 w-4" aria-hidden />
            Prompts
          </TabsTrigger>
          <TabsTrigger value="ebooks" className="gap-2">
            <BookOpen className="h-4 w-4" aria-hidden />
            Ebooks
          </TabsTrigger>
          <TabsTrigger value="vsl" className="gap-2">
            <ScrollText className="h-4 w-4" aria-hidden />
            VSL Scripts
          </TabsTrigger>
        </TabsList>

        <TabsContent value="prompts" className="mt-6">
          <V2LibraryPromptsContent />
        </TabsContent>

        <TabsContent value="vsl" className="mt-6">
          <V2LibraryVslContent />
        </TabsContent>

        <TabsContent value="videos" className="mt-6">
          <V2LibraryVideosContent />
        </TabsContent>

        <TabsContent value="ebooks" className="mt-6">
          <V2LibraryEbooksContent />
        </TabsContent>

        <TabsContent value="images" className="mt-6">
          <V2LibraryImagesContent />
        </TabsContent>
      </Tabs>
    </main>
  );
}
