import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import {
  Image as ImageIcon,
  Video,
  UserCircle,
  Maximize,
  Sparkles,
  Crown,
} from "lucide-react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUserProfile } from "@/hooks/useUserProfile";
import V2Layout from "@/components/v2/V2Layout";
import { V2TierGate } from "@/components/v2/tier-lock/V2TierLock";
import { V2ImageTab } from "@/components/v2/creator/V2ImageTab";
import { V2VideoTab } from "@/components/v2/creator/V2VideoTab";
import { V2AvatarTab } from "@/components/v2/creator/V2AvatarTab";
import { V2UpscaleTab } from "@/components/v2/creator/V2UpscaleTab";
import { V2EditTab } from "@/components/v2/creator/V2EditTab";
import { V2ClonesTab } from "@/components/v2/creator/V2ClonesTab";

/**
 * v2 Creator Studio. All tabs (Image, Video, Avatar, Upscale, Edit, Clones)
 * are ported to v2.
 *
 * Page-access gating mirrors v1 (src/pages/Creator.tsx):
 *   isProOrAdmin = is_admin || is_elite || is_beast
 * which maps to `hasTier(profile, "elite", { adminOverride: true })` via
 * <V2TierGate requiredTier="elite" adminOverride>.
 */

const TAB_VALUES = [
  "image",
  "video",
  "avatar",
  "upscale",
  "edit",
  "clones",
] as const;
type CreatorTab = (typeof TAB_VALUES)[number];

export default function V2Creator() {
  return (
    <V2Layout>
      <V2CreatorContent />
    </V2Layout>
  );
}

interface CreatorNavState {
  prompt?: string;
  type?: "image" | "video";
  imageUrl?: string;
}

function V2CreatorContent() {
  const { data: profile } = useUserProfile();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  // Consume navigation state (e.g. from the Prompter's Create Image / Create
  // Video / Use in Creator buttons), mirroring v1 Creator's location.state
  // handling: seed the active tab from `type`, the prompt input from `prompt`,
  // and the uploaded image from `imageUrl`. Captured ONCE on first entry so
  // that state wins over ?tab= on that first render, and cleared afterwards
  // (history.replaceState-style via navigate) so a remount / back-forward can't
  // re-seed — matching v1, where the tab-switch effect only skips its
  // clear-on-switch while location.state is still present.
  const navState = (location.state as CreatorNavState | null) ?? null;
  const initialSeed = useRef<CreatorNavState | null>(
    navState && (navState.prompt || navState.type || navState.imageUrl)
      ? navState
      : null,
  );
  const seed = initialSeed.current;

  // Clear the consumed navigation state so it never re-seeds on remount or
  // browser back/forward (v1 relied on the state being one-shot per entry).
  useEffect(() => {
    if (seed && navState) {
      navigate(".", { replace: true, state: null });
    }
  }, []);

  const tabFromParams = (() => {
    const param = searchParams.get("tab");
    return (TAB_VALUES as readonly string[]).includes(param ?? "")
      ? (param as CreatorTab)
      : "image";
  })();
  // On first entry from the Prompter, the nav-state `type` wins over ?tab=
  // (v1: the location.state effect runs after the ?tab / sessionStorage
  // initializer and overrides the active tab).
  const [activeTab, setActiveTab] = useState<CreatorTab>(
    seed?.type ?? tabFromParams,
  );

  // Bidirectional sync: keep activeTab in step with ?tab= when the URL changes
  // post-mount (e.g. browser back/forward navigation). Skipped once for the
  // initial seeded entry so the nav-state tab isn't immediately overwritten by
  // the (stale) ?tab= param before handleTabChange syncs the URL.
  const didInitialSeedTab = useRef(!!seed?.type);
  useEffect(() => {
    if (didInitialSeedTab.current) {
      didInitialSeedTab.current = false;
      return;
    }
    if (tabFromParams !== activeTab) {
      setActiveTab(tabFromParams);
    }
  }, [tabFromParams]);

  // Keep ?tab= in sync with the seeded tab so a later back/forward doesn't fall
  // back to a stale param (v1 didn't use ?tab, but this preserves v2's URL
  // contract without disturbing behavior).
  useEffect(() => {
    if (seed?.type && searchParams.get("tab") !== seed.type) {
      const next = new URLSearchParams(searchParams);
      next.set("tab", seed.type);
      setSearchParams(next, { replace: true });
    }
  }, []);

  const handleTabChange = (value: string) => {
    const tab = value as CreatorTab;
    setActiveTab(tab);
    const next = new URLSearchParams(searchParams);
    next.set("tab", tab);
    setSearchParams(next, { replace: true });
  };

  return (
    <V2TierGate
      profile={profile}
      requiredTier="elite"
      featureName="Creator Studio"
      description="The Creator Studio is available for Elite and Beast members."
      adminOverride
      fullPage={false}
    >
      <main className="mx-auto w-full max-w-6xl px-6 py-10">
        <div className="mb-8">
          <h1 className="text-[26px] leading-tight sm:text-3xl md:text-[32px]">
            Creator Studio
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Generate images, videos, upscale, and edit with AI.
          </p>
        </div>

        <Tabs
          value={activeTab}
          onValueChange={handleTabChange}
          className="space-y-6"
        >
          <TabsList className="grid w-full grid-cols-3 sm:grid-cols-6">
            <TabsTrigger value="image" className="gap-2">
              <ImageIcon className="h-4 w-4" />
              <span className="hidden sm:inline">Image</span>
            </TabsTrigger>
            <TabsTrigger value="video" className="gap-2">
              <Video className="h-4 w-4" />
              <span className="hidden sm:inline">Video</span>
            </TabsTrigger>
            <TabsTrigger value="avatar" className="gap-2">
              <UserCircle className="h-4 w-4" />
              <span className="hidden sm:inline">Avatar</span>
            </TabsTrigger>
            <TabsTrigger value="upscale" className="gap-2">
              <Maximize className="h-4 w-4" />
              <span className="hidden sm:inline">Upscale</span>
            </TabsTrigger>
            <TabsTrigger value="edit" className="gap-2">
              <Sparkles className="h-4 w-4" />
              <span className="hidden sm:inline">Edit</span>
            </TabsTrigger>
            <TabsTrigger value="clones" className="gap-2">
              <Crown className="h-4 w-4" />
              <span className="hidden sm:inline">Clones</span>
            </TabsTrigger>
          </TabsList>

          {/* forceMount keeps the Image tab alive across tab switches so an
              in-flight generation isn't lost when peeking at other tabs
              (mirrors v1's single long-lived Creator page). */}
          <TabsContent
            value="image"
            forceMount
            className="data-[state=inactive]:hidden"
          >
            <V2ImageTab
              seedPrompt={seed?.type === "image" ? seed?.prompt : undefined}
              seedImageUrl={seed?.type === "image" ? seed?.imageUrl : undefined}
            />
          </TabsContent>
          {/* forceMount keeps the Video tab alive across tab switches so an
              in-flight generation + its polling loop isn't lost when peeking at
              other tabs (mirrors v1's single long-lived Creator page). */}
          <TabsContent
            value="video"
            forceMount
            className="data-[state=inactive]:hidden"
          >
            <V2VideoTab
              seedPrompt={seed?.type === "video" ? seed?.prompt : undefined}
              seedImageUrl={seed?.type === "video" ? seed?.imageUrl : undefined}
            />
          </TabsContent>
          {/* forceMount keeps the Avatar tab alive across tab switches so an
              in-flight generation + its polling loop isn't lost when peeking at
              other tabs (mirrors v1's single long-lived Creator page). */}
          <TabsContent
            value="avatar"
            forceMount
            className="data-[state=inactive]:hidden"
          >
            <V2AvatarTab isActive={activeTab === "avatar"} />
          </TabsContent>
          {/* forceMount keeps the Upscale tab alive across tab switches so an
              in-flight upscale isn't lost when peeking at other tabs (mirrors
              v1's single long-lived Creator page). */}
          <TabsContent
            value="upscale"
            forceMount
            className="data-[state=inactive]:hidden"
          >
            <V2UpscaleTab />
          </TabsContent>
          {/* forceMount keeps the Edit tab alive across tab switches so an
              in-flight edit isn't lost when peeking at other tabs (mirrors
              v1's single long-lived Creator page). */}
          <TabsContent
            value="edit"
            forceMount
            className="data-[state=inactive]:hidden"
          >
            <V2EditTab />
          </TabsContent>
          {/* forceMount keeps the Clones tab alive across tab switches so its
              status-polling loop isn't lost when peeking at other tabs
              (mirrors v1's single long-lived Creator page). */}
          <TabsContent
            value="clones"
            forceMount
            className="data-[state=inactive]:hidden"
          >
            <V2ClonesTab />
          </TabsContent>
        </Tabs>
      </main>
    </V2TierGate>
  );
}
