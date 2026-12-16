import { jwtVerify } from "jose";

/** Mesmo nome de cookie usado pela API em Go (api/internal/httpapi/session.go). */
export const SESSION_COOKIE = "trampos_session";

const secret = process.env.JWT_SECRET ? new TextEncoder().encode(process.env.JWT_SECRET) : null;

/**
 * Confere a assinatura e a validade do JWT no servidor do Next.js.
 * Serve só para decidir redirecionamentos: quem autoriza de fato cada
 * requisição de dados é a API em Go.
 */
export async function verifySession(token: string | undefined): Promise<boolean> {
  if (!token || !secret) return false;
  try {
    await jwtVerify(token, secret, { issuer: "trampos", algorithms: ["HS256"] });
    return true;
  } catch {
    return false;
  }
}
