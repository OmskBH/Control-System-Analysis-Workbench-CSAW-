# GitHub 发布标注建议

本文件记录仓库发布到 GitHub 时建议填写的 About、topics、Release 和标签。内容已由本仓库维护者（AI 编程智能体，模型 `deepseek-flash`）整理。

## Repository About

**Description（复制到仓库右上角 About）：**

```text
控制系统分析工作台：根轨迹、伯德图、奈氏图与 GM/PM 稳定裕度。纯 JavaScript 离线运行，含 Windows EXE 和 Android APK。
```

**Website：**

启用 GitHub Pages 后填写 Pages 地址；或留空。仓库根目录可以直接部署为静态站点。

**Topics（20 个）：**

```text
control-systems
control-engineering
control-theory
root-locus
bode-plot
nyquist-plot
frequency-response
stability-analysis
javascript
html5
canvas
vanilla-js
offline-app
windows
android
webview2
education
engineering-tools
computer-aided-engineering
ai-assisted
```

## Release 标注

- Tag：`v1.0.0`
- Title：`控制系统分析工作台 v1.0.0`
- Release notes 开头建议：

```markdown
首个公开版本。包含根轨迹、伯德图、奈氏图、GM/PM 稳定裕度，以及 Windows EXE / Android APK。

AI 生成说明：本仓库由 DeepSeek Harness 中的 deepseek-flash（DeepSeek Flash）模型智能体编写和整理。详见 AI_USAGE.md。
```

- 上传文件：
  - `release/v1.0.0/ControlSystemsWorkbench.exe`
  - `release/v1.0.0/ControlSystemsWorkbench-portable.zip`
  - `release/v1.0.0/ControlSystemsWorkbench-debug.apk`
  - `release/v1.0.0/SHA256SUMS.txt`
- 推送 `v1.0.0` 标签后 `.github/workflows/release.yml` 会自动创建 Release 并附带这些文件。

## Issue / PR 标签

| 标签 | 建议颜色 | 用途 |
| --- | --- | --- |
| `bug` | `#d73a4a` | 功能错误、计算错误 |
| `enhancement` | `#a2eeef` | 新功能 / 改进 |
| `documentation` | `#0075ca` | README、说明、截图 |
| `numerical-core` | `#5319e7` | 根轨迹 / 频域 / 裕度算法 |
| `ui` | `#fbca04` | 页面、Canvas、交互、图例 |
| `packaging` | `#bfd4f2` | Windows / Android / 发布包 |
| `good first issue` | `#7057ff` | 适合新贡献者 |
| `help wanted` | `#008672` | 需要外部帮助 |

建议默认标签保留 GitHub 自带的 `bug`、`documentation`、`enhancement`、`good first issue`、`help wanted`，再新增 `numerical-core`、`ui`、`packaging`。

创建命令示例（需要 `gh` 登录）：

```powershell
gh label create numerical-core --color 5319e7 --description "根轨迹/频域/裕度算法"
gh label create ui --color fbca04 --description "页面、Canvas、交互、图例"
gh label create packaging --color bfd4f2 --description "Windows/Android/发布包"
```

## GitHub Pages

- Settings → Pages → Build and deployment → Source 选择 **GitHub Actions**；
- 推送到 `main` 后 `.github/workflows/pages.yml` 自动部署；
- 部署完成后把 Pages 地址填入 About 的 Website。

## Social preview

建议使用 `preview-bode.png` 或 `preview.png` 作为仓库 Social preview。若要严格适配 GitHub 推荐的 1280×640，可以重新裁切一张截图。

## 可复制的 AI 声明

```text
本项目由 DeepSeek Harness 编程智能体（模型：deepseek-flash / DeepSeek Flash）编写、修改和整理。
用户提出需求并确认产品方向；AI 生成内容可能存在错误，实际控制系统设计前请独立审查与验证。
详见 AI_USAGE.md。
```

## 一键设置 About / topics / 标签

安装并登录 GitHub CLI 后，在仓库根目录运行：

```powershell
powershell -ExecutionPolicy Bypass -File scripts\setup-github.ps1
# 或指定仓库
powershell -ExecutionPolicy Bypass -File scripts\setup-github.ps1 -Repository OmskBH/你的仓库名
```

脚本会调用 `gh repo edit` 设置 About description 和 20 个 topics，并创建/更新 `numerical-core`、`ui`、`packaging` 标签。

## 推送命令

```powershell
git push origin main
git push origin v1.0.0
```

如远端不是目标仓库，请先：

```powershell
git remote set-url origin <你的 GitHub 仓库地址>
```
