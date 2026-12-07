import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./status-page.module.css";

/*
 * Página de estado común (404 y errores). Sin antd: así funciona en Server y
 * Client Components y también si falla la carga de la librería.
 */

export type StatusLink = { href: string; label: string };

type StatusPageProps = {
	code: string;
	title: string;
	text: ReactNode;
	/** Enlace principal (botón azul). */
	primary?: StatusLink;
	/** Enlace secundario. */
	secondary?: StatusLink;
	/** Acciones propias (p. ej. el botón «Reintentar» de un error). */
	children?: ReactNode;
	/** Identificador del error para buscarlo en los registros del servidor. */
	digest?: string;
};

export function StatusPage({ code, title, text, primary, secondary, children, digest }: StatusPageProps) {
	return (
		<main className={styles.wrap}>
			<div className={styles.box}>
				<span className={styles.code}>{code}</span>
				<h1 className={styles.title}>{title}</h1>
				<p className={styles.text}>{text}</p>
				<div className={styles.actions}>
					{children}
					{primary && (
						<Link href={primary.href} className={styles.primary}>
							{primary.label}
						</Link>
					)}
					{secondary && (
						<Link href={secondary.href} className={styles.secondary}>
							{secondary.label}
						</Link>
					)}
				</div>
				{digest && <p className={styles.digest}>Código del error: {digest}</p>}
			</div>
		</main>
	);
}
