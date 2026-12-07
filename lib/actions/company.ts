"use server";

import { and, count, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { authorize } from "@/lib/auth/authorize";
import { hashPassword } from "@/lib/auth/password";
import { deleteUserSessions } from "@/lib/auth/session";
import { getCompanyAccess, type CompanyAccess } from "@/lib/company/queries";
import {
	ADMIN_ROLE,
	parseCompanyInput,
	parseWorkerInput,
	type CompanyActionState,
	type WorkerActionState,
} from "@/lib/company/validation";
import { db } from "@/lib/db";
import { isUniqueViolation } from "@/lib/db/errors";
import { parseId } from "@/lib/db/parse-id";
import { companies, roles, serviceTypes, users, type Company } from "@/lib/db/schemas";
import { planUserLimit } from "@/lib/marketing";
import { parseServiceTypeInput, type ServiceTypeActionState } from "@/lib/service-types/validation";

type Failure = { ok: false; message: string };

const NO_ACCESS: Record<"no-user" | "no-company", Failure> = {
	"no-user": { ok: false, message: "Tu sesión terminó. Vuelve a ingresar." },
	"no-company": { ok: false, message: "Tu usuario no tiene una empresa asignada." },
};
const NOT_ADMIN: Failure = { ok: false, message: "Solo un administrador puede modificar la empresa." };

/** Empresa del usuario actual, solo si es administrador. */
async function adminAccess(): Promise<Extract<CompanyAccess, { ok: true }> | Failure> {
	await authorize();
	const access = await getCompanyAccess();
	if (!access.ok) return NO_ACCESS[access.reason];
	if (!access.isAdmin) return NOT_ADMIN;
	return access;
}

// ---------------------------------------------------------------------------
// Datos de la empresa
// ---------------------------------------------------------------------------

export async function updateCompany(input: unknown): Promise<CompanyActionState> {
	const access = await adminAccess();
	if (!access.ok) return access;

	const parsed = parseCompanyInput(input);
	if (!parsed.ok) return { ok: false, fieldErrors: parsed.fieldErrors };

	try {
		await db.update(companies).set(parsed.data).where(eq(companies.id, access.company.id));
	} catch (error) {
		if (isUniqueViolation(error))
			return { ok: false, fieldErrors: { rut: "Ya existe otra empresa con este RUT." } };
		console.error("updateCompany", error);
		return { ok: false, message: "No se pudieron guardar los datos. Inténtalo de nuevo." };
	}

	refresh();
	return { ok: true };
}

// ---------------------------------------------------------------------------
// Trabajadores
// ---------------------------------------------------------------------------

const EMAIL_TAKEN: WorkerActionState = {
	ok: false,
	fieldErrors: { email: "Ya existe un usuario con este correo." },
};

/** Código del rol si existe y está activo. */
async function activeRoleCode(roleId: number): Promise<string | null> {
	const [role] = await db
		.select({ code: roles.code })
		.from(roles)
		.where(and(eq(roles.id, roleId), eq(roles.active, true)))
		.limit(1);
	return role?.code ?? null;
}

/** Usuario de la empresa (activo o no), o `null`. */
async function findWorker(id: number, companyId: number) {
	const [row] = await db
		.select({ id: users.id })
		.from(users)
		.where(and(eq(users.id, id), eq(users.companyId, companyId)))
		.limit(1);
	return row ?? null;
}

/**
 * Error si la empresa ya llegó al máximo de usuarios activos de su plan.
 * Se revisa antes de crear o reactivar un usuario.
 */
async function userLimitError(company: Pick<Company, "id" | "plan">): Promise<Failure | null> {
	const limit = planUserLimit(company.plan);
	if (!limit) return null;
	const [{ active }] = await db
		.select({ active: count() })
		.from(users)
		.where(and(eq(users.companyId, company.id), eq(users.active, true)));
	if (active < limit.max) return null;
	return {
		ok: false,
		message: `Tu plan ${limit.planName} permite hasta ${limit.max} usuarios activos. Desactiva uno o cámbiate a un plan con más usuarios.`,
	};
}

export async function createWorker(input: unknown): Promise<WorkerActionState> {
	const access = await adminAccess();
	if (!access.ok) return access;

	const parsed = parseWorkerInput(input, { passwordRequired: true });
	if (!parsed.ok) return { ok: false, fieldErrors: parsed.fieldErrors };
	const { data, password } = parsed;

	try {
		if (!(await activeRoleCode(data.roleId)))
			return { ok: false, fieldErrors: { roleId: "El rol no existe o está inactivo." } };

		const overLimit = await userLimitError(access.company);
		if (overLimit) return overLimit;

		await db.insert(users).values({
			name: data.name,
			email: data.email,
			rolId: data.roleId,
			passwordHash: await hashPassword(password!),
			companyId: access.company.id,
		});
	} catch (error) {
		if (isUniqueViolation(error)) return EMAIL_TAKEN;
		console.error("createWorker", error);
		return { ok: false, message: "No se pudo crear el trabajador. Inténtalo de nuevo." };
	}

	refresh();
	return { ok: true };
}

export async function updateWorker(rawId: unknown, input: unknown): Promise<WorkerActionState> {
	const access = await adminAccess();
	if (!access.ok) return access;

	const id = parseId(rawId);
	if (id === null) return { ok: false, message: "Trabajador inválido." };

	const parsed = parseWorkerInput(input, { passwordRequired: false });
	if (!parsed.ok) return { ok: false, fieldErrors: parsed.fieldErrors };
	const { data, password } = parsed;

	try {
		const roleCode = await activeRoleCode(data.roleId);
		if (!roleCode) return { ok: false, fieldErrors: { roleId: "El rol no existe o está inactivo." } };
		// Evita que la empresa se quede sin administrador por un error propio.
		if (id === access.user.id && roleCode !== ADMIN_ROLE)
			return { ok: false, fieldErrors: { roleId: "No puedes quitarte el rol de administrador." } };

		if (!(await findWorker(id, access.company.id)))
			return { ok: false, message: "El trabajador no existe en tu empresa." };

		await db
			.update(users)
			.set({
				name: data.name,
				email: data.email,
				rolId: data.roleId,
				...(password ? { passwordHash: await hashPassword(password) } : {}),
				updatedAt: new Date(),
			})
			.where(and(eq(users.id, id), eq(users.companyId, access.company.id)));

		// Contraseña nueva: se cierran las sesiones abiertas de ese trabajador
		// (las propias se mantienen para no sacarte de la app).
		if (password && id !== access.user.id) await deleteUserSessions(id);
	} catch (error) {
		if (isUniqueViolation(error)) return EMAIL_TAKEN;
		console.error("updateWorker", error);
		return { ok: false, message: "No se pudo guardar el trabajador. Inténtalo de nuevo." };
	}

	refresh();
	return { ok: true };
}

/**
 * Activa o desactiva el acceso de un trabajador (borrado lógico: sus
 * presupuestos se conservan). Un usuario no puede desactivarse a sí mismo.
 */
export async function setWorkerActive(rawId: unknown, active: unknown): Promise<WorkerActionState> {
	const access = await adminAccess();
	if (!access.ok) return access;

	const id = parseId(rawId);
	if (id === null || typeof active !== "boolean") return { ok: false, message: "Solicitud inválida." };
	if (id === access.user.id && !active) return { ok: false, message: "No puedes desactivar tu propio usuario." };

	try {
		if (active) {
			const [worker] = await db
				.select({ active: users.active })
				.from(users)
				.where(and(eq(users.id, id), eq(users.companyId, access.company.id)))
				.limit(1);
			if (!worker) return { ok: false, message: "El trabajador no existe en tu empresa." };
			// Reactivar suma un usuario activo; si ya lo está, no cambia nada.
			if (!worker.active) {
				const overLimit = await userLimitError(access.company);
				if (overLimit) return overLimit;
			}
		}

		const updated = await db
			.update(users)
			.set({ active, updatedAt: new Date() })
			.where(and(eq(users.id, id), eq(users.companyId, access.company.id)))
			.returning({ id: users.id });
		if (updated.length === 0) return { ok: false, message: "El trabajador no existe en tu empresa." };
		if (!active) await deleteUserSessions(id);
	} catch (error) {
		console.error("setWorkerActive", error);
		return { ok: false, message: "No se pudo actualizar el trabajador. Inténtalo de nuevo." };
	}

	refresh();
	return { ok: true };
}

// ---------------------------------------------------------------------------
// Tipos de servicio (catálogo propio de la empresa)
// ---------------------------------------------------------------------------

const NAME_TAKEN: ServiceTypeActionState = {
	ok: false,
	fieldErrors: { name: "Ya existe un tipo de servicio con este nombre." },
};

export async function createServiceType(input: unknown): Promise<ServiceTypeActionState> {
	const access = await adminAccess();
	if (!access.ok) return access;

	const parsed = parseServiceTypeInput(input);
	if (!parsed.ok) return { ok: false, fieldErrors: parsed.fieldErrors };

	try {
		await db.insert(serviceTypes).values({ companyId: access.company.id, name: parsed.data.name });
	} catch (error) {
		if (isUniqueViolation(error)) return NAME_TAKEN;
		console.error("createServiceType", error);
		return { ok: false, message: "No se pudo crear el tipo de servicio. Inténtalo de nuevo." };
	}

	refresh();
	return { ok: true };
}

/** Cambia el nombre. Los presupuestos que ya lo usan muestran el nombre nuevo. */
export async function renameServiceType(rawId: unknown, input: unknown): Promise<ServiceTypeActionState> {
	const access = await adminAccess();
	if (!access.ok) return access;

	const id = parseId(rawId);
	if (id === null) return { ok: false, message: "Tipo de servicio inválido." };
	const parsed = parseServiceTypeInput(input);
	if (!parsed.ok) return { ok: false, fieldErrors: parsed.fieldErrors };

	try {
		const updated = await db
			.update(serviceTypes)
			.set({ name: parsed.data.name })
			.where(and(eq(serviceTypes.id, id), eq(serviceTypes.companyId, access.company.id)))
			.returning({ id: serviceTypes.id });
		if (updated.length === 0) return { ok: false, message: "El tipo de servicio no existe en tu empresa." };
	} catch (error) {
		if (isUniqueViolation(error)) return NAME_TAKEN;
		console.error("renameServiceType", error);
		return { ok: false, message: "No se pudo guardar el tipo de servicio. Inténtalo de nuevo." };
	}

	refresh();
	return { ok: true };
}

/**
 * Activa o desactiva un tipo de servicio. No se borran: las líneas de
 * presupuesto los referencian. Uno inactivo no aparece en presupuestos nuevos,
 * pero los que ya lo usan lo conservan.
 */
export async function setServiceTypeActive(rawId: unknown, active: unknown): Promise<ServiceTypeActionState> {
	const access = await adminAccess();
	if (!access.ok) return access;

	const id = parseId(rawId);
	if (id === null || typeof active !== "boolean") return { ok: false, message: "Solicitud inválida." };

	try {
		const updated = await db
			.update(serviceTypes)
			.set({ active })
			.where(and(eq(serviceTypes.id, id), eq(serviceTypes.companyId, access.company.id)))
			.returning({ id: serviceTypes.id });
		if (updated.length === 0) return { ok: false, message: "El tipo de servicio no existe en tu empresa." };
	} catch (error) {
		console.error("setServiceTypeActive", error);
		return { ok: false, message: "No se pudo actualizar el tipo de servicio. Inténtalo de nuevo." };
	}

	refresh();
	return { ok: true };
}
