export function reminders(data, all) {
  return [
    ...data.tasks
      .filter((t) => !t.done)
      .map((t) => ({ at: t.at, label: t.kind + "提醒", id: t.id })),
    ...data.parcels
      .filter((p) => p.status === "待取件" && p.remind)
      .map((p) => ({ at: p.remind, label: "取件提醒", id: p.id })),
    ...(data.lead
      ? all.map((c) => ({
          at: c.at - data.lead * 60000,
          label: "上课提醒",
          id: c.id + c.on,
        }))
      : []),
  ].sort((a, b) => a.at - b.at);
}
export function syncNative(list) {
  let upcoming = list.filter((t) => t.at > Date.now()).slice(0, 48);
  window.Connect?.schedule(JSON.stringify(upcoming));
}
export async function permission() {
  if (window.Connect) {
    window.Connect.notifyAccess();
    return;
  }
  if (!("Notification" in window)) throw Error("当前环境仅支持应用内提醒");
  let access = await Notification.requestPermission();
  if (access !== "granted") throw Error("请在系统设置中允许通知");
}
export async function alertNow(title) {
  if (!window.Connect && window.Notification?.permission === "granted") {
    let reg = await navigator.serviceWorker?.getRegistration();
    if (reg)
      await reg.showNotification("信大通 · " + title, {
        body: "打开信大通查看详情",
      });
    else new Notification("信大通 · " + title);
  }
}
