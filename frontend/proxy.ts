import { NextResponse, type NextRequest } from "next/server";
export function proxy(request: NextRequest) {
  const session =
    request.cookies.get("mun_session") ??
    request.cookies.get("__Host-mun_session");
  if (!session) {
    const url = new URL("/login", request.url);
    url.searchParams.set(
      "next",
      request.nextUrl.pathname + request.nextUrl.search,
    );
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}
export const config = {
  matcher: [
    "/dashboard/:path*",
    "/conference/:path*",
    "/lab/:path*",
    "/research/:path*",
    "/settings/:path*",
    "/profile/:path*",
  ],
};
