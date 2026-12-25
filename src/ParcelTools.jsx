import React, { useState, useEffect } from "react";
import { Truck, ChevronRight, Bell, ArrowUpRight } from "lucide-react";
import { carrierSite, cainiao } from "./free";
const native = window.Connect;
function settings() {
  try {
    return JSON.parse(native.parcelOptions());
  } catch {
    return {};
  }
}
export function FreeTrack({ p, ctx }) {
  const site = carrierSite(p.carrier);
  const [failed, fail] = useState(null);
  async function visit(target) {
    const [name, url] = target;
    if (!p.num) return;
    try {
      if (native?.copyWaybill) {
        if (!native.copyWaybill(p.num)) throw Error();
      } else await navigator.clipboard.writeText(p.num);
    } catch {
      fail(target);
      return;
    }
    if (name === "菜鸟" && native?.launch("com.cainiao.wireless")) return;
    if (native) window.open(url, "_blank", "noopener,noreferrer");
    else window.location.assign(url);
  }
  return (
    <div className="online">
      <div className="row">
        <Truck size={18} />
        <b>查物流</b>
      </div>
      {p.num ? (
        <>
          {[...(site ? [site] : []), ["菜鸟", cainiao]].map((t) => (
            <button key={t[0]} className="soft" onClick={() => visit(t)}>
              复制单号并打开{t[0]}
              <ArrowUpRight size={16} />
            </button>
          ))}
          {failed && (
            <>
              <small>剪贴板不可用，请长按下方单号复制。</small>
              <div className="raw">{p.num}</div>
              <a
                className="soft"
                target="_blank"
                rel="noreferrer"
                href={failed[1]}
              >
                前往{failed[0]}
              </a>
            </>
          )}
          <small>打开后粘贴运单号查询。信大通不会上传单号或取件码。</small>
        </>
      ) : (
        <button className="soft" onClick={() => ctx.open("parcel", p)}>
          补充运单号
        </button>
      )}
    </div>
  );
}
export function NoticeEntry({ ctx }) {
  const s = settings();
  return (
    <button className="line" onClick={() => ctx.open("binding")}>
      <Bell size={18} />
      <span className="grow">
        {native ? "自动识别取件通知" : "取件通知与查物流"}
      </span>
      <small>
        {native
          ? s.enabled && s.access
            ? "已开启"
            : s.enabled
              ? "待授权"
              : "未开启"
          : "使用说明"}
      </small>
      <ChevronRight />
    </button>
  );
}
export function NoticeSettings({ ctx }) {
  let [s, set] = useState(settings);
  useEffect(() => {
    if (!native) return;
    let timer = setInterval(() => set(settings()), 1500);
    return () => clearInterval(timer);
  }, []);
  function configure(enabled, sms, arrival) {
    native.setParcelOptions(enabled, sms, arrival);
    set(settings());
  }
  return (
    <>
      {native ? (
        <>
          <h2>自动识别取件通知</h2>
          <p>
            系统通知使用权允许读取所有通知。信大通只识别菜鸟、顺丰速运、淘宝、京东和拼多多的新取件通知。短信通知需单独开启，不读取收件箱。
          </p>
          <p>
            仅在本机提取取件码、快递公司、驿站和单号，不保存原文。通知被隐藏或没有取件码时，请手动添加。
          </p>
          <div className="settings">
            <label className="line">
              自动识别
              <input
                role="switch"
                type="checkbox"
                checked={!!s.enabled}
                onChange={(e) => configure(e.target.checked, false, true)}
              />
            </label>
            {s.enabled && (
              <>
                <label className="line">
                  包含默认短信应用的通知
                  <input
                    role="switch"
                    type="checkbox"
                    checked={!!s.sms}
                    onChange={(e) =>
                      configure(true, e.target.checked, s.arrival)
                    }
                  />
                </label>
                <label className="line">
                  包裹到达提醒
                  <input
                    role="switch"
                    type="checkbox"
                    checked={!!s.arrival}
                    onChange={(e) => {
                      configure(true, s.sms, e.target.checked);
                      if (e.target.checked) native.notifyAccess();
                    }}
                  />
                </label>
              </>
            )}
          </div>
          {s.enabled && !s.access && (
            <p>还差一步，请在系统列表里选择「信大通」，允许通知使用权。</p>
          )}
          {(s.enabled || s.access) && (
            <button
              className={s.access ? "soft" : "primary"}
              onClick={() => native.parcelSettings(false)}
            >
              {s.access ? "管理系统通知使用权" : "去系统授权"}
            </button>
          )}
          {s.enabled && s.arrival && !s.post && (
            <button
              className="soft"
              onClick={() => native.parcelSettings(true)}
            >
              允许信大通发送提醒
            </button>
          )}
          <small>
            关闭自动识别会清除尚未导入的通知，已保存的包裹会保留。可在系统设置中撤销通知使用权。
          </small>
        </>
      ) : (
        <>
          <h2>粘贴取件通知</h2>
          <p>网页版和桌面版支持手动粘贴。自动识别新通知需要安装 Android 版。</p>
        </>
      )}
      <p>
        在包裹详情中点击「复制单号并打开」，进入菜鸟或快递公司官网后粘贴单号。无需购买查件服务。
      </p>
      <button className="soft" onClick={() => ctx.open("parcel")}>
        手动添加快递
      </button>
    </>
  );
}
