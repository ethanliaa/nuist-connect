import { campus } from "./campus.js";
export const platforms = {
  water: {
    name: "趣智校园",
    pkg: "com.klcxkj.zqxy",
    ios: "https://apps.apple.com/cn/app/id1264484428",
    hosts: ["china-qzxy.cn"],
    description:
      "请核对设备上的平台名称。用水、设备状态、余额、账单与充值均由趣智校园处理。暂未取得设备接口授权。",
  },
  bike: {
    name: "7MA 出行",
    pkg: "com.tencent.mm",
    url: "https://www.7mate.cn/",
    hosts: ["7mate.cn"],
    description:
      "在微信小程序搜索「7MA出行」，按车身指引开锁。骑行状态、时长、费用、还车和历史订单以小程序为准。校内直达路径待核实。",
  },
  wash: {
    name: "胖乖生活",
    pkg: "com.qiekj.user",
    ios: "https://apps.apple.com/cn/app/id1597902801",
    hosts: ["qiekj.com"],
    description:
      "设备状态、启动和支付请在胖乖生活中完成。可按机器显示的剩余时间设置本机提醒。",
  },
  learn: {
    name: "学习通",
    pkg: "com.chaoxing.mobile",
    url: "https://app.chaoxing.com/",
    hosts: ["chaoxing.com", "xuexitong.com"],
    description:
      "打开学习通，进入课程活动完成签到。身份、位置和动态码验证由学习通执行。下方可自行添加提醒，暂未同步课堂任务。",
  },
  school: {
    name: "南信大教务",
    hosts: ["jwxt.nuist.edu.cn", "jwc.nuist.edu.cn"],
    url: campus.portal,
    description: "在学校统一身份认证页面登录，导出个人课表后返回导入。",
  },
  parcel: {
    name: "快递服务",
    hosts: ["cainiao.com", "kuaidi100.com", "kdniao.com", "17track.net"],
    url: "https://www.guoguo-app.com/",
  },
  wechat: {
    name: "微信",
    pkg: "com.tencent.mm",
    url: "https://weixin.qq.com/",
    hosts: ["weixin.qq.com", "weixinbridge.com"],
    description: "小程序码请使用微信扫一扫。",
  },
};
export const services = {
  bike: { label: "骑车", platform: "bike" },
  shower: { label: "洗澡", platform: "water" },
  drink: { label: "饮水", platform: "water" },
  learn: { label: "签到", platform: "learn" },
  wash: { label: "洗衣", platform: "wash" },
  school: { label: "教务", platform: "school" },
};
export function route(input) {
  const raw = input.trim();
  if (!raw || raw.length > 4096) throw Error("请输入有效的二维码内容");
  let url;
  try {
    url = new URL(raw);
  } catch {}
  if (url) {
    if (url.protocol !== "https:" || url.username || url.password || url.port)
      return { title: "受限链接", blocked: true, raw };
    let host = url.hostname.toLowerCase();
    let platform = Object.keys(platforms).find((k) =>
      platforms[k].hosts.some((h) => host === h || host.endsWith("." + h)),
    );
    return {
      title: platforms[platform]?.name || "外部网页",
      platform,
      host,
      link: url.href,
      raw,
    };
  }
  if (
    /取件码|提货码|凭[0-9-]+|快递柜|取货码|^(SF|JD|YT|ZTO|JT|EMS)?\d{10,20}$/i.test(
      raw,
    )
  )
    return {
      title: "快递信息",
      platform: "parcel",
      parcel: parseNotice(raw),
      raw,
    };
  let hint = /趣智校园|智趣校园/.test(raw)
    ? "water"
    : /7ma出行/i.test(raw)
      ? "bike"
      : raw.includes("胖乖生活")
        ? "wash"
        : raw.includes("学习通")
          ? "learn"
          : null;
  return {
    title: hint ? "可能是" + platforms[hint].name : "文本内容",
    platform: hint,
    raw,
  };
}
export const statuses = ["待取件", "运输中", "已签收"];
export function parseNotice(text) {
  let t = text.trim();
  let code =
    t.match(
      /(?:取件码|提货码|取货码|凭|提取码|验证码取件)[为是：:\s【「]*([a-zA-Z0-9]{1,10}(?:[-－]\d{1,10}){0,3})/i,
    )?.[1] ||
    t.match(/\b\d{1,3}-\d{1,4}-\d{1,6}\b/)?.[0] ||
    "";
  let num =
    t.match(/(?:单号|运单|包裹)[为：:\s]*([a-z0-9]{8,25})/i)?.[1] ||
    t.match(/\b(?:SF|JD|YT|ZTO|JT|EMS)\d{8,20}\b/i)?.[0] ||
    (/^[0-9]{10,20}$/.test(t) ? t : "");
  let carrier =
    t.match(
      /顺丰|中通|圆通|申通|韵达|极兔|邮政|京东|德邦|菜鸟|EMS|丰巢/i,
    )?.[0] || (/^SF/i.test(num) ? "顺丰" : "");
  let address =
    t.match(
      /(?:取件地址|地址|存放于|已送达|已放在|已存入|放在|送至|已到达|到达|已到|已放至|请到|请至|前往|到|至)[为：:\s]*([^，。！,;\n]{2,45}?)(?:领取|取件|取货|[，。！,;\n]|$)/,
    )?.[1] || "";
  if (!code)
    code =
      t.match(/(?:凭|取件码|提货码)[：:\s]*([0-9]{4,8})(?![0-9])/)?.[1] || "";
  let status =
    /已签收|已取件|本人签收/.test(t) && !code
      ? "已签收"
      : code || /待取件|请.*取件/.test(t)
        ? "待取件"
        : "运输中";
  const actual = t.match(
    /顺丰|中通|圆通|申通|韵达|极兔|邮政|京东|德邦|EMS/i,
  )?.[0];
  if (!address)
    address = t.match(/【([^】]+(?:驿站|快递柜|快递站))】/)?.[1] || "";
  return { carrier: actual || carrier, address, code, num, status };
}
export function launch(key) {
  let p = platforms[key];
  if (p.pkg && window.Connect?.launch(p.pkg)) return;
  let link =
    p.url ||
    (/iPhone|iPad/.test(navigator.userAgent)
      ? p.ios
      : "https://app.mi.com/details?id=" + p.pkg);
  window.open(link, "_blank", "noopener,noreferrer");
}
