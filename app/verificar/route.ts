import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { verifyEmailToken } from "@/lib/auth/tokens";

/**
 * Enlace del correo de verificación: `/verificar?token=…`. Marca el correo
 * como verificado y lleva a /activacion (con sesión) o al login.
 */
export async function GET(request: NextRequest) {
	const ok = await verifyEmailToken(request.nextUrl.searchParams.get("token"));
	const user = await getCurrentUser();
	const target = new URL(user ? "/activacion" : "/login", request.url);
	if (user) target.searchParams.set("correo", ok ? "verificado" : "invalido");
	else target.searchParams.set("aviso", ok ? "correo-verificado" : "enlace-invalido");
	const response = NextResponse.redirect(target);
	response.headers.set("Referrer-Policy", "no-referrer");
	return response;
}
