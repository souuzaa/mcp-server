export interface ToolResponse {
	content: { type: "text"; text: string }[];
	isError?: boolean;
}

export interface Review {
	id: string;
	tool: string;
	language: string | null;
	code: string;
	result: string;
	created_at: Date;
}

export type DetailLevel = "brief" | "detailed" | "beginner";

export type ImprovementFocus =
	| "performance"
	| "readability"
	| "maintainability"
	| "all";
