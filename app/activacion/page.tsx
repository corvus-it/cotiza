import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoginPanel } from "@/app/login/_components/login-panel";
import styles from "@/app/login/login.module.css";
import { logout } from "@/lib/actions/auth";
import { getCurrentUser } from "@/lib/auth/current-user";
import { db } from "@/lib/db";
import { companies, users } from "@/lib/db/schemas";
import { formatCLP } from "@/lib/format";
import { contactHref, getContact, PLANS } from "@/lib/marketing";
import { VerifyEmail } from "./_components/verify-email";

export const metadata: Metadata = { title: { absolute: "Cuenta pendiente de activación | CorvusGarage" } };

/** Fecha en hora de Chile. */
const DATE_CL = new Intl.DateTimeFormat("es-CL", { timeZone: "America/Santiago", dateStyle: "long" });

/**
 * Página de la empresa registrada que aún no se activa (sin pago confirmado).
 * Es lo único que ven sus usuarios hasta la activación: `authorize()` redirige
 * aquí desde cualquier otra página o acción.
 */
export default function ActivationPage({ searchParams }: PageProps<"/activacion">) {
	return (
		<main className={styles.page}>
			<LoginPanel />
			<section className={styles.formSide}>
				<Suspense fallback={null}>
					<Activation searchParams={searchParams} />
				</Suspense>
			</section>
		</main>
	);
}

async function Activation({ searchParams }: Pick<PageProps<"/activacion">, "searchParams">) {
	const [{ correo }, user] = await Promise.all([searchParams, getCurrentUser()]);
	if (!user) redirect("/login?next=/activacion");
	if (user.companyId === null) redirect("/login?error=sin-empresa");
	if (user.companyActive) redirect("/");

	const [[company], [account]] = await Promise.all([
		db
			.select({ name: companies.name, rut: companies.rut, plan: companies.plan, createdAt: companies.createdAt })
			.from(companies)
			.where(eq(companies.id, user.companyId))
			.limit(1),
		db.select({ verifiedAt: users.emailVerifiedAt }).from(users).where(eq(users.id, user.id)).limit(1),
	]);
	if (!company) redirect("/login?error=sin-empresa");

	const plan = PLANS.find((p) => p.id === company.plan) ?? null;
	const contact = getContact();
	const hasContact = Boolean(contact.whatsapp || contact.email);
	const message = `Hola, registré el taller ${company.name} (RUT ${company.rut})${
		plan ? ` con el plan ${plan.name}` : ""
	} en CorvusGarage y quiero activar la cuenta.`;

	return (
		<div className={styles.formBox}>
			<h1 className={styles.title}>Tu cuenta está pendiente de activación</h1>
			<p className={styles.subtitle}>
				Registramos tu taller. Podrás crear presupuestos, clientes y vehículos en cuanto confirmemos el pago del
				plan.
			</p>

			<VerifyEmail
				email={user.email}
				verified={Boolean(account?.verifiedAt)}
				notice={typeof correo === "string" ? correo : undefined}
			/>

			<dl className={styles.summary}>
				<dt>Empresa</dt>
				<dd>{company.name}</dd>
				<dt>RUT</dt>
				<dd>{company.rut}</dd>
				<dt>Plan</dt>
				<dd>{plan ? `${plan.name} · ${formatCLP(plan.price)} + IVA al mes` : "Sin plan elegido"}</dd>
				<dt>Registro</dt>
				<dd>{DATE_CL.format(company.createdAt)}</dd>
			</dl>

			<div className={styles.actions}>
				{hasContact && (
					<a href={contactHref(contact, message)} className={styles.cta} target="_blank" rel="noreferrer">
						Coordinar el pago
					</a>
				)}
				<form action={logout}>
					<button type="submit" className={styles.linkButton}>
						Cerrar sesión
					</button>
				</form>
			</div>

			<p className={styles.help}>
				{hasContact
					? "Te escribiremos para coordinar el pago. Si prefieres, contáctanos tú con el botón de arriba."
					: "Te contactaremos al correo del administrador para coordinar el pago."}
			</p>
		</div>
	);
}
