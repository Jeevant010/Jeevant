/**
 * WhatsApp links need the full international number without "+" or zeros in
 * front. Saved Indian numbers are usually 10 digits, so 91 is assumed for those.
 */
export function whatsappNumber(raw: string): string {
  const international = raw.trim().startsWith("+");
  const digits = raw.replace(/\D/g, "");
  if (international) return digits;
  if (digits.startsWith("00")) return digits.slice(2);
  const local = digits.replace(/^0/, "");
  return local.length === 10 ? `91${local}` : digits;
}
