// Temporary script to extract emails from CSV
import { parse } from "https://deno.land/std@0.168.0/encoding/csv.ts";

const csvPath = new URL('./known-emails.csv', import.meta.url).pathname;
const csvContent = await Deno.readTextFile(csvPath);

const records = parse(csvContent, {
  skipFirstRow: true,
  columns: ["Contact Id", "First Name", "Last Name", "Phone", "Email", "Created", "Tags"]
});

const emails = records
  .map((record: any) => record.Email)
  .filter((email: string) => email && email.includes('@'))
  .map((email: string) => `"${email.toLowerCase()}"`);

console.log(`const KNOWN_EMAILS: string[] = [\n  ${emails.join(',\n  ')}\n];`);
