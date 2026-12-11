# LibrePanel-GT360M

面向 **超频三（PCCOOLER / CPS）GT360M 2.8 英寸水冷屏**（`320×240`，USB HID `1d6b:013d`）的 **Linux / Ubuntu 原生驱动与适配版**。

> An independent Linux/Ubuntu community edition of [Libre Panel](https://github.com/syntensa/libre-panel) tailored for the **PCCOOLER GT360M 2.8" AIO LCD** (`320×240`, USB HID `1d6b:013d`). Controls the LCD display only; pump and fan PWM curves remain managed by your motherboard BIOS / fan controller.

**[下载最新 Ubuntu x86-64 发布包](https://github.com/Coffmeteor/LibrePanel-GT360M/releases/latest)**

---

## 与上游 `libre-panel` 的关系

本项目基于开源项目 **[syntensa/libre-panel](https://github.com/syntensa/libre-panel)**（Apache-2.0 协议）二次开发而来，完整保留其 `LICENSE` 与 `NOTICE.md`：

- **直接复用的上游核心能力**：Rust 渲染引擎、Linux 硬件传感器采集（`coretemp` / `k10temp` / `nct6775` / `nct6799` / NVML / `hwmon`）、MPRIS 音乐联动、天气/地球/AI 助手监控模块，以及本地 Web 主题编辑器。
- **本仓库的定位**：不是通用多品牌副屏工具，而是专注把 **GT360M（`1d6b:013d`）** 在 Ubuntu/Linux 上的 USB 通信协议、动态视频壁纸、原生 `320×240` 主题布局和桌面交互打磨到开箱即用。

### 与上游 `libre-panel` 的主要差别

| 维度 | 上游 `syntensa/libre-panel` | 本仓库 `Coffmeteor/LibrePanel-GT360M` |
|---|---|---|
| **目标硬件** | TURZX / Turing Smart Screen / WeAct / Kipye / AIGO 等通用副屏 | 专注 **PCCOOLER GT360M 2.8"**（`1d6b:013d`，`USB Display Device`），仅控制屏幕显示（不碰水泵/风扇调速） |
| **USB 驱动与心跳机制** | AIGO 驱动在推图期间每 5 秒发送一次 `STATE all 1` 心跳并读取中断 IN | 基于 Windows 官方 CPS Display 的 `usbmon` 实测抓包：**握手顺序为 `POST conn` → `POST power` → `POST realtimeDisplay`，进入实时显示后彻底停止 5 秒心跳与 `ep=0x81` 轮询**，消除高帧率推图时与 RTOS USB 协议栈冲突导致的死机 |
| **GIF / MP4 动态壁纸** | 无 GT360M 专用裁剪与帧率管理入口 | 新增 **Start → GT360M display** 专页：支持本地图片、GIF、MP4 上传与 4:3 交互裁剪；静态主题默认 1 FPS，动图/视频自动切换 24 FPS（安全上限 30 FPS，实测官方 Windows 端可稳跑 40–49 FPS） |
| **原生 `320×240` 主题** | 内置主题以 `1920×480`、`1280×720`、`480×480`、`480×320` 为主，无原生 `320×240` | 内置 **9 套原生 `320×240` 功能主题**（水冷监控、经典双环仪表、高对比大字、时钟日历、音乐封面、天气预报、实时地球、AI 助手监控、系统全览）+ 4 套 CPS 风格布局预设 |
| **Linux 桌面集成** | 通用跨平台窗口行为 | 针对 Ubuntu/GNOME 补充系统托盘、最小化/关闭进后台、开机自启开关与专用 udev 规则（`1d6b:013d` 免 root 访问） |

> 注：GT360（非 M 版）使用不同的 USB 协议，本项目仅针对 `1d6b:013d` 的 **GT360M** 验证通过。

---

## 内置 12 套原生 `320×240` 主题预览

### 极简工业风（无边框纯黑高质感）

![GT360M 极简工业风 3 套设计对比](docs/images/gt360m-minimal-preview.png)

| 主题 ID | 主题名称 | 风格说明 |
|---|---|---|
| `gt360m-swiss` | **GT360M · 瑞士工业黑红白** | 零圆环纯超大字排版、单点工业红、3px 细进度条 + 水泵/风扇/内存/SSD 四列底栏 |
| `gt360m-ultra` | **GT360M · 钛白琥珀 Ultra** | 纯黑底 + 4px 极细钛白/琥珀橙双弧、无卡片框大留白 |
| `gt360m-noir-gold` | **GT360M · 黑金典藏 Noir** | 哑光黑底、居中大时钟 + 3px 香槟金细弧线 |

### 全功能套件（9 套）

![GT360M 9 套原生 320x240 主题预览](docs/images/gt360m-themes-preview.png)

| 主题 ID | 主题名称 | 说明 |
|---|---|---|
| `gt360m-cooler` | **GT360M · 水冷散热监控** | CPU/GPU 温度功耗负载 + 水泵与三路冷排/机箱风扇转速 + 内存 |
| `gt360m-lumen` | **GT360M · 经典仪表 Lumen** | 双环形温度仪表 + 内存、水泵、冷排转速与时间 |
| `gt360m-contrast` | **GT360M · 高对比大字 Contrast** | 纯黑高对比超大数字，高温自动变橙/红 |
| `gt360m-almanac` | **GT360M · 时钟日历 Almanac** | 居中大时钟、星期/周数/日期 + 底部 CPU/GPU 温度 |
| `gt360m-encore` | **GT360M · 音乐封面 Encore** | 模糊专辑封面背景 + 圆形进度环（Linux MPRIS 联动，无播放时切时钟） |
| `gt360m-nimbus` | **GT360M · 天气预报 Nimbus** | 实时天气图标/温度 + 未来三天预报 |
| `gt360m-terra` | **GT360M · 实时地球 Terra** | NASA 实时日夜地球 + 时钟与温度 |
| `gt360m-agents` | **GT360M · AI 助手监控 Agents** | Claude Code / Codex 实时状态与额度监控 + 时钟 |
| `gt360m-studio` | **GT360M · 系统全览 Studio** | 一屏查看 CPU/GPU/内存/双磁盘/NVMe 温度与水泵转速 |

---

## 快速安装（Ubuntu x86-64）

1. 从 [Releases](https://github.com/Coffmeteor/LibrePanel-GT360M/releases/latest) 下载最新的 Linux 压缩包并解压；
2. 安装桌面依赖并运行安装脚本（用普通用户运行，仅写入 udev 规则时会请求 `sudo`）：

```sh
sudo apt install libwebkit2gtk-4.1-0 libayatana-appindicator3-1
./install.sh
```

3. 运行前请关闭其他占用水冷屏的程序（例如 Windows 虚拟机 USB 直通）；
4. 在应用菜单打开 **Libre Panel GT360M**，首次连接请等待约 10–20 秒完成握手。

### 使用提示
- **切换主题 / 自定义壁纸与视频**：在界面 **Start → GT360M display** 中可上传本地图片、GIF 或 MP4 并拖拽裁剪 4:3 区域；也可直接在主题库切换上述 9 套原生 `320×240` 主题。
- **风扇与水泵传感器**：不同主板 Super I/O（如 `nct6799` / `nct6775`）对应的 `fan.lpc.fan_*` 编号不同，可在设置 → 硬件页面查看实时转速并为水泵、冷排风扇自定义名称。
- **开机自启与托盘**：在 **Settings → Start and system** 中开关登录自启、系统托盘图标以及关闭/最小化进后台行为（GNOME 需启用 AppIndicator 扩展）。
- **导入官方 CPS 壁纸素材**（可选）：详见 [docs/HARDWARE.md#pccooler-gt360m](docs/HARDWARE.md#pccooler-gt360m)。

---

## 从源码构建

本项目针对 GT360M 的所有改动都在默认分支 `gt360m-display` 上。构建环境要求可参考上游 [CONTRIBUTING.md](CONTRIBUTING.md)：

```sh
git clone -b gt360m-display https://github.com/Coffmeteor/LibrePanel-GT360M.git
cd LibrePanel-GT360M/rust
cargo test -p lp-devices aigo
cargo build --release --bin libre-panel
```

---

## 协议实证说明（GT360M RTOS `V1.0.3`）

经由 `usbmon` 对 Windows 官方 CPS Display 实抓 234 秒（9,455 帧）确认：
- GT360M（`1d6b:013d`）运行 RTOS 固件，连接握手依次为 `POST conn 1` → `POST power 1 {"event":"resume"}` → `POST realtimeDisplay 1 {"enable":true}`；
- 进入 `realtimeDisplay` 模式后，官方驱动**不再发送 5 秒 `STATE all 1` 心跳，也不再轮询 `ep=0x81`**，仅通过 `0x5C` 分包持续推送 `320×240` JPEG 帧（实测可稳定达到 40–49 FPS、0 错误）；
- 本驱动严格复刻该线协议行为，并将帧率安全上限设为 **30 FPS**（静态主题默认 **1 FPS**）。

---

## 许可与致谢

- 遵循 **Apache License 2.0**（见 [LICENSE](LICENSE) 与 [NOTICE.md](NOTICE.md)）。
- 感谢上游项目 **[syntensa/libre-panel](https://github.com/syntensa/libre-panel)** 提供的优秀渲染与传感器基础设施。
