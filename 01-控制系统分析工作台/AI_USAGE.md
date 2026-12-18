# AI Usage & Model Disclosure

## 摘要

本仓库的代码、文档、测试与发布物料是在 **DeepSeek Harness** 中由编程智能体生成和修改的。当前会话使用的模型是：

```text
model: deepseek-flash
display: DeepSeek Flash
harness: DeepSeek Harness
```

## AI 参与范围

| 范围 | 内容 |
| --- | --- |
| 数值核心 | 根轨迹扫描、Aberth–Ehrlich 求根、分离/会合点、临界增益结式求解、频域响应、稳定裕度、渐近伯德折线 |
| 前端 | 桌面与手机 HTML/CSS、Canvas 根轨迹/伯德/奈氏绘图、K 滑块、Kc 跳转、十字坐标轴与图例 |
| 桌面端 | 原生 Win32 + WebView2 外壳、资源嵌入、普通权限启动器、Windows 打包脚本 |
| Android | WebView 离线外壳、Manifest、图标、APK 打包与校验 |
| 图片皮肤 | `ui.png`、模板、PNG 导出 API、预览图 |
| 文档与发布 | README、CHANGELOG、CONTRIBUTING、LICENSE、GitHub Actions、Release 说明和哈希 |

## 用户角色

用户提出产品的功能需求、界面偏好和发布目标，并在迭代中给出反馈、截图和确认。代码与文档由 AI 编写和整理；产品方向由用户决定。

## 未使用的模型

当前会话中没有调用其他 LLM 生成仓库中的代码或文档（例如 OpenAI、Claude、Gemini 等）。构建和测试使用的是本地 Node.js、Python、MSVC 与 Android SDK；它们不是语言模型。

## 验证

- `node tests/core.test.js`：17 项数值回归测试通过；
- 浏览器中实际检查了根轨迹、伯德图、奈氏图三个视图与桌面/手机布局；
- Windows EXE 在 Windows 11 上启动并验证过页面与频域视图；
- Android APK 完成资源校验与 debug 签名校验；没有在真机上完成自动化点击测试；
- Release 文件的 SHA-256 记录在 `release/v1.0.0/SHA256SUMS.txt`。

## 限制

- AI 生成的数值代码不能替代正式的控制系统设计审查；
- 频域视图绘制**开环 G(jω)**，不包含 K；根轨迹按 `1 + K·G(s) = 0` 计算；
- 图片皮肤固定展示根轨迹主视图；
- Windows EXE 未做商业代码签名，Android APK 为 debug 签名版本；
- 本项目使用 MIT License，不对适销性或特定用途作保证。

## 日期与版本

- 版本：v1.0.0
- 日期：2026-12-18
