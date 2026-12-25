import React, { useState, useEffect, useRef } from "react";
import {
  RefreshCw,
  Truck,
  ChevronRight,
  Check,
  CalendarSync as CalendarIcon,
} from "lucide-react";
import { common, activeTerm, parseCalendar } from "./api-model.js";
import { week } from "./campus";
const isNative = !!window.Connect;
async function request(path) {
  let resp;
  try {
    resp = await fetch("/api/" + path, {
      cache: "no-store",
      signal: window.AbortSignal?.timeout?.(32000),
    });
  } catch {
    throw Error("无法连接服务，请检查网络后重试");
  }
  if (resp.status === 404) throw Error("当前版本未连接本机服务");
  if (!resp.ok)
    throw Error((await resp.json().catch(() => null))?.error || "服务暂不可用");
  return resp;
}
function nativeCalendar() {
  return new Promise((ok, fail) => {
    const done = (text) => {
      clearTimeout(timer);
      delete window.schoolCalendar;
      try {
        ok(parseCalendar(text));
      } catch {
        fail(Error("未能读取校历，请检查网络后再试"));
      }
    };
    const timer = setTimeout(() => done(""), 24000);
    window.schoolCalendar = done;
    window.Connect.calendar();
  });
}
export function CalendarSync({ ctx }) {
  let [busy, set] = useState(false),
    [error, msg] = useState("");
  let cal = ctx.data.calendar;
  async function sync() {
    set(true);
    msg("");
    try {
      let c = isNative
        ? await nativeCalendar()
        : await (await request("calendar")).json();
      if (!c.terms?.length || !c.counts?.length)
        throw Error("未能获取有效校历");
      let term = activeTerm(ctx.today, c);
      if (!term) throw Error("当前日期不在校历范围内");
      ctx.update({ calendar: c, term: "" });
      msg(
        "已跟随学校校历 · " +
          (week(ctx.today, term.start) <= term.weeks
            ? "当前第 " + week(ctx.today, term.start) + " 周"
            : "教学周外"),
      );
    } catch (e) {
      msg(e.message);
    } finally {
      set(false);
    }
  }
  return (
    <div className="online">
      <button disabled={busy} type="button" className="soft" onClick={sync}>
        <CalendarIcon size={18} />
        {busy ? "读取学校公开校历…" : "同步南信大校历"}
      </button>
      {cal && (
        <>
          <small>
            秋季 {cal.terms[0]} · {cal.counts[0]} 周
          </small>
          <small>
            春季 {cal.terms[1]} · {cal.counts[1]} 周
          </small>
          <small>校历更新于 {new Date(cal.synced).toLocaleString()}</small>
        </>
      )}
      <small role="status">
        {error || "同步后按校历计算教学周，保留已有课程日期。"}
      </small>
    </div>
  );
}
export function Directory({ ctx }) {
  let [busy, set] = useState(false),
    [err, msg] = useState(""),
    [q, search] = useState("");
  let entries = ctx.data.directory?.rows || common;
  async function get() {
    set(true);
    msg("");
    try {
      let r = await request("carriers");
      let { default: read } = await import("read-excel-file");
      // The published workbook declares A1 even when it contains thousands of rows.
      const { unzipSync, zipSync, strToU8, strFromU8 } = await import("fflate");
      const files = unzipSync(new Uint8Array(await r.arrayBuffer()));
      const sheet = "xl/worksheets/sheet1.xml";
      files[sheet] = strToU8(
        strFromU8(files[sheet]).replace(/<dimension ref="A1"\s*\/>/, ""),
      );
      let rows = await read(zipSync(files, { level: 0 }).buffer);
      if (rows[1]?.[1] !== "公司编码") throw Error();
      rows = rows
        .slice(2)
        .filter((a) => a[0] && a[1])
        .map((a) => a.slice(0, 3).map((v) => String(v || "").slice(0, 80)));
      if (!rows.length) throw Error();
      ctx.update({
        directory: {
          rows,
          at: Number(r.headers.get("X-Synced-At")) || Date.now(),
        },
      });
      msg("已更新 " + rows.length + " 家承运商");
    } catch {
      msg("更新失败，保留原有名单。请检查网络或稍后再试。");
    } finally {
      set(false);
    }
  }
  let filtered = entries.filter((a) =>
    a.join(" ").toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <>
      <p>
        快递 100 ·{" "}
        {ctx.data.directory
          ? entries.length +
            " 家承运商 · " +
            new Date(ctx.data.directory.at).toLocaleDateString()
          : "内置常用承运商"}
      </p>
      <button className="soft" onClick={get} disabled={busy}>
        <RefreshCw size={17} />
        {busy ? "更新中…" : "更新承运商目录"}
      </button>
      {err && <small role="status">{err}</small>}
      <input
        aria-label="搜索承运商"
        value={q}
        onChange={(e) => search(e.target.value)}
        placeholder="输入公司名称或编码"
      />
      <small>匹配 {filtered.length} 家 · 点击填入新包裹</small>
      {filtered.slice(0, 60).map(([name, code, type], i) => (
        <button
          key={i}
          className="line"
          onClick={() =>
            ctx.open("parcel", { carrier: name, status: "运输中" })
          }
        >
          <span className="grow">
            {name}
            <small>
              {code} · {type || "常用"}
            </small>
          </span>
          <ChevronRight />
        </button>
      ))}
    </>
  );
}
