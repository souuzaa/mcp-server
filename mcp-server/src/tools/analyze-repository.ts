import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { db } from "../services/database.js";
import { type RepoAnalysisInput, fetchRepository } from "../services/github.js";
import { analyze, prompts } from "../services/openai.js";

export function registerAnalyzeRepository(server: McpServer): void {
	server.tool(
		"analyze_repository",
		"Analyze a GitHub repository by URL. Fetches key files via the GitHub API, evaluates code quality, architecture, security, documentation, and testing, then returns an overall quality score (1-10) with a detailed report.",
		{
			repository_url: z
				.string()
				.url()
				.describe("GitHub repository URL (e.g., https://github.com/user/repo)"),
		},
		async ({ repository_url }) => {
			let repoData: RepoAnalysisInput;
			try {
				repoData = await fetchRepository(repository_url);
			} catch (error: unknown) {
				const message = error instanceof Error ? error.message : String(error);
				return {
					content: [
						{
							type: "text" as const,
							text: `Error fetching repository: ${message}`,
						},
					],
					isError: true,
				};
			}

			const userContent = formatRepoForAnalysis(repoData);
			const systemPrompt = prompts.analyzeRepository(repository_url);
			const result = await analyze(systemPrompt, userContent);

			await db.createReview(
				"analyze_repository",
				repoData.meta.language ?? undefined,
				repository_url,
				result,
			);

			return { content: [{ type: "text" as const, text: result }] };
		},
	);
}

function formatRepoForAnalysis(data: RepoAnalysisInput): string {
	let content = "";

	content += "# Repository Metadata\n";
	content += `- **Owner**: ${data.meta.owner}\n`;
	content += `- **Repository**: ${data.meta.repo}\n`;
	content += `- **Description**: ${data.meta.description ?? "No description"}\n`;
	content += `- **Primary Language**: ${data.meta.language ?? "Not specified"}\n`;
	content += `- **Stars**: ${data.meta.stars}\n`;
	content += `- **Open Issues**: ${data.meta.openIssues}\n\n`;

	content += "# File Tree\n";
	content += "```\n";
	content += data.tree.join("\n");
	content += "\n```\n\n";

	content += "# File Contents\n\n";
	for (const file of data.files) {
		const ext = file.path.split(".").pop() ?? "";
		content += `## ${file.path}\n`;
		content += `\`\`\`${ext}\n`;
		content += file.content;
		content += "\n```\n\n";
	}

	return content;
}
