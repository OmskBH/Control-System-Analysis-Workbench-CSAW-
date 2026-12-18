# Android App

这是一个**离线 Android 应用**：原生 `WebView` 外壳 + 内置手机版控制系统分析页面（根轨迹 / 伯德图 / 奈氏图）。安装后不依赖服务器、不需要网络。

## 直接安装

把 [`../release/v1.0.0/ControlSystemsWorkbench-debug.apk`](../release/v1.0.0/ControlSystemsWorkbench-debug.apk) 传到安卓手机，点击安装。

- Android 6.0（API 23）及以上；
- 首次安装可能需要在系统设置中允许“安装未知应用”；
- 应用完全离线，数据不会离开手机；
- 这是 debug 签名版本，适合个人安装测试；上架应用商店需要另行配置 release 签名。

## 包含功能

- 根轨迹绘制、缩放/平移、点击轨迹选 K；
- 伯德图 / 奈氏图切换：渐近幅频折线、转折点、十字坐标轴、精确相位、GM / PM；
- K 滑块、Kc 临界增益直接显示和一键跳转；
- 稳定性 / 闭环极点 / ζ、ωn / 系统信息；
- 手机端底部导航；
- 全部资源内置在 APK 的 `assets/` 中。

## 重新构建

要求：

- JDK 17
- Android SDK Platform 34
- Android SDK Build-Tools 34.0.0

在项目根目录运行：

```powershell
powershell -ExecutionPolicy Bypass -File android\build_apk.ps1 `
  -Jdk "C:\path\to\jdk-17" `
  -Sdk "C:\path\to\android-sdk"
```

脚本会：

1. 从根目录复制 `mobile.html`、`mobile.css`、`styles.css`、`rootlocus-core.js`、`app.js` 到 `android/assets/`；
2. 用 `aapt2` 编译资源并打包；
3. 编译 `MainActivity.java`，用 `d8` 生成 `classes.dex`；
4. `zipalign` + `apksigner` 签名；
5. 输出 `android/ControlSystemsWorkbench-debug.apk`（构建产物已在 `.gitignore` 中排除）。

发布新版本时，把 APK 复制到 `release/<version>/`，并在 `release/<version>/SHA256SUMS.txt` 中更新哈希。

## 结构

```text
android/
├── AndroidManifest.xml
├── src/com/rootlocus/app/MainActivity.java
├── res/values/styles.xml
├── res/values/colors.xml
├── res/mipmap-*/ic_launcher.png
├── build_apk.ps1
├── debug.keystore             # debug 签名密钥，保证本地构建可复现
└── README.md
```

`android/assets/` 和 `android/ControlSystemsWorkbench-debug.apk` 由构建脚本生成，不进入 Git。应用显示名为「控制系统分析工作台」，内部包名保留 `com.rootlocus.app`。





