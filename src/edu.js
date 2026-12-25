// 南信大教务系统一键导入：独立教务窗口内注入适配脚本，桥接回传课程。
import { id } from "./campus.js";

// 金智教务节次 → 本机作息（jc.do 不可用时的兜底，已由官方脚本确认）。
export const DEFAULT_TIME_SLOTS = [
  { number: 1, start: "08:00", end: "08:45" },
  { number: 2, start: "08:55", end: "09:40" },
  { number: 3, start: "10:10", end: "10:55" },
  { number: 4, start: "11:05", end: "11:50" },
  { number: 5, start: "13:45", end: "14:30" },
  { number: 6, start: "14:40", end: "15:25" },
  { number: 7, start: "15:55", end: "16:40" },
  { number: 8, start: "16:50", end: "17:35" },
  { number: 9, start: "18:45", end: "19:30" },
  { number: 10, start: "19:40", end: "20:25" },
  { number: 11, start: "20:35", end: "21:20" },
  { number: 12, start: "21:25", end: "22:00" },
];

export function clock(value) {
  const m = /(\d{1,2}):(\d{2})/.exec(String(value || "").trim());
  if (!m) return "";
  const h = Number(m[1]), mm = Number(m[2]);
  if (h > 23 || mm > 59) return "";
  return String(h).padStart(2, "0") + ":" + String(mm).padStart(2, "0");
}

function slotTime(number, slots, key) {
  const hit = (slots || []).find((s) => Number(s.number) === Number(number));
  return clock(hit?.[key]);
}

// 把脚本回传的拾光式课程（day/startSection/endSection/weeks[]）转成本机课程记录。
// 每条必须带 term（学期第一周周一日期），否则 campus.datesFor 无法展开具体日期。
export function parseEduCourses(list, slots = DEFAULT_TIME_SLOTS, term = "") {
  if (!term) throw Error("缺少学期起始日期");
  const out = [];
  for (const raw of list || []) {
    const day = Number(raw.day);
    const startSection = Number(raw.startSection);
    const endSection = Number(raw.endSection);
    const weekList = Array.isArray(raw.weeks) ? raw.weeks.map(Number) : [];
    if (!raw.name || day < 1 || day > 7 || !startSection || !endSection) continue;
    if (endSection < startSection || !weekList.length) continue;
    const start = slotTime(startSection, slots, "startTime") ||
      clock(raw.start || "") || slotTime(startSection, DEFAULT_TIME_SLOTS, "start");
    const end = slotTime(endSection, slots, "endTime") ||
      clock(raw.end || "") || slotTime(endSection, DEFAULT_TIME_SLOTS, "end");
    if (!start || !end || start >= end) continue;
    const weeksExpr = weeksToExpr(weekList);
    out.push({
      id: id(),
      term,
      name: String(raw.name).trim(),
      teacher: String(raw.teacher || "").trim(),
      room: String(raw.position || "").trim(),
      day,
      start,
      end,
      weeks: weeksExpr,
    });
  }
  return out;
}

// 本机 weeks() 的单/双周标记作用于整串，所以只有整体纯单或纯双时才加后缀，
// 其余零散周次全部展开为逗号枚举，保证 100% 精确还原。
export function weeksToExpr(weekList) {
  const set = [...new Set(weekList)].filter((n) => Number.isInteger(n) && n >= 1 && n <= 30).sort((a, b) => a - b);
  if (!set.length) return "1-16";
  const min = set[0], max = set[set.length - 1];
  if (set.length === max - min + 1) return min === max ? `${min}` : `${min}-${max}`;
  const odd = set.every((n) => n % 2 === 1);
  const even = set.every((n) => n % 2 === 0);
  if (odd && set.length === (max - min) / 2 + 1) return `${min}-${max}单`;
  if (even && set.length === (max - min) / 2 + 1) return `${min}-${max}双`;
  // 混合单双时把每段连续或同奇偶区间合并，或直接枚举（枚举最稳妥）。
  return set.join(",");
}

// 供前端判断：是否处于原生 Android 壳（存在教务桥）。
export const hasEduBridge = () => !!window.Connect?.eduStart;
