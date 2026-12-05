import { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  schedulePost,
  getNextQueueSlot,
  type ConnectedAccount,
} from "@/lib/late-api";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

// Calculate the next occurrence of a given day name from today
const getNextDateForDay = (dayName: string): string => {
  const dayMap: Record<string, number> = {
    sunday: 0,
    monday: 1,
    tuesday: 2,
    wednesday: 3,
    thursday: 4,
    friday: 5,
    saturday: 6,
  };
  const targetDay = dayMap[dayName.toLowerCase()];
  if (targetDay === undefined) {
    return new Date().toISOString().split("T")[0];
  }
  const today = new Date();
  const currentDay = today.getDay();
  let daysAhead = targetDay - currentDay;
  if (daysAhead < 0) daysAhead += 7;
  if (daysAhead === 0) daysAhead = 0;
  const targetDate = new Date(today);
  targetDate.setDate(today.getDate() + daysAhead);
  return targetDate.toISOString().split("T")[0];
};

interface V2SchedulingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScheduled: (postId: string) => void;
  dayData: {
    day: string;
    caption: string;
    bestPostTime: string;
  };
  connectedAccounts: ConnectedAccount[];
  profileId: string;
  useQueue: boolean;
  imageUrl?: string;
  portalClass?: string;
  scale?: number;
}

/**
 * v2 port of src/components/content-calendar/SchedulingModal.tsx.
 * Same scheduling semantics: postNow / custom time / queue slot; identical
 * schedulePost payload (subreddit normalization, mediaUrls, publishNow).
 * sonner -> v2Toast; friendly-errors reused; portals re-themed.
 */
export const V2SchedulingModal = ({
  isOpen,
  onClose,
  onScheduled,
  dayData,
  connectedAccounts,
  profileId,
  useQueue,
  imageUrl,
  portalClass,
  scale = 1,
}: V2SchedulingModalProps) => {
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");
  const [timezone, setTimezone] = useState("America/New_York");
  const [selectedPlatforms, setSelectedPlatforms] = useState<Set<string>>(
    new Set(),
  );
  const [isScheduling, setIsScheduling] = useState(false);
  const [useCustomTime, setUseCustomTime] = useState(!useQueue);
  const [postNow, setPostNow] = useState(false);
  const [editedCaption, setEditedCaption] = useState(dayData.caption);
  const [subreddit, setSubreddit] = useState("");

  const hasReddit = connectedAccounts.some(
    (acc) => acc.platform.toLowerCase() === "reddit",
  );

  useEffect(() => {
    const dateForDay = getNextDateForDay(dayData.day);
    setSelectedDate(dateForDay);

    const defaultTime = dayData.bestPostTime.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
    if (defaultTime) {
      let hours = parseInt(defaultTime[1]);
      const minutes = defaultTime[2];
      const period = defaultTime[3].toUpperCase();

      if (period === "PM" && hours !== 12) hours += 12;
      if (period === "AM" && hours === 12) hours = 0;

      setSelectedTime(`${hours.toString().padStart(2, "0")}:${minutes}`);
    } else {
      setSelectedTime("09:00");
    }

    setSelectedPlatforms(new Set());
    setEditedCaption(dayData.caption);
  }, [dayData, connectedAccounts, isOpen]);

  const handleSchedule = async () => {
    if (selectedPlatforms.size === 0) {
      v2Toast.error({
        title: "No Platforms Selected",
        description: "Please select at least one platform",
      });
      return;
    }

    try {
      setIsScheduling(true);

      let scheduledTime: string;

      if (postNow) {
        scheduledTime = new Date().toISOString();
      } else if (useCustomTime) {
        scheduledTime = `${selectedDate}T${selectedTime}:00`;
      } else {
        const { nextSlot } = await getNextQueueSlot(profileId);
        scheduledTime = nextSlot;
      }

      const platforms = Array.from(selectedPlatforms).map((platform) => {
        const account = connectedAccounts.find(
          (acc) => acc.platform === platform,
        );

        console.log("Platform:", platform, "Account:", account);

        if (!account) {
          throw new Error(`No connected account found for ${platform}`);
        }

        if (!account.accountId) {
          throw new Error(`Account ID missing for ${platform}`);
        }

        return {
          platform: platform.toLowerCase(),
          accountId: account.accountId,
        };
      });

      const result = await schedulePost({
        caption: editedCaption,
        scheduledTime,
        timezone,
        platforms,
        mediaUrls: imageUrl ? [imageUrl] : undefined,
        publishNow: postNow,
        subreddit:
          hasReddit && subreddit.trim()
            ? subreddit.trim().replace(/^\/?(r\/)?/, "")
            : undefined,
      });

      v2Toast.success({
        title: postNow ? "✓ Post Published" : "✓ Post Scheduled",
        description: postNow
          ? `${dayData.day}'s post has been published successfully`
          : `${dayData.day}'s post has been scheduled successfully`,
      });

      onScheduled(result.post._id);
      onClose();
    } catch (error: any) {
      console.error("Scheduling error:", error);
      const { extractFriendlyError } = await import("@/utils/friendly-errors");
      const friendlyMessage = await extractFriendlyError(
        error,
        "Post scheduling",
      );
      v2Toast.error({
        title: "Scheduling Failed",
        description: friendlyMessage,
      });
    } finally {
      setIsScheduling(false);
    }
  };

  const togglePlatform = (platform: string) => {
    const newSet = new Set(selectedPlatforms);
    if (newSet.has(platform)) {
      newSet.delete(platform);
    } else {
      newSet.add(platform);
    }
    setSelectedPlatforms(newSet);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent
        className={`${portalClass ?? ""} max-w-lg max-h-[90vh] overflow-y-auto`}
        style={{ zoom: scale }}
      >
        <DialogHeader>
          <DialogTitle>Schedule {dayData.day}'s Post</DialogTitle>
          <DialogDescription>
            Choose when and where to publish this post
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Image Preview */}
          {imageUrl && (
            <div className="space-y-2">
              <Label>Image</Label>
              <div className="rounded-sm overflow-hidden border border-border">
                <img
                  src={imageUrl}
                  alt="Post visual"
                  className="w-full h-auto max-h-64 object-cover"
                />
              </div>
            </div>
          )}

          {/* Caption Editor */}
          <div className="space-y-2">
            <Label htmlFor="v2-schedule-caption">Caption</Label>
            <Textarea
              id="v2-schedule-caption"
              value={editedCaption}
              onChange={(e) => setEditedCaption(e.target.value)}
              rows={6}
              className="font-mono text-sm"
            />
          </div>

          {/* Post Now Toggle */}
          <div className="flex items-center space-x-2 p-3 rounded-sm bg-primary/10 border border-primary/30">
            <Checkbox
              id="postNow"
              checked={postNow}
              onCheckedChange={(checked) => setPostNow(!!checked)}
            />
            <label
              htmlFor="postNow"
              className="text-sm font-medium leading-none cursor-pointer"
            >
              🚀 Post immediately instead of scheduling
            </label>
          </div>

          {/* Time Selection Toggle */}
          {!postNow && useQueue && (
            <div className="flex items-center space-x-2 p-3 rounded-sm bg-muted">
              <Checkbox
                id="customTime"
                checked={useCustomTime}
                onCheckedChange={(checked) => setUseCustomTime(!!checked)}
              />
              <label
                htmlFor="customTime"
                className="text-sm font-medium leading-none cursor-pointer"
              >
                Use custom time instead of queue
              </label>
            </div>
          )}

          {/* Date & Time Inputs */}
          {!postNow && useCustomTime && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="date">📅 Date</Label>
                  <Input
                    id="date"
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="time">⏰ Time</Label>
                  <Input
                    id="time"
                    type="time"
                    value={selectedTime}
                    onChange={(e) => setSelectedTime(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="timezone">🌍 Timezone</Label>
                <Select value={timezone} onValueChange={setTimezone}>
                  <SelectTrigger id="timezone">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent
                    className={`${portalClass ?? ""} pointer-events-auto`}
                  >
                    <SelectItem value="America/New_York">
                      Eastern (ET)
                    </SelectItem>
                    <SelectItem value="America/Chicago">Central (CT)</SelectItem>
                    <SelectItem value="America/Denver">Mountain (MT)</SelectItem>
                    <SelectItem value="America/Los_Angeles">
                      Pacific (PT)
                    </SelectItem>
                    <SelectItem value="Europe/London">London (GMT)</SelectItem>
                    <SelectItem value="Europe/Paris">Paris (CET)</SelectItem>
                    <SelectItem value="Africa/Johannesburg">
                      South Africa (SAST)
                    </SelectItem>
                    <SelectItem value="Asia/Tokyo">Tokyo (JST)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </>
          )}

          {/* Subreddit Input (for Reddit) */}
          {hasReddit && selectedPlatforms.has("reddit") && (
            <div className="space-y-2">
              <Label htmlFor="subreddit">📋 Subreddit</Label>
              <Input
                id="subreddit"
                placeholder="e.g. smallbusiness, marketing, entrepreneur"
                value={subreddit}
                onChange={(e) => setSubreddit(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Enter the subreddit name without r/ prefix. Leave empty for your
                profile.
              </p>
            </div>
          )}

          {/* Platform Selection */}
          <div className="space-y-2">
            <Label>Post to:</Label>
            <div className="space-y-2 p-3 rounded-sm border border-border">
              {connectedAccounts.map((account) => {
                const isInstagramWithoutImage =
                  account.platform === "instagram" && !imageUrl;
                return (
                  <div
                    key={account.accountId}
                    className="flex items-center space-x-2"
                  >
                    <Checkbox
                      id={account.accountId}
                      checked={selectedPlatforms.has(account.platform)}
                      onCheckedChange={() => togglePlatform(account.platform)}
                      disabled={isInstagramWithoutImage}
                    />
                    <label
                      htmlFor={account.accountId}
                      className={`text-sm font-medium leading-none cursor-pointer flex items-center gap-2 ${
                        isInstagramWithoutImage ? "opacity-50" : ""
                      }`}
                    >
                      <span className="capitalize">{account.platform}</span>
                      <span className="text-muted-foreground">
                        (@{account.username})
                      </span>
                      {isInstagramWithoutImage && (
                        <span className="text-xs text-destructive">
                          (requires image)
                        </span>
                      )}
                    </label>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isScheduling}>
            Cancel
          </Button>
          <Button onClick={handleSchedule} disabled={isScheduling}>
            {isScheduling ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                {postNow ? "Publishing..." : "Scheduling..."}
              </>
            ) : postNow ? (
              "Post Now"
            ) : (
              "Schedule Post"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
