#!/bin/sh
set -eu
cd "$(dirname "$0")"
if [ "$(id -u)" = 0 ]; then
    echo "Run as your normal desktop user." >&2
    exit 1
fi
app="$HOME/.local/share/libre-panel-gt360m"
config="${XDG_CONFIG_HOME:-$HOME/.config}/libre-panel"
menu="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
mkdir -p "$app" "$config/themes" "$menu"
cp -a runtime/. "$app/"
for folder in presets/*; do
    if [ ! -e "$config/themes/${folder##*/}" ]; then
        cp -R "$folder" "$config/themes/"
    fi
done
if [ ! -e "$config/config.toml" ]; then
    cat > "$config/config.toml" <<'CONFIG'
theme = "gt360m-cps-strip"
fps = 1
refresh_ms = 1000
check_updates = false
tray_icon = true
window_close = "background"
window_minimize = "background"
[device]
model = "pccooler-gt360m"
brightness = 100
orientation = "landscape"
CONFIG
fi
cat > "$menu/libre-panel-gt360m.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=Libre Panel GT360M
Exec="$app/libre-panel" tray
Icon=$app/share/libre-panel/assets/libre-panel.png
StartupWMClass=libre-panel
Terminal=false
Categories=System;Monitor;
DESKTOP
printf '%s\n' 'SUBSYSTEM=="usb", ENV{DEVTYPE}=="usb_device", ATTR{idVendor}=="1d6b", ATTR{idProduct}=="013d", ATTR{product}=="USB Display Device", TAG+="uaccess"' | sudo tee /etc/udev/rules.d/70-libre-panel-gt360m.rules >/dev/null
sudo udevadm control --reload-rules
sudo udevadm trigger --action=change --subsystem-match=usb --attr-match=idVendor=1d6b --attr-match=idProduct=013d
echo "Open Libre Panel GT360M in the application menu."
