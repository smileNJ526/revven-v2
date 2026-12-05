import { Users } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useWorkspace } from "@/contexts/WorkspaceContext";

export const WorkspaceSelector = () => {
  const { currentWorkspace, workspaces, setCurrentWorkspace } = useWorkspace();

  if (workspaces.length === 0) return null;

  return (
    <Select
      value={currentWorkspace?.id || ""}
      onValueChange={(value) => {
        const workspace = workspaces.find(w => w.id === value);
        if (workspace) setCurrentWorkspace(workspace);
      }}
    >
      <SelectTrigger className="w-[200px]">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4" />
          <SelectValue placeholder="Select workspace" />
        </div>
      </SelectTrigger>
      <SelectContent>
        {workspaces.map((workspace) => (
          <SelectItem key={workspace.id} value={workspace.id}>
            {workspace.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};