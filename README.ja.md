# Spive2D

> [!IMPORTANT]
> このリポジトリはアーカイブされ、今後は更新されません。後継の [unspiv](https://github.com/lmmtrr/unspiv) をご利用ください。

[English](README.md) | 日本語 | [한국어](README.ko.md) | [中文](README.zh-cn.md)

https://github.com/user-attachments/assets/202c20b2-de3a-4e9c-9d11-a058b256510b

Spine スケルタルアニメーションと Live2D モデルを表示・操作するための Tauri 製デスクトップアプリケーションです。

**主な機能**:

- 📂 ドラッグ＆ドロップでモデルを読み込み（単一フォルダまたは単一圧縮ファイル：zip・7z のみ）
- 📦 Unityファイルの直接読み込み・展開に対応
- 🎭 Spine, Live2D, および Layered Sprite (Unityファイルのみ) モデルの3方式に対応
- 🔍 アトラス画像からアルファモードを自動判定（PMA と UNPACK のみを選択し、NPM を指定している場合は上書きしません）

## ⌨️ キーボードショートカット

| 操作                           | ショートカット             |
| ------------------------------ | -------------------------- |
| ⚙️ 設定を開く/閉じる           | `Q`                        |
| 🗂️ サムネイル一覧を開く/閉じる | `W`                        |
| ⏮️ 前のシーン                  | `A`                        |
| ⏭️ 次のシーン                  | `S`                        |
| ◀️ 前のアニメーション          | `Z`                        |
| ▶️ 次のアニメーション          | `X`                        |
| ⏯️ 再生/一時停止               | `Space`                    |
| 📷 画像を書出                  | `E`                        |
| 🖼️ 連番画像を書出              | `D`                        |
| 💾 アニメーションを書出        | `C`                        |
| 🦴 モデルファイルを書出        | `R`                        |
| 📝 リストに追加                | `V`                        |
| 🖥️ フルスクリーン切替          | `F11`                      |
| ❌ 終了                        | `Ctrl/Cmd+W`, `Ctrl/Cmd+Q` |

- **リストに追加**: 現在のシーンテキストをリストに保存します。エクスポートされたリストの処理については [`py/copy_by_list.py`](py/copy_by_list.py) を参照してください。

## 👁️ メッシュ／パーツ／パラメータのピック

モデル上で `Ctrl`（macOS では `Cmd`）を押している間、カーソル位置にある項目の一覧が表示されます（Spine・Live2D のみ）。一覧の内容はサイドバーの表示によって変わります。

| サイドバーの表示         | 一覧の内容                                                                   | `←` / `→`              |
| ------------------------ | ---------------------------------------------------------------------------- | ---------------------- |
| **パラメータ**           | カーソル位置の表示中メッシュを動かすパラメータ（現在値付き）                 | 値を減らす／増やす     |
| **パーツ**（Live2D）     | パーツ単位（非表示のものを含む）                                             | 表示/非表示を切り替え  |
| それ以外                 | メッシュ単位（Spine はアタッチメント、Live2D はドローアブル。非表示を含む） | 表示/非表示を切り替え  |

| 操作                     | 入力                                      |
| ------------------------ | ----------------------------------------- |
| 📋 一覧を表示            | `Ctrl` を押し続ける                       |
| 🔼 項目を選択            | `↑` / `↓`（Ctrl を押したまま）            |
| 🔁 表示/非表示を切り替え | `←` / `→`、`Enter` または `Ctrl+クリック` |
| 🎚️ パラメータを調整      | `←` / `→`（長押しで連続変更）             |

- メッシュ／パーツ：`●` は表示中、`○` は非表示の項目です。選択中の項目は領域がハイライトされ、非表示の項目は輪郭で表示されます。初期選択は最も手前の表示中の項目で、表示中の項目がない場合は最も奥の非表示の項目が選択されます。
- パラメータ：選択中のパラメータが動かす領域がハイライトされます。1 回の操作で範囲の 1/50 ずつ値が変わります。
- ここでの変更はサイドバーの一覧にも反映されます。

## 🍎 macOSユーザー向け

「アプリが壊れているため開けません」等のメッセージが表示されて起動できない場合は、ターミナルで以下のコマンドを実行してquarantine（隔離）属性を解除してください。

```bash
xattr -dr com.apple.quarantine /path/to/spive2d_aarch64.app
```

## 🐧 Linuxユーザー向け

**GUIでの実行**:
実行ファイルを実行するには、ファイルのプロパティ等で「**プログラムとして実行可能 (Executable as Program)**」のトグルスイッチをオンにして、「**プログラムとして実行 (Run as a Program)**」から実行してください。

**ターミナルでの実行**:
または、ターミナルから実行権限を付与して起動することもできます。

```bash
chmod +x /path/to/spive2d_linux_x64
./spive2d_linux_x64
```

## 🚀 開発

ローカル開発環境を構築するには、以下のツールをインストールしてください。

**前提条件:**

- **Bun**: [Bun のインストール](https://bun.sh)
- **Rust**: [Rust のインストール](https://www.rust-lang.org/ja/tools/install)
- **Tauri**: お使いのOSに合わせて [Tauri セットアップガイド](https://v2.tauri.app/start/prerequisites/) を参照してください。

**セットアップ手順:**

1.  **リポジトリをクローン:**

    ```bash
    git clone https://github.com/lmmtrr/spive2d.git
    cd spive2d
    ```

2.  **依存関係をインストール:**

    ```bash
    bun install
    ```

3.  **開発サーバーを起動:**

    ```bash
    bun run tauri dev
    ```

4.  **アプリケーションをビルド:**

    ```bash
    bun run tauri build
    ```

## 🌐 対応バージョン

**🦴 Spine ランタイム:**

- Spine 3.6-4.3

**🎭 Live2D Cubism:**

- Cubism 2.1
- Cubism 3.x - 5.x

**🖼️ Layered Sprite:**

- Unity Sprite / RectTransform バンドルファイル

## 📦 依存関係

- [Tauri](https://github.com/tauri-apps/tauri) ([MIT](https://github.com/tauri-apps/tauri/blob/dev/LICENSE_MIT))
- [Spine Runtimes](https://github.com/EsotericSoftware/spine-runtimes) ([LICENSE](https://github.com/EsotericSoftware/spine-runtimes/blob/master/LICENSE))
- [untitled-pixi-live2d-engine](https://github.com/Untitled-Story/untitled-pixi-live2d-engine) ([MIT](https://github.com/Untitled-Story/untitled-pixi-live2d-engine/blob/main/LICENSE))

## 📄 ライセンス

[MIT ライセンス](https://github.com/lmmtrr/spive2d/blob/main/LICENSE)
