import { assertEquals, assert } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { sanitizeText, decodeXmlEntities, docxXmlToText } from "./index.ts";

Deno.test("sanitizeText preserves newlines and structure", () => {
  const input = "Jeff Lefkowitz\nSenior Advisor\n\n\n\nExperience:\n  - Acme Corp   2020-2023";
  const out = sanitizeText(input);
  assert(out.includes("Jeff Lefkowitz\nSenior Advisor"), "keeps line breaks");
  assert(out.includes("Experience:"), "keeps sections");
  assert(!out.includes("\n\n\n"), "collapses 3+ blank lines to 2");
});

Deno.test("sanitizeText strips control chars but keeps tabs", () => {
  const out = sanitizeText("a\tb\u0007c");
  assertEquals(out, "a\tbc");
});

Deno.test("decodeXmlEntities handles named, decimal, and hex entities", () => {
  assertEquals(
    decodeXmlEntities("AT&amp;T &lt;tag&gt; &quot;x&quot; &apos;y&apos; &#233; &#x2013;"),
    "AT&T <tag> \"x\" 'y' é –"
  );
});

Deno.test("docxXmlToText preserves paragraphs, tabs, tables, and breaks", () => {
  const xml = `
    <w:document><w:body>
      <w:p><w:r><w:t>Jeff Lefkowitz</w:t></w:r></w:p>
      <w:p><w:r><w:t>555-123-4567</w:t></w:r></w:p>
      <w:p><w:r><w:t>Experience</w:t></w:r></w:p>
      <w:p>
        <w:r><w:t>Acme Corp</w:t></w:r>
        <w:r><w:tab/></w:r>
        <w:r><w:t>2020-2023</w:t></w:r>
        <w:r><w:br/></w:r>
        <w:r><w:t>Led team of 5</w:t></w:r>
      </w:p>
      <w:tbl>
        <w:tr><w:tc><w:p><w:r><w:t>Skill</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Years</w:t></w:r></w:p></w:tc></w:tr>
        <w:tr><w:tc><w:p><w:r><w:t>SQL</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>10</w:t></w:r></w:p></w:tc></w:tr>
      </w:tbl>
    </w:body></w:document>`;

  const text = sanitizeText(docxXmlToText(xml));

  assert(text.includes("Jeff Lefkowitz"), "name preserved");
  assert(text.includes("555-123-4567"), "phone preserved");
  assert(/Acme Corp[\s\S]{0,5}2020-2023/.test(text), "company and dates near each other");
  assert(/\t/.test(text), "tab characters preserved");
  assert(text.includes("Led team of 5"), "break preserved as newline");
  assert(/Skill[\s\S]{0,5}Years/.test(text), "table header row preserved");
  assert(/SQL[\s\S]{0,5}10\b/.test(text), "second table row preserved");

  // Confirm we did NOT collapse everything onto one line
  const lines = text.split("\n").filter((l) => l.trim().length > 0);
  assert(lines.length >= 5, `expected multi-line output, got ${lines.length}`);

  // Confirm no raw XML tags leaked through
  assert(!/<w:|<\//.test(text), "no raw XML tags remain");
});

Deno.test("docxXmlToText decodes XML entities inside runs", () => {
  const xml = `<w:p><w:r><w:t>Q&amp;A &lt;draft&gt; &#8212; done</w:t></w:r></w:p>`;
  assertEquals(docxXmlToText(xml), "Q&A <draft> — done");
});
