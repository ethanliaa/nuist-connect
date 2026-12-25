import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

import { parseCalendar } from "./src/api-model.js";
const run = promisify(execFile);
let calendarPromise,
  calendarTime = 0;
async function school() {
  if (!calendarPromise || Date.now() - calendarTime > 3600000) {
    calendarTime = Date.now();
    calendarPromise = run(
      process.platform === "win32" ? "python" : "python3",
      [fileURLToPath(new URL("./calendar.py", import.meta.url))],
      { timeout: 28000, windowsHide: true },
    )
      .then(({ stdout }) => parseCalendar(JSON.parse(stdout)))
      .catch(() => {
        calendarPromise = null;
        throw Error("南信大校历暂不可用，已保留原设置");
      });
  }
  return calendarPromise;
}
let carrierFile;
export async function api(req, res, port) {
  const reply = (status, body) => {
    res.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(JSON.stringify(body));
  };
  try {
    if (req.method === "GET" && req.url === "/api/calendar")
      return reply(200, await school());
    if (req.method === "GET" && req.url === "/api/carriers") {
      if (!carrierFile || Date.now() - carrierFile.at > 86400000) {
        const resp = await fetch(
          "https://api.kuaidi100.com/manager/openapi/download/kdbm.do",
          { signal: AbortSignal.timeout(10000), redirect: "error" },
        );
        if (!resp.ok) throw Error("承运商目录下载失败");
        const data = Buffer.from(await resp.arrayBuffer());
        if (data.length > 2e6 || data.toString("ascii", 0, 2) !== "PK")
          throw Error("承运商表格式异常");
        carrierFile = { at: Date.now(), data };
      }
      res.writeHead(200, {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Cache-Control": "no-store",
        "X-Synced-At": String(carrierFile.at),
      });
      return res.end(carrierFile.data);
    }
    return reply(404, { error: "未找到服务" });
  } catch (e) {
    return reply(502, {
      error: /^[\u4e00-\u9fff]/.test(e.message)
        ? e.message
        : "暂时无法连接服务，请稍后再试",
    });
  }
}
