import { platforms, route } from "./adapters.js";
export const choices = ["water", "bike", "wash", "learn"];
export function appName(key) {
  return key === "bike" ? "微信" : platforms[key]?.name;
}
export function handoff(result, bridge, auto = true) {
  if (
    !auto ||
    !bridge ||
    !choices.includes(result.platform) ||
    !result.link ||
    result.blocked
  )
    return null;
  let checked = route(result.link);
  if (checked.platform !== result.platform || !checked.link) return null;
  let key = result.platform,
    pkg = platforms[key].pkg;
  // WeChat is a launcher fallback, never a generic handler for a bike QR.
  try {
    if (key !== "bike" && bridge.openCampusLink?.(pkg, checked.link))
      return "link";
    return bridge.launch(pkg) ? "app" : "missing";
  } catch {
    return "missing";
  }
}
