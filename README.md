# 可移动输入框 · Movable Composer

[![GitHub release](https://img.shields.io/github/v/release/liufeiyu/dsh-movable-composer)](https://github.com/liufeiyu/dsh-movable-composer/releases)
[![GitHub stars](https://img.shields.io/github/stars/liufeiyu/dsh-movable-composer)](https://github.com/liufeiyu/dsh-movable-composer/stargazers)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

一个 **DeepSeek Harness（DSH）** Web 客户端插件：把对话输入框从底部停靠栏解放出来，拖到窗口里的任意位置。无需配置，纯本地、零网络请求、零第三方依赖。

![在新会话欢迎页上，输入框被拖到窗口右上方悬浮](docs/preview.png)

> **English** — Movable Composer is a DeepSeek Harness web-client plugin that turns the chat composer into a draggable, resizable, position-remembered panel. Drag the six-dot grip to move it anywhere, click the grip to dock/float, or use the arrow keys (`16px`, `Shift` = `64px`) after focusing the grip. See [English quick start](#english-quick-start).

## 功能

- **拖动悬浮**：拖动输入框工具栏里的六点手柄，即可把输入框拖到窗口任意位置；悬浮时带主题色描边和更高一层的阴影。
- **边界保护**：窗口宽高足够时始终保留 8px 边距；窗口变窄或草稿变高时会自动把输入框收回可视区域（若窗口本身比输入框还矮，则优先保证上边缘位于 8px 处）。
- **位置记忆**：悬浮位置与宽度保存在本地，刷新页面、重新启用插件或重新打开 DSH 后自动恢复。
- **一键停靠**：悬浮时点击手柄即可回到输入框原生的停靠位置；恢复停靠后会保留最后的外观状态，不残留任何插件布局。
- **键盘可操作**：悬浮状态下聚焦手柄后，方向键移动 16px，`Shift + 方向键` 移动 64px；`Esc` 或 `Home` 停靠。
- **跟随会话切换**：新建会话、切换会话或切换输入框形态（首页英雄区 / 普通对话）时，悬浮状态自动延续。
- **只悬浮输入框**：脱离停靠栏的是输入框卡片本身，而不是整个会话页面，消息仍可正常滚动查看；DSH 同时挂载多个输入框时只在其中一个（通常是主输入框）上显示手柄，避免误操作。
- **主题自适应**：控件颜色、描边取自 DSH 主题变量，悬浮阴影为半透明中性色，可适配亮色/暗色与自定义背景主题。

## 使用方式

| 操作 | 效果 |
| --- | --- |
| 拖动六点手柄 | 从停靠状态进入悬浮并移动；悬浮时继续移动 |
| 点击六点手柄 | 已停靠时进入悬浮模式；悬浮时恢复底部停靠 |
| 悬浮时按方向键 | 每次移动 16px（需先聚焦手柄） |
| `Shift` + 方向键 | 每次移动 64px |
| 拖动时按 `Esc` | 取消拖动，回到开始拖动前的位置 |
| 悬浮时聚焦手柄按 `Esc` / `Home` | 恢复底部停靠 |
| 聚焦手柄按 `Enter` / `Space` | 切换悬浮 / 停靠 |

手柄位于输入框工具栏左侧、模式选择按钮之后，外观是六个点的圆形按钮（`⋮⋮`）；悬浮时会亮起主题色。鼠标悬停可看到当前可用的操作提示。

悬浮位置是窗口级状态：同一个 DSH 窗口里的所有会话共享该位置。点击手柄停靠后，原生输入框恢复到底部；下次再拖动或点击手柄时会按新的停靠位置重新开始。

## 安装

需要 **DeepSeek Harness Desktop 0.3.0-rc.4 或更新版本**（当前在 Windows 桌面端 DSH `0.3.0-rc.4` 上实测）。插件声明位于 `package.json` 的 `dsh` 字段，`cordis.patch.yml` 将客户端条目挂载到 DSH 的 `movable-composer` 行。

### 方式一：在 DSH Desktop 中安装（推荐）

1. 打开 DSH Desktop 的 **插件** 页面，点击 **添加插件 / Add plugin**。
2. 粘贴包名 `dsh-movable-composer`（npm 可用时），或粘贴下面的 GitHub Release 安装包地址。
3. 安装完成后启用插件，并在提示时刷新页面或重新打开 DSH。
4. 在 DSH 会话中让 AI 安装时，也可以使用 `plugin_manager install_bundle target: <本目录或 tarball 的绝对路径>`。

### 方式二：使用命令行安装 GitHub Release 包

```sh
dsh plugin --profile web add https://github.com/liufeiyu/dsh-movable-composer/releases/download/v1.0.0/dsh-movable-composer-1.0.0.tgz
```

> DSH Desktop 使用独立 profile，若命令行安装后桌面端没有出现插件，请改用方式一，或在插件管理器里指定当前 profile。

### 方式三：从源码本地安装（开发者）

```sh
git clone https://github.com/liufeiyu/dsh-movable-composer.git
cd dsh-movable-composer
npm pack
```

然后对生成的 `dsh-movable-composer-1.0.0.tgz`（或本目录）执行 `plugin_manager install_bundle`；也可以直接使用入口文件：`index.js`（宿主侧占位入口）、`client.js`（客户端实现）、`locale/`（中英文元数据）。

更新源码后，对插件管理器里的插件条目重新执行 `set_plugin enabled: true` 即可加载新代码（必要时刷新页面）。插件支持热禁用/启用：禁用或卸载时，手柄、样式和挂载到输入框上的布局属性会一并清理，输入框立即回到原生停靠位置，不留残余样式；本地保存的悬浮坐标会保留，重新启用后自动恢复。

### 兼容性

- 已在 Windows 桌面端 DeepSeek Harness `0.3.0-rc.4` 中验证：停靠/悬浮切换、鼠标拖拽（普通会话与新会话欢迎页）、左上角边界限位、方向键 16px / Shift+方向键 64px 微调、刷新与重启插件后恢复位置、禁用后原生布局恢复。
- 插件依赖 DSH 内置的 `conversation.input.left` 插槽、`locale` 与 `primitives` 服务；不同 DSH 版本的界面结构可能变化，若遇到不兼容请提交 [Issue](https://github.com/liufeiyu/dsh-movable-composer/issues)。
- 窗口过窄或输入框过高时，插件会尽量把输入框留在可视范围内；窗口空间不足时优先保证上边缘在 8px 处。

## 数据与权限

- 仅使用 DSH 客户端插件 API：`slots`（把一个手柄按钮注册进 `conversation.input.left`）、`locale`（中英文提示）、`primitives`（Tooltip）。
- 不新增宿主机服务、不发网络请求、不读取或上传输入内容、不修改会话内容或发送行为。
- 唯一持久化数据为浏览器 `localStorage` 中键 `dsh.movable-composer.state.v1` 的 `{ v, floating, x, y, width }`。其中 `x/y/width` 是窗口级状态、单位为 CSS 像素；不保存任何输入内容。需要重置时，先点击手柄恢复停靠或清除该键即可。

## English quick start

**Movable Composer** frees the DeepSeek Harness chat composer from the bottom dock. Grab the six-dot grip (to the left of the mode chip in the composer toolbar) and drag it anywhere in the window.

| Action | Result |
| --- | --- |
| Drag the grip | Float the composer and move it anywhere; drag again to reposition |
| Click the grip | Toggle between the native docked position and floating |
| Arrow keys while the grip is focused | Nudge by 16px; hold `Shift` for 64px |
| `Esc` / `Home` while floating | Dock the composer back at the bottom |
| `Esc` while dragging | Cancel the drag and restore the previous position |
| `Enter` / `Space` on the focused grip | Toggle floating/docked |

The floating state, position and width are remembered per DSH window in `localStorage` (`dsh.movable-composer.state.v1`) — never uploaded. Disabling or uninstalling the plugin removes its grip, styles and layout attributes immediately, while the remembered coordinates are retained for the next enable. The plugin was verified on Windows with DSH Desktop `0.3.0-rc.4`; it has no third-party dependencies and makes no network requests.

**Install from the GitHub release tarball:**

```sh
dsh plugin --profile web add https://github.com/liufeiyu/dsh-movable-composer/releases/download/v1.0.0/dsh-movable-composer-1.0.0.tgz
```

On DSH Desktop, use **Plugins → Add plugin** with `dsh-movable-composer` or the tarball URL instead (Desktop manages its own profile). Developers can clone the repo and `npm pack`; the only runtime files are `index.js`, `client.js`, `cordis.patch.yml`, `locale/*.json`, and `docs/` metadata.

## 参与贡献

欢迎提交 Issue 或 Pull Request。反馈问题时请附上 DSH 版本、操作系统、复现步骤和相关截图；改动客户端前请先确认与当前 DSH `conversation.input.left` 插槽契约兼容。

## 许可证

[MIT](LICENSE) © 2026 liufeiyu

## 文件结构

```text
dsh-movable-composer/
├── package.json          DSH bundle / 客户端入口声明
├── cordis.patch.yml      Cordis 条目插入补丁
├── index.js              宿主侧入口（本插件纯客户端，无需宿主逻辑）
├── client.js             客户端实现（输入框手柄、悬浮控制器、样式）
├── icon.svg              插件图标
├── LICENSE               MIT 许可证
├── screenshots.json      GitHub 插件目录截图声明
├── locale/zh.json        插件管理页中文元数据
├── locale/en.json        插件管理页英文元数据
├── docs/DETAIL.md        插件详情页说明
├── docs/preview.png      功能预览截图（新会话欢迎页中的悬浮效果）
└── README.md             本文件
```

实现依赖 DSH 0.3.0-rc.4 自带的 `@deepseek-ai/dsh-client-ui-conversation`、`@deepseek-ai/dsh-client-locale`、`@deepseek-ai/dsh-client-ui-primitives`；React 与 Tooltip 通过 `window.__ModuleLoader__.load` 的 `require` 解析，无需构建步骤和第三方依赖。
