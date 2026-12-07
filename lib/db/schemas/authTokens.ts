import { sql } from "drizzle-orm";
import { check, index, integer, pgTable, timestamp, varchar } from "drizzle-orm/pg-core";
import { users } from "./users";

export const AUTH_TOKEN_PURPOSES = ["reset", "verify"] as const;
export type AuthTokenPurpose = (typeof AUTH_TOKEN_PURPOSES)[number];

/**
 * Enlaces de un solo uso enviados por correo (recuperar contraseña, verificar
 * correo). Solo se guarda el SHA-256 del token (`id`).
 * Ver .harness/sql/012_seguridad_cuentas.sql y lib/auth/tokens.ts.
 */
export const authTokens = pgTable(
	"auth_tokens",
	{
		id: varchar("id", { length: 64 }).primaryKey(),
		userId: integer("user_id")
			.notNull()
			.references(() => users.id),
		purpose: varchar("purpose", { length: 20, enum: AUTH_TOKEN_PURPOSES }).notNull(),
		expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
		usedAt: timestamp("used_at", { withTimezone: true }),
		createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
	},
	(table) => [
		index("auth_tokens_user_id_idx").on(table.userId),
		check("auth_tokens_purpose_check", sql`${table.purpose} IN ('reset', 'verify')`),
	],
);
