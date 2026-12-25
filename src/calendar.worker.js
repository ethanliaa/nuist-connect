import { ics } from "./ics.js";
self.onmessage = async (e) => {
  try {
    self.postMessage({ items: await ics(e.data) });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
