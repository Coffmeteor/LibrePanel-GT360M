import { loadSettings, saveSettings } from "../../core/settings.js";
import {
  normalTheme,
  openTheme,
  refreshThemes,
  showOnPanel,
} from "../../core/actions.js";
import { endpoints } from "../../core/api.js";
import { t } from "../../core/i18n.js";
import { store } from "../../core/state.js";
import { html, useEffect, useRef, useState } from "../../lib/preact.js";
import { navigate } from "../../shell/views.js";
import {
  width,
  height,
  layouts,
  presetId,
  personal,
  readings,
  cropAt,
  makeTheme,
} from "./gt360m-theme.js";

const names = () => ({
  side: t("Side gauges"),
  strip: t("Temperature strip"),
  large: t("Large reading"),
  photo: t("Wallpaper only"),
});
const labels = () => ({
  "cpu.temp": t("CPU temperature"),
  "gpu.temp": t("GPU temperature"),
  "cpu.load": t("CPU load"),
  "gpu.load": t("GPU load"),
  "mem.load": t("Memory usage"),
  "cpu.power": t("CPU power"),
  "gpu.power": t("GPU power"),
});
const defaults = ["cpu.temp", "gpu.temp"];
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
function toBlob(c, mime = "image/png") {
  return new Promise((resolve, reject) =>
    c.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(Error(t("Image export failed."))),
      mime,
      0.95,
    ),
  );
}
async function decode(url) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}
async function localImage(file) {
  const url = URL.createObjectURL(file);
  try {
    return await decode(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}
async function motionSource(blob, ext) {
  if (ext === "gif")
    return { image: await localImage(blob), blob, ext, custom: true };
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.loop = true;
  const url = URL.createObjectURL(blob);
  try {
    await new Promise((resolve, reject) => {
      video.onloadeddata = resolve;
      video.onerror = () =>
        reject(Error(t("This video cannot be previewed. Try an H.264 MP4.")));
      video.src = url;
    });
    video.width = video.videoWidth;
    video.height = video.videoHeight;
    return { image: video, blob, ext, custom: true };
  } finally {
    URL.revokeObjectURL(url);
  }
}
async function digest(blob) {
  const buffer = await blob.arrayBuffer();
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", buffer));
  return [...hash.slice(0, 12)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function CropBox({ image, crop, setCrop }) {
  const stage = useRef(null),
    drag = useRef(null),
    picture = useRef(null);
  useEffect(() => {
    picture.current
      .getContext("2d")
      .drawImage(image, 0, 0, picture.current.width, picture.current.height);
  }, [image]);
  const iw = image.naturalWidth,
    ih = image.naturalHeight;
  const full = cropAt(iw, ih, 1);
  const zoom = full.w / crop.w;
  const maxZoom = Math.max(1, Math.min(32, full.w / 32));
  function move(event) {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    const bounds = stage.current.getBoundingClientRect();
    const dx = ((event.clientX - d.x) * iw) / bounds.width,
      dy = ((event.clientY - d.y) * ih) / bounds.height;
    const c = d.crop;
    if (d.resize) {
      const w = clamp(
        c.w + (dx + (dy * width) / height) / 2,
        full.w / maxZoom,
        Math.min(iw - c.x, ((ih - c.y) * width) / height),
      );
      setCrop({ x: c.x, y: c.y, w, h: (w * height) / width });
    } else {
      setCrop({
        ...c,
        x: clamp(c.x + dx, 0, iw - c.w),
        y: clamp(c.y + dy, 0, ih - c.h),
      });
    }
  }
  function zoomTo(z) {
    setCrop(cropAt(iw, ih, z, crop.x + crop.w / 2, crop.y + crop.h / 2));
  }
  return html`<div
      class="gt-source"
      ref=${stage}
      style=${{
        aspectRatio: iw + "/" + ih,
        width: "min(100%, " + (360 * iw) / ih + "px)",
      }}
    >
      <canvas
        ref=${picture}
        width=${Math.min(1024, iw)}
        height=${Math.max(1, Math.round((Math.min(1024, iw) * ih) / iw))}
      />
      <div
        class="gt-crop"
        tabindex="0"
        aria-label=${t("Crop area")}
        style=${{
          left: (crop.x / iw) * 100 + "%",
          top: (crop.y / ih) * 100 + "%",
          width: (crop.w / iw) * 100 + "%",
          height: (crop.h / ih) * 100 + "%",
        }}
        onPointerDown=${(e) => {
          if (e.button !== 0) return;
          e.preventDefault();
          e.currentTarget.focus();
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = {
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            crop,
            resize: e.target.classList.contains("gt-grip"),
          };
        }}
        onPointerMove=${move}
        onLostPointerCapture=${() => {
          drag.current = null;
        }}
        onKeyDown=${(e) => {
          const dir = {
            ArrowLeft: [-1, 0],
            ArrowRight: [1, 0],
            ArrowUp: [0, -1],
            ArrowDown: [0, 1],
          }[e.key];
          if (!dir) return;
          e.preventDefault();
          const step = e.shiftKey ? 10 : 1;
          setCrop({
            ...crop,
            x: clamp(crop.x + dir[0] * step, 0, iw - crop.w),
            y: clamp(crop.y + dir[1] * step, 0, ih - crop.h),
          });
        }}
      >
        <span class="gt-grip"></span>
      </div>
    </div>
    <label class="gt-zoom"
      >${t("Zoom")}
      <input
        type="range"
        min="1"
        max=${maxZoom}
        step="0.01"
        value=${zoom}
        onInput=${(e) => zoomTo(Number(e.currentTarget.value))}
      /><output>${Math.round(zoom * 100)}%</output></label
    >
    <button class="btn" onClick=${() => setCrop(full)}>
      ${t("Center crop")}
    </button>`;
}

function Preview({ image, crop, theme, live, motion }) {
  const ref = useRef(null);
  const media = useRef(null);
  useEffect(() => {
    if (!motion || !image) return;
    media.current.replaceChildren(image);
    if (image instanceof HTMLVideoElement) image.play().catch(() => {});
    return () => image.remove();
  }, [image, motion]);
  useEffect(() => {
    if (!image || !crop) return;
    const ctx = ref.current.getContext("2d");

    ctx.clearRect(0, 0, width, height);
    if (!motion)
      ctx.drawImage(image, crop.x, crop.y, crop.w, crop.h, 0, 0, width, height);
    for (const w of theme.widgets.slice(1)) {
      ctx.fillStyle = w.color;
      if (w.type === "rect") {
        ctx.beginPath();
        ctx.roundRect(w.x, w.y, w.w, w.h, w.radius);
        ctx.fill();
      } else {
        ctx.font = "500 " + w.font_size + "px Barlow, sans-serif";
        ctx.textBaseline = "top";
        ctx.fillText(
          w.text.replace(/\{([\w.]+):\.0f\}/g, (_, k) =>
            Number.isFinite(live[k]?.value) ? Math.round(live[k].value) : "--",
          ),
          w.x,
          w.y + 2,
        );
      }
    }
  }, [image, crop, theme, live, motion]);
  return html`<div class="gt-preview">
    <div ref=${media}></div>
    <canvas
      width="320"
      height="240"
      ref=${ref}
      aria-label=${t("Panel preview")}
    ></canvas>
  </div>`;
}

export function CoolerThemes() {
  const active = useRef(normalTheme() || store.get().app?.panel?.theme);
  const initial =
    layouts.find((l) => presetId(l) === active.current) || "strip";
  const [layout, setLayout] = useState(initial),
    [slots, setSlots] = useState(defaults);
  const [image, setImage] = useState(null),
    [crop, setCrop] = useState(null),
    [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true),
    [custom, setCustom] = useState(false),
    [live, setLive] = useState({});
  const [ext, setExt] = useState("");
  const [fps, setFps] = useState(null);
  const savedRate = useRef(null);
  useEffect(() => {
    if (!(image instanceof HTMLVideoElement)) return;
    return () => {
      image.pause();
      image.removeAttribute("src");
      image.load();
    };
  }, [image]);
  const [error, setError] = useState("");
  const serial = useRef(0),
    picker = useRef(null),
    sourceBlob = useRef(null);
  async function load(getSource) {
    const ticket = ++serial.current;
    setLoading(true);
    setError("");
    try {
      const next = await getSource();
      if (ticket !== serial.current) return;
      sourceBlob.current = next.blob || null;
      setExt(next.ext || "");
      setImage(next.image);
      setCrop(next.crop || cropAt(next.image.width, next.image.height, 1));
      setCustom(Boolean(next.custom));
      if (next.layout) setLayout(next.layout);
      if (next.slots) setSlots(next.slots);
    } catch (e) {
      if (ticket === serial.current) setError(e.message || String(e));
    } finally {
      if (ticket === serial.current) setLoading(false);
    }
  }
  const stock = async (l) => ({
    layout: l,
    image: await decode(endpoints.assetUrl(presetId(l), "wallpaper.png")),
  });
  useEffect(() => {
    load(async () => {
      const settings = await loadSettings();
      savedRate.current = settings?.config?.fps
        ? Math.min(30, settings.config.fps)
        : null;
      setFps(savedRate.current);
      const pages = await endpoints.pages(1);
      const saved = pages.pages?.[0]?.theme || active.current;
      if (saved !== personal)
        return stock(layouts.find((l) => presetId(l) === saved) || initial);
      const { theme } = await endpoints.theme(personal);
      const bg = theme.widgets.find((w) => w.id === "wallpaper");
      const movie =
        /^assets\/motion-(side|strip|large|photo)-[0-9a-f]+\.(gif|mp4)$/.exec(
          bg?.src || "",
        );
      const m =
        /^assets\/crop-(side|strip|large|photo)-([0-9a-f]+)-(\d+)-(\d+)-(\d+)-(\d+)\.png$/.exec(
          bg?.src || "",
        );
      if (!m && !movie) return stock(initial);
      const response = await fetch(
        endpoints.assetUrl(
          personal,
          movie ? bg.src : "assets/source-" + m[2] + ".jpg",
        ),
      );
      if (!response.ok)
        throw Error(t("The saved wallpaper could not be loaded."));
      const blob = await response.blob();
      const slotKeys = ["", ""];
      for (const widget of theme.widgets) {
        const match = /^reading-([01])-(\w+)-(\w+)$/.exec(widget.id);
        if (match) slotKeys[Number(match[1])] = match[2] + "." + match[3];
      }
      if (movie)
        return {
          ...(await motionSource(blob, movie[2])),
          layout: movie[1],
          slots: slotKeys,
        };
      return {
        image: await localImage(blob),
        blob,
        layout: m[1],
        slots: slotKeys,
        custom: true,
        crop: { x: +m[3], y: +m[4], w: +m[5], h: +m[6] },
      };
    });
    let mounted = true;
    const readingsNow = () =>
      endpoints
        .readings(Object.keys(readings))
        .then((data) => {
          if (mounted) setLive(data.readings || {});
        })
        .catch(() => {});
    readingsNow();
    const timer = setInterval(readingsNow, 3000);
    return () => {
      mounted = false;
      ++serial.current;
      clearInterval(timer);
    };
  }, []);
  async function upload(file) {
    if (!file) return;
    await load(async () => {
      const motion = /\.(gif|mp4)$/i.exec(file.name);
      if (motion) {
        const source = await motionSource(file, motion[1].toLowerCase());
        if (fps === 1) setFps(24);
        return source;
      }
      const img = await localImage(file);
      const scale = Math.min(1, 4096 / Math.max(img.width, img.height));
      const c = canvas(
        Math.max(1, Math.round(img.width * scale)),
        Math.max(1, Math.round(img.height * scale)),
      );
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const blob = await toBlob(c, "image/jpeg");
      return { image: await localImage(blob), blob, custom: true };
    });
  }
  const title = names(),
    info = labels();
  const theme = makeTheme(layout, "", slots, t("My GT360M"), info);
  async function apply() {
    if (!image || busy || loading) return;
    setBusy(true);
    setError("");
    try {
      async function applyRate() {
        if (fps == null || fps === savedRate.current) return true;
        if (!(await saveSettings({ fps }))) return false;
        savedRate.current = fps;
        return true;
      }
      // Native presets already contain their wallpaper and default sensor choices.
      if (!custom && slots.every((s, i) => s === defaults[i])) {
        if ((await applyRate()) && (await showOnPanel(presetId(layout))))
          navigate("home");
        return;
      }
      if (store.get().dirty && store.get().doc?.id === personal)
        throw Error(t("Save your changes in Design first."));
      let blob = sourceBlob.current;
      if (!blob) {
        const full = canvas(image.width, image.height);
        full.getContext("2d").drawImage(image, 0, 0);
        blob = await toBlob(full, "image/jpeg");
      }
      const hash = await digest(blob),
        sourceName = "source-" + hash + ".jpg";
      const x = clamp(Math.round(crop.x), 0, image.width - 1),
        y = clamp(Math.round(crop.y), 0, image.height - 1);
      const w = clamp(Math.round(crop.w), 1, image.width - x),
        h = clamp(Math.round(crop.h), 1, image.height - y);
      const name = ext
        ? ["motion", layout, hash].join("-") + "." + ext
        : ["crop", layout, hash, x, y, w, h].join("-") + ".png";
      const out = canvas(width, height);
      out.getContext("2d").drawImage(image, x, y, w, h, 0, 0, width, height);
      const target = makeTheme(
        layout,
        "assets/" + name,
        slots,
        t("My GT360M"),
        info,
      );
      if (ext) target.widgets[0].fit = "cover";
      if (!(await endpoints.themes()).some((e) => e.id === personal)) {
        await endpoints.saveTheme(personal, { ...target, widgets: [] });
      }
      const assets = new Set(await endpoints.assets(personal));
      if (!ext && !assets.has("assets/" + sourceName)) {
        await endpoints.uploadAsset(
          personal,
          sourceName,
          await blob.arrayBuffer(),
        );
      }
      if (!assets.has("assets/" + name)) {
        await endpoints.uploadAsset(
          personal,
          name,
          await (ext ? blob : await toBlob(out)).arrayBuffer(),
        );
      }
      if (!(await applyRate())) return;
      await endpoints.saveTheme(personal, target, personal);
      await refreshThemes();
      if (await showOnPanel(personal)) {
        if (!store.get().dirty)
          await openTheme(personal, { ask: false, page: "normal" });
        navigate("home");
      }
    } catch (e) {
      setError(e.message || String(e));
    } finally {
      setBusy(false);
    }
  }
  return html`<div class="start gt-editor">
    <header>
      <a class="back-link" href="#/home">${t("Start")}</a>
      <h1>${t("GT360M display")}</h1>
    </header>
    <fieldset disabled=${busy} class="gt-controls">
      <legend>${t("CPS layouts")}</legend>
      <div class="gt-layouts">
        ${layouts.map(
          (l) =>
            html`<button
              class="btn"
              aria-pressed=${layout === l}
              onClick=${() => {
                if (custom) setLayout(l);
                else load(() => stock(l));
              }}
            >
              <img alt="" src=${endpoints.previewUrl(presetId(l), 160)} /><span
                >${title[l]}</span
              >
            </button>`,
        )}
      </div>
      <div class="gt-columns">
        <section>
          <h2>${t("Wallpaper")}</h2>
          <div class="gt-actions">
            <button class="btn" onClick=${() => picker.current.click()}>
              ${t("Upload image, GIF or MP4")}
            </button>
            <input
              ref=${picker}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,.mp4,.gif"
              hidden
              onChange=${(e) => {
                const f = e.currentTarget.files[0];
                e.currentTarget.value = "";
                upload(f);
              }}
            />
            ${custom &&
            html`<button class="btn" onClick=${() => load(() => stock(layout))}>
              ${t("Use CPS wallpaper")}
            </button>`}
          </div>
          ${fps !== null &&
          html`<label class="gt-rate"
              >${t("Animation frame rate")}
              <select
                value=${fps}
                onChange=${(e) => setFps(Number(e.currentTarget.value))}
              >
                ${[...new Set([1, 5, 10, 15, 24, 30, fps])]
                  .sort((a, b) => a - b)
                  .map((n) => html`<option value=${n}>${n} FPS</option>`)}
              </select></label
            >
            <p>
              ${t(
                "Applies to all themes. Static screens slow down automatically. Sensor updates are independent.",
              )}
            </p>`}
          ${ext &&
          html`<p>
            ${t(
              "Motion wallpapers loop with a centered 4:3 crop. MP4 requires FFmpeg.",
            )}
          </p>`}
          ${custom &&
          !ext &&
          image &&
          html`<p>
              ${t("Drag the frame to move it. Drag its corner to resize.")}
            </p>
            <${CropBox} image=${image} crop=${crop} setCrop=${setCrop} />`}
          ${layout !== "photo" &&
          html`<h2>${t("Display readings")}</h2>
            ${slots.slice(0, layout === "large" ? 1 : 2).map(
              (s, i) =>
                html`<label class="gt-slot">
                  ${i ? t("Second reading") : t("First reading")}<select
                    value=${s}
                    onChange=${(e) =>
                      setSlots(
                        slots.map((v, j) =>
                          i === j ? e.currentTarget.value : v,
                        ),
                      )}
                  >
                    <option value="">${t("None")}</option>
                    ${Object.keys(readings).map(
                      (k) => html`<option value=${k}>${info[k]}</option>`,
                    )}
                  </select></label
                >`,
            )}`}
        </section>
        <section>
          <h2>${t("Panel preview")} <small>320 × 240</small></h2>
          <${Preview}
            motion=${ext}
            image=${image}
            crop=${crop}
            theme=${theme}
            live=${live}
          />
        </section>
      </div>
    </fieldset>
    ${error && html`<p role="alert">${error}</p>`}
    <div>
      <button
        class="btn btn-primary"
        disabled=${busy || loading || !image}
        onClick=${apply}
      >
        ${t("Apply to cooler")}
      </button>
    </div>
  </div>`;
}
