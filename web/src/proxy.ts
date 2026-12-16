import { NextResponse, type NextRequest } from "next/server";

import { SESSION_COOKIE, verifySession } from "@/lib/session";

/** Páginas abertas a quem não fez login. Quem já está logado é mandado para o quadro. */
const PUBLIC_PATHS = ["/entrar", "/criar-conta"];

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const loggedIn = await verifySession(request.cookies.get(SESSION_COOKIE)?.value);

  if (!loggedIn && !isPublic) {
    const url = new URL("/entrar", request.url);
    if (pathname !== "/") url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  if (loggedIn && isPublic) {
    return NextResponse.redirect(new URL("/quadro", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Tudo menos a API (atendida pelo Go), arquivos do Next e arquivos estáticos.
  matcher: ["/((?!api/|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
