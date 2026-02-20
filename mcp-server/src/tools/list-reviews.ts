import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { db } from "../services/database.js";

export function registerListReviews(server: McpServer): void {
	server.tool(
		"list_reviews",
		"List past code review history. Shows previous analyses with tool type, language, date, and a snippet of the result. Useful for recalling past reviews or tracking review activity.",
		{
			tool: z
				.string()
				.optional()
				.describe(
					"Filter by tool name (e.g., 'analyze_code_quality', 'detect_vulnerabilities'). Shows all if omitted.",
				),
			limit: z
				.number()
				.int()
				.min(1)
				.max(50)
				.optional()
				.describe("Maximum number of reviews to return. Defaults to 10."),
		},
		async ({ tool, limit }) => {
			const reviews = await db.listReviews(tool, limit ?? 10);

			if (reviews.length === 0) {
				const filter = tool ? ` for tool "${tool}"` : "";
				return {
					content: [
						{
							type: "text" as const,
							text: `No reviews found${filter}. Use any analysis tool to create your first review.`,
						},
					],
				};
			}

			let output = "## Review History\n\n";
			output += `Found **${reviews.length}** review(s):\n\n`;

			for (const review of reviews) {
				const date = new Date(review.created_at).toLocaleString("en-US", {
					dateStyle: "medium",
					timeStyle: "short",
				});
				const lang = review.language ?? "auto-detected";
				const snippet = review.result.slice(0, 150).replace(/\n/g, " ");

				output += `### ${review.tool}\n`;
				output += `- **ID**: \`${review.id}\`\n`;
				output += `- **Language**: ${lang}\n`;
				output += `- **Date**: ${date}\n`;
				output += `- **Preview**: ${snippet}...\n\n`;
			}

			return { content: [{ type: "text" as const, text: output }] };
		},
	);
}
