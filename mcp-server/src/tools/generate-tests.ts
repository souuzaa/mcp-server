import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { db } from "../services/database.js";
import { analyze, prompts } from "../services/openai.js";

export function registerGenerateTests(server: McpServer): void {
	server.tool(
		"generate_tests",
		"Generate a comprehensive unit test suite for the provided code. Covers happy path, edge cases, and error scenarios. Returns a complete, ready-to-run test file.",
		{
			code: z.string().describe("The source code to generate tests for"),
			language: z
				.string()
				.optional()
				.describe(
					"Programming language (e.g., python, javascript, go). Auto-detected if omitted.",
				),
			framework: z
				.string()
				.optional()
				.describe(
					"Testing framework to use (e.g., jest, pytest, vitest, go test). Auto-selected if omitted.",
				),
		},
		async ({ code, language, framework }) => {
			const systemPrompt = prompts.generateTests(language, framework);
			const result = await analyze(systemPrompt, code);
			await db.createReview("generate_tests", language, code, result);
			return { content: [{ type: "text" as const, text: result }] };
		},
	);
}
