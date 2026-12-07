"use client";

import { Alert, Button, Form, Input } from "antd";
import { useState, useTransition } from "react";
import { resetPassword } from "@/lib/actions/account";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/company/validation";
import styles from "@/app/login/login.module.css";

type Values = { password: string; confirm: string };

export function NewPasswordForm({ token }: { token: string }) {
	const [pending, startTransition] = useTransition();
	const [error, setError] = useState<string>();

	function onFinish({ password }: Values) {
		setError(undefined);
		startTransition(async () => {
			// Si sale bien, la acción redirige al login.
			const result = await resetPassword({ token, password });
			if (!result.ok) setError(result.message);
		});
	}

	return (
		<div className={styles.formBox}>
			<h1 className={styles.title}>Elige una contraseña nueva</h1>
			<p className={styles.subtitle}>Al guardarla se cerrarán tus sesiones abiertas y tendrás que ingresar de nuevo.</p>

			{error && <Alert type="error" title={error} showIcon style={{ marginBottom: 20 }} />}

			<Form<Values> layout="vertical" onFinish={onFinish} disabled={pending} requiredMark={false} size="large">
				<PasswordFields />
				<Button type="primary" htmlType="submit" block loading={pending}>
					Guardar contraseña
				</Button>
			</Form>
		</div>
	);
}

/** Contraseña nueva + confirmación (campos `password` y `confirm`). */
export function PasswordFields({ label = "Contraseña nueva" }: { label?: string }) {
	return (
		<>
			<Form.Item
				label={label}
				name="password"
				rules={[
					{ required: true, message: "Ingresa la contraseña." },
					{ min: PASSWORD_MIN, max: PASSWORD_MAX, message: `Entre ${PASSWORD_MIN} y ${PASSWORD_MAX} caracteres.` },
				]}
			>
				<Input.Password autoComplete="new-password" autoFocus />
			</Form.Item>
			<Form.Item
				label="Repite la contraseña"
				name="confirm"
				dependencies={["password"]}
				rules={[
					{ required: true, message: "Repite la contraseña." },
					({ getFieldValue }) => ({
						validator: (_, value) =>
							!value || value === getFieldValue("password")
								? Promise.resolve()
								: Promise.reject(new Error("Las contraseñas no coinciden.")),
					}),
				]}
			>
				<Input.Password autoComplete="new-password" />
			</Form.Item>
		</>
	);
}
