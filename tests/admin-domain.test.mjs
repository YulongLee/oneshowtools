import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

const local = "http://localhost";
const site = "https://oneshowtools.com";
const admin = "https://admin.oneshowtools.com";
const sessionPath = "/api/admin/v1/session";

test("the dedicated admin host isolates the console without moving public authentication", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "oneshowtools-admin-host-"));
  const owner = "owner@example.com";
  const customer = "customer@example.com";
  const password = randomUUID();
  Object.assign(process.env, {
    DATA_DIR: dir, APP_URL: local, ADMIN_EMAILS: owner, ADMIN_MFA_ENFORCED: "false",
    ADMIN_MFA_ENCRYPTION_KEY: randomUUID(), REGISTRATION_ENABLED: "true",
    ALLOW_DEV_EMAIL_DELIVERY: "true", SMS_AUTH_ENABLED: "false", DURABLE_WORKER_ENABLED: "false",
  });
  delete process.env.ADMIN_URL;
  const { handleApi } = await import("../server/api.mjs");
  const { db } = await import("../server/database.mjs");
  t.after(async () => {
    db.close();
    await rm(dir, { recursive: true, force: true });
  });

  // Simulate HTTPS requests at the API boundary; no DNS, SMTP or SMS provider is involved.
  const call = (base, path, { cookie, data, origin = base } = {}) => {
    const headers = new Headers({ host: new URL(base).host });
    if (cookie) headers.set("cookie", cookie);
    if (data === undefined) return handleApi(new Request(base + path, { headers }));
    if (origin) headers.set("origin", origin);
    headers.set("content-type", "application/json");
    return handleApi(new Request(base + path, { method: "POST", headers, body: JSON.stringify(data) }));
  };
  const login = async (base, email) => {
    const response = await call(base, "/api/auth/login", { data: { email, password } });
    assert.equal(response.status, 200);
    const header = response.headers.get("set-cookie");
    assert.match(header, /; HttpOnly/i);
    assert.match(header, /; Secure/i);
    assert.doesNotMatch(header, /;\s*Domain=/i);
    return header.split(";")[0];
  };

  for (const email of [owner, customer]) {
    const registration = await call(local, "/api/auth/register", { data: {
      name: "Domain test", email, password, locale: "en", legalAccepted: true,
      termsVersion: "2026-08-24", privacyVersion: "2026-08-24",
    } });
    assert.equal(registration.status, 202);
    const mail = db.prepare("SELECT text FROM email_outbox WHERE recipient = ? AND kind = 'verify'").get(email);
    const link = new URL(mail.text.match(/https?:\/\/\S+/)[0]);
    assert.equal(link.origin, local);
    assert.equal((await call(local, link.pathname + link.search)).status, 302);
  }
  process.env.REGISTRATION_ENABLED = "false";
  process.env.APP_URL = site;
  const publicSession = await login(site, owner);
  assert.equal((await call(site, sessionPath, { cookie: publicSession })).status, 200);

  process.env.ADMIN_URL = admin;
  for (const path of [sessionPath, "/api/admin/overview", "/api/admin/v1/command-center"]) {
    assert.equal((await call(site, path, { cookie: publicSession })).status, 404, path);
  }
  assert.equal((await call(site, "/api/tools")).status, 200);
  assert.equal((await call(admin, sessionPath)).status, 401);
  assert.equal((await call(admin, sessionPath, { cookie: await login(admin, customer) })).status, 403);
  const cookie = await login(admin, owner);
  assert.equal((await call(admin, sessionPath, { cookie: publicSession })).status, 401);
  assert.equal((await call(site, "/api/dashboard", { cookie })).status, 401);
  assert.equal((await call(site, "/api/auth/logout", { cookie, data: {} })).status, 200);
  const session = await call(admin, sessionPath, { cookie });
  assert.equal(session.status, 200);
  assert.deepEqual((await session.json()).roles, ["super_admin"]);
  for (const host of ["oneshowtools.com", "admin.oneshowtools.com.example.org", "admin.oneshowtools.com:8080"]) {
    const mismatched = new Request(admin + sessionPath, { headers: { cookie, host } });
    assert.equal((await handleApi(mismatched)).status, 404, host);
  }
  assert.equal((await call(admin, "/api/admin/v1/command-center?days=7", { cookie })).status, 200);
  const promotion = await call(admin, "/api/admin/v1/promotion/overview", { cookie });
  assert.equal((await promotion.json()).shortLinkBase, site + "/r/");

  for (const path of ["/api/admin/overview", "/api/tools", "/api/dashboard", "/api/auth/session", "/api/auth/verify"]) {
    assert.equal((await call(admin, path, { cookie })).status, 404, path);
  }
  assert.equal((await call(admin, "/api/auth/register", { data: {} })).status, 404);
  // Distinguish an allowed route with no icon configured from the host-level 404.
  const icon = await call(admin, "/api/tools/ai-music-studio/icon?v=1", { cookie });
  assert.equal((await icon.json()).error.code, "TOOL_ICON_NOT_FOUND");
  for (const path of ["/api/auth/sms/send", "/api/auth/sms/verify"]) {
    const response = await call(admin, path, { data: {} });
    assert.equal((await response.json()).error.code, "SMS_AUTH_UNAVAILABLE");
  }

  for (const origin of [site, admin + ".example.org", null]) {
    const response = await call(admin, "/api/auth/logout", { cookie, origin, data: {} });
    assert.equal(response.status, 403);
  }
  const native = new Request(admin + "/api/auth/logout", {
    method: "POST", headers: { host: new URL(admin).host, cookie, "x-oneshow-client": "desktop" },
  });
  assert.equal((await handleApi(native)).status, 403);
  assert.equal((await call(site, "/api/auth/logout", { cookie: publicSession, origin: admin, data: {} })).status, 403);
  const enroll = "/api/admin/v1/mfa/enroll";
  assert.equal((await call(admin, enroll, { cookie, origin: site, data: {} })).status, 403);
  assert.equal((await call(admin, enroll, { cookie, data: {} })).status, 201);
  const logout = await call(admin, "/api/auth/logout", { cookie, data: {} });
  assert.equal(logout.status, 200);
  assert.match(logout.headers.get("set-cookie"), /Max-Age=0/);
  assert.equal((await call(admin, sessionPath, { cookie })).status, 401);
  assert.equal((await call(site, "/api/dashboard", { cookie: publicSession })).status, 200);
});
