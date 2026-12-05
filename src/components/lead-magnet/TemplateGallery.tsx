import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Check, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { industryTemplates, type IndustryTemplate } from "@/data/industry-templates";
import { useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import * as Icons from "lucide-react";

interface TemplateGalleryProps {
  selectedTemplateId: string | null;
  onSelectTemplate: (templateId: string) => void;
  onSkip: () => void;
}

export function TemplateGallery({ selectedTemplateId, onSelectTemplate, onSkip }: TemplateGalleryProps) {
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const filteredTemplates = industryTemplates.filter((template) => {
    const matchesCategory = categoryFilter === "all" || template.category === categoryFilter;
    const matchesSearch = template.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          template.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const allCategories = Array.from(new Set(industryTemplates.map(t => t.category)));

  const getIcon = (iconName: string) => {
    const Icon = (Icons as any)[iconName];
    return Icon ? <Icon className="w-8 h-8" /> : null;
  };

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2 mb-8">
        <h2 className="text-3xl font-bold text-foreground">Choose Your Industry</h2>
        <p className="text-muted-foreground">
          Select a template optimized for your industry with proven best practices
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
          <Input
            placeholder="Search industries..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="w-full sm:w-48">
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger>
              <SelectValue placeholder="Filter by Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {allCategories.map((category) => (
                <SelectItem key={category} value={category}>
                  {category}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredTemplates.map((template) => (
          <Card
            key={template.id}
            className={cn(
              "relative overflow-hidden cursor-pointer transition-all hover:shadow-lg hover:border-primary/50",
              selectedTemplateId === template.id && "ring-2 ring-primary border-primary"
            )}
            onClick={() => onSelectTemplate(template.id)}
          >
            {selectedTemplateId === template.id && (
              <div className="absolute top-4 right-4 z-10 bg-primary text-primary-foreground rounded-full p-1.5">
                <Check className="w-4 h-4" />
              </div>
            )}

            <div className="p-6 space-y-4">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center text-primary flex-shrink-0">
                  {getIcon(template.icon)}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-lg text-foreground mb-1 truncate">
                    {template.name}
                  </h3>
                  <Badge variant="secondary" className="text-xs">
                    {template.category}
                  </Badge>
                </div>
              </div>

              <p className="text-sm text-muted-foreground line-clamp-2">
                {template.description}
              </p>

              <div className="pt-2 flex items-center justify-between">
                <div className="text-xs text-muted-foreground">
                  {template.contentStrategy.optimalItemCount} items
                </div>
                <Button
                  size="sm"
                  variant={selectedTemplateId === template.id ? "default" : "outline"}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectTemplate(template.id);
                  }}
                >
                  {selectedTemplateId === template.id ? "Selected" : "Select"}
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {filteredTemplates.length === 0 && (
        <div className="text-center py-12 text-muted-foreground">
          No templates match your search. Try adjusting your filters.
        </div>
      )}

      <div className="flex justify-center pt-6">
        <Button variant="ghost" onClick={onSkip}>
          Skip & Customize Manually
        </Button>
      </div>
    </div>
  );
}
