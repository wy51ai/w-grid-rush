# Grid Rush

基于 Three.js 构建的 3D WebGL 赛车浏览器游戏。VQ-07 是游戏中的赛车型号。

在伊岚国际赛道与四辆电脑车进行三圈比赛。支持键盘和触屏、六套涂装、自由看车与自动播放。浏览器首选语言为中文时显示简体中文，其他语言显示英文。

![WEDULAB VQ-07](media/grid.webp)

## 快速开始

需要 Node.js、npm 和 Python 3.9 或更高版本。游戏构建只用 Python 标准库，不需要 Blender。请在项目根目录运行以下命令。

```sh
npm ci
npm run build
npm run preview
```

访问 [本地预览](http://127.0.0.1:8080/)。建议使用开启硬件加速的现代 Chrome，需要 WebGL 2 和 DecompressionStream。按 Ctrl+C 关闭预览。

| 用途 | 构建命令 | 产物 |
| --- | --- | --- |
| 静态网站 | `npm run build:web` | 发布整个 `dist/` 目录。使用 HTTP 服务，可放在子路径下 |
| 单文件离线版 | `npm run build:offline` | 双击根目录的 `index.html`，不需要服务器 |
| 同时生成两版 | `npm run build` | 上述两份产物 |

发布时仅上传 `dist/` 的内容。让 `index.html` 每次重新验证，带内容哈希的 `assets/` 文件可设置 `Cache-Control: public, max-age=31536000, immutable`。服务器可以压缩 HTML 和 JS。二进制文件由游戏解压，请将 `.bin` 按普通二进制文件提供，避免手动标记为 `Content-Encoding: gzip`。

### 部署到 GitHub Pages

仓库已内置 [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)。推送到 GitHub 后，在仓库的 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**，每次推送到 `main` 分支都会自动构建并将 `dist/` 发布为可直接访问的在线体验链接。

网页版先显示横屏或竖屏预览，模型、HDR 与贴图并行下载，进度按已完成的资源项数计算。背景音乐按场景请求。模型和环境光经无损压缩，车身微表面用更小的重复纹理保持纹理密度。树木和部分地表使用 WebP，法线及多通道数据使用保留独立色度采样的 JPEG。

## 本机排行榜

本机只保留最快的 10 场成绩，允许同一玩家多次上榜。首页排行榜可预设玩家名称，完赛时修改会自动更新本次上榜成绩和下次默认名称，不改变以前的记录。留空显示为游客。

完赛后显示名次、三圈分段、总用时和最快圈。首页奖杯按钮可查看历史。每次完整跑完三圈后，游戏按总用时从短到长排名，同分依次比较最快圈和完赛日期。自动播放、中途退出和重新开始不会增加记录。

成绩保存在当前浏览器的本地存储中，键名为 `wedulab.grid-rush.results.v1`。不同站点、浏览器和设备之间不共享。清除网站数据会删除记录。浏览器限制存储时，仅在当前页面内保留。

## 赛车与比赛

- W 加速，S 刹车，A / D 转向，也可使用方向键。C 切换追车和车载视角，R 回到赛道中心，Esc 暂停。触屏设备提供方向和踏板操作。M 切换音乐。
- 玩家从第五位起步。四名对手各有固定的过弯、加速、刹车和极速参数。它们根据前方弯道计算刹车点，入弯前向外侧准备，再切向弯心。接近慢车时会选择可用空间或减速跟车。比赛名次不影响动力。参数在 `opponents.mjs` 中。
- 玩家与对手均使用 WEDULAB 车队涂装。玩家车左右侧箱有 WY 签名，在「360° 查看赛车」里选择「侧箱」即可查看。
- 松油门减速时中央和两侧灯组增亮，按住刹车时亮度最高。玩家车后方的地面红光同步增强。

### 排气回火

- 选“360° 查看赛车” → “尾翼” → “回火慢放”，可按正常速度的 15% 预览一次回火。支持拖动、缩放和重复播放，DRS 滑杆可同时使用。
- 比赛中在直道加速到 80 km/h 以上，再松开油门或刹车。升挡时火焰较短，收油和降挡时更亮。自动播放也会触发回火，使用 C 键切到“尾随追拍”或“后侧跟拍”最容易看到。玩家车的回火音效跟随首页的音效开关。
- 火焰采用实时体积着色，沿模型的排气口向后延伸，每次持续约 0.1 到 0.2 秒。尾翼和排气管会受到暖色光照，路面积水映出火光。首页静止时不触发。游戏通过油门输入、速度变化和模拟挡位触发效果，未模拟发动机内部燃烧过程。

### 启动页环绕与赛道边缘

- 启动时镜头从前侧方开始，约 90 秒平滑绕车一周。车身和菜单保持固定。点击右上角圆形按钮可暂停或继续环绕。键盘焦点在页面背景时也可以按空格。切到后台时环绕暂停，回到游戏时从原处继续。
- 首页“自动播放”仍会让赛车自行上赛道，轮换八个机位。查看赛车和换涂装时可以手动控制视角。
- 直道边缘是草坪，部分弯道外侧有随弯度加宽的砂砾带。表面加入磨损、潮湿色差、草叶和碎石。相机远离时逐步隐去小几何体，远处、反射和后视镜使用地表材质。驶出赛道时会按表面类型触发减速逻辑。

### 晴天雨后效果

- 赛道上有零散水洼和湿润边缘。平面反射随相机变化，可看到车身、天空、树木与建筑。比赛和播放使用较低分辨率的反射画面，控制渲染开销。积水只影响视觉，抓地力和制动模型保持原样。
- 缩小了车底与轮胎的补充阴影，调整了太阳高度和投影强度。中央 3 × 6 雨灯与两侧各 8 颗尾翼灯增加透镜、发光核心和柔和光晕。玩家车还会照亮后方地面。行车时保留低亮度尾灯。
- 距离牌、起点门架与分段牌使用实体牌面的材质。护墙图案与混凝土使用同一片曲面，减少远距离及弯道行驶时的深度冲突。
- 动态积水和灯光效果由浏览器游戏渲染。Blender 棚拍场景使用独立布光。

### 360° 查看赛车

在首页打开“360° 查看赛车”，顶部可切换旋转、平移和自由视角。点“林间弯道”把车移到树木环绕的弯道，再点“维修直道”切回。换场景会保留涂装和当前查看部位，镜头回到该部位的默认构图。

- **旋转**用左键拖动或单指滑动。右键、中键或按住 Shift 拖动可平移。滚轮控制缩放。
- **平移**用左键拖动画面。触屏可用双指移动和捏合缩放。
- **自由视角**可以离开赛车。拖动环视，WASD 移动，Q 降低、E 升高，按住左 Shift 加速。滚轮和双指捏合控制前后移动。相机可在赛车周围 240 米内自由移动，未对建筑、车辆和围栏做碰撞限制。
- 点“复位”、按 R 或双击画面回到当前部位的默认视角。Esc 返回首页。
- 下方提供整车、前翼、座舱、侧箱、尾翼、轮组和悬挂七个位置。悬挂视角会隐藏右前轮，尾翼视角提供 DRS 滑块。浮点缓冲可用且画布小于 480 万像素时启用现场反射采集和看车景深，自由视角关闭景深以便观察环境。

### 更换涂装

在首页点“更换涂装”。点选色卡或按左右方向键，可预览经典红、曜黑金、冰川白、极光蓝、耀阳黄、星云紫六套涂装。拖动赛车旋转，滚轮缩放。

- 点“主色”和“点缀色”旁的色块可自选颜色，用 ⇄ 对调两色。简约模式下点缀色用于后视镜和端板，还可以选择双线、斜纹或渐变。两色相同时切换到拉花会自动选用对比色。
- 点“应用涂装”保存并返回首页。点“取消”或按 Esc 放弃预览。恢复出厂配色时选“经典红”再应用。
- 游戏记住最近应用的一套涂装，首页、360° 看车、手动比赛和自动播放共用。设置保存在当前浏览器的本地存储中，换浏览器、移动 HTML 文件或清除数据后可能需要重新设置。若浏览器禁用存储，选择仅在当前页面生效。
- 玩家涂装由游戏实时渲染。对手、Blender 源文件、GLB 和已导出的视频保持原配色。

### 自动播放与比赛

在首页点“自动播放”，VQ-07 会与四辆赛车连续绕场。车速随弯道变化，正常情况下会轮流切换低位领拍、尾随追拍、赛道旁、驾驶舱、航拍、侧向跟拍、前翼机位和后侧跟拍。经过门架时会调整航拍的切入和切出时机。自动播放使用单独的行车路线，不读取或保存玩家的比赛录像，也不计入三圈成绩。

- 空格键暂停或继续，C 立即切镜，Esc 返回主页。
- H 或点画面切换净屏，净屏时再点画面恢复按钮。切换到其他标签页会自动暂停。
- 晴天效果覆盖首页、看车、比赛和自动播放。直射光、实拍环境反射和动态阴影共同作用。自动播放在支持浮点缓冲且画布低于 360 万像素时启用路面、背景与车轮运动模糊，暂停时关闭模糊。跟拍时按赛车可见轮廓区分车身和路面，前翼下方、车轮之间及车外的沥青使用同一套运动模糊。


## 资源和可选的模型制作流程

`game.js`、`opponents.mjs` 和 `shell.html` 是游戏源码，`media/` 与 `assets/bgm_*.mp3` 是构建输入。仓库不需要重复保存导出的 HTML、电影、历史截图、原始贴图或 Blender 工程。

- `media/vq07.glb.gz` 和 `media/rivals.glb.gz` 分别是玩家车和简化对手车，用 gzip 解压即可获取可编辑的 GLB。
- 玩家模型带有独立车轮和 DRS 翼片。游戏在加载时合并同类材质，运行中控制变色、接地变形、雨灯、回火和反射。独立查看 GLB 时不会运行这些效果。
- `prepare_assets.py` 是可选的素材处理工具。只重新导出赛车后，请在根目录运行 `python3 prepare_assets.py --models-only`，然后运行 `npm run build`。正常构建直接使用已提交的资源。
- 完整处理需要原始 `assets/` 素材及 Pillow 的 WebP 支持，包括原始 JPG、带透明度的树木 PNG、2K HDR 和两份 GLB。请勿对已经压缩的文件重复转码。保留 `media/grid.webp` 和 `media/portrait.webp` 两张加载预览。

### 可选的 Blender 流程

以下是本地制作流程，会覆盖同名文件。需要 macOS、Blender 5.3、Arial 系列字体、NumPy 与 Pillow。前两步可生成模型和材质。独立的赛道渲染另需原始 Asphalt 02 贴图和 Zwartkops 4K HDR。详见文末的素材来源。

```sh
python3 surface_data.py
EXTRA=1 SCALE=145 SAMPLES=28 DETAIL_SAMPLES=17 blender -b -t 7 --python-exit-code 1 -P model.py
CLAY_SAMPLES=13 blender -b vq07.blend -P inspect_model.py
COMMIT_SCENE=1 blender -b vq07.blend --python-exit-code 1 -P circuit.py
blender -b vq07.blend --python-exit-code 1 -P sweep.py
blender -b vq07.blend --python-exit-code 1 -P organize.py
blender -b vq07.blend --python-exit-code 1 -P audit_model.py
blender -b --python-exit-code 1 -P rivals.py
python3 prepare_assets.py --models-only
npm run build
```

## 回归测试

运行 `npm test`（即 `node opponents_test.mjs`）检查超车、套圈与占道场景。先构建两版游戏，再使用装有 Python Playwright 和本地 Chrome 的环境运行下列脚本。浏览器测试使用临时目录写入截图或测试页面。

| 测试 | 覆盖内容 |
| --- | --- |
| `grid_test.py` | 对比五组发车灯亮起、切换机位和重新发车时的紫车画面 |
| `results_test.py` | 发车稳定性、完赛排名、刷新后读取与小屏布局 |
| `web_test.py` | 静态子路径、冷加载、缓存复用、按需音乐、看车与比赛 |
| `verify.py` | 不同驾驶策略的三圈比赛、重开、暂停和看车机位 |
| `locale_test.py` | 语言回退和手机布局 |
| `surface_test.py` | 广告牌、起跑门两端、制动灯与反射 |
| `playback_test.py`、`orbit_test.py` | 自动播放和启动页环绕 |
| `camera_test.py`、`livery_test.py`、`exhaust_test.py` | 镜头、涂装、回火及触摸操作 |

## 开源协议与素材来源

本项目源代码采用 [Apache License 2.0](LICENSE) 开源协议。本项目为独立开发的开放轮式单座赛车浏览器游戏，不隶属于任何真实赛事组织或车队。

- **背景音乐**：`assets/bgm_menu.mp3`、`assets/bgm_race.mp3`、`assets/bgm_finish.mp3` 为项目专属 AI 生成音频，版权归作者所有。
- **Three.js**：MIT 许可，详见 [THREE-LICENSE.txt](THREE-LICENSE.txt)。
- [Zwartkops Start Afternoon](https://polyhaven.com/a/zwartkops_start_afternoon) 由 Dimitrios Savva 拍摄，Jarod Guest 处理。棚外 Blender 场景使用 4K，游戏使用 2K，提供比赛时的环境反射。
- 看车、比赛和播放的可见天空使用 [Kloofendal 48d Partly Cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) 实拍全景的 4096 × 2048 JPEG。维修区窗面也采样同一张天空贴图。护墙加入 [Concrete Wall 007](https://polyhaven.com/a/concrete_wall_007) 颜色和法线贴图。
- 阔叶树由 [Island Tree 01](https://polyhaven.com/a/island_tree_01) 和 [Tree Small 02](https://polyhaven.com/a/tree_small_02) 在 Blender Cycles 分别从两个角度渲染。透明贴片已存放在 media 目录，只在需要重新渲染树木时下载上述 1K Blender 文件及配套 textures 目录。在项目目录对每个源文件运行 `blender -b --disable-autoexec /path/to/island_tree_01.blend -P render_trees.py`，另一个文件名为 `tree_small_02.blend`。这些单独的树木源模型未附在仓库内。
- 针叶树使用 rubberduck 的 [High-res tree textures](https://opengameart.org/content/high-res-tree-textures) 实拍图集（CC0）。为控制显存和绘制开销，树木使用面向镜头的贴片和日照方向投影，近距离或正上方观察时可见简化。建筑内部、远山和观众也做了简化。独立 `vq07.blend` 文件使用棚拍和赛道两套灯光。
- 赛道边缘使用 Charlotte Baglioni 的 [Leafy Grass](https://polyhaven.com/a/leafy_grass) 和 Dario Barresi 的 [Gravelly Sand](https://polyhaven.com/a/gravelly_sand)。游戏使用两套 1K 颜色、法线和 ARM 贴图，读取遮蔽和粗糙度通道，在世界坐标中按实际距离混合。
- [Asphalt 02](https://polyhaven.com/a/asphalt_02) 和 [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock) 用于路面与地表。以上 Poly Haven 资产按 [CC0](https://polyhaven.com/license) 提供。
