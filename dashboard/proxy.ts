import { jwtVerify } from "jose";
import { NextResponse, type NextRequest } from "next/server";

const key = new TextEncoder().encode(process.env.SESSION_SECRET);
const isDev = process.env.NODE_ENV !== "production";

function securityHeaders(nonce: string): Record<string, string> {
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self' data:",
    `connect-src 'self'${isDev ? " ws://localhost:* ws://127.0.0.1:*" : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");

  return {
    "Content-Security-Policy": csp,
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Cross-Origin-Opener-Policy": "same-origin",
    ...(isDev ? {} : { "Strict-Transport-Security": "max-age=31536000; includeSubDomains" }),
  };
}

export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const headers = securityHeaders(nonce);
  const apply = (res: NextResponse) => {
    for (const [k, v] of Object.entries(headers)) res.headers.set(k, v);
    return res;
  };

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
  if (!valid && !onLogin) return apply(NextResponse.redirect(new URL("/login", request.url)));

  // Next.js reads the nonce from the request's CSP header and applies it to its own scripts
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", headers["Content-Security-Policy"]);
  return apply(NextResponse.next({ request: { headers: requestHeaders } }));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};