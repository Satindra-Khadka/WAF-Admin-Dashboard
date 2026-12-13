import { jwtVerify } from "jose";
import { NextResponse, type NextRequest } from "next/server";

const key = new TextEncoder().encode(process.env.SESSION_SECRET);

export async function proxy(request: NextRequest) {
  const token = request.cookies.get("waf_session")?.value;
  let valid = false;

  if (token) {
    try {
      await jwtVerify(token, key, { algorithms: ["HS256"] });
      valid = true;
    } catch {
      valid = false;
    }
  }

  const onLogin = request.nextUrl.pathname === "/login";
  if (!valid && !onLogin) return NextResponse.redirect(new URL("/login", request.url));
  if (valid && onLogin) return NextResponse.redirect(new URL("/", request.url));
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};