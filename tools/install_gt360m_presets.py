"""Install the four GT360M user themes from CPS-Display's extracted resources/static/mcu."""
import argparse
import json
import os
from pathlib import Path
import subprocess

from PIL import Image, ImageOps


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mcu", type=Path, nargs="?", help="Optional CPS artwork directory")
    parser.add_argument("--themes", type=Path, default=Path(os.getenv("XDG_CONFIG_HOME", Path.home() / ".config")) / "libre-panel/themes")
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    module = root / "data/editor/app/views/home/gt360m-theme.js"
    build = """
    import {readFileSync} from "node:fs";
    const code = readFileSync(new URL(process.argv[1])).toString("base64");
    const {makeTheme,presetId} = await import("data:text/javascript;base64," + code);
    const labels={"cpu.temp":"CPU 温度","gpu.temp":"GPU 温度"};
    const names={side:"CPS · 侧栏双仪表",strip:"CPS · 底部信息条",large:"CPS · 大字仪表",photo:"CPS · 纯壁纸"};
    console.log(JSON.stringify(Object.entries(names).map(([layout,name]) =>
      [presetId(layout),makeTheme(layout,"wallpaper.png",["cpu.temp","gpu.temp"],name,labels)])));
    """
    themes = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", build, module.as_uri()], text=True))
    if args.mcu is None:
        gradient = Image.linear_gradient("L").resize((320, 240))
        art = branded = ImageOps.colorize(gradient, "#103c58", "#0a101c")
    else:
        with Image.open(args.mcu / "320X240(4).png") as clean, Image.open(args.mcu / "320X240(2).jpg") as strip:
            art = clean.convert("RGB")
            if art.size != (320, 240) or strip.size != art.size:
                parser.error("Expected the 320×240 GT360M assets")
            branded = art.copy()
            logo = (10, 12, 64, 42)
            branded.paste(strip.crop(logo), logo)
    for theme_id, theme in themes:
        folder = args.themes / theme_id
        folder.mkdir(parents=True, exist_ok=True)
        if (folder / "theme.json").exists():
            print(f"Preserving existing theme {theme_id}")
            continue
        (art if theme_id.endswith("-photo") else branded).save(folder / "wallpaper.png")
        (folder / "theme.json").write_text(json.dumps(theme, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(theme_id)


if __name__ == "__main__":
    main()
