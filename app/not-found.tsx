import type { Metadata } from "next";
import { StatusPage } from "./components/status-page";

export const metadata: Metadata = { title: "Página no encontrada" };

export default function NotFound() {
	return (
		<StatusPage
			code="404"
			title="No encontramos esta página"
			text="Puede que el enlace esté mal escrito o que la página ya no exista."
			primary={{ href: "/", label: "Ir al inicio" }}
			secondary={{ href: "/budgets", label: "Ver presupuestos" }}
		/>
	);
}
