import { createReadStream, existsSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve } from "node:path";
import { Readable } from "node:stream";
import { handleApi, toolIsAccessible } from "./api.mjs";
import { adminOrigin, isAdminPath, matchesAdminHost } from "./admin-domain.mjs";
import { requestedByteRange } from "./byte-range.mjs";
import { handlePromotionRedirect } from "./promotion-center.mjs";
import { getServerConfig, validateServerConfig } from "./config.mjs";
import { startWorker, stopWorker } from "./jobs.mjs";
import { db } from "./database.mjs";
import { listPublicToolManuals } from "./tool-manuals.mjs";
import { injectSeoDocument, pageSeo, seoDiscovery } from "../shared/public-seo.mjs";

const projectRoot = resolve(import.meta.dirname, "..");
const clientRoot = resolve(projectRoot, "dist/client");
const port = Number(process.env.API_PORT || process.env.PORT || 8787);
const host = process.env.API_HOST || "0.0.0.0";
const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".mp3": "audio/mpeg",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
};

const startupConfig = getServerConfig(process.env.APP_URL || `http://${host}:${port}`);
const consoleOrigin = adminOrigin();
const reservedAdminHost = "admin." + new URL(startupConfig.appUrl).hostname.replace(/^www\./, "");
const startupConfigurationErrors = validateServerConfig(startupConfig);
if (startupConfigurationErrors.length) {
  console.error(`Commercial capabilities disabled: ${startupConfigurationErrors.join(", ")}`);
}

function toRequest(req) {
  const origin = matchesAdminHost(req.headers.host, consoleOrigin)
    ? consoleOrigin : process.env.APP_URL || `http://${req.headers.host || `localhost:${port}`}`;
  const init = {
    method: req.method,
    headers: req.headers,
  };
  if (!["GET", "HEAD"].includes(req.method)) {
    init.body = Readable.toWeb(req);
    init.duplex = "half";
  }
  return new Request(new URL(origin).origin + req.url, init);
}

async function sendResponse(res, response) {
  res.statusCode = response.status;
  response.headers.forEach((value, key) => res.setHeader(key, value));
  if (!response.body) return res.end();
  for await (const chunk of Readable.fromWeb(response.body)) res.write(chunk);
  res.end();
}

function publicToolsForSeo() {
  return db.prepare(`SELECT slug, name_zh AS nameZh, description_zh AS descriptionZh,
    credit_cost AS creditCost, runtime_kind AS runtimeKind, runtime_url AS runtimeUrl
    FROM tools WHERE active = 1 ORDER BY name_zh`).all();
}

async function serveAdmin(req, res) {
  const template = await readFile(resolve(clientRoot, "admin.html"), "utf8");
  const publicOrigin = consoleOrigin ? new URL(startupConfig.appUrl).origin : "/";
  res.writeHead(200, {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "private, no-store",
    "x-robots-tag": "noindex, nofollow",
    "x-content-type-options": "nosniff",
  });
  res.end(req.method === "HEAD" ? undefined : template.replace(
    "</head>", `<meta name="ost-public-origin" content="${publicOrigin}" /></head>`,
  ));
}

async function serveFile(req, res, url, staticOnly = false) {
  const { pathname, searchParams } = url;
  const requested = pathname === "/" ? "/index.html" : pathname;
  const candidate = resolve(clientRoot, `.${requested}`);
  const safe = candidate.startsWith(clientRoot + "/");
  if (staticOnly && (!safe || !/\.(?:js|css|png|jpe?g|gif|svg|webp|avif|ico|woff2?)$/i.test(requested))) return false;
  const target = (staticOnly || (safe && existsSync(candidate))) ? candidate : resolve(clientRoot, "index.html");
  if (!existsSync(target) || !(await stat(target)).isFile()) return false;
  res.statusCode = 200;
  res.setHeader("content-type", mimeTypes[extname(target)] || "application/octet-stream");
  res.setHeader("x-content-type-options", "nosniff");
  if (target === resolve(clientRoot, "index.html")) {
    const html = await readFile(target, "utf8");
    res.setHeader("cache-control", "no-cache, no-store, must-revalidate");
    const tools = publicToolsForSeo();
    const manuals = pathname.startsWith("/help/") ? listPublicToolManuals() : [];
    const privateView = ["task", "view", "resetToken", "auth"].some((key) => searchParams.has(key));
    const slug = pathname.match(/^\/tools\/([a-z0-9-]+)\/?$/)?.[1];
    const adminPreview = Boolean(slug && !tools.some((tool) => tool.slug === slug) && toolIsAccessible(slug, toRequest(req)));
    const options = { privateView, adminPreview };
    const page = pageSeo(pathname, tools, manuals, options);
    if (page.redirect && ["GET", "HEAD"].includes(req.method)) {
      res.writeHead(301, { location: page.redirect });
      res.end();
      return true;
    }
    res.statusCode = page.status || 200;
    if (page.noindex) res.setHeader("x-robots-tag", "noindex, follow");
    res.end(req.method === "HEAD" ? undefined : injectSeoDocument(html, pathname, tools, manuals, options));
    return true;
  }
  if (extname(target) === ".mp3") {
    const { size } = await stat(target);
    const range = requestedByteRange(req.headers.range, size);
    res.setHeader("accept-ranges", "bytes");
    if (range === false) {
      res.statusCode = 416;
      res.setHeader("content-range", `bytes */${size}`);
      res.setHeader("content-length", 0);
      res.end();
      return true;
    }
    res.setHeader("content-length", range ? range.end - range.start + 1 : size);
    if (range) {
      res.statusCode = 206;
      res.setHeader("content-range", `bytes ${range.start}-${range.end}/${size}`);
    }
    if (req.method === "HEAD") res.end();
    else createReadStream(target, range || undefined).pipe(res);
    return true;
  }
  createReadStream(target).pipe(res);
  return true;
}

const server = createServer(async (req, res) => {
  try {
    // Accept origin-form request targets only; a URL in the request path or
    // X-Forwarded-Host must never be able to select the administrative origin.
    if (!req.url.startsWith("/") || req.url.startsWith("//") || req.url.includes("\\")) {
      res.writeHead(400);
      return res.end();
    }
    const url = new URL(req.url, "http://localhost");
    const onAdmin = matchesAdminHost(req.headers.host, consoleOrigin);
    // The TLS virtual host can be installed before cutover. Never expose a
    // second copy of the public site on it, even during a rollback.
    if (!onAdmin && req.headers.host?.toLowerCase().split(":")[0] === reservedAdminHost) {
      res.writeHead(503, { "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" });
      return res.end();
    }
    const read = req.method === "GET" || req.method === "HEAD";
    if (onAdmin) res.setHeader("x-robots-tag", "noindex, nofollow");
    if (isAdminPath(url.pathname) || (onAdmin && url.pathname === "/index.html")) {
      if (!read) {
        res.writeHead(405, { allow: "GET, HEAD" });
        return res.end();
      }
      if (consoleOrigin) {
        res.writeHead(302, {
          location: consoleOrigin + "/" + url.search,
          "cache-control": "no-store",
          "x-robots-tag": "noindex, nofollow",
        });
        return res.end();
      }
      return await serveAdmin(req, res);
    }
    if (onAdmin && !url.pathname.startsWith("/api/")) {
      if (read && url.pathname === "/") return await serveAdmin(req, res);
      if (read && url.pathname === "/robots.txt") {
        res.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
        return res.end(req.method === "HEAD" ? undefined : "User-agent: *\nDisallow: /\n");
      }
      if (read && await serveFile(req, res, url, true)) return;
      res.writeHead(404);
      return res.end();
    }
    const promotionMatch = url.pathname.match(/^\/r\/([a-zA-Z0-9_-]+)$/);
    if (promotionMatch && req.method === "GET") {
      return sendResponse(res, handlePromotionRedirect(toRequest(req), promotionMatch[1]));
    }
    if (url.pathname.startsWith("/api/")) {
      return sendResponse(res, await handleApi(toRequest(req)));
    }
    if (["GET", "HEAD"].includes(req.method) && ["/sitemap.xml", "/llms.txt", "/llms-full.txt"].includes(url.pathname)) {
      const discovery = seoDiscovery(url.pathname, publicToolsForSeo(), url.pathname === "/sitemap.xml" ? listPublicToolManuals() : []);
      res.writeHead(200, { "content-type": discovery.type, "cache-control": "public, max-age=60", "x-content-type-options": "nosniff" });
      return res.end(req.method === "HEAD" ? undefined : discovery.body);
    }
    if (!await serveFile(req, res, url)) {
      res.statusCode = 404;
      res.end("Run npm run build before starting the production server.");
    }
  } catch (error) {
    console.error(error);
    res.statusCode = 500;
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ error: { code: "INTERNAL_ERROR" } }));
  }
});

server.listen(port, host, () => {
  startWorker();
  console.log(`OneShowTools API listening on http://${host}:${server.address().port}`);
});

for (const signal of ["SIGTERM", "SIGINT"]) {
  process.once(signal, () => {
    stopWorker();
    server.close(() => process.exit(0));
  });
}
