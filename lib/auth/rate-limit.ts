import "server-only";
import { and, count, eq, gt, inArray, lt } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { authAttempts } from "@/lib/db/schemas";

/*
 * Límite de intentos guardado en la BD (`auth_attempts`): en Vercel cada
 * instancia tiene su propia memoria, así que un contador en memoria no sirve.
 *
 * Uso: `isLimited(rules)` antes de la operación; `recordAttempt(rules)` al
 * fallar (o en cada intento, según el caso); `clearAttempts(keys)` al acertar.
 */

export type Rule = { key: string; max: number; windowMs: number };

const MINUTE = 60_000;
export const minutes = (n: number) => n * MINUTE;

/** Las claves se truncan al largo de la columna. */
const clip = (key: string) => key.slice(0, 200);

/** IP del cliente según el proxy (Vercel pone `x-forwarded-for`), o "unknown". */
export async function clientIp(): Promise<string> {
	const h = await headers();
	const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
	return forwarded || h.get("x-real-ip")?.trim() || "unknown";
}

/** `true` si alguna regla ya alcanzó su máximo dentro de su ventana. */
export async function isLimited(rules: Rule[]): Promise<boolean> {
	const counts = await Promise.all(
		rules.map(async (rule) => {
			const [row] = await db
				.select({ n: count() })
				.from(authAttempts)
				.where(
					and(eq(authAttempts.key, clip(rule.key)), gt(authAttempts.createdAt, new Date(Date.now() - rule.windowMs))),
				);
			return row.n >= rule.max;
		}),
	);
	return counts.some(Boolean);
}

/** Registra un intento para cada regla. De paso, borra los intentos de hace más de un día. */
export async function recordAttempt(rules: Rule[]): Promise<void> {
	try {
		await db.insert(authAttempts).values(rules.map((rule) => ({ key: clip(rule.key) })));
		if (Math.random() < 0.05)
			await db.delete(authAttempts).where(lt(authAttempts.createdAt, new Date(Date.now() - 24 * 60 * MINUTE)));
	} catch (error) {
		// No registrar un intento no debe romper el login.
		console.error("recordAttempt", error);
	}
}

/** Olvida los intentos de esas claves (p. ej. login correcto). */
export async function clearAttempts(keys: string[]): Promise<void> {
	try {
		await db.delete(authAttempts).where(inArray(authAttempts.key, keys.map(clip)));
	} catch (error) {
		console.error("clearAttempts", error);
	}
}
