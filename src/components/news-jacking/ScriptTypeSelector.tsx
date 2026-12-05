import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Film, Video, Radio } from "lucide-react";

interface ScriptTypeSelectorProps {
  scriptType: 'shorts' | 'long_form' | 'live';
  onScriptTypeChange: (type: 'shorts' | 'long_form' | 'live') => void;
  customAngle: string;
  onCustomAngleChange: (angle: string) => void;
  targetDuration: string;
  onTargetDurationChange: (duration: string) => void;
}

export const ScriptTypeSelector = ({
  scriptType,
  onScriptTypeChange,
  customAngle,
  onCustomAngleChange,
  targetDuration,
  onTargetDurationChange,
}: ScriptTypeSelectorProps) => {
  const scriptTypes = [
    {
      value: 'shorts' as const,
      label: 'Shorts',
      description: '30-60 second vertical video',
      icon: Film,
      color: 'bg-pink-500/10 border-pink-500/30 hover:border-pink-500',
    },
    {
      value: 'long_form' as const,
      label: 'Long-Form',
      description: '10-20 minute deep dive',
      icon: Video,
      color: 'bg-blue-500/10 border-blue-500/30 hover:border-blue-500',
    },
    {
      value: 'live' as const,
      label: 'Live Stream',
      description: 'Talking points & engagement',
      icon: Radio,
      color: 'bg-red-500/10 border-red-500/30 hover:border-red-500',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="glass-card p-6">
        <h3 className="text-lg font-semibold mb-4">Script Configuration</h3>
        
        {/* Script Type Selection */}
        <div className="space-y-3 mb-6">
          <Label>Script Type</Label>
          <div className="grid grid-cols-3 gap-3">
            {scriptTypes.map((type) => (
              <button
                key={type.value}
                onClick={() => onScriptTypeChange(type.value)}
                className={`p-4 rounded-lg border-2 text-left transition-all ${
                  scriptType === type.value
                    ? `${type.color} border-2`
                    : 'border-border hover:border-muted-foreground/50'
                }`}
              >
                <type.icon className={`h-5 w-5 mb-2 ${
                  scriptType === type.value ? 'text-primary' : 'text-muted-foreground'
                }`} />
                <p className="font-medium text-sm">{type.label}</p>
                <p className="text-xs text-muted-foreground">{type.description}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Duration (for long-form only) */}
        {scriptType === 'long_form' && (
          <div className="space-y-2 mb-6">
            <Label>Target Duration</Label>
            <Select value={targetDuration} onValueChange={onTargetDurationChange}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="8-10 minutes">8-10 minutes</SelectItem>
                <SelectItem value="10-15 minutes">10-15 minutes</SelectItem>
                <SelectItem value="15-20 minutes">15-20 minutes</SelectItem>
                <SelectItem value="20-30 minutes">20-30 minutes</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Custom Angle */}
        <div className="space-y-2">
          <Label>Your Unique Angle (Optional)</Label>
          <Textarea
            placeholder="e.g., How this affects small businesses, Why this matters for beginners, The contrarian take on this..."
            value={customAngle}
            onChange={(e) => onCustomAngleChange(e.target.value)}
            rows={3}
          />
          <p className="text-xs text-muted-foreground">
            Add your unique perspective or angle to differentiate from other creators
          </p>
        </div>
      </div>
    </div>
  );
};
