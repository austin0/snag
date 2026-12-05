// Pulls a one-time code out of an email. Heuristic, not magic: it only fires on mail that
// looks like a verification email, then picks the code-shaped token closest to a keyword.

const GATE =
  /\b(verification|verify|one[- ]?time|otp|passcode|2fa|two[- ]factor|mfa|security code|login code|sign[- ]?in|log[- ]?in|authenticat\w*|confirm\w*|code)\b/i;
const NEAR = /\b(code|otp|passcode|pin|token|verification|one[- ]?time|2fa|security)\b/gi;

export function htmlToText(html: string): string {
  return html
    .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/(p|div|tr|td|h\d|li|table)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function clean(text: string): string {
  return text
    .replace(/https?:\/\/\S+/g, " ") // URLs are full of digits
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, " ") // email addresses
    .replace(/\+?\d[\d ()-]{8,}\d/g, (m) => (/^\d{3}[ -]\d{3}$/.test(m) ? m : " ")) // phone numbers
    .replace(/[ \t]+/g, " ");
}

type Candidate = { code: string; index: number; score: number };

function candidates(text: string, inSubject: boolean): Candidate[] {
  const out: Candidate[] = [];
  const keywordAt: number[] = [];
  for (const m of text.matchAll(NEAR)) keywordAt.push(m.index!);
  const distance = (i: number) =>
    keywordAt.length ? Math.min(...keywordAt.map((k) => Math.abs(k - i))) : 1000;

  const push = (code: string, index: number, base: number) => {
    const before = text.slice(Math.max(0, index - 2), index);
    const after = text.slice(index + code.length, index + code.length + 2);
    if (/[$£€#]\s?$/.test(before) || /^\s?%/.test(after) || /^[.,]\d/.test(after)) return;
    let score = base - Math.min(distance(index), 300) / 10;
    if (inSubject) score += 15;
    // A code alone on its own line is the usual layout.
    const line = text.slice(text.lastIndexOf("\n", index) + 1).split("\n")[0].trim();
    if (line === code || line.replace(/[\s-]/g, "") === code.replace(/[\s-]/g, "")) score += 20;
    out.push({ code, index, score });
  };

  // Digits: 4–8 long, optional "G-" style prefix, or split as "123 456" / "123-456".
  for (const m of text.matchAll(/(?<![\w-])(?:[A-Z]{1,3}-)?(\d{3}[ -]\d{3}|\d{4,8})(?![\w-])/g)) {
    const d = m[1];
    const digits = d.replace(/[ -]/g, "");
    if (digits.length === 4 && /^(19|20)\d\d$/.test(digits)) continue; // years
    const base = digits.length === 6 ? 40 : digits.length === 8 ? 32 : 28;
    push(d, m.index! + m[0].length - d.length, base);
  }
  // Mixed upper-case letters and digits, 6–8 long (e.g. "K7Q2MX"). Riskier, so weaker.
  for (const m of text.matchAll(/(?<![\w-])(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])[A-Z0-9]{6,8}(?![\w-])/g)) {
    push(m[0], m.index!, 18);
  }
  return out;
}

export function extractCode(subject: string, body: string): string | null {
  const s = clean(subject ?? "");
  const b = clean(body ?? "").slice(0, 6000);
  if (!GATE.test(s) && !GATE.test(b.slice(0, 1500))) return null;

  const all = [...candidates(s, true), ...candidates(b, false)];
  if (!all.length) return null;
  // Body candidates far from any keyword are noise (order numbers, footers).
  const best = all.sort((x, y) => y.score - x.score || x.index - y.index)[0];
  if (best.score < 5) return null;
  return best.code.replace(/[ -]/g, "");
}
