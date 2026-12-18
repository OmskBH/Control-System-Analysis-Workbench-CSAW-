# 控制系统分析工作台 v1.0.0

发布日期：2026-12-18

## 下载

| 文件 | 平台 | 说明 |
| --- | --- | --- |
| `ControlSystemsWorkbench-portable.zip` | Windows 10/11 x64 | 解压后双击 `Run-ControlSystems.bat` |
| `ControlSystemsWorkbench.exe` | Windows 10/11 x64 | 单文件 EXE，需要 WebView2 Runtime |
| `ControlSystemsWorkbench-debug.apk` | Android 6.0+ | 离线 WebView App，debug 签名 |

SHA-256 校验值见 [`SHA256SUMS.txt`](SHA256SUMS.txt)。

## Windows 使用说明

1. 下载并解压 `ControlSystemsWorkbench-portable.zip`；
2. **双击 `Run-ControlSystems.bat`**（或 `启动控制系统分析工作台.bat`），不要直接双击 EXE；
3. 启动器会把 EXE 复制到 `%LOCALAPPDATA%\ControlSystemsWorkbench\bin\`，去掉下载标记后以普通权限启动；
4. 不需要管理员权限；如果系统缺少 Microsoft Edge WebView2 Runtime，程序会提示下载地址。

> EXE 没有商业代码签名，直接运行可能触发 SmartScreen「未知发布者」提示。优先通过便携包启动器运行；若仍提示，点「更多信息 → 仍要运行」。

## Android 使用说明

1. 把 APK 传到 Android 手机；
2. 允许「安装未知应用」后安装；
3. 应用显示名为「控制系统分析工作台」，完全离线运行；
4. 内部包名保留 `com.rootlocus.app`，可以覆盖旧版本安装；
5. 这是 debug 签名版本，适合个人安装测试；上架应用商店需要 release 签名与正式构建。

## 包含功能

- 根轨迹：分支、渐近线、分离/会合点、虚轴交点、临界稳定 Kc；
- 伯德图：渐近幅频折线、精确幅频、精确相位、转折频率、低频增益/斜率、GM/PM；
- 奈氏图：正负频率、临界点 `(-1, 0)`、单位圆、缩放/平移；
- 手机底部导航与适宽布局；
- 全部 HTML / CSS / JS 都打包在应用内，不依赖网络。

## AI 生成声明

本版本由 **DeepSeek Harness** 编程智能体编写、修改和打包，所用模型为 **`deepseek-flash`（DeepSeek Flash）**。用户提出需求并确认产品方向；当前会话未调用其他 LLM 生成代码或文档。AI 生成内容可能存在错误，实际使用前请独立审查与验证。详见仓库根目录 [`AI_USAGE.md`](../../AI_USAGE.md)。

## 已知限制

- 频域图绘制 **开环 G(jω)**，不含 K；根轨迹仍按 `1 + K·G(s) = 0` 计算；
- 分母最高 6 阶；
- 表达式不会自动约去零极点公因式；
- 图片皮肤 `interface/` 仍固定展示根轨迹主视图；
- Android 包安装后的实际点击未在真机自动化测试。
