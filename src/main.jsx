import React, { useState, useEffect, useMemo, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  House,
  CalendarDays,
  ScanLine,
  Package,
  UserRound,
  X,
  ChevronRight,
  ArrowUpRight,
  Check,
  Trash2,
  Copy,
  Timer,
  Clock3,
  Bell,
  History,
  BookOpen,
  ShieldCheck,
  ExternalLink,
  ArrowLeft,
  Plus,
} from "lucide-react";
import { Directory } from "./online";
import { FreeTrack, NoticeSettings } from "./ParcelTools.jsx";
import { mergeParcels } from "./free";
import { activeTerm } from "./api-model";
import { handoff, choices } from "./handoff";
import { Jump, AppChoices } from "./Jump";
import { load, save, erase } from "./store";
import { id, schedule, termFor, dateKey, md, wd, time, adjust } from "./campus";
import { reminders, permission, syncNative, alertNow } from "./reminders";
import { services, platforms, route, launch } from "./adapters";
import { CourseForm, Importer, Term, ParcelForm, TaskForm } from "./forms";
import {
  Home,
  Schedule,
  Parcels,
  Profile,
  Entries,
  Recent,
  Empty,
  Head,
  ServiceIcon,
} from "./pages";
import Scanner from "./Scanner";
import "./style.css";
const titles = {
  import: "导入课表",
  term: "校历与教学周",
  course: "添加课程",
  event: "课程详情",
  move: "单次调课",
  manage: "管理课程",
  parcel: "添加快递",
  package: "包裹详情",
  directory: "承运商目录",
  binding: "取件通知",
  services: "全部服务",
  service: "服务详情",
  scan: "万能扫码",
  result: "识别结果",
  history: "扫描记录",
  record: "扫描详情",
  recent: "最近使用",
  alerts: "提醒中心",
  task: "本机提醒",
  privacy: "本地数据与隐私",
  confirm: "确认操作",
};
function Panel({ ctx, kind, x }) {
  let { data, now, all, open, finish, update, tip, confirm } = ctx;
  switch (kind) {
    case "term":
      return <Term ctx={ctx} />;
    case "course":
    case "move":
      return <CourseForm ctx={ctx} c={x} move={kind === "move"} />;
    case "import":
      return <Importer ctx={ctx} />;
    case "manage":
      return (
        <>
          {!data.courses.length && <p>尚未添加课程</p>}
          {data.courses.map((c) => (
            <button
              key={c.id}
              className="line"
              onClick={() => open("event", c)}
            >
              <span>
                {c.name}
                <small>
                  {c.date ||
                    "周" + " 一二三四五六日"[c.day] + " · " + c.weeks + " 周"}
                  　{c.start}{" "}
                  {c.skip?.length ? " · 停课 " + c.skip.length + " 次" : ""}
                </small>
              </span>
              <ChevronRight />
            </button>
          ))}
          <button className="soft" onClick={() => open("course")}>
            添加课程
          </button>
        </>
      );
    case "event":
      return (
        <>
          <h2>{x.name}</h2>
          <p>
            {x.on || x.date || "周" + " 一二三四五六日"[x.day]}　{x.start}–
            {x.end}
          </p>
          <p>
            {x.room || "教室未填"} · {x.teacher || "教师未填"}
            {x.weeks ? " · " + x.weeks + "周" : ""}
          </p>
          <button className="primary" onClick={() => open("course", x)}>
            编辑{x.date ? "课程" : "整门课"}
          </button>
          {x.on && (
            <div className="row">
              <button className="soft grow" onClick={() => open("move", x)}>
                单次调课
              </button>
              <button
                className="soft grow"
                onClick={() =>
                  confirm("取消 " + x.on + " 这一次课？", () =>
                    finish({ courses: adjust(data.courses, x) }, "本次已停课"),
                  )
                }
              >
                本次停课
              </button>
            </div>
          )}
          {x.skip?.map((d) => (
            <button
              key={d}
              className="line"
              onClick={() =>
                finish(
                  {
                    courses: data.courses.map((c) =>
                      c.id === x.id
                        ? { ...c, skip: c.skip.filter((s) => s !== d) }
                        : c,
                    ),
                  },
                  "已恢复原课次，请单独检查补课安排",
                )
              }
            >
              {d} 已停课　恢复原课次
            </button>
          ))}
          <button
            className="danger"
            onClick={() =>
              confirm(
                "确定删除这门课程及其所有课次？单独的补课安排将保留。",
                () =>
                  finish(
                    { courses: data.courses.filter((c) => c.id !== x.id) },
                    "课程已删除",
                  ),
              )
            }
          >
            删除{x.date ? "课程" : "整门课"}
          </button>
        </>
      );
    case "parcel":
      return <ParcelForm ctx={ctx} p={x} />;
    case "directory":
      return <Directory ctx={ctx} />;
    case "package":
      x = data.parcels.find((p) => p.id === x.id) || x;
      return (
        <>
          <h2>
            {x.carrier} · {x.status}
          </h2>
          {x.code && (
            <button className="code" onClick={() => ctx.copy(x.code)}>
              {x.code}
              <Copy />
            </button>
          )}
          <p>{x.address || "未填地址"}</p>
          {x.num && (
            <button className="line" onClick={() => ctx.copy(x.num)}>
              运单号 {x.num}
              <Copy />
            </button>
          )}
          <p>
            {x.note || "暂无物流备注"}
            {x.remind && x.status === "待取件"
              ? " · 提醒 " + new Date(x.remind).toLocaleString()
              : ""}
          </p>
          <FreeTrack ctx={ctx} p={x} />
          {x.event && <small>来自本机通知，请核对取件信息。</small>}
          {x.log?.map((l) => (
            <small key={l.at}>
              {new Date(l.at).toLocaleString()}　{l.status} ·{" "}
              {l.source || "本机记录"}
            </small>
          ))}
          <div className="row">
            <button className="soft grow" onClick={() => open("parcel", x)}>
              编辑快递
            </button>
            {x.status !== "已签收" && (
              <button className="primary grow" onClick={() => ctx.sign(x)}>
                标记已签收
              </button>
            )}
          </div>
          <button
            className="danger"
            onClick={() =>
              confirm("删除这个包裹及本机记录？", () =>
                finish(
                  { parcels: data.parcels.filter((p) => p.id !== x.id) },
                  "包裹已删除",
                ),
              )
            }
          >
            删除快递
          </button>
        </>
      );
    case "binding":
      return <NoticeSettings ctx={ctx} />;
    case "services":
      return (
        <>
          <Entries ctx={ctx} full />
          <p>
            校园设备和签到服务提供官方入口。扫码识别不代表已授权设备操作。智趣校园的用水入口按「趣智校园」列出，请核对现场标识。
          </p>
        </>
      );
    case "service": {
      let s = services[x],
        p = platforms[s.platform];
      return (
        <>
          <div className="row">
            <ServiceIcon kind={x} />
            <div>
              <h2>
                {s.label} · {p.name}
              </h2>
              <small>
                {x === "bike"
                  ? "微信入口 · 小程序直达待接入"
                  : "官方入口 · 未同步账户"}
              </small>
            </div>
          </div>
          <p>{p.description}</p>
          <button className="primary" onClick={() => launch(s.platform)}>
            {window.Connect && p.pkg
              ? "打开" + (x === "bike" ? "微信" : p.name)
              : "前往" + p.name + (p.url ? "官网" : "应用商店")}
            <ArrowUpRight size={17} />
          </button>
          {x === "bike" && (
            <button className="soft" onClick={() => ctx.copy("7MA出行")}>
              复制小程序名称
            </button>
          )}
          {x === "school" ? (
            <button className="soft" onClick={() => open("import")}>
              导入课表
            </button>
          ) : (
            <button className="soft" onClick={() => open("scan", x)}>
              <ScanLine />
              识别二维码
            </button>
          )}
          {["learn", "wash"].includes(x) && (
            <button className="line" onClick={() => open("task", s.label)}>
              <Timer />
              {x === "wash" ? "设置洗衣倒计时" : "添加签到提醒"}
              <ChevronRight />
            </button>
          )}
        </>
      );
    }
    case "task":
      return <TaskForm ctx={ctx} kind={x} />;
    case "scan":
      return (
        <Scanner
          history={() => open("history")}
          extra={<AppChoices ctx={ctx} />}
          automatic={data.autoOpen !== false}
          onRead={(raw) => {
            try {
              let r = route(raw);
              let h = {
                id: id(),
                at: Date.now(),
                title: r.title,
                host: r.host,
                scanned: true,
                platform: r.platform,
              };
              ctx.log(h);
              const jump = handoff(r, window.Connect, data.autoOpen !== false);
              open("result", { ...r, requested: x, jump });
            } catch (e) {
              tip(e.message);
            }
          }}
        />
      );
    case "result":
    case "record": {
      let key = x.platform,
        p = platforms[key];
      let requested = services[x.requested];
      const nativeTarget = !!window.Connect && choices.includes(key);
      return (
        <>
          <h2>{x.title}</h2>
          {x.host && <b>{x.host}</b>}
          {nativeTarget && <Jump result={x} />}
          {!nativeTarget && kind === "result" && key !== "school" && (
            <AppChoices ctx={ctx} />
          )}
          {x.raw ? (
            <div className="raw">{x.raw}</div>
          ) : (
            <p>为保护隐私，仅保留识别类型、域名和扫描时间。</p>
          )}
          {x.blocked ? (
            <p>出于安全考虑，该链接不能直接打开。</p>
          ) : (
            <>
              {!nativeTarget && p?.description && <p>{p.description}</p>}
              {key === "parcel" && (
                <button
                  className="primary"
                  onClick={() => open("parcel", x.parcel)}
                >
                  添加快递
                </button>
              )}
              {x.link && (
                <a
                  className="primary"
                  href={x.link}
                  target="_blank"
                  rel="noreferrer"
                >
                  确认访问 {x.host}
                  <ExternalLink size={17} />
                </a>
              )}
              {!nativeTarget && p && key !== "parcel" && (
                <button className="soft" onClick={() => launch(key)}>
                  前往{key === "bike" && window.Connect ? "微信" : p.name}
                  官方入口
                </button>
              )}
              {!p && requested && (
                <button
                  className="soft"
                  onClick={() => open("service", x.requested)}
                >
                  返回{requested.label}服务
                </button>
              )}
              {!p && !requested && (
                <button className="soft" onClick={() => open("services")}>
                  手动选择服务
                </button>
              )}
            </>
          )}
          {x.raw && (
            <button className="line" onClick={() => ctx.copy(x.raw)}>
              <Copy />
              复制原文
            </button>
          )}
          <small>
            请先核对来源。不会自动支付、开锁或提交签到，部分设备需在官方应用内重新扫码。
          </small>
        </>
      );
    }
    case "recent":
    case "history":
      return (
        <>
          <Recent ctx={ctx} expanded only={kind === "history"} />
          {kind === "recent" && (
            <button className="soft" onClick={() => open("history")}>
              扫描记录
            </button>
          )}
          <button
            className="danger"
            onClick={() =>
              confirm("清空" + titles[kind] + "？", () =>
                finish(
                  {
                    history:
                      kind === "history"
                        ? data.history.filter((h) => !h.scanned)
                        : [],
                  },
                  "已清空",
                ),
              )
            }
          >
            清空{titles[kind]}
          </button>
        </>
      );
    case "alerts":
      return (
        <>
          <p>
            {window.Connect
              ? "Android 已接入本地通知，系统省电策略可能延迟提醒。"
              : "网页仅在运行期间检查提醒，请保持页面打开。"}
            上课提醒在「我的」中设置。
          </p>
          <button
            className="soft"
            onClick={() =>
              permission()
                .then(() =>
                  tip(window.Connect ? "请确认系统通知权限" : "已开启通知"),
                )
                .catch((e) => tip(e.message))
            }
          >
            <Bell size={18} />
            允许系统通知
          </button>
          <div className="row">
            <button className="soft grow" onClick={() => open("task", "签到")}>
              签到提醒
            </button>
            <button className="soft grow" onClick={() => open("task", "洗衣")}>
              洗衣计时
            </button>
          </div>
          {data.tasks
            .filter((t) => !t.done)
            .map((t) => (
              <button
                key={t.id}
                className="line"
                onClick={() =>
                  finish(
                    { tasks: data.tasks.filter((a) => a.id !== t.id) },
                    "已移除提醒",
                  )
                }
              >
                <span>
                  {t.title}
                  <small>
                    {new Date(t.at).toLocaleString()} ·{" "}
                    {t.at <= now ? "已到时" : t.kind}
                  </small>
                </span>
                <span>移除</span>
              </button>
            ))}
          {data.parcels
            .filter((p) => p.remind && p.status === "待取件")
            .map((p) => (
              <button
                className="line"
                key={p.id}
                onClick={() => open("package", p)}
              >
                {p.carrier} · 取件
                <small>{new Date(p.remind).toLocaleString()}</small>
              </button>
            ))}
          {data.lead > 0 &&
            all
              .filter((c) => c.at > now)
              .slice(0, 5)
              .map((c) => (
                <button
                  className="line"
                  key={c.id + c.on}
                  onClick={() => open("event", c)}
                >
                  {c.name}
                  <small>
                    {md(c.on)} {c.start} · 提前 {data.lead} 分钟
                  </small>
                </button>
              ))}
          {!ctx.due && !ctx.alarms.some((t) => t.at > now) && (
            <p>暂无待处理提醒</p>
          )}
        </>
      );
    case "privacy":
      return (
        <>
          <p>
            信大通是独立开发的校园工具，非学校官方应用。课表、包裹及记录在当前设备本地加密保存。清除应用或浏览器数据将使这些内容丢失。
          </p>
          <p>
            取件通知仅在授权后于手机本地识别。点查件会将运单号复制到系统剪贴板，由你粘贴到官方应用。同步校历和承运商目录无需发送个人记录。相机和文件仅用于本机识别。扫描历史不保存二维码原文。请勿输入密码、支付口令或验证码。打开外部链接后适用对应平台的隐私政策。
          </p>
          <button
            className="danger"
            onClick={() =>
              confirm(
                "永久删除本机课表、包裹、记录、提醒与偏好？此操作无法撤销。",
                () => {
                  window.Connect?.setParcelOptions?.(false, false, true);
                  erase();
                },
              )
            }
          >
            清除全部本地数据
          </button>
        </>
      );
    case "confirm":
      return (
        <>
          <p>{x.message}</p>
          <div className="row">
            <button className="soft grow" onClick={ctx.back}>
              取消
            </button>
            <button className="primary grow" onClick={x.action}>
              确认
            </button>
          </div>
        </>
      );
  }
}
function App({ seed }) {
  useEffect(() => { window.startupReady(); }, []);
  let [data, set] = useState(seed),
    [now, tick] = useState(Date.now),
    [page, tab] = useState(0),
    [stack, push] = useState([]),
    [selected, select] = useState(dateKey(new Date())),
    [toast, tell] = useState(""),
    [failed, fail] = useState(false);
  let timer = useRef(),
    last = useRef(Date.now()),
    sheet = useRef();
  let today = dateKey(new Date(now)),
    term =
      data.term || activeTerm(today, data.calendar)?.start || termFor(today);
  let all = useMemo(() => schedule(data.courses), [data.courses]);
  let alarms = useMemo(() => reminders(data, all), [data, all]);
  let due = alarms.some((t) => t.at <= now && !t.label.startsWith("上课"));
  let top = stack[stack.length - 1];
  function tip(s) {
    tell(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => tell(""), 3000);
  }
  const importing = useRef(false);
  useEffect(() => {
    const bridge = window.Connect;
    if (!bridge?.parcelEvents) return;
    function receive() {
      if (document.hidden) return;
      if (bridge.goParcels()) {
        push([]);
        tab(3);
        window.scrollTo(0, 0);
      }
      if (importing.current) return;
      let incoming = JSON.parse(bridge.parcelEvents());
      if (!incoming.length) return;
      importing.current = true;
      set((d) => ({
        ...d,
        parcels: mergeParcels(d.parcels, incoming),
        pendingAck: incoming.map((t) => t.event),
      }));
    }
    receive();
    const handle = setInterval(receive, 2600);
    document.addEventListener("visibilitychange", receive);
    return () => {
      clearInterval(handle);
      document.removeEventListener("visibilitychange", receive);
    };
  }, []);
  function update(delta) {
    set((d) => ({ ...d, ...delta }));
  }
  function open(kind, x) {
    push((s) => [...s, { kind, x }]);
  }
  function back() {
    push((s) => s.slice(0, -1));
  }
  function finish(delta, message) {
    update(delta);
    push([]);
    tip(message);
  }
  function go(i) {
    if (i === 2) return open("scan");
    if (i === 1) select(today);
    tab(i);
    window.scrollTo(0, 0);
  }
  function log(h) {
    set((d) => ({
      ...d,
      history: [h, ...d.history].slice(0, 80),
      uses: h.kind
        ? { ...d.uses, [h.kind]: (d.uses[h.kind] || 0) + 1 }
        : d.uses,
    }));
  }
  function useService(kind) {
    log({
      kind,
      id: id(),
      title:
        services[kind].label + " · " + platforms[services[kind].platform].name,
      at: Date.now(),
    });
    open("service", kind);
  }
  function sign(p) {
    finish(
      {
        parcels: data.parcels.map((x) =>
          x.id === p.id
            ? {
                ...p,
                status: "已签收",
                remind: 0,
                log: [{ at: Date.now(), status: "已签收" }, ...(p.log || [])],
              }
            : x,
        ),
      },
      "已签收，可在快递详情中修改",
    );
  }
  async function copy(value) {
    try {
      await navigator.clipboard.writeText(value);
      tip("已复制");
    } catch {
      tip("请长按内容复制");
    }
  }
  let ctx = {
    data,
    now,
    today,
    term,
    selected,
    select,
    all,
    open,
    go,
    update,
    tip,
    finish,
    back,
    copy,
    useService,
    log,
    sign,
    dismiss: () => push([]),
    due,
    alarms,
    confirm: (message, action) => open("confirm", { message, action }),
  };
  useEffect(() => {
    let i = setInterval(() => tick(Date.now()), 4000);
    return () => clearInterval(i);
  }, []);
  useEffect(() => {
    const { pendingAck, ...snapshot } = data;
    save(snapshot)
      .then(() => {
        fail(false);
        if (pendingAck) {
          window.Connect?.parcelAck(JSON.stringify(pendingAck));
          importing.current = false;
          set((d) =>
            d.pendingAck === pendingAck ? { ...d, pendingAck: undefined } : d,
          );
        }
      })
      .catch(() => {
        fail(true);
        importing.current = false;
      });
    syncNative(alarms);
  }, [data]);
  useEffect(() => {
    for (let t of alarms)
      if (t.at <= now && t.at > last.current) {
        tip(t.label + " · 时间到了");
        alertNow(t.label).catch(() => {});
      }
    last.current = now;
  }, [now]);
  useEffect(() => {
    let dark = matchMedia("(prefers-color-scheme:dark)");
    function apply() {
      document.documentElement.dataset.mode =
        data.theme === "auto" ? (dark.matches ? "dark" : "light") : data.theme;
    }
    apply();
    if (!dark.addEventListener) {
      dark.addListener(apply);
      return () => dark.removeListener(apply);
    }
    dark.addEventListener("change", apply);
    return () => dark.removeEventListener("change", apply);
  }, [data.theme]);
  useEffect(() => {
    document.body.style.overflow = top ? "hidden" : "";
    window.goBack = () => {
      if (top) {
        back();
        return true;
      }
      if (page) {
        go(0);
        return true;
      }
      return false;
    };
    function key(e) {
      if (e.key === "Escape") window.goBack();
    }
    document.addEventListener("keydown", key);
    if (sheet.current) {
      sheet.current.scrollTop = 0;
      sheet.current
        .querySelector(".bar button")
        ?.focus({ preventScroll: true });
    }
    return () => document.removeEventListener("keydown", key);
  }, [top, page]);
  let Page = [Home, Schedule, null, Parcels, Profile][page];
  return (
    <>
      <main inert={!!top} key={page}>
        <Page ctx={ctx} />
      </main>
      <nav inert={!!top}>
        {[House, CalendarDays, ScanLine, Package, UserRound].map((Icon, i) => (
          <button
            key={i}
            className={i === 2 ? "scan" : i === page ? "active" : ""}
            onClick={() => go(i)}
          >
            <span>
              <Icon
                size={i === 2 ? 30 : 23}
                strokeWidth={i === page ? 2.5 : 2}
              />
            </span>
            {["首页", "课表", "万能扫码", "快递", "我的"][i]}
          </button>
        ))}
      </nav>
      {top && (
        <div
          className="scrim"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) push([]);
          }}
        >
          <section
            className="sheet"
            role="dialog"
            aria-modal="true"
            ref={sheet}
          >
            <div className="bar">
              {stack.length > 1 && (
                <button className="circle" aria-label="返回" onClick={back}>
                  <ArrowLeft size={18} />
                </button>
              )}
              <h2>
                {top.x?.id && top.kind === "course"
                  ? "编辑课程"
                  : top.x?.id && top.kind === "parcel"
                    ? "编辑快递"
                    : titles[top.kind]}
              </h2>
              <button
                className="circle"
                aria-label="关闭"
                onClick={() => push([])}
              >
                <X size={18} />
              </button>
            </div>
            <Panel key={stack.length + top.kind} ctx={ctx} {...top} />
          </section>
        </div>
      )}
      {(toast || failed) && (
        <div className="toast" role="status">
          {failed ? "本机保存失败，请检查存储空间" : toast}
        </div>
      )}
    </>
  );
}
load()
  .then((seed) =>
    createRoot(document.getElementById("root"), {
      onUncaughtError: () => window.startupFailed("UI"),
    }).render(<App seed={seed} />),
  )
  .catch((e) => {
    console.error(e);
    window.startupFailed("DATA");
  });
if (import.meta.env.PROD && !window.Connect && "serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js").catch(console.error);
