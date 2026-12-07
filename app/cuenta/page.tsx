import { Descriptions } from "antd";
import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingFallback } from "@/app/components/loading-fallback";
import { Page } from "@/app/components/page-layout";
import { authorize } from "@/lib/auth/authorize";
import { ADMIN_ROLE } from "@/lib/company/validation";
import { ChangePasswordForm } from "./_components/change-password-form";

export const metadata: Metadata = { title: "Mi cuenta" };

export default function AccountPage() {
	return (
		<Page title="Mi cuenta" description="Tus datos de acceso a CorvusGarage.">
			<Suspense fallback={<LoadingFallback />}>
				<Account />
			</Suspense>
		</Page>
	);
}

async function Account() {
	const { user } = await authorize();
	return (
		<div style={{ display: "grid", gap: 16 }}>
			<Descriptions
				bordered
				size="small"
				column={1}
				style={{ maxWidth: 520 }}
				items={[
					{ key: "name", label: "Nombre", children: user.name },
					{ key: "email", label: "Correo", children: user.email },
					{ key: "role", label: "Rol", children: user.roleCode === ADMIN_ROLE ? "Administrador" : "Trabajador" },
				]}
			/>
			<ChangePasswordForm />
		</div>
	);
}
