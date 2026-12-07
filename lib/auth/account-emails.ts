import "server-only";
import { appUrl } from "@/lib/app-url";
import { issueToken } from "@/lib/auth/tokens";
import { sendPlatformEmail, type SendResult } from "@/lib/email/sender";
import { AccountEmail } from "@/lib/email/templates/account-email";

type Recipient = { id: number; name: string; email: string; companyId: number | null };

const NO_URL: SendResult = {
	ok: false,
	reason: "not-configured",
	message: "Falta APP_URL para armar los enlaces de los correos.",
};

const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

/** Correo con el enlace para elegir una contraseña nueva (vale 1 hora). */
export async function sendPasswordResetEmail(user: Recipient): Promise<SendResult> {
	const base = appUrl();
	if (!base) return NO_URL;
	const token = await issueToken(user.id, "reset");
	const url = `${base}/recuperar/nueva?token=${token}`;
	return sendPlatformEmail({
		to: user.email,
		subject: "Restablece tu contraseña de CorvusGarage",
		template: AccountEmail({
			preview: "Restablece tu contraseña de CorvusGarage",
			title: "Restablece tu contraseña",
			name: firstName(user.name),
			body: ["Recibimos una solicitud para cambiar la contraseña de tu cuenta de CorvusGarage."],
			actionLabel: "Elegir una contraseña nueva",
			actionUrl: url,
			footnote:
				"El enlace vale por 1 hora y sirve una sola vez. Si no lo pediste, ignora este correo: tu contraseña no cambia.",
		}),
		log: user.companyId != null ? { type: "password_reset", companyId: user.companyId, userId: user.id } : undefined,
	});
}

/** Correo con el enlace para verificar el correo del usuario (vale 24 horas). */
export async function sendVerificationEmail(user: Recipient): Promise<SendResult> {
	const base = appUrl();
	if (!base) return NO_URL;
	const token = await issueToken(user.id, "verify");
	const url = `${base}/verificar?token=${token}`;
	return sendPlatformEmail({
		to: user.email,
		subject: "Confirma tu correo en CorvusGarage",
		template: AccountEmail({
			preview: "Confirma tu correo para terminar el registro de tu taller",
			title: "Confirma tu correo",
			name: firstName(user.name),
			body: [
				"Gracias por registrar tu taller en CorvusGarage.",
				"Confirma que este correo es tuyo: lo usaremos para coordinar la activación y para recuperar tu contraseña si la olvidas.",
			],
			actionLabel: "Confirmar mi correo",
			actionUrl: url,
			footnote: "El enlace vale por 24 horas. Si no registraste un taller, ignora este correo.",
		}),
		log: user.companyId != null ? { type: "verify_email", companyId: user.companyId, userId: user.id } : undefined,
	});
}
