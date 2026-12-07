import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { LoginPanel } from "@/app/login/_components/login-panel";
import styles from "@/app/login/login.module.css";
import { RequestResetForm } from "./_components/request-reset-form";

export const metadata: Metadata = { title: { absolute: "Recuperar contraseña | CorvusGarage" } };

export default function RecoverPage() {
	return (
		<main className={styles.page}>
			<LoginPanel />
			<section className={styles.formSide}>
				<Suspense fallback={null}>
					<RecoverForm />
				</Suspense>
			</section>
		</main>
	);
}

/** Se renderiza en la petición: el formulario de antd no se puede prerenderizar. */
async function RecoverForm() {
	await connection();
	return <RequestResetForm />;
}
