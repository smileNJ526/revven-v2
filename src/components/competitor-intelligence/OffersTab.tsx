import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { Json } from "@/integrations/supabase/types";

interface Offer {
  id: string;
  offer_name: string;
  price: number;
  offer_type: string;
  payment_options: Json;
  bonuses: Json;
  guarantee: string | null;
  urgency_type: string;
  first_seen_date: string;
  last_seen_date: string;
  times_promoted: number;
  is_active: boolean;
}

interface OffersTabProps {
  competitorId: string;
}

export function OffersTab({ competitorId }: OffersTabProps) {
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadOffers();
  }, [competitorId]);

  const loadOffers = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('offers')
        .select('*')
        .eq('competitor_id', competitorId)
        .order('is_active', { ascending: false })
        .order('last_seen_date', { ascending: false });

      if (error) throw error;
      setOffers(data || []);
    } catch (error) {
      console.error('Error loading offers:', error);
    } finally {
      setLoading(false);
    }
  };

  const activeOffers = offers.filter(o => o.is_active);
  const inactiveOffers = offers.filter(o => !o.is_active);

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (offers.length === 0) {
    return (
      <div className="text-center py-12">
        <h3 className="text-lg font-semibold mb-2">No Offers Tracked Yet</h3>
        <p className="text-muted-foreground">
          Offers will appear here as they're detected in competitor emails
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold mb-4">💰 Active Offers ({activeOffers.length})</h3>
        <div className="space-y-4">
          {activeOffers.map(offer => (
            <Card key={offer.id} className="p-6">
              <div className="space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="font-semibold text-lg">{offer.offer_name}</h4>
                    <Badge variant="outline" className="mt-1">{offer.offer_type}</Badge>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-primary">
                      ${offer.price?.toFixed(2) || 'N/A'}
                    </div>
                    {offer.payment_options && Array.isArray(offer.payment_options) && offer.payment_options.length > 0 && (
                      <p className="text-sm text-muted-foreground mt-1">
                        {offer.payment_options.join(', ')}
                      </p>
                    )}
                  </div>
                </div>

                {offer.bonuses && Array.isArray(offer.bonuses) && offer.bonuses.length > 0 && (
                  <div>
                    <p className="text-sm font-medium mb-2">Bonuses ({offer.bonuses.length}):</p>
                    <ul className="list-disc list-inside text-sm text-muted-foreground space-y-1">
                      {offer.bonuses.map((bonus, idx) => (
                        <li key={idx}>{String(bonus)}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {offer.guarantee && (
                  <div>
                    <p className="text-sm font-medium">Guarantee:</p>
                    <p className="text-sm text-muted-foreground">{offer.guarantee}</p>
                  </div>
                )}

                {offer.urgency_type && offer.urgency_type !== 'none' && (
                  <div>
                    <p className="text-sm font-medium">Urgency:</p>
                    <Badge variant="secondary">{offer.urgency_type}</Badge>
                  </div>
                )}

                <div className="flex items-center justify-between pt-4 border-t text-sm text-muted-foreground">
                  <div>
                    <p>First Seen: {format(new Date(offer.first_seen_date), 'MMM d, yyyy')}</p>
                    <p>Last Promoted: {format(new Date(offer.last_seen_date), 'MMM d, yyyy')}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium">Times Promoted: {offer.times_promoted}</p>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>

      {inactiveOffers.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold mb-4">📊 Historical/Retired Offers ({inactiveOffers.length})</h3>
          <div className="space-y-3">
            {inactiveOffers.map(offer => (
              <Card key={offer.id} className="p-4 opacity-60">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium">{offer.offer_name}</h4>
                    <p className="text-sm text-muted-foreground">
                      Last seen: {format(new Date(offer.last_seen_date), 'MMM d, yyyy')}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">${offer.price?.toFixed(2)}</p>
                    <p className="text-sm text-muted-foreground">{offer.times_promoted} times</p>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {activeOffers.length > 0 && (
        <Card className="p-4 bg-muted/30">
          <h4 className="font-medium mb-2">💡 Insights:</h4>
          <ul className="text-sm text-muted-foreground space-y-1">
            <li>
              • Average offer price: $
              {(activeOffers.reduce((sum, o) => sum + (o.price || 0), 0) / activeOffers.length).toFixed(2)}
            </li>
            <li>
              • Most promoted: {activeOffers.sort((a, b) => b.times_promoted - a.times_promoted)[0]?.offer_name} 
              ({activeOffers.sort((a, b) => b.times_promoted - a.times_promoted)[0]?.times_promoted}x)
            </li>
          </ul>
        </Card>
      )}
    </div>
  );
}