"use client";

import { Alert, Button, Form, Input, Radio } from "antd";
import Link from "next/link";
import { useState, useTransition } from "react";
import { signup } from "@/lib/actions/signup";
import { PASSWORD_MAX, PASSWORD_MIN, type SignupFieldErrors } from "@/lib/company/validation";
import { formatCLP } from "@/lib/format";
import type { Plan } from "@/lib/marketing";
import styles from "@/app/login/login.module.css";

type SignupValues = {
	plan: Plan["id"];
	rut: string;
	name: string;
	businessActivity?: string;
	phone?: string;
	adminName: string;
	adminEmail: string;
	password: string;
	confirm: string;
};

export function SignupForm({ plans, initialPlan }: { plans: Plan[]; initialPlan: Plan["id"] }) {
	const [form] = Form.useForm<SignupValues>();
	const [pending, startTransition] = useTransition();
	const [error, setError] = useState<string>();

	function onFinish(values: SignupValues) {
		setError(undefined);
		// La confirmación solo se valida en el navegador; no viaja al servidor.
		const { confirm, ...input } = values;
		void confirm;
		startTransition(async () => {
			// Si todo sale bien, la acción redirige al panel; solo vuelve con errores.
			const result = await signup(input);
			if (result.message) setError(result.message);
			if (result.fieldErrors) {
				form.setFields(
					(Object.entries(result.fieldErrors) as [keyof SignupFieldErrors, string][]).map(([name, message]) => ({
						name,
						errors: [message],
					})),
				);
			}
		});
	}

	return (
		<div className={`${styles.formBox} ${styles.formBoxWide}`}>
			<h1 className={styles.title}>Registra tu taller</h1>
			<p className={styles.subtitle}>
				Crea la cuenta de tu empresa y tu usuario de administrador. Después podrás agregar a tu equipo desde «Mi
				empresa».
			</p>

			{error && <Alert type="error" title={error} showIcon style={{ marginBottom: 20 }} />}

			<Form<SignupValues>
				form={form}
				layout="vertical"
				onFinish={onFinish}
				disabled={pending}
				requiredMark="optional"
				size="large"
				initialValues={{ plan: initialPlan }}
			>
				<fieldset className={styles.fieldset}>
					<legend className={styles.legend}>Plan</legend>
					<Form.Item name="plan" style={{ marginBottom: 8 }} rules={[{ required: true, message: "Elige un plan." }]}>
						<Radio.Group className={styles.plans}>
							{plans.map((plan) => (
								<Radio key={plan.id} value={plan.id} className={styles.planOption}>
									<span className={styles.planName}>{plan.name}</span>
									<span className={styles.planPrice}>{formatCLP(plan.price)} + IVA al mes</span>
								</Radio>
							))}
						</Radio.Group>
					</Form.Item>
					<p className={styles.note}>Aún no te pediremos datos de pago: te contactaremos para coordinarlo y activaremos tu cuenta en cuanto se confirme.</p>
				</fieldset>

				<fieldset className={styles.fieldset}>
					<legend className={styles.legend}>Tu empresa</legend>
					<div className={styles.grid}>
						<Form.Item
							label="RUT"
							name="rut"
							rules={[{ required: true, whitespace: true, message: "Ingresa el RUT de la empresa." }]}
						>
							<Input placeholder="76.123.456-7" autoFocus />
						</Form.Item>
						<Form.Item
							label="Razón social"
							name="name"
							rules={[
								{ required: true, whitespace: true, message: "Ingresa la razón social." },
								{ max: 150, message: "Máximo 150 caracteres." },
							]}
						>
							<Input autoComplete="organization" />
						</Form.Item>
						<Form.Item label="Giro" name="businessActivity" rules={[{ max: 255, message: "Máximo 255 caracteres." }]}>
							<Input placeholder="Taller mecánico" />
						</Form.Item>
						<Form.Item label="Teléfono" name="phone">
							<Input autoComplete="tel" inputMode="tel" placeholder="+56 9 1234 5678" />
						</Form.Item>
					</div>
				</fieldset>

				<fieldset className={styles.fieldset}>
					<legend className={styles.legend}>Tu usuario</legend>
					<div className={styles.grid}>
						<Form.Item
							label="Nombre"
							name="adminName"
							rules={[
								{ required: true, whitespace: true, message: "Ingresa tu nombre." },
								{ max: 150, message: "Máximo 150 caracteres." },
							]}
						>
							<Input autoComplete="name" />
						</Form.Item>
						<Form.Item
							label="Correo"
							name="adminEmail"
							rules={[
								{ required: true, whitespace: true, message: "Ingresa tu correo." },
								{ type: "email", message: "Correo inválido." },
							]}
						>
							<Input autoComplete="email" inputMode="email" placeholder="nombre@taller.cl" />
						</Form.Item>
						<Form.Item
							label="Contraseña"
							name="password"
							rules={[
								{ required: true, message: "Ingresa una contraseña." },
								{
									min: PASSWORD_MIN,
									max: PASSWORD_MAX,
									message: `Entre ${PASSWORD_MIN} y ${PASSWORD_MAX} caracteres.`,
								},
							]}
						>
							<Input.Password autoComplete="new-password" />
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
					</div>
				</fieldset>

				<Button type="primary" htmlType="submit" block loading={pending}>
					Crear cuenta
				</Button>
			</Form>

			<p className={styles.help}>
				¿Tu taller ya tiene cuenta? <Link href="/login">Ingresa aquí</Link>.
			</p>
		</div>
	);
}
