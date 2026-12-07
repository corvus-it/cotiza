/*
 * Activa una empresa registrada en /signup (mientras no haya pasarela de pago,
 * se ejecuta a mano al confirmar el pago). Opcionalmente cambia su plan.
 *
 *   node --env-file=.env --import tsx scripts/activate-company.mts <rut> [taller|pro]
 *
 * El RUT se busca tal como se guardó (con puntos y guion, p. ej. 76.123.456-7);
 * también acepta el RUT sin puntos.
 */
import { neon } from "@neondatabase/serverless";

const PLANS = ["taller", "pro"];
const [rawRut, plan] = process.argv.slice(2);
if (!rawRut || (plan !== undefined && !PLANS.includes(plan))) {
	console.error("Uso: node --env-file=.env --import tsx scripts/activate-company.mts <rut> [taller|pro]");
	process.exit(1);
}
if (!process.env.DATABASE_URL) {
	console.error("Falta DATABASE_URL (usa --env-file=.env).");
	process.exit(1);
}

const sql = neon(process.env.DATABASE_URL);
const rut = rawRut.trim().toUpperCase();
const rows = await sql`
	update companies
	set activated_at = coalesce(activated_at, now()),
	    plan = coalesce(${plan ?? null}, plan)
	where upper(replace(rut, '.', '')) = replace(${rut}, '.', '')
	returning id, name, rut, plan, activated_at`;

if (rows.length === 0) {
	console.error(`No existe una empresa con el RUT ${rawRut}.`);
	process.exit(1);
}
const [company] = rows;
console.log(
	`Empresa activa: ${company.name} (${company.rut}), plan ${company.plan ?? "sin plan"}, desde ${company.activated_at}.`,
);

const unverified = await sql`
	select email from users
	where company_id = ${company.id} and active and email_verified_at is null`;
if (unverified.length > 0)
	console.warn(`Ojo: correos sin confirmar en esta empresa: ${unverified.map((u) => u.email).join(", ")}.`);
