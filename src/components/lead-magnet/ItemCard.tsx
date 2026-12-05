import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LeadMagnetItem } from "./LeadMagnetPreview";
import { HelpCircle, Wrench, Star, Zap } from "lucide-react";

interface ItemCardProps {
  item: LeadMagnetItem;
}

export function ItemCard({ item }: ItemCardProps) {
  const [activeTab, setActiveTab] = useState<'why' | 'how' | 'example' | 'tip'>('why');
  
  return (
    <Card className="p-6 hover:shadow-lg transition-shadow">
      <h3 className="text-xl font-bold mb-4 text-primary leading-tight">
        {item.item_title}
      </h3>
      
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
        <TabsList className="grid grid-cols-4 w-full mb-4">
          <TabsTrigger value="why" className="text-xs">
            <HelpCircle className="w-3 h-3 mr-1" />
            Why
          </TabsTrigger>
          <TabsTrigger value="how" className="text-xs">
            <Wrench className="w-3 h-3 mr-1" />
            How
          </TabsTrigger>
          <TabsTrigger value="example" className="text-xs">
            <Star className="w-3 h-3 mr-1" />
            Example
          </TabsTrigger>
          <TabsTrigger value="tip" className="text-xs">
            <Zap className="w-3 h-3 mr-1" />
            Tip
          </TabsTrigger>
        </TabsList>
        
        <TabsContent value="why" className="mt-0">
          <div className="text-sm leading-relaxed text-muted-foreground">
            {item.why}
          </div>
        </TabsContent>
        
        <TabsContent value="how" className="mt-0">
          <div className="text-sm leading-relaxed text-muted-foreground">
            {item.how}
          </div>
        </TabsContent>
        
        <TabsContent value="example" className="mt-0">
          <div className="bg-muted/50 p-4 rounded-lg border border-border">
            <div className="text-sm leading-relaxed text-muted-foreground">
              {item.example}
            </div>
          </div>
        </TabsContent>
        
        <TabsContent value="tip" className="mt-0">
          <div className="bg-accent/10 p-4 rounded-lg border-l-4 border-accent">
            <div className="text-sm leading-relaxed font-medium text-foreground">
              {item.pro_tip}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </Card>
  );
}
