/**
 * @file Brand Kit contact-details form — presentational; owns local input state.
 * @layer feature:brand-kit (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it collects contact details and hands a complete, validated
 * {@link ContactDetails} to the page via `onGenerate`. It never fetches — the
 * page owns the generation lifecycle and passes `isPending` back to lock submit.
 */
import { useState, type SubmitEvent, type ReactElement } from "react";
import type { ContactDetails } from "./types";

/** Props for {@link ContactForm}. */
export interface ContactFormProps {
  /** True while a generation batch is in flight (disables submit). */
  isPending: boolean;
  /** Called with the validated contact details when the form is submitted. */
  onGenerate: (details: ContactDetails) => void;
}

const FIELD_CLASS =
  "mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const LABEL_CLASS = "block text-sm font-medium text-foreground";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Controlled contact form; required name + valid email gate the submit. */
export function ContactForm({ isPending, onGenerate }: ContactFormProps): ReactElement {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [website, setWebsite] = useState("");
  const [address, setAddress] = useState("");
  const [showEmailError, setShowEmailError] = useState(false);

  const emailValid = EMAIL_PATTERN.test(email);
  const canSubmit = name.trim() !== "" && emailValid && !isPending;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (email.trim() !== "" && !emailValid) {
      setShowEmailError(true);
    }
    if (!canSubmit) {
      return;
    }
    onGenerate({ name, email, phone, website, address });
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Contact details"
      className="flex flex-col gap-5 rounded-lg border bg-card p-6 text-card-foreground"
    >
      <div>
        <h2 className="text-lg font-semibold tracking-tight">Your contact details</h2>
        <p className="text-sm text-muted-foreground">
          These appear on your business cards and letterhead. Social media assets use
          only your logo.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="bk-name" className={LABEL_CLASS}>
            Full name <span className="text-destructive">*</span>
          </label>
          <input
            id="bk-name"
            name="name"
            required
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
            placeholder="John Doe"
            className={FIELD_CLASS}
          />
        </div>
        <div>
          <label htmlFor="bk-email" className={LABEL_CLASS}>
            Email <span className="text-destructive">*</span>
          </label>
          <input
            id="bk-email"
            name="email"
            type="email"
            required
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setShowEmailError(false);
            }}
            placeholder="john@example.com"
            className={FIELD_CLASS}
          />
          {showEmailError ? (
            <p className="mt-1 text-xs text-destructive">
              Please enter a valid email address.
            </p>
          ) : null}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="bk-phone" className={LABEL_CLASS}>
            Phone
          </label>
          <input
            id="bk-phone"
            name="phone"
            type="tel"
            value={phone}
            onChange={(event) => {
              setPhone(event.target.value);
            }}
            placeholder="+1 (555) 123-4567"
            className={FIELD_CLASS}
          />
        </div>
        <div>
          <label htmlFor="bk-website" className={LABEL_CLASS}>
            Website
          </label>
          <input
            id="bk-website"
            name="website"
            type="url"
            value={website}
            onChange={(event) => {
              setWebsite(event.target.value);
            }}
            placeholder="www.example.com"
            className={FIELD_CLASS}
          />
        </div>
      </div>

      <div>
        <label htmlFor="bk-address" className={LABEL_CLASS}>
          Business address
        </label>
        <input
          id="bk-address"
          name="address"
          value={address}
          onChange={(event) => {
            setAddress(event.target.value);
          }}
          placeholder="123 Main St, City, State 12345"
          className={FIELD_CLASS}
        />
      </div>

      <p className="text-xs text-muted-foreground">
        Fields marked * are required. Phone, website, and address are optional.
      </p>

      <button
        type="submit"
        disabled={!canSubmit}
        className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isPending ? "Generating…" : "Generate brand kit"}
      </button>
    </form>
  );
}
