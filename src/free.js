const sites = [
  ["顺丰", "https://www.sf-express.com/chn/sc/waybill/list"],
  ["中通", "https://www.zto.com/check"],
  ["圆通", "https://www.yto.net.cn/"],
  ["申通", "https://www.sto.cn/pc"],
  ["韵达", "https://www.yundaex.com/"],
  ["京东", "https://www.jdl.com/"],
  ["极兔", "https://www.jtexpress.com.cn/"],
  ["德邦", "https://www.deppon.com/"],
  ["EMS", "https://www.ems.com.cn/"],
  ["邮政", "https://www.ems.com.cn/"],
];
export function carrierSite(name = "") {
  return sites.find(([k]) => name.toUpperCase().startsWith(k)) || null;
}
export const cainiao = "https://www.guoguo-app.com/";
export function mergeParcels(old, incoming) {
  let list = [...old];
  for (const item of incoming) {
    if (!item.code || !item.event || !Number.isFinite(item.at)) continue;
    let same = list.findIndex((p) => p.event === item.event);
    if (same < 0 && item.num)
      same = list.findIndex(
        (p) => p.num?.toUpperCase() === item.num.toUpperCase(),
      );
    if (same < 0)
      same = list.findIndex(
        (p) =>
          !(p.num && item.num) &&
          p.code === item.code &&
          Math.abs(item.at - (p.log?.[0]?.at || 0)) < 3 * 86400000 &&
          (!p.address || !item.address || p.address === item.address) &&
          (!p.carrier ||
            !item.carrier ||
            ["菜鸟", "丰巢", "其他快递"].includes(p.carrier) ||
            ["菜鸟", "丰巢"].includes(item.carrier) ||
            p.carrier.startsWith(item.carrier)),
      );
    const p = list[same];
    if (p?.status === "已签收" || p?.event === item.event) continue;
    const status = "待取件";
    const result = {
      ...p,
      id: p?.id || item.event,
      event: item.event,
      num: p?.num || item.num || "",
      code: item.code,
      carrier:
        p?.carrier && p.carrier !== "其他快递"
          ? p.carrier
          : item.carrier || "其他快递",
      address: p?.address || item.address || "",
      status,
      log:
        p?.status === status && p?.code === item.code
          ? p.log
          : [{ status, source: "通知识别", at: item.at }, ...(p?.log || [])],
    };
    if (same >= 0) list[same] = result;
    else list.unshift(result);
  }
  return list;
}
