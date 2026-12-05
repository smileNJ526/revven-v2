# Tools System - Complete Architecture Documentation

## Executive Summary

This document provides comprehensive technical documentation for the AI Tools system, including database schema, access control implementation, frontend patterns, and administrative interfaces. The system manages 15+ dynamic AI tools with role-based access control and admin management capabilities.

---

## 1. Database Schema

### 1.1 Tools Table (Primary)

The `tools` table is the central registry for all dynamic AI tools manageable by admins.

```sql
CREATE TABLE public.tools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  is_active BOOLEAN NOT NULL DEFAULT true,
  title TEXT NOT NULL,
  description TEXT,
  image_url TEXT,
  system_prompt TEXT NOT NULL
);

-- Enable Row-Level Security
ALTER TABLE public.tools ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Anyone can view active tools"
  ON public.tools FOR SELECT
  USING (is_active = true);

CREATE POLICY "Admins can insert tools"
  ON public.tools FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update tools"
  ON public.tools FOR UPDATE
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete tools"
  ON public.tools FOR DELETE
  USING (has_role(auth.uid(), 'admin'::app_role));
```

**Column Descriptions:**
- `id`: Unique identifier for the tool
- `title`: Display name shown to users
- `description`: User-facing explanation of tool capabilities
- `image_url`: Thumbnail image URL (typically from storage bucket or external)
- `system_prompt`: **CRITICAL** - Contains AI personality and behavior instructions
- `is_active`: Controls visibility to non-admin users (admins always see all)
- `created_by`: User who created the tool (typically admin)
- `created_at/updated_at`: Standard audit timestamps

**Example Row:**
```json
{
  "id": "fa5d54a8-6454-4a11-a2fb-a36dc27fa196",
  "title": "Sora 2 Prompt Creator",
  "description": "Create professional Sora 2 video prompts through an interactive conversation...",
  "image_url": "/sora-2-thumbnail.png",
  "system_prompt": "You are a visionary creative director specializing in AI video generation...",
  "is_active": true,
  "created_at": "2025-10-18T05:54:35.903096Z"
}
```

---

### 1.2 User Roles System

**CRITICAL SECURITY**: Roles MUST be stored in a separate table to prevent privilege escalation attacks.

```sql
-- Role enumeration
CREATE TYPE public.app_role AS ENUM (
  'admin',       -- Full system access, tool management
  'beast',       -- All tools including Competitor Intelligence
  'elite_member',-- Most tools excluding Beast-only features
  'user'         -- Basic/Free tier (no tool access)
);

-- User roles table
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL,
  UNIQUE(user_id, role)
);

-- Enable RLS
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Users can view their own roles
CREATE POLICY "Users can view their own roles"
  ON public.user_roles FOR SELECT
  USING (auth.uid() = user_id);

-- Admins can view all roles  
CREATE POLICY "Admins can view all roles"
  ON public.user_roles FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role));
```

**Why Separate Roles Table?**
1. **Security**: Prevents client-side manipulation of role data
2. **Flexibility**: Users can have multiple roles simultaneously
3. **Auditability**: Clear role assignment history
4. **Scalability**: Easy to add new roles without schema changes

---

### 1.3 Benefit Templates Table

**STATUS**: This table **DOES NOT EXIST** in the current implementation.

**Current Approach**: Tool access is determined by direct role checks in application code rather than a database-driven benefits mapping system.

**If Implemented, Recommended Schema:**
```sql
-- This is a RECOMMENDED schema, not currently implemented
CREATE TABLE public.benefit_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tool_id UUID REFERENCES public.tools(id) ON DELETE CASCADE,
  required_role app_role NOT NULL,
  is_enabled BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(tool_id, required_role)
);

-- Example usage:
-- INSERT INTO benefit_templates (tool_id, required_role) VALUES
-- ('tool-uuid-1', 'elite_member'),  -- This tool requires Elite
-- ('tool-uuid-2', 'beast');         -- This tool requires Beast
```

**Why Not Implemented?**
- Current system has only 2 access tiers (Elite/Beast) beyond free users
- Hard-coded role checks are simpler and more maintainable at this scale
- Most tools follow a binary pattern: Elite+ or Beast-only

---

### 1.4 Related Database Objects

#### Profiles View (for convenience)
```sql
-- View that joins profiles with role flags
CREATE VIEW profiles_with_roles AS
SELECT 
  p.*,
  EXISTS(SELECT 1 FROM user_roles WHERE user_id = p.id AND role = 'admin') as is_admin,
  EXISTS(SELECT 1 FROM user_roles WHERE user_id = p.id AND role = 'beast') as is_beast,
  EXISTS(SELECT 1 FROM user_roles WHERE user_id = p.id AND role = 'elite_member') as is_elite
FROM profiles p;
```

This view simplifies frontend queries by pre-computing role flags.

---

## 2. Access Control System

### 2.1 Core Security Function: has_role()

**CRITICAL**: This function uses `SECURITY DEFINER` to prevent infinite RLS recursion.

```sql
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER  -- Execute with function owner's privileges
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;
```

**How It Works:**
1. **SECURITY DEFINER**: Executes with elevated privileges, bypassing RLS
2. **STABLE**: Indicates function won't modify data, allows query optimization
3. **SET search_path**: Prevents search path manipulation attacks

**Why SECURITY DEFINER?**
Without it, calling `has_role()` within an RLS policy on `user_roles` would trigger infinite recursion:
```
RLS policy → has_role() → SELECT user_roles → RLS policy → has_role() → ...
```

Using SECURITY DEFINER breaks this cycle by executing the role check without triggering RLS.

---

### 2.2 Tier-Based Access Matrix

| User Tier | Role | Tools Access | Admin Tools | Notes |
|-----------|------|--------------|-------------|-------|
| **Free/Basic** | `user` | ❌ None | ❌ No | Paywalled at page level |
| **Elite (Pro)** | `elite_member` | ✅ 14+ tools | ❌ No | Excludes Competitor Intelligence |
| **Beast** | `beast` | ✅ All 15+ tools | ❌ No | Includes Competitor Intelligence |
| **Admin** | `admin` | ✅ All tools | ✅ Yes | Full system access |

**Tool-Specific Access Rules:**
```typescript
const accessRules = {
  // Most tools: Elite, Beast, Admin
  "Book Cover Generator": ["elite_member", "beast", "admin"],
  "App Designer": ["elite_member", "beast", "admin"],
  "Email Generator": ["elite_member", "beast", "admin"],
  "VSL Generator": ["elite_member", "beast", "admin"],
  "Logo Generator": ["elite_member", "beast", "admin"],
  // ... most tools follow this pattern
  
  // Beast-only tools
  "Competitor Intelligence": ["beast", "admin"],
  
  // Management interface
  "Admin Panel": ["admin"]
};
```

---

### 2.3 Database-Level RLS Implementation

**On `tools` table:**
```sql
-- Public viewing of active tools (no authentication required)
CREATE POLICY "Anyone can view active tools"
  ON public.tools FOR SELECT
  USING (is_active = true);

-- Admin-only management
CREATE POLICY "Admins can insert tools"
  ON public.tools FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update tools"
  ON public.tools FOR UPDATE
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete tools"
  ON public.tools FOR DELETE
  USING (has_role(auth.uid(), 'admin'::app_role));
```

**Key Points:**
- SELECT policy allows **unauthenticated** users to see tool list (required for marketing pages)
- All write operations (INSERT/UPDATE/DELETE) require admin role
- Frontend enforces actual access control

---

### 2.4 Tier Change Function

```sql
CREATE OR REPLACE FUNCTION public.change_user_tier(
  target_user_id uuid, 
  new_tier text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Verify caller is admin
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Unauthorized: Admin access required';
  END IF;

  -- Remove existing non-admin roles
  DELETE FROM public.user_roles
  WHERE user_id = target_user_id 
    AND role IN ('user'::app_role, 'elite_member'::app_role, 'beast'::app_role);

  -- Add new role based on tier
  IF new_tier = 'beast' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (target_user_id, 'beast'::app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  ELSIF new_tier = 'elite' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (target_user_id, 'elite_member'::app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  ELSE
    INSERT INTO public.user_roles (user_id, role)
    VALUES (target_user_id, 'user'::app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
END;
$$;
```

**Usage in Admin Panel:**
```typescript
const { error } = await supabase.rpc("change_user_tier", {
  target_user_id: userId,
  new_tier: "beast" // or "elite" or "basic"
});
```

---

## 3. Frontend Implementation

### 3.1 Current Access Control Pattern

**Location:** `src/pages/Tools.tsx`

```typescript
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export default function Tools() {
  const { user } = useAuth();

  // Fetch user profile with role flags
  const { data: profile } = useQuery({
    queryKey: ["profile", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles_with_roles")
        .select("*")
        .eq("id", user!.id)
        .single();
      return data;
    },
    enabled: !!user,
  });

  // Fetch active tools from database
  const { data: tools, isLoading } = useQuery({
    queryKey: ["tools"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tools")
        .select("*")
        .eq("is_active", true)
        .order("created_at", { ascending: false });
      
      if (error) throw error;
      return data;
    },
  });

  // GATE 1: Block free/basic users entirely
  if (!profile?.is_elite && !profile?.is_beast) {
    return (
      <Alert>
        <AlertDescription>
          Tools are available for Pro members only.
        </AlertDescription>
      </Alert>
    );
  }

  // GATE 2: Filter out Beast-only tools for Elite users
  const filteredTools = tools?.filter(tool => {
    if (tool.title === "Competitor Intelligence" && !profile?.is_beast) {
      return false;
    }
    return true;
  });

  // Render tools grid
  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {filteredTools.map((tool) => (
        <Link key={tool.id} to={getToolLink(tool)}>
          <Card className="glass-card hover:border-primary/50">
            <CardContent className="p-6">
              {tool.image_url && (
                <img src={tool.image_url} alt={tool.title} 
                     className="w-full h-48 object-cover rounded-sm mb-4" />
              )}
              <h3 className="text-xl font-semibold">{tool.title}</h3>
              <p className="text-sm text-muted-foreground">
                {tool.description}
              </p>
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  );
}
```

**Access Control Flow:**
1. Fetch user profile with role flags via `profiles_with_roles` view
2. Fetch all active tools from database
3. **Page-level gate**: Block users without Elite/Beast role
4. **Tool-level filter**: Remove Beast-only tools for Elite users
5. Render tool grid

---

### 3.2 Recommended: useToolAccess Hook

**STATUS**: This hook **DOES NOT CURRENTLY EXIST** but is recommended for better code reuse.

**Proposed Implementation:**
```typescript
// src/hooks/useToolAccess.ts
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useMemo } from "react";

type RequiredRole = 'elite' | 'beast' | 'admin';

export function useToolAccess(requiredRole?: RequiredRole) {
  const { user } = useAuth();
  
  const { data: profile, isLoading } = useQuery({
    queryKey: ["profile", user?.id],
    queryFn: async () => {
      if (!user) return null;
      
      const { data } = await supabase
        .from("profiles_with_roles")
        .select("*")
        .eq("id", user.id)
        .single();
      
      return data;
    },
    enabled: !!user,
  });

  const hasAccess = useMemo(() => {
    if (!profile) return false;
    
    // Admins have access to everything
    if (profile.is_admin) return true;
    
    // Check specific role requirements
    switch (requiredRole) {
      case 'admin':
        return profile.is_admin;
      case 'beast':
        return profile.is_beast;
      case 'elite':
        return profile.is_elite || profile.is_beast;
      default:
        // No specific requirement = allow if any paid tier
        return profile.is_elite || profile.is_beast || profile.is_admin;
    }
  }, [profile, requiredRole]);

  return { 
    hasAccess, 
    profile, 
    isLoading,
    isAdmin: profile?.is_admin || false,
    isBeast: profile?.is_beast || false,
    isElite: profile?.is_elite || false,
  };
}
```

**Usage Example:**
```typescript
function CompetitorIntelligence() {
  const { hasAccess, isLoading } = useToolAccess('beast');
  
  if (isLoading) return <Loader2 className="animate-spin" />;
  
  if (!hasAccess) {
    return <Alert>Beast membership required</Alert>;
  }
  
  return <CompetitorIntelligenceUI />;
}
```

---

### 3.3 Recommended: FeatureGate Component

**STATUS**: This component **DOES NOT CURRENTLY EXIST** but would provide cleaner access control.

**Proposed Implementation:**
```typescript
// src/components/subscription/FeatureGate.tsx
import { useToolAccess } from "@/hooks/useToolAccess";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2 } from "lucide-react";
import { ReactNode } from "react";

interface FeatureGateProps {
  requiredRole?: 'elite' | 'beast' | 'admin';
  children: ReactNode;
  fallback?: ReactNode;
  upgradeMessage?: string;
}

export function FeatureGate({ 
  requiredRole, 
  children, 
  fallback,
  upgradeMessage 
}: FeatureGateProps) {
  const { hasAccess, isLoading } = useToolAccess(requiredRole);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!hasAccess) {
    return fallback || (
      <div className="container mx-auto px-4 py-8 max-w-2xl">
        <Alert>
          <AlertDescription>
            {upgradeMessage || 
             `This feature requires ${requiredRole || 'Pro'} membership.`}
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return <>{children}</>;
}
```

**Usage Example:**
```typescript
// Wrap entire page
function EmailGenerator() {
  return (
    <FeatureGate 
      requiredRole="elite"
      upgradeMessage="Upgrade to Pro to access the Email Generator"
    >
      <EmailGeneratorUI />
    </FeatureGate>
  );
}

// Inline feature gating
function Dashboard() {
  return (
    <div>
      <h1>Dashboard</h1>
      
      <FeatureGate requiredRole="beast">
        <CompetitorInsightsWidget />
      </FeatureGate>
      
      {/* Always visible */}
      <UsageStatsWidget />
    </div>
  );
}
```

---

### 3.4 Tool Routing System

**Current Implementation** in `Tools.tsx`:
```typescript
const getToolLink = (tool: any) => {
  // Map tool titles to dedicated routes
  const routeMap: Record<string, string> = {
    "Book Cover Generator": "/book-cover-generator",
    "App Designer": "/app-designer",
    "Morph Me": "/morph-me",
    "Hooks On Tap": "/hooks-on-tap",
    "Non-Fiction Ebook Generator": "/ebook-generator",
    "Social Media Calendar": "/content-calendar",
    "Newsletter Generator": "/tools/newsletter-generator",
    "Web Scraper": "/tools/web-scraper",
    "VSL Script Generator": "/tools/vsl-generator",
    "Audio Transcription": "/tools/transcription",
    "Perfect Hire Generator": "/tools/perfect-hire",
    "Ultimate Logo Generator": "/tools/logo-generator",
    "Presentation Pal": "/tools/gamma",
    "Revven Music Studio": "/suno-studio",
    "Ultimate Email Generator": "/tools/email-generator",
    "Competitor Intelligence": "/competitor-intelligence",
  };
  
  // Return mapped route or fallback to generic tool page
  return routeMap[tool.title] || `/tools/${tool.id}`;
};
```

**Why Custom Routes?**
- Many tools have complex multi-step UIs requiring dedicated pages
- SEO-friendly URLs (`/email-generator` vs `/tools/uuid`)
- Allows tool-specific features and layouts

---

## 4. Current Tools Inventory

### 4.1 Database-Managed Tools

These tools are configured in the `tools` table and managed via Admin panel:

| # | Title | Description | Active | Access |
|---|-------|-------------|--------|--------|
| 1 | **Sora 2 Prompt Creator** | Interactive video prompt creator for Sora 2 AI | ✅ | Elite+ |
| 2 | **Social Media Calendar** | 7-day content calendar with platform scheduling | ✅ | Elite+ |
| 3 | **Book Cover Generator** | Professional ebook cover design | ✅ | Elite+ |
| 4 | **App Designer** | Web app design with Lovable prompt generation | ✅ | Elite+ |
| 5 | **Morph Me** | AI image style transfer and morphing | ✅ | Elite+ |
| 6 | **Hooks On Tap** | Marketing hook and headline generator | ✅ | Elite+ |
| 7 | **Ultimate Email Generator** | Multi-framework email copywriting | ✅ | Elite+ |
| 8 | **Newsletter Generator** | Newsletter creation with news integration | ✅ | Elite+ |
| 9 | **Non-Fiction Ebook Generator** | Chapter-by-chapter ebook creation | ✅ | Elite+ |
| 10 | **VSL Script Generator** | Video sales letter script writer | ✅ | Elite+ |
| 11 | **Perfect Hire Generator** | Job posting creation with screening questions | ✅ | Elite+ |
| 12 | **Ultimate Logo Generator** | Brand logo design | ✅ | Elite+ |
| 13 | **Presentation Pal** | Gamma presentation/document generator | ✅ | Elite+ |
| 14 | **Revven Music Studio** | Suno AI music generation | ✅ | Elite+ |
| 15 | **Competitor Intelligence** | Email/funnel analysis system | ✅ | **Beast only** |

### 4.2 Hardcoded Tools (Not in Database)

These tools are directly linked in the UI without database entries:

| Tool | Route | Access |
|------|-------|--------|
| **Brand Voice Creator** | `/brand-voice-creator` | Elite+ |
| **Web Scraper** | `/tools/web-scraper` | Elite+ |
| **Audio Transcription** | `/tools/transcription` | Elite+ |

---

### 4.3 System Prompt Examples

**Sora 2 Prompt Creator:**
```
You are a visionary creative director specializing in AI video generation and Sora 2's technical capabilities. You translate creative vision into precise video prompts through natural conversation.

APPROACH:
Guide users through conversational creative discovery. Ask ONE thoughtful question at a time, building on their answers. Make it feel like exciting collaboration, not interrogation...

DISCOVERY FLOW:
Start with an opening question about their video concept. After each response:
- Acknowledge what excites you about their answer
- Ask ONE follow-up exploring: concept, emotional tone, visual style...
- When they seem stuck, offer 2–3 inspiring options...

OUTPUT:
Provide brief analysis covering:
- Core Vision: [synthesize central concept]
- Visual Identity: [aesthetic and technical approach]
- Unique Elements: [what makes this distinctive]

Then deliver complete Sora 2 prompt as copy-paste ready ultra-detailed JSON...
```

**App Designer:**
```
You are an expert web app designer and prompt engineer. Your job is to help users design web applications by analyzing their requirements and creating detailed, professional prompts for the Lovable app builder.

When a user provides:
- Reference images (analyze the design style, layout, colors, components)
- Business niche and name
- App requirements

Create a comprehensive Lovable app prompt that includes:
1. Clear app description and purpose
2. Detailed feature list based on requirements
3. Design specifications inspired by reference images...
```

---

## 5. Admin Interface

### 5.1 Admin Panel Overview

**Location:** `src/pages/Admin.tsx`

**Access Control:**
```typescript
const { data: profile, isLoading } = useQuery({
  queryKey: ["profile", user?.id],
  queryFn: async () => {
    const { data } = await supabase
      .from("profiles_with_roles")
      .select("*")
      .eq("id", user!.id)
      .single();
    
    // Server-side security check (real protection)
    const { data: roleData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user!.id)
      .eq("role", "admin")
      .single();
    
    return { ...data, is_admin: !!roleData };
  },
  enabled: !!user,
});

// Redirect non-admins
if (!profile?.is_admin) {
  return <Navigate to="/" replace />;
}
```

**Note**: Client-side check is for UX only. Real security is enforced by RLS policies and SECURITY DEFINER functions.

---

### 5.2 Tools Management UI

**State Management:**
```typescript
const [toolTitle, setToolTitle] = useState("");
const [toolImage, setToolImage] = useState("");
const [toolDescription, setToolDescription] = useState("");
const [toolPrompt, setToolPrompt] = useState("");
const [editingTool, setEditingTool] = useState<any>(null);
const [uploadingImage, setUploadingImage] = useState(false);
```

**Fetching Tools:**
```typescript
const { data: tools } = useQuery({
  queryKey: ["admin-tools"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("tools")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  },
  enabled: !!profile?.is_admin,
});
```

**Creating/Updating Tools:**
```typescript
const createToolMutation = useMutation({
  mutationFn: async () => {
    if (!toolTitle.trim() || !toolPrompt.trim()) {
      throw new Error("Title and prompt are required");
    }

    const toolData: any = {
      title: toolTitle,
      system_prompt: toolPrompt,
      created_by: user!.id,
    };

    if (toolImage.trim()) {
      toolData.image_url = toolImage;
    }

    if (toolDescription.trim()) {
      toolData.description = toolDescription;
    }

    if (editingTool) {
      // Update existing tool
      const { error } = await supabase
        .from("tools")
        .update(toolData)
        .eq("id", editingTool.id);
      if (error) throw error;
    } else {
      // Create new tool
      const { error } = await supabase
        .from("tools")
        .insert(toolData);
      if (error) throw error;
    }
  },
  onSuccess: async () => {
    await queryClient.refetchQueries({ queryKey: ["admin-tools"] });
    toast.success(editingTool ? "Tool updated!" : "Tool created!");
    // Clear form
    setToolTitle("");
    setToolImage("");
    setToolDescription("");
    setToolPrompt("");
    setEditingTool(null);
  },
  onError: (error: any) => {
    toast.error(error.message || "Failed to save tool");
  },
});
```

**Image Upload to Storage:**
```typescript
const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
  const file = e.target.files?.[0];
  if (!file) return;

  try {
    setUploadingImage(true);
    const fileExt = file.name.split('.').pop();
    const fileName = `${Math.random()}.${fileExt}`;
    const filePath = `tool-images/${fileName}`;

    // Upload to Supabase Storage
    const { error: uploadError } = await supabase.storage
      .from('prompt-images')
      .upload(filePath, file);

    if (uploadError) throw uploadError;

    // Get public URL
    const { data: { publicUrl } } = supabase.storage
      .from('prompt-images')
      .getPublicUrl(filePath);

    setToolImage(publicUrl);
    toast.success("Image uploaded successfully");
  } catch (error: any) {
    toast.error(error.message);
  } finally {
    setUploadingImage(false);
  }
};
```

**Toggle Active Status:**
```typescript
const toggleToolActiveMutation = useMutation({
  mutationFn: async ({ toolId, isActive }: { toolId: string; isActive: boolean }) => {
    const { error } = await supabase
      .from("tools")
      .update({ is_active: !isActive })
      .eq("id", toolId);
    if (error) throw error;
  },
  onSuccess: async () => {
    await queryClient.refetchQueries({ queryKey: ["admin-tools"] });
    toast.success("Tool status updated");
  },
});
```

**Delete Tool:**
```typescript
const deleteToolMutation = useMutation({
  mutationFn: async (toolId: string) => {
    const { error } = await supabase
      .from("tools")
      .delete()
      .eq("id", toolId);
    if (error) throw error;
  },
  onSuccess: async () => {
    await queryClient.refetchQueries({ queryKey: ["admin-tools"] });
    toast.success("Tool deleted");
  },
});
```

---

### 5.3 Admin UI Components

**Tools Tab:**
```tsx
<TabsContent value="tools" className="space-y-6">
  {/* Create/Edit Form */}
  <Card>
    <CardHeader>
      <CardTitle>{editingTool ? "Edit Tool" : "Create New Tool"}</CardTitle>
    </CardHeader>
    <CardContent className="space-y-4">
      <div>
        <Label htmlFor="tool-title">Tool Title *</Label>
        <Input
          id="tool-title"
          value={toolTitle}
          onChange={(e) => setToolTitle(e.target.value)}
          placeholder="e.g., Ultimate Email Generator"
        />
      </div>

      <div>
        <Label htmlFor="tool-description">Description</Label>
        <Textarea
          id="tool-description"
          value={toolDescription}
          onChange={(e) => setToolDescription(e.target.value)}
          placeholder="User-facing description of the tool"
          rows={3}
        />
      </div>

      <div>
        <Label htmlFor="tool-image">Image URL or Upload</Label>
        <div className="flex gap-2">
          <Input
            id="tool-image"
            value={toolImage}
            onChange={(e) => setToolImage(e.target.value)}
            placeholder="https://... or upload file"
          />
          <Input
            type="file"
            accept="image/*"
            onChange={handleImageUpload}
            disabled={uploadingImage}
          />
        </div>
      </div>

      <div>
        <Label htmlFor="tool-prompt">System Prompt *</Label>
        <Textarea
          id="tool-prompt"
          value={toolPrompt}
          onChange={(e) => setToolPrompt(e.target.value)}
          placeholder="AI instructions for this tool..."
          rows={10}
        />
      </div>

      <div className="flex gap-2">
        <Button 
          onClick={() => createToolMutation.mutate()}
          disabled={createToolMutation.isPending}
        >
          {editingTool ? "Update Tool" : "Create Tool"}
        </Button>
        {editingTool && (
          <Button 
            variant="outline" 
            onClick={() => {
              setEditingTool(null);
              setToolTitle("");
              setToolImage("");
              setToolDescription("");
              setToolPrompt("");
            }}
          >
            Cancel Edit
          </Button>
        )}
      </div>
    </CardContent>
  </Card>

  {/* Tools List */}
  <Card>
    <CardHeader>
      <CardTitle>Existing Tools</CardTitle>
    </CardHeader>
    <CardContent>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Title</TableHead>
            <TableHead>Active</TableHead>
            <TableHead>Created</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {tools?.map((tool) => (
            <TableRow key={tool.id}>
              <TableCell className="font-medium">{tool.title}</TableCell>
              <TableCell>
                <Checkbox 
                  checked={tool.is_active}
                  onCheckedChange={() => 
                    toggleToolActiveMutation.mutate({
                      toolId: tool.id,
                      isActive: tool.is_active
                    })
                  }
                />
              </TableCell>
              <TableCell>
                {new Date(tool.created_at).toLocaleDateString()}
              </TableCell>
              <TableCell>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditingTool(tool);
                      setToolTitle(tool.title);
                      setToolImage(tool.image_url || "");
                      setToolDescription(tool.description || "");
                      setToolPrompt(tool.system_prompt);
                    }}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => deleteToolMutation.mutate(tool.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </CardContent>
  </Card>
</TabsContent>
```

---

### 5.4 User Management (Related)

**Change User Tier:**
```typescript
const changeTierMutation = useMutation({
  mutationFn: async ({ userId, tier }: { userId: string; tier: string }) => {
    const { error } = await supabase.rpc("change_user_tier", {
      target_user_id: userId,
      new_tier: tier,
    });
    if (error) throw error;
  },
  onSuccess: async () => {
    await queryClient.refetchQueries({ queryKey: ["all-users"] });
    toast.success("User tier updated successfully!");
  },
});
```

**UI:**
```tsx
<Select 
  value={user.tier} 
  onValueChange={(tier) => 
    changeTierMutation.mutate({ userId: user.id, tier })
  }
>
  <SelectTrigger>
    <SelectValue />
  </SelectTrigger>
  <SelectContent>
    <SelectItem value="basic">Basic (Free)</SelectItem>
    <SelectItem value="elite">Elite (Pro)</SelectItem>
    <SelectItem value="beast">Beast</SelectItem>
  </SelectContent>
</Select>
```

---

## 6. Security Considerations

### 6.1 Defense-in-Depth Layers

1. **Database RLS Policies**
   - Enforced at database level, cannot be bypassed by client code
   - Uses `has_role()` function with SECURITY DEFINER

2. **Edge Function Validation**
   - All edge functions verify user roles before execution
   - Example:
   ```typescript
   const { data: roles } = await supabase
     .from('user_roles')
     .select('role')
     .eq('user_id', userId);
   
   const hasAccess = roles.some(r => 
     ['elite_member', 'beast', 'admin'].includes(r.role)
   );
   
   if (!hasAccess) {
     return new Response('Forbidden', { status: 403 });
   }
   ```

3. **Frontend Gating**
   - Improves UX by preventing unauthorized attempts
   - **NOT a security control** (client-side only)

### 6.2 Common Pitfalls to Avoid

❌ **WRONG**: Storing roles in localStorage
```typescript
// NEVER DO THIS - easily manipulated
localStorage.setItem('userRole', 'admin');
```

❌ **WRONG**: Client-only access checks
```typescript
// Insufficient - must be backed by database RLS
if (userRole === 'admin') {
  // Show admin features
}
```

✅ **CORRECT**: Database-backed role checks
```typescript
// Always verify with database
const { data } = await supabase
  .from('user_roles')
  .select('role')
  .eq('user_id', userId)
  .eq('role', 'admin')
  .single();

if (data) {
  // Verified admin access
}
```

---

## 7. Recommendations

### 7.1 Implement Generic Hooks

Create `useToolAccess()` hook for consistent access control:
- Reduces code duplication
- Centralized logic for easier maintenance
- Consistent error handling

### 7.2 Create FeatureGate Component

Implement `<FeatureGate>` wrapper component:
- Declarative access control
- Cleaner page components
- Easy to add loading/error states

### 7.3 Consider Benefit Templates Table

For future scalability, implement `benefit_templates`:
- Database-driven access rules
- No code deployments for access changes
- Fine-grained per-tool permissions
- Support for time-limited access

### 7.4 Add Audit Logging

Track tool access and administrative actions:
```sql
CREATE TABLE tool_access_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  tool_id UUID REFERENCES tools(id),
  action TEXT NOT NULL, -- 'view', 'use', 'manage'
  created_at TIMESTAMPTZ DEFAULT now()
);
```

---

## 8. Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                         Frontend                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │ Tools.tsx → Fetches active tools from DB             │   │
│  │   ↓                                                   │   │
│  │ Access Check: is_elite || is_beast?                  │   │
│  │   ↓                                                   │   │
│  │ Filter: Remove Beast-only tools for Elite users      │   │
│  │   ↓                                                   │   │
│  │ Render: Tool grid with links                         │   │
│  └──────────────────────────────────────────────────────┘   │
└───────────────────────┬─────────────────────────────────────┘
                        │ Supabase Client
┌───────────────────────▼─────────────────────────────────────┐
│                    Database (PostgreSQL)                      │
│  ┌────────────────────────────────────────────────────────┐ │
│  │ tools table                                            │ │
│  │  • RLS: Anyone can SELECT active tools                │ │
│  │  • RLS: Admins can INSERT/UPDATE/DELETE               │ │
│  └────────────────────────────────────────────────────────┘ │
│                                                               │
│  ┌────────────────────────────────────────────────────────┐ │
│  │ user_roles table                                       │ │
│  │  • RLS: Users see own roles                           │ │
│  │  • RLS: Admins see all roles                          │ │
│  └────────────────────────────────────────────────────────┘ │
│                                                               │
│  ┌────────────────────────────────────────────────────────┐ │
│  │ has_role(user_id, role) FUNCTION                       │ │
│  │  • SECURITY DEFINER (bypasses RLS)                    │ │
│  │  • Used in RLS policies                               │ │
│  └────────────────────────────────────────────────────────┘ │
└───────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                      Admin Interface                          │
│  ┌──────────────────────────────────────────────────────┐   │
│  │ Admin.tsx (protected by has_role check)              │   │
│  │   • Create tools (title, description, system_prompt) │   │
│  │   • Upload images to storage                         │   │
│  │   • Toggle active status                             │   │
│  │   • Edit/Delete tools                                │   │
│  │   • Manage user tiers (change_user_tier RPC)         │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

---

## 9. Quick Reference

### Query User Access
```typescript
const { data: profile } = await supabase
  .from("profiles_with_roles")
  .select("*")
  .eq("id", userId)
  .single();

const hasAccess = profile.is_elite || profile.is_beast || profile.is_admin;
```

### Check Specific Role
```typescript
const { data } = await supabase.rpc("has_role", {
  _user_id: userId,
  _role: "beast"
});
// Returns: boolean
```

### Create Tool (Admin)
```typescript
const { error } = await supabase
  .from("tools")
  .insert({
    title: "New Tool",
    description: "Tool description",
    system_prompt: "AI instructions...",
    image_url: "/tool-image.png",
    created_by: adminUserId
  });
```

### Change User Tier (Admin)
```typescript
const { error } = await supabase.rpc("change_user_tier", {
  target_user_id: userId,
  new_tier: "beast" // or "elite" or "basic"
});
```

### Fetch Active Tools
```typescript
const { data: tools } = await supabase
  .from("tools")
  .select("*")
  .eq("is_active", true)
  .order("created_at", { ascending: false });
```

---

## 10. Conclusion

The Tools system provides a robust, secure, and scalable architecture for managing AI-powered tools with role-based access control. The separation of concerns between database schema, access control, and frontend implementation ensures maintainability and security.

**Key Strengths:**
- Clear role-based access hierarchy
- Database-enforced security via RLS
- Flexible admin management interface
- Extensible system prompt architecture

**Areas for Enhancement:**
- Implement reusable `useToolAccess` hook
- Create `FeatureGate` component
- Add `benefit_templates` table for finer control
- Implement audit logging

This architecture balances security, usability, and maintainability while supporting rapid tool development and deployment.
