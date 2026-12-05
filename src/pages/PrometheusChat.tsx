import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, Send, Sparkles, Copy, Save, Check } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { ChatLayout } from "@/layouts/ChatLayout";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import { useQueryClient } from "@tanstack/react-query";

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

export default function PrometheusChat() {
  const { session, user } = useAuth();
  const queryClient = useQueryClient();
  const [started, setStarted] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [savedIndices, setSavedIndices] = useState<Set<number>>(new Set());
  const scrollRef = useRef<HTMLDivElement>(null);

  const handleCopy = async (content: string, index: number) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedIndex(index);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopiedIndex(null), 2000);
    } catch {
      toast.error("Failed to copy");
    }
  };

  const handleSave = async (assistantContent: string, index: number) => {
    if (!user) {
      toast.error("Please sign in to save prompts");
      return;
    }
    // Find the preceding user message
    const userMessage = messages.slice(0, index).reverse().find(m => m.role === "user");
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
      toast.error("Failed to save prompt");
    } else {
      setSavedIndices(prev => new Set(prev).add(index));
      queryClient.invalidateQueries({ queryKey: ["my-prompts"] });
      toast.success("Saved to My Prompts");
    }
  };

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleStart = () => {
    setStarted(true);
    setMessages([
      {
        role: "assistant",
        content: "🚀 PROMETHEUS PROMPT ENGINE ACTIVATED. I'm ready to transform your basic ideas into masterpiece prompts optimized for maximum LLM performance. Share your prompt idea, and I'll engineer it into something extraordinary."
      }
    ]);
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput("");
    setMessages(prev => [...prev, { role: "user", content: userMessage }]);
    setIsLoading(true);

    try {
      const accessToken = session?.access_token;
      
      if (!accessToken) {
        throw new Error("Not authenticated. Please refresh and try again.");
      }

      console.log('[PROMETHEUS] Sending request...');
      
      // Add timeout to prevent infinite spinning
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 120000); // 2 min timeout
      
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
                { role: "user", content: userMessage }
              ],
              model: "claude-opus-4-8",
            }),
            signal: controller.signal,
          }
        );
      } catch (fetchError: any) {
        clearTimeout(timeoutId);
        if (fetchError.name === 'AbortError') {
          throw new Error("Request timed out. Please try again.");
        }
        throw fetchError;
      }
      clearTimeout(timeoutId);

      if (!response.ok || !response.body) {
        // Try to extract error message from response
        let errorMsg = "Failed to get response";
        try {
          const errorData = await response.json();
          errorMsg = errorData.error || errorMsg;
        } catch {}
        throw new Error(errorMsg);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let assistantMessage = "";

      setMessages(prev => [...prev, { role: "assistant", content: "" }]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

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
                setMessages(prev => {
                  const newMessages = [...prev];
                  newMessages[newMessages.length - 1].content = assistantMessage;
                  return newMessages;
                });
              }
            } catch (e) {
              // Skip invalid JSON
            }
          }
        }
      }
    } catch (error) {
      console.error("Error:", error);
      toast.error("Failed to get response from Prometheus");
      setMessages(prev => prev.slice(0, -1));
    } finally {
      setIsLoading(false);
    }
  };

  const handleVoiceTranscript = (text: string, role: 'user' | 'assistant') => {
    // Voice transcripts are handled by VoiceInterface component
  };

  if (!started) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 flex items-center justify-center p-4">
        <div className="text-center space-y-6 max-w-2xl">
          <div className="flex justify-center">
            <div className="relative">
              <Sparkles className="w-24 h-24 text-primary animate-pulse" />
              <div className="absolute inset-0 bg-primary/20 blur-3xl" />
            </div>
          </div>
          <h1 className="text-4xl font-bold bg-gradient-to-r from-primary via-primary/80 to-primary/60 bg-clip-text text-transparent">
            Prometheus (legacy)
          </h1>
          <p className="text-muted-foreground text-lg">
            The apex-level prompt engineering system that transforms basic ideas into transcendent, hyper-optimized prompts.
          </p>
          <div className="bg-muted/50 border border-border rounded-lg p-4 text-sm text-muted-foreground">
            <p>
              Due to a high number of requests, I've brought back the Prometheus prompt generator from the old app. The reason we retired this one was because we've learned the longer prompts can reduce accuracy and quality, and we added new frameworks...however, many still love this version, sooooo IT'S BACK!
            </p>
          </div>
          <Button
            onClick={handleStart}
            size="lg"
            className="bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70"
          >
            <Sparkles className="mr-2 h-5 w-5" />
            Activate Prometheus Engine
          </Button>
        </div>
      </div>
    );
  }

  const sidebar = (
    <div className="h-full flex flex-col p-4 bg-gray-900">
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-2">
          <Sparkles className="w-5 h-5 text-primary" />
          <h2 className="font-semibold text-white">Prometheus</h2>
        </div>
        <p className="text-xs text-gray-400">Legacy prompt engineering system</p>
      </div>
      
      <div className="bg-gray-800/50 rounded-lg p-3 border border-gray-700">
        <div className="text-xs text-gray-400 mb-1">Model</div>
        <div className="text-sm text-white font-medium">Claude Opus 4.6</div>
      </div>

      <div className="mt-4 bg-gray-800/30 rounded-lg p-3 border border-gray-700/50">
        <p className="text-xs text-gray-400 leading-relaxed">
          This is the original Prometheus system that generates comprehensive, detailed prompts using advanced frameworks.
        </p>
      </div>
    </div>
  );

  return (
    <ChatLayout sidebar={sidebar}>
      <div className="flex flex-col h-full">
        <ScrollArea ref={scrollRef} className="flex-1 p-4">
          <div className="max-w-4xl mx-auto space-y-6">
            {messages.map((message, index) => (
              <div
                key={index}
                className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[80%] rounded-lg p-4 overflow-hidden ${
                    message.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-card border border-border"
                  }`}
                >
                  {message.role === "assistant" ? (
                    <>
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm, remarkBreaks]}
                        components={{
                          p: ({ children }) => <p className="mb-5 leading-7">{children}</p>,
                          h1: ({ children }) => <h1 className="text-2xl font-bold mt-10 mb-5 border-b border-border pb-3">{children}</h1>,
                          h2: ({ children }) => <h2 className="text-xl font-semibold mt-10 mb-4 text-primary">{children}</h2>,
                          h3: ({ children }) => <h3 className="text-lg font-semibold mt-8 mb-3">{children}</h3>,
                          h4: ({ children }) => <h4 className="text-base font-semibold mt-6 mb-2">{children}</h4>,
                          ul: ({ children }) => <ul className="my-5 ml-6 list-disc space-y-2">{children}</ul>,
                          ol: ({ children }) => <ol className="my-5 ml-6 list-decimal space-y-2">{children}</ol>,
                          li: ({ children }) => <li className="leading-7">{children}</li>,
                          strong: ({ children }) => <strong className="font-bold">{children}</strong>,
                          em: ({ children }) => <em className="italic text-muted-foreground">{children}</em>,
                          blockquote: ({ children }) => <blockquote className="border-l-4 border-primary pl-5 italic my-6 py-1">{children}</blockquote>,
                          code: ({ className, children }) => {
                            const isBlock = className?.includes('language-');
                            if (isBlock) {
                              return <code className="text-sm font-mono">{children}</code>;
                            }
                            return <code className="bg-muted px-1.5 py-0.5 rounded text-sm font-mono text-primary">{children}</code>;
                          },
                          pre: ({ children }) => <pre className="overflow-x-auto my-6 bg-muted p-4 rounded-lg border border-border">{children}</pre>,
                          hr: () => <hr className="my-8 border-border" />,
                          a: ({ href, children }) => <a href={href} className="text-primary underline hover:text-primary/80" target="_blank" rel="noopener noreferrer">{children}</a>,
                        }}
                      >
                        {message.content}
                      </ReactMarkdown>
                      <div className="flex items-center gap-1 mt-3 pt-2 border-t border-border/50">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                          onClick={() => handleCopy(message.content, index)}
                        >
                          {copiedIndex === index ? <Check className="h-3.5 w-3.5 mr-1" /> : <Copy className="h-3.5 w-3.5 mr-1" />}
                          {copiedIndex === index ? "Copied" : "Copy"}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                          onClick={() => handleSave(message.content, index)}
                          disabled={savedIndices.has(index)}
                        >
                          {savedIndices.has(index) ? <Check className="h-3.5 w-3.5 mr-1" /> : <Save className="h-3.5 w-3.5 mr-1" />}
                          {savedIndices.has(index) ? "Saved" : "Save to My Prompts"}
                        </Button>
                      </div>
                    </>
                  ) : (
                    <div className="whitespace-pre-wrap break-words">{message.content}</div>
                  )}
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-card border border-border rounded-lg p-4">
                  <Loader2 className="w-5 h-5 animate-spin text-primary" />
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        <div className="border-t bg-card/50 backdrop-blur-sm p-4">
          <div className="max-w-4xl mx-auto flex gap-2">
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Share your prompt idea..."
              className="min-h-[60px] resize-none"
              disabled={isLoading}
            />
            <Button
              onClick={handleSend}
              disabled={!input.trim() || isLoading}
              size="icon"
              className="h-[60px] w-[60px] shrink-0"
            >
              {isLoading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Send className="h-5 w-5" />
              )}
            </Button>
          </div>
        </div>
      </div>
    </ChatLayout>
  );
}
