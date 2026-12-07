import { bigint, index, pgTable, timestamp, varchar } from "drizzle-orm/pg-core";

/**
 * Intentos de login, registro y recuperación (para limitar la fuerza bruta).
 * Ver .harness/sql/012_seguridad_cuentas.sql y lib/auth/rate-limit.ts.
 */
export const authAttempts = pgTable(
	"auth_attempts",
	{
		id: bigint({ mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
		key: varchar("key", { length: 200 }).notNull(),
		createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
	},
	(table) => [
		index("auth_attempts_key_created_at_idx").on(table.key, table.createdAt),
		index("auth_attempts_created_at_idx").on(table.createdAt),
	],
);
