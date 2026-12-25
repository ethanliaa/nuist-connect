import { api } from "./provider.mjs";
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};
const port = Number(process.env.CONNECT_PORT || 18329);
let last = Date.now();
const server = http.createServer(async (req, res) => {
  try {
    if (
      req.headers.host !== "127.0.0.1:" + port ||
      !/^\/[a-z0-9/_.-]*$/i.test(req.url) ||
      req.url.includes("..") ||
      req.url.startsWith("//")
    )
      throw Error();
    if (req.url.startsWith("/api/")) {
      last = Date.now();
      return await api(req, res, port);
    }
    const f = req.url === "/" ? "/index.html" : req.url;
    let data = await readFile(new URL("./dist" + f, import.meta.url));
    res.writeHead(200, {
      "Content-Type": types[extname(f)],
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(data);
    last = Date.now();
  } catch {
    res.writeHead(404);
    res.end();
  }
});
server.listen(port, "127.0.0.1");
setInterval(() => {
  if (Date.now() - last > 3600000) server.close(() => process.exit());
}, 60000).unref();
