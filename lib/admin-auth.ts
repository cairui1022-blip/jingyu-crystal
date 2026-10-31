import { validAdminSession } from "@/lib/admin-session";

// The hosting platform (chatgpt.site) signs users in and injects the identity
// header itself, so on platform hosts the header is trustworthy. On this
// Worker's own domains (chaoyuan.icu, workers.dev) no platform stands in
// front, so a client-supplied identity header is a forgery and is ignored —
// previously one curl header took over the whole admin API. Cloudflare
// enforces Host/zone matching at the edge, so the host cannot be spoofed to
// impersonate a platform domain.
const PLATFORM_HOST_SUFFIX = ".chatgpt.site";

export function isPlatformHost(host: string | null | undefined): boolean {
  return typeof host === "string" && host.endsWith(PLATFORM_HOST_SUFFIX);
}

export async function editorEmail(request: Request): Promise<string | null> {
  const host = new URL(request.url).hostname;
  const local = host === "localhost" || host === "127.0.0.1" || host === "[::1]";
  const email = request.headers.get("oai-authenticated-user-email");
  if (email && isPlatformHost(host)) {
    let allowlist = "";
    try {
      const { env } = await import("cloudflare:workers");
      allowlist = String((env as Record<string, unknown>).ADMIN_EMAILS || process.env.ADMIN_EMAILS || "");
    } catch { allowlist = process.env.ADMIN_EMAILS || ""; }
    const editors = allowlist.split(",").map(value => value.trim().toLowerCase()).filter(Boolean);
    // An empty allowlist means "no extra restriction": trust the platform-
    // sanitized identity instead of locking every editor out of the admin API.
    return editors.length === 0 || editors.includes(email.toLowerCase()) ? email : null;
  }
  // Cloudflare Access (zero-trust) injects this header when enabled on the route.
  const accessEmail = request.headers.get("cf-access-authenticated-user-email");
  if (accessEmail) return accessEmail;
  // Standalone deployments (e.g. Cloudflare Workers) use the password-gate cookie.
  if (await validAdminSession(request)) return "admin@jingyu.local";
  return local ? "local-preview" : null;
}

export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return (!origin || origin === new URL(request.url).origin) && request.headers.get("sec-fetch-site") !== "cross-site";
}
