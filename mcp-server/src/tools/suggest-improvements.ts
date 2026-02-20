import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { db } from "../services/database.js";
import { analyze, prompts } from "../services/openai.js";

export function registerSuggestImprovements(server: McpServer): void {
	server.tool(
		"suggest_improvements",
		"Suggest concrete code improvements with before/after examples. Can focus on specific areas like performance, readability, or maintainability.",
		{
			code: z.string().describe("The source code to review for improvements"),
			language: z
				.string()
				.optional()
				.describe(
					"Programming language (e.g., python, javascript, go). Auto-detected if omitted.",
				),
			focus: z
				.enum(["performance", "readability", "maintainability", "all"])
				.optional()
				.describe(
					"Area to focus improvements on. Defaults to all areas if omitted.",
				),
		},
		async ({ code, language, focus }) => {
			const systemPrompt = prompts.suggestImprovements(language, focus);
			const result = await analyze(systemPrompt, code);
			await db.createReview("suggest_improvements", language, code, result);
			return { content: [{ type: "text" as const, text: result }] };
		},
	);
}
