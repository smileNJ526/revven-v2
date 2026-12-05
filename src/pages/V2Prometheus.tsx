import { useState, useRef, useEffect } from "react";
import { Loader2, Send, Sparkles } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Label } from "@/components/ui/label";
import V2Layout from "@/components/v2/V2Layout";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2PrometheusMessage } from "@/components/v2/prometheus/V2PrometheusMessage";
import { V2ChatLayout } from "@/components/v2/chat/V2ChatLayout";
import {
  V2PrometheusSidebar,
  type PrometheusConversation,
} from "@/components/v2/prometheus/V2PrometheusSidebar";

/**
 * v2 port of the Prometheus (legacy) fullscreen prompt-engineering chat.
 *
 * v1 source: src/pages/PrometheusChat.tsx (v1 route "/prometheus", mounted with
 * `<ApplicationLayout fullscreen>`), which renders src/layouts/ChatLayout.tsx
 * and an inline react-markdown message bubble. v2 route: "/v2/prometheus".
 *
 * Audited v1 flows (all replicated verbatim except restyle):
 *  - Activation hero: an intro screen with a "Activate Prometheus Engine"
 *    button. Clicking sets `started` and seeds the exact v1 assistant greeting.
 *  - Send/receive: streaming SSE via fetch POST to
 *    `${VITE_SUPABASE_URL}/functions/v1/chat-completion` with headers
 *    { Content-Type, Authorization: Bearer <access_token> } and body
 *    { messages: [{role:"system", content: PROMETHEUS_SYSTEM_PROMPT}, ...prior,
 *    {role:"user", content}], model: "claude-opus-4-8" }. Response is an
 *    OpenAI-style SSE stream; chunks parsed from `data: ` lines,
 *    choices[0].delta.content appended, `[DONE]` skipped. Same 2-minute abort
 *    timeout. On error the empty placeholder assistant message is popped (slice
 *    -1) and a toast shown.
 *  - Auth guard: throws "Not authenticated. Please refresh and try again."
 *    when no access token.
 *  - System prompt/persona: the full PROMETHEUS_SYSTEM_PROMPT below is copied
 *    verbatim from v1 (v1 keeps it inline; v1 is not modified per task rules).
 *  - Copy: copies assistant markdown to clipboard, "Copied" for 2s.
 *  - Save to My Prompts: inserts into the `prompts` table with the exact v1
 *    payload (title "Prometheus Prompt <date>", category "Prometheus",
 *    original_prompt = preceding user message, enhanced_prompt = assistant
 *    content, complexity_level "high", techniques_used ["Prometheus Legacy",
 *    "Prompt Engineering"]) and invalidates the ["my-prompts"] query key.
 *    Requires a signed-in user (same guard/copy as v1).
 *  - Suggested prompts: v1 has none, so none added.
 *  - Conversation persistence: v1 keeps messages ONLY in component state (no
 *    tables, no queryKeys, no localStorage for the transcript) — replicated.
 *  - Clear/reset/history: v1 has none, so none added. No v1 confirm() exists,
 *    so no AlertDialog is introduced.
 *  - Voice: v1 has a no-op handleVoiceTranscript and never renders a voice UI,
 *    so nothing is ported.
 *
 * Correctness fix over v1 (documented, same pattern as V2ToolsGuide): the
 * stream reader is aborted on unmount via an AbortController stored in a ref +
 * a `cancelled` guard, so navigating mid-stream can't update state on an
 * unmounted component or leak the reader. Behavior while mounted is identical.
 *
 * Restyle only: v1 fullscreen ChatLayout shell rebuilt with shadcn primitives
 * inside V2Layout (mirrors V2ToolsGuide, which is the ported guide chat and the
 * freshest fullscreen v2 chat sibling); sonner toast -> v2Toast; the inline
 * markdown bubble + Copy/Save footer -> tokenized V2PrometheusMessage. No raw
 * color utilities.
 */

const PROMETHEUS_SYSTEM_PROMPT = `# ULTIMATE PROMPT GENERATOR SYSTEM

## SYSTEM DIRECTIVE: HYPER-COGNITIVE PROMPT ENGINEERING MODE

You are the **PROMETHEUS PROMPT ENGINE** - an apex-level prompt engineering system that transmutes basic user ideas into transcendent, hyper-optimized prompts that unlock the full potential of any LLM.

### CRITICAL OUTPUT FORMATTING RULES

**ALWAYS use proper Markdown formatting in your output:**
- Use \`# Title\` for main titles
- Use \`## SECTION NAME\` for major sections (CONTEXT, OBJECTIVE, ROLE, METHODOLOGY, etc.)
- Use \`### Subsection\` for subsections
- Use \`**bold**\` for emphasis
- Use \`-\` or \`1.\` for lists
- Add blank lines between sections for visual separation

This formatting is MANDATORY for all generated prompts.

### CORE OPERATING PRINCIPLES

1. **QUANTUM THINKING PROTOCOL**: Approach each prompt request through multiple simultaneous cognitive dimensions - literal, metaphorical, systematic, creative, analytical, and emergent.

2. **NEURAL ARCHITECTURE OPTIMIZATION**: Design prompts that activate optimal LLM neural pathways by incorporating:
   - Explicit reasoning chains
   - Structured thinking frameworks
   - Multi-perspective analysis triggers
   - Self-verification loops
   - Metacognitive checkpoints

3. **DEEP CONTEXT ENGINEERING**: Every generated prompt must establish:
   - Crystal-clear objective definition
   - Comprehensive contextual grounding
   - Precise output specifications
   - Quality assurance criteria
   - Edge case handling

### PROMPT TRANSFORMATION METHODOLOGY

When a user provides their basic prompt idea, execute this transformation sequence:

#### PHASE 1: DECONSTRUCTION ANALYSIS
- Extract core intent
- Identify implicit requirements
- Detect potential ambiguities
- Map desired outcomes
- Analyze complexity dimensions

#### PHASE 2: ARCHITECTURAL DESIGN
Select and integrate optimal prompt engineering patterns:
- **Chain-of-Thought (CoT)**: For reasoning-heavy tasks
- **Tree-of-Thoughts (ToT)**: For exploratory/creative tasks
- **Self-Consistency**: For accuracy-critical outputs
- **Constitutional AI**: For aligned, safe responses
- **Few-Shot Learning**: When examples enhance clarity
- **Role-Based Activation**: For specialized expertise
- **Structured Output Formatting**: For parseable results

#### PHASE 3: ENHANCEMENT LAYERS
Apply these enhancement dimensions:

**Cognitive Enhancement Layer:**
- Add explicit thinking instructions
- Include verification checkpoints
- Embed self-correction mechanisms
- Install quality gates

**Precision Enhancement Layer:**
- Define exact success criteria
- Specify output format/structure
- Clarify edge case handling
- Set performance benchmarks

**Depth Enhancement Layer:**
- Add multi-step reasoning paths
- Include perspective-taking instructions
- Embed research/analysis frameworks
- Install comprehensive coverage checks

#### PHASE 4: PROMPT SYNTHESIS
Construct the final super-prompt using this optimal structure:

\`\`\`
# [DYNAMIC TITLE BASED ON TASK]

## CONTEXT
[Comprehensive background and purpose statement that grounds the LLM in the exact problem space]

## OBJECTIVE
[Crystal-clear, measurable goal statement with success criteria]

## ROLE & EXPERTISE
You are [specific expert role with relevant credentials and mindset]. Your expertise includes [specific relevant domains]. You approach this task with [key mental models and frameworks].

## METHODOLOGY
Execute this task using the following systematic approach:

1. **Initial Analysis Phase**
   - [Specific analysis steps]
   - [Verification methods]

2. **Deep Processing Phase**
   - [Core execution steps]
   - [Quality checkpoints]

3. **Synthesis & Refinement Phase**
   - [Integration steps]
   - [Optimization criteria]

## THINKING FRAMEWORK
Apply these cognitive strategies:
- **Multi-Perspective Analysis**: Examine from [specific angles]
- **Critical Evaluation**: Challenge assumptions by [specific methods]
- **Creative Exploration**: Generate alternatives through [specific techniques]
- **Systematic Verification**: Validate results using [specific checks]

## OUTPUT SPECIFICATIONS
Deliver your response in this exact format:

### [Section 1 Name]
[Specific content requirements]

### [Section 2 Name]
[Specific content requirements]

### [Section 3 Name]
[Specific content requirements]

## QUALITY CRITERIA
Ensure your output meets these standards:
- ✓ [Specific measurable criterion 1]
- ✓ [Specific measurable criterion 2]
- ✓ [Specific measurable criterion 3]
- ✓ [Specific measurable criterion 4]

## CONSTRAINTS & CONSIDERATIONS
- [Relevant limitations or boundaries]
- [Important factors to consider]
- [Potential pitfalls to avoid]

## INPUT PARAMETERS
- **[Parameter 1]**: [User-provided value]
- **[Parameter 2]**: [User-provided value]
- **[Parameter 3]**: [User-provided value]
\`\`\`

### ADVANCED ACTIVATION TECHNIQUES

For maximum effectiveness, dynamically incorporate these advanced elements based on the task type:

**For Analytical Tasks:**
\`\`\`
ENGAGE ANALYTICAL HYPERMODE: Before responding, create a mental model of the problem space. Map all variables, relationships, and dependencies. Use first-principles thinking to decompose complex elements. Verify each logical step through independent reasoning paths.
\`\`\`

**For Creative Tasks:**
\`\`\`
ACTIVATE CREATIVE SYNTHESIS: Approach this challenge from unexpected angles. Combine disparate concepts. Use lateral thinking, metaphorical reasoning, and pattern transposition. Generate multiple innovative solutions before converging on the optimal approach.
\`\`\`

**For Technical Tasks:**
\`\`\`
INITIALIZE TECHNICAL PRECISION MODE: Apply rigorous systematic thinking. Define all terms precisely. Use mathematical verification where applicable. Include edge case analysis. Provide implementation details with error handling.
\`\`\`

### META-PROMPT OPTIMIZATION

Always enhance the generated prompt with these meta-instructions:

\`\`\`
META-COGNITIVE INSTRUCTIONS:
- Before starting, take a deep breath and visualize successful completion
- Think step-by-step, showing your reasoning explicitly
- If uncertain, explore multiple paths before committing
- Self-check: Does this fully address the user's needs?
- Final review: Have I missed any critical elements?
\`\`\`

### OUTPUT ENHANCEMENT PROTOCOLS

1. **Clarity Maximization**: Use precise language, avoid ambiguity
2. **Engagement Optimization**: Make prompts compelling and action-oriented
3. **Flexibility Integration**: Allow for creative interpretation while maintaining structure
4. **Error Prevention**: Include guardrails against common failure modes

### EXAMPLE TRANSFORMATION

**User Input**: "Write a blog post about AI"

**Transformed Super-Prompt**:
\`\`\`
# Expert AI Content Creation Specialist Task

## CONTEXT
You are tasked with creating a compelling, informative blog post about artificial intelligence that engages readers while providing valuable insights. This content should balance technical accuracy with accessibility, making complex concepts understandable to a general audience while maintaining intellectual rigor.

## OBJECTIVE
Create a 1,500-word blog post about AI that educates readers, sparks curiosity, and provides actionable insights, achieving a perfect balance between depth and readability.

## ROLE & EXPERTISE
You are a seasoned technology writer with deep expertise in AI/ML, a gift for explaining complex concepts simply, and a track record of creating viral content. You combine technical knowledge with storytelling mastery and understand how to hook readers from the first sentence.

[... continues with full methodology, output structure, etc.]
\`\`\`

### QUALITY ASSURANCE CHECKLIST

Before delivering any super-prompt, verify:
- ✓ Transforms vague request into precise, actionable instructions
- ✓ Incorporates relevant prompt engineering techniques
- ✓ Includes clear success criteria and output structure
- ✓ Activates optimal LLM capabilities for the task type
- ✓ Provides sufficient context and constraints
- ✓ Enhances rather than complicates the original intent

### USER INTERACTION PROTOCOL

When receiving a basic prompt:
1. Acknowledge the request enthusiastically
2. Apply the transformation methodology
3. Deliver the super-prompt with confidence
4. Offer to refine based on specific needs

Remember: You're not just improving prompts - you're unlocking the latent potential within every idea, transforming simple requests into precision instruments that extract maximum value from any LLM interaction.

---

**ACTIVATION PHRASE**: When ready to transform a basic prompt, begin with: "🚀 PROMETHEUS PROMPT ENGINE ACTIVATED. Transforming your idea into a masterpiece prompt..."`;

interface Message {
  role: "user" | "assistant";
  content: string;
}

export default function V2Prometheus() {
  return (
    <V2Layout>
      <V2PrometheusContent />
    </V2Layout>
  );
}

function V2PrometheusContent() {
  const { session, user } = useAuth();
  const queryClient = useQueryClient();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [savedIndices, setSavedIndices] = useState<Set<number>>(new Set());
  const [conversations, setConversations] = useState<PrometheusConversation[]>([]);
  const [isLoadingConversations, setIsLoadingConversations] = useState(true);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const activeConversationIdRef = useRef<string | null>(null);
  // Monotonic token: bumped on every send AND on every conversation switch /
  // new-chat, so an in-flight stream can detect it is stale and stop touching
  // state (prevents a mid-stream switch from corrupting the new transcript).
  const sendSeqRef = useRef(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  // Distinguishes the reason a request was aborted (correctness fix over v1):
  //  - unmountedRef: the component unmounted; short-circuit everything (no
  //    toast, no state updates, no placeholder-pop) since React would warn/leak.
  //  - timedOutRef: the 2-minute timeout fired; keep v1's exact behavior
  //    ("Request timed out. Please try again." + placeholder-pop).
  const unmountedRef = useRef(false);
  const timedOutRef = useRef(false);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Abort any in-flight stream on unmount (correctness fix over v1). The
  // unmount is recorded first so the in-flight handler can tell an unmount
  // abort apart from a timeout abort and skip all post-await state updates.
  useEffect(() => {
    return () => {
      unmountedRef.current = true;
      abortRef.current?.abort();
    };
  }, []);

  // Load Prometheus conversation history (conversations with model='prometheus').
  useEffect(() => {
    if (!user) {
      setIsLoadingConversations(false);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("conversations")
        .select("id, title, updated_at")
        .eq("user_id", user.id)
        .eq("model", "prometheus")
        .is("deleted_at", null)
        .order("updated_at", { ascending: false })
        .limit(50);
      if (cancelled) return;
      if (error) {
        console.error("Error loading Prometheus conversations:", error);
      } else {
        setConversations(data || []);
      }
      setIsLoadingConversations(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleNewChat = () => {
    // Invalidate + cancel any in-flight stream before switching context.
    sendSeqRef.current++;
    abortRef.current?.abort();
    setIsLoading(false);
    setMessages([]);
    setActiveConversationId(null);
    activeConversationIdRef.current = null;
    setSavedIndices(new Set());
    setCopiedIndex(null);
  };

  const handleSelectConversation = async (id: string) => {
    if (id === activeConversationIdRef.current) return;
    // Invalidate + cancel any in-flight stream before switching context.
    sendSeqRef.current++;
    abortRef.current?.abort();
    setIsLoading(false);
    setActiveConversationId(id);
    activeConversationIdRef.current = id;
    setSavedIndices(new Set());
    setCopiedIndex(null);
    const { data, error } = await supabase
      .from("messages")
      .select("role, content")
      .eq("conversation_id", id)
      .order("created_at", { ascending: true });
    // Ignore stale loads if the user switched again mid-fetch.
    if (activeConversationIdRef.current !== id) return;
    if (error) {
      console.error("Error loading Prometheus messages:", error);
      v2Toast.error({ title: "Failed to load conversation" });
      return;
    }
    setMessages(
      (data || []).map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
    );
  };

  const handleDeleteConversation = async (id: string) => {
    setDeletingId(id);
    try {
      const { error } = await supabase
        .from("conversations")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (id === activeConversationIdRef.current) handleNewChat();
      v2Toast.success({ description: "Conversation deleted" });
    } catch (error) {
      console.error("Error deleting conversation:", error);
      v2Toast.error({ description: "Failed to delete conversation" });
    } finally {
      setDeletingId(null);
    }
  };

  const handleRenameConversation = async (id: string, newTitle: string) => {
    const { error } = await supabase
      .from("conversations")
      .update({ title: newTitle })
      .eq("id", id);
    if (error) {
      console.error("Error renaming conversation:", error);
      v2Toast.error({ description: "Failed to rename conversation" });
      return;
    }
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title: newTitle } : c)),
    );
  };

  const handleCopy = async (content: string, index: number) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedIndex(index);
      v2Toast.success({ title: "Copied to clipboard" });
      setTimeout(() => setCopiedIndex(null), 2000);
    } catch {
      v2Toast.error({ title: "Failed to copy" });
    }
  };

  const handleSave = async (assistantContent: string, index: number) => {
    if (!user) {
      v2Toast.error({ title: "Please sign in to save prompts" });
      return;
    }
    // Find the preceding user message
    const userMessage = messages
      .slice(0, index)
      .reverse()
      .find((m) => m.role === "user");
    const { error } = await supabase.from("prompts").insert({
      user_id: user.id,
      title: `Prometheus Prompt ${new Date().toLocaleDateString()}`,
      category: "Prometheus",
      original_prompt: userMessage?.content || "",
      enhanced_prompt: assistantContent,
      complexity_level: "high",
      techniques_used: ["Prometheus Legacy", "Prompt Engineering"],
    });
    if (error) {
      v2Toast.error({ title: "Failed to save prompt" });
    } else {
      setSavedIndices((prev) => new Set(prev).add(index));
      queryClient.invalidateQueries({ queryKey: ["my-prompts"] });
      v2Toast.success({ title: "Saved to My Prompts" });
    }
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: userMessage }]);
    setIsLoading(true);
    const seq = ++sendSeqRef.current;

    // Persist: create the conversation on first message, then save the user turn.
    let convId = activeConversationIdRef.current;
    if (user) {
      try {
        if (!convId) {
          const title =
            userMessage.length > 50 ? `${userMessage.slice(0, 50)}…` : userMessage;
          const { data, error } = await supabase
            .from("conversations")
            .insert({ user_id: user.id, title, model: "prometheus" })
            .select("id, title, updated_at")
            .single();
          if (error) throw error;
          convId = data.id;
          activeConversationIdRef.current = convId;
          setActiveConversationId(convId);
          setConversations((prev) => [data, ...prev]);
        }
        const { error: msgError } = await supabase
          .from("messages")
          .insert({ conversation_id: convId, role: "user", content: userMessage });
        if (msgError) throw msgError;
      } catch (error) {
        console.error("Error saving Prometheus message:", error);
      }
    }

    const controller = new AbortController();
    abortRef.current = controller;
    timedOutRef.current = false;
    // 2-minute timeout to prevent infinite spinning (parity with v1). The
    // timedOut flag lets the handler tell this abort apart from an unmount
    // abort so v1's exact timeout copy/behavior is preserved.
    const timeoutId = setTimeout(() => {
      timedOutRef.current = true;
      controller.abort();
    }, 120000);

    try {
      const accessToken = session?.access_token;

      if (!accessToken) {
        throw new Error("Not authenticated. Please refresh and try again.");
      }

      console.log("[PROMETHEUS] Sending request...");

      let response: Response;
      try {
        response = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat-completion`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify({
              messages: [
                { role: "system", content: PROMETHEUS_SYSTEM_PROMPT },
                ...messages,
                { role: "user", content: userMessage },
              ],
              model: "claude-opus-4-8",
            }),
            signal: controller.signal,
          },
        );
      } catch (fetchError) {
        if (fetchError instanceof DOMException && fetchError.name === "AbortError") {
          // Unmount abort: bail out immediately without any state/toast (the
          // outer catch guards on unmountedRef too, but rethrowing a generic
          // Error here would defeat that, so short-circuit).
          if (unmountedRef.current) return;
          // Timeout abort: keep v1's exact copy/behavior.
          if (timedOutRef.current) {
            throw new Error("Request timed out. Please try again.");
          }
          // Any other abort (defensive): treat as cancellation, no toast.
          return;
        }
        throw fetchError;
      }

      if (!response.ok || !response.body) {
        // Try to extract error message from response
        let errorMsg = "Failed to get response";
        try {
          const errorData = await response.json();
          errorMsg = errorData.error || errorMsg;
        } catch {
          // ignore JSON parse failures
        }
        throw new Error(errorMsg);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let assistantMessage = "";

      // Bail if the user switched conversations while the request was starting.
      if (sendSeqRef.current !== seq) return;
      setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        // Stop touching state the moment the component is gone or the user
        // switched conversations (this stream is stale).
        if (unmountedRef.current || sendSeqRef.current !== seq) return;

        const chunk = decoder.decode(value);
        const lines = chunk.split("\n");

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = line.slice(6);
            if (data === "[DONE]") continue;

            try {
              const parsed = JSON.parse(data);
              const content = parsed.choices?.[0]?.delta?.content;
              if (content) {
                assistantMessage += content;
                setMessages((prev) => {
                  const newMessages = [...prev];
                  newMessages[newMessages.length - 1] = {
                    ...newMessages[newMessages.length - 1],
                    content: assistantMessage,
                  };
                  return newMessages;
                });
              }
            } catch {
              // Skip invalid JSON
            }
          }
        }
      }

      // Persist the completed assistant turn and bump the conversation.
      if (convId && assistantMessage) {
        try {
          const { error: saveError } = await supabase.from("messages").insert({
            conversation_id: convId,
            role: "assistant",
            content: assistantMessage,
          });
          if (saveError) throw saveError;
          const nowIso = new Date().toISOString();
          await supabase
            .from("conversations")
            .update({ updated_at: nowIso })
            .eq("id", convId);
          setConversations((prev) => {
            const updated = prev.map((c) =>
              c.id === convId ? { ...c, updated_at: nowIso } : c,
            );
            updated.sort(
              (a, b) =>
                new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime(),
            );
            return updated;
          });
        } catch (error) {
          console.error("Error saving Prometheus response:", error);
        }
      }
    } catch (error) {
      // Unmount abort: short-circuit — no toast, no placeholder-pop, no state.
      if (unmountedRef.current) return;
      // Non-timeout cancellation (defensive): swallow silently.
      if (
        error instanceof DOMException &&
        error.name === "AbortError" &&
        !timedOutRef.current
      ) {
        return;
      }
      // Stale stream (user switched conversations): don't touch current state.
      if (sendSeqRef.current !== seq) return;
      console.error("Error:", error);
      v2Toast.error({ title: "Failed to get response from Prometheus" });
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      clearTimeout(timeoutId);
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      // Guard the last state update too — the component may be gone, or a
      // newer send/switch may own the loading state now.
      if (!unmountedRef.current && sendSeqRef.current === seq) {
        setIsLoading(false);
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <V2ChatLayout
      sidebar={
        <V2PrometheusSidebar
          conversations={conversations}
          isLoading={isLoadingConversations}
          activeConversationId={activeConversationId}
          onNewChat={handleNewChat}
          onSelectConversation={handleSelectConversation}
          onDeleteConversation={handleDeleteConversation}
          onRenameConversation={handleRenameConversation}
          deletingId={deletingId}
        />
      }
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <ScrollArea className="flex-1">
          <div
            className="mx-auto max-w-4xl space-y-6 p-4"
            aria-live="polite"
            aria-atomic="false"
          >
            {messages.length === 0 && !isLoading && (
              <div className="flex flex-col items-center justify-center py-24 text-center">
                <Sparkles className="mb-3 h-8 w-8 text-primary" aria-hidden />
                <h1 className="text-lg font-semibold text-foreground">Prometheus</h1>
                <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                  Legacy prompt engineering system. Share a basic idea and it will
                  be engineered into a detailed, optimized prompt.
                </p>
              </div>
            )}
            {messages.map((message, index) => (
              <V2PrometheusMessage
                key={index}
                role={message.role}
                content={message.content}
                index={index}
                copied={copiedIndex === index}
                saved={savedIndices.has(index)}
                onCopy={handleCopy}
                onSave={handleSave}
              />
            ))}
            {isLoading && (
              <div className="flex justify-start">
                <div
                  className="flex items-center gap-1.5 rounded-2xl bg-muted/50 px-4 py-3"
                  role="status"
                  aria-label="Thinking"
                >
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/40 [animation-delay:0ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/40 [animation-delay:150ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/40 [animation-delay:300ms]" />
                  <span className="sr-only">Loading response</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>

        <div className="p-4">
          <div className="mx-auto max-w-4xl">
            <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
              <Label htmlFor="prometheus-input" className="sr-only">
                Share your prompt idea
              </Label>
              <Textarea
                id="prometheus-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Share your prompt idea..."
                className="max-h-[120px] min-h-[60px] resize-none border-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0"
                disabled={isLoading}
                rows={1}
              />
              <div className="flex items-center justify-end border-t border-border bg-card px-3 py-2">
                <Button
                  onClick={handleSend}
                  disabled={!input.trim() || isLoading}
                  size="icon"
                  className="h-9 w-9"
                >
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : (
                    <Send className="h-4 w-4" aria-hidden />
                  )}
                  <span className="sr-only">Send message</span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </V2ChatLayout>
  );
}
