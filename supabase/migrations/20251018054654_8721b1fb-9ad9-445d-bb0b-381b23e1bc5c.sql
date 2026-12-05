-- Create workspaces table
CREATE TABLE public.workspaces (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create workspace_members table (before policies that reference it)
CREATE TABLE public.workspace_members (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member',
  joined_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(workspace_id, user_id)
);

-- Create workspace_invites table
CREATE TABLE public.workspace_invites (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  invited_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT (now() + interval '7 days')
);

-- Enable RLS on all tables
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_invites ENABLE ROW LEVEL SECURITY;

-- Workspace policies
CREATE POLICY "Users can view workspaces they own or are members of"
ON public.workspaces
FOR SELECT
USING (
  owner_id = auth.uid() OR
  EXISTS (
    SELECT 1 FROM workspace_members
    WHERE workspace_id = workspaces.id AND user_id = auth.uid()
  )
);

CREATE POLICY "Beast users can create workspaces"
ON public.workspaces
FOR INSERT
WITH CHECK (
  auth.uid() = owner_id AND
  has_role(auth.uid(), 'beast'::app_role)
);

CREATE POLICY "Workspace owners can update their workspaces"
ON public.workspaces
FOR UPDATE
USING (auth.uid() = owner_id);

CREATE POLICY "Workspace owners can delete their workspaces"
ON public.workspaces
FOR DELETE
USING (auth.uid() = owner_id);

-- Workspace members policies
CREATE POLICY "Users can view members of their workspaces"
ON public.workspace_members
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM workspaces
    WHERE workspaces.id = workspace_id
    AND (workspaces.owner_id = auth.uid() OR EXISTS (
      SELECT 1 FROM workspace_members wm
      WHERE wm.workspace_id = workspaces.id AND wm.user_id = auth.uid()
    ))
  )
);

CREATE POLICY "Workspace owners and admins can add members"
ON public.workspace_members
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM workspaces w
    WHERE w.id = workspace_id
    AND (
      w.owner_id = auth.uid() OR
      EXISTS (
        SELECT 1 FROM workspace_members wm
        WHERE wm.workspace_id = w.id
        AND wm.user_id = auth.uid()
        AND wm.role IN ('owner', 'admin')
      )
    )
  )
);

CREATE POLICY "Workspace owners and admins can remove members"
ON public.workspace_members
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM workspaces w
    WHERE w.id = workspace_id
    AND (
      w.owner_id = auth.uid() OR
      EXISTS (
        SELECT 1 FROM workspace_members wm
        WHERE wm.workspace_id = w.id
        AND wm.user_id = auth.uid()
        AND wm.role IN ('owner', 'admin')
      )
    )
  )
);

CREATE POLICY "Workspace owners and admins can update member roles"
ON public.workspace_members
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM workspaces w
    WHERE w.id = workspace_id
    AND (
      w.owner_id = auth.uid() OR
      EXISTS (
        SELECT 1 FROM workspace_members wm
        WHERE wm.workspace_id = w.id
        AND wm.user_id = auth.uid()
        AND wm.role IN ('owner', 'admin')
      )
    )
  )
);

-- Workspace invites policies
CREATE POLICY "Users can view invites for their workspaces"
ON public.workspace_invites
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM workspaces w
    WHERE w.id = workspace_id
    AND (
      w.owner_id = auth.uid() OR
      EXISTS (
        SELECT 1 FROM workspace_members wm
        WHERE wm.workspace_id = w.id AND wm.user_id = auth.uid()
      )
    )
  ) OR
  email IN (SELECT email FROM profiles WHERE id = auth.uid())
);

CREATE POLICY "Workspace owners and admins can create invites"
ON public.workspace_invites
FOR INSERT
WITH CHECK (
  auth.uid() = invited_by AND
  EXISTS (
    SELECT 1 FROM workspaces w
    WHERE w.id = workspace_id
    AND (
      w.owner_id = auth.uid() OR
      EXISTS (
        SELECT 1 FROM workspace_members wm
        WHERE wm.workspace_id = w.id
        AND wm.user_id = auth.uid()
        AND wm.role IN ('owner', 'admin')
      )
    )
  )
);

CREATE POLICY "Invite recipients can update invite status"
ON public.workspace_invites
FOR UPDATE
USING (
  email IN (SELECT email FROM profiles WHERE id = auth.uid())
);

-- Add workspace_id to existing tables
ALTER TABLE public.prompts ADD COLUMN workspace_id UUID REFERENCES public.workspaces(id) ON DELETE SET NULL;
ALTER TABLE public.user_images ADD COLUMN workspace_id UUID REFERENCES public.workspaces(id) ON DELETE SET NULL;
ALTER TABLE public.trained_loras ADD COLUMN workspace_id UUID REFERENCES public.workspaces(id) ON DELETE SET NULL;

-- Create indexes for better performance
CREATE INDEX idx_workspace_members_workspace ON workspace_members(workspace_id);
CREATE INDEX idx_workspace_members_user ON workspace_members(user_id);
CREATE INDEX idx_workspace_invites_workspace ON workspace_invites(workspace_id);
CREATE INDEX idx_workspace_invites_email ON workspace_invites(email);
CREATE INDEX idx_prompts_workspace ON prompts(workspace_id);
CREATE INDEX idx_user_images_workspace ON user_images(workspace_id);
CREATE INDEX idx_trained_loras_workspace ON trained_loras(workspace_id);

-- Add trigger for workspace updated_at
CREATE TRIGGER update_workspaces_updated_at
BEFORE UPDATE ON public.workspaces
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Function to automatically add workspace owner as member
CREATE OR REPLACE FUNCTION add_owner_as_member()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.workspace_members (workspace_id, user_id, role)
  VALUES (NEW.id, NEW.owner_id, 'owner');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER add_owner_as_member_trigger
AFTER INSERT ON public.workspaces
FOR EACH ROW
EXECUTE FUNCTION add_owner_as_member();