import { env } from "../env.js";

export interface RepoFile {
	path: string;
	content: string;
	size: number;
}

export interface RepoMeta {
	owner: string;
	repo: string;
	defaultBranch: string;
	description: string | null;
	language: string | null;
	stars: number;
	openIssues: number;
}

export interface RepoAnalysisInput {
	meta: RepoMeta;
	files: RepoFile[];
	tree: string[];
}

const EXCLUDED_DIRS = [
	"node_modules/",
	"vendor/",
	"dist/",
	"build/",
	".git/",
	".github/",
	".vscode/",
	".idea/",
	"__pycache__/",
	"coverage/",
	".next/",
	".nuxt/",
	"target/",
	"bin/",
	"obj/",
	".cache/",
	"tmp/",
	"temp/",
];

const CODE_EXTENSIONS = new Set([
	".ts",
	".tsx",
	".js",
	".jsx",
	".py",
	".go",
	".rs",
	".java",
	".kt",
	".rb",
	".php",
	".cs",
	".cpp",
	".c",
	".h",
	".swift",
	".scala",
	".ex",
	".exs",
	".vue",
	".svelte",
]);

const CONFIG_FILES = new Set([
	"package.json",
	"cargo.toml",
	"go.mod",
	"pyproject.toml",
	"pom.xml",
	"build.gradle",
	"makefile",
	"dockerfile",
	"docker-compose.yml",
	"docker-compose.yaml",
	"tsconfig.json",
	"biome.json",
	".eslintrc.json",
	"vite.config.ts",
	"webpack.config.js",
	"next.config.js",
	"next.config.ts",
]);

const DOC_FILES = new Set(["readme.md", "changelog.md", "contributing.md"]);

const ENTRY_POINT_PATTERNS = [
	/^(index|main|app|server|mod|lib)\.[^/]+$/,
	/^src\/(index|main|app|server|mod|lib)\.[^/]+$/,
	/__init__\.py$/,
];

const MAX_FILE_CHARS = 8_000;
const MAX_FILES = 15;
const MAX_TREE_ENTRIES = 500;

export function parseRepoUrl(url: string): { owner: string; repo: string } {
	let parsed: URL;
	try {
		parsed = new URL(url);
	} catch {
		throw new Error(
			"Invalid URL. Expected format: https://github.com/owner/repo",
		);
	}

	if (parsed.hostname !== "github.com") {
		throw new Error(
			"Only GitHub repositories are supported. Expected: https://github.com/owner/repo",
		);
	}

	const segments = parsed.pathname
		.replace(/\.git$/, "")
		.split("/")
		.filter(Boolean);

	if (segments.length < 2) {
		throw new Error(
			"Invalid GitHub repository URL. Expected format: https://github.com/owner/repo",
		);
	}

	return { owner: segments[0], repo: segments[1] };
}

async function githubFetch<T>(path: string): Promise<T> {
	const headers: Record<string, string> = {
		Accept: "application/vnd.github.v3+json",
		"User-Agent": "codevision-mcp",
	};

	if (env.GITHUB_TOKEN) {
		headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
	}

	const response = await fetch(`https://api.github.com${path}`, { headers });

	if (!response.ok) {
		if (response.status === 404) {
			throw new Error(
				"Repository not found. Please check the URL and ensure the repository is public.",
			);
		}
		if (response.status === 403) {
			const resetHeader = response.headers.get("X-RateLimit-Reset");
			const resetInfo = resetHeader
				? ` Rate limit resets at ${new Date(Number(resetHeader) * 1000).toISOString()}.`
				: "";
			throw new Error(
				`GitHub API rate limit exceeded.${resetInfo} Set the GITHUB_TOKEN environment variable for higher rate limits (5,000 requests/hour).`,
			);
		}
		throw new Error(
			`GitHub API error (${response.status}): ${response.statusText}`,
		);
	}

	return response.json() as Promise<T>;
}

async function fetchRepoMeta(owner: string, repo: string): Promise<RepoMeta> {
	const data = await githubFetch<{
		default_branch: string;
		description: string | null;
		language: string | null;
		stargazers_count: number;
		open_issues_count: number;
	}>(`/repos/${owner}/${repo}`);

	return {
		owner,
		repo,
		defaultBranch: data.default_branch,
		description: data.description,
		language: data.language,
		stars: data.stargazers_count,
		openIssues: data.open_issues_count,
	};
}

async function fetchRepoTree(
	owner: string,
	repo: string,
	branch: string,
): Promise<string[]> {
	const data = await githubFetch<{
		tree: { path: string; type: string }[];
		truncated: boolean;
	}>(`/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`);

	const paths = data.tree
		.filter((entry) => entry.type === "blob")
		.map((entry) => entry.path);

	if (data.truncated) {
		console.warn(
			"GitHub tree response was truncated — only a partial file list is available.",
		);
	}

	return paths;
}

function getExtension(path: string): string {
	const lastDot = path.lastIndexOf(".");
	if (lastDot === -1) return "";
	return path.slice(lastDot).toLowerCase();
}

function getFileName(path: string): string {
	const lastSlash = path.lastIndexOf("/");
	return lastSlash === -1 ? path : path.slice(lastSlash + 1);
}

function getDepth(path: string): number {
	return path.split("/").length - 1;
}

export function selectFiles(allPaths: string[]): string[] {
	const scored: { path: string; score: number }[] = [];

	for (const filePath of allPaths) {
		if (EXCLUDED_DIRS.some((dir) => filePath.includes(dir))) {
			continue;
		}

		const ext = getExtension(filePath);
		const fileName = getFileName(filePath).toLowerCase();
		const depth = getDepth(filePath);

		const isCode = CODE_EXTENSIONS.has(ext);
		const isConfig = CONFIG_FILES.has(fileName);
		const isDoc = DOC_FILES.has(fileName);

		if (!isCode && !isConfig && !isDoc) {
			continue;
		}

		let score = 0;

		if (isDoc) score += 9;
		if (isConfig) score += 8;
		if (isCode) score += 5;

		if (ENTRY_POINT_PATTERNS.some((pattern) => pattern.test(filePath))) {
			score += 10;
		}

		if (depth <= 1) score += 3;

		if (
			/test|spec|__test__|__spec__|_test\.|_spec\./.test(filePath.toLowerCase())
		) {
			score -= 2;
		}

		score -= depth;

		scored.push({ path: filePath, score });
	}

	scored.sort((a, b) => b.score - a.score);

	return scored.slice(0, MAX_FILES).map((entry) => entry.path);
}

async function fetchFileContent(
	owner: string,
	repo: string,
	path: string,
): Promise<string | null> {
	try {
		const data = await githubFetch<{
			content?: string;
			encoding?: string;
			size: number;
		}>(`/repos/${owner}/${repo}/contents/${path}`);

		if (!data.content || data.encoding !== "base64") {
			return null;
		}

		const decoded = atob(data.content.replace(/\n/g, ""));

		if (/\0/.test(decoded)) {
			return null;
		}

		if (decoded.length > MAX_FILE_CHARS) {
			return `${decoded.slice(0, MAX_FILE_CHARS)}\n... [truncated — ${decoded.length} chars total]`;
		}

		return decoded;
	} catch {
		console.warn(`Failed to fetch file: ${path}`);
		return null;
	}
}

export async function fetchRepository(url: string): Promise<RepoAnalysisInput> {
	const { owner, repo } = parseRepoUrl(url);
	const meta = await fetchRepoMeta(owner, repo);
	const tree = await fetchRepoTree(owner, repo, meta.defaultBranch);

	const selectedPaths = selectFiles(tree);

	if (selectedPaths.length === 0) {
		throw new Error("No analyzable code files found in this repository.");
	}

	const fileResults = await Promise.all(
		selectedPaths.map(async (path) => {
			const content = await fetchFileContent(owner, repo, path);
			if (content === null) return null;
			return { path, content, size: content.length } satisfies RepoFile;
		}),
	);

	const files = fileResults.filter((f): f is RepoFile => f !== null);

	if (files.length === 0) {
		throw new Error("Failed to fetch any code files from this repository.");
	}

	const cappedTree =
		tree.length > MAX_TREE_ENTRIES
			? [
					...tree.slice(0, MAX_TREE_ENTRIES),
					`... and ${tree.length - MAX_TREE_ENTRIES} more files`,
				]
			: tree;

	return { meta, files, tree: cappedTree };
}
