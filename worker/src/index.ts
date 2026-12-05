import PostalMime from "postal-mime";
import { DurableObject } from "cloudflare:workers";
import { extractCode, htmlToText } from "./extract";
import { errorText, forwardAll } from "./deliver";
import { verifyAccess } from "./access";
import { forwarderAllowed, gmailConfirmation, isIngest, type GmailConfirmation } from "./ingest";
import { DASHBOARD_CSP, dashboardHtml, dashboardJs, setupHtml } from "./dashboard";

export interface Env {
  HUB: DurableObjectNamespace<CodeHub>;
  /** Legacy shared token, still accepted alongside per-browser keys. Optional. */
  AUTH_TOKEN?: string;
  /** Cloudflare Access team domain and the dashboard app's audience tag. */
  ACCESS_TEAM?: string;
  ACCESS_AUD?: string;
  /** The extension the dashboard hands keys to. */
  EXTENSION_ID?: string;
  /** Verified Email Routing destination every message is delivered to. Required. */
  FORWARD_TO?: string;
  /** Optional second verified destination: every message goes to both. */
  BACKUP_TO?: string;
  /** Private intake addresses (comma-separated) that inbox rules forward code-email copies to. */
  INGEST_ADDRESSES?: string;
  /** Inboxes allowed to forward to them (comma-separated), e.g. your Gmail address. */
  FORWARDERS?: string;
}

export type CodeEvent = { code: string; to: string; from: string; subject: string; at: number };

export type Delivery = {
  at: number;
  from: string;
  to: string;
  subject: string;
  /**
   * Catch-all mode: delivered (every inbox took it), partial (at least one did), failed (none did; sender retries).
   * Copy mode: copy (a forwarded copy, read for a code), ignored (not from an allowed forwarder).
   */
  status: "delivered" | "partial" | "failed" | "copy" | "ignored";
  failures: { destination: string; error: string }[];
  code: string | null;
};

const PROTOCOL = "snag";
const MAX_PARSE_BYTES = 256 * 1024;
const KEEP_DELIVERIES = 500;
const ALERT_REPLAY_MS = 7 * 24 * 60 * 60 * 1000;
const PENDING_TTL_MS = 15 * 60 * 1000;
/** Fixed by the "key" in extension/manifest.json; override (EXTENSION_ID) for a build with a different key. */
const DEFAULT_EXTENSION_ID = "glgkjhodlaanpejmihdfkcehpabigjal";

/** Only real delivery problems raise alerts; copies and ignored mail never do. */
const isProblem = (d: Delivery) => d.status === "partial" || d.status === "failed";
const list = (v?: string) => (v ?? "").split(",").map((s) => s.trim()).filter(Boolean);

/** One instance holds every connected extension, the latest code and the delivery log. */
export class CodeHub extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Keep-alive pings are answered without waking the object.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    ctx.storage.sql.exec(
      `CREATE TABLE IF NOT EXISTS deliveries (
         id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, json TEXT NOT NULL)`,
    );
    // One row per paired browser. Only a hash of each key is stored.
    ctx.storage.sql.exec(
      `CREATE TABLE IF NOT EXISTS devices (
         id TEXT PRIMARY KEY, name TEXT NOT NULL, hash TEXT NOT NULL UNIQUE,
         created INTEGER NOT NULL, last_seen INTEGER)`,
    );
  }

  async addDevice(name: string): Promise<{ id: string; token: string }> {
    const id = crypto.randomUUID();
    const token = hex(crypto.getRandomValues(new Uint8Array(32)));
    this.ctx.storage.sql.exec(
      "INSERT INTO devices (id, name, hash, created) VALUES (?, ?, ?, ?)",
      id, name, await sha256(token), Date.now(),
    );
    return { id, token };
  }

  /** Keys minted on the dashboard but never used by an extension expire. */
  private purgePending() {
    this.ctx.storage.sql.exec("DELETE FROM devices WHERE last_seen IS NULL AND created < ?", Date.now() - PENDING_TTL_MS);
  }

  async listDevices() {
    this.purgePending();
    return this.ctx.storage.sql
      .exec<{ id: string; name: string; created: number; last_seen: number | null }>(
        "SELECT id, name, created, last_seen FROM devices ORDER BY created DESC",
      )
      .toArray()
      .map((d) => ({ id: d.id, name: d.name, created: d.created, lastSeen: d.last_seen }));
  }

  async removeDevice(id: string): Promise<void> {
    this.ctx.storage.sql.exec("DELETE FROM devices WHERE id = ?", id);
    // Disconnect it now rather than at its next reconnect.
    for (const ws of this.ctx.getWebSockets(`device:${id}`)) {
      try {
        ws.close(4001, "disconnected from dashboard");
      } catch {}
    }
  }

  /** Returns the device id for a valid key, or null. */
  async checkKey(token: string): Promise<string | null> {
    this.purgePending();
    const row = this.ctx.storage.sql
      .exec<{ id: string; last_seen: number | null }>("SELECT id, last_seen FROM devices WHERE hash = ?", await sha256(token))
      .toArray()[0];
    if (!row) return null;
    if (!row.last_seen || Date.now() - row.last_seen > 60_000) {
      this.ctx.storage.sql.exec("UPDATE devices SET last_seen = ? WHERE id = ?", Date.now(), row.id);
    }
    return row.id;
  }

  async fetch(req: Request): Promise<Response> {
    const [client, server] = Object.values(new WebSocketPair());
    // Tagged with the device, so disconnecting it in the dashboard closes this socket.
    const device = req.headers.get("x-device-id");
    this.ctx.acceptWebSocket(server, device ? [`device:${device}`] : []);
    const latest = await this.ctx.storage.get<CodeEvent>("latest");
    server.send(JSON.stringify({ type: "hello", latest: latest ?? null }));
    // Replay recent delivery problems, so an alert raised while Chrome was closed still reaches you.
    // The extension ignores ones it has already shown.
    const since = Date.now() - ALERT_REPLAY_MS;
    for (const d of await this.deliveries(KEEP_DELIVERIES)) {
      if (d.at >= since && isProblem(d)) server.send(JSON.stringify({ type: "alert", ...d }));
    }
    return new Response(null, {
      status: 101,
      webSocket: client,
      headers: { "Sec-WebSocket-Protocol": PROTOCOL },
    });
  }

  private broadcast(payload: unknown): number {
    const msg = JSON.stringify(payload);
    const sockets = this.ctx.getWebSockets();
    for (const ws of sockets) {
      try {
        ws.send(msg);
      } catch {}
    }
    return sockets.length;
  }

  async publish(evt: CodeEvent): Promise<number> {
    await this.ctx.storage.put("latest", evt);
    return this.broadcast({ type: "code", ...evt });
  }

  async setConfirmation(c: GmailConfirmation & { at: number }): Promise<void> {
    await this.ctx.storage.put("gmailConfirmation", c);
  }

  async confirmation(): Promise<(GmailConfirmation & { at: number }) | null> {
    return (await this.ctx.storage.get<GmailConfirmation & { at: number }>("gmailConfirmation")) ?? null;
  }

  async latest(): Promise<CodeEvent | null> {
    return (await this.ctx.storage.get<CodeEvent>("latest")) ?? null;
  }

  /** Logs every email. Anything short of full delivery is also pushed to the extension as an alert. */
  async record(d: Delivery): Promise<void> {
    this.ctx.storage.sql.exec("INSERT INTO deliveries (at, json) VALUES (?, ?)", d.at, JSON.stringify(d));
    this.ctx.storage.sql.exec(
      "DELETE FROM deliveries WHERE id <= (SELECT MAX(id) FROM deliveries) - ?",
      KEEP_DELIVERIES,
    );
    if (isProblem(d)) this.broadcast({ type: "alert", ...d });
  }

  async deliveries(limit: number): Promise<Delivery[]> {
    return this.ctx.storage.sql
      .exec<{ json: string }>("SELECT json FROM deliveries ORDER BY id DESC LIMIT ?", limit)
      .toArray()
      .map((r) => JSON.parse(r.json));
  }

  webSocketMessage() {}
  webSocketClose(ws: WebSocket, code: number, reason: string) {
    try {
      ws.close(code, reason);
    } catch {}
  }
}

function hub(env: Env) {
  return env.HUB.get(env.HUB.idFromName("hub"));
}

function safeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  if (x.byteLength !== y.byteLength) return false;
  return crypto.subtle.timingSafeEqual(x, y);
}

function hex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256(s: string): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))));
}

/** "legacy" for the shared AUTH_TOKEN, a device id for a paired browser's key, or null. */
async function authorised(req: Request, env: Env): Promise<string | null> {
  // Browsers can't set headers on a WebSocket, so the key travels as a subprotocol.
  const protos = (req.headers.get("Sec-WebSocket-Protocol") ?? "").split(",").map((p) => p.trim());
  const bearer = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const candidates = [...protos, bearer].filter((t) => /^[0-9a-f]{64}$/.test(t));
  for (const t of candidates) {
    if (env.AUTH_TOKEN && safeEqual(t, env.AUTH_TOKEN)) return "legacy";
    const device = await hub(env).checkKey(t);
    if (device) return device;
  }
  return null;
}

const json = (data: unknown, init: ResponseInit = {}) => Response.json(data, init);

/** /dashboard: behind Cloudflare Access, and the Access JWT is verified here too. */
async function dashboard(req: Request, env: Env, url: URL): Promise<Response> {
  if (!env.ACCESS_TEAM || !env.ACCESS_AUD) {
    if (url.pathname !== "/dashboard" && url.pathname !== "/dashboard/") return new Response("Not set up", { status: 403 });
    return new Response(setupHtml(url.host), {
      status: 503,
      headers: { "content-type": "text/html; charset=utf-8", "Content-Security-Policy": DASHBOARD_CSP, "Cache-Control": "no-store" },
    });
  }
  const email = await verifyAccess(req.headers.get("Cf-Access-Jwt-Assertion"), {
    team: env.ACCESS_TEAM ?? "",
    aud: env.ACCESS_AUD ?? "",
  });
  if (!email) {
    return new Response(
      "This address isn't behind Cloudflare Access, or your sign-in didn't verify. Open the dashboard at the address you protected with Access.",
      { status: 403 },
    );
  }

  const headers = {
    "Content-Security-Policy": DASHBOARD_CSP,
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cache-Control": "no-store",
  };
  const path = url.pathname;

  if (path === "/dashboard" || path === "/dashboard/") {
    return new Response(dashboardHtml(email), { headers: { ...headers, "content-type": "text/html; charset=utf-8" } });
  }
  if (path === "/dashboard/app.js") {
    return new Response(dashboardJs(env.EXTENSION_ID || DEFAULT_EXTENSION_ID), {
      headers: { ...headers, "content-type": "text/javascript; charset=utf-8" },
    });
  }

  // API calls change state with the Access cookie, so refuse anything not sent by this page.
  if (req.method !== "GET" && req.headers.get("Origin") !== url.origin) {
    return new Response("cross-origin request refused", { status: 403 });
  }
  if (path === "/dashboard/api/state" && req.method === "GET") {
    const [devices, deliveries, confirmation] = await Promise.all([
      hub(env).listDevices(),
      hub(env).deliveries(100),
      hub(env).confirmation(),
    ]);
    const intake = list(env.INGEST_ADDRESSES);
    return json({ email, devices, deliveries, intake, forwarders: list(env.FORWARDERS), confirmation }, { headers });
  }
  if (path === "/dashboard/api/pair" && req.method === "POST") {
    const body = (await req.json().catch(() => ({}))) as { name?: unknown };
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 60) : "";
    if (!name) return new Response("name is required", { status: 400 });
    return json(await hub(env).addDevice(name), { headers });
  }
  if (path === "/dashboard/api/test" && req.method === "POST") {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const delivered = await hub(env).publish({ code, to: "test@snag", from: "snag", subject: "Test code", at: Date.now() });
    return json({ code, delivered }, { headers });
  }
  const del = path.match(/^\/dashboard\/api\/devices\/([0-9a-f-]{36})$/);
  if (del && req.method === "DELETE") {
    await hub(env).removeDevice(del[1]);
    return new Response(null, { status: 204, headers });
  }
  return new Response("not found", { status: 404 });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === "/dashboard" || url.pathname.startsWith("/dashboard/")) return dashboard(req, env, url);

    // The extension's options page calls /test from a chrome-extension:// origin.
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Authorization",
      "Access-Control-Allow-Methods": "GET, POST",
    };
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    const who = await authorised(req, env);
    if (!who) return new Response("unauthorised", { status: 401, headers: cors });

    if (url.pathname === "/ws") {
      if (req.headers.get("Upgrade") !== "websocket") return new Response("expected websocket", { status: 426 });
      const forward = new Request(req);
      forward.headers.delete("x-device-id"); // only this Worker sets it
      if (who !== "legacy") forward.headers.set("x-device-id", who);
      return hub(env).fetch(forward);
    }
    if (url.pathname === "/latest") return Response.json(await hub(env).latest(), { headers: cors });
    if (url.pathname === "/deliveries") {
      const limit = Math.min(Math.max(Number(url.searchParams.get("limit")) || 50, 1), KEEP_DELIVERIES);
      return Response.json(await hub(env).deliveries(limit), { headers: cors });
    }
    if (url.pathname === "/test" && req.method === "POST") {
      const code = String(Math.floor(100000 + Math.random() * 900000));
      const delivered = await hub(env).publish({
        code,
        to: "test@relay",
        from: "snag",
        subject: "Test code",
        at: Date.now(),
      });
      return Response.json({ code, delivered }, { headers: cors });
    }
    return new Response("not found", { status: 404, headers: cors });
  },

  /**
   * Delivery comes first and is the only thing allowed to fail the email. A thrown error makes
   * Cloudflare answer the sender with a temporary 4xx, so the sending server retries later:
   * mail is delayed, never silently lost. Everything after delivery is best-effort.
   */
  async email(message: ForwardableEmailMessage, env: Env, ctx: ExecutionContext): Promise<void> {
    if (isIngest(message.to, list(env.INGEST_ADDRESSES))) return ingestCopy(message, env, ctx);
    const destinations = [env.FORWARD_TO, env.BACKUP_TO].filter((d): d is string => !!d);
    const { status, failures } = await forwardAll(message, destinations);
    const base = { at: Date.now(), from: message.from, to: message.to, failures };
    const subjectHeader = message.headers.get("subject") ?? "";

    if (status === "failed") {
      for (const f of failures) console.error("forward failed", f.destination, f.error);
      // Best-effort alert; it must not mask the failure below.
      try {
        await hub(env).record({ ...base, subject: subjectHeader, status, code: null });
      } catch {}
      throw new Error(`no destination accepted the message: ${failures.map((f) => f.error).join("; ")}`);
    }
    if (status === "partial") for (const f of failures) console.error("forward failed", f.destination, f.error);

    // From here on the email is safe in at least one inbox. Nothing below may throw out of the
    // handler, or the sender would retry and you'd get duplicates.
    let code: string | null = null;
    let subject = subjectHeader;
    let from = message.from;
    try {
      // Code emails are small; don't spend CPU on newsletters and attachments.
      if (message.rawSize <= MAX_PARSE_BYTES) {
        const mail = await PostalMime.parse(await new Response(message.raw).arrayBuffer());
        subject = mail.subject ?? subject;
        from = mail.from?.address ?? from;
        code = extractCode(subject, mail.text || htmlToText(mail.html ?? ""));
      }
    } catch (err) {
      console.error("parse failed", errorText(err));
    }

    ctx.waitUntil(
      (async () => {
        try {
          await hub(env).record({ ...base, from, subject, status, code });
          if (code) await hub(env).publish({ code, to: message.to, from, subject, at: base.at });
        } catch (err) {
          console.error("record/publish failed", errorText(err));
        }
      })(),
    );
  },
} satisfies ExportedHandler<Env>;

/**
 * Copy mode. The original is already in the user's inbox, so this never forwards (that would loop)
 * and never throws (a retry would only deliver the same copy again).
 */
async function ingestCopy(message: ForwardableEmailMessage, env: Env, ctx: ExecutionContext): Promise<void> {
  const at = Date.now();
  let subject = message.headers.get("subject") ?? "";
  let from = message.from;
  let code: string | null = null;
  let status: Delivery["status"] = "copy";
  let to = message.to;
  try {
    if (message.rawSize > MAX_PARSE_BYTES) return;
    const mail = await PostalMime.parse(await new Response(message.raw).arrayBuffer());
    subject = mail.subject ?? subject;
    from = mail.from?.address ?? from;
    // The copy keeps the original To header: show which of your addresses the code was for.
    to = mail.to?.find((a) => a.address)?.address ?? to;
    const text = mail.text || htmlToText(mail.html ?? "");

    const confirm = gmailConfirmation(from, subject, text);
    if (confirm) {
      // Gmail checking the new forwarding address: show it on the dashboard to finish setup.
      code = confirm.code;
      if (!confirm.code) console.warn("gmail confirmation without a code", JSON.stringify({ subject, text: confirm.text.slice(0, 1500) }));
      ctx.waitUntil(hub(env).setConfirmation({ ...confirm, at }).catch((e) => console.error("confirmation", errorText(e))));
    } else if (!forwarderAllowed(message.from, list(env.FORWARDERS))) {
      status = "ignored";
      console.warn("ignored copy from unexpected sender", message.from);
    } else {
      code = extractCode(subject, text);
    }
  } catch (err) {
    console.error("copy parse failed", errorText(err));
  }
  ctx.waitUntil(
    (async () => {
      try {
        await hub(env).record({ at, from, to, subject, status, failures: [], code: status === "copy" ? code : null });
        if (code && status === "copy") await hub(env).publish({ code, to, from, subject, at });
      } catch (err) {
        console.error("record/publish failed", errorText(err));
      }
    })(),
  );
}
