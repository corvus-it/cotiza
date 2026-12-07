import { Body, Button, Container, Head, Heading, Hr, Html, Link, Preview, Text } from "react-email";

/*
 * Correos de la cuenta enviados por la plataforma (no por un taller):
 * recuperar contraseña y verificar correo. Estilos en línea, como el del
 * presupuesto.
 */

export type AccountEmailProps = {
	preview: string;
	title: string;
	name: string;
	/** Párrafos antes del botón. */
	body: string[];
	actionLabel: string;
	actionUrl: string;
	/** Aviso final (vigencia del enlace, qué hacer si no lo pediste). */
	footnote: string;
};

const INK = "#1f2328";
const MUTED = "#656d76";
const LINE = "#d0d7de";
const SOFT = "#f6f8fa";
const ACCENT = "#2364c4";

const font = "-apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

export function AccountEmail({ preview, title, name, body, actionLabel, actionUrl, footnote }: AccountEmailProps) {
	return (
		<Html lang="es">
			<Head />
			<Preview>{preview}</Preview>
			<Body style={{ backgroundColor: SOFT, fontFamily: font, color: INK, margin: 0, padding: "24px 0" }}>
				<Container
					style={{
						backgroundColor: "#ffffff",
						border: `1px solid ${LINE}`,
						borderRadius: 6,
						maxWidth: 520,
						padding: "28px 32px",
					}}
				>
					<Text style={{ fontSize: 13, color: MUTED, margin: "0 0 12px", fontWeight: 600 }}>CorvusGarage</Text>
					<Heading as="h1" style={{ fontSize: 20, margin: "0 0 16px", color: INK }}>
						{title}
					</Heading>
					<Text style={{ fontSize: 15, lineHeight: "22px" }}>Hola {name}:</Text>
					{body.map((paragraph) => (
						<Text key={paragraph} style={{ fontSize: 15, lineHeight: "22px" }}>
							{paragraph}
						</Text>
					))}
					<Button
						href={actionUrl}
						style={{
							backgroundColor: ACCENT,
							color: "#ffffff",
							borderRadius: 6,
							padding: "12px 20px",
							fontSize: 15,
							fontWeight: 600,
							textDecoration: "none",
							display: "inline-block",
							margin: "8px 0 16px",
						}}
					>
						{actionLabel}
					</Button>
					<Text style={{ fontSize: 13, color: MUTED, lineHeight: "19px" }}>
						Si el botón no funciona, copia este enlace en tu navegador:
						<br />
						<Link href={actionUrl} style={{ color: ACCENT, wordBreak: "break-all" }}>
							{actionUrl}
						</Link>
					</Text>
					<Hr style={{ borderColor: LINE, margin: "24px 0 12px" }} />
					<Text style={{ fontSize: 12, color: MUTED, margin: 0, lineHeight: "18px" }}>{footnote}</Text>
				</Container>
			</Body>
		</Html>
	);
}

/** Datos de ejemplo para `pnpm email:dev`. */
AccountEmail.PreviewProps = {
	preview: "Restablece tu contraseña de CorvusGarage",
	title: "Restablece tu contraseña",
	name: "Ana",
	body: ["Recibimos una solicitud para cambiar la contraseña de tu cuenta."],
	actionLabel: "Elegir una contraseña nueva",
	actionUrl: "http://localhost:3000/recuperar/nueva?token=ejemplo",
	footnote: "El enlace vale por 1 hora. Si no lo pediste, ignora este correo: tu contraseña no cambia.",
} satisfies AccountEmailProps;

export default AccountEmail;
