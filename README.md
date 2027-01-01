# Spive2D

> [!IMPORTANT]
> This repository is archived and no longer maintained. Please use its successor, [unspiv](https://github.com/lmmtrr/unspiv).

English | [日本語](README.ja.md) | [한국어](README.ko.md) | [中文](README.zh-cn.md)

https://github.com/user-attachments/assets/202c20b2-de3a-4e9c-9d11-a058b256510b

A desktop application built with Tauri for viewing and interacting with Spine skeletal animations and Live2D models.

**Key Features**:

- 📂 Drag-and-drop model loading (single folder or single compressed file: zip or 7z only)
- 📦 Direct loading/extracting from Unity asset files
- 🎭 Triple support for Spine, Live2D, and Layered Sprite (Unity files only) models
- 🔍 Automatic alpha mode detection from the atlas pages (chooses between PMA and UNPACK only; an explicit NPM setting is never overwritten)

## ⌨️ Keyboard Shortcuts

| Action                   | Shortcuts                  |
| ------------------------ | -------------------------- |
| ⚙️ Open/Close Settings   | `Q`                        |
| 🗂️ Open/Close Thumbnails | `W`                        |
| ⏮️ Previous Scene        | `A`                        |
| ⏭️ Next Scene            | `S`                        |
| ◀️ Previous Animation    | `Z`                        |
| ▶️ Next Animation        | `X`                        |
| ⏯️ Play/Pause            | `Space`                    |
| 📷 Export Image          | `E`                        |
| 🖼️ Export Image Sequence | `D`                        |
| 💾 Export Animation      | `C`                        |
| 🦴 Export Model Files    | `R`                        |
| 📝 Append to List        | `V`                        |
| 🖥️ Toggle Fullscreen     | `F11`                      |
| ❌ Exit                  | `Ctrl/Cmd+W`, `Ctrl/Cmd+Q` |

- **Append to List**: Saves the current scene text to a list. See [`py/copy_by_list.py`](py/copy_by_list.py) for processing the exported list.

## 👁️ Picking Meshes, Parts and Parameters

Hold `Ctrl` (`Cmd` on macOS) over the model to list what is under the cursor (Spine and Live2D only). What is listed depends on what the sidebar currently shows:

| Sidebar shows      | Listed items                                                                  | `←` / `→`                    |
| ------------------ | ----------------------------------------------------------------------------- | ---------------------------- |
| **Parameters**     | Parameters that move the visible meshes under the cursor, with their values   | Decrease / increase the value |
| **Parts** (Live2D) | Whole parts, including hidden ones                                            | Toggle visible/hidden        |
| Anything else      | Individual meshes (Spine attachments, Live2D Drawables), including hidden ones | Toggle visible/hidden        |

| Action                   | Input                              |
| ------------------------ | ---------------------------------- |
| 📋 Show the list         | Hold `Ctrl`                        |
| 🔼 Select an item        | `↑` / `↓` (holding Ctrl)           |
| 🔁 Toggle visible/hidden | `←` / `→`, `Enter` or `Ctrl+Click` |
| 🎚️ Adjust a parameter    | `←` / `→` (hold to repeat)         |

- Meshes/parts: `●` marks a visible item and `○` a hidden one. The selected item's region is highlighted; a hidden item is shown as an outline. The selection starts at the front-most visible item, or the back-most hidden item if nothing visible is under the cursor.
- Parameters: the region the selected parameter moves is highlighted. Each press changes the value by 1/50 of its range.
- Changes made here are also reflected in the sidebar's list.

## 🍎 Note for macOS Users

If the application displays a message saying it is damaged and cannot be opened, you may need to remove the quarantine attribute. Run the following command in your terminal:

```bash
xattr -dr com.apple.quarantine /path/to/spive2d_aarch64.app
```

## 🐧 Note for Linux Users

**GUI Method**:
To run the executable file, please turn on the **"Executable as Program"** toggle switch in the file properties and execute it with **"Run as a Program"**.

**Terminal Method**:
Alternatively, you can grant execution permission and run the application from the terminal:

```bash
chmod +x /path/to/spive2d_linux_x64
./spive2d_linux_x64
```

## 🚀 Development

To set up a local development environment, you'll need to install the following tools.

**Prerequisites:**

- **Bun**: [Install Bun](https://bun.sh)
- **Rust**: [Install Rust](https://www.rust-lang.org/tools/install)
- **Tauri**: Follow the [Tauri setup guide](https://v2.tauri.app/start/prerequisites/) for your specific OS.

**Setup Steps:**

1.  **Clone the repository:**

    ```bash
    git clone https://github.com/lmmtrr/spive2d.git
    cd spive2d
    ```

2.  **Install dependencies:**

    ```bash
    bun install
    ```

3.  **Run the development server:**

    ```bash
    bun run tauri dev
    ```

4.  **Build the application:**

    ```bash
    bun run tauri build
    ```

## 🌐 Supported Versions

**🦴 Spine Runtimes:**

- Spine 3.6-4.3

**🎭 Live2D Cubism:**

- Cubism 2.1
- Cubism 3.x - 5.x

**🖼️ Layered Sprite:**

- Unity Sprite / RectTransform bundles

## 📦 Dependencies

- [Tauri](https://github.com/tauri-apps/tauri) ([MIT](https://github.com/tauri-apps/tauri/blob/dev/LICENSE_MIT))
- [Spine Runtimes](https://github.com/EsotericSoftware/spine-runtimes) ([LICENSE](https://github.com/EsotericSoftware/spine-runtimes/blob/master/LICENSE))
- [untitled-pixi-live2d-engine](https://github.com/Untitled-Story/untitled-pixi-live2d-engine) ([MIT](https://github.com/Untitled-Story/untitled-pixi-live2d-engine/blob/main/LICENSE))

## 📄 Licenses

[MIT License](https://github.com/lmmtrr/spive2d/blob/main/LICENSE)
