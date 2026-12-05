# Per-provider spend visibility (Anthropic / OpenAI / Grok / Lovable AI)

## What the data shows today

Usage logs record a model name but **no provider field**, so spend cannot be split by API key with confidence. Here is what is measurable right now.

### Last 30 days, from usage logs

| Key | What it powers | Logged activity | Logged cost |
|---|---|---|---|
| Anthropic (`ANTHROPIC_API_KEY`) | Claude path in chat-completion, tool-chat, YouTube script, content calendar | Claude models total 28,700+ actions | ~$6,987 logged against all Claude calls, but **not separable from OpenRouter Claude** |
| OpenAI (`OPENAI_API_KEY`) | Whisper voice-to-text, realtime voice, embeddings fallback, memory summary | 51 whisper-1 calls, 11 gpt-5.2 calls | $0.0138 (gpt-5.2 logged $0) |
| Grok (`XAI_API_KEY`) | Grok models in chat-completion | 2 calls (`grok-4.20-0309-reasoning`) | $0 logged |
| Lovable AI Gateway (`LOVABLE_API_KEY`) | Embeddings, Gemini text/image, many generator functions | **34,581 gateway requests in the last 7 days** (mostly `openai/text-embedding-3-small`, plus 1,483 `google/gemini-2.5-flash`) | Billed in Lovable credits, not written to usage logs |

### The gap
- Claude spend is one undivided bucket — OpenRouter and direct Anthropic calls both log as `claude-*`.
- Grok, gpt-5.2, and all image/video providers log actions with `$0`.
- Lovable AI Gateway spend lives only in gateway logs (credits), never in usage logs.

## Proposed work

1. **Add a provider tag on every logged call.** Write `provider` into usage-log metadata at each call site (`openrouter`, `anthropic`, `openai`, `xai`, `lovable`, `fal`, `kie`, `heygen`), so any future breakdown is a one-line group-by.
2. **Fill in missing cost.** Price the calls currently logging `$0` (Grok, gpt-5.2, claude-sonnet-4-6, Whisper realtime) from each provider's token rates, and record credits for Lovable Gateway calls.
3. **Provider spend view.** A read-only SQL view returning cost, calls, tokens and unique users per provider per day, so this question is answerable instantly from then on.
4. **Optional export.** A CSV export of provider spend by day for reconciliation against provider invoices.

## Technical notes
- Central helper for usage logging so provider tagging is not repeated per function.
- Lovable AI Gateway spend can also be read from gateway request logs; the view would carry it as credits, kept separate from USD.
- No schema-breaking change: `provider` goes into the existing `metadata` jsonb (optionally promoted to a column later).
- Historical rows cannot be retroactively attributed except by model-name heuristics; the view starts clean from deployment.
