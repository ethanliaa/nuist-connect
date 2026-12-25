import React, { useState, useEffect, useRef } from "react";
import {
  FileUp,
  Download,
  ExternalLink,
  CalendarDays,
  Trash2,
  ClipboardPaste,
  Check,
  ChevronRight,
} from "lucide-react";
import {
  id,
  day,
  dateKey,
  md,
  wd,
  monday,
  week,
  stamp,
  time,
  mergeCourses,
  weeks,
  campus,
  adjust,
} from "./campus";
import { CalendarSync } from "./online";
import { readCourses } from "./imports";
import { parseEduCourses, hasEduBridge } from "./edu";
import { statuses, parseNotice } from "./adapters";
import { permission } from "./reminders";
function record(entries) {
  const result = Object.create(null);
  for (const [name, value] of entries) result[name] = value;
  return result;
}
export const stampInput = (n) => dateKey(new Date(n)) + "T" + time(new Date(n));
export function Form({ onSave, children, label = "保存" }) {
  let [error, set] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        try {
          onSave(
            record(
              [...new FormData(e.currentTarget)].map(([k, v]) => [k, v.trim()]),
            ),
          );
        } catch (e) {
          set(e.message);
        }
      }}
    >
      {children}
      {error && <p className="error">{error}</p>}
      <button className="primary">{label}</button>
    </form>
  );
}
export function Field({ label, ...attrs }) {
  return (
    <label className="field">
      {label}
      <input maxLength={100} {...attrs} />
    </label>
  );
}
function Times({ c }) {
  return (
    <div className="row">
      <Field
        label="开始"
        type="time"
        name="start"
        required
        defaultValue={c.start || "08:00"}
      />
      <Field
        label="结束"
        type="time"
        name="end"
        required
        defaultValue={c.end || "09:35"}
      />
    </div>
  );
}
export function CourseForm({ ctx, c = {}, move = false }) {
  let { data, finish, term, selected } = ctx;
  let single = move || !!c.date;
  let current = week(selected, term);
  return (
    <Form
      label={move ? "确认调课" : "保存课程"}
      onSave={(v) => {
        if (v.start >= v.end) throw Error("结束时间须晚于开始时间");
        if (move)
          return finish(
            { courses: adjust(data.courses, c, v) },
            "已调整本次课程",
          );
        if (!v.name) throw Error("请填写课程名称");
        if (!single) weeks(v.weeks);
        let item = {
          ...c,
          ...v,
          id: c.id || id(),
          term: c.term || term,
          day: Number(v.day) || day(v.date),
        };
        finish(
          { courses: [...data.courses.filter((x) => x.id !== item.id), item] },
          "课程已保存",
        );
      }}
    >
      {move ? (
        <b>
          {c.name} · 原定 {md(c.on)}
        </b>
      ) : (
        <Field
          label="课程名称"
          required
          name="name"
          defaultValue={c.name}
          placeholder="如 电路原理"
        />
      )}
      {single ? (
        <Field
          type="date"
          required
          label="上课日期"
          name="date"
          defaultValue={c.on || c.date}
        />
      ) : (
        <>
          <div className="row">
            <label className="field">
              星期
              <select name="day" defaultValue={c.day || day(selected)}>
                {Array.from("一二三四五六日", (s, i) => (
                  <option key={s} value={i + 1}>
                    周{s}
                  </option>
                ))}
              </select>
            </label>
            <Field
              label="周次"
              name="weeks"
              defaultValue={
                c.weeks ||
                (current > 16 && current <= 30 ? String(current) : "1-16")
              }
              required
            />
          </div>
          <small>
            第 1 周从 {c.term || term} 开始，可填 1-16单、2-18双 或 1,3,5
          </small>
        </>
      )}
      <Times c={c} />
      <Field label="教室" name="room" defaultValue={c.room} />
      {!move && <Field label="教师" name="teacher" defaultValue={c.teacher} />}
    </Form>
  );
}
export function Term({ ctx }) {
  return (
    <Form
      onSave={(v) => {
        if (monday(v.term) !== v.term) throw Error("请选择第一周的周一");
        ctx.finish({ term: v.term }, "已设置教学周");
      }}
    >
      <a
        className="line"
        href={campus.calendar}
        target="_blank"
        rel="noreferrer"
      >
        <CalendarDays />
        查看南信大官方校历
        <ExternalLink />
      </a>
      <CalendarSync ctx={ctx} />
      <Field
        key={ctx.term}
        name="term"
        type="date"
        label="第 1 周的周一"
        defaultValue={ctx.term}
        required
      />
      <p>手动设置仅影响周次和新课程。</p>
      <button
        type="button"
        className="soft"
        onClick={() => ctx.finish({ term: "" }, "已恢复自动识别")}
      >
        跟随校历
      </button>
    </Form>
  );
}
export function Importer({ ctx }) {
  let [list, set] = useState([]),
    [message, msg] = useState(""),
    [busy, toggle] = useState(false);
  const eduReady = hasEduBridge();
  let poll = useRef(null);
  const live = useRef({ courses: ctx.data.courses, term: ctx.term });
  live.current = { courses: ctx.data.courses, term: ctx.term };

  function stopPoll() {
    if (poll.current) clearInterval(poll.current);
    poll.current = null;
  }
  function applyEduResult(raw) {
    stopPoll();
    toggle(false);
    try {
      const payload = typeof raw === "string" ? JSON.parse(raw) : raw;
      if (!payload || payload.error) throw Error(payload?.error || "教务返回为空");
      const startDate = monday(payload.termStart || live.current.term || dateKey(new Date()));
      const parsed = parseEduCourses(payload.courses, payload.slots, startDate);
      if (!parsed.length) {
        msg("未识别到课程，请确认已登录且该学期课表已发布。");
        return;
      }
      const added = mergeCourses(live.current.courses, parsed);
      set(added);
      msg(
        (added.length
          ? "待导入 " + added.length + " 条 · 已排除重复课次"
          : "这些课程已存在") + " · 第 1 周从 " + startDate + " 开始",
      );
    } catch (e) {
      msg("教务数据解析失败 · " + e.message);
    }
  }
  useEffect(() => {
    window.__onEduResult = (raw) => applyEduResult(raw);
    window.__onEduError = (err) => {
      stopPoll();
      toggle(false);
      msg(String(err || "教务导入未完成"));
    };
    return () => {
      stopPoll();
      if (window.__onEduResult) window.__onEduResult = null;
      if (window.__onEduError) window.__onEduError = null;
    };
  }, []);
  function startEdu() {
    if (!eduReady) return;
    stopPoll();
    toggle(true);
    set([]);
    msg("已打开教务窗口：请登录并在页面内打开课表，再点底部「一键导入」");
    try {
      window.Connect.eduStart();
    } catch (e) {
      toggle(false);
      msg("无法打开教务窗口 · " + e.message);
      return;
    }
    poll.current = setInterval(() => {
      let raw = "", err = "";
      try {
        raw = window.Connect.eduResult?.() || "";
        err = window.Connect.eduError?.() || "";
      } catch {
        raw = "";
      }
      if (err) {
        stopPoll();
        toggle(false);
        msg(err);
        return;
      }
      if (raw) applyEduResult(raw);
    }, 1500);
  }
  async function read(e) {
    let file = e.target.files[0];
    if (!file) return;
    e.target.value = "";
    toggle(true);
    set([]);
    msg("正在解析课表…");
    try {
      let parsed = await readCourses(file, ctx.term);
      if (parsed.length > 1200 || !parsed.length)
        throw Error("请提供 1 到 1200 条课程");
      let added = mergeCourses(ctx.data.courses, parsed);
      set(added);
      msg(
        added.length
          ? "待导入 " + added.length + " 条 · 已排除重复课次"
          : "这些课程已存在",
      );
    } catch (e) {
      msg("未导入 · " + e.message);
    } finally {
      toggle(false);
    }
  }
  return (
    <>
      <a className="line" href={campus.portal} target="_blank" rel="noreferrer">
        <ExternalLink />
        南信大教务系统
        <ChevronRight />
      </a>
      <p>
        登录教务系统后导出个人课表。Excel 请按模板整理，第一行保留表头，时间填
        08:00，周次如 1-16单。日历文件按实际日期读取。
      </p>
      <button className="line" onClick={() => ctx.open("term")}>
        <CalendarDays />
        第一周从 {ctx.term} 开始
        <ChevronRight />
      </button>
      <a className="line" href="/courses.xlsx" download="信大通课表.xlsx">
        <Download />
        下载 Excel 模板
      </a>
      {eduReady && (
        <button className="primary" onClick={startEdu} disabled={busy}>
          <FileUp />
          教务系统一键导入
        </button>
      )}
      <label className="soft">
        <FileUp />
        选择 Excel 或 ICS
        <input
          hidden
          type="file"
          accept=".xlsx,.ics"
          disabled={busy}
          onChange={read}
        />
      </label>
      {message && <p role="status">{message}</p>}
      {busy && eduReady && (
        <button
          className="soft"
          onClick={() => {
            stopPoll();
            toggle(false);
            window.Connect.eduClose?.();
            msg("已取消教务导入");
          }}
        >
          取消教务导入
        </button>
      )}
      {list.length > 0 && (
        <>
          <div className="preview">
            {list.map((c) => (
              <div className="item" key={c.id}>
                <b>{c.name}</b>
                <small>
                  {c.date ||
                    "周" + " 一二三四五六日"[c.day] + " · " + c.weeks + "周"}
                  　{c.start}–{c.end}　{c.room} {c.teacher}
                </small>
              </div>
            ))}
          </div>
          <button
            className="primary"
            onClick={() =>
              ctx.finish(
                { courses: [...ctx.data.courses, ...list] },
                "已导入 " + list.length + " 条课程",
              )
            }
          >
            确认导入
          </button>
        </>
      )}
      <button className="soft" onClick={() => ctx.open("course")}>
        手动添加课程
      </button>
    </>
  );
}
export function ParcelForm({ ctx, p = {} }) {
  let [entry, set] = useState({ status: "待取件", ...p }),
    [notice, change] = useState("");
  function bind(key) {
    return {
      value: entry[key] || "",
      onChange: (e) => set({ ...entry, [key]: e.target.value }),
    };
  }
  return (
    <>
      <div className="row">
        <textarea
          placeholder="粘贴取件短信，识别后请核对"
          maxLength={1200}
          value={notice}
          onChange={(e) => change(e.target.value)}
        />
        <button
          className="soft"
          disabled={!notice.trim()}
          onClick={() => {
            let v = parseNotice(notice);
            set({
              ...entry,
              ...record(Object.entries(v).filter(([, x]) => x)),
            });
            change("");
            ctx.tip("请核对识别结果，原短信不会保存");
          }}
        >
          <ClipboardPaste />
          识别
        </button>
      </div>
      <Form
        label="保存快递"
        onSave={() => {
          let result = record(
            Object.entries(entry).map(([k, v]) => [
              k,
              typeof v === "string" ? v.trim() : v,
            ]),
          );
          if (!result.num && !result.code)
            throw Error("请至少填写取件码或运单号");
          if (
            result.num &&
            ctx.data.parcels.some(
              (x) =>
                x.num?.toUpperCase() === result.num.toUpperCase() &&
                x.id !== p.id,
            )
          )
            throw Error("已有这个运单号，请直接编辑原包裹");
          if (
            result.remind &&
            result.remind !== p.remind &&
            result.remind <= Date.now()
          )
            throw Error("提醒时间应晚于现在");
          result.id = p.id || id();
          result.carrier = result.carrier || "其他快递";
          if (result.num !== p.num || result.carrier !== p.carrier)
            delete result.trace;
          let log = p.log || [];
          result.log =
            p.status === result.status
              ? log
              : [{ status: result.status, at: Date.now() }, ...log];
          if (result.status !== "待取件") result.remind = 0;
          if (result.remind) permission().catch(() => {});
          ctx.finish(
            {
              parcels: [
                result,
                ...ctx.data.parcels.filter((x) => x.id !== p.id),
              ],
            },
            "快递已保存",
          );
        }}
      >
        <div className="seg">
          {statuses.map((s) => (
            <button
              key={s}
              type="button"
              className={entry.status === s ? "active" : ""}
              onClick={() => set({ ...entry, status: s })}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="row">
          <Field label="快递公司" placeholder="如 中通" {...bind("carrier")} />
          <Field label="取件码" placeholder="如 3-8-205" {...bind("code")} />
        </div>
        <Field
          label="取件地址"
          placeholder="驿站、货架或快递柜"
          {...bind("address")}
        />
        <Field label="运单号" {...bind("num")} />
        <Field label="最新物流 · 手动记录" {...bind("note")} />
        {entry.status === "待取件" && (
          <Field
            label="取件提醒（可选）"
            type="datetime-local"
            value={entry.remind ? stampInput(entry.remind) : ""}
            onChange={(e) =>
              set({ ...entry, remind: +new Date(e.target.value) || 0 })
            }
          />
        )}
      </Form>
    </>
  );
}
export function TaskForm({ ctx, kind }) {
  let laundry = kind === "洗衣";
  return (
    <Form
      label={laundry ? "开始本机计时" : "添加提醒"}
      onSave={(v) => {
        let at = laundry
          ? Date.now() + Number(v.mins) * 60000
          : +new Date(v.at);
        if (!(at > Date.now())) throw Error("请选择未来的时间");
        let task = { kind, at, title: v.title || kind, id: id() };
        permission().catch(() => {});
        ctx.finish({ tasks: [task, ...ctx.data.tasks] }, "已加入提醒中心");
      }}
    >
      <Field
        label={laundry ? "设备备注" : "课程名称"}
        name="title"
        placeholder={laundry ? "如 3 号机" : "如 大学物理"}
      />
      {laundry ? (
        <Field
          type="number"
          name="mins"
          required
          min="1"
          max="300"
          label="剩余分钟"
          defaultValue="35"
        />
      ) : (
        <Field
          type="datetime-local"
          label="提醒时间"
          name="at"
          required
          defaultValue={stampInput(Date.now() + 600000)}
        />
      )}
      <p>
        仅在本机记录。
        {laundry
          ? "计时结束后请以设备显示为准。"
          : "请按学习通要求亲自完成签到。"}
      </p>
    </Form>
  );
}
