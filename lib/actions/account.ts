"use server";

import { and, eq, isNotNull, ne } from "drizzle-orm";
import { redirect } from "next/navigation";
import { sendPasswordResetEmail, sendVerificationEmail } from "@/lib/auth/account-emails";
import { authorize } from "@/lib/auth/authorize";
import { getCurrentUser } from "@/lib/auth/current-user";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { clientIp, isLimited, minutes, recordAttempt, type Rule } from "@/lib/auth/rate-limit";
import { currentSessionId, deleteUserSessions } from "@/lib/auth/session";
import { consumeToken } from "@/lib/auth/tokens";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/company/validation";
import { db } from "@/lib/db";
import { sessions, users } from "@/lib/db/schemas";

export type AccountState =
	| { ok: true; message?: string }
	| { ok: false; message: string; field?: "email" | "current" | "password" };

const TOO_MANY: AccountState = {
	ok: false,
	message: "Demasiados intentos. Espera unos minutos y vuelve a intentarlo.",
};

function passwordError(password: unknown): string | null {
	if (typeof password !== "string" || password.length < PASSWORD_MIN || password.length > PASSWORD_MAX)
		return `La contraseña debe tener entre ${PASSWORD_MIN} y ${PASSWORD_MAX} caracteres.`;
	return null;
}

// ---------------------------------------------------------------------------
// Recuperar contraseña (sin sesión)
// ---------------------------------------------------------------------------

/**
 * Envía el enlace para elegir una contraseña nueva. Responde lo mismo exista o
 * no el correo, para no revelar qué correos están registrados.
 */
export async function requestPasswordReset(input: { email?: unknown }): Promise<AccountState> {
	const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
	if (!email || email.length > 150 || !email.includes("@"))
		return { ok: false, message: "Ingresa un correo válido.", field: "email" };

	const ip = await clientIp();
	const rules: Rule[] = [
		{ key: `reset:email:${email}`, max: 3, windowMs: minutes(60) },
		{ key: `reset:ip:${ip}`, max: 10, windowMs: minutes(60) },
	];
	if (await isLimited(rules)) return TOO_MANY;
	await recordAttempt(rules);

	const sent: AccountState = {
		ok: true,
		message: `Si ${email} tiene una cuenta, te enviamos un enlace para elegir una contraseña nueva. Revisa también la carpeta de spam.`,
	};

	const [user] = await db
		.select({ id: users.id, name: users.name, email: users.email, companyId: users.companyId })
		.from(users)
		.where(and(eq(users.email, email), eq(users.active, true), isNotNull(users.companyId)))
		.limit(1);
	if (!user) return sent;

	const result = await sendPasswordResetEmail(user);
	if (!result.ok) {
		console.error("requestPasswordReset", result.reason, result.message);
		return { ok: false, message: "No pudimos enviar el correo. Inténtalo de nuevo en unos minutos." };
	}
	return sent;
}

/** Guarda la contraseña nueva con el token del correo y cierra todas las sesiones del usuario. */
export async function resetPassword(input: { token?: unknown; password?: unknown }): Promise<AccountState> {
	const error = passwordError(input.password);
	if (error) return { ok: false, message: error, field: "password" };

	const ip = await clientIp();
	const rules: Rule[] = [{ key: `reset-confirm:ip:${ip}`, max: 10, windowMs: minutes(15) }];
	if (await isLimited(rules)) return TOO_MANY;

	const token = await consumeToken(input.token, "reset");
	if (!token) {
		await recordAttempt(rules);
		return { ok: false, message: "El enlace no es válido o ya venció. Pide uno nuevo." };
	}

	const updated = await db
		.update(users)
		.set({
			passwordHash: await hashPassword(input.password as string),
			// Quien recibió el enlace en su correo demostró que es suyo.
			emailVerifiedAt: new Date(),
			updatedAt: new Date(),
		})
		.where(and(eq(users.id, token.userId), eq(users.active, true)))
		.returning({ id: users.id });
	if (updated.length === 0) return { ok: false, message: "La cuenta está desactivada. Habla con tu administrador." };

	await deleteUserSessions(token.userId);
	redirect("/login?aviso=clave-cambiada");
}

// ---------------------------------------------------------------------------
// Cambiar contraseña (con sesión)
// ---------------------------------------------------------------------------

/**
 * Cambia la contraseña propia verificando la actual. Cierra las demás sesiones
 * del usuario (otros dispositivos) y mantiene la actual.
 */
export async function changePassword(input: { current?: unknown; password?: unknown }): Promise<AccountState> {
	const { user } = await authorize();

	const error = passwordError(input.password);
	if (error) return { ok: false, message: error, field: "password" };
	const current = typeof input.current === "string" ? input.current : "";
	if (!current) return { ok: false, message: "Ingresa tu contraseña actual.", field: "current" };
	if (current === input.password)
		return { ok: false, message: "La contraseña nueva debe ser distinta de la actual.", field: "password" };

	const rules: Rule[] = [{ key: `change-password:user:${user.id}`, max: 5, windowMs: minutes(15) }];
	if (await isLimited(rules)) return TOO_MANY;

	const [row] = await db.select({ hash: users.passwordHash }).from(users).where(eq(users.id, user.id)).limit(1);
	if (!row || !(await verifyPassword(current, row.hash))) {
		await recordAttempt(rules);
		return { ok: false, message: "La contraseña actual no es correcta.", field: "current" };
	}

	await db
		.update(users)
		.set({ passwordHash: await hashPassword(input.password as string), updatedAt: new Date() })
		.where(eq(users.id, user.id));

	const sessionId = await currentSessionId();
	await db
		.delete(sessions)
		.where(sessionId ? and(eq(sessions.userId, user.id), ne(sessions.id, sessionId)) : eq(sessions.userId, user.id));

	return { ok: true, message: "Contraseña actualizada. Se cerraron tus sesiones en otros dispositivos." };
}

// ---------------------------------------------------------------------------
// Verificar correo
// ---------------------------------------------------------------------------

/**
 * Reenvía el correo de verificación al usuario actual. No usa `authorize()`:
 * se llama desde /activacion, cuando la empresa aún está pendiente.
 */
export async function resendVerification(): Promise<AccountState> {
	const user = await getCurrentUser();
	if (!user) return { ok: false, message: "Tu sesión terminó. Vuelve a ingresar." };

	const rules: Rule[] = [{ key: `verify-resend:user:${user.id}`, max: 3, windowMs: minutes(60) }];
	if (await isLimited(rules)) return TOO_MANY;

	const [row] = await db
		.select({ verifiedAt: users.emailVerifiedAt })
		.from(users)
		.where(eq(users.id, user.id))
		.limit(1);
	if (row?.verifiedAt) return { ok: true, message: "Tu correo ya está verificado." };

	await recordAttempt(rules);
	const result = await sendVerificationEmail(user);
	if (!result.ok) {
		console.error("resendVerification", result.reason, result.message);
		return { ok: false, message: "No pudimos enviar el correo. Inténtalo de nuevo en unos minutos." };
	}
	return { ok: true, message: `Te enviamos un enlace a ${user.email}. Revisa también la carpeta de spam.` };
}
