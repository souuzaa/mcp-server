import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { db } from "../services/database.js";
import { analyze, prompts } from "../services/openai.js";

export function registerExplainCode(server: McpServer): void {
	server.tool(
		"explain_code",
		"Explain what a code snippet does in plain English. Supports different detail levels: brief (2-3 sentences), detailed (thorough breakdown), or beginner (simple language with analogies).",
		{
			code: z.string().describe("The source code to explain"),
			detail_level: z
				.enum(["brief", "detailed", "beginner"])
				.optional()
				.describe(
					"Level of detail for the explanation. Defaults to 'detailed' if omitted.",
				),
		},
		async ({ code, detail_level }) => {
			const systemPrompt = prompts.explainCode(detail_level);
			const result = await analyze(systemPrompt, code);
			await db.createReview("explain_code", undefined, code, result);
			return { content: [{ type: "text" as const, text: result }] };
		},
	);
}
