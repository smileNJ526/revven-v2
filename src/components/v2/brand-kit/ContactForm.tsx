import type { FormEvent } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ContactDetails } from "./types";

interface ContactFormProps {
  contactDetails: ContactDetails;
  onChange: (field: keyof ContactDetails, value: string) => void;
  onSubmit: (e: FormEvent) => void;
}

export function ContactForm({
  contactDetails,
  onChange,
  onSubmit,
}: ContactFormProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Your contact details</CardTitle>
        <CardDescription>
          These appear on your business cards and letterhead. Social media assets
          use only your logo.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="bk-name">Full name *</Label>
              <Input
                id="bk-name"
                value={contactDetails.name}
                onChange={(e) => onChange("name", e.target.value)}
                placeholder="John Doe"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bk-email">Email *</Label>
              <Input
                id="bk-email"
                type="email"
                value={contactDetails.email}
                onChange={(e) => onChange("email", e.target.value)}
                placeholder="john@example.com"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="bk-phone">Phone</Label>
              <Input
                id="bk-phone"
                type="tel"
                value={contactDetails.phone}
                onChange={(e) => onChange("phone", e.target.value)}
                placeholder="+1 (555) 123-4567"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bk-website">Website</Label>
              <Input
                id="bk-website"
                type="url"
                value={contactDetails.website}
                onChange={(e) => onChange("website", e.target.value)}
                placeholder="www.example.com"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="bk-address">Business address</Label>
            <Input
              id="bk-address"
              value={contactDetails.address}
              onChange={(e) => onChange("address", e.target.value)}
              placeholder="123 Main St, City, State 12345"
            />
          </div>

          <p className="text-xs text-muted-foreground">
            Fields marked * are required. Phone, website, and address are optional.
          </p>

          <Button type="submit" size="lg" className="w-full">
            <Sparkles className="mr-2 h-4 w-4" />
            Generate brand kit
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
