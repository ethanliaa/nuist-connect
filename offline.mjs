import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const files = readdirSync("dist", { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && f.name !== "sw.js")
  .map((f) =>
    ("/" + f.parentPath.slice(4) + "/" + f.name)
      .replaceAll("\\", "/")
      .replace(/^\/+/, "/"),
  );
let hash = createHash("sha256");
files.forEach((f) => hash.update(readFileSync("dist" + f)));
writeFileSync(
  "dist/sw.js",
  `
const name='connect-'+${JSON.stringify(hash.digest("hex").slice(0, 14))}
const files=${JSON.stringify([...files, "/"])}
self.addEventListener('install',e=>e.waitUntil(caches.open(name).then(c=>c.addAll(files)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('connect-')&&k!==name).map(k=>caches.delete(k)))).then(()=>clients.claim())))
self.addEventListener('fetch',e=>{if(!new URL(e.request.url).pathname.startsWith("/api/")&&e.request.method==='GET'&&new URL(e.request.url).origin===location.origin)e.respondWith(caches.open(name).then(async c=>await c.match(e.request)||fetch(e.request)))})
`,
);
