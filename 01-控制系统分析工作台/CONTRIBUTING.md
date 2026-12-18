# Contributing

欢迎提交 Issue / PR。

## 本地开发

项目没有 npm 依赖。直接用现代浏览器打开 `index.html` 即可；手机布局打开 `mobile.html`。

修改后至少验证：

- 桌面 `index.html` 的根轨迹、伯德图、奈氏图三个标签；
- 手机 `mobile.html` 的底部导航和三个视图；
- 表达式输入与系数输入都能重绘；
- 数值测试通过：

```powershell
node tests/core.test.js
```

## 修改数值核心

数值代码在 `rootlocus-core.js`，公开函数见文件底部的 `return` 对象。改动根轨迹、频域、裕度或 Kc 计算时，请：

1. 在 `tests/core.test.js` 增加最小可复现用例；
2. 保持纯 JavaScript、无 DOM 依赖；
3. 在 README 的「数值方法」同步说明。

## 前端约定

- 只使用原生 HTML / CSS / JavaScript，不引入构建工具和运行时 CDN；
- 保持 `file://` 双击可用（不要改成 ES Module）；
- 根轨迹、伯德图、奈氏图共用同一输入 `G(s)`；
- 频域图按开环 `G(jω)` 绘制，不包含 K；
- 新视觉元素请沿用奶白纸张、粗描边、硬阴影的漫画风。

## 构建产物

```text
windows/*.exe / *.zip
windows/native/*.exe / *.obj / *.res
windows/native/web/
android/assets/
android/*.apk
android/.build/
.build/
```

以上都由脚本生成，已写入 `.gitignore`，不要直接提交。发布包放到 `release/<version>/`。

构建方式见：

- `windows/README.md`
- `android/README.md`
- `interface/README.md`

## 图片皮肤

`interface/ui.png` 是可直接替换的整页 UI 图片；修改静态卡片布局时，请同时重新生成并检查 `interface/preview.png`。

## 提交信息

建议使用简洁的 conventional 前缀：

```text
feat: add asymptotic Bode corners
fix: handle repeated roots in critical gain
docs: improve README download section
```
