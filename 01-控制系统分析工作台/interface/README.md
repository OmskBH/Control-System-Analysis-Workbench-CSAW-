# 图片皮肤 UI 与外部导出接口

这个目录把根轨迹工具做成**整页图片皮肤 UI**：

- `ui.png` 是静态界面图，负责背景、卡片边框、标题、标签、图例和整体布局。
- 上层透明地叠加实时控件：输入框、按钮、K 滑块、根轨迹 Canvas、稳定性/极点/ζ/ωn 数据。
- 临界稳定增益 **Kc** 直接显示在顶部 K 气泡、K 控制条和系统信息中，可一键跳转。
- 图片皮肤固定展示根轨迹主视图；伯德图 / 奈氏图请使用标准 `index.html`、手机版或桌面 EXE。
- **替换 `ui.png` 就替换界面外观**；实时计算和交互仍然正常工作。

![图片皮肤 UI 预览](preview.png)

```
interface/
├── index.html          # 图片皮肤 UI 页面
├── skin.css            # 页面缩放与图片/iframe 叠层
├── skin.js             # 换图、缩放、参数传递
├── ui.png              # ★ 可替换的静态 UI 图片
├── template.css        # 生成 ui.png 时隐藏动态区域
├── build_skin.py       # 重新生成 ui.png
├── export_ui.py        # 外部导出 API / CLI
├── start.bat           # 启动图片 UI
├── start_api.bat       # 启动导出 API
├── exports/            # 导出的完整 UI PNG
└── README.md
```

---

## 1. 打开图片皮肤 UI

双击 `start.bat`，浏览器会打开：

```text
http://127.0.0.1:8766/interface/index.html
```

也可以从项目根目录启动 HTTP 服务后访问：

```text
http://127.0.0.1:8765/interface/index.html
```

> 图片皮肤页依赖 iframe 叠加，建议通过 HTTP 打开；直接 `file://` 打开时部分浏览器可能限制 iframe 交互。

---

## 2. 通过替换图片替换 UI

直接覆盖这个文件：

```text
interface/ui.png
```

然后刷新页面。

### 图片规格

- 推荐尺寸：**3320 × 2440 px**（对应 1660 × 1220 CSS 像素、2 倍图）。
- 宽高比：**1660 : 1220**。
- 推荐直接复制现有 `ui.png` 作为模板，在 Photoshop / Figma / 画图工具中修改：
  - 卡片位置、标题、标签、图例、纸张背景；
  - **保留输入框、K 滑块、图表、右侧数据区域的空白**，实时控件会叠在这些位置；
  - 保持整体尺寸和布局不变，否则实时控件会和新图错位。

实时控件的外观（输入框/按钮/滑块）仍由 `styles.css` 控制；`ui.png` 控制的是整页静态视觉。如果你要连控件颜色一起换，修改 `styles.css` 顶部的 CSS 变量即可。

替换后如果浏览器缓存了旧图，刷新页面即可；页面加载时会自动加缓存参数。

---

## 3. 外部导出接口

### 启动 API

双击 `start_api.bat`，或：

```powershell
python interface/export_ui.py --serve --port 8788
```

接口地址：

```text
http://127.0.0.1:8788
```

### 健康检查

```powershell
Invoke-RestMethod http://127.0.0.1:8788/health
```

### 导出完整 UI 为 PNG

```powershell
$body = @{
  expression = "1/(s*(s+1)*(s+2))"
  K = 6.2
  scale = 2
  filename = "third-order.png"
} | ConvertTo-Json

Invoke-RestMethod `
  -Method Post `
  -Uri http://127.0.0.1:8788/export `
  -ContentType "application/json" `
  -Body $body
```

`curl` 版本：

```bash
curl -X POST http://127.0.0.1:8788/export \
  -H "Content-Type: application/json" \
  -d "{\"expression\":\"1/(s*(s+1))\",\"K\":1,\"scale\":2}"
```

参数：

| 字段 | 说明 |
|---|---|
| `expression` | G(s) 表达式，可选 |
| `K` | 当前增益，可选 |
| `kMax` | 手动 K 上限，可选 |
| `scale` | 输出倍率 1–3，默认 2 |
| `filename` | 输出文件名，可选 |

返回示例：

```json
{
  "ok": true,
  "file": "...\\interface\\exports\\third-order.png",
  "relative": "exports\\third-order.png",
  "bytes": 607309,
  "width": 3320,
  "height": 2440,
  "url": "http://127.0.0.1:8788/files/third-order.png"
}
```

导出的 PNG 保存在：

```text
interface/exports/
```

也可以直接访问：

```text
http://127.0.0.1:8788/files/third-order.png
```

### 命令行单次导出

不启动服务，直接生成：

```powershell
python interface/export_ui.py `
  --expression "1/(s*(s+1))" `
  --K 1 `
  --scale 2 `
  --filename demo.png
```

---

## 4. 重新生成 ui.png

修改了 `interface/template.css` 或基础界面样式后，可重新生成静态皮肤：

```powershell
python interface/build_skin.py
```

脚本会：

1. 打开普通界面；
2. 注入 `template.css` 隐藏输入框、图表和动态数据；
3. 截取 1660 × 1220 的静态壳；
4. 覆盖 `interface/ui.png`。

---

## 5. 已知边界

- `ui.png` 是固定布局皮肤，实时控件按 1660 × 1220 的坐标叠加；替换图必须保持这个布局。
- 图片皮肤页以桌面宽屏为主，会自动缩放到窗口宽度，高度超出时页面滚动。
- 右侧信息卡为最多 6 个闭环极点预留了固定高度，极点较少时会留白；6 阶以内不需要重新排版。
- 外部导出依赖本机 Edge 或 Chrome，可用 `EDGE_PATH` / `CHROME_PATH` 指定浏览器路径。
