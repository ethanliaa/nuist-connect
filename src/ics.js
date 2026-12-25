import ICAL from "ical.js";
import { id, time, dateKey } from "./campus.js";
export async function ics(text) {
  const root = new ICAL.Component(ICAL.parse(text));
  const events = root.getAllSubcomponents("vevent");
  if (events.length > 1200) throw Error("请只导入一个学期的课表");
  if (!events.length) throw Error("日历里没有课程");
  let out = [];
  for (const comp of events) {
    let ev = new ICAL.Event(comp, {
      exceptions: events.filter(
        (e) =>
          e.hasProperty("recurrence-id") &&
          e.getFirstPropertyValue("uid") === comp.getFirstPropertyValue("uid"),
      ),
    });
    if (
      ev.isRecurrenceException() ||
      comp.getFirstPropertyValue("status") === "CANCELLED"
    )
      continue;
    if (ev.startDate.isDate) throw Error("请移除全天事件后再导入");
    for (let k of ["dtstart", "dtend"]) {
      let tz = comp.getFirstProperty(k)?.getParameter("tzid");
      if (
        tz &&
        ![
          "Asia/Shanghai",
          "Asia/Chongqing",
          "China Standard Time",
          "UTC",
        ].includes(tz)
      )
        throw Error("请导出中国标准时间或 UTC 的日历");
    }
    for (let item of comp.getAllProperties("rrule"))
      if (
        !["WEEKLY", "DAILY"].includes(item.getFirstValue().freq) ||
        item.getFirstValue().interval < 1
      )
        throw Error("仅支持每天或每周重复的课程");
    let iter = ev.iterator(),
      next;
    while ((next = iter.next())) {
      let details = ev.getOccurrenceDetails(next);
      if (
        details.item.component.getFirstPropertyValue("status") === "CANCELLED"
      )
        continue;
      let a = details.startDate.toJSDate(),
        b = details.endDate.toJSDate();
      if (!isFinite(+a) || dateKey(a) !== dateKey(b) || time(a) >= time(b))
        throw Error("课程需要在同一天内结束，请检查起止时间");
      out.push({
        id: id(),
        name: details.item.summary || "未命名课程",
        room: details.item.location || "",
        teacher:
          details.item.component.getFirstPropertyValue("x-teacher") || "",
        date: dateKey(a),
        start: time(a),
        end: time(b),
      });
      if (out.length > 1200)
        throw Error("请导出有结束日期的单学期课表（最多 1200 节）");
    }
  }
  return out;
}
