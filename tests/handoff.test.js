import { test } from "node:test";
import assert from "node:assert/strict";
import { route } from "../src/adapters.js";
import { handoff } from "../src/handoff.js";
test("官方域名交给指定应用，支持链接时只调用一次", () => {
  for (const [host, pkg] of [
    ["china-qzxy.cn", "com.klcxkj.zqxy"],
    ["www.qiekj.com", "com.qiekj.user"],
    ["www.chaoxing.com", "com.chaoxing.mobile"],
    ["xuexitong.com", "com.chaoxing.mobile"],
  ]) {
    const link = "https://" + host + "/?sample=local%20only";
    const calls = [];
    assert.equal(
      handoff(route(link), {
        openCampusLink: (...args) => calls.push(args),
        launch: () => calls.push("extra"),
      }),
      "link",
    );
    assert.deepEqual(calls, [[pkg, link]]);
  }
});
test("单车只启动微信，无链接支持时启动对应客户端", () => {
  const calls = [];
  const bridge = {
    openCampusLink: (pkg) => {
      calls.push("view");
      return false;
    },
    launch: (pkg) => calls.push(pkg),
  };
  assert.equal(handoff(route("https://h5.7mate.cn/"), bridge), "app");
  assert.equal(handoff(route("https://www.qiekj.com/"), bridge), "app");
  assert.deepEqual(calls, ["com.tencent.mm", "view", "com.qiekj.user"]);
  assert.equal(
    handoff(route("https://www.qiekj.com/"), { launch: () => false }),
    "missing",
  );
});
test("关闭自动打开、仅文本、异常链接和非校园域名均不启动应用", () => {
  let calls = 0;
  const bridge = { openCampusLink: () => ++calls, launch: () => ++calls };
  for (const t of [
    "学习通",
    "https://qiekj.com.example.org",
    "http://7mate.cn",
    "https://user@chaoxing.com",
    "https://chaoxing.com:9090",
    "intent://open",
    "https://weixin.qq.com/",
    "123456789012",
    "https://jwc.nuist.edu.cn",
  ])
    assert.equal(handoff(route(t), bridge), null);
  assert.equal(handoff(route("https://qiekj.com"), bridge, false), null);
  assert.equal(calls, 0);
});
