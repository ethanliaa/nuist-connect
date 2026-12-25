import { collect, dateKey, id, pad, time, weeks } from "./campus.js";
function clock(v) {
  if (v instanceof Date)
    return pad(v.getUTCHours()) + ":" + pad(v.getUTCMinutes());
  if (typeof v === "number" && v >= 0 && v < 1) {
    let n = Math.round(1440 * v);
    return pad(Math.floor(n / 60)) + ":" + pad(n % 60);
  }
  let m = /^([01]?\d|2[0-3])[:：]([0-5]\d)(?::00)?$/.exec(String(v).trim());
  if (!m) throw Error("时间需为 08:00 这样的格式");
  return pad(m[1]) + ":" + m[2];
}
export function table(rows, term) {
  let i = rows.findIndex((row) =>
    row.some((v) => /^(课程名称|课程名|课程)$/.test(String(v).trim())),
  );
  if (i < 0) throw Error("未找到课程名表头，请用模板整理为一行一门课");
  let headers = rows[i].map((v) => String(v).trim());
  return collect(rows.slice(i + 1), (row, n) => {
    if (row.every((x) => !x)) return [];
    let val = (...names) =>
      row[headers.findIndex((h) => names.includes(h))] ?? "";
    try {
      let name = String(val("课程名称", "课程名", "课程")).trim();
      let d = String(val("星期", "星期几", "上课星期"))
        .trim()
        .replace(/^(星期|周|礼拜)/, "")
        .replace("天", "日");
      let day = Number(d) || " 一二三四五六日".indexOf(d);
      if (!name || !Number.isInteger(day) || day < 1 || day > 7)
        throw Error("请检查课程名与星期");
      let start = clock(val("开始时间", "开始", "上课时间")),
        end = clock(val("结束时间", "结束", "下课时间"));
      if (start >= end) throw Error("结束时间须晚于开始时间");
      let w = String(val("周次", "上课周次", "周数") || "1-16");
      weeks(w);
      return [
        {
          id: id(),
          term,
          name,
          day,
          start,
          end,
          weeks: w,
          room: String(val("地点", "教室", "上课地点")),
          teacher: String(val("教师", "教师姓名", "任课教师", "老师")),
        },
      ];
    } catch (e) {
      throw Error("第 " + (n + i + 2) + " 行 · " + e.message);
    }
  });
}
export async function readCourses(file, term) {
  if (file.size > 2 * 1024 * 1024) throw Error("文件需在 2 MB 以内");
  if (/\.ics$/i.test(file.name)) {
    const source = await file.text();
    return new Promise((ok, fail) => {
      let worker = new Worker(
        new URL("./calendar.worker.js", import.meta.url),
        { type: "module" },
      );
      let timer = setTimeout(() => {
        worker.terminate();
        fail(Error("日历解析超时，请精简重复日程"));
      }, 9000);
      function end() {
        clearTimeout(timer);
        worker.terminate();
      }
      worker.onmessage = (e) => {
        end();
        if (e.data.error) fail(Error(e.data.error));
        else ok(e.data.items);
      };
      worker.onerror = () => {
        end();
        fail(Error("无法解析此日历文件"));
      };
      worker.postMessage(source);
    });
  }
  if (!/\.xlsx$/i.test(file.name)) throw Error("请将 Excel 另存为 .xlsx 格式");
  const [{ default: read }, { unzipSync }] = await Promise.all([
    import("read-excel-file"),
    import("fflate"),
  ]);
  let total = 0;
  unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (f) => {
      total += f.originalSize;
      if (total > 12e6) throw Error("工作簿过大，请只保留课表");
      return false;
    },
  });
  return table(await read(file), term);
}
