import { test } from "node:test";
import assert from "node:assert/strict";
import {
  week,
  termFor,
  adjust,
  mergeCourses,
  schedule,
  weeks,
  initial,
  assistantTools,
} from "../src/campus.js";
import { ics } from "../src/ics.js";
import { table } from "../src/imports.js";
import { route, parseNotice, platforms } from "../src/adapters.js";
import { reminders } from "../src/reminders.js";
const c = {
  id: "1",
  name: "电路",
  term: "2026-08-31",
  day: 5,
  weeks: "1-19单",
  start: "14:00",
  end: "15:35",
  room: "文德楼",
};
test("校历与跨年周次", () => {
  assert.equal(week("2026-12-25", termFor("2026-12-25")), 17);
  assert.equal(week("2027-01-11", termFor("2027-01-11")), 20);
  assert.equal(week("2027-02-22", termFor("2027-02-22")), 1);
});
test("单双周、范围及错误周次", () => {
  assert.deepEqual(weeks("第1-8周（双）"), [2, 4, 6, 8]);
  assert.deepEqual(weeks("1,3,5-7"), [1, 3, 5, 6, 7]);
  assert.throws(() => weeks("2-1"));
  assert.throws(() => weeks("31"));
});
test("按实际课次调课、停课及重复导入", () => {
  let a = schedule([c]);
  assert.equal(a.length, 10);
  assert.equal(a[8].on, "2026-12-25");
  let changed = adjust([c], a[8], {
    date: "2026-12-26",
    room: "301",
    start: "16:00",
    end: "17:00",
  });
  assert.equal(schedule(changed)[8].on, "2026-12-26");
  assert.equal(schedule(adjust([c], a[8])).length, 9);
  assert.equal(mergeCourses([c], [c]).length, 0);
  assert.equal(mergeCourses([], [c, c]).length, 1);
});
test("Excel 课程行归一化与缺失表头校验", () => {
  let items = table(
    [
      ["课程名称", "星期", "开始时间", "结束时间", "周次", "教师", "地点"],
      ["数学", "星期日", 1 / 3, "9:35", "1-18双", "王老师", "101"],
    ],
    c.term,
  );
  assert.equal(items[0].start, "08:00");
  assert.equal(items[0].day, 7);
  assert.equal(schedule(items).length, 9);
  assert.throws(() => table([["科目"]], c.term));
});
const calendar = (extra) =>
  [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "BEGIN:VEVENT",
    "UID:test-course",
    "DTSTART;TZID=Asia/Shanghai:20261201T080000",
    "DTEND;TZID=Asia/Shanghai:20261201T093000",
    "SUMMARY:电路",
    "LOCATION:文德楼",
    extra,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
test("ICS 周期、例外、时间与地点", async () => {
  const list = await ics(
    calendar(
      "RRULE:FREQ=WEEKLY;COUNT=3\r\nEXDATE;TZID=Asia/Shanghai:20261208T080000",
    ),
  );
  assert.deepEqual(
    list.map((x) => x.date),
    ["2026-12-01", "2026-12-15"],
  );
  assert.equal(list[0].room, "文德楼");
  assert.equal(list[0].start, "08:00");
});
test("拒绝超高频周期", async () =>
  assert.rejects(ics(calendar("RRULE:FREQ=SECONDLY"))));
test("扫码服务域名与边界", () => {
  for (let [k, p] of Object.entries(platforms))
    assert.equal(route("https://" + p.hosts[0] + "/").platform, k);
  assert.equal(route("https://h5.7mate.cn/").platform, "bike");
  assert.equal(route("https://foo7mate.cn/").platform, undefined);
  assert.equal(route("https://chaoxing.com.example.org/").platform, undefined);
  assert.ok(route("https://chaoxing.com@evil.test/").blocked);
  for (let value of [
    "javascript:alert(0)",
    "data:text/html,hi",
    "intent://bad",
    "http://unsafe.test",
  ])
    assert.ok(route(value).blocked);
  assert.throws(() => route(" "));
});
test("快递取件通知和单号", () => {
  let x = parseNotice(
    "【中通快递】您的包裹已到东苑菜鸟驿站，取件码：3-8-205，请及时取件",
  );
  assert.equal(x.status, "待取件");
  assert.equal(x.address, "东苑菜鸟驿站");
  assert.equal(x.code, "3-8-205");
  assert.equal(route("SF12345678900").parcel.status, "运输中");
  assert.equal(parseNotice("圆通 本人已签收").status, "已签收");
});
test("提醒排序与已签收过滤", () => {
  let state = {
    ...initial(),
    lead: 15,
    parcels: [
      { status: "已签收", remind: 900 },
      { status: "待取件", remind: 1000 },
    ],
    tasks: [{ at: 500, kind: "洗衣" }],
  };
  let list = reminders(state, schedule([c]));
  assert.equal(list.length, 12);
  assert.equal(list[0].label, "洗衣提醒");
  assert.equal(list[2].at, schedule([c])[0].at - 15 * 60000);
});
test("只读工具与扫码交互请求", () => {
  let api = assistantTools(
    { ...initial(), courses: [c], parcels: [{ status: "待取件" }] },
    0,
  );
  assert.equal(api.nextCourse().name, "电路");
  assert.equal(api.pickupCount(), 1);
  assert.equal(api.scanBike().requiresGesture, true);
});
