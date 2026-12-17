// Split hosting is opt-in. APP_URL remains the customer-facing canonical URL,
// including links embedded in email, short links and payment callbacks.
export function adminOrigin(env = process.env) {
  const value = env.ADMIN_URL?.trim();
  if (!value) return null;
  const app = new URL(env.APP_URL);
  const admin = new URL(value);
  const domain = app.hostname.replace(/^www\./, "");
  const local = domain === "localhost" && app.protocol === "http:";
  if (admin.hostname !== "admin." + domain || admin.protocol !== app.protocol ||
      (!local && admin.protocol !== "https:") || admin.username || admin.password ||
      admin.pathname !== "/" || admin.search || admin.hash) {
    throw new Error("ADMIN_URL must be the HTTPS admin subdomain of APP_URL (HTTP allowed on localhost)");
  }
  return admin.origin;
}

export function matchesAdminHost(host, origin) {
  if (!origin || !host) return false;
  const { host: expected, protocol, port } = new URL(origin);
  const actual = host.toLowerCase();
  return actual === expected || (!port && actual === expected + (protocol === "https:" ? ":443" : ":80"));
}

const loginRoutes = new Set([
  "/api/auth/login", "/api/auth/logout", "/api/auth/sms/send", "/api/auth/sms/verify",
]);

export function adminApiAllowed(path, method) {
  return path.startsWith("/api/admin/v1/") ||
    (method === "POST" && loginRoutes.has(path)) ||
    (method === "GET" && /^\/api\/tools\/[a-z0-9-]+\/icon$/.test(path));
}

export function isAdminPath(path) {
  return path === "/admin" || path === "/admin.html" || path.startsWith("/admin/");
}
