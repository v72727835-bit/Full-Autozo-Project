#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { config } from "./config.js";
import { createServer } from "./server.js";
import { startHttp } from "./http.js";
import { startLiquidationStreams } from "./sources/liquidations.js";
import { startWhaleStream } from "./sources/whales.js";

async function main() {
  const stdio = process.argv.includes("--stdio") || process.env.MCP_TRANSPORT === "stdio";
  startLiquidationStreams();
  startWhaleStream();
  if (stdio) {
    const server = createServer();
    await server.connect(new StdioServerTransport());
    console.error("crypto-analysis-mcp running on stdio (read-only)");
    return;
  }
  const http = startHttp({
    host: config.host,
    port: config.port,
    secret: config.mcpSecret,
    publicMode: config.publicMode,
    rateLimitPerMinute: config.rateLimitPerMinute,
  });
  http.on("listening", () =>
    console.log(
      config.publicMode
        ? `crypto-analysis-mcp listening on http://${config.host}:${config.port}/mcp (PUBLIC mode: no secret, account tools off, read-only)`
        : `crypto-analysis-mcp listening on http://${config.host}:${config.port}/mcp/<MCP_SECRET> (read-only)`,
    ),
  );
  const stop = () => http.close(() => process.exit(0));
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
