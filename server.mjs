import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const argv = process.argv.slice(2);
const argValue = (name, alias) => {
  const index = argv.findIndex((arg) => arg === name || arg === alias);
  return index >= 0 ? argv[index + 1] : undefined;
};
const port = Number(argValue("--port", "-p") || process.env.PORT || 4173);
const host = argValue("--host", "-h") || process.env.HOST || "127.0.0.1";
const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

createServer((request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, `http://${request.headers.host}`).pathname);
    const requested = pathname === "/" ? "/index.html" : pathname;
    const filePath = resolve(root, `.${requested}`);
    if (!filePath.toLowerCase().startsWith(root.toLowerCase()) || !statSync(filePath).isFile()) {
      throw new Error("not found");
    }
    response.writeHead(200, {
      "Content-Type": contentTypes[extname(filePath)] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
    createReadStream(filePath).pipe(response);
  } catch {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("404 — 航线中没有这个资源");
  }
}).listen(port, host, () => {
  console.log(`AL-BID playground: http://${host}:${port}`);
});
