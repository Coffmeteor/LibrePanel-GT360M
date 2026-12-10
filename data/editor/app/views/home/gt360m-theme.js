// The four compositions in CPS-Display's 320X240 MCU artwork, in panel pixels.
export const width = 320;
export const height = 240;
export const layouts = ["side", "strip", "large", "photo"];
export const presetId = (layout) => "gt360m-cps-" + layout;
export const personal = "gt360m-personal";
export const readings = {
  "cpu.temp": ["CPU", "°C"],
  "gpu.temp": ["GPU", "°C"],
  "cpu.load": ["CPU", "%"],
  "gpu.load": ["GPU", "%"],
  "mem.load": ["RAM", "%"],
  "gpu.power": ["GPU", "W"],
  "cpu.power": ["CPU", "W"],
};

export function makeTheme(layout, src, slots, name, labels) {
  const widgets = [
    { type: "image", id: "wallpaper", x: 0, y: 0, w: width, h: height, src },
  ];
  const rect = (id, x, y, w, h, radius, color) =>
    widgets.push({ type: "rect", id, x, y, w, h, radius, color });
  const text = (id, x, y, value, size, color, align = "left") =>
    widgets.push({
      type: "text",
      id,
      x,
      y,
      text: value,
      font: "builtin:Barlow-Medium",
      font_size: size,
      color,
      align,
    });
  const used = slots
    .slice(0, layout === "large" ? 1 : layout === "photo" ? 0 : 2)
    .map((key, slot) => ({ key, slot }))
    .filter(({ key }) => Object.hasOwn(readings, key));
  if (layout === "strip" && used.length) {
    rect(
      "strip",
      used.length === 2 ? 46 : 100,
      176,
      used.length === 2 ? 230 : 120,
      52,
      26,
      "#17171CDA",
    );
    if (used.length === 2) rect("divider", 159, 188, 1, 27, 0, "#666568");
  }
  used.forEach(({ key, slot }, index) => {
    const [short, unit] = readings[key];
    const value = "{" + key + ":.0f}" + unit;
    const id = "reading-" + slot + "-" + key.replace(".", "-");
    if (layout === "side") {
      const y = 66 + index * 79;
      rect("tile-" + slot, 29, y, 84, 65, 3, "#08090BA8");
      text(id, 39, y + 5, value, 28, "#FFFFFF");
      text("label-" + slot, 39, y + 36, labels[key], 14, "#FFFFFF");
    } else if (layout === "large") {
      text(id, 13, 151, value, 42, "#FFFFFF");
      text("label-" + slot, 14, 199, labels[key], 21, "#FFFFFF");
    } else {
      const x = (used.length === 2 ? 59 : 113) + index * 112;
      text("label-" + slot, x, 190, short, 16, "#F07660");
      text(id, x + 32, 183, value, 27, "#FFFFFF");
    }
  });
  return {
    format: "libre-panel-theme/1",
    name,
    display: {
      model: "pccooler-gt360m",
      orientation: "landscape",
      width,
      height,
    },
    widgets,
  };
}

// All crop coordinates use source-image pixels. Quantize only at export.
export function cropAt(iw, ih, zoom, cx = iw / 2, cy = ih / 2) {
  const w = Math.min(iw, (ih * width) / height) / Math.max(1, zoom);
  const h = (w * height) / width;
  return {
    x: Math.max(0, Math.min(iw - w, cx - w / 2)),
    y: Math.max(0, Math.min(ih - h, cy - h / 2)),
    w,
    h,
  };
}
