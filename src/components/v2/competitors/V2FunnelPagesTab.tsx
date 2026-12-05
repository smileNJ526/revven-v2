import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Plus, Trash2, RefreshCw, ExternalLink } from "lucide-react";
import { V2PricingComparisonTable } from "./V2PricingComparisonTable";
import { V2FunnelFlowDiagram } from "./V2FunnelFlowDiagram";
import { getFunnelTypeColor } from "./funnelTypeColor";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 port of FunnelPagesTab. Same CRUD on competitor_funnel_pages +
 * analyze-funnel-page edge fn; delete is direct (matches v1, no confirm dialog).
 * Restyled to v2 tokens; sonner -> v2Toast; type colors via getFunnelTypeColor.
 */

interface FunnelPage {
  id: string;
  page_url: string;
  page_type: string;
  sequence_order: number;
  page_title: string | null;
  headline: string | null;
  offer_details: Record<string, any> | null;
  price_points: any[] | null;
  conversion_tactics: any[] | null;
  analyzed_at: string | null;
}

interface V2FunnelPagesTabProps {
  competitorId: string;
}

export function V2FunnelPagesTab({ competitorId }: V2FunnelPagesTabProps) {
  const [funnelPages, setFunnelPages] = useState<FunnelPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newPage, setNewPage] = useState({
    url: "",
    type: "upsell",
    order: 1,
  });

  useEffect(() => {
    loadFunnelPages();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [competitorId]);

  const loadFunnelPages = async () => {
    try {
      const { data, error } = await supabase
        .from("competitor_funnel_pages")
        .select("*")
        .eq("competitor_id", competitorId)
        .order("sequence_order");

      if (error) throw error;
      setFunnelPages((data || []) as FunnelPage[]);
    } catch (error) {
      console.error("Error loading funnel pages:", error);
      v2Toast.error({ title: "Failed to load funnel pages" });
    } finally {
      setLoading(false);
    }
  };

  const handleAddPage = async () => {
    if (!newPage.url) {
      v2Toast.error({ title: "Please enter a URL" });
      return;
    }

    try {
      const { data, error } = await supabase
        .from("competitor_funnel_pages")
        .insert({
          competitor_id: competitorId,
          page_url: newPage.url,
          page_type: newPage.type,
          sequence_order: newPage.order,
        })
        .select()
        .single();

      if (error) throw error;

      v2Toast.success({ title: "Funnel page added" });
      setShowAddForm(false);
      setNewPage({ url: "", type: "upsell", order: 1 });

      if (data) {
        analyzePage(data.id);
      }

      loadFunnelPages();
    } catch (error) {
      console.error("Error adding funnel page:", error);
      v2Toast.error({ title: "Failed to add funnel page" });
    }
  };

  const analyzePage = async (pageId: string) => {
    setAnalyzing(pageId);
    try {
      const { error } = await supabase.functions.invoke("analyze-funnel-page", {
        body: { funnel_page_id: pageId },
      });

      if (error) throw error;
      v2Toast.success({ title: "Page analyzed successfully" });
      loadFunnelPages();
    } catch (error) {
      console.error("Error analyzing page:", error);
      v2Toast.error({ title: "Failed to analyze page" });
    } finally {
      setAnalyzing(null);
    }
  };

  const deletePage = async (pageId: string) => {
    try {
      const { error } = await supabase
        .from("competitor_funnel_pages")
        .delete()
        .eq("id", pageId);

      if (error) throw error;
      v2Toast.success({ title: "Page deleted" });
      loadFunnelPages();
    } catch (error) {
      console.error("Error deleting page:", error);
      v2Toast.error({ title: "Failed to delete page" });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" aria-hidden />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <V2FunnelFlowDiagram funnelPages={funnelPages} />
        <V2PricingComparisonTable funnelPages={funnelPages} />
      </div>

      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Funnel & Upsell Pages</h3>
          <p className="text-sm text-muted-foreground">
            Track and analyze their complete sales funnel
          </p>
        </div>
        <Button onClick={() => setShowAddForm(!showAddForm)} size="sm">
          <Plus className="mr-2 h-4 w-4" aria-hidden />
          Add Page
        </Button>
      </div>

      {showAddForm && (
        <Card>
          <CardHeader>
            <CardTitle>Add Funnel Page</CardTitle>
            <CardDescription>
              Add a page from their sales funnel to analyze
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="v2-page-url">Page URL</Label>
              <Input
                id="v2-page-url"
                type="url"
                placeholder="https://example.com/upsell"
                value={newPage.url}
                onChange={(e) => setNewPage({ ...newPage, url: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="v2-page-type">Page Type</Label>
                <Select
                  value={newPage.type}
                  onValueChange={(value) =>
                    setNewPage({ ...newPage, type: value })
                  }
                >
                  <SelectTrigger id="v2-page-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="upsell">Upsell</SelectItem>
                    <SelectItem value="downsell">Downsell</SelectItem>
                    <SelectItem value="order_form">Order Form</SelectItem>
                    <SelectItem value="bump">Bump Offer</SelectItem>
                    <SelectItem value="thank_you">Thank You Page</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="v2-sequence">Sequence Order</Label>
                <Input
                  id="v2-sequence"
                  type="number"
                  min="1"
                  value={newPage.order}
                  onChange={(e) =>
                    setNewPage({ ...newPage, order: parseInt(e.target.value) })
                  }
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button onClick={handleAddPage}>Add & Analyze</Button>
              <Button variant="outline" onClick={() => setShowAddForm(false)}>
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {funnelPages.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-muted-foreground">
              No funnel pages added yet. Click "Add Page" to start tracking their
              sales funnel.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {funnelPages.map((page) => (
            <Card key={page.id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant="outline"
                        className={getFunnelTypeColor(page.page_type)}
                      >
                        {page.page_type}
                      </Badge>
                      <span className="text-sm text-muted-foreground">
                        Step {page.sequence_order}
                      </span>
                    </div>
                    <CardTitle className="text-base">
                      {page.page_title || page.headline || "Analyzing…"}
                    </CardTitle>
                    <a
                      href={page.page_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-sm text-primary hover:underline"
                    >
                      {page.page_url}
                      <ExternalLink className="h-3 w-3" aria-hidden />
                    </a>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => analyzePage(page.id)}
                      disabled={analyzing === page.id}
                      aria-label="Re-analyze page"
                    >
                      {analyzing === page.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                      ) : (
                        <RefreshCw className="h-4 w-4" aria-hidden />
                      )}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => deletePage(page.id)}
                      aria-label="Delete page"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              {page.analyzed_at && (
                <CardContent className="space-y-4">
                  {page.headline && (
                    <div>
                      <h4 className="mb-1 text-sm font-semibold">Headline</h4>
                      <p className="text-sm text-muted-foreground">
                        {page.headline}
                      </p>
                    </div>
                  )}
                  {page.price_points && page.price_points.length > 0 && (
                    <div>
                      <h4 className="mb-2 text-sm font-semibold">Pricing</h4>
                      <div className="flex flex-wrap gap-2">
                        {page.price_points.map((price: any, idx: number) => (
                          <Badge key={idx} variant="secondary">
                            {price.price}{" "}
                            {price.payment_type === "recurring" && "/ mo"}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  {page.offer_details?.main_offer && (
                    <div>
                      <h4 className="mb-1 text-sm font-semibold">Offer</h4>
                      <p className="text-sm text-muted-foreground">
                        {page.offer_details.main_offer}
                      </p>
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Last analyzed:{" "}
                    {new Date(page.analyzed_at).toLocaleString()}
                  </p>
                </CardContent>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
