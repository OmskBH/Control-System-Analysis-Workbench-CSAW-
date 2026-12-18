# Changelog

## v1.0.0 — 2026-12-18

首个公开版本。

### Added

- **根轨迹**：表达式 / 系数输入、闭环极点、分离点、渐近线、实轴段、虚轴交点；
- **临界稳定增益 Kc**：解析结式求解，支持多个临界值与连续临界情况；
- **伯德图**：渐近幅频折线、精确幅频虚线、精确相位、转折频率、低频增益/斜率、斜率序列、GM/PM、十字坐标轴；
- **奈氏图**：正/负频率曲线、临界点 `(-1, 0)`、单位圆、滚轮缩放/拖动平移；
- **三种视图**共用同一个 `G(s)` 输入，根轨迹 K 滑块与频域视图分离；
- 手机版 `mobile.html` 与桌面版 `index.html`；
- 原生 Win32 + WebView2 Windows EXE / 便携包；
- Android WebView 离线 APK；
- 图片皮肤 `interface/ui.png` 与 PNG 导出 API；
- 17 项 Node 数值回归测试。

### Changed

- 品牌由「根轨迹工作台」更名为 **控制系统分析工作台 / Control Systems Studio**；
- 调整目录与页面标题，界面覆盖根轨迹、伯德图、奈氏图；
- 图片皮肤、预览图、README 与打包脚本全部使用新名称。

### Notes

- 本版本的代码、文档和发布物料由 DeepSeek Harness 编程智能体（模型：`deepseek-flash` / DeepSeek Flash）编写和整理；用户提出需求并确认产品方向。详见 `AI_USAGE.md`；
- Windows EXE 未做商业代码签名，首次运行请使用 `Run-ControlSystems.bat`；
- Android APK 为 debug 签名，适合个人安装测试；
- 频域图绘制开环 `G(jω)`，不含 K；根轨迹仍按 `1 + K·G(s) = 0` 计算。
