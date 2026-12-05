import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Download, Loader2, CheckCircle } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getFunctionAuthHeaders } from "@/lib/functionAuth";
import { toast } from "sonner";
import { downloadImage } from "@/lib/image-utils";
import { ContentPolicyModal } from "@/components/ContentPolicyModal";
import { extractContentPolicyError } from "@/utils/contentPolicyError";

const BRAND_ASSETS = [
  { name: "Standard Business Card", width: 3.5, height: 2, unit: "inches", pixelWidth: 1050, pixelHeight: 600, category: "Business Cards" },
  { name: "European Business Card", width: 85, height: 55, unit: "mm", pixelWidth: 1004, pixelHeight: 649, category: "Business Cards" },
  { name: "US Letter Letterhead", width: 8.5, height: 11, unit: "inches", pixelWidth: 2550, pixelHeight: 3300, category: "Letterhead" },
  { name: "A4 Letterhead", width: 210, height: 297, unit: "mm", pixelWidth: 2480, pixelHeight: 3508, category: "Letterhead" },
  { name: "Social Media Profile Picture", width: 1024, height: 1024, unit: "px", pixelWidth: 1024, pixelHeight: 1024, category: "Social Media" },
  { name: "Social Media Header/Banner", width: 1920, height: 1080, unit: "px", pixelWidth: 1920, pixelHeight: 1080, category: "Social Media" },
];

interface GeneratedAsset {
  name: string;
  url: string | null;
  status: "pending" | "generating" | "complete" | "error";
  category: string;
}

export default function BrandKit() {
  const [searchParams] = useSearchParams();
  const logoUrl = searchParams.get("logo");
  const companyName = searchParams.get("companyName") || "";
  const tagline = searchParams.get("tagline") || "";
  
  const [showForm, setShowForm] = useState(true);
  const [contactDetails, setContactDetails] = useState({
    name: "",
    email: "",
    website: "",
    address: "",
    phone: "",
  });
  
  const [assets, setAssets] = useState<GeneratedAsset[]>(
    BRAND_ASSETS.map(asset => ({
      name: asset.name,
      url: null,
      status: "pending" as const,
      category: asset.category,
    }))
  );
  
  const [contentPolicyError, setContentPolicyError] = useState<{
    isOpen: boolean;
    explanation: string;
  } | null>(null);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate required fields
    if (!contactDetails.name.trim()) {
      toast.error("Please enter your name");
      return;
    }
    if (!contactDetails.email.trim()) {
      toast.error("Please enter your email");
      return;
    }
    
    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(contactDetails.email)) {
      toast.error("Please enter a valid email address");
      return;
    }
    
    setShowForm(false);
  };

  const generateAsset = async (asset: typeof BRAND_ASSETS[0]) => {
    if (!logoUrl) throw new Error("No logo provided");

    let prompt = "";

    if (asset.category === "Social Media") {
      // Social media assets - different approach for profile vs header
      if (asset.name.includes("Profile")) {
        // Profile picture - ONLY the logo, no text or contact info
        prompt = `Create a clean, professional social media profile picture.
        Use ONLY the logo provided - no text, no contact information, no additional elements.
        The logo should be centered and optimized for profile picture display.
        Clean, simple background that makes the logo stand out.
        Design must be ${asset.width}${asset.unit} x ${asset.height}${asset.unit} (${asset.pixelWidth}x${asset.pixelHeight}px).`;
      } else {
        // Header/banner - logo with design elements
        prompt = `Create a professional social media header/banner design.
        ${companyName ? `Brand name: "${companyName}"` : ""}
        ${tagline ? `Tagline: "${tagline}"` : ""}
        
        Feature the logo prominently with modern design elements.
        Clean, professional layout that works across all social media platforms.
        NO contact information - focus on branding and visual appeal.
        Design must be ${asset.width}${asset.unit} x ${asset.height}${asset.unit} (${asset.pixelWidth}x${asset.pixelHeight}px).`;
      }
    } else {
      // Business cards and letterhead - include contact info
      const contactInfo = [
        contactDetails.name,
        contactDetails.email,
        contactDetails.phone,
        contactDetails.website,
        contactDetails.address,
      ].filter(Boolean).join(" • ");

      prompt = `Create a professional ${asset.name} design for a brand.
      ${companyName ? `Brand name: "${companyName}"` : ""}
      ${tagline ? `Tagline: "${tagline}"` : ""}
      ${contactInfo ? `Contact information: ${contactInfo}` : ""}
      
      The design should be clean, professional, and ready to use. Include the logo prominently.
      Include the contact information in an elegant, readable way.
      Design must be ${asset.width}${asset.unit} x ${asset.height}${asset.unit} (${asset.pixelWidth}x${asset.pixelHeight}px).
      Use a modern, professional layout with proper spacing and typography.`;
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Not authenticated");

    const { data, error } = await supabase.functions.invoke("edit-image", {
      body: {
        imageUrl: logoUrl,
        prompt: prompt,
        width: asset.pixelWidth,
        height: asset.pixelHeight,
      },
      headers: await getFunctionAuthHeaders(),
    });

    if (error) throw error;
    return data.imageUrl;
  };

  useEffect(() => {
    if (!logoUrl) {
      toast.error("No logo provided. Please generate a logo first.");
      return;
    }

    // Only start generation after form is submitted
    if (showForm) return;

    const generateAllAssets = async () => {
      for (let i = 0; i < BRAND_ASSETS.length; i++) {
        const asset = BRAND_ASSETS[i];
        
        // Update status to generating
        setAssets(prev => prev.map((a, idx) => 
          idx === i ? { ...a, status: "generating" as const } : a
        ));

        try {
          const imageUrl = await generateAsset(asset);
          
          // Update with generated URL
          setAssets(prev => prev.map((a, idx) => 
            idx === i ? { ...a, url: imageUrl, status: "complete" as const } : a
          ));
        } catch (error) {
          console.error(`Failed to generate ${asset.name}:`, error);
          
          // Check for content policy violation
          const policyError = await extractContentPolicyError(error);
          if (policyError) {
            setContentPolicyError({
              isOpen: true,
              explanation: policyError.explanation
            });
          }
          
          setAssets(prev => prev.map((a, idx) => 
            idx === i ? { ...a, status: "error" as const } : a
          ));
        }
      }
      
      toast.success("All brand assets generated!");
    };

    generateAllAssets();
  }, [logoUrl, companyName, tagline, showForm]);

  const handleDownload = async (assetName: string, url: string, format: 'png' | 'jpg') => {
    try {
      const filename = assetName.toLowerCase().replace(/\s+/g, "-");
      await downloadImage(url, filename, format);
      toast.success(`Asset downloaded as ${format.toUpperCase()}!`);
    } catch (error) {
      console.error("Download error:", error);
      toast.error("Failed to download asset");
    }
  };

  const completedCount = assets.filter(a => a.status === "complete").length;
  const totalCount = assets.length;

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-background to-muted/20">
      <div className="container mx-auto px-4 py-8 pt-24">
        <div className="text-center mb-12">
          <h1 className="text-5xl font-bold mb-4 bg-clip-text text-transparent bg-gradient-to-r from-primary via-secondary to-accent">
            Brand Kit Builder
          </h1>
          <p className="text-xl text-muted-foreground mb-6">
            {showForm ? "Enter your contact details to begin" : "Generating all brand assets automatically"}
          </p>
          {companyName && (
            <div className="inline-flex items-center gap-2 bg-primary/10 px-4 py-2 rounded-full">
              <span className="font-semibold">{companyName}</span>
              {tagline && <span className="text-muted-foreground">• {tagline}</span>}
            </div>
          )}
          {!showForm && (
            <div className="mt-6">
              <div className="text-lg font-medium">
                Progress: {completedCount} / {totalCount} assets complete
              </div>
              <div className="w-full max-w-md mx-auto mt-2 bg-muted rounded-full h-3 overflow-hidden">
                <div 
                  className="bg-primary h-full transition-all duration-500"
                  style={{ width: `${(completedCount / totalCount) * 100}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {logoUrl && (
          <Card className="glass-card max-w-md mx-auto mb-8">
            <CardHeader>
              <CardTitle>Your Logo</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="bg-white rounded-sm p-4 flex items-center justify-center border">
                <img src={logoUrl} alt="Your logo" className="max-h-32 object-contain" />
              </div>
            </CardContent>
          </Card>
        )}

        {showForm && (
          <Card className="glass-card max-w-2xl mx-auto mb-12">
            <CardHeader>
              <CardTitle>Contact Details</CardTitle>
              <CardDescription>
                These details will be included on your business cards and letterhead
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleFormSubmit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Name *</Label>
                    <Input
                      id="name"
                      value={contactDetails.name}
                      onChange={(e) => setContactDetails(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="John Doe"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email *</Label>
                    <Input
                      id="email"
                      type="email"
                      value={contactDetails.email}
                      onChange={(e) => setContactDetails(prev => ({ ...prev, email: e.target.value }))}
                      placeholder="john@example.com"
                      required
                    />
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="phone">Phone (Optional)</Label>
                    <Input
                      id="phone"
                      type="tel"
                      value={contactDetails.phone}
                      onChange={(e) => setContactDetails(prev => ({ ...prev, phone: e.target.value }))}
                      placeholder="+1 (555) 123-4567"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="website">Website (Optional)</Label>
                    <Input
                      id="website"
                      type="url"
                      value={contactDetails.website}
                      onChange={(e) => setContactDetails(prev => ({ ...prev, website: e.target.value }))}
                      placeholder="www.example.com"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="address">Business Address (Optional)</Label>
                  <Input
                    id="address"
                    value={contactDetails.address}
                    onChange={(e) => setContactDetails(prev => ({ ...prev, address: e.target.value }))}
                    placeholder="123 Main St, City, State 12345"
                  />
                </div>

                <Button type="submit" className="w-full" size="lg">
                  Generate Brand Kit
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Business Cards */}
        {!showForm && (
        <>
        <div className="mb-12">
          <h2 className="text-3xl font-bold mb-6">Business Cards</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {assets.filter(a => a.category === "Business Cards").map((asset, idx) => (
              <Card key={idx} className="glass-card">
                <CardHeader>
                  <CardTitle className="text-lg">{asset.name}</CardTitle>
                </CardHeader>
                <CardContent>
                  {asset.status === "pending" && (
                    <div className="h-48 bg-muted rounded-sm flex items-center justify-center">
                      <p className="text-muted-foreground">Waiting to generate...</p>
                    </div>
                  )}
                  {asset.status === "generating" && (
                    <div className="h-48 bg-muted rounded-sm flex flex-col items-center justify-center gap-3">
                      <Loader2 className="h-8 w-8 animate-spin text-primary" />
                      <p className="text-sm text-muted-foreground">Generating...</p>
                    </div>
                  )}
                  {asset.status === "complete" && asset.url && (
                    <div className="space-y-3">
                      <div className="bg-white rounded-sm p-4 border">
                        <img src={asset.url} alt={asset.name} className="w-full h-auto" />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          onClick={() => handleDownload(asset.name, asset.url!, 'png')}
                          variant="outline"
                        >
                          <Download className="mr-2 h-4 w-4" />
                          PNG
                        </Button>
                        <Button
                          onClick={() => handleDownload(asset.name, asset.url!, 'jpg')}
                          variant="outline"
                        >
                          <Download className="mr-2 h-4 w-4" />
                          JPG
                        </Button>
                      </div>
                    </div>
                  )}
                  {asset.status === "error" && (
                    <div className="h-48 bg-destructive/10 rounded-sm flex items-center justify-center">
                      <p className="text-destructive">Failed to generate</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* Letterhead */}
        <div className="mb-12">
          <h2 className="text-3xl font-bold mb-6">Letterhead</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {assets.filter(a => a.category === "Letterhead").map((asset, idx) => (
              <Card key={idx} className="glass-card">
                <CardHeader>
                  <CardTitle className="text-lg">{asset.name}</CardTitle>
                </CardHeader>
                <CardContent>
                  {asset.status === "pending" && (
                    <div className="h-96 bg-muted rounded-sm flex items-center justify-center">
                      <p className="text-muted-foreground">Waiting to generate...</p>
                    </div>
                  )}
                  {asset.status === "generating" && (
                    <div className="h-96 bg-muted rounded-sm flex flex-col items-center justify-center gap-3">
                      <Loader2 className="h-8 w-8 animate-spin text-primary" />
                      <p className="text-sm text-muted-foreground">Generating...</p>
                    </div>
                  )}
                  {asset.status === "complete" && asset.url && (
                    <div className="space-y-3">
                      <div className="bg-white rounded-sm p-4 border">
                        <img src={asset.url} alt={asset.name} className="w-full h-auto" />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          onClick={() => handleDownload(asset.name, asset.url!, 'png')}
                          variant="outline"
                        >
                          <Download className="mr-2 h-4 w-4" />
                          PNG
                        </Button>
                        <Button
                          onClick={() => handleDownload(asset.name, asset.url!, 'jpg')}
                          variant="outline"
                        >
                          <Download className="mr-2 h-4 w-4" />
                          JPG
                        </Button>
                      </div>
                    </div>
                  )}
                  {asset.status === "error" && (
                    <div className="h-96 bg-destructive/10 rounded-sm flex items-center justify-center">
                      <p className="text-destructive">Failed to generate</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* Social Media */}
        <div className="mb-12">
          <h2 className="text-3xl font-bold mb-6">Social Media Assets</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {assets.filter(a => a.category === "Social Media").map((asset, idx) => (
              <Card key={idx} className="glass-card">
                <CardHeader>
                  <CardTitle className="text-lg">{asset.name}</CardTitle>
                </CardHeader>
                <CardContent>
                  {asset.status === "pending" && (
                    <div className="h-48 bg-muted rounded-sm flex items-center justify-center">
                      <p className="text-muted-foreground text-sm text-center px-4">Waiting...</p>
                    </div>
                  )}
                  {asset.status === "generating" && (
                    <div className="h-48 bg-muted rounded-sm flex flex-col items-center justify-center gap-3">
                      <Loader2 className="h-8 w-8 animate-spin text-primary" />
                      <p className="text-sm text-muted-foreground">Generating...</p>
                    </div>
                  )}
                  {asset.status === "complete" && asset.url && (
                    <div className="space-y-3">
                      <div className="bg-white rounded-sm p-4 border">
                        <img src={asset.url} alt={asset.name} className="w-full h-auto" />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          onClick={() => handleDownload(asset.name, asset.url!, 'png')}
                          variant="outline"
                        >
                          <Download className="mr-2 h-4 w-4" />
                          PNG
                        </Button>
                        <Button
                          onClick={() => handleDownload(asset.name, asset.url!, 'jpg')}
                          variant="outline"
                        >
                          <Download className="mr-2 h-4 w-4" />
                          JPG
                        </Button>
                      </div>
                    </div>
                  )}
                  {asset.status === "error" && (
                    <div className="h-48 bg-destructive/10 rounded-sm flex items-center justify-center">
                      <p className="text-destructive text-sm">Failed</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
        </>
        )}
      </div>
      
      {/* Content Policy Violation Modal */}
      <ContentPolicyModal
        isOpen={contentPolicyError?.isOpen || false}
        onClose={() => setContentPolicyError(null)}
        explanation={contentPolicyError?.explanation || ''}
        featureType="image"
      />
    </div>
  );
}
