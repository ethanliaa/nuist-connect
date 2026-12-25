import React, { useState, useRef, useEffect } from "react";
import { ScanLine, Images, Camera, History } from "lucide-react";
import jsQR from "jsqr";
function decode(source, w, h) {
  let canvas = document.createElement("canvas");
  let scale = Math.min(1, 1280 / Math.max(w, h));
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  let ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  let data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return jsQR(data.data, data.width, data.height)?.data;
}
export default function Scanner({ onRead, history, extra, automatic }) {
  let sent = useRef(false);
  function deliver(raw) {
    if (sent.current) return;
    if (!raw.trim() || raw.length > 4096) {
      show("二维码为空或内容过长");
      return;
    }
    sent.current = true;
    video.current?.srcObject?.getTracks().forEach((track) => track.stop());
    onRead(raw);
  }
  let video = useRef(),
    [error, show] = useState(""),
    [epoch, reset] = useState(0);
  useEffect(() => {
    let stopped = false,
      stream,
      handle;
    let v = video.current;
    function off() {
      stopped = true;
      clearTimeout(handle);
      stream?.getTracks().forEach((t) => t.stop());
    }
    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
          },
        });
        if (stopped) return off();
        v.srcObject = stream;
        await v.play();
        function tick() {
          if (stopped || sent.current) return;
          if (v.readyState >= 2) {
            let value = decode(v, v.videoWidth, v.videoHeight);
            if (value) {
              deliver(value);
              if (sent.current) {
                off();
                return;
              }
              return;
            }
          }
          handle = setTimeout(tick, 210);
        }
        tick();
      } catch {
        if (!stopped) show("相机不可用，请检查权限或从相册识别");
      }
    }
    function visibility() {
      if (document.hidden) off();
      else reset((n) => n + 1);
    }
    document.addEventListener("visibilitychange", visibility);
    start();
    return () => {
      off();
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [epoch]);
  async function image(e) {
    let file = e.target.files[0];
    if (!file) return;
    e.target.value = "";
    try {
      if (file.size > 16e6) throw Error();
      let bitmap = await createImageBitmap(file);
      let result = decode(bitmap, bitmap.width, bitmap.height);
      bitmap.close();
      if (result) deliver(result);
      else show("未识别到标准二维码。小程序码请用微信扫一扫");
    } catch {
      show("请使用清晰的二维码图片（16 MB 以内）");
    }
  }
  return (
    <>
      <div className="viewer">
        <video muted autoPlay playsInline ref={video} />
        <ScanLine size={180} strokeWidth={0.5} />
      </div>
      <p>
        {error ||
          (window.Connect && automatic
            ? "识别到已知平台链接后将自动打开对应应用"
            : "将二维码放入框内 · 仅在本机识别")}
      </p>
      <div className="row">
        <label className="soft grow">
          <Images />
          相册识别
          <input type="file" hidden accept="image/*" onChange={image} />
        </label>
        <button
          className="soft grow"
          onClick={() => {
            show("");
            reset(epoch + 1);
          }}
        >
          <Camera />
          重启相机
        </button>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          deliver(new FormData(e.target).get("text"));
        }}
      >
        <div className="row">
          <input
            name="text"
            required
            maxLength={4096}
            placeholder="粘贴二维码内容或单号"
          />
          <button className="primary">识别</button>
        </div>
      </form>
      {extra}
      <button className="line" onClick={history}>
        <History />
        扫描记录
      </button>
    </>
  );
}
