"use client";

import { useEffect } from "react";
import { StatusPage, type StatusLink } from "./status-page";
import styles from "./status-page.module.css";

/** Identificador del error del servidor (`digest`), si lo trae. */
function digestOf(error: unknown): string | undefined {
	return error instanceof Error && "digest" in error && typeof error.digest === "string" ? error.digest : undefined;
}

/**
 * Contenido común de los `error.tsx`: mensaje, «Reintentar» (vuelve a pedir
 * los datos al servidor) y un enlace para salir. No muestra el mensaje real
 * del error: en producción Next lo oculta y puede tener datos internos.
 */
export function RouteError({
	error,
	retry,
	title = "Algo salió mal",
	text = "No pudimos cargar esta página. Puede ser un problema momentáneo de conexión con el servidor.",
	back = { href: "/", label: "Ir al inicio" },
}: {
	error: unknown;
	retry: () => void;
	title?: string;
	text?: string;
	back?: StatusLink;
}) {
	useEffect(() => {
		console.error(error);
	}, [error]);

	return (
		<StatusPage code="Error" title={title} text={text} secondary={back} digest={digestOf(error)}>
			<button type="button" className={styles.primary} onClick={() => retry()}>
				Reintentar
			</button>
		</StatusPage>
	);
}
