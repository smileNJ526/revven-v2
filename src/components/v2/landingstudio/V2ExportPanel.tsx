import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Download, Copy, FileText } from "lucide-react";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import type { BrandSettings } from "./V2BrandCustomization";
import DOMPurify from "dompurify";

/**
 * v2 port of src/components/landing-page-studio/ExportPanel.tsx.
 * Same generateHTML/DOMPurify sanitization + download/copy logic and copy.
 * Restyle only: sonner -> v2Toast.
 *
 * NOTE: The generated landing-page HTML string (Tailwind CDN classes such as
 * `bg-white text-gray-900`, inline hex colors from brandSettings, etc.) is the
 * EXPORTED OUTPUT — a standalone HTML document for the user's own hosting.
 * It is NOT app UI; those raw colors are intentionally kept verbatim.
 */

interface V2ExportPanelProps {
  generatedCopy: any;
  brandSettings: BrandSettings;
  templateId: string;
  businessName: string;
}

export function V2ExportPanel({
  generatedCopy,
  brandSettings,
  businessName,
}: V2ExportPanelProps) {
  // HTML escaping function (parity with v1)
  const escapeHTML = (str: string): string => {
    if (!str) return "";
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  };

  const generateHTML = () => {
    if (!generatedCopy) return "";

    const safeName = escapeHTML(businessName);
    const safeHeadline = escapeHTML(generatedCopy.hero?.headline || "");
    const safeSubheadline = escapeHTML(generatedCopy.hero?.subheadline || "");
    const safeCtaText = escapeHTML(generatedCopy.hero?.ctaText || "Get Started");
    const safeBenefitsHeadline = escapeHTML(
      generatedCopy.benefits?.headline || "",
    );
    const safeFinalHeadline = escapeHTML(generatedCopy.finalCta?.headline || "");
    const safeUrgencyText = escapeHTML(generatedCopy.finalCta?.urgencyText || "");
    const safeFinalCtaText = escapeHTML(generatedCopy.finalCta?.ctaText || "");

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' https://cdn.tailwindcss.com 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:;">
  <title>${safeName} - Landing Page</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    :root {
      --primary-color: ${brandSettings.primaryColor};
      --secondary-color: ${brandSettings.secondaryColor};
    }
    .btn-primary {
      background-color: var(--primary-color);
      color: white;
      padding: 1rem 2rem;
      border-radius: ${brandSettings.ctaButtonStyle === "pill" ? "9999px" : brandSettings.ctaButtonStyle === "sharp" ? "0" : "0.5rem"};
      font-weight: 600;
      transition: all 0.3s;
    }
    .btn-primary:hover {
      opacity: 0.9;
      transform: scale(1.05);
    }
  </style>
</head>
<body class="bg-white text-gray-900">
  <!-- Hero Section -->
  <section class="py-20 px-4 text-center">
    <div class="max-w-4xl mx-auto space-y-6">
      <h1 class="text-5xl md:text-6xl font-bold" style="color: var(--primary-color)">
        ${safeHeadline}
      </h1>
      <p class="text-xl text-gray-600">
        ${safeSubheadline}
      </p>

      <!-- Form -->
      <form class="max-w-md mx-auto space-y-4 mt-8" action="YOUR_FORM_HANDLER_URL_HERE" method="POST">
        <input type="text" name="first_name" placeholder="First Name" class="w-full px-4 py-3 border border-gray-300 rounded-sm" required />
        <input type="text" name="last_name" placeholder="Last Name" class="w-full px-4 py-3 border border-gray-300 rounded-sm" required />
        <input type="email" name="email" placeholder="Email Address" class="w-full px-4 py-3 border border-gray-300 rounded-sm" required />
        <input type="tel" name="phone" placeholder="Phone Number" class="w-full px-4 py-3 border border-gray-300 rounded-sm" />
        <button type="submit" class="btn-primary w-full">
          ${safeCtaText}
        </button>
      </form>
    </div>
  </section>

  <!-- Benefits Section -->
  ${
    generatedCopy.benefits
      ? `
  <section class="py-20 px-4 bg-gray-50">
    <div class="max-w-6xl mx-auto">
      <h2 class="text-4xl font-bold text-center mb-12">${safeBenefitsHeadline}</h2>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-8">
        ${
          generatedCopy.benefits.items
            ?.map(
              (benefit: any) => `
          <div class="text-center space-y-4">
            <div class="w-16 h-16 rounded-full mx-auto flex items-center justify-center" style="background-color: ${brandSettings.primaryColor}20">
              <span style="color: var(--primary-color); font-size: 2rem;">✓</span>
            </div>
            <h3 class="text-xl font-semibold">${escapeHTML(benefit.title || "")}</h3>
            <p class="text-gray-600">${escapeHTML(benefit.description || "")}</p>
          </div>
        `,
            )
            .join("") || ""
        }
      </div>
    </div>
  </section>
  `
      : ""
  }

  <!-- Final CTA Section -->
  ${
    generatedCopy.finalCta
      ? `
  <section class="py-20 px-4 text-center" style="background-color: ${brandSettings.primaryColor}10">
    <div class="max-w-4xl mx-auto space-y-6">
      <h2 class="text-4xl font-bold">${safeFinalHeadline}</h2>
      <p class="text-xl text-gray-700">${safeUrgencyText}</p>
      <button class="btn-primary">${safeFinalCtaText}</button>
    </div>
  </section>
  `
      : ""
  }

  <!-- INSTRUCTIONS:
    1. Copy this HTML
    2. Upload to your hosting platform or website builder
    3. Replace "YOUR_FORM_HANDLER_URL_HERE" with your form handler URL
    4. Test the form submission
    5. Publish your page
  -->
</body>
</html>`;
  };

  const sanitize = (html: string) =>
    DOMPurify.sanitize(html, {
      ALLOWED_TAGS: [
        "html",
        "head",
        "body",
        "meta",
        "title",
        "script",
        "style",
        "link",
        "section",
        "div",
        "h1",
        "h2",
        "h3",
        "p",
        "span",
        "button",
        "form",
        "input",
        "ol",
        "li",
        "a",
      ],
      ALLOWED_ATTR: [
        "charset",
        "name",
        "content",
        "http-equiv",
        "lang",
        "src",
        "href",
        "class",
        "style",
        "type",
        "placeholder",
        "required",
        "action",
        "method",
        "id",
        "for",
        "value",
      ],
      ALLOW_DATA_ATTR: false,
    });

  const downloadHTML = () => {
    const html = sanitize(generateHTML());

    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${businessName.toLowerCase().replace(/\s+/g, "-")}-landing-page.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    v2Toast.success({
      title: "HTML file downloaded!",
      description:
        "Content has been sanitized for security. Review before publishing.",
      duration: 5000,
    });
  };

  const copyHTML = () => {
    const html = sanitize(generateHTML());

    navigator.clipboard.writeText(html);
    v2Toast.success({
      title: "HTML copied to clipboard!",
      description: "Content has been sanitized for security.",
      duration: 4000,
    });
  };

  if (!generatedCopy) {
    return (
      <Card className="p-8">
        <p className="text-center text-muted-foreground">
          Generate copy first to export your landing page
        </p>
      </Card>
    );
  }

  return (
    <Card className="space-y-6 p-8">
      <div>
        <h2 className="mb-2 text-2xl font-bold">Export Your Landing Page</h2>
        <p className="text-muted-foreground">
          Download the HTML file for your website
        </p>
      </div>

      <div className="grid gap-4">
        <Button onClick={downloadHTML} size="lg" className="w-full">
          <Download className="mr-2 h-5 w-5" />
          Download HTML File
        </Button>

        <Button
          onClick={copyHTML}
          variant="outline"
          size="lg"
          className="w-full"
        >
          <Copy className="mr-2 h-5 w-5" />
          Copy HTML to Clipboard
        </Button>

        <Button variant="outline" size="lg" className="w-full">
          <FileText className="mr-2 h-5 w-5" />
          Download Setup Guide (PDF)
        </Button>
      </div>

      <Card className="space-y-4 bg-muted p-4">
        <h3 className="font-semibold">GHL Import Instructions</h3>
        <ol className="list-inside list-decimal space-y-2 text-sm text-muted-foreground">
          <li>Download the HTML file above</li>
          <li>In GHL, go to Sites → Funnels → Add New Page</li>
          <li>Add a "Custom Code" element to your page</li>
          <li>Paste the HTML code</li>
          <li>
            Replace YOUR_GHL_WEBHOOK_URL_HERE with your actual form webhook URL
          </li>
          <li>Test the form submission</li>
          <li>Publish your funnel</li>
        </ol>
        <p className="text-xs text-muted-foreground">
          Need help? Check out our video tutorial or contact support.
        </p>
      </Card>
    </Card>
  );
}
