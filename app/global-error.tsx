"use client";

import "./globals.css";
import { useEffect } from "react";
import { StatusPage } from "./components/status-page";
import styles from "./components/status-page.module.css";

/** Identificador del error del servidor (`digest`), si lo trae. */
function digestOf(error: unknown): string | undefined {
	return error instanceof Error && "digest" in error && typeof error.digest === "string" ? error.digest : undefined;
}

/**
 * Último recurso: reemplaza al layout raíz cuando es él el que falla (p. ej.
 * la barra lateral no pudo leer la sesión). Debe traer su propio <html> y
 * <body>; no admite `metadata`, por eso el título va con <title>.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
	useEffect(() => {
		console.error(error);
	}, [error]);

	return (
		<html lang="es">
			<body style={{ margin: 0, background: "var(--paper)", fontFamily: "system-ui, sans-serif" }}>
				<title>Error | CorvusGarage</title>
				<StatusPage
					code="Error"
					title="CorvusGarage no está respondiendo"
					text="Tuvimos un problema al cargar la aplicación. Inténtalo de nuevo en unos segundos."
					digest={digestOf(error)}
				>
					<button type="button" className={styles.primary} onClick={() => retry()}>
						Reintentar
					</button>
					{/* Recarga completa (no <Link>), por si el problema era del estado del cliente. */}
					<button
						type="button"
						className={styles.secondary}
						// eslint-disable-next-line @next/next/no-location-assign-relative-destination -- aquí se quiere recargar todo
						onClick={() => window.location.assign("/")}
					>
						Ir al inicio
					</button>
				</StatusPage>
			</body>
		</html>
	);
}
