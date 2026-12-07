"use client";

import {
	Alert,
	App,
	Button,
	Flex,
	Form,
	Input,
	Modal,
	Popconfirm,
	Space,
	Table,
	Tag,
	Typography,
	type TableColumnsType,
} from "antd";
import { EyeIcon, EyeOffIcon, PencilIcon, PlusIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { createServiceType, renameServiceType, setServiceTypeActive } from "@/lib/actions/company";
import type { ServiceTypeRow } from "@/lib/company/queries";
import {
	SERVICE_TYPE_NAME_MAX,
	type ServiceTypeActionState,
	type ServiceTypeInput,
} from "@/lib/service-types/validation";

/** `null` = modal cerrado; `"new"` = alta; un tipo = edición. */
type Editing = null | "new" | ServiceTypeRow;

export function ServiceTypesTable({ types, readOnly }: { types: ServiceTypeRow[]; readOnly: boolean }) {
	const { message } = App.useApp();
	const [editing, setEditing] = useState<Editing>(null);
	const [toggling, startToggle] = useTransition();

	function onToggle(type: ServiceTypeRow) {
		startToggle(async () => {
			const result = await setServiceTypeActive(type.id, !type.active);
			if (result.ok)
				message.success(
					type.active ? `"${type.name}" ya no aparece en presupuestos nuevos.` : `"${type.name}" está disponible otra vez.`,
				);
			else message.error(result.message ?? "No se pudo actualizar el tipo de servicio.");
		});
	}

	const columns: TableColumnsType<ServiceTypeRow> = [
		{ title: "Nombre", dataIndex: "name" },
		{
			title: "Uso",
			dataIndex: "usedIn",
			width: 140,
			render: (usedIn: number) => (usedIn === 1 ? "1 línea" : `${usedIn} líneas`),
		},
		{
			title: "Estado",
			dataIndex: "active",
			width: 110,
			render: (active: boolean) => (active ? <Tag color="green">Activo</Tag> : <Tag>Inactivo</Tag>),
		},
	];

	if (!readOnly) {
		columns.push({
			title: "Acciones",
			key: "actions",
			align: "right",
			width: 120,
			render: (_, type) => (
				<Space>
					<Button icon={<PencilIcon size={16} />} aria-label={`Editar ${type.name}`} onClick={() => setEditing(type)} />
					<Popconfirm
						title={type.active ? "Desactivar tipo de servicio" : "Reactivar tipo de servicio"}
						description={
							type.active
								? "No aparecerá en presupuestos nuevos. Los que ya lo usan no cambian."
								: "Volverá a aparecer al crear presupuestos."
						}
						okText={type.active ? "Desactivar" : "Reactivar"}
						cancelText="Cancelar"
						okButtonProps={{ danger: type.active }}
						onConfirm={() => onToggle(type)}
					>
						<Button
							danger={type.active}
							icon={type.active ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
							aria-label={`${type.active ? "Desactivar" : "Reactivar"} ${type.name}`}
						/>
					</Popconfirm>
				</Space>
			),
		});
	}

	return (
		<Flex vertical gap="middle">
			<Flex justify="space-between" align="center" wrap gap="small">
				<Typography.Text type="secondary">
					Categorías para clasificar cada línea de los presupuestos. Son solo de tu taller.
				</Typography.Text>
				{!readOnly && (
					<Button type="primary" icon={<PlusIcon size={16} />} onClick={() => setEditing("new")}>
						Nuevo tipo
					</Button>
				)}
			</Flex>
			<Table<ServiceTypeRow>
				rowKey="id"
				columns={columns}
				dataSource={types}
				loading={toggling}
				pagination={{ pageSize: 20, hideOnSinglePage: true }}
				locale={{ emptyText: "Aún no hay tipos de servicio." }}
				rowClassName={(type) => (type.active ? "" : "opacity-60")}
				scroll={{ x: 560 }}
			/>
			<Modal
				title={editing === "new" ? "Nuevo tipo de servicio" : "Editar tipo de servicio"}
				open={editing !== null}
				onCancel={() => setEditing(null)}
				footer={null}
				destroyOnHidden
			>
				{editing !== null && (
					<ServiceTypeForm
						type={editing === "new" ? null : editing}
						onDone={(text) => {
							message.success(text);
							setEditing(null);
						}}
						onCancel={() => setEditing(null)}
					/>
				)}
			</Modal>
		</Flex>
	);
}

function ServiceTypeForm({
	type,
	onDone,
	onCancel,
}: {
	type: ServiceTypeRow | null;
	onDone: (text: string) => void;
	onCancel: () => void;
}) {
	const [form] = Form.useForm<ServiceTypeInput>();
	const [pending, startTransition] = useTransition();
	const [error, setError] = useState<string>();

	function onFinish(values: ServiceTypeInput) {
		setError(undefined);
		startTransition(async () => {
			const result: ServiceTypeActionState = type
				? await renameServiceType(type.id, values)
				: await createServiceType(values);
			if (result.ok) return onDone(type ? "Cambios guardados." : `Tipo "${values.name.trim()}" creado.`);
			setError(result.message);
			if (result.fieldErrors?.name) form.setFields([{ name: "name", errors: [result.fieldErrors.name] }]);
		});
	}

	return (
		<Form
			form={form}
			layout="vertical"
			initialValues={{ name: type?.name ?? "" }}
			onFinish={onFinish}
			disabled={pending}
			autoComplete="off"
		>
			{error && <Alert type="error" title={error} showIcon style={{ marginBottom: 16 }} />}
			{type && type.usedIn > 0 && (
				<Alert
					type="info"
					showIcon
					style={{ marginBottom: 16 }}
					title="El nombre nuevo también se verá en los presupuestos que ya lo usan."
				/>
			)}
			<Form.Item
				label="Nombre"
				name="name"
				rules={[
					{ required: true, whitespace: true, message: "Ingresa el nombre." },
					{ max: SERVICE_TYPE_NAME_MAX, message: `Máximo ${SERVICE_TYPE_NAME_MAX} caracteres.` },
				]}
			>
				<Input placeholder="Mecánica" autoFocus />
			</Form.Item>
			<Flex justify="end" gap="small">
				<Button onClick={onCancel} disabled={pending}>
					Cancelar
				</Button>
				<Button type="primary" htmlType="submit" loading={pending}>
					Guardar
				</Button>
			</Flex>
		</Form>
	);
}
