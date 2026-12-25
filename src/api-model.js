import { dateKey, day } from "./campus.js";
function matches(text, pattern) {
  const results = [];
  let m;
  while ((m = pattern.exec(text))) results.push(m);
  return results;
}
export function parseCalendar(text) {
  const academic = /(\d{4})\s*[-–]\s*(\d{4})学年\s*第一学期/.exec(text);
  if (
    !academic ||
    +academic[2] !== +academic[1] + 1 ||
    !text.includes("第二学期")
  )
    throw Error("校历格式变化，请核对学校原文");
  const rows = [
    ...matches(text, /(\d{1,2})月\s+1st\s+(?:\d+月)?(\d{1,2})(?=\s)/g),
  ];
  if (rows.length !== 2) throw Error("校历不完整");
  const terms = rows.map((r, i) => {
    const d = new Date(+academic[i + 1], +r[1] - 1, +r[2], 12);
    if (
      d.getMonth() + 1 !== +r[1] ||
      d.getDate() !== +r[2] ||
      day(dateKey(d)) !== 1
    )
      throw Error("第一周日期异常");
    return dateKey(d);
  });
  const counts = text
    .split("第一学期")
    .pop()
    .split("第二学期")
    .map((t) =>
      [...matches(t, /\d+月\s+(\d+)(?:st|nd|rd|th)\s+/g)].map((m) =>
        Number(m[1]),
      ),
    );
  if (
    counts.some(
      (a) => a.length < 12 || a.length > 30 || !a.every((w, i) => w === i + 1),
    )
  )
    throw Error("周次不连续");
  return { terms, counts: counts.map((a) => a.length), synced: Date.now() };
}
export function activeTerm(s, cal) {
  if (!cal?.terms) return null;
  let i = cal.terms[1] <= s ? 1 : 0;
  return s >= cal.terms[i]
    ? { start: cal.terms[i], weeks: cal.counts[i] }
    : null;
}
export const common = [
  ["中通快递", "zhongtong"],
  ["圆通速递", "yuantong"],
  ["顺丰速运", "shunfeng"],
  ["申通快递", "shentong"],
  ["韵达快递", "yunda"],
  ["京东物流", "jd"],
  ["邮政快递包裹", "youzhengguonei"],
  ["EMS", "ems"],
  ["极兔速递", "jtexpress"],
  ["德邦快递", "debangkuaidi"],
  ["菜鸟速递", "danniao"],
];
