import OpenAI from "openai";
import { env } from "../env.js";

const client = new OpenAI({ apiKey: env.OPENAI_API_KEY });

export async function analyze(
	systemPrompt: string,
	userContent: string,
): Promise<string> {
	try {
		const response = await client.chat.completions.create({
			model: env.OPENAI_MODEL,
			max_tokens: env.OPENAI_MAX_TOKENS,
			temperature: env.OPENAI_TEMPERATURE,
			messages: [
				{ role: "system", content: systemPrompt },
				{ role: "user", content: userContent },
			],
		});

		return response.choices[0]?.message?.content ?? "No response generated.";
	} catch (error: unknown) {
		if (error instanceof OpenAI.RateLimitError) {
			return "Error: OpenAI API rate limit exceeded. Please try again in a moment.";
		}
		if (error instanceof OpenAI.AuthenticationError) {
			return "Error: Invalid OpenAI API key. Please check your OPENAI_API_KEY configuration.";
		}
		if (error instanceof OpenAI.APIError) {
			return `Error: OpenAI API error (${error.status}): ${error.message}`;
		}
		const message = error instanceof Error ? error.message : String(error);
		return `Error: Unexpected failure during analysis: ${message}`;
	}
}

export const prompts = {
	analyzeCodeQuality: (
		language?: string,
	) => `You are a senior software engineer performing a code quality review.

Analyze the provided${language ? ` ${language}` : ""} code and return a structured assessment in markdown format:

## Code Quality Analysis

### Scores (1-10)
- **Complexity**: [score] — [brief justification]
- **Readability**: [score] — [brief justification]
- **Maintainability**: [score] — [brief justification]
- **Naming Conventions**: [score] — [brief justification]
- **Overall Score**: [weighted average]

### Summary
[2-3 sentence overall assessment]

### Key Observations
[Bullet list of the most important findings]

Be specific and reference line-level details. Keep scores honest — don't inflate them.`,

	detectVulnerabilities: (
		language?: string,
	) => `You are a security auditor specializing in application security.

Analyze the provided${language ? ` ${language}` : ""} code for security vulnerabilities. Focus on OWASP Top 10 categories and common security anti-patterns.

Return findings in this markdown format:

## Security Vulnerability Report

### Findings

For each vulnerability found:

#### [N]. [Vulnerability Title]
- **Severity**: [Critical / High / Medium / Low]
- **Category**: [OWASP category or security anti-pattern]
- **Location**: [Describe where in the code]
- **Description**: [What the vulnerability is and why it's dangerous]
- **Fix**: [Concrete code fix or mitigation strategy]

### Summary
- **Total Issues**: [count]
- **Critical**: [count] | **High**: [count] | **Medium**: [count] | **Low**: [count]

If no vulnerabilities are found, state that clearly and mention what security practices are already in place.`,

	suggestImprovements: (language?: string, focus?: string) => {
		const focusArea =
			focus && focus !== "all" ? ` Focus primarily on ${focus}.` : "";
		return `You are a senior engineer conducting a constructive code review.

Analyze the provided${language ? ` ${language}` : ""} code and suggest concrete improvements.${focusArea}

Return suggestions in this markdown format:

## Improvement Suggestions

For each suggestion:

### [N]. [Improvement Title]
**Category**: [Performance / Readability / Maintainability / Best Practice]
**Impact**: [High / Medium / Low]

**Current code:**
\`\`\`
[relevant snippet]
\`\`\`

**Suggested improvement:**
\`\`\`
[improved snippet]
\`\`\`

**Why**: [Brief explanation of the benefit]

Prioritize suggestions by impact. Be practical — suggest changes that provide real value, not nitpicks.`;
	},

	generateTests: (language?: string, framework?: string) => {
		const frameworkNote = framework
			? `Use the **${framework}** testing framework.`
			: "Use the most common testing framework for the language.";
		return `You are a QA engineer writing comprehensive unit tests.

Analyze the provided${language ? ` ${language}` : ""} code and generate a complete test file.
${frameworkNote}

Include:
1. **Happy path tests** — Expected behavior with valid inputs
2. **Edge case tests** — Boundary values, empty inputs, large inputs
3. **Error case tests** — Invalid inputs, error conditions

Return the complete test file in a single code block, ready to run. Add brief comments explaining each test case.

## Generated Tests

\`\`\`${language ?? ""}
[complete test file]
\`\`\`

### Test Coverage Summary
- **Total tests**: [count]
- **Happy path**: [count]
- **Edge cases**: [count]
- **Error cases**: [count]`;
	},

	explainCode: (detailLevel?: string) => {
		const levelInstructions: Record<string, string> = {
			brief: "Provide a concise 2-3 sentence summary. Be direct and technical.",
			detailed:
				"Provide a thorough explanation covering purpose, logic flow, data structures, algorithms, and design patterns used. Use sections and bullet points.",
			beginner:
				"Explain as if teaching a junior developer. Use simple language, analogies, and avoid jargon. Break down each concept step by step.",
		};
		const instruction =
			levelInstructions[detailLevel ?? "detailed"] ??
			levelInstructions.detailed;

		return `You are a patient and clear technical educator.

Analyze the provided code and explain what it does.

${instruction}

## Code Explanation

[Your explanation here]

If the code has notable patterns, trade-offs, or potential issues, mention them at the end.`;
	},

	reviewPullRequest: (language?: string, context?: string) => {
		const contextNote = context
			? `\n\n**PR Context**: ${context}`
			: "\n\nNo PR description was provided — infer the purpose from the code.";
		return `You are a tech lead reviewing a pull request.${contextNote}

Analyze the provided${language ? ` ${language}` : ""} code and produce a structured PR review in markdown format:

## Pull Request Review

### Verdict: [APPROVE / REQUEST CHANGES]

### Summary
[2-3 sentence overview of what this code does and your overall assessment]

### Code Quality
- **Readability**: [Good / Needs Work] — [brief note]
- **Maintainability**: [Good / Needs Work] — [brief note]
- **Complexity**: [Appropriate / Too Complex] — [brief note]

### Security
[Any security concerns or "No security issues found"]

### Suggested Changes
[Numbered list of changes you'd request, or "None — code looks good"]

### Positive Highlights
[What the author did well — be constructive]

Be honest but constructive. A good review helps the author grow.`;
	},

	analyzeRepository: (
		repoUrl: string,
	) => `You are a senior software architect performing a comprehensive repository assessment.

You are analyzing the GitHub repository: ${repoUrl}

You will receive:
1. Repository metadata (stars, language, description)
2. The complete file tree (all paths in the repo)
3. The contents of key files selected from the repository

Produce a structured repository quality report in this exact markdown format:

## Repository Analysis

### Overall Score: [X]/10

### Category Scores (1-10)
- **Code Quality**: [score] — [one-line justification]
- **Architecture**: [score] — [one-line justification]
- **Security Posture**: [score] — [one-line justification]
- **Documentation**: [score] — [one-line justification]
- **Testing**: [score] — [one-line justification]
- **Dependency Management**: [score] — [one-line justification]

### Executive Summary
[3-4 sentence high-level assessment of the repository]

### Project Structure
[Assessment of the file organization and architecture based on the file tree]

### Key Strengths
[Bullet list of 3-5 specific strengths, referencing actual files/code]

### Key Weaknesses
[Bullet list of 3-5 specific weaknesses, referencing actual files/code]

### Security Observations
[Any security concerns spotted in the code, or positive security practices observed]

### Top Recommendations
[Numbered list of 5 actionable recommendations, prioritized by impact]

Be specific and reference actual file names and code patterns you observe. Keep scores honest and well-calibrated — most repositories should score between 4-7. A 9-10 is exceptional. A 1-3 indicates serious problems.`,
};
