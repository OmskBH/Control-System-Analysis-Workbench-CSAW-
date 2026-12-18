# 控制系统分析工作台 · Control Systems Studio

![License: MIT](https://img.shields.io/badge/license-MIT-yellow)
![Tests: 17 passing](https://img.shields.io/badge/tests-17%20passing-brightgreen)
![Vanilla JS](https://img.shields.io/badge/frontend-vanilla%20JS-blue)
![Offline](https://img.shields.io/badge/offline-ready-171512)
![AI assisted: DeepSeek Flash](https://img.shields.io/badge/AI%20assisted-deepseek--flash-6f42c1)

一个**无需安装、无外部依赖**的连续时间控制系统交互分析工具。输入一个传递函数，同时得到：

- **s 平面根轨迹**：闭环极点、分离/会合点、渐近线、虚轴交点、临界稳定 K；
- **伯德图**：渐近幅频折线、精确幅频、精确相位、转折频率、GM / PM；
- **奈氏图**：正负频率、临界点 `(-1, 0)`、单位圆、可缩放/平移；
- **稳定裕度**：`ωc`、`ωpc`、`PM`、`GM`。

核心计算全部在浏览器前端完成（纯 JavaScript），不会上传任何输入数据，也不需要 Python、`control`、Pyodide 或联网加载 CDN。界面采用奶白纸张、黑色粗描边、硬阴影和网点纹理的漫画风。

![界面预览](preview.png)

| 伯德图 | 奈氏图 |
| --- | --- |
| ![伯德图](preview-bode.png) | ![奈氏图](preview-nyquist.png) |

---

## 下载与体验

### 直接在线使用

- 桌面版：[index.html](index.html)
- 手机版：[mobile.html](mobile.html)

直接用现代浏览器打开即可，无需构建、无需登录。

如果发布到 GitHub：仓库 Settings → Pages → Build and deployment 选择 **GitHub Actions**，push 到 `main` 后 [`.github/workflows/pages.yml`](.github/workflows/pages.yml) 会自动部署静态站点。

发布新版本时推送 `v*` 标签（例如 `git push origin v1.0.0`），[`.github/workflows/release.yml`](.github/workflows/release.yml) 会自动创建 GitHub Release，并附上 `release/` 中的 EXE / ZIP / APK 与 SHA-256 校验文件。

### 官方构建产物

当前版本 **v1.0.0**，文件哈希见 [`release/v1.0.0/SHA256SUMS.txt`](release/v1.0.0/SHA256SUMS.txt)：

| 平台 | 文件 | 说明 |
| --- | --- | --- |
| Windows 10/11 x64 | [`ControlSystemsWorkbench-portable.zip`](release/v1.0.0/ControlSystemsWorkbench-portable.zip) | 解压后双击 `Run-ControlSystems.bat`；不需要管理员 |
| Windows 单文件 | [`ControlSystemsWorkbench.exe`](release/v1.0.0/ControlSystemsWorkbench.exe) | 原生 Win32 + WebView2，约 475 KB |
| Android 6.0+ | [`ControlSystemsWorkbench-debug.apk`](release/v1.0.0/ControlSystemsWorkbench-debug.apk) | 离线 WebView App；debug 签名，适合侧载 |
| 静态 Web | 本仓库根目录 | 可部署到 GitHub Pages 或任意静态托管 |

> Android 内部包名保留 `com.rootlocus.app`，用于覆盖升级；应用显示名称是 **控制系统分析工作台**。
>
> Windows EXE 未做商业代码签名；首次运行请优先使用压缩包里的启动器，避免 SmartScreen 的下载标记提示。详细说明见 [`windows/README.md`](windows/README.md)。

---

## 图片皮肤 UI / 外部导出接口

如果希望**通过替换一张图片来替换整个 UI**，使用 [`interface/`](interface/README.md)：

- `interface/ui.png`：可直接替换的整页 UI 图片；
- `interface/index.html`：图片皮肤 + 实时控件叠加；
- `interface/export_ui.py`：把当前 UI 导出为 PNG 的外部 HTTP API / CLI，输出到 `interface/exports/`；
- `interface/start.bat` / `interface/start_api.bat`：一键启动。

详见 [interface/README.md](interface/README.md)。

---

## 快速开始

### 手机端

直接打开 [`mobile.html`](mobile.html)（手机浏览器或桌面浏览器的手机模式）。

![手机端预览](mobile-preview.png)

- 根轨迹图优先显示，K 滑块和 Kc 按钮紧随其下；
- 底部固定“绘图 / 输入 / 数据”导航；
- 支持单指拖动平移、点击轨迹选 K、`+ / −` 缩放；
- 输入面板在图表下方，可随时点击底部“输入”跳转。

如果手机和电脑在同一 Wi-Fi，双击 [`start-mobile.bat`](start-mobile.bat)，按窗口里显示的 `http://电脑IP:8080/mobile.html` 在手机浏览器打开。首次运行需要允许 Windows 防火墙的“专用网络”访问。

### Android App（离线安装）

[`ControlSystemsWorkbench-debug.apk`](release/v1.0.0/ControlSystemsWorkbench-debug.apk) 是可直接安装的安卓 APK：

- Android 6.0 及以上；
- 原生 WebView 外壳，所有 HTML/CSS/JS 已打包进 APK，**安装后完全离线**，不需要服务器；
- 支持手机端的根轨迹、K 滑块、Kc 跳转、缩放/平移和数据面板。

把 APK 传到手机安装即可；首次安装可能需要在系统设置中允许“安装未知应用”。这是 debug 签名版本，适合个人安装测试。

源码、图标和重新构建脚本见 [`android/README.md`](android/README.md)。

### Windows EXE（原生桌面应用）

[`ControlSystemsWorkbench.exe`](release/v1.0.0/ControlSystemsWorkbench.exe) 是原生 Win32 + WebView2 的单文件桌面应用：

- Windows 10 / 11，64 位；
- 单文件约 470 KB，页面资源已嵌入 EXE；
- 使用系统 WebView2 渲染，不依赖 .NET / Python / Node；
- 支持桌面三栏布局、根轨迹、K 滑块、Kc 跳转、缩放/平移和数据面板；
- 完全离线，不上传数据；
- manifest 已声明普通权限 `asInvoker`，不需要管理员运行。

**第一次运行请解压 [`ControlSystemsWorkbench-portable.zip`](release/v1.0.0/ControlSystemsWorkbench-portable.zip)，双击其中的 `Run-ControlSystems.bat` 或 `启动控制系统分析工作台.bat`。** 启动器会把 EXE 复制成一份不带“来自 Internet”标记的本地副本，再以普通权限启动，从而避免 SmartScreen 拦截。不要直接双击 EXE，否则仍可能触发提示。如果系统缺少 WebView2 Runtime，程序会提示下载安装。

源码、构建脚本和依赖说明见 [`windows/README.md`](windows/README.md)。

### 方式一：直接打开桌面版（推荐）

双击 `index.html`，用 Chrome / Edge / Firefox 打开即可。

页面使用普通 `<script>` 文件而不是 ES Module，因此 `file://` 方式也能正常加载。

### 方式二：本地 HTTP 服务

如果浏览器策略限制本地文件，或希望通过 URL 访问，可双击 `start.bat`。

脚本会：

1. 优先使用系统已安装的 Python 启动 `127.0.0.1:8765`；
2. 如果找不到 Python，则自动改为直接打开 `index.html`；
3. 在本机 dsh 环境中还会尝试使用其自带的 Python 运行时。

也可以手动启动：

```powershell
python -m http.server 8765 --bind 127.0.0.1
```

然后访问 `http://127.0.0.1:8765/index.html`。

> `start.bat` 的服务器窗口需要保持打开；关闭窗口即停止服务。

> 说明：本次按题目允许的备选方案交付为**独立本地 Web 工具**，没有安装或修改 dsh profile，也不依赖 dsh 插件 API；因此可以直接用任意现代浏览器打开，也不会因 dsh 版本升级而失效。

---

## 输入格式

### 1. 表达式输入

变量固定为 `s`，支持：

- `+ - * / ^`
- 括号
- 隐式乘法：`2s`、`s(s+1)`、`(s+1)(s+2)`
- 小数、科学计数法：`1e-3`
- 负指数：`1/(s+1)^2`、`(s+1)^-1`

示例：

```text
1/(s*(s+1))
1/(s*(s+1)*(s+2))
(s+2)/(s^2+2*s+5)
(s+1)(s+4)/(s*(s+2)^2)
2.5/(s^3+3*s^2+2*s)
```

### 2. 分子 / 分母系数输入

按 **降幂** 输入，可以带方括号，也可以用逗号或空格分隔：

```text
分子: [1]
分母: [1, 3, 2, 0]      # 表示 s^3 + 3s^2 + 2s
```

约束：

- 分母阶数至少 1 阶，最高 **6 阶**；
- 分子阶数不得高于分母；
- 分子不能为 0。

---

## 界面操作

| 操作 | 效果 |
|---|---|
| 拖动 **K 滑块** | 实时改变 K，更新所有闭环极点 |
| 在 K 数字框输入 | 精确设置 K（不能超过当前 K 上限） |
| **点击根轨迹分支** | 选取该处对应的 K |
| 鼠标滚轮 | 以光标为中心缩放 |
| 按住左键拖动 | 平移视图 |
| Shift + 拖动 | 框选缩放 |
| 双击画布 / “复位” | 恢复自动适配视图 |
| “+ / −” | 根轨迹以中心缩放；伯德/奈氏图缩放频率/复平面 |
| “PNG” | 导出当前激活视图（根轨迹 / 伯德 / 奈氏） |
| 修改 “K 上限” 后点“重绘” | 手动设置 K 扫描范围；留空为自动 |
| 顶部 **根轨迹 / 伯德图 / 奈氏图** 标签 | 切换当前绘图视图 |

伯德图 / 奈氏图操作：

- 伯德图：滚轮以光标为中心缩放频率轴；显示幅值、相位、增益穿越、相位穿越；
- 奈氏图：滚轮缩放、拖动平移、双击复位；实线为 `ω: 0 → ∞`，虚线为镜像的负频率段；
- 频域图绘制的是**开环 G(jω)**，不含当前 K，因此 K 滑块不会改变频域曲线；
- 下方灰色/彩色指标条显示 **GM、PM、ωc、ωpc**，以及频率范围、积分环节数量。

右侧信息面板实时显示：

- 当前 K；
- 系统稳定性：**稳定 / 临界稳定 / 不稳定**；
- **临界稳定增益 Kc**：顶部 K 气泡、K 控制条和系统信息中直接显示；点击 Kc 按钮可跳到该增益；
- 所有闭环极点坐标，以及 LHP / RHP / jω 标签；
- 主导极点，以及最靠近虚轴的复数极点对应的 **ζ、ωn、ωd**；
- 开环极点/零点、相对阶、渐近线、实轴根轨迹段、分离/会合点、虚轴交点；
- 虚轴交点和分离点旁边的“查看”按钮可直接跳到对应 K。

---

## 伯德图与奈氏图

同一个 `G(s)` 输入会同时生成：

- **伯德图**：对数频率轴，上方幅值 `20log10|G|`，下方相位 `∠G`；
  - **渐近幅频折线**为粗蓝线：从低频段 `20lg|K| − v·20lgω` 出发，每经过一个极点/零点就改变斜率；
  - **精确幅频**为细灰虚线，方便对比；
  - **十字坐标轴**：幅值面板画 `0 dB` 水平轴，两面板共用 `ω=1` 垂直轴，相位面板画 `-180°` 参考轴；
  - 转折频率用青色竖线 + 菱形标出，并在顶部标 `P/Z ω=...`；
  - 底部显示低频增益、低频斜率、转折频率、完整斜率序列，以及 `ωc`、`ωpc`、`PM`、`GM`；
- **奈氏图**：复平面上的 `G(jω)`，正频率实线、负频率虚线，标出临界点 `(-1, 0)` 和单位圆；
- **图例**：伯德图与奈氏图下方各有独立图例，说明折线/精确曲线/转折点/穿越点、正负频率/临界点/单位圆/ω 方向；
- **稳定裕度**：根据精确幅频/相频曲线自动计算 **PM** 和 **GM**；
- 低频大增益段在奈氏图自动视图里可能被截断，用滚轮缩放或拖动可以查看。

频域图按开环 `G(jω)` 绘制，不含当前 K；这样 GM/PM 是标准开环稳定裕度。根轨迹仍然由 `1 + K·G(s) = 0` 独立计算。

![伯德图](preview-bode.png)

![奈氏图](preview-nyquist.png)

---

## 验收步骤

1. 打开页面，默认输入 `1/(s*(s+1))`，K 默认为 0：
   - 图上显示开环极点 `0` 和 `-1`；
   - 当前闭环极点高亮在 `0`、`-1`；
   - 稳定性显示“临界稳定”（积分环节在虚轴上）。
2. 将 K 设为 1：
   - 两个闭环极点变为 `-0.5 ± j0.8660`；
   - 稳定性变为“稳定”；
   - 主导极点指标显示 `ζ = 0.5`、`ωn = 1 rad/s`。
3. 点击“三阶 · 跨虚轴”示例（自动设置 K = 6.2）：
   - 稳定性显示“不稳定”；
   - 顶部 K 气泡和 K 控制条直接显示 **临界 Kc = 6**；
   - 紫色虚轴交点标记在 `s = ±j1.414`；
   - 点击 `Kc = 6` 按钮可直接跳到临界状态；在 K 数字框输入 `5.9` 则显示“稳定”。
4. 切换“分子 / 分母系数”，输入 `[1]` / `[1, 3, 2, 0]` 后重绘：
   - 与表达式 `1/(s*(s+1)*(s+2))` 的结果一致。
5. 切到 **伯德图**：
   - 粗蓝幅频线在 `ω=1, 2` 两个转折点改变斜率；
   - 十字坐标轴：`0 dB` 水平轴、`ω=1` 垂直轴线、相位 `-180°` 参考轴；
   - 青色竖线和菱形标出 `P ω=1`、`P ω=2`；
   - 底部显示低频增益 `-6.021 dB`、低频斜率 `-20 dB/dec`、斜率序列 `-20 → -40 → -60 dB/dec`；
   - `ωc ≈ 0.4457`、`ωpc ≈ 1.414`、`PM ≈ 53.41°`、`GM ≈ 15.56 dB`；
   - 伯德图下方图例标明渐近幅频、精确幅频、转折频率、精确相位、穿越频率。
6. 切到 **奈氏图**：
   - 正/负频率曲线、临界点 `(-1, 0)`、单位圆均显示；
   - 图例标明正频率、负频率镜像、临界点、单位圆、ω 增大方向；
   - 滚轮可缩放，拖动可平移，双击复位。
7. 刷新页面后，输入框恢复默认值，可重新输入任意新的 G(s)。

---

## 计算与实现说明

### 文件结构

```text
控制系统分析工作台/
├── index.html              # 桌面版页面
├── mobile.html             # 手机端页面
├── styles.css              # 奶白漫画风主题
├── mobile.css              # 手机端布局覆盖
├── rootlocus-core.js       # 无 DOM 依赖的数值核心（根轨迹 + 频域）
├── app.js                  # Canvas 绘图、交互、三视图
├── start.bat               # 桌面版本地 HTTP 启动器
├── start-mobile.bat        # 手机同 Wi-Fi 访问启动器（0.0.0.0:8080）
├── android/                # Android WebView 工程与构建脚本
├── windows/                # 原生 Win32 + WebView2 工程与构建脚本
├── interface/              # 图片皮肤 UI 与 PNG 导出 API
├── release/v1.0.0/         # 发布用 EXE / ZIP / APK 与 SHA256
├── tests/core.test.js      # Node 数值回归测试（17 项）
├── .github/workflows/      # GitHub Actions（CI + Pages 部署）
├── LICENSE                 # MIT License
└── README.md
```

### 数值方法

1. 表达式解析使用一个小型递归下降解析器，直接进行有理多项式运算，得到 `N(s)/D(s)`。
2. 根轨迹由 `D(s) + K·N(s) = 0` 扫描 K 得到：
   - K 网格采用“近零密集 + 全域线性”的混合采样；
   - 每个 K 下的根用 **Aberth–Ehrlich 同时迭代** 求取；
   - 先用多项式 GCD / 平方自由部分处理重根，再做 Newton 抛光；
   - 分支之间用最小平方距离匹配，保持曲线连续。
3. 几何元素：
   - 渐近线质心 `σ = (Σp − Σz)/(n−m)`，角度 `(2k+1)π/(n−m)`；
   - 实轴根轨迹段按“右侧实极点/零点个数为奇数”判定；
   - 分离/会合点由 `D'N − DN' = 0` 求得，并用 `K = −D/N` 筛选正增益；
   - 临界增益 Kc 通过消去 K 的结式 `Dr·Ni − Di·Nr = 0` 解析求出，再回代 `K = −D(jω)/N(jω)`；因此能覆盖普通穿越和切触虚轴的情况，不依赖 K 采样网格。
4. 稳定性判据：
   - 任一闭环极点实部大于容差 → 不稳定；
   - 全部实部小于负容差 → 稳定；
   - 否则 → 临界稳定。
5. 主导复数极点指标：
   - `ζ = −Re(s)/|s|`
   - `ωn = |s|`
   - `ωd = |Im(s)|`
6. 频域：
   - 在 `s = jω` 处对分子/分母多项式做 Horner 求值，得到 `G(jω)`；
   - 幅值 `20log10|G|`，相位 `atan2(Im, Re)` 并做相位展开；
   - 频率范围由非零开环极点/零点尺度自动确定，对数采样约 720 点，并补入精确转折频率；
   - 增益穿越由幅值 `0 dB` 插值求出，相位穿越由 `-180°` 插值求出；
   - `PM = wrap180(180° + ∠G(jωc))`，`GM = -20log10|G(jωpc)|`。
7. 渐近 Bode 幅频：
   - 令 `G(s) ≈ Klow / s^v`（`v` 为净积分阶数），低频折线在 `ω=1` 处为 `20lg|Klow|`，斜率为 `-v·20 dB/dec`；
   - 每个实极点/零点在转折频率处使斜率变化 `-20/+20 dB/dec`；一对共轭复数极点/零点变化 `-40/+40 dB/dec`；
   - 转折点按频率排序、合并重根；折线的每段由 `L(ω)=L1 + lowSlope·lgω + Σ Δslope·lg(ω/ωi)` 计算；
   - 精确幅频另用虚线绘制，只作为对照；相位仍使用精确 `∠G(jω)`。

### 自动 K 范围

自动范围根据极点/零点尺度、相对阶和分子分母首项系数估算，并会纳入有限正增益处的分离/会合点，确保曲线在增益增大时能展示分裂等关键几何。用户可在“K 扫描范围”中手动覆盖，支持 `1e-6` 到 `1e12`。

---

## 已知边界

- 仅处理实系数、连续时间、单位负反馈、`K ≥ 0` 的系统；不支持纯复数系数输入。
- 分母最高 6 阶；更高阶请在数值核心中调整限制。
- 表达式按输入的有理形式处理，不会自动约去分子/分母的公因式；如有零极点对消，请先手动化简。
- 根轨迹使用数值方法，接近重根或极端病态系数时可能有很小的数值误差；界面会对重根做平方自由处理。
- “主导极点”按实部最大选取；如果实极点比复数极点更靠近虚轴，面板会同时显示最近复数极点的 ζ/ωn，并明确标注。
- 自动 K 上限是启发式选择，超大范围或极小增益系统可通过手动设置 K 上限获得更好的局部视图。

---

## 运行测试

在项目目录执行：

```powershell
node tests/core.test.js
```

dsh 环境没有全局 Node 时，可使用其自带 Node：

```powershell
& "E:\deepseek\resources\runtime\primary-runtime\dependencies\node\bin\node.exe" "tests/core.test.js"
```

测试覆盖：

- 表达式与系数解析；
- 二次/六次重根；
- 二阶根轨迹的极点、渐近线、实轴段、分离点；
- 三阶系统的临界 Kc、虚轴交点与稳定性切换；
- 四阶系统 Kc=10、连续临界情况（1/(s²+1)）；
- ζ / ωn；
- 带零点的自动 K 范围；
- 6 阶系统扫描；
- 一阶系统频响与 Bode 数值；
- 渐近伯德图低频增益、转折频率与分段斜率；
- 三阶系统 GM / PM / 穿越频率；
- 一阶/三阶奈氏图正负频率镜像、临界点和有限显示范围；
- 整数格式化（`1000` 不会被格式化成 `1`）。

```powershell
# 在仓库根目录
node tests/core.test.js
# 期望：17 tests passed.
```

CI 配置见 [`.github/workflows/ci.yml`](.github/workflows/ci.yml)，每次 push / PR 都会运行同一套测试。

---

## AI 生成声明与模型

本仓库在当前协作中由 **DeepSeek Harness 编程智能体** 编写、修改和整理，所用模型为 **`deepseek-flash`（DeepSeek Flash）**。

- **AI 参与范围**：需求拆解、数值算法（根轨迹 / 频域 / Kc / GM-PM）、前端与 Canvas 绘图、Windows/Android 打包脚本、测试、README、截图和发布整理。
- **用户角色**：提出产品需求、提供界面与功能反馈、确认产品方向。
- **其他模型**：当前会话中没有调用其他 LLM 生成仓库代码或文档。
- **提示**：AI 生成内容可能有错误或遗漏。用于实际控制系统设计、硬件调试或生产环境前，请由具备相应资质的人员独立审查、仿真和验证。

更完整的生成范围、验证方式和限制见 [`AI_USAGE.md`](AI_USAGE.md)。GitHub 发布所需的 About 简介、topics、Release 标题和标签建议见 [`GITHUB_PUBLISHING.md`](GITHUB_PUBLISHING.md)。

---

## 贡献

欢迎提 Issue 或 PR：

1. 先阅读 [`CONTRIBUTING.md`](CONTRIBUTING.md)；
2. 修改数值核心时请补充 `tests/core.test.js` 的回归测试；
3. 修改前端后请至少验证 `index.html` 和 `mobile.html` 两种布局；
4. 不要提交 `windows/*.exe`、`android/*.apk`、`android/assets/`、`windows/native/web/` 等构建产物（由脚本生成，已在 `.gitignore` 中排除）。

版本变更见 [`CHANGELOG.md`](CHANGELOG.md)，发布包见 [`release/v1.0.0/`](release/v1.0.0/README.md)。

## 许可

本项目使用 [MIT License](LICENSE)。

控制系统的数学计算用于学习与工程辅助；实际控制器设计请结合仿真、硬件与安全规范进行独立验证。

