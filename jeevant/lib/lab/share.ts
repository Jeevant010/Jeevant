export type LabLanguage = "javascript" | "python" | "html";
export type SharedCode = { language: LabLanguage; code: string };

const LANGUAGES: LabLanguage[] = ["javascript", "python", "html"];
export const MAX_SHARED_CODE = 12_000;

export function isLabLanguage(value: unknown): value is LabLanguage {
  return LANGUAGES.includes(value as LabLanguage);
}

/** The code lives after the # in the link, so it is never sent to the server. */
export function encodeShare({ language, code }: SharedCode): string | null {
  if (code.length > MAX_SHARED_CODE) return null;
  let binary = "";
  for (const byte of new TextEncoder().encode(JSON.stringify([language, code]))) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeShare(value: string): SharedCode | null {
  try {
    const binary = atob(value.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const parsed: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (!Array.isArray(parsed)) return null;
    const [language, code] = parsed;
    if (!isLabLanguage(language) || typeof code !== "string" || code.length > MAX_SHARED_CODE) return null;
    return { language, code };
  } catch {
    return null;
  }
}
