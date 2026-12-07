"use client";

import { RouteError } from "@/app/components/route-error";

export default function BudgetsError({ error, retry }: { error: unknown; retry: () => void }) {
	return (
		<RouteError
			error={error}
			retry={retry}
			title="No se pudieron cargar los presupuestos"
			text="Ocurrió un error al consultar los datos. Inténtalo de nuevo en unos segundos."
			back={{ href: "/budgets", label: "Ver presupuestos" }}
		/>
	);
}
