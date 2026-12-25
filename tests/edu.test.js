import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { parseEduCourses, weeksToExpr, DEFAULT_TIME_SLOTS } from "../src/edu.js";
import { weeks, datesFor, mergeCourses, monday } from "../src/campus.js";

test("教务课程解析：补齐 term、归一化时间并精确展开周次", () => {
  const slots = [
    { number: 1, startTime: "08:00:00", endTime: "08:45:00" },
    { number: 2, startTime: "08:55", endTime: "09:40:00" },
  ];
  const rows = [
    { name: "高等数学A", teacher: "张三/李四", position: "明德楼N101（滨江校区）", day: 1, startSection: 1, endSection: 2, weeks: [1,2,3,5,8,9,10] },
    { name: "大学英语", teacher: "王五", position: "阅江楼201", day: 3, startSection: 1, endSection: 1, weeks: [2,4,6,8,10] },
    { name: "线性代数", teacher: "", position: "待定", day: 5, startSection: 2, endSection: 2, weeks: [1,2,3,4,5,6,7,8] },
  ];
  const courses = parseEduCourses(rows, slots, "2026-08-31");
  assert.equal(courses.length, 3);
  assert.equal(courses[0].start, "08:00");
  assert.equal(courses[0].end, "09:40");
  assert.deepEqual(weeks(courses[0].weeks), [1,2,3,5,8,9,10]);
  assert.deepEqual(weeks(courses[1].weeks), [2,4,6,8,10]);
  assert.deepEqual(weeks(courses[2].weeks), [1,2,3,4,5,6,7,8]);
  for (const c of courses) {
    assert.equal(c.term, "2026-08-31");
    const ds = datesFor(c);
    assert.ok(ds.length > 0);
    for (const d of ds) assert.match(d, /^\d{4}-\d{2}-\d{2}$/);
  }
  // 与已有课程去重不抛异常
  const again = mergeCourses(courses, courses);
  assert.equal(again.length, 0);
  assert.throws(() => parseEduCourses(rows, slots, ""), /学期起始日期/);
});

test("周次表达式：连续/单双/混合单双均无损", () => {
  for (const list of [
    [1,2,3,4,5], [1,3,5,7], [2,4,6,8], [1,2,4,5,9,11], [1], [3],
  ]) {
    assert.deepEqual(weeks(weeksToExpr(list)), list);
  }
});

async function runAdapter(overrides = {}, selectIndex = 0) {
  const code = readFileSync(new URL("../public/adaptors/nuist.js", import.meta.url), "utf8");
  let savedCourses = null, savedSlots = null, savedConfig = null, done = false;
  const toasts = [];
  const calls = [];
  const json = (obj) => new Response(JSON.stringify(obj), { status: 200, headers: { "Content-Type": "application/json" } });
  const routes = {
    "xnxqcx.do": () => json({ datas: { xnxqcx: { rows: [
      { DM: "2026-2027-1", MC: "2026-2027-1" },
      { DM: "2025-2026-2", MC: "2025-2026-2" },
    ] } } }),
    "dqxnxq.do": () => json({ datas: { dqxnxq: { rows: [{ DM: "2026-2027-1", MC: "2026-2027-1" }] } } }),
    "cxxszhxqkb.do": () => json({ datas: { cxxszhxqkb: { extParams: { code: 1 }, rows: [
      { KCM: "数据结构", SKJS: "赵老师", JASMC: "明德楼A203", XXXQDM_DISPLAY: "西苑校区", SKXQ: 2, KSJC: 3, JSJC: 4, SKZC: "10000000000000000000000000000000" },
      { KCM: "操作系统", SKJS: "钱老师", JASMC: "西苑机房", SKXQ: 4, KSJC: 5, JSJC: 6, SKZC: "01010101010101010101010100000000" },
    ] } } }),
    "jc.do": () => json({ datas: { jc: { rows: [
      { DM: 3, KSSJ: "10:10:00", JSSJ: "10:55:00" },
      { DM: 4, KSSJ: "11:05:00", JSSJ: "11:50:00" },
      { DM: 5, KSSJ: "13:45:00", JSSJ: "14:30:00" },
      { DM: 6, KSSJ: "14:40:00", JSSJ: "15:25:00" },
    ] } } }),
    "cxjcs.do": () => json({ datas: { cxjcs: { rows: [{ XQKSRQ: "2026-08-31", ZZC: 20 }] } } }),
    ...overrides,
  };
  const mockFetch = async (path, opts) => {
    calls.push({ path, opts });
    const key = Object.keys(routes).find((k) => path.includes(k));
    if (!key) throw new Error("未预期的请求 " + path);
    return routes[key]();
  };
  const win = {
    shiguangBridge: {
      showToast: (m) => toasts.push(String(m)),
      notifyTaskCompletion: () => { done = true; },
    },
    shiguangBridgePromise: {
      showAlert: async () => true,
      showPrompt: async () => null,
      showSingleSelection: async () => selectIndex,
      saveCourseConfig: async (j) => { savedConfig = JSON.parse(j); return true; },
      savePresetTimeSlots: async (j) => { savedSlots = JSON.parse(j); return true; },
      saveComboSchedule: async () => false,
      saveImportedCourses: async (j) => { savedCourses = JSON.parse(j); return true; },
    },
  };
  const context = vm.createContext({
    window: win,
    fetch: mockFetch,
    console,
    setTimeout, clearTimeout,
    JSON, String, Number, Array, Object,
  });
  const result = vm.runInContext(code, context);
  if (result && typeof result.then === "function") await result;
  return { savedCourses, savedSlots, savedConfig, done, toasts, calls };
}

test("拾光原版脚本全链路：SHIM 桥 → 课表/节次/学期配置 → parseEduCourses", async () => {
  const r = await runAdapter();
  assert.equal(r.done, true);
  assert.ok(Array.isArray(r.savedCourses) && r.savedCourses.length === 2);
  assert.equal(r.savedConfig.semesterStartDate, "2026-08-31");
  const ds = parseEduCourses(r.savedCourses, r.savedSlots, r.savedConfig.semesterStartDate);
  assert.equal(ds.length, 2);
  assert.equal(ds[0].start, "10:10");
  assert.equal(ds[0].end, "11:50");
  assert.deepEqual(weeks(ds[0].weeks), [1]);
  assert.deepEqual(weeks(ds[1].weeks), [2,4,6,8,10,12,14,16,18,20,22,24]);
  const courseCall = r.calls.find((c) => c.path.includes("cxxszhxqkb.do"));
  assert.ok(courseCall.opts.body.includes("XNXQDM=2026-2027-1"));
});

test("拾光原版脚本容错：未发布课表与 403 均弹 Toast 提示而非崩溃", async () => {
  const unpublished = await runAdapter({
    "cxxszhxqkb.do": async () => new Response(JSON.stringify({ datas: { cxxszhxqkb: { extParams: { code: 0, msg: "该学期课表未发布" } } } })),
  });
  assert.equal(unpublished.savedCourses, null);
  assert.ok(unpublished.toasts.some((t) => t.includes("导入失败") && t.includes("未发布")));

  const forbidden = await runAdapter({
    "xnxqcx.do": async () => new Response("Forbidden", { status: 403 }),
  });
  assert.equal(forbidden.savedCourses, null);
  assert.ok(forbidden.toasts.some((t) => t.includes("403")));
});
