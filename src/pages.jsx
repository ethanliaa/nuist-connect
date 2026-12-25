import React, { useState } from "react";
import {
  Bell,
  Bike,
  ShowerHead,
  GlassWater,
  ClipboardCheck,
  WashingMachine,
  GraduationCap,
  BookOpen,
  CalendarDays,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Clock3,
  Plus,
  MapPin,
  Package,
  ArrowUpRight,
  FileUp,
  History,
  ShieldCheck,
  Trash2,
  ScanLine,
  Sun,
  Moon,
  Monitor,
  Settings2,
  Copy,
  Check,
  Search,
  School,
  Landmark,
  LayoutGrid,
  ArrowRight,
  Timer,
  BookOpenText,
  PackageCheck,
} from "lucide-react";
import {
  campus,
  md,
  wd,
  add,
  monday,
  week,
  until,
  dateKey,
  time,
  day,
} from "./campus";
import { NoticeEntry } from "./ParcelTools.jsx";
import { activeTerm } from "./api-model";
import { services, statuses } from "./adapters";
import { permission } from "./reminders";
const icons = {
  bike: Bike,
  shower: ShowerHead,
  drink: GlassWater,
  learn: ClipboardCheck,
  wash: WashingMachine,
  school: GraduationCap,
};
export function ServiceIcon({ kind }) {
  let Icon = icons[kind];
  return (
    <span className={"tile " + kind}>
      <Icon size={27} strokeWidth={2} />
    </span>
  );
}
export function Entries({ ctx, full = false }) {
  let keys = Object.keys(services);
  if (!full && ctx.data.adaptive)
    keys.sort((a, b) => (ctx.data.uses[b] || 0) - (ctx.data.uses[a] || 0));
  return (
    <div className={"entries " + (full ? "full" : "")}>
      {keys.slice(0, full ? 6 : 5).map((k) => (
        <button key={k} onClick={() => ctx.useService(k)}>
          <ServiceIcon kind={k} />
          {services[k].label}
        </button>
      ))}
    </div>
  );
}
export function Head({ children, action, onClick }) {
  return (
    <div className="section">
      <h2>{children}</h2>
      {action && (
        <button onClick={onClick}>
          {action}
          <ChevronRight size={15} />
        </button>
      )}
    </div>
  );
}
export function Empty({ icon: Icon, title, desc, children }) {
  return (
    <div className="empty">
      <Icon size={36} />
      <b>{title}</b>
      <small>{desc}</small>
      {children}
    </div>
  );
}
export function CourseRow({ ctx, c }) {
  return (
    <button
      className={
        "lesson card " + (c.at <= ctx.now && ctx.now < c.until ? "live" : "")
      }
      onClick={() => ctx.open("event", c)}
    >
      <span>
        <b>{c.start}</b>
        <small>{c.end}</small>
      </span>
      <span className="grow">
        <b>{c.name}</b>
        <small>
          {[c.room, c.teacher, c.date || c.weeks + "周"]
            .filter(Boolean)
            .join(" · ")}
        </small>
      </span>
      <ChevronRight />
    </button>
  );
}
export function Recent({ ctx, only = false, expanded = false }) {
  let list = ctx.data.history
    .filter((x) => !only || x.scanned)
    .slice(0, expanded ? 80 : only ? 50 : 3);
  if (!list.length)
    return (
      <div className="blank">
        <History size={19} />
        {only ? "还没有扫描记录" : "使用服务或扫码后，记录会显示在这里"}
      </div>
    );
  return (
    <div>
      {list.map((h) => (
        <button
          key={h.id}
          className="line"
          onClick={() =>
            h.kind ? ctx.useService(h.kind) : ctx.open("record", h)
          }
        >
          {h.kind ? <ServiceIcon kind={h.kind} /> : <ScanLine />}
          <span className="grow">{h.title}</span>
          <small>
            {dateKey(new Date(h.at)) !== ctx.today
              ? md(dateKey(new Date(h.at)))
              : ""}{" "}
            {time(new Date(h.at))}
          </small>
          <ChevronRight />
        </button>
      ))}
    </div>
  );
}
export function Home({ ctx }) {
  let { now, today, term, all, data, open, go } = ctx;
  let w = week(today, term),
    next = all.find((c) => c.at > now),
    current = all.find((c) => c.at <= now && now < c.until);
  let p = data.parcels.filter((p) => p.status === "待取件");
  let tasks = data.tasks.filter((t) => !t.done);
  return (
    <>
      <header className="brand">
        <img src="/icon192.png" alt="" />
        <div>
          <h1>信大通</h1>
          <small>{campus.name}</small>
        </div>
        <button
          className="circle"
          aria-label="提醒中心"
          onClick={() => open("alerts")}
        >
          <Bell size={22} />
          {(tasks.length > 0 || ctx.due) && <i />}
        </button>
      </header>
      <button className="date" onClick={() => open("term")}>
        <strong>{md(today)}</strong>
        {wd(today)}
        <i />
        {w > 0 &&
        w <= (data.term ? 20 : activeTerm(today, data.calendar)?.weeks || 20)
          ? "第 " + w + " 周"
          : "教学周外"}
        <ChevronDown size={15} />
      </button>
      <button
        className="hero"
        onClick={() =>
          next
            ? open("event", next)
            : data.courses.length
              ? go(1)
              : open("import")
        }
      >
        <span className="badge">
          <BookOpenText size={16} />
          下一节课
        </span>
        <strong>
          {next?.name ||
            (data.courses.length ? "接下来没有课" : "导入你的课表")}
        </strong>
        <span className="subtitle">
          {next
            ? [
                next.on === today
                  ? "今天"
                  : next.on === add(today, 1)
                    ? "明天"
                    : md(next.on),
                next.start + "–" + next.end,
                next.room,
              ]
                .filter(Boolean)
                .join(" · ")
            : data.courses.length
              ? "享受一段自由时间"
              : "随时查看上课时间和地点"}
        </span>
        {next ? (
          <span className="cta">
            <Clock3 size={16} />
            {next.at - now < 86400000
              ? until(next.at - now) + "后上课"
              : Math.floor((next.at - now) / 86400000) +
                " 天 " +
                Math.floor(((next.at - now) % 86400000) / 3600000) +
                " 小时后上课"}
          </span>
        ) : (
          <span className="cta">
            {data.courses.length ? "查看课表" : "导入课表"}
            <ArrowRight size={16} />
          </span>
        )}
      </button>
      {(tasks.length > 0 || current) && (
        <>
          <Head>进行中</Head>
          <div className="card">
            {current && (
              <button className="line" onClick={() => open("event", current)}>
                <BookOpen />
                {current.name}
                <small>上课中</small>
              </button>
            )}
            {tasks.map((t) => (
              <button
                className="line"
                key={t.id}
                onClick={() => open("alerts")}
              >
                <Timer />
                {t.title}
                <small>
                  {t.at > now ? until(t.at - now) + "后提醒" : "已到提醒时间"}
                </small>
              </button>
            ))}
          </div>
        </>
      )}
      <div className="card parcelHero">
        <button className="parcelTop" onClick={() => go(3)}>
          <img src="/box.svg" alt="" />
          <span className="grow">
            <b>
              待取快递 <em>{p.length}</em> 件
            </b>
            {!p.length && (
              <small>
                {data.parcels.some((p) => p.status === "运输中")
                  ? "有包裹正在运输中"
                  : "暂无待取包裹"}
              </small>
            )}
          </span>
          {p.length > 0 && <ChevronRight />}
        </button>
        {!p.length ? (
          <button className="addCode" onClick={() => open("parcel")}>
            <Plus size={16} />
            添加快递
          </button>
        ) : (
          p.slice(0, 2).map((x) => (
            <button
              className="pickup"
              key={x.id}
              onClick={() => open("package", x)}
            >
              <span className="grow">
                {x.carrier}
                <small>{x.address || "地址待补充"}</small>
              </span>
              <b>{x.code || "待补码"}</b>
              <ChevronRight size={16} />
            </button>
          ))
        )}
      </div>
      <Head action="全部" onClick={() => open("services")}>
        常用服务
      </Head>
      <div className="card">
        <Entries ctx={ctx} />
      </div>
      <Head
        action={data.history.length ? "更多" : ""}
        onClick={() => open("recent")}
      >
        最近使用
      </Head>
      <div className="card">
        <Recent ctx={ctx} />
      </div>
      <footer>一个入口，畅享校园。</footer>
    </>
  );
}
export function Schedule({ ctx }) {
  let { open, selected, select, today, term, all, data } = ctx,
    mondayKey = monday(selected),
    w = week(
      selected,
      data.term || activeTerm(selected, data.calendar)?.start || term,
    );
  let todayList = all.filter((c) => c.on === selected);
  let upcoming = all.find((c) => c.on > selected);
  return (
    <>
      <header>
        <h1>课表</h1>
        <button className="chip" onClick={() => open("import")}>
          <FileUp size={17} />
          导入
        </button>
        <button
          className="circle blue"
          aria-label="添加课程"
          onClick={() => open("course")}
        >
          <Plus />
        </button>
      </header>
      <div className="card calendar">
        <div className="row">
          <button onClick={() => select(add(selected, -7))} aria-label="上一周">
            <ChevronLeft />
          </button>
          <button onClick={() => open("term")} className="grow">
            {selected.slice(0, 4)} 年 {Number(selected.slice(5, 7))} 月 ·{" "}
            {w > 0 &&
            w <=
              (data.term
                ? 20
                : activeTerm(selected, data.calendar)?.weeks || 20)
              ? "第 " + w + " 周"
              : "教学周外"}
            <ChevronDown size={14} />
          </button>
          <button onClick={() => select(add(selected, 7))} aria-label="下一周">
            <ChevronRight />
          </button>
        </div>
        <div className="days">
          {Array.from("一二三四五六日", (s, i) => {
            let date = add(mondayKey, i);
            return (
              <button
                key={date}
                className={
                  date === selected ? "active" : date === today ? "today" : ""
                }
                onClick={() => select(date)}
              >
                {s}
                <b>{+date.slice(-2)}</b>
                {all.some((c) => c.on === date) && <i />}
              </button>
            );
          })}
        </div>
      </div>
      <Head
        action={selected === today ? "管理课程" : "回到今天"}
        onClick={() => (selected === today ? open("manage") : select(today))}
      >
        {md(selected)} {wd(selected)}
      </Head>
      {todayList.map((c) => (
        <CourseRow ctx={ctx} key={c.id} c={c} />
      ))}
      {!todayList.length && (
        <div className="card">
          <Empty
            icon={CalendarDays}
            title={data.courses.length ? "这天没有课程" : "还没有课程"}
            desc={
              data.courses.length
                ? "可以切换日期查看其他安排"
                : "从教务系统导出，或手动添加课程"
            }
          >
            <button
              className="soft"
              onClick={() =>
                data.courses.length ? open("course") : open("import")
              }
            >
              {data.courses.length ? "添加课程" : "导入课表"}
            </button>
          </Empty>
        </div>
      )}
      {upcoming && !todayList.length && (
        <>
          <Head action="跳至当天" onClick={() => select(upcoming.on)}>
            下次上课 · {md(upcoming.on)}
          </Head>
          <CourseRow c={upcoming} ctx={ctx} />
        </>
      )}
      <button className="line" onClick={() => open("manage")}>
        <Settings2 />
        全部课程与调课记录
        <ChevronRight />
      </button>
    </>
  );
}
export function Parcels({ ctx }) {
  let [filter, set] = useState("全部"),
    [q, search] = useState("");
  let shown = ctx.data.parcels.filter(
    (p) =>
      (filter === "全部" || filter === p.status) &&
      [p.num, p.carrier, p.address, p.code]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  return (
    <>
      <header>
        <h1>快递</h1>
        <button className="chip" onClick={() => ctx.open("directory")}>
          查公司
        </button>
        <button className="chip" onClick={() => ctx.open("parcel")}>
          <Plus size={18} />
          添加快递
        </button>
      </header>
      <div className="seg">
        {["全部", ...statuses].map((s) => (
          <button
            key={s}
            className={s === filter ? "active" : ""}
            onClick={() => set(s)}
          >
            {s}
          </button>
        ))}
      </div>
      <div className="card">
        <NoticeEntry ctx={ctx} />
      </div>
      {ctx.data.parcels.length > 0 && (
        <label className="search">
          <Search size={18} />
          <input
            placeholder="搜索公司、取件码、地址或运单号"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
        </label>
      )}
      {!shown.length && (
        <div className="card">
          <Empty
            icon={Package}
            title={
              q
                ? "未找到匹配结果"
                : "暂无" + (filter === "全部" ? "" : filter) + "包裹"
            }
            desc="手动添加，或粘贴取件短信自动识别"
          >
            <button className="soft" onClick={() => ctx.open("parcel")}>
              添加快递
            </button>
          </Empty>
        </div>
      )}
      {shown.map((p) => (
        <div key={p.id} className="card package">
          <button onClick={() => ctx.open("package", p)}>
            <span className="row">
              <Package size={19} />
              <b className="grow">{p.carrier}</b>
              <small>{p.status}</small>
              <ChevronRight size={16} />
            </span>
            <strong>{p.code || p.num}</strong>
            <small>
              {p.address || p.trace?.items[0]?.text || p.note || "查看包裹详情"}
            </small>
          </button>
          {p.status === "待取件" && (
            <div className="row">
              {p.code && (
                <button className="soft grow" onClick={() => ctx.copy(p.code)}>
                  <Copy size={16} />
                  复制取件码
                </button>
              )}
              <button className="soft grow" onClick={() => ctx.sign(p)}>
                <Check size={16} />
                已取件
              </button>
            </div>
          )}
        </div>
      ))}
    </>
  );
}
export function Profile({ ctx }) {
  let { data, update, open } = ctx;
  return (
    <>
      <header>
        <h1>我的</h1>
      </header>
      <div className="card profile">
        <img src="/icon192.png" />
        <div>
          <h2>信大通</h2>
          <small>NUIST Connect · 独立开发，非学校官方应用</small>
        </div>
      </div>
      <Head>偏好设置</Head>
      <div className="card settings">
        <b>外观</b>
        <div className="seg">
          {[
            ["auto", "系统", Monitor],
            ["light", "浅色", Sun],
            ["dark", "深色", Moon],
          ].map(([k, n, Icon]) => (
            <button
              key={k}
              className={data.theme === k ? "active" : ""}
              onClick={() => update({ theme: k })}
            >
              <Icon size={16} />
              {n}
            </button>
          ))}
        </div>
        <label className="line">
          按使用频率排列服务
          <input
            type="checkbox"
            role="switch"
            checked={data.adaptive}
            onChange={(e) => update({ adaptive: e.target.checked })}
          />
        </label>
        {window.Connect && (
          <label className="line">
            扫码后自动打开对应应用
            <input
              type="checkbox"
              role="switch"
              checked={data.autoOpen !== false}
              onChange={(e) => update({ autoOpen: e.target.checked })}
            />
          </label>
        )}
        <label className="line">
          上课提醒
          <select
            value={data.lead}
            onChange={(e) => {
              update({ lead: +e.target.value });
              if (+e.target.value)
                permission().catch((e) => ctx.tip(e.message));
            }}
          >
            {[0, 5, 10, 15, 30].map((v) => (
              <option key={v} value={v}>
                {v ? "提前 " + v + " 分钟" : "关闭"}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="card">
        {[
          ["alerts", "提醒中心", Bell],
          ["term", "校历与教学周", CalendarDays],
          ["services", "全部服务与接入状态", LayoutGrid],
          ["binding", "取件通知与查物流", Package],
          ["history", "扫描记录", History],
          ["privacy", "本地数据与隐私", ShieldCheck],
        ].map(([k, s, Icon]) => (
          <button key={k} className="line" onClick={() => open(k)}>
            <Icon />
            {s}
            <ChevronRight />
          </button>
        ))}
      </div>
      <footer>一个入口，畅享校园。 · v0.3.1</footer>
    </>
  );
}
