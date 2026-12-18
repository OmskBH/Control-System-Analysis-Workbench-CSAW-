param(
    [string]$Repository = ""
)

# 需要 GitHub CLI (https://cli.github.com/) 并已执行 gh auth login。
# 用法：.\scripts\setup-github.ps1
# 指定仓库：.\scripts\setup-github.ps1 -Repository owner/repo

$ErrorActionPreference = "Stop"
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
    throw "gh CLI 未安装。请先安装 GitHub CLI 并执行 gh auth login，再运行本脚本。"
}

$repoArgs = @()
if ($Repository) { $repoArgs += $Repository }

$description = "控制系统分析工作台：根轨迹、伯德图、奈氏图与 GM/PM 稳定裕度。纯 JavaScript 离线运行，含 Windows EXE 和 Android APK。"
$topics = @(
    "control-systems", "control-engineering", "control-theory", "root-locus",
    "bode-plot", "nyquist-plot", "frequency-response", "stability-analysis",
    "javascript", "html5", "canvas", "vanilla-js", "offline-app",
    "windows", "android", "webview2", "education", "engineering-tools",
    "computer-aided-engineering", "ai-assisted"
)

& gh repo edit @repoArgs --description $description --add-topic ($topics -join ",")

$labels = @(
    @("numerical-core", "5319e7", "根轨迹/频域/裕度算法"),
    @("ui", "fbca04", "页面、Canvas、交互、图例"),
    @("packaging", "bfd4f2", "Windows/Android/发布包")
)
foreach ($label in $labels) {
    & gh label create $label[0] --color $label[1] --description $label[2] --force
}

Write-Host "GitHub 仓库简介、topics 和标签已更新。"
Write-Host "还需要在 Settings → Pages 中选择 GitHub Actions 作为 Pages Source。"
