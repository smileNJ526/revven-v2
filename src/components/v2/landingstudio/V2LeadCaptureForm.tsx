import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 port of src/components/landing-page-studio/LeadCaptureForm.tsx.
 * Same `form_submissions` insert payload (incl. UTM/referrer/user_agent),
 * `send-lead-magnet` invoke, validation, and redirect/reset behavior.
 * Restyle only: sonner -> v2Toast.
 */

interface V2LeadCaptureFormProps {
  landingPageId: string;
  leadMagnetId?: string;
  formConfig: {
    fields: string[];
    submitText: string;
    redirectUrl?: string | null;
  };
  onSuccess?: () => void;
}

export function V2LeadCaptureForm({
  landingPageId,
  leadMagnetId,
  formConfig,
  onSuccess,
}: V2LeadCaptureFormProps) {
  const [formData, setFormData] = useState({
    email: "",
    first_name: "",
    last_name: "",
    phone: "",
    company: "",
  });
  const [marketingConsent, setMarketingConsent] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.email) {
      v2Toast.error({ title: "Email is required" });
      return;
    }

    if (formConfig.fields.includes("first_name") && !formData.first_name) {
      v2Toast.error({ title: "First name is required" });
      return;
    }

    setIsSubmitting(true);

    try {
      const urlParams = new URLSearchParams(window.location.search);

      const { data, error } = await supabase
        .from("form_submissions")
        .insert({
          landing_page_id: landingPageId,
          lead_magnet_id: leadMagnetId || null,
          email: formData.email,
          first_name: formData.first_name || null,
          last_name: formData.last_name || null,
          phone: formData.phone || null,
          company: formData.company || null,
          opted_in_marketing: marketingConsent,
          utm_source: urlParams.get("utm_source"),
          utm_medium: urlParams.get("utm_medium"),
          utm_campaign: urlParams.get("utm_campaign"),
          referrer: document.referrer || null,
          user_agent: navigator.userAgent,
        })
        .select()
        .single();

      if (error) throw error;

      if (leadMagnetId) {
        const { error: emailError } = await supabase.functions.invoke(
          "send-lead-magnet",
          {
            body: {
              submissionId: data.id,
              email: formData.email,
              firstName: formData.first_name,
            },
          },
        );

        if (emailError) {
          console.error("Email delivery error:", emailError);
          v2Toast({
            title: "Submitted successfully, but email delivery may be delayed",
          });
        } else {
          v2Toast.success({
            title: "Success! Check your email for the download link.",
          });
        }
      } else {
        v2Toast.success({
          title: "Thank you! Your submission has been received.",
        });
      }

      if (onSuccess) onSuccess();

      if (formConfig.redirectUrl) {
        setTimeout(() => {
          window.location.href = formConfig.redirectUrl!;
        }, 2000);
      } else {
        setFormData({
          email: "",
          first_name: "",
          last_name: "",
          phone: "",
          company: "",
        });
      }
    } catch (error) {
      console.error("Form submission error:", error);
      v2Toast.error({ title: "Failed to submit form. Please try again." });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-md space-y-4">
      {formConfig.fields.includes("email") && (
        <div>
          <Label htmlFor="lcf-email">Email Address *</Label>
          <Input
            id="lcf-email"
            type="email"
            required
            value={formData.email}
            onChange={(e) =>
              setFormData({ ...formData, email: e.target.value })
            }
            placeholder="you@example.com"
            className="mt-1"
          />
        </div>
      )}

      {formConfig.fields.includes("first_name") && (
        <div>
          <Label htmlFor="lcf-first-name">First Name *</Label>
          <Input
            id="lcf-first-name"
            required
            value={formData.first_name}
            onChange={(e) =>
              setFormData({ ...formData, first_name: e.target.value })
            }
            placeholder="John"
            className="mt-1"
          />
        </div>
      )}

      {formConfig.fields.includes("last_name") && (
        <div>
          <Label htmlFor="lcf-last-name">Last Name</Label>
          <Input
            id="lcf-last-name"
            value={formData.last_name}
            onChange={(e) =>
              setFormData({ ...formData, last_name: e.target.value })
            }
            placeholder="Doe"
            className="mt-1"
          />
        </div>
      )}

      {formConfig.fields.includes("phone") && (
        <div>
          <Label htmlFor="lcf-phone">Phone</Label>
          <Input
            id="lcf-phone"
            type="tel"
            value={formData.phone}
            onChange={(e) =>
              setFormData({ ...formData, phone: e.target.value })
            }
            placeholder="+1 (555) 000-0000"
            className="mt-1"
          />
        </div>
      )}

      {formConfig.fields.includes("company") && (
        <div>
          <Label htmlFor="lcf-company">Company</Label>
          <Input
            id="lcf-company"
            value={formData.company}
            onChange={(e) =>
              setFormData({ ...formData, company: e.target.value })
            }
            placeholder="Acme Inc."
            className="mt-1"
          />
        </div>
      )}

      <div className="flex items-start space-x-2 pt-2">
        <Checkbox
          id="lcf-marketing"
          checked={marketingConsent}
          onCheckedChange={(checked) => setMarketingConsent(checked as boolean)}
        />
        <label
          htmlFor="lcf-marketing"
          className="text-sm leading-tight text-muted-foreground"
        >
          I agree to receive marketing emails and updates
        </label>
      </div>

      <Button
        type="submit"
        size="lg"
        className="w-full"
        disabled={isSubmitting}
      >
        {isSubmitting ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Submitting...
          </>
        ) : (
          formConfig.submitText
        )}
      </Button>

      <p className="pt-2 text-center text-xs text-muted-foreground">
        We respect your privacy. Unsubscribe anytime.
      </p>
    </form>
  );
}
