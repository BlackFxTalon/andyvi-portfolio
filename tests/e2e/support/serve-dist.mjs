import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, isAbsolute, relative, resolve, sep } from "node:path";

// Serve the artifact directly: no SPA fallback and no root alias for a Pages build.
const [host, port, basePath] = process.argv.slice(2);
const dist = resolve("dist");
const notFound = resolve(dist, "404.html");
const mimeTypes = new Map(Object.entries({
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
}));

async function fileInfo(path) {
  try {
    return await stat(path);
  } catch (error) {
    if (error.code !== "ENOENT" && error.code !== "ENOTDIR") throw error;
  }
}

function send(req, res, file, info, status = 200) {
  res.writeHead(status, {
    "Content-Type": mimeTypes.get(extname(file)) ?? "application/octet-stream",
    "Content-Length": info.size,
  });
  if (req.method === "HEAD") return res.end();
  const stream = createReadStream(file);
  res.once("close", () => stream.destroy());
  stream.on("error", (error) => res.destroy(error));
  stream.pipe(res);
}

if (!basePath?.startsWith("/") || !basePath.endsWith("/")) {
  throw new Error("Expected a base path with leading and trailing slashes");
}
const missingPage = await fileInfo(notFound);
if (!(await fileInfo(resolve(dist, "index.html")))?.isFile() || !missingPage?.isFile()) {
  throw new Error("Expected dist/index.html and dist/404.html from a static Astro build");
}

createServer(async (req, res) => {
  try {
    if (req.method !== "GET" && req.method !== "HEAD") {
      return res.writeHead(405, { Allow: "GET, HEAD" }).end();
    }
    const url = new URL(req.url, `http://${host}:${port}`);
    const pathname = decodeURIComponent(url.pathname);
    if (basePath !== "/" && pathname === basePath.slice(0, -1)) {
      return res.writeHead(301, { Location: basePath + url.search }).end();
    }
    if (!pathname.startsWith(basePath)) return res.writeHead(404).end("Not found");

    let file = resolve(dist, pathname.slice(basePath.length));
    const localPath = relative(dist, file);
    if (localPath === ".." || localPath.startsWith(`..${sep}`) || isAbsolute(localPath)) {
      return res.writeHead(404).end("Not found");
    }
    let info = await fileInfo(file);
    if (info?.isDirectory()) {
      file = resolve(file, "index.html");
      info = await fileInfo(file);
      if (info?.isFile() && !url.pathname.endsWith("/")) {
        return res.writeHead(301, { Location: `${url.pathname}/${url.search}` }).end();
      }
    }
    if (info?.isFile()) return send(req, res, file, info);
    return send(req, res, notFound, missingPage, 404);
  } catch (error) {
    if (!(error instanceof URIError)) console.error(error);
    if (res.headersSent) return res.destroy();
    res.writeHead(error instanceof URIError ? 400 : 500).end();
  }
}).listen(Number(port), host, () => {
  console.log(`Serving dist at http://${host}:${port}${basePath}`);
});
