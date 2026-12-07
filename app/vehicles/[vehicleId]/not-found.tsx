import { StatusPage } from "@/app/components/status-page";

export default function VehicleNotFound() {
	return (
		<StatusPage
			code="404"
			title="Vehículo no encontrado"
			text="No existe ese vehículo en tu empresa o fue eliminado."
			primary={{ href: "/vehicles", label: "Ver vehículos" }}
		/>
	);
}
