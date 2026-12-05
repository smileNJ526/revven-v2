import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ExternalLink } from "lucide-react";
import { getFunnelTypeColor } from "./funnelTypeColor";

/**
 * v2 port of PricingComparisonTable. Same logic; token-based type colors.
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
  analyzed_at: string | null;
}

interface V2PricingComparisonTableProps {
  funnelPages: FunnelPage[];
}

export function V2PricingComparisonTable({
  funnelPages,
}: V2PricingComparisonTableProps) {
  if (funnelPages.length === 0) {
    return null;
  }

  const analyzedPages = funnelPages.filter((page) => page.analyzed_at);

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
                    <Badge
                      variant="outline"
                      className={getFunnelTypeColor(page.page_type)}
                    >
                      {page.page_type}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      <p className="text-sm font-medium">
                        {page.page_title || page.headline || "Untitled"}
                      </p>
                      {page.headline &&
                        page.page_title !== page.headline && (
                          <p className="line-clamp-2 text-xs text-muted-foreground">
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
                      <span className="text-xs text-muted-foreground">
                        No pricing
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    {page.offer_details?.main_offer ? (
                      <p className="line-clamp-3 text-xs text-muted-foreground">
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
                      className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                    >
                      View
                      <ExternalLink className="h-3 w-3" aria-hidden />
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
