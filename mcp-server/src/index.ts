import { createServer } from "node:http";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { isInitializeRequest } from "@modelcontextprotocol/sdk/types.js";
import { env } from "./env.js";
import { db } from "./services/database.js";
import { registerTools } from "./tools/index.js";

const transports = new Map<string, StreamableHTTPServerTransport>();

function getTransport(id: string): StreamableHTTPServerTransport {
	const t = transports.get(id);
	if (!t) throw new Error(`Session ${id} not found`);
	return t;
}

function createMcpServer(): McpServer {
	const server = new McpServer({
		name: "codevision-mcp",
		version: "0.1.0",
	});
	registerTools(server);
	return server;
}

function parseBody(req: import("node:http").IncomingMessage): Promise<unknown> {
	return new Promise((resolve, reject) => {
		let data = "";
		req.on("data", (chunk: Buffer) => {
			data += chunk.toString();
		});
		req.on("end", () => {
			try {
				resolve(JSON.parse(data));
			} catch {
				reject(new Error("Invalid JSON"));
			}
		});
		req.on("error", reject);
	});
}

const httpServer = createServer(async (req, res) => {
	const url = new URL(
		req.url ?? "/",
		`http://localhost:${env.MCP_SERVER_PORT}`,
	);

	// Health check
	if (url.pathname === "/health" && req.method === "GET") {
		const pgHealthy = await db.ping();
		const status = pgHealthy ? "ok" : "degraded";
		const code = pgHealthy ? 200 : 503;
		res.writeHead(code, { "Content-Type": "application/json" });
		res.end(
			JSON.stringify({
				status,
				server: "codevision-mcp",
				dependencies: {
					postgres: pgHealthy ? "healthy" : "unhealthy",
				},
			}),
		);
		return;
	}

	if (url.pathname !== "/mcp") {
		res.writeHead(404, { "Content-Type": "application/json" });
		res.end(JSON.stringify({ error: "Not found" }));
		return;
	}

	const sessionId = req.headers["mcp-session-id"] as string | undefined;

	if (req.method === "POST") {
		let transport: StreamableHTTPServerTransport;

		if (sessionId && transports.has(sessionId)) {
			transport = getTransport(sessionId);
		} else {
			const body = await parseBody(req);

			if (!isInitializeRequest(body)) {
				res.writeHead(400, { "Content-Type": "application/json" });
				res.end(JSON.stringify({ error: "Bad request: expected initialize" }));
				return;
			}

			transport = new StreamableHTTPServerTransport({
				sessionIdGenerator: () => crypto.randomUUID(),
				onsessioninitialized: (sid: string) => {
					transports.set(sid, transport);
				},
			});

			transport.onclose = () => {
				const sid = transport.sessionId;
				if (sid) transports.delete(sid);
			};

			const server = createMcpServer();
			await server.connect(transport);

			await transport.handleRequest(req, res, body);
			return;
		}

		await transport.handleRequest(req, res);
		return;
	}

	if (req.method === "GET") {
		if (!sessionId || !transports.has(sessionId)) {
			res.writeHead(400, { "Content-Type": "application/json" });
			res.end(JSON.stringify({ error: "Invalid or missing session ID" }));
			return;
		}
		const transport = getTransport(sessionId);
		await transport.handleRequest(req, res);
		return;
	}

	if (req.method === "DELETE") {
		if (sessionId && transports.has(sessionId)) {
			const transport = getTransport(sessionId);
			await transport.handleRequest(req, res);
			transports.delete(sessionId);
		} else {
			res.writeHead(200, { "Content-Type": "application/json" });
			res.end(JSON.stringify({ ok: true }));
		}
		return;
	}

	res.writeHead(405, { "Content-Type": "application/json" });
	res.end(JSON.stringify({ error: "Method not allowed" }));
});

httpServer.listen(env.MCP_SERVER_PORT, () => {
	console.log(
		`🚀 CodeVision MCP server running on port ${env.MCP_SERVER_PORT}`,
	);
	console.log(`   Health: http://localhost:${env.MCP_SERVER_PORT}/health`);
	console.log(`   MCP:    http://localhost:${env.MCP_SERVER_PORT}/mcp`);
});
