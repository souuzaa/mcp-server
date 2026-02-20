import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { db } from "../services/database.js";
import { analyze, prompts } from "../services/openai.js";

export function registerAnalyzeCodeQuality(server: McpServer): void {
	server.tool(
		"analyze_code_quality",
		"Analyze code quality and return scores for complexity, readability, maintainability, and naming conventions. Provide an overall score (1-10) with detailed observations.",
		{
			code: z.string().describe("The source code to analyze"),
			language: z
				.string()
				.optional()
				.describe(
					"Programming language (e.g., python, javascript, go). Auto-detected if omitted.",
				),
		},
		async ({ code, language }) => {
			const systemPrompt = prompts.analyzeCodeQuality(language);
			const result = await analyze(systemPrompt, code);
			await db.createReview("analyze_code_quality", language, code, result);
			return { content: [{ type: "text" as const, text: result }] };
		},
	);
}
