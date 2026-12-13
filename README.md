# Grid Rush

简体中文 | [English](README.en.md)

基于 Three.js 构建的 3D WebGL 开放轮式赛车浏览器游戏。驾驶 **VQ-07** 在伊岚国际赛道与 4 辆 AI 赛车进行三圈竞速，支持桌面端与触屏设备，并按浏览器语言自动切换中/英文界面。

👉 **[在线试玩](https://wy51ai.github.io/w-grid-rush/)**

![WEDULAB VQ-07](media/grid.webp)

## 主要特性

- **三圈竞速与 AI 对手**：5 车同场竞技，AI 根据弯道自动控速、走线与超车（参数见 [`opponents.mjs`](opponents.mjs)）。
- **实时画面效果**：晴天雨后路面动态积水反射、制动雨灯、排气回火体积火焰、合成 V6 引擎音效与场景背景音乐。
- **涂装工坊**：内置 6 套预设涂装，支持自定义主色/点缀色与 4 种拉花样式，本地自动保存。
- **360° 看车与自由视角**：支持旋转/平移/自由漫游、维修直道与林间弯道切换、7 个部位特写、DRS 滑杆与回火慢放。
- **自动播放**：8 机位自动轮换巡航，支持暂停、切镜与净屏观赏。
- **本机排行榜**：记录本机最快前 10 场三圈成绩与最快圈速（基于 `localStorage`）。

## 快捷操作

| 场景 | 按键 | 说明 |
| --- | --- | --- |
| **比赛** | `W` / `S` / `A` / `D` 或方向键 | 加速 / 刹车 / 转向（移动端自动显示触屏控件） |
| **比赛** | `C` / `R` / `Esc` / `M` | 切换视角 / 回到赛道中心 / 暂停 / 开关音乐 |
| **360° 看车** | 鼠标拖动 / 滚轮 / `WASD` + `Q` `E` | 旋转或平移 / 缩放 / 自由视角移动（`R` 复位，`Esc` 返回） |
| **自动播放** | `Space` / `C` / `H` / `Esc` | 暂停继续 / 切镜 / 净屏 / 退出 |

## 快速开始

需要 **Node.js**、**npm** 和 **Python 3.9+**（构建仅依赖 Python 标准库，无需 Blender）：

```sh
npm ci
npm run build
npm run preview
```

打开 <http://127.0.0.1:8080/> 即可游玩（建议使用开启硬件加速的现代 Chrome，需支持 WebGL 2 与 `DecompressionStream`）。

| 命令 | 说明 |
| --- | --- |
| `npm run build:web` | 生成静态站点到 `dist/`，支持子路径部署 |
| `npm run build:offline` | 生成单文件离线版 `index.html`，双击即可运行 |
| `npm run build` | 同时生成网页版和离线版 |
| `npm test` | 运行 AI 超车与交通逻辑单元测试 |

## 部署到 GitHub Pages

仓库已内置 [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)。推送到 GitHub 后，在 **Settings → Pages → Source** 选择 **GitHub Actions**，推送 `main` 分支即可自动构建并发布 `dist/`。

## 源码结构与可选流程

- **核心源码**：[`game.js`](game.js)、[`opponents.mjs`](opponents.mjs)、[`results.mjs`](results.mjs)、[`shell.html`](shell.html)、[`build.py`](build.py)
- **构建资源**：`media/` 与 `assets/bgm_*.mp3`
- **模型重制（可选）**：如需修改 3D 模型，可用 Blender 5.3（macOS）运行 [`surface_data.py`](surface_data.py) → [`model.py`](model.py) → [`rivals.py`](rivals.py) → `python3 prepare_assets.py --models-only` → `npm run build`。
- **浏览器回归测试（可选）**：安装 Python Playwright 和本地 Chrome 后，先运行 `npm run build`，再按需运行根目录下的 `*_test.py` 和 [`verify.py`](verify.py)。

## 开源协议与素材致谢

本项目源代码采用 [Apache License 2.0](LICENSE) 开源协议。本项目为独立开发的原创方程式风格赛车游戏，不隶属于任何真实赛事组织或车队。

- **背景音乐**：`assets/bgm_menu.mp3`、`assets/bgm_race.mp3`、`assets/bgm_finish.mp3` 为项目专属 AI 生成音频，版权归作者所有。
- **Three.js**：MIT 协议，见 [`THREE-LICENSE.txt`](THREE-LICENSE.txt)。
- **环境与地表贴图（CC0）**：
  - [Poly Haven](https://polyhaven.com/license)：[Zwartkops Start Afternoon](https://polyhaven.com/a/zwartkops_start_afternoon)、[Kloofendal 48d Partly Cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky)、[Concrete Wall 007](https://polyhaven.com/a/concrete_wall_007)、[Island Tree 01](https://polyhaven.com/a/island_tree_01)、[Tree Small 02](https://polyhaven.com/a/tree_small_02)、[Leafy Grass](https://polyhaven.com/a/leafy_grass)、[Gravelly Sand](https://polyhaven.com/a/gravelly_sand)、[Asphalt 02](https://polyhaven.com/a/asphalt_02)、[Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock)。
  - [OpenGameArt](https://opengameart.org/content/high-res-tree-textures)：rubberduck 的针叶树贴图集（CC0）。
