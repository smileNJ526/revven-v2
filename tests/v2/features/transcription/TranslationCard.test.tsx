/**
 * @file Tests (transcription): TranslationCard presentational component.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  TranslationCard,
  type TranslationCardProps,
} from "@/v2/features/transcription/TranslationCard";

function makeProps(overrides: Partial<TranslationCardProps> = {}): TranslationCardProps {
  return {
    targetLanguage: "Spanish",
    onTargetLanguageChange: vi.fn(),
    translatedText: "",
    onTranslatedTextChange: vi.fn(),
    isTranslating: false,
    onTranslate: vi.fn(),
    onCopy: vi.fn(),
    onDownload: vi.fn(),
    ...overrides,
  };
}

describe("TranslationCard", () => {
  it("renders the language selector and translate button", () => {
    render(<TranslationCard {...makeProps()} />);
    expect(screen.getByLabelText(/target language/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /translate/i })).toBeInTheDocument();
  });

  it("shows 'Translating…' while in progress", () => {
    render(<TranslationCard {...makeProps({ isTranslating: true })} />);
    expect(screen.getByRole("button", { name: /translating/i })).toBeInTheDocument();
  });

  it("does not show the translated textarea when translatedText is empty", () => {
    render(<TranslationCard {...makeProps({ translatedText: "" })} />);
    expect(screen.queryByPlaceholderText(/translation will appear here/i)).not.toBeInTheDocument();
  });

  it("shows the translated textarea and copy/download when text is present", () => {
    render(<TranslationCard {...makeProps({ translatedText: "Hola mundo" })} />);
    expect(screen.getByDisplayValue("Hola mundo")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /copy/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /download/i })).toBeInTheDocument();
  });

  it("calls onTranslate when Translate is clicked", async () => {
    const onTranslate = vi.fn();
    render(<TranslationCard {...makeProps({ onTranslate })} />);
    await userEvent.click(screen.getByRole("button", { name: /translate/i }));
    expect(onTranslate).toHaveBeenCalledTimes(1);
  });

  it("calls onTargetLanguageChange when the language is changed", async () => {
    const onTargetLanguageChange = vi.fn();
    render(<TranslationCard {...makeProps({ onTargetLanguageChange })} />);
    await userEvent.selectOptions(
      screen.getByLabelText(/target language/i),
      "French",
    );
    expect(onTargetLanguageChange).toHaveBeenCalledWith("French");
  });
});
