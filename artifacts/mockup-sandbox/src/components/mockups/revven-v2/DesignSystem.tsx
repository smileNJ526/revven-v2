import type { ReactNode } from "react";
import {
  Mail,
  Calendar,
  Image as ImageIcon,
  Sparkles,
  ArrowUpRight,
  Paperclip,
  Mic,
  ArrowUp,
  Check,
  Wrench,
} from "lucide-react";
import "./_group.css";

const SWATCHES = [
  { name: "Black", hex: "#060607", note: "page canvas" },
  { name: "Panel", hex: "#0A0A0C", note: "sidebar / rails" },
  { name: "Card", hex: "#101013", note: "resting surface" },
  { name: "Card hi", hex: "#17171B", note: "hover surface" },
  { name: "Line", hex: "#1E1E23", note: "hairline" },
  { name: "Line hi", hex: "#2B2B33", note: "raised edge" },
];

const INK = [
  { name: "Ink", hex: "#F6F4EF", note: "headings, primary" },
  { name: "Ink 2", hex: "#B7B4AD", note: "body copy" },
  { name: "Ink 3", hex: "#7B7873", note: "meta, labels" },
];

const GOLD = [
  { name: "Gold", hex: "#D9A441", note: "the accent" },
  { name: "Gold light", hex: "#F0C673", note: "hover / gradient top" },
  { name: "Gold deep", hex: "#8A6520", note: "pressed / edges" },
];

function Section({
  n,
  title,
  sub,
  children,
}: {
  n: string;
  title: string;
  sub: string;
  children: ReactNode;
}) {
  return (
    <section className="border-t border-[var(--rv-line)] px-14 py-11">
      <div className="mb-7 flex items-baseline gap-4">
        <span className="rv-eyebrow">{n}</span>
        <div>
          <h2 className="rv-serif text-[26px] leading-none text-[var(--rv-ink)]">{title}</h2>
          <p className="mt-2 text-[13px] text-[var(--rv-ink-3)]">{sub}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function Swatch({ name, hex, note }: { name: string; hex: string; note: string }) {
  return (
    <div>
      <div
        className="h-16 rounded-[10px] border border-[var(--rv-line-hi)]"
        style={{ background: hex }}
      />
      <div className="mt-2 text-[12.5px] text-[var(--rv-ink)]">{name}</div>
      <div className="font-mono text-[11px] uppercase text-[var(--rv-ink-3)]">{hex}</div>
      <div className="text-[11px] text-[var(--rv-ink-3)]">{note}</div>
    </div>
  );
}

export function DesignSystem() {
  return (
    <div className="rv min-h-screen w-full">
      {/* Masthead */}
      <header className="px-14 pb-12 pt-14">
        <div className="rv-eyebrow mb-5 flex items-center gap-2">
          <span className="inline-block h-[5px] w-[5px] rounded-full bg-[var(--rv-gold)]" />
          Revven v2 · design language
        </div>
        <h1 className="rv-serif text-[58px] leading-[1.05] text-[var(--rv-ink)]">
          Gilded <span className="italic text-[var(--rv-gold)]">Night</span>
        </h1>
        <p className="mt-5 max-w-[620px] text-[15px] leading-relaxed text-[var(--rv-ink-2)]">
          A near-black studio with one warm metal in it. Every surface is quiet; gold is spent only
          where the product wants your attention — the live action, the accent word, the primary
          commit. Headlines are set in a high-contrast Didone serif so the interface reads as a
          workshop, not a dashboard.
        </p>
        <div className="mt-8 flex flex-wrap gap-2.5">
          {["Near-black, never grey", "One accent, spent sparingly", "Serif display / sans UI", "Hairline structure"].map(
            (t) => (
              <span
                key={t}
                className="rounded-full border border-[var(--rv-line-hi)] px-3.5 py-1.5 text-[12px] text-[var(--rv-ink-2)]"
              >
                {t}
              </span>
            ),
          )}
        </div>
      </header>

      {/* 01 — Typography */}
      <Section
        n="01"
        title="Typography"
        sub="Playfair Display for anything that speaks. Inter for anything that works."
      >
        <div className="grid grid-cols-[1fr_300px] gap-12">
          <div className="space-y-7">
            <div className="border-b border-[var(--rv-line)] pb-6">
              <div className="mb-3 font-mono text-[11px] text-[var(--rv-ink-3)]">
                Display / Playfair Display 400 · 44px · -0.01em
              </div>
              <div className="rv-serif text-[44px] leading-tight text-[var(--rv-ink)]">
                Good morning, <span className="italic text-[var(--rv-gold)]">Joel.</span>
              </div>
            </div>
            <div className="border-b border-[var(--rv-line)] pb-6">
              <div className="mb-3 font-mono text-[11px] text-[var(--rv-ink-3)]">
                Title / Playfair Display 400 · 26px
              </div>
              <div className="rv-serif text-[26px] text-[var(--rv-ink)]">Creator Studio</div>
            </div>
            <div className="border-b border-[var(--rv-line)] pb-6">
              <div className="mb-3 font-mono text-[11px] text-[var(--rv-ink-3)]">
                Eyebrow / Inter 600 · 11px · 0.22em · uppercase
              </div>
              <div className="rv-eyebrow">• Your creation cockpit</div>
            </div>
            <div className="border-b border-[var(--rv-line)] pb-6">
              <div className="mb-3 font-mono text-[11px] text-[var(--rv-ink-3)]">
                Body / Inter 400 · 15px · 1.6
              </div>
              <p className="max-w-[520px] text-[15px] leading-[1.6] text-[var(--rv-ink-2)]">
                Tell Revven what needs to get done. Start rough; the polish happens here.
              </p>
            </div>
            <div>
              <div className="mb-3 font-mono text-[11px] text-[var(--rv-ink-3)]">
                UI / Inter 500 · 13.5px &nbsp;·&nbsp; Meta / Inter 400 · 11px
              </div>
              <div className="flex items-baseline gap-6">
                <span className="text-[13.5px] font-medium text-[var(--rv-ink)]">Plan this week</span>
                <span className="text-[11px] text-[var(--rv-ink-3)]">Updated 4 minutes ago</span>
              </div>
            </div>
          </div>

          <aside className="rv-card h-fit p-6">
            <div className="rv-eyebrow mb-4">Rules</div>
            <ul className="space-y-3 text-[12.5px] leading-relaxed text-[var(--rv-ink-2)]">
              <li>
                <span className="text-[var(--rv-ink)]">Serif is for nouns.</span> Greetings, tool
                names, page titles. Never for buttons or labels.
              </li>
              <li>
                <span className="text-[var(--rv-ink)]">Gold italic marks the personal.</span> The
                user's name, the one word that matters in a headline.
              </li>
              <li>
                <span className="text-[var(--rv-ink)]">Never bold the serif.</span> Weight 400 only —
                contrast comes from size, not weight.
              </li>
              <li>
                <span className="text-[var(--rv-ink)]">One display element per screen.</span>
              </li>
            </ul>
          </aside>
        </div>
      </Section>

      {/* 02 — Colour */}
      <Section n="02" title="Colour" sub="Six surfaces, three inks, one metal.">
        <div className="mb-8 grid grid-cols-6 gap-4">
          {SWATCHES.map((s) => (
            <Swatch key={s.name} {...s} />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-12">
          <div>
            <div className="mb-3 font-mono text-[11px] uppercase tracking-wider text-[var(--rv-ink-3)]">
              Ink
            </div>
            <div className="grid grid-cols-3 gap-4">
              {INK.map((s) => (
                <Swatch key={s.name} {...s} />
              ))}
            </div>
          </div>
          <div>
            <div className="mb-3 font-mono text-[11px] uppercase tracking-wider text-[var(--rv-ink-3)]">
              Accent — budget it
            </div>
            <div className="grid grid-cols-3 gap-4">
              {GOLD.map((s) => (
                <Swatch key={s.name} {...s} />
              ))}
            </div>
          </div>
        </div>
        <p className="mt-6 max-w-[720px] text-[13px] leading-relaxed text-[var(--rv-ink-3)]">
          Gold appears at most three times per viewport: the active nav mark, the one lit card, and
          the primary commit. If a fourth wants gold, something else has to give it up.
        </p>
      </Section>

      {/* 03 — Surfaces */}
      <Section
        n="03"
        title="Surfaces & cards"
        sub="A resting card is a hairline on near-black. A lit card earns a gold edge and a warm inner glow."
      >
        <div className="grid grid-cols-2 gap-5">
          <div className="rv-card rv-card-lit cursor-pointer p-5">
            <div className="flex gap-4">
              <span className="rv-chip">
                <Calendar className="h-4 w-4" />
              </span>
              <div>
                <div className="rv-eyebrow mb-1.5">Start here</div>
                <div className="text-[15px] font-medium text-[var(--rv-ink)]">Plan this week</div>
                <div className="mt-1.5 text-[13px] leading-relaxed text-[var(--rv-ink-2)]">
                  Draft a week of social posts for my business.
                </div>
              </div>
            </div>
          </div>
          <div className="rv-card cursor-pointer p-5">
            <div className="flex gap-4">
              <span className="rv-chip">
                <Mail className="h-4 w-4" />
              </span>
              <div>
                <div className="text-[15px] font-medium text-[var(--rv-ink)]">Write an email</div>
                <div className="mt-1.5 text-[13px] leading-relaxed text-[var(--rv-ink-2)]">
                  A friendly note to my customer list.
                </div>
              </div>
            </div>
          </div>
          <div className="rv-card cursor-pointer p-5">
            <div className="flex gap-4">
              <span className="rv-chip">
                <ImageIcon className="h-4 w-4" />
              </span>
              <div>
                <div className="text-[15px] font-medium text-[var(--rv-ink)]">Create a picture</div>
                <div className="mt-1.5 text-[13px] leading-relaxed text-[var(--rv-ink-2)]">
                  Uses one picture generation and saves the finished image in My Work.
                </div>
              </div>
            </div>
          </div>
          <div className="rv-card cursor-pointer p-5">
            <div className="flex gap-4">
              <span className="rv-chip">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <div className="text-[15px] font-medium text-[var(--rv-ink)]">Give me ideas</div>
                <div className="mt-1.5 text-[13px] leading-relaxed text-[var(--rv-ink-2)]">
                  Fresh angles for content, offers, or campaigns.
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Tool card */}
        <div className="mt-7 grid grid-cols-3 gap-5">
          <div className="rv-card cursor-pointer overflow-hidden">
            <div className="h-[128px] bg-[radial-gradient(120%_120%_at_30%_20%,#3a2c12_0%,#0d0d10_70%)]" />
            <div className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="rv-serif text-[20px] text-[var(--rv-ink)]">Perfect Hire</div>
                <ArrowUpRight className="h-4 w-4 flex-none text-[var(--rv-gold)]" />
              </div>
              <p className="mt-2 text-[12.5px] leading-relaxed text-[var(--rv-ink-2)]">
                Answer a few questions to generate a complete hiring package.
              </p>
            </div>
          </div>
          <div className="col-span-2 rv-card p-6">
            <div className="rv-eyebrow mb-4">Anatomy</div>
            <dl className="grid grid-cols-2 gap-x-8 gap-y-3 text-[12.5px]">
              {[
                ["Radius", "14px card · 10px chip · 9px control"],
                ["Hairline", "1px #1E1E23, #2B2B33 on hover"],
                ["Card padding", "20px · 24px for panels"],
                ["Grid gutter", "20px"],
                ["Lit edge", "rgba(217,164,65,.38) + inner radial wash"],
                ["Shadow", "0 24px 60px -32px rgba(0,0,0,.9)"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 border-b border-[var(--rv-line)] pb-2">
                  <dt className="text-[var(--rv-ink-3)]">{k}</dt>
                  <dd className="text-right font-mono text-[11.5px] text-[var(--rv-ink-2)]">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </Section>

      {/* 04 — Controls */}
      <Section n="04" title="Controls" sub="Gold is reserved for the single commit action on a screen.">
        <div className="flex flex-wrap items-center gap-3">
          <button className="rv-btn-gold px-4 py-2 text-[13px]">Upgrade plan</button>
          <button className="rv-btn-ghost px-4 py-2 text-[13px]">Manage billing</button>
          <button className="px-4 py-2 text-[13px] text-[var(--rv-ink-3)] transition-colors hover:text-[var(--rv-ink)]">
            Cancel
          </button>
          <span className="flex items-center gap-1.5 rounded-full border border-[rgba(217,164,65,0.3)] bg-[var(--rv-gold-wash)] px-3 py-1 text-[11.5px] text-[var(--rv-gold)]">
            <Check className="h-3 w-3" /> Current plan
          </span>
          <span className="flex items-center gap-1.5 rounded-full border border-[var(--rv-line-hi)] px-3 py-1 text-[11.5px] text-[var(--rv-ink-2)]">
            <span className="rv-pulse h-[6px] w-[6px] rounded-full bg-[var(--rv-green)]" /> Ready
          </span>
          <span className="rounded-full border border-[var(--rv-line-hi)] px-3 py-1 text-[11.5px] text-[var(--rv-ink-3)]">
            29 tools ready
          </span>
        </div>

        <div className="mt-7 grid grid-cols-[1fr_260px] gap-6">
          {/* Composer */}
          <div>
            <div className="mb-3 font-mono text-[11px] text-[var(--rv-ink-3)]">Composer</div>
            <div className="rv-card flex items-end gap-3 p-3.5">
              <Paperclip className="mb-1.5 h-4 w-4 flex-none text-[var(--rv-ink-3)]" />
              <div className="min-h-[46px] flex-1 pt-1.5 text-[14px] text-[var(--rv-ink-3)]">
                Draft an email to my customer list…
              </div>
              <Mic className="mb-1.5 h-4 w-4 flex-none text-[var(--rv-ink-3)]" />
              <button className="rv-btn-gold flex h-8 w-8 flex-none items-center justify-center">
                <ArrowUp className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Nav states */}
          <div>
            <div className="mb-3 font-mono text-[11px] text-[var(--rv-ink-3)]">Nav states</div>
            <div className="rv-card space-y-1 p-3 pl-[21px]">
              <a className="rv-nav rv-nav-active cursor-pointer">
                <Wrench className="h-[15px] w-[15px] text-[var(--rv-gold)]" />
                Tools
              </a>
              <a className="rv-nav cursor-pointer">
                <Sparkles className="h-[15px] w-[15px] text-[var(--rv-ink-3)]" />
                Prometheus
              </a>
              <a className="rv-nav cursor-pointer">
                <Mail className="h-[15px] w-[15px] text-[var(--rv-ink-3)]" />
                Messages
              </a>
            </div>
          </div>
        </div>
      </Section>

      <footer className="border-t border-[var(--rv-line)] px-14 py-9">
        <div className="rv-rule-fade mb-5 w-[120px]" />
        <p className="max-w-[640px] text-[12.5px] leading-relaxed text-[var(--rv-ink-3)]">
          Applied across Home, All Tools, the tool workspace and Plan &amp; Billing — the four frames
          to the right of this one. Nav, groups and tool copy are the real v2 catalogue, so what you
          see is your product wearing the system, not a stand-in.
        </p>
      </footer>
    </div>
  );
}
