import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { db } from "../services/database.js";
import { analyze, prompts } from "../services/openai.js";

export function registerReviewPullRequest(server: McpServer): void {
	server.tool(
		"review_pull_request",
		"Perform a full pull request review combining code quality analysis, security check, improvement suggestions, and an overall verdict (approve or request changes). Acts as an experienced tech lead reviewer.",
		{
			code: z.string().describe("The source code or diff to review"),
			language: z
				.string()
				.optional()
				.describe(
					"Programming language (e.g., python, javascript, go). Auto-detected if omitted.",
				),
			context: z
				.string()
				.optional()
				.describe(
					"PR description or context explaining the purpose of the changes.",
				),
		},
		async ({ code, language, context }) => {
			const systemPrompt = prompts.reviewPullRequest(language, context);
			const result = await analyze(systemPrompt, code);
			await db.createReview("review_pull_request", language, code, result);
			return { content: [{ type: "text" as const, text: result }] };
		},
	);
}
