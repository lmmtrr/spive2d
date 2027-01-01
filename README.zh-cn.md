# Spive2D

> [!IMPORTANT]
> 本仓库已归档，不再更新。请使用后续项目 [unspiv](https://github.com/lmmtrr/unspiv)。

[English](README.md) | [日本語](README.ja.md) | [한국어](README.ko.md) | 中文

https://github.com/user-attachments/assets/202c20b2-de3a-4e9c-9d11-a058b256510b

一款使用 Tauri 构建的桌面应用程序，用于查看 Spine 骨骼动画和 Live2D 模型并与之交互。

**主要功能**:

- 📂 拖放加载模型（单个文件夹或单个压缩文件：仅限 zip 或 7z）
- 📦 支持直接加载/解析 Unity 资源文件
- 🎭 同时支持 Spine、Live2D 和 Layered Sprite (仅限 Unity 资源文件) 模型
- 🔍 根据图集页面自动判定 Alpha 模式（仅在 PMA 与 UNPACK 之间选择，不会覆盖已指定的 NPM）

## ⌨️ 键盘快捷键

| 操作                   | 快捷键                     |
| ---------------------- | -------------------------- |
| ⚙️ 打开/关闭设置       | `Q`                        |
| 🗂️ 打开/关闭缩略图列表 | `W`                        |
| ⏮️ 上一个场景          | `A`                        |
| ⏭️ 下一个场景          | `S`                        |
| ◀️ 上一个动画          | `Z`                        |
| ▶️ 下一个动画          | `X`                        |
| ⏯️ 播放/暂停           | `Space`                    |
| 📷 导出图像            | `E`                        |
| 🖼️ 导出图像序列        | `D`                        |
| 💾 导出动画            | `C`                        |
| 🦴 导出模型文件        | `R`                        |
| 📝 添加到列表          | `V`                        |
| 🖥️ 切换全屏            | `F11`                      |
| ❌ 退出                | `Ctrl/Cmd+W`, `Ctrl/Cmd+Q` |

- **添加到列表**: 将当前场景文本保存到列表中。请参考 [`py/copy_by_list.py`](py/copy_by_list.py) 来处理导出的列表。

## 👁️ 拾取网格/部件/参数

在模型上按住 `Ctrl`（macOS 上为 `Cmd`）时，会列出光标位置下的项目（仅限 Spine 和 Live2D）。列出的内容取决于侧边栏当前显示的类别：

| 侧边栏显示          | 列出的内容                                                       | `←` / `→`      |
| ------------------- | ---------------------------------------------------------------- | -------------- |
| **参数**            | 驱动光标下显示中网格的参数（附当前值）                           | 减小 / 增大数值 |
| **部件**（Live2D）  | 按部件列出（包括已隐藏的）                                       | 切换显示/隐藏  |
| 其他                | 按网格列出（Spine 为附件，Live2D 为可绘制对象，包括已隐藏的）    | 切换显示/隐藏  |

| 操作             | 输入                              |
| ---------------- | --------------------------------- |
| 📋 显示列表      | 按住 `Ctrl`                       |
| 🔼 选择项目      | `↑` / `↓`（按住 Ctrl）            |
| 🔁 切换显示/隐藏 | `←` / `→`、`Enter` 或 `Ctrl+单击` |
| 🎚️ 调整参数      | `←` / `→`（按住可连续调整）       |

- 网格/部件：`●` 表示显示中，`○` 表示已隐藏。选中项目的区域会高亮显示，已隐藏的项目以轮廓显示。默认选中最前面的显示中项目；若光标下没有显示中的项目，则选中最后面的已隐藏项目。
- 参数：选中参数所驱动的区域会高亮显示。每次按键按范围的 1/50 调整数值。
- 在此所做的修改也会同步到侧边栏的列表。

## 🍎 macOS 用户须知

如果提示应用“已损坏，无法打开”，您可能需要移除隔离属性 (quarantine)。请在终端中运行以下命令：

```bash
xattr -dr com.apple.quarantine /path/to/spive2d_aarch64.app
```

## 🐧 Linux 用户须知

**GUI 方法**:
要运行可执行文件，请在文件属性中打开“**允许作为程序执行文件 (Executable as Program)**”的开关，然后选择“**作为程序运行 (Run as a Program)**”。

**终端方法**:
或者，您可以通过终端授予执行权限并运行该应用程序：

```bash
chmod +x /path/to/spive2d_linux_x64
./spive2d_linux_x64
```

## 🚀 开发

要设置本地开发环境，您需要安装以下工具。

**环境准备:**

- **Bun**: [安装 Bun](https://bun.sh)
- **Rust**: [安装 Rust](https://www.rust-lang.org/zh-CN/tools/install)
- **Tauri**: 根据您的操作系统，遵循 [Tauri 设置指南](https://v2.tauri.app/start/prerequisites/)。

**设置步骤:**

1.  **克隆仓库:**

    ```bash
    git clone https://github.com/lmmtrr/spive2d.git
    cd spive2d
    ```

2.  **安装依赖:**

    ```bash
    bun install
    ```

3.  **运行开发服务器:**

    ```bash
    bun run tauri dev
    ```

4.  **构建应用程序:**

    ```bash
    bun run tauri build
    ```

## 🌐 支持版本

**🦴 Spine 运行时:**

- Spine 3.6-4.3

**🎭 Live2D Cubism:**

- Cubism 2.1
- Cubism 3.x - 5.x

**🖼️ Layered Sprite:**

- Unity Sprite / RectTransform 资源包文件

## 📦 依赖项

- [Tauri](https://github.com/tauri-apps/tauri) ([MIT](https://github.com/tauri-apps/tauri/blob/dev/LICENSE_MIT))
- [Spine Runtimes](https://github.com/EsotericSoftware/spine-runtimes) ([LICENSE](https://github.com/EsotericSoftware/spine-runtimes/blob/master/LICENSE))
- [untitled-pixi-live2d-engine](https://github.com/Untitled-Story/untitled-pixi-live2d-engine) ([MIT](https://github.com/Untitled-Story/untitled-pixi-live2d-engine/blob/main/LICENSE))

## 📄 许可证

[MIT 许可证](https://github.com/lmmtrr/spive2d/blob/main/LICENSE)
