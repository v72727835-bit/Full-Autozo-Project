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

/**
 * Stateless Streamable HTTP endpoint. Reachable at /mcp/<MCP_SECRET> (for clients that
 * only take a URL, like Claude custom connectors) or at /mcp with "Authorization: Bearer <MCP_SECRET>".
 */
export function startHttp(opts: { host: string; port: number; secret: string }): Server {
  if (!opts.secret || opts.secret.length < 24) {
    throw new Error("MCP_SECRET must be set to a random string of at least 24 characters (e.g. `openssl rand -hex 32`).");
  }
  const http = createHttpServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    if (url.pathname === "/health") return send(res, 200, { ok: true });

    let authorized = false;
    if (url.pathname === `/mcp/${opts.secret}`) authorized = true;
    else if (url.pathname === "/mcp") {
      const h = req.headers.authorization ?? "";
      authorized = h.startsWith("Bearer ") && safeEqual(h.slice(7), opts.secret);
    } else return send(res, 404, { error: "not found" });
    if (!authorized) return send(res, 401, { error: "unauthorized" });

    if (req.method !== "POST") {
      res.writeHead(405, { Allow: "POST" }).end();
      return;
    }
    try {
      const body = await readBody(req);
      const server = createServer();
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
