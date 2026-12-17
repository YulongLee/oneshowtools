import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";
import { adminOrigin, matchesAdminHost } from "../server/admin-domain.mjs";

const root = resolve(import.meta.dirname, "..");
const site = "oneshowtools.com";
const admin = "admin." + site;
const origin = "https://" + admin;

test("admin origin must be a dedicated HTTPS sibling or local development host", () => {
  const config = (ADMIN_URL, APP_URL = "https://" + site) => adminOrigin({ APP_URL, ADMIN_URL });
  assert.equal(config(""), null);
  assert.equal(config(origin + "/", "https://www." + site), origin);
  assert.equal(config("http://admin.localhost:5010", "http://localhost:5010"), "http://admin.localhost:5010");
  for (const invalid of ["https://" + site, "http://" + admin, origin + ".example.org", origin + "/admin",
    origin + "?x=1", origin + "#abc", "https://user@" + admin]) assert.throws(() => config(invalid));
  assert.equal(matchesAdminHost(admin.toUpperCase() + ":443", origin), true);
  assert.equal(matchesAdminHost(admin + ":9443", origin), false);
  assert.equal(matchesAdminHost(admin + ".example.org", origin), false);
});

// Exercise the real HTTP adapter behind a simulated reverse proxy, without
// requiring DNS, a public listener, TLS keys, or production login credentials.
async function start(t, split) {
  const dir = await mkdtemp(join(tmpdir(), "ost-vhost-"));
  const child = spawn(process.execPath, ["server/index.mjs"], {
    cwd: root,
    env: { PATH: process.env.PATH, DATA_DIR: dir, APP_URL: "https://" + site,
      ADMIN_URL: split ? origin : "", API_HOST: "127.0.0.1", API_PORT: "0", DURABLE_WORKER_ENABLED: "false" },
  });
  t.after(async () => {
    if (child.exitCode == null && !child.signalCode) {
      const done = once(child, "exit");
      child.kill("SIGTERM");
      await done;
    }
    await rm(dir, { recursive: true, force: true });
  });
  let log = "";
  let port;
  for await (const data of child.stdout) {
    log += data;
    port = log.match(/listening on http:\/\/127\.0\.0\.1:(\d+)/)?.[1];
    if (port) break;
  }
  assert.ok(port, "local production server did not start");
  return (host, path, method = "GET") => new Promise((accept, reject) => {
    const req = request({ hostname: "127.0.0.1", port, method, path, agent: false,
      headers: { host, "x-forwarded-host": host === admin ? site : admin } }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => { body += chunk; });
      res.on("end", () => accept({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on("error", reject);
    req.end();
  });
}

test("before DNS cutover /admin stays available and the reserved host stays closed", { timeout: 15000 }, async (t) => {
  const get = await start(t, false);
  const login = await get(site, "/admin");
  assert.equal(login.status, 200);
  assert.match(login.body, /管理后台 · OneShowTools/);
  assert.equal((await get(site, "/api/admin/v1/session")).status, 401);
  assert.equal((await get(admin, "/")).status, 503);
  assert.equal((await get(admin, "/api/auth/login", "POST")).status, 503);
});

test("production proxy routes the console, redirects bookmarks and never falls back to the public SPA", { timeout: 15000 }, async (t) => {
  const get = await start(t, true);
  for (const path of ["/admin", "/admin/", "/admin.html", "/admin/users"]) {
    const old = await get(site, path + "?tab=users", "HEAD");
    assert.equal(old.status, 302);
    assert.equal(old.headers.location, origin + "/?tab=users");
    assert.equal(old.headers["cache-control"], "no-store");
  }
  assert.equal((await get(site, "/admin", "POST")).status, 405);
  assert.equal((await get(site, "/api/admin/v1/session")).status, 404);
  assert.equal((await get(site, "/api/health")).status, 200);
  assert.equal((await get(site, "/")).status, 200);
  const login = await get(admin, "/");
  assert.equal(login.status, 200);
  assert.match(login.headers["x-robots-tag"], /noindex/);
  assert.match(login.headers["cache-control"], /no-store/);
  assert.match(login.body, /ost-public-origin" content="https:\/\/oneshowtools\.com"/);
  assert.doesNotMatch(login.body, /rel="canonical"|ld\+json/);
  const script = login.body.match(/src="(\/assets\/admin-[^"]+\.js)"/)[1];
  assert.match((await get(admin, script)).headers["content-type"], /javascript/);
  assert.match((await get(admin, "/robots.txt")).body, /Disallow: \//);
  assert.equal((await get(admin, "/api/admin/v1/session")).status, 401);
  assert.equal((await get(admin, "//oneshowtools.com/api/tools")).status, 400);
  for (const path of ["/sitemap.xml", "/llms.txt", "/tools/test", "/r/foo", "/api/tools", "/assets/missing.js"]) {
    assert.equal((await get(admin, path)).status, 404, path);
  }
});

test("the optional Nginx host uses its own certificate, challenge path and renewal hook", async () => {
  const read = (name) => readFile(join(root, "deploy/nginx", name), "utf8");
  const http = await read("oneshowtools_admin_http.conf");
  const tls = await read("oneshowtools_admin.conf");
  assert.ok(http.includes("server_name " + admin + ";"));
  assert.ok(http.includes("/.well-known/acme-challenge/"));
  assert.ok(http.includes("return 308 " + origin + "$request_uri;"));
  assert.ok(tls.includes("ssl_certificate /etc/letsencrypt/live/" + admin + "/fullchain.pem;"));
  assert.ok(tls.includes("proxy_set_header Host $host;"));
  assert.ok((await read("reload-after-certbot-renewal.sh")).includes("/sites-enabled/oneshowtools_admin.conf"));
});
