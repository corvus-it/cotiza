import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoginPanel } from "@/app/login/_components/login-panel";
import styles from "@/app/login/login.module.css";
import { getCurrentUser } from "@/lib/auth/current-user";
import { PLANS } from "@/lib/marketing";
import { SignupForm } from "./_components/signup-form";

export const metadata: Metadata = {
	title: { absolute: "Registra tu taller | CorvusGarage" },
	description: "Crea la cuenta de tu taller en CorvusGarage: presupuestos, clientes y vehículos en un solo lugar.",
};

export default function SignupPage({ searchParams }: PageProps<"/signup">) {
	return (
		<main className={styles.page}>
			<LoginPanel />
			<section className={styles.formSide}>
				<Suspense fallback={null}>
					<Signup searchParams={searchParams} />
				</Suspense>
			</section>
		</main>
	);
}

async function Signup({ searchParams }: Pick<PageProps<"/signup">, "searchParams">) {
	const [{ plan }, user] = await Promise.all([searchParams, getCurrentUser()]);
	// Con sesión válida ya tiene taller: al panel.
	if (user?.companyId != null) redirect("/");

	const initialPlan = PLANS.find((p) => p.id === plan)?.id ?? PLANS.find((p) => p.highlighted)?.id ?? PLANS[0].id;
	return <SignupForm plans={PLANS} initialPlan={initialPlan} />;
}
