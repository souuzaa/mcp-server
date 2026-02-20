import postgres from "postgres";
import { env } from "../env.js";
import type { Review } from "../types.js";

const sql = postgres(env.DATABASE_URL);

export const db = {
	async createReview(
		tool: string,
		language: string | undefined,
		code: string,
		result: string,
	): Promise<Review> {
		const [row] = await sql<Review[]>`
			INSERT INTO reviews (tool, language, code, result)
			VALUES (${tool}, ${language ?? null}, ${code}, ${result})
			RETURNING *
		`;
		return row;
	},

	async listReviews(tool?: string, limit = 10): Promise<Review[]> {
		if (tool) {
			return sql<Review[]>`
				SELECT * FROM reviews
				WHERE tool = ${tool}
				ORDER BY created_at DESC
				LIMIT ${limit}
			`;
		}
		return sql<Review[]>`
			SELECT * FROM reviews
			ORDER BY created_at DESC
			LIMIT ${limit}
		`;
	},

	async getReview(id: string): Promise<Review | undefined> {
		const [row] = await sql<Review[]>`
			SELECT * FROM reviews WHERE id = ${id}
		`;
		return row;
	},

	async ping(): Promise<boolean> {
		try {
			await sql`SELECT 1`;
			return true;
		} catch {
			return false;
		}
	},
};
