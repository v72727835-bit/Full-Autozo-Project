import { createServer as createHttpServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { timingSafeEqual } from "node:crypto";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createServer } from "./server.js";

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

async function readBody(req: IncomingMessage, max = 1_000_000): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > max) throw new Error("body too large");
    chunks.push(c as Buffer);
  }
  const text = Buffer.concat(chunks).toString("utf8");
  return text ? JSON.parse(text) : undefined;
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

/** Fixed one-minute window per client IP. */
export function createRateLimiter(perMinute: number, now: () => number = Date.now) {
  const hits = new Map<string, { start: number; count: number }>();
  return (ip: string): boolean => {
    if (!perMinute || perMinute <= 0) return true;
    const t = now();
    const e = hits.get(ip);
    if (!e || t - e.start >= 60_000) {
      if (hits.size > 10_000) for (const [k, v] of hits) if (t - v.start >= 60_000) hits.delete(k);
      hits.set(ip, { start: t, count: 1 });
      return true;
    }
    e.count += 1;
    return e.count <= perMinute;
  };
}

/**
 * The caller's IP. Only from a local reverse proxy is X-Forwarded-For used, and then only its
 * last entry, which nginx appends itself (earlier entries can be faked by the client).
 */
export function clientIp(req: Pick<IncomingMessage, "headers" | "socket">): string {
  const remote = req.socket.remoteAddress ?? "";
  const local = remote === "127.0.0.1" || remote === "::1" || remote === "::ffff:127.0.0.1";
  const fwd = req.headers["x-forwarded-for"];
  if (local && fwd) return String(Array.isArray(fwd) ? fwd[fwd.length - 1] : fwd).split(",").pop()!.trim() || remote;
  return remote;
}

/** One line per MCP request (no client IP, no secret, no body) to debug connector handshakes. */
function logRequest(req: IncomingMessage, res: ServerResponse, pathname: string) {
  const path = pathname.replace(/^\/mcp\/.+$/, "/mcp/<secret>");
  const h = req.headers;
  const chunks: Buffer[] = [];
  const keep = (c: unknown) => {
    if (c && typeof c !== "function" && res.statusCode >= 400) chunks.push(Buffer.from(c as string));
  };
  const r = res as unknown as { end: (...a: unknown[]) => ServerResponse; write: (...a: unknown[]) => boolean };
  const end = r.end.bind(res), write = r.write.bind(res);
  r.write = (...a: unknown[]) => (keep(a[0]), write(...a));
  r.end = (...a: unknown[]) => (keep(a[0]), end(...a));
  res.on("finish", () => {
    const err = res.statusCode >= 400 ? ` err=${Buffer.concat(chunks).toString("utf8").slice(0, 160)}` : "";
    console.log(
      `${new Date().toISOString()} ${req.method} ${path} ${res.statusCode} accept="${h.accept ?? ""}" ct="${h["content-type"] ?? ""}" proto="${h["mcp-protocol-version"] ?? ""}" session="${h["mcp-session-id"] ? "yes" : "no"}" ua="${String(h["user-agent"] ?? "").slice(0, 60)}"${err}`,
    );
  });
}

/**
 * Stateless Streamable HTTP endpoint. Reachable at /mcp/<MCP_SECRET> (for clients that
 * only take a URL, like Claude custom connectors) or at /mcp with "Authorization: Bearer <MCP_SECRET>".
 * In public mode /mcp needs no secret (the account tools are then not registered at all).
 */
export function startHttp(opts: { host: string; port: number; secret: string; publicMode?: boolean; rateLimitPerMinute?: number; logRequests?: boolean }): Server {
  const publicMode = opts.publicMode ?? false;
  if (!publicMode && (!opts.secret || opts.secret.length < 24)) {
    throw new Error("MCP_SECRET must be set to a random string of at least 24 characters (e.g. `openssl rand -hex 32`).");
  }
  const allow = createRateLimiter(opts.rateLimitPerMinute ?? 60);
  const http = createHttpServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    if (url.pathname === "/health") return send(res, 200, { ok: true });
    if (opts.logRequests !== false) logRequest(req, res, url.pathname);

    let authorized = false;
    if (opts.secret && opts.secret.length >= 24 && url.pathname === `/mcp/${opts.secret}`) authorized = true;
    else if (url.pathname === "/mcp" || url.pathname === "/mcp/") {
      if (publicMode) authorized = true;
      else {
        const h = req.headers.authorization ?? "";
        authorized = h.startsWith("Bearer ") && safeEqual(h.slice(7), opts.secret);
      }
    } else return send(res, 404, { error: "not found" });
    if (!authorized) return send(res, 401, { error: "unauthorized" });
    if (!allow(clientIp(req))) {
      res.setHeader("Retry-After", "60");
      return send(res, 429, { error: "too many requests, try again in a minute" });
    }

    if (req.method !== "POST") {
      res.writeHead(405, { Allow: "POST" }).end();
      return;
    }
    try {
      const body = await readBody(req);
      const server = createServer({ publicMode });
      const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
      res.on("close", () => {
        void transport.close();
        void server.close();
      });
      await server.connect(transport);
      await transport.handleRequest(req, res, body);
    } catch (err) {
      if (!res.headersSent) send(res, 400, { jsonrpc: "2.0", error: { code: -32700, message: (err as Error).message }, id: null });
    }
  });
  http.listen(opts.port, opts.host);
  return http;
}
