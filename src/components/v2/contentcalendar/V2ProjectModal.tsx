import { useState, useEffect } from "react";
import { Info } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/contexts/AuthContext";
import type { BusinessProject } from "@/pages/V2ContentCalendar";

interface V2ProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (project: Omit<BusinessProject, "id" | "createdAt" | "updatedAt">) => void;
  editingProject: BusinessProject | null;
  brandVoices: any[];
  /** Re-theme + zoom for portaled Dialog/Select content. */
  portalClass?: string;
  scale?: number;
}

/**
 * v2 port of src/components/content-calendar/ProjectModal.tsx.
 * Same fields/validation/copy and onSave payload (incl. lateEnabled flag).
 * Restyle only: raw checkboxes -> shadcn Checkbox; portals re-themed.
 */
export const V2ProjectModal = ({
  isOpen,
  onClose,
  onSave,
  editingProject,
  brandVoices,
  portalClass,
  scale = 1,
}: V2ProjectModalProps) => {
  const { user } = useAuth();
  const [formData, setFormData] = useState({
    projectName: "",
    businessName: "",
    industry: "",
    targetAudience: "",
    mainOffering: "",
    uniqueValue: "",
    brandVoice: "Professional",
    primaryGoal: "Awareness",
    platform: "Instagram",
    lateEnabled: false,
    lateProfileId: "",
    autoScheduleEnabled: false,
    useQueue: false,
    knowledgeBase: "",
    brandVoiceId: "",
  });

  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  useEffect(() => {
    if (editingProject) {
      setFormData({
        projectName: editingProject.projectName,
        businessName: editingProject.businessName,
        industry: editingProject.industry,
        targetAudience: editingProject.targetAudience,
        mainOffering: editingProject.mainOffering,
        uniqueValue: editingProject.uniqueValue,
        brandVoice: editingProject.brandVoice,
        primaryGoal: editingProject.primaryGoal,
        platform: editingProject.platform,
        lateEnabled: !!(editingProject as any).lateProfileId,
        lateProfileId: (editingProject as any).lateProfileId || "",
        autoScheduleEnabled: (editingProject as any).autoScheduleEnabled || false,
        useQueue: (editingProject as any).useQueue || false,
        knowledgeBase: editingProject.knowledgeBase || "",
        brandVoiceId: editingProject.brandVoiceId || "",
      });
    } else {
      setFormData({
        projectName: "",
        businessName: "",
        industry: "",
        targetAudience: "",
        mainOffering: "",
        uniqueValue: "",
        brandVoice: "Professional",
        primaryGoal: "Awareness",
        platform: "Instagram",
        lateEnabled: false,
        lateProfileId: "",
        autoScheduleEnabled: false,
        useQueue: false,
        knowledgeBase: "",
        brandVoiceId: "",
      });
    }
    setErrors({});
  }, [editingProject, isOpen]);

  const validateForm = () => {
    const newErrors: { [key: string]: string } = {};

    if (!formData.projectName.trim())
      newErrors.projectName = "Project name is required";
    if (!formData.businessName.trim())
      newErrors.businessName = "Business name is required";
    if (!formData.industry.trim()) newErrors.industry = "Industry is required";
    if (!formData.targetAudience.trim())
      newErrors.targetAudience = "Target audience is required";
    if (!formData.mainOffering.trim())
      newErrors.mainOffering = "Main offering is required";
    if (!formData.uniqueValue.trim())
      newErrors.uniqueValue = "Unique value is required";

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (validateForm()) {
      onSave(formData);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent
        className={`${portalClass ?? ""} max-w-2xl max-h-[90vh] overflow-y-auto`}
        style={{ zoom: scale }}
      >
        <DialogHeader>
          <DialogTitle>
            {editingProject ? "Edit Project" : "New Project"}
          </DialogTitle>
          <DialogDescription>
            {editingProject
              ? "Update your business profile details"
              : "Create a business profile to generate content calendars"}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="projectName">Project Name *</Label>
            <Input
              id="projectName"
              placeholder="e.g., Main Instagram Account"
              value={formData.projectName}
              onChange={(e) =>
                setFormData({ ...formData, projectName: e.target.value })
              }
              className={errors.projectName ? "border-destructive" : ""}
            />
            {errors.projectName && (
              <p className="text-sm text-destructive">{errors.projectName}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="businessName">Business Name *</Label>
            <Input
              id="businessName"
              placeholder="Your business name"
              value={formData.businessName}
              onChange={(e) =>
                setFormData({ ...formData, businessName: e.target.value })
              }
              className={errors.businessName ? "border-destructive" : ""}
            />
            {errors.businessName && (
              <p className="text-sm text-destructive">{errors.businessName}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="industry">Industry *</Label>
            <Input
              id="industry"
              placeholder="e.g., Fitness Coaching, E-commerce"
              value={formData.industry}
              onChange={(e) =>
                setFormData({ ...formData, industry: e.target.value })
              }
              className={errors.industry ? "border-destructive" : ""}
            />
            {errors.industry && (
              <p className="text-sm text-destructive">{errors.industry}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="targetAudience">Target Audience *</Label>
            <Textarea
              id="targetAudience"
              placeholder="Demographics + pain points"
              value={formData.targetAudience}
              onChange={(e) =>
                setFormData({ ...formData, targetAudience: e.target.value })
              }
              rows={3}
              className={errors.targetAudience ? "border-destructive" : ""}
            />
            {errors.targetAudience && (
              <p className="text-sm text-destructive">{errors.targetAudience}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="mainOffering">Main Offering *</Label>
            <Input
              id="mainOffering"
              placeholder="What you sell/offer"
              value={formData.mainOffering}
              onChange={(e) =>
                setFormData({ ...formData, mainOffering: e.target.value })
              }
              className={errors.mainOffering ? "border-destructive" : ""}
            />
            {errors.mainOffering && (
              <p className="text-sm text-destructive">{errors.mainOffering}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="uniqueValue">Unique Value *</Label>
            <Input
              id="uniqueValue"
              placeholder="What makes you different"
              value={formData.uniqueValue}
              onChange={(e) =>
                setFormData({ ...formData, uniqueValue: e.target.value })
              }
              className={errors.uniqueValue ? "border-destructive" : ""}
            />
            {errors.uniqueValue && (
              <p className="text-sm text-destructive">{errors.uniqueValue}</p>
            )}
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="brandVoice">Brand Voice *</Label>
              <Select
                value={formData.brandVoice}
                onValueChange={(value) =>
                  setFormData({ ...formData, brandVoice: value })
                }
              >
                <SelectTrigger id="brandVoice">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className={portalClass}>
                  <SelectItem value="Professional">Professional</SelectItem>
                  <SelectItem value="Casual">Casual</SelectItem>
                  <SelectItem value="Witty">Witty</SelectItem>
                  <SelectItem value="Inspirational">Inspirational</SelectItem>
                  <SelectItem value="Educational">Educational</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="primaryGoal">Primary Goal *</Label>
              <Select
                value={formData.primaryGoal}
                onValueChange={(value) =>
                  setFormData({ ...formData, primaryGoal: value })
                }
              >
                <SelectTrigger id="primaryGoal">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className={portalClass}>
                  <SelectItem value="Awareness">Awareness</SelectItem>
                  <SelectItem value="Engagement">Engagement</SelectItem>
                  <SelectItem value="Leads">Leads</SelectItem>
                  <SelectItem value="Sales">Sales</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="platform">Platform *</Label>
            <Select
              value={formData.platform}
              onValueChange={(value) =>
                setFormData({ ...formData, platform: value })
              }
            >
              <SelectTrigger id="platform">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className={portalClass}>
                <SelectItem value="Instagram">Instagram</SelectItem>
                <SelectItem value="LinkedIn">LinkedIn</SelectItem>
                <SelectItem value="TikTok">TikTok</SelectItem>
                <SelectItem value="Twitter">Twitter</SelectItem>
                <SelectItem value="Facebook">Facebook</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Knowledge Base Section */}
          <div className="space-y-4 pt-4 border-t border-border">
            <div className="space-y-2">
              <Label className="text-lg font-semibold">
                📚 Knowledge Base / Brand Voice (Optional)
              </Label>
              <p className="text-sm text-muted-foreground">
                Select a knowledge base to train the AI with your brand voice,
                documents, or brand intelligence
              </p>
            </div>

            {brandVoices.length > 0 ? (
              <div className="space-y-2">
                <Label htmlFor="brandVoiceId">Select Knowledge Base</Label>
                <Select
                  value={formData.brandVoiceId || "none"}
                  onValueChange={(value) =>
                    setFormData({
                      ...formData,
                      brandVoiceId: value === "none" ? "" : value,
                    })
                  }
                >
                  <SelectTrigger id="brandVoiceId">
                    <SelectValue placeholder="None (use basic settings)" />
                  </SelectTrigger>
                  <SelectContent className={portalClass}>
                    <SelectItem value="none">
                      None (use basic settings)
                    </SelectItem>
                    {brandVoices.map((voice) => (
                      <SelectItem key={voice.id} value={voice.id}>
                        {voice.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Knowledge bases provide context from brand voices, documents,
                  and training data
                </p>
              </div>
            ) : (
              <Alert>
                <Info className="h-4 w-4" />
                <div>
                  <p className="text-sm font-medium">
                    No knowledge bases available
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Create knowledge bases in{" "}
                    <a href="/v2/knowledge-bases" className="underline">
                      Knowledge &amp; Brand
                    </a>{" "}
                    to use them here.
                  </p>
                </div>
              </Alert>
            )}
          </div>

          {/* Additional Training Section */}
          <div className="space-y-4 pt-4 border-t border-border">
            <div className="space-y-2">
              <Label className="text-lg font-semibold">
                📚 Additional Training (Optional)
              </Label>
              <p className="text-sm text-muted-foreground">
                Add extra brand guidelines or specific examples to further
                customize your content
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="knowledgeBase">Custom Training Material</Label>
              <Textarea
                id="knowledgeBase"
                placeholder="Add specific brand voice examples, company values, or unique messaging you want the AI to incorporate..."
                value={formData.knowledgeBase}
                onChange={(e) =>
                  setFormData({ ...formData, knowledgeBase: e.target.value })
                }
                rows={6}
                className="font-mono text-sm"
              />
              <p className="text-xs text-muted-foreground">
                💡 Already using proven viral templates - this is for additional
                brand-specific customization
              </p>
            </div>
          </div>

          {/* Social Media Scheduling Integration Section */}
          <div className="space-y-4 pt-4 border-t border-border">
            <div className="space-y-2">
              <Label className="text-lg font-semibold">
                📅 Schedule to Social Media
              </Label>
              <p className="text-sm text-muted-foreground">
                Enable automated posting directly to Instagram, Twitter,
                LinkedIn, and more
              </p>
            </div>

            {!user && (
              <Alert>
                <Info className="h-4 w-4" />
                <AlertDescription>
                  You must be logged in to enable social media scheduling. Please
                  sign in to continue.
                </AlertDescription>
              </Alert>
            )}

            <div className="flex items-center space-x-2">
              <Checkbox
                id="lateEnabled"
                checked={formData.lateEnabled}
                onCheckedChange={(checked) =>
                  setFormData({ ...formData, lateEnabled: !!checked })
                }
                disabled={!user}
              />
              <Label
                htmlFor="lateEnabled"
                className={`font-normal cursor-pointer ${!user ? "opacity-50" : ""}`}
              >
                Enable automated scheduling for this project
              </Label>
            </div>

            {formData.lateEnabled && (
              <>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="autoSchedule"
                    checked={formData.autoScheduleEnabled}
                    onCheckedChange={(checked) =>
                      setFormData({
                        ...formData,
                        autoScheduleEnabled: !!checked,
                      })
                    }
                  />
                  <Label
                    htmlFor="autoSchedule"
                    className="font-normal cursor-pointer"
                  >
                    Auto-schedule generated calendars
                  </Label>
                </div>

                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="useQueue"
                    checked={formData.useQueue}
                    onCheckedChange={(checked) =>
                      setFormData({ ...formData, useQueue: !!checked })
                    }
                  />
                  <Label
                    htmlFor="useQueue"
                    className="font-normal cursor-pointer"
                  >
                    Use smart queue for optimal posting times
                  </Label>
                </div>

                <div className="p-3 rounded-sm bg-muted/50 border border-border">
                  <p className="text-xs text-muted-foreground">
                    💡 After creating the project, connect your social accounts to
                    start scheduling posts
                  </p>
                </div>
              </>
            )}
          </div>

          <div className="flex gap-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button type="submit" className="flex-1">
              {editingProject ? "Update Project" : "Create Project"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
