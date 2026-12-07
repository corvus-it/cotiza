"use client";

import { Card, Tabs } from "antd";
import { usePathname, useRouter } from "next/navigation";
import type { RoleOption, ServiceTypeRow, Worker } from "@/lib/company/queries";
import type { CompanyInput } from "@/lib/company/validation";
import { CompanyForm } from "./company-form";
import { ServiceTypesTable } from "./service-types-table";
import { WorkersTable } from "./workers-table";

export type CompanyTab = "data" | "workers" | "services";

type CompanySettingsProps = {
	tab: CompanyTab;
	canEdit: boolean;
	currentUserId: number;
	company: CompanyInput;
	workers: Worker[];
	roles: RoleOption[];
	serviceTypes: ServiceTypeRow[];
	/** Máximo de usuarios activos del plan; `null` = sin límite. */
	userLimit: { planName: string; max: number } | null;
};

export function CompanySettings({
	tab,
	canEdit,
	currentUserId,
	company,
	workers,
	roles,
	serviceTypes,
	userLimit,
}: CompanySettingsProps) {
	const router = useRouter();
	const pathname = usePathname();

	return (
		<Card>
			<Tabs
				activeKey={tab}
				// La pestaña va en la URL para conservarla al recargar.
				onChange={(key) => router.replace(key === "data" ? pathname : `${pathname}?tab=${key}`, { scroll: false })}
				items={[
					{
						key: "data",
						label: "Datos de la empresa",
						children: <CompanyForm company={company} readOnly={!canEdit} />,
					},
					{
						key: "workers",
						label: `Trabajadores (${workers.filter((w) => w.active).length})`,
						children: (
							<WorkersTable
								workers={workers}
								roles={roles}
								currentUserId={currentUserId}
								readOnly={!canEdit}
								userLimit={userLimit}
							/>
						),
					},
					{
						key: "services",
						label: `Tipos de servicio (${serviceTypes.filter((t) => t.active).length})`,
						children: <ServiceTypesTable types={serviceTypes} readOnly={!canEdit} />,
					},
				]}
			/>
		</Card>
	);
}
