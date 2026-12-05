import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { HelpCircle, Upload, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 port of src/components/landing-page-studio/BusinessInfoForm.tsx.
 * Same fields, validation (min 20 chars), storage upload to
 * `landing-page-logos`, and copy. Restyle only: sonner -> v2Toast; portaled
 * Select/Tooltip re-themed via portalClass.
 */

interface V2BusinessInfoFormProps {
  data: BusinessInfoData;
  onChange: (data: BusinessInfoData) => void;
  onNext: () => void;
  portalClass?: string;
}

export interface BusinessInfoData {
  businessName: string;
  industry: string;
  landingPageGoal: string;
  targetAudience: string;
  mainOffer: string;
  websiteUrl?: string;
  logoUrl?: string;
}

const industries = [
  "Real Estate",
  "Coaching",
  "SaaS",
  "Local Services",
  "E-commerce",
  "Agency",
  "Artificial Intelligence",
  "Consulting",
  "Health & Wellness",
  "Financial Services",
  "Other",
];

const goals = [
  "Lead Generation",
  "Webinar Registration",
  "Product Launch",
  "Free Consultation",
  "Download Lead Magnet",
  "Book Appointment",
  "Request Quote",
];

export function V2BusinessInfoForm({
  data,
  onChange,
  onNext,
  portalClass,
}: V2BusinessInfoFormProps) {
  const { user } = useAuth();
  const [uploading, setUploading] = useState(false);
  const [, setLogoFile] = useState<File | null>(null);

  const isValid =
    data.businessName.length > 0 &&
    data.industry.length > 0 &&
    data.landingPageGoal.length > 0 &&
    data.targetAudience.length >= 20 &&
    data.mainOffer.length >= 20;

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    if (file.size > 2 * 1024 * 1024) {
      v2Toast.error({ title: "File size must be less than 2MB" });
      return;
    }

    setUploading(true);
    setLogoFile(file);

    try {
      const fileExt = file.name.split(".").pop();
      const filePath = `${user.id}/${crypto.randomUUID()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("landing-page-logos")
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from("landing-page-logos").getPublicUrl(filePath);

      onChange({ ...data, logoUrl: publicUrl });
      v2Toast.success({ title: "Logo uploaded successfully" });
    } catch (error) {
      console.error("Upload error:", error);
      v2Toast.error({ title: "Failed to upload logo" });
    } finally {
      setUploading(false);
    }
  };

  const removeLogo = () => {
    setLogoFile(null);
    onChange({ ...data, logoUrl: undefined });
  };

  return (
    <TooltipProvider>
      <Card className="mx-auto max-w-3xl p-8">
        <div className="space-y-6">
          <div>
            <h2 className="mb-2 text-2xl font-bold">Business Information</h2>
            <p className="text-muted-foreground">
              Tell us about your business so we can create the perfect landing
              page
            </p>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Label htmlFor="businessName">Business Name *</Label>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      aria-label="Business name help"
                    >
                      <HelpCircle className="h-4 w-4 text-muted-foreground" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent className={portalClass}>
                    <p className="max-w-xs">The name of your company or brand</p>
                  </TooltipContent>
                </Tooltip>
              </div>
              <Input
                id="businessName"
                value={data.businessName}
                onChange={(e) =>
                  onChange({ ...data, businessName: e.target.value })
                }
                placeholder="e.g., Acme Marketing Solutions"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="industry">Industry *</Label>
                <Select
                  value={data.industry}
                  onValueChange={(value) =>
                    onChange({ ...data, industry: value })
                  }
                >
                  <SelectTrigger id="industry">
                    <SelectValue placeholder="Select industry" />
                  </SelectTrigger>
                  <SelectContent className={portalClass}>
                    {industries.map((industry) => (
                      <SelectItem key={industry} value={industry}>
                        {industry}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="goal">Landing Page Goal *</Label>
                <Select
                  value={data.landingPageGoal}
                  onValueChange={(value) =>
                    onChange({ ...data, landingPageGoal: value })
                  }
                >
                  <SelectTrigger id="goal">
                    <SelectValue placeholder="Select goal" />
                  </SelectTrigger>
                  <SelectContent className={portalClass}>
                    {goals.map((goal) => (
                      <SelectItem key={goal} value={goal}>
                        {goal}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Label htmlFor="targetAudience">Target Audience *</Label>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      aria-label="Target audience help"
                    >
                      <HelpCircle className="h-4 w-4 text-muted-foreground" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent className={portalClass}>
                    <p className="max-w-xs">
                      Describe your ideal customer: demographics, pain points,
                      goals
                    </p>
                  </TooltipContent>
                </Tooltip>
              </div>
              <Textarea
                id="targetAudience"
                value={data.targetAudience}
                onChange={(e) =>
                  onChange({ ...data, targetAudience: e.target.value })
                }
                placeholder="e.g., Small business owners aged 30-50 who struggle with lead generation and want to grow their online presence..."
                rows={4}
                className="resize-none"
              />
              <p
                className={cn(
                  "text-xs",
                  data.targetAudience.length < 20
                    ? "text-destructive"
                    : "text-muted-foreground",
                )}
              >
                {data.targetAudience.length}/200 characters (min 20 required)
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Label htmlFor="mainOffer">Main Offer/Hook *</Label>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      aria-label="Main offer help"
                    >
                      <HelpCircle className="h-4 w-4 text-muted-foreground" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent className={portalClass}>
                    <p className="max-w-xs">
                      What are you offering? What problem does it solve? What
                      makes it unique?
                    </p>
                  </TooltipContent>
                </Tooltip>
              </div>
              <Textarea
                id="mainOffer"
                value={data.mainOffer}
                onChange={(e) =>
                  onChange({ ...data, mainOffer: e.target.value })
                }
                placeholder="e.g., Get 50+ qualified leads per month with our proven Facebook ads system. No long-term contracts, results in 30 days or your money back..."
                rows={4}
                className="resize-none"
              />
              <p
                className={cn(
                  "text-xs",
                  data.mainOffer.length < 20
                    ? "text-destructive"
                    : "text-muted-foreground",
                )}
              >
                {data.mainOffer.length}/500 characters (min 20 required)
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="websiteUrl">
                Business Website URL (optional)
              </Label>
              <Input
                id="websiteUrl"
                type="url"
                value={data.websiteUrl || ""}
                onChange={(e) =>
                  onChange({ ...data, websiteUrl: e.target.value })
                }
                placeholder="https://yourwebsite.com"
              />
              <p className="text-xs text-muted-foreground">
                We'll extract your brand colors from your website
              </p>
            </div>

            <div className="space-y-2">
              <Label>Upload Logo (optional)</Label>
              {!data.logoUrl ? (
                <label
                  htmlFor="logo-upload"
                  className="flex h-32 w-full cursor-pointer items-center justify-center rounded-sm border-2 border-dashed border-muted transition-colors hover:border-primary"
                >
                  <div className="text-center">
                    <Upload className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">
                      {uploading
                        ? "Uploading..."
                        : "Click to upload logo (max 2MB)"}
                    </p>
                  </div>
                  <input
                    id="logo-upload"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleLogoUpload}
                    disabled={uploading}
                  />
                </label>
              ) : (
                <div className="relative h-32 w-full overflow-hidden rounded-sm border-2 border-muted">
                  <img
                    src={data.logoUrl}
                    alt="Logo preview"
                    className="h-full w-full object-contain p-4"
                  />
                  <Button
                    size="icon"
                    variant="destructive"
                    className="absolute right-2 top-2"
                    onClick={removeLogo}
                    aria-label="Remove logo"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end">
            <Button onClick={onNext} disabled={!isValid} size="lg">
              Continue to Design
            </Button>
          </div>
        </div>
      </Card>
    </TooltipProvider>
  );
}
