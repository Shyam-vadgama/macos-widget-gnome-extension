# macOS Widget Extension for GNOME

A premium GNOME Shell extension that brings authentic macOS Sonoma-style desktop widgets to your Linux desktop. Featuring real frosted-glass effects (blur), elegant typography, and a highly polished UI.

![macOS Widgets for GNOME](https://raw.githubusercontent.com/shyam-cli/macos-widget-extension/main/preview.png) *(Preview image placeholder)*

## ✨ Features

- **Authentic macOS Sonoma Aesthetic**: Precision-crafted cards with squircle corners (24px radius), subtle inner shines, and realistic shadows.
- **Working Frosted Glass (Blur)**: Powered by `Shell.BlurEffect` for a genuine glassmorphism look that adapts to your wallpaper.
- **Dynamic MacOS Home Widget**: A comprehensive panel including:
  - **Clock & Date**: Ultra-light Apple-style typography.
  - **Battery Gauge**: Color-coded levels with charging indicators.
  - **Calendar**: Featuring the iconic red "Today" circle.
  - **Music/Now Playing**: MPRIS integration (supports Spotify, VLC, etc.) with playback controls.
  - **System Stats**: Live Memory, CPU, and Uptime monitoring.
- **High Customizability**: Adjust position, anchor, and individual widget styles via the preferences menu.

## 🚀 Installation

### 1. Install Dependencies

For the Music widget to work correctly, ensure `playerctl` is installed:

- **Fedora**: `sudo dnf install playerctl`
- **Ubuntu/Debian**: `sudo apt install playerctl`
- **Arch**: `sudo pacman -S playerctl`

### 2. Manual Installation

1. Download the extension source.
2. Move the folder to your local extensions directory:
   ```bash
   mkdir -p ~/.local/share/gnome-shell/extensions/
   cp -r macos-widget-extension@your-uuid ~/.local/share/gnome-shell/extensions/
   ```
3. Restart GNOME Shell:
   - On **X11**: Press `Alt+F2`, type `r`, and hit `Enter`.
   - On **Wayland**: Log out and log back in.
4. Enable the extension using **Extensions** or **GNOME Tweaks**.

## ⚙️ Configuration

Open the **Preferences** dialog for the extension to:
- Add or remove widgets.
- Change the grid layout or free-positioning mode.
- Fine-tune blur intensity, background opacity, and font settings.
- Configure anchors (e.g., Top Right, Center, etc.) to keep widgets exactly where you want them.

## 🛠 Troubleshooting

- **Blur not appearing?** Ensure your GNOME Shell version supports `Shell.BlurEffect` (GNOME 40+).
- **Music info missing?** Make sure `playerctl` is installed and a media player is running.
- **Widgets overlapping?** Use the "Grid Mode" in settings to snap widgets to a structured layout.

## 📜 License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.

---
*Made with ❤️ for the GNOME community.*
