import React, { useState } from "react";
import { choices, appName, handoff } from "./handoff";
import { platforms, launch } from "./adapters";
import { ArrowUpRight } from "lucide-react";
export function AppChoices({ ctx }) {
  if (!window.Connect) return null;
  return (
    <div className="quickOpen">
      <small>小程序码或设备编号可直接选择应用</small>
      <div>
        {choices.map((key) => (
          <button
            className="soft"
            key={key}
            onClick={() => {
              if (window.Connect.launch(platforms[key].pkg)) {
                ctx.dismiss();
              } else ctx.tip("未找到" + appName(key) + "，请检查是否安装");
            }}
          >
            {key === "bike" ? "微信 · 7MA" : appName(key)}
          </button>
        ))}
      </div>
    </div>
  );
}
export function Jump({ result }) {
  const [state, set] = useState(result.jump);
  const key = result.platform,
    p = platforms[key],
    label = appName(key);
  return (
    <div className="quickOpen">
      {state === "missing" ? (
        <p>未能打开{label}，请先确认已安装并允许运行。</p>
      ) : state === "link" ? (
        <p>已将本次链接交给{label}，请在应用内核对。</p>
      ) : state === "app" ? (
        <p>
          {key === "bike"
            ? "已打开微信。请在微信里扫码或搜索「7MA出行」。"
            : "已打开" + label + "。若未进入对应页面，请用应用内的扫一扫。"}
        </p>
      ) : (
        <p>可在{label}中继续操作。</p>
      )}
      <button
        className="primary"
        onClick={() =>
          set(
            handoff(result, window.Connect) ||
              (window.Connect.launch(p.pkg) ? "app" : "missing"),
          )
        }
      >
        打开{label}
        <ArrowUpRight size={17} />
      </button>
      {state === "missing" && (
        <button
          className="soft"
          onClick={() => launch(key === "bike" ? "wechat" : key)}
        >
          查看{label}官方入口
        </button>
      )}
    </div>
  );
}
