import { StatusPage } from "@/app/components/status-page";

export default function BudgetNotFound() {
	return (
		<StatusPage
			code="404"
			title="Presupuesto no encontrado"
			text="No existe un presupuesto con ese código en tu empresa."
			primary={{ href: "/budgets", label: "Ver presupuestos" }}
			secondary={{ href: "/budgets/new-budget", label: "Nuevo presupuesto" }}
		/>
	);
}
