import { z } from "zod";

const envSchema = z.object({
	MCP_SERVER_PORT: z.coerce.number().int().positive().default(8080),
	DATABASE_URL: z
		.string()
		.startsWith(
			"postgresql://",
			"DATABASE_URL must start with 'postgresql://'",
		),
	OPENAI_API_KEY: z
		.string()
		.min(1, "OPENAI_API_KEY is required")
		.startsWith("sk-", "OPENAI_API_KEY must start with 'sk-'"),
	OPENAI_MODEL: z.string().default("gpt-4o"),
	OPENAI_MAX_TOKENS: z.coerce.number().int().positive().default(4096),
	OPENAI_TEMPERATURE: z.coerce.number().min(0).max(2).default(0.3),
	GITHUB_TOKEN: z
		.string()
		.optional()
		.transform((v) => v || undefined),
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
	const result = envSchema.safeParse(process.env);

	if (!result.success) {
		const errors = result.error.issues
			.map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
			.join("\n");
		console.error(`\n❌ Environment validation failed:\n${errors}\n`);
		process.exit(1);
	}

	return result.data;
}

export const env = loadEnv();
