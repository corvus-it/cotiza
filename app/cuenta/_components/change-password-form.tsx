"use client";

import { Alert, Button, Card, Form, Input } from "antd";
import { useState, useTransition } from "react";
import { PasswordFields } from "@/app/recuperar/_components/new-password-form";
import { changePassword, type AccountState } from "@/lib/actions/account";

type Values = { current: string; password: string; confirm: string };

export function ChangePasswordForm() {
	const [form] = Form.useForm<Values>();
	const [pending, startTransition] = useTransition();
	const [result, setResult] = useState<AccountState>();

	function onFinish({ current, password }: Values) {
		setResult(undefined);
		startTransition(async () => {
			const res = await changePassword({ current, password });
			setResult(res);
			if (res.ok) form.resetFields();
			else if (res.field === "current" || res.field === "password")
				form.setFields([{ name: res.field, errors: [res.message] }]);
		});
	}

	return (
		<Card title="Cambiar contraseña" style={{ maxWidth: 520 }}>
			{result && !(!result.ok && result.field) && (
				<Alert
					type={result.ok ? "success" : "error"}
					title={result.message}
					showIcon
					style={{ marginBottom: 16 }}
				/>
			)}
			<Form<Values> form={form} layout="vertical" onFinish={onFinish} disabled={pending} requiredMark={false}>
				<Form.Item
					label="Contraseña actual"
					name="current"
					rules={[{ required: true, message: "Ingresa tu contraseña actual." }]}
				>
					<Input.Password autoComplete="current-password" />
				</Form.Item>
				<PasswordFields />
				<Button type="primary" htmlType="submit" loading={pending}>
					Guardar contraseña
				</Button>
			</Form>
		</Card>
	);
}
