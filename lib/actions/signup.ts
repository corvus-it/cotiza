"use server";

import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { hashPassword } from "@/lib/auth/password";
import { sendVerificationEmail } from "@/lib/auth/account-emails";
import { clientIp, isLimited, minutes, recordAttempt, type Rule } from "@/lib/auth/rate-limit";
import { createSession } from "@/lib/auth/session";
import { ADMIN_ROLE, parseSignupInput, type SignupState } from "@/lib/company/validation";
import { db } from "@/lib/db";
import { isUniqueViolation } from "@/lib/db/errors";
import { companies, roles, serviceTypes, users } from "@/lib/db/schemas";
import { PLANS } from "@/lib/marketing";
import { DEFAULT_SERVICE_TYPES } from "@/lib/service-types/defaults";

const PLAN_IDS = PLANS.map((plan) => plan.id);

const FAILED: SignupState = { ok: false, message: "No se pudo crear la cuenta. Inténtalo de nuevo." };

/**
 * Registro público: crea la empresa y su primer usuario (administrador) y abre
 * la sesión.
 *
 * La empresa nace PENDIENTE (`activated_at` NULL): sus usuarios solo ven
 * `/activacion` hasta que se confirme el pago del plan elegido
 * (`companies.plan`). Hoy se activa a mano con `scripts/activate-company.mts`.
 * TODO(pagos): activar desde la confirmación de la pasarela de pago.
 *
 * También le copia el catálogo base de tipos de servicio.
 *
 * El driver `neon-http` no admite transacciones interactivas: si falla la
 * creación del usuario o del catálogo, se borra lo recién creado.
 */
export async function signup(input: unknown): Promise<SignupState> {
	const parsed = parseSignupInput(input, PLAN_IDS);
	if (!parsed.ok) return { ok: false, fieldErrors: parsed.fieldErrors };
	const { company, admin, password, plan } = parsed.data;

	// Evita cuentas en masa: 5 registros por IP cada hora.
	const rules: Rule[] = [{ key: `signup:ip:${await clientIp()}`, max: 5, windowMs: minutes(60) }];
	if (await isLimited(rules))
		return { ok: false, message: "Demasiados registros desde tu conexión. Inténtalo más tarde." };
	await recordAttempt(rules);

	let userId: number;
	let companyId: number;
	try {
		const [role] = await db
			.select({ id: roles.id })
			.from(roles)
			.where(and(eq(roles.code, ADMIN_ROLE), eq(roles.active, true)))
			.limit(1);
		if (!role) {
			console.error("signup: no existe el rol activo", ADMIN_ROLE);
			return FAILED;
		}

		// Comprobaciones previas para dar el error en el campo correcto;
		// las restricciones UNIQUE siguen siendo la garantía final.
		const [[rutTaken], [emailTaken]] = await Promise.all([
			db.select({ id: companies.id }).from(companies).where(eq(companies.rut, company.rut)).limit(1),
			db.select({ id: users.id }).from(users).where(eq(users.email, admin.email)).limit(1),
		]);
		if (rutTaken || emailTaken)
			return {
				ok: false,
				fieldErrors: {
					...(rutTaken ? { rut: "Ya hay una empresa registrada con este RUT." } : {}),
					...(emailTaken ? { adminEmail: "Ya existe un usuario con este correo." } : {}),
				},
			};

		const passwordHash = await hashPassword(password);
		const [created] = await db
			.insert(companies)
			.values({ ...company, email: admin.email, plan })
			.returning({ id: companies.id });

		try {
			const [user] = await db
				.insert(users)
				.values({ name: admin.name, email: admin.email, passwordHash, rolId: role.id, companyId: created.id })
				.returning({ id: users.id });
			userId = user.id;
			companyId = created.id;

			await db
				.insert(serviceTypes)
				.values(DEFAULT_SERVICE_TYPES.map((name) => ({ companyId: created.id, name })));
		} catch (error) {
			await db.delete(serviceTypes).where(eq(serviceTypes.companyId, created.id));
			await db.delete(users).where(eq(users.companyId, created.id));
			await db.delete(companies).where(eq(companies.id, created.id));
			throw error;
		}
	} catch (error) {
		if (isUniqueViolation(error))
			return { ok: false, message: "El RUT o el correo ya están registrados. Si es tu taller, ingresa con tu cuenta." };
		console.error("signup", error);
		return FAILED;
	}

	// Si el correo de verificación falla, se puede reenviar desde /activacion.
	try {
		const sent = await sendVerificationEmail({ id: userId, name: admin.name, email: admin.email, companyId });
		if (!sent.ok) console.error("signup: correo de verificación", sent.reason, sent.message);
	} catch (error) {
		console.error("signup: correo de verificación", error);
	}

	// La cuenta ya existe: si la sesión no se puede abrir, que ingrese a mano.
	try {
		await createSession(userId);
	} catch (error) {
		console.error("signup: createSession", error);
		redirect("/login");
	}

	redirect("/activacion");
}
