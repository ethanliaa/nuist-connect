import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeParcels } from "../src/free.js";
import { reminders } from "../src/reminders.js";
const item = {
  code: "1-33-012",
  at: 1870000000000,
  event: "message",
  num: "TEST00004321",
  carrier: "中通",
  address: "东苑驿站",
};
test("优先使用确切单号，不覆盖其他同码包裹", () => {
  const unknown = { id: "x", code: item.code, log: [{ at: item.at - 1000 }] };
  const known = {
    id: "y",
    num: item.num,
    status: "运输中",
    note: "书",
    address: "自己填写的地址",
  };
  const list = mergeParcels([unknown, known], [item]);
  assert.deepEqual(list[0], unknown);
  assert.equal(list[1].note, "书");
  assert.equal(list[1].address, known.address);
  assert.equal(list[1].status, "待取件");
});
test("无单号的重复通知合并，跨驿站、隔周重用的取件码分开", () => {
  const p = { ...item, num: "" };
  const list = mergeParcels(
    [],
    [
      p,
      { ...p, event: "two" },
      { ...p, event: "different", address: "西苑驿站" },
      { ...p, event: "later", at: p.at + 7 * 86400000 },
    ],
  );
  assert.equal(list.length, 3);
});
test("重复到件保留手设提醒，标记签收取消提醒", () => {
  const p = { ...mergeParcels([], [item])[0], remind: item.at + 3600000 };
  const parcels = mergeParcels([p], [{ ...item, event: "another" }]);
  assert.deepEqual(reminders({ tasks: [], parcels }, []), [
    { label: "取件提醒", id: p.id, at: p.remind },
  ]);
  parcels[0].status = "已签收";
  assert.equal(reminders({ tasks: [], parcels }, []).length, 0);
});
