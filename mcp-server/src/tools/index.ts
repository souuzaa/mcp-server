import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerAnalyzeCodeQuality } from "./analyze-code-quality.js";
import { registerAnalyzeRepository } from "./analyze-repository.js";
import { registerDetectVulnerabilities } from "./detect-vulnerabilities.js";
import { registerExplainCode } from "./explain-code.js";
import { registerGenerateTests } from "./generate-tests.js";
import { registerListReviews } from "./list-reviews.js";
import { registerReviewPullRequest } from "./review-pull-request.js";
import { registerSuggestImprovements } from "./suggest-improvements.js";

export function registerTools(server: McpServer): void {
	registerAnalyzeCodeQuality(server);
	registerAnalyzeRepository(server);
	registerDetectVulnerabilities(server);
	registerSuggestImprovements(server);
	registerGenerateTests(server);
	registerExplainCode(server);
	registerReviewPullRequest(server);
	registerListReviews(server);
}
