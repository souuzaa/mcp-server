import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { db } from "../services/database.js";
import { analyze, prompts } from "../services/openai.js";

export function registerDetectVulnerabilities(server: McpServer): void {
	server.tool(
		"detect_vulnerabilities",
		"Scan code for security vulnerabilities including OWASP Top 10 issues, injection flaws, XSS, authentication weaknesses, and other security anti-patterns. Returns findings with severity levels and fix suggestions.",
		{
			code: z.string().describe("The source code to scan for vulnerabilities"),
			language: z
				.string()
				.optional()
				.describe(
					"Programming language (e.g., python, javascript, go). Auto-detected if omitted.",
				),
		},
		async ({ code, language }) => {
			const systemPrompt = prompts.detectVulnerabilities(language);
			const result = await analyze(systemPrompt, code);
			await db.createReview("detect_vulnerabilities", language, code, result);
			return { content: [{ type: "text" as const, text: result }] };
		},
	);
}
