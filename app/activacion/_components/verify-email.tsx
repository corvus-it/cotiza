"use client";

import { Alert, Button } from "antd";
import { useState, useTransition } from "react";
import { resendVerification, type AccountState } from "@/lib/actions/account";

/** Estado del correo del administrador en /activacion, con opción de reenviar el enlace. */
export function VerifyEmail({ email, verified, notice }: { email: string; verified: boolean; notice?: string }) {
	const [pending, startTransition] = useTransition();
	const [result, setResult] = useState<AccountState>();

	if (verified)
		return (
			<Alert
				type="success"
				showIcon
				style={{ marginBottom: 20 }}
				title={notice === "verificado" ? "¡Listo! Confirmaste tu correo." : `Correo confirmado: ${email}`}
			/>
		);

	return (
		<Alert
			type={result && !result.ok ? "error" : "warning"}
			showIcon
			style={{ marginBottom: 20 }}
			title="Confirma tu correo"
			description={
				result?.message ??
				(notice === "invalido"
					? "El enlace no es válido o ya venció. Pide uno nuevo."
					: `Te enviamos un enlace a ${email}. Ábrelo para confirmar que el correo es tuyo.`)
			}
			action={
				<Button
					size="small"
					loading={pending}
					onClick={() => startTransition(async () => setResult(await resendVerification()))}
				>
					Reenviar
				</Button>
			}
		/>
	);
}
