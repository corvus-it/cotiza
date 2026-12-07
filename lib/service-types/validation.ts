export const SERVICE_TYPE_NAME_MAX = 80;

export type ServiceTypeInput = { name: string };
export type ServiceTypeFieldErrors = Partial<Record<keyof ServiceTypeInput, string>>;
export type ServiceTypeActionState =
	| { ok: true }
	| { ok: false; message?: string; fieldErrors?: ServiceTypeFieldErrors };

/** Valida el nombre de un tipo de servicio (espacios repetidos se colapsan). */
export function parseServiceTypeInput(
	input: unknown,
): { ok: true; data: { name: string } } | { ok: false; fieldErrors: ServiceTypeFieldErrors } {
	const raw = (input ?? {}) as Record<string, unknown>;
	const name = typeof raw.name === "string" ? raw.name.trim().replace(/\s+/g, " ") : "";
	if (!name) return { ok: false, fieldErrors: { name: "Ingresa el nombre." } };
	if (name.length > SERVICE_TYPE_NAME_MAX)
		return { ok: false, fieldErrors: { name: `Máximo ${SERVICE_TYPE_NAME_MAX} caracteres.` } };
	return { ok: true, data: { name } };
}
