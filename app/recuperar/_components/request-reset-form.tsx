"use client";

import { Alert, Button, Form, Input } from "antd";
import Link from "next/link";
import { useState, useTransition } from "react";
import { requestPasswordReset, type AccountState } from "@/lib/actions/account";
import styles from "@/app/login/login.module.css";

export function RequestResetForm() {
	const [pending, startTransition] = useTransition();
	const [result, setResult] = useState<AccountState>();

	function onFinish({ email }: { email: string }) {
		setResult(undefined);
		startTransition(async () => setResult(await requestPasswordReset({ email })));
	}

	return (
		<div className={styles.formBox}>
			<h1 className={styles.title}>Recupera tu contraseña</h1>
			<p className={styles.subtitle}>Escribe el correo con el que ingresas y te enviaremos un enlace para elegir una nueva.</p>

			{result && (
				<Alert
					type={result.ok ? "success" : "error"}
					title={result.message}
					showIcon
					style={{ marginBottom: 20 }}
				/>
			)}

			{!result?.ok && (
				<Form layout="vertical" onFinish={onFinish} disabled={pending} requiredMark={false} size="large">
					<Form.Item
						label="Correo"
						name="email"
						rules={[
							{ required: true, whitespace: true, message: "Ingresa tu correo." },
							{ type: "email", message: "Correo inválido." },
						]}
					>
						<Input autoComplete="email" inputMode="email" autoFocus placeholder="nombre@taller.cl" />
					</Form.Item>
					<Button type="primary" htmlType="submit" block loading={pending}>
						Enviar enlace
					</Button>
				</Form>
			)}

			<p className={styles.help}>
				<Link href="/login">Volver a ingresar</Link>
			</p>
		</div>
	);
}
