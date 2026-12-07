import { StatusPage } from "@/app/components/status-page";

export default function ClientNotFound() {
	return (
		<StatusPage
			code="404"
			title="Cliente no encontrado"
			text="No existe ese cliente en tu empresa o fue eliminado."
			primary={{ href: "/clients", label: "Ver clientes" }}
		/>
	);
}
