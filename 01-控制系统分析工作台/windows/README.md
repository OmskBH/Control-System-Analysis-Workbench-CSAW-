# Windows EXE

`ControlSystemsWorkbench.exe` 是原生 Win32 + Microsoft Edge WebView2 的桌面应用。

## 推荐启动方式（不需要管理员）

可以直接下载 [`../release/v1.0.0/ControlSystemsWorkbench-portable.zip`](../release/v1.0.0/ControlSystemsWorkbench-portable.zip)，解压后双击里面的启动器。单独下载 [EXE](../release/v1.0.0/ControlSystemsWorkbench.exe) 也可以，但首次运行请优先使用便携包里的启动器。

**第一次请双击 `Run-ControlSystems.bat` 或 `启动控制系统分析工作台.bat`，不要直接点 EXE。**

这个批处理会：

1. 逐字节复制 `ControlSystemsWorkbench.exe` 到 `%LOCALAPPDATA%\ControlSystemsWorkbench\bin\`；
2. 新文件是本地生成的，不带 `Zone.Identifier`（“来自 Internet”标记），因此不会被 SmartScreen 当成下载文件拦截；
3. 设置 `__COMPAT_LAYER=RunAsInvoker`，强制用**普通用户权限**启动，不触发管理员提示；
4. 启动本地副本。

如果启动批处理时 Windows 提示“打开文件 - 安全警告”，点“运行”即可，不需要管理员。**不要直接双击 EXE**，否则仍可能触发 SmartScreen。

如果仍然出现 SmartScreen：

- 点“更多信息”；
- 再点“仍要运行”。

这是 Windows 对未签名程序的信誉提示，不需要管理员权限，也不代表程序真的有问题。若系统启用了 **Smart App Control**，它可能会直接阻止未签名程序；此时需要在“Windows 安全中心 → 应用和浏览器控制 → Smart App Control”中关闭，或使用正式代码签名版本。

若希望分发给其他人，建议购买代码签名证书正式签名。

### 运行环境

- Windows 10 / 11，64 位；
- 单文件 EXE，HTML/CSS/JS 已嵌入程序内部；
- **不再向磁盘释放 HTML/CSS/JS**，页面直接从 EXE 资源加载；
- 只有 WebView2 的浏览器配置目录会写到 `%LOCALAPPDATA%\ControlSystemsWorkbench\WebView2`，如果该目录不可写，会自动回退到 `%TEMP%`；
- 不写注册表、不写 Program Files，因此**不需要管理员**；
- 需要系统已安装 **Microsoft Edge WebView2 Runtime**。Windows 11 和较新的 Windows 10 通常已自带；如果没有，程序会提示下载：
  https://developer.microsoft.com/microsoft-edge/webview2/
- 无网络依赖，不上传任何数据。

> EXE 的 manifest 已声明 `requestedExecutionLevel level="asInvoker"`，即普通权限运行。

## 功能

- 桌面版三栏布局；
- 根轨迹绘制、缩放/平移、双击复位；
- 伯德图 / 奈氏图切换：渐近幅频折线、转折点、十字坐标轴、精确相位、GM / PM；
- 点击轨迹选择 K；
- K 滑块、Kc 临界增益直接显示与跳转；
- 稳定性、闭环极点、ζ/ωn、系统信息；
- 支持 6 阶分母。

## 重新编译

要求：

- Visual Studio 2022（MSVC x64）
- Microsoft.Web.WebView2 NuGet 包（含 `WebView2.h` 和 `WebView2LoaderStatic.lib`）
- Windows 10/11 SDK

在项目根目录执行：

```powershell
powershell -ExecutionPolicy Bypass -File windows\build_exe.ps1 `
  -VsDevCmd "C:\Program Files\Microsoft Visual Studio\2022\Community\VC\Auxiliary\Build\vcvars64.bat" `
  -WebView2Package "$env:USERPROFILE\.nuget\packages\microsoft.web.webview2\1.0.2903.40"
```

脚本会：

1. 运行 `build_inline.py`，把 `index.html`、`styles.css`、`rootlocus-core.js`、`app.js` 合并成单文件 `inlined.html`；
2. 用 `rc.exe` 编译图标、清单和内嵌页面资源；
3. 用 `cl.exe` 静态链接 WebView2 Loader 和页面资源；
4. 输出 `windows/ControlSystemsWorkbench.exe`（构建产物已在 `.gitignore` 中排除）。

运行时不会再释放任何 HTML/CSS/JS 到磁盘，页面直接从 EXE 资源加载，因此不存在“无法释放内置页面资源”的权限问题。

发布新版本时，把生成的 EXE、启动器和 README 重新打包到 `release/<version>/ControlSystemsWorkbench-portable.zip`，并把 EXE 复制到 `release/<version>/`。

## 结构

```text
windows/
├── build_exe.ps1              # 重新构建脚本
├── build_inline.py            # 生成内嵌的单文件 HTML
├── Run-ControlSystems.bat     # 首次运行启动器
├── 启动控制系统分析工作台.bat
├── README.md
└── native/
    ├── main.cpp               # Win32 窗口 + WebView2 宿主
    ├── app.rc                 # 图标、manifest、内嵌 inlined.html
    ├── app.manifest
    ├── app.ico
    └── resource.h
```

`windows/ControlSystemsWorkbench.exe`、`windows/native/ControlSystemsWorkbench.exe`、`windows/native/web/inlined.html` 都由构建脚本生成，不进入 Git。



