export function parseTaggedAccounts(text: string): string[] {
  return text
    .split(/[\s,]+/)
    .map((t) => t.trim().replace(/^@/, ""))
    .filter(Boolean);
}
