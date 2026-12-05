import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ExternalLink } from "lucide-react";

interface FunnelPage {
  id: string;
  page_url: string;
  page_type: string;
  sequence_order: number;
  page_title: string | null;
  headline: string | null;
  offer_details: Record<string, any> | null;
  price_points: any[] | null;
  analyzed_at: string | null;
}

interface PricingComparisonTableProps {
  funnelPages: FunnelPage[];
}

export function PricingComparisonTable({ funnelPages }: PricingComparisonTableProps) {
  if (funnelPages.length === 0) {
    return null;
  }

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

  const analyzedPages = funnelPages.filter(page => page.analyzed_at);

  if (analyzedPages.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Complete Offer Stack</CardTitle>
        <CardDescription>
          Pricing comparison across the entire funnel sequence
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[80px]">Step</TableHead>
                <TableHead className="w-[120px]">Type</TableHead>
                <TableHead>Offer</TableHead>
                <TableHead className="w-[200px]">Pricing</TableHead>
                <TableHead className="w-[250px]">Main Offer Details</TableHead>
                <TableHead className="w-[100px]">Page</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {analyzedPages.map((page) => (
                <TableRow key={page.id}>
                  <TableCell className="font-medium">
                    {page.sequence_order}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={getTypeColor(page.page_type)}>
                      {page.page_type}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      <p className="font-medium text-sm">
                        {page.page_title || page.headline || "Untitled"}
                      </p>
                      {page.headline && page.page_title !== page.headline && (
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {page.headline}
                        </p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    {page.price_points && page.price_points.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {page.price_points.map((price: any, idx: number) => (
                          <Badge key={idx} variant="secondary" className="text-xs">
                            {price.price}
                            {price.payment_type === "recurring" && " /mo"}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">No pricing</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {page.offer_details?.main_offer ? (
                      <p className="text-xs text-muted-foreground line-clamp-3">
                        {page.offer_details.main_offer}
                      </p>
                    ) : (
                      <span className="text-xs text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <a
                      href={page.page_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-primary hover:underline inline-flex items-center gap-1"
                    >
                      View
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
