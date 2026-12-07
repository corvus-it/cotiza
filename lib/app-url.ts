import "server-only";

/**
 * URL pública de la app para los enlaces de los correos (recuperar contraseña,
 * verificar correo).
 *
 * Nunca se arma con la cabecera `Host` de la petición: un atacante podría
 * cambiarla y recibir el enlace de otra persona en su dominio.
 *   1. `APP_URL` (recomendado), p. ej. https://app.corvusgarage.cl
 *   2. En Vercel, el dominio de producción del proyecto.
 *   3. En desarrollo, http://localhost:3000.
 */
export function appUrl(): string | null {
	const configured = process.env.APP_URL?.trim().replace(/\/+$/, "");
	if (configured) return configured;
	const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
	if (vercel) return `https://${vercel}`;
	if (process.env.NODE_ENV !== "production") return "http://localhost:3000";
	return null;
}
