// Verifies the Cloudflare Access JWT on dashboard requests. Access already blocks anyone who
// hasn't signed in; checking the signature here means a mis-scoped Access app can't expose the
// dashboard, and a request that skipped Access (e.g. via workers.dev) is refused.

type Jwk = JsonWebKey & { kid: string };
type Claims = { aud: string | string[]; email?: string; exp: number; nbf?: number; iss: string };

const b64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const json = (s: string) => JSON.parse(new TextDecoder().decode(b64url(s)));

let cache: { team: string; keys: Jwk[]; at: number } | null = null;

async function certs(team: string, fetcher: typeof fetch): Promise<Jwk[]> {
  if (cache && cache.team === team && Date.now() - cache.at < 10 * 60 * 1000) return cache.keys;
  const res = await fetcher(`https://${team}/cdn-cgi/access/certs`);
  if (!res.ok) throw new Error(`Access certs ${res.status}`);
  const { keys } = (await res.json()) as { keys: Jwk[] };
  cache = { team, keys, at: Date.now() };
  return keys;
}

/** Returns the signed-in email, or null if the token is missing, forged, expired or for another app. */
export async function verifyAccess(
  token: string | null,
  opts: { team: string; aud: string; now?: number; fetcher?: typeof fetch },
): Promise<string | null> {
  if (!token || !opts.team || !opts.aud) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const header = json(parts[0]) as { alg: string; kid: string };
    const claims = json(parts[1]) as Claims;
    if (header.alg !== "RS256") return null;

    const jwk = (await certs(opts.team, opts.fetcher ?? fetch)).find((k) => k.kid === header.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const signed = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    if (!(await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64url(parts[2]), signed))) return null;

    const now = Math.floor((opts.now ?? Date.now()) / 1000);
    const auds = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (!auds.includes(opts.aud)) return null;
    if (claims.iss !== `https://${opts.team}`) return null;
    if (claims.exp <= now || (claims.nbf && claims.nbf > now + 60)) return null;
    return claims.email ?? null;
  } catch {
    return null;
  }
}

/** Test hook: forget cached signing keys. */
export function resetAccessCache() {
  cache = null;
}
