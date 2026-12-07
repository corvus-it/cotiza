import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth/current-user";
import { LoginForm } from "./_components/login-form";
import { LoginPanel } from "./_components/login-panel";
import styles from "./login.module.css";

export const metadata: Metadata = { title: { absolute: "Ingresar | CorvusGarage" } };

export type LoginNotice = { type: "success" | "warning"; text: string };

/** Avisos por `?error=` o `?aviso=` en la URL. */
const NOTICES: Record<string, LoginNotice> = {
	"sin-empresa": {
		type: "warning",
		text: "Tu usuario no tiene una empresa asignada. Pide a un administrador que te agregue.",
	},
	"clave-cambiada": { type: "success", text: "Contraseña actualizada. Ingresa con la nueva." },
	"correo-verificado": { type: "success", text: "Correo confirmado. Ingresa para continuar." },
	"enlace-invalido": { type: "warning", text: "El enlace no es válido o ya venció. Ingresa para pedir uno nuevo." },
};

export default function LoginPage({ searchParams }: PageProps<"/login">) {
	return (
		<main className={styles.page}>
			<LoginPanel />
			<section className={styles.formSide}>
				<Suspense fallback={null}>
					<Login searchParams={searchParams} />
				</Suspense>
			</section>
		</main>
	);
}

async function Login({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
	const [{ next, error, aviso }, user] = await Promise.all([searchParams, getCurrentUser()]);
	const key = typeof aviso === "string" ? aviso : typeof error === "string" ? error : undefined;
	// Con sesión válida no tiene sentido mostrar el login.
	if (user?.companyId != null) redirect("/");

	return (
		<LoginForm
			next={typeof next === "string" ? next : undefined}
			notice={key ? NOTICES[key] : undefined}
		/>
	);
}
