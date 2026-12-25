const DEFAULT_EMAILS = [
  "chris.vandomelen@ts-contracting.com",
  "shane.endicott@ts-contracting.com",
  "michael.hansen@ts-contracting.com",
];

export function allowedEmails(raw = process.env.ALLOWED_EMAILS): Set<string> {
  const source = raw?.trim() ? raw.split(/[,\s]+/) : DEFAULT_EMAILS;
  return new Set(source.map((email) => email.trim().toLowerCase()).filter(Boolean));
}

export function emailAllowed(email: string, raw = process.env.ALLOWED_EMAILS): boolean {
  return allowedEmails(raw).has(email.trim().toLowerCase());
}
