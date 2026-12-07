import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LoginPanel } from "@/app/login/_components/login-panel";
import styles from "@/app/login/login.module.css";
import { peekToken } from "@/lib/auth/tokens";
import { NewPasswordForm } from "../_components/new-password-form";

export const metadata: Metadata = {
	title: { absolute: "Contraseña nueva | CorvusGarage" },
	// El enlace lleva un token: que no quede en buscadores ni en el Referer.
	robots: { index: false, follow: false },
	referrer: "no-referrer",
};

export default function NewPasswordPage({ searchParams }: PageProps<"/recuperar/nueva">) {
	return (
		<main className={styles.page}>
			<LoginPanel />
			<section className={styles.formSide}>
				<Suspense fallback={null}>
					<NewPassword searchParams={searchParams} />
				</Suspense>
			</section>
		</main>
	);
}

async function NewPassword({ searchParams }: Pick<PageProps<"/recuperar/nueva">, "searchParams">) {
	const { token } = await searchParams;
	// Solo se revisa (no se consume): se consume al guardar la contraseña.
	if (typeof token === "string" && (await peekToken(token, "reset"))) return <NewPasswordForm token={token} />;

	return (
		<div className={styles.formBox}>
			<h1 className={styles.title}>El enlace no es válido</h1>
			<p className={styles.subtitle}>
				Puede que haya vencido (dura 1 hora), que ya lo hayas usado o que pidieras otro después.
			</p>
			<Link href="/recuperar" className={styles.cta}>
				Pedir un enlace nuevo
			</Link>
		</div>
	);
}
