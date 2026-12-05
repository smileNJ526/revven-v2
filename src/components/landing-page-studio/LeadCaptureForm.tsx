import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";

interface LeadCaptureFormProps {
  landingPageId: string;
  leadMagnetId?: string;
  formConfig: {
    fields: string[];
    submitText: string;
    redirectUrl?: string | null;
  };
  onSuccess?: () => void;
}

export function LeadCaptureForm({ 
  landingPageId, 
  leadMagnetId,
  formConfig,
  onSuccess 
}: LeadCaptureFormProps) {
  const [formData, setFormData] = useState({
    email: '',
    first_name: '',
    last_name: '',
    phone: '',
    company: ''
  });
  const [marketingConsent, setMarketingConsent] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.email) {
      toast.error("Email is required");
      return;
    }

    if (formConfig.fields.includes('first_name') && !formData.first_name) {
      toast.error("First name is required");
      return;
    }

    setIsSubmitting(true);

    try {
      // Get UTM parameters from URL
      const urlParams = new URLSearchParams(window.location.search);
      
      // Submit to database
      const { data, error } = await supabase
        .from('form_submissions')
        .insert({
          landing_page_id: landingPageId,
          lead_magnet_id: leadMagnetId || null,
          email: formData.email,
          first_name: formData.first_name || null,
          last_name: formData.last_name || null,
          phone: formData.phone || null,
          company: formData.company || null,
          opted_in_marketing: marketingConsent,
          utm_source: urlParams.get('utm_source'),
          utm_medium: urlParams.get('utm_medium'),
          utm_campaign: urlParams.get('utm_campaign'),
          referrer: document.referrer || null,
          user_agent: navigator.userAgent
        })
        .select()
        .single();

      if (error) throw error;

      // Trigger lead magnet delivery email if applicable
      if (leadMagnetId) {
        const { error: emailError } = await supabase.functions.invoke('send-lead-magnet', {
          body: {
            submissionId: data.id,
            email: formData.email,
            firstName: formData.first_name
          }
        });

        if (emailError) {
          console.error("Email delivery error:", emailError);
          toast.warning("Submitted successfully, but email delivery may be delayed");
        } else {
          toast.success("Success! Check your email for the download link.");
        }
      } else {
        toast.success("Thank you! Your submission has been received.");
      }
      
      // Call success callback
      if (onSuccess) onSuccess();
      
      // Handle redirect
      if (formConfig.redirectUrl) {
        setTimeout(() => {
          window.location.href = formConfig.redirectUrl!;
        }, 2000);
      } else {
        // Reset form
        setFormData({
          email: '',
          first_name: '',
          last_name: '',
          phone: '',
          company: ''
        });
      }

    } catch (error) {
      console.error('Form submission error:', error);
      toast.error('Failed to submit form. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-w-md mx-auto">
      {formConfig.fields.includes('email') && (
        <div>
          <Label htmlFor="email">Email Address *</Label>
          <Input
            id="email"
            type="email"
            required
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            placeholder="you@example.com"
            className="mt-1"
          />
        </div>
      )}

      {formConfig.fields.includes('first_name') && (
        <div>
          <Label htmlFor="first_name">First Name *</Label>
          <Input
            id="first_name"
            required
            value={formData.first_name}
            onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
            placeholder="John"
            className="mt-1"
          />
        </div>
      )}

      {formConfig.fields.includes('last_name') && (
        <div>
          <Label htmlFor="last_name">Last Name</Label>
          <Input
            id="last_name"
            value={formData.last_name}
            onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
            placeholder="Doe"
            className="mt-1"
          />
        </div>
      )}

      {formConfig.fields.includes('phone') && (
        <div>
          <Label htmlFor="phone">Phone</Label>
          <Input
            id="phone"
            type="tel"
            value={formData.phone}
            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            placeholder="+1 (555) 000-0000"
            className="mt-1"
          />
        </div>
      )}

      {formConfig.fields.includes('company') && (
        <div>
          <Label htmlFor="company">Company</Label>
          <Input
            id="company"
            value={formData.company}
            onChange={(e) => setFormData({ ...formData, company: e.target.value })}
            placeholder="Acme Inc."
            className="mt-1"
          />
        </div>
      )}

      <div className="flex items-start space-x-2 pt-2">
        <Checkbox
          id="marketing"
          checked={marketingConsent}
          onCheckedChange={(checked) => setMarketingConsent(checked as boolean)}
        />
        <label htmlFor="marketing" className="text-sm text-muted-foreground leading-tight">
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
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            Submitting...
          </>
        ) : (
          formConfig.submitText
        )}
      </Button>

      <p className="text-xs text-center text-muted-foreground pt-2">
        We respect your privacy. Unsubscribe anytime.
      </p>
    </form>
  );
}
