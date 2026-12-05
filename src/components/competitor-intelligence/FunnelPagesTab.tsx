import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Loader2, Plus, Trash2, RefreshCw, ExternalLink } from "lucide-react";
import { PricingComparisonTable } from "./PricingComparisonTable";
import { FunnelFlowDiagram } from "./FunnelFlowDiagram";
import { useV2PortalClass } from "@/hooks/v2-theme";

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

interface FunnelPagesTabProps {
  competitorId: string;
}

export function FunnelPagesTab({ competitorId }: FunnelPagesTabProps) {
  const portalClass = useV2PortalClass();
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
      toast.error("Failed to load funnel pages");
    } finally {
      setLoading(false);
    }
  };

  const handleAddPage = async () => {
    if (!newPage.url) {
      toast.error("Please enter a URL");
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

      toast.success("Funnel page added");
      setShowAddForm(false);
      setNewPage({ url: "", type: "upsell", order: 1 });
      
      // Auto-analyze the new page
      if (data) {
        analyzePage(data.id);
      }
      
      loadFunnelPages();
    } catch (error) {
      console.error("Error adding funnel page:", error);
      toast.error("Failed to add funnel page");
    }
  };

  const analyzePage = async (pageId: string) => {
    setAnalyzing(pageId);
    try {
      const { error } = await supabase.functions.invoke("analyze-funnel-page", {
        body: { funnel_page_id: pageId },
      });

      if (error) throw error;
      toast.success("Page analyzed successfully");
      loadFunnelPages();
    } catch (error) {
      console.error("Error analyzing page:", error);
      toast.error("Failed to analyze page");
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
      toast.success("Page deleted");
      loadFunnelPages();
    } catch (error) {
      console.error("Error deleting page:", error);
      toast.error("Failed to delete page");
    }
  };

  const getTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      upsell: "bg-green-500/10 text-green-500",
      downsell: "bg-blue-500/10 text-blue-500",
      order_form: "bg-purple-500/10 text-purple-500",
      thank_you: "bg-yellow-500/10 text-yellow-500",
      bump: "bg-orange-500/10 text-orange-500",
    };
    return colors[type] || "bg-gray-500/10 text-gray-500";
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <FunnelFlowDiagram funnelPages={funnelPages} />
        <PricingComparisonTable funnelPages={funnelPages} />
      </div>
      
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Funnel & Upsell Pages</h3>
          <p className="text-sm text-muted-foreground">
            Track and analyze their complete sales funnel
          </p>
        </div>
        <Button onClick={() => setShowAddForm(!showAddForm)} size="sm">
          <Plus className="h-4 w-4 mr-2" />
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
              <Label htmlFor="page-url">Page URL</Label>
              <Input
                id="page-url"
                type="url"
                placeholder="https://example.com/upsell"
                value={newPage.url}
                onChange={(e) => setNewPage({ ...newPage, url: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="page-type">Page Type</Label>
                <Select
                  value={newPage.type}
                  onValueChange={(value) => setNewPage({ ...newPage, type: value })}
                >
                  <SelectTrigger id="page-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className={portalClass}>
                    <SelectItem value="upsell">Upsell</SelectItem>
                    <SelectItem value="downsell">Downsell</SelectItem>
                    <SelectItem value="order_form">Order Form</SelectItem>
                    <SelectItem value="bump">Bump Offer</SelectItem>
                    <SelectItem value="thank_you">Thank You Page</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="sequence">Sequence Order</Label>
                <Input
                  id="sequence"
                  type="number"
                  min="1"
                  value={newPage.order}
                  onChange={(e) => setNewPage({ ...newPage, order: parseInt(e.target.value) })}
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
              No funnel pages added yet. Click "Add Page" to start tracking their sales funnel.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {funnelPages.map((page) => (
            <Card key={page.id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className={getTypeColor(page.page_type)}>
                        {page.page_type}
                      </Badge>
                      <span className="text-sm text-muted-foreground">
                        Step {page.sequence_order}
                      </span>
                    </div>
                    <CardTitle className="text-base">
                      {page.page_title || page.headline || "Analyzing..."}
                    </CardTitle>
                    <a
                      href={page.page_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-primary hover:underline flex items-center gap-1"
                    >
                      {page.page_url}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => analyzePage(page.id)}
                      disabled={analyzing === page.id}
                    >
                      {analyzing === page.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <RefreshCw className="h-4 w-4" />
                      )}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => deletePage(page.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              {page.analyzed_at && (
                <CardContent className="space-y-4">
                  {page.headline && (
                    <div>
                      <h4 className="font-semibold text-sm mb-1">Headline</h4>
                      <p className="text-sm text-muted-foreground">{page.headline}</p>
                    </div>
                  )}
                  {page.price_points && page.price_points.length > 0 && (
                    <div>
                      <h4 className="font-semibold text-sm mb-2">Pricing</h4>
                      <div className="flex flex-wrap gap-2">
                        {page.price_points.map((price: any, idx: number) => (
                          <Badge key={idx} variant="secondary">
                            {price.price} {price.payment_type === "recurring" && "/ mo"}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  {page.offer_details?.main_offer && (
                    <div>
                      <h4 className="font-semibold text-sm mb-1">Offer</h4>
                      <p className="text-sm text-muted-foreground">
                        {page.offer_details.main_offer}
                      </p>
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Last analyzed: {new Date(page.analyzed_at).toLocaleString()}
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
