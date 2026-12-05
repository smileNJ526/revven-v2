import { LeadMagnetSection } from "./LeadMagnetPreview";
import { ItemCard } from "./ItemCard";

interface SectionDisplayProps {
  section: LeadMagnetSection;
}

export function SectionDisplay({ section }: SectionDisplayProps) {
  return (
    <div className="space-y-6">
      <div className="border-l-4 border-primary pl-6">
        <h2 className="text-3xl font-bold text-foreground mb-2">
          {section.section_title}
        </h2>
        {section.section_description && (
          <p className="text-muted-foreground text-lg">
            {section.section_description}
          </p>
        )}
      </div>
      
      <div className="grid gap-6 md:grid-cols-2">
        {section.items.map((item, idx) => (
          <ItemCard key={idx} item={item} />
        ))}
      </div>
    </div>
  );
}
