import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { authTokens, users, type AuthTokenPurpose } from "@/lib/db/schemas";

/*
 * Enlaces de un solo uso que se envían por correo. El enlace lleva un token
 * aleatorio de 256 bits; la BD solo guarda su SHA-256.
 */

export const TOKEN_TTL_MS: Record<AuthTokenPurpose, number> = {
	reset: 60 * 60 * 1000, // 1 hora
	verify: 24 * 60 * 60 * 1000, // 24 horas
};

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Forma válida de un token (base64url de 32 bytes). Evita consultar la BD con basura. */
const isTokenShape = (token: unknown): token is string => typeof token === "string" && /^[\w-]{43}$/.test(token);

/**
 * Crea un token nuevo y anula los anteriores pendientes del mismo usuario y
 * propósito (solo vale el último enlace enviado). Devuelve el token en claro.
 */
export async function issueToken(userId: number, purpose: AuthTokenPurpose): Promise<string> {
	const token = randomBytes(32).toString("base64url");
	const now = new Date();
	await db
		.update(authTokens)
		.set({ usedAt: now })
		.where(and(eq(authTokens.userId, userId), eq(authTokens.purpose, purpose), isNull(authTokens.usedAt)));
	await db.insert(authTokens).values({
		id: hashToken(token),
		userId,
		purpose,
		expiresAt: new Date(now.getTime() + TOKEN_TTL_MS[purpose]),
	});
	return token;
}

/** Usuario del token si está vigente y sin usar (no lo consume). */
export async function peekToken(token: unknown, purpose: AuthTokenPurpose): Promise<{ userId: number } | null> {
	if (!isTokenShape(token)) return null;
	const [row] = await db
		.select({ userId: authTokens.userId })
		.from(authTokens)
		.where(
			and(
				eq(authTokens.id, hashToken(token)),
				eq(authTokens.purpose, purpose),
				isNull(authTokens.usedAt),
				gt(authTokens.expiresAt, new Date()),
			),
		)
		.limit(1);
	return row ?? null;
}

/**
 * Consume el token de forma atómica (un solo `UPDATE … RETURNING`): si dos
 * peticiones llegan a la vez, solo una lo obtiene.
 */
export async function consumeToken(token: unknown, purpose: AuthTokenPurpose): Promise<{ userId: number } | null> {
	if (!isTokenShape(token)) return null;
	const [row] = await db
		.update(authTokens)
		.set({ usedAt: new Date() })
		.where(
			and(
				eq(authTokens.id, hashToken(token)),
				eq(authTokens.purpose, purpose),
				isNull(authTokens.usedAt),
				gt(authTokens.expiresAt, new Date()),
			),
		)
		.returning({ userId: authTokens.userId });
	return row ?? null;
}

/** Marca el correo como verificado con el token del enlace (`app/verificar/route.ts`). */
export async function verifyEmailToken(token: unknown): Promise<boolean> {
	const consumed = await consumeToken(token, "verify");
	if (!consumed) return false;
	await db.update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.id, consumed.userId));
	return true;
}
