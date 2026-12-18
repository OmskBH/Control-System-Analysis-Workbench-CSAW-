#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#include <shlobj.h>
#include <wrl.h>

#include <filesystem>
#include <fstream>
#include <string>

#include "WebView2.h"
#include "resource.h"

using Microsoft::WRL::Callback;
using Microsoft::WRL::ComPtr;

namespace {

constexpr wchar_t kWindowClass[] = L"ControlSystemsWorkbenchWindow";
constexpr wchar_t kWindowTitle[] = L"控制系统分析工作台";

HINSTANCE g_instance = nullptr;

std::wstring LocalAppData()
{
    PWSTR raw = nullptr;
    if (FAILED(SHGetKnownFolderPath(FOLDERID_LocalAppData, KF_FLAG_CREATE, nullptr, &raw))) {
        return {};
    }
    std::wstring value(raw);
    CoTaskMemFree(raw);
    return value;
}

// Prefer %LOCALAPPDATA%; fall back to %TEMP% for locked-down machines.
// Only WebView2's profile lives here; page assets stay inside the EXE.
bool IsWritable(const std::filesystem::path& root)
{
    std::error_code ec;
    const auto probe = root / (L".write-probe-" + std::to_wstring(GetCurrentProcessId()));
    std::ofstream output(probe, std::ios::binary | std::ios::trunc);
    if (!output) {
        return false;
    }
    output.close();
    std::filesystem::remove(probe, ec);
    return !ec;
}

std::filesystem::path DataRoot()
{
    std::error_code ec;
    const auto local = LocalAppData();
    if (!local.empty()) {
        std::filesystem::path root =
            std::filesystem::path(local) / L"ControlSystemsWorkbench";
        std::filesystem::create_directories(root, ec);
        if (!ec && IsWritable(root)) {
            return root;
        }
    }

    wchar_t temp[MAX_PATH]{};
    const DWORD length = GetTempPathW(MAX_PATH, temp);
    if (length > 0) {
        std::filesystem::path root =
            std::filesystem::path(temp) / L"ControlSystemsWorkbench";
        ec.clear();
        std::filesystem::create_directories(root, ec);
        if (!ec && IsWritable(root)) {
            return root;
        }
    }
    return {};
}

std::wstring LoadInlineHtml()
{
    const HRSRC resource =
        FindResourceW(g_instance, MAKEINTRESOURCEW(IDR_INLINE_HTML), RT_RCDATA);
    if (!resource) {
        return {};
    }
    const DWORD size = SizeofResource(g_instance, resource);
    const HGLOBAL loaded = LoadResource(g_instance, resource);
    if (!loaded || size == 0) {
        return {};
    }
    const auto* data = static_cast<const char*>(LockResource(loaded));
    if (!data) {
        return {};
    }

    const int chars = MultiByteToWideChar(
        CP_UTF8, MB_ERR_INVALID_CHARS, data, static_cast<int>(size), nullptr, 0);
    if (chars <= 0) {
        return {};
    }
    std::wstring result(static_cast<size_t>(chars), L'\0');
    MultiByteToWideChar(
        CP_UTF8, MB_ERR_INVALID_CHARS, data, static_cast<int>(size),
        result.data(), chars);
    return result;
}

void ShowError(HWND owner, const wchar_t* message)
{
    MessageBoxW(owner, message, kWindowTitle, MB_OK | MB_ICONERROR);
}

class App {
public:
    bool Create(HINSTANCE instance, int showCommand)
    {
        g_instance = instance;

        WNDCLASSEXW wc{};
        wc.cbSize = sizeof(wc);
        wc.style = CS_HREDRAW | CS_VREDRAW;
        wc.lpfnWndProc = WndProc;
        wc.hInstance = instance;
        wc.hIcon = LoadIconW(instance, MAKEINTRESOURCEW(IDI_APP));
        wc.hIconSm = LoadIconW(instance, MAKEINTRESOURCEW(IDI_APP));
        wc.hCursor = LoadCursorW(nullptr, IDC_ARROW);
        wc.hbrBackground = CreateSolidBrush(RGB(244, 234, 214));
        wc.lpszClassName = kWindowClass;
        if (!RegisterClassExW(&wc)) {
            return false;
        }

        hwnd_ = CreateWindowExW(
            0, kWindowClass, kWindowTitle,
            WS_OVERLAPPEDWINDOW,
            CW_USEDEFAULT, CW_USEDEFAULT, 1280, 900,
            nullptr, nullptr, instance, this);
        if (!hwnd_) {
            return false;
        }

        ShowWindow(hwnd_, showCommand);
        UpdateWindow(hwnd_);
        return true;
    }

private:
    HWND hwnd_ = nullptr;
    ComPtr<ICoreWebView2Controller> controller_;
    ComPtr<ICoreWebView2> webview_;
    EventRegistrationToken navigationToken_{};
    bool firstNavigation_ = true;

    static LRESULT CALLBACK WndProc(HWND hwnd, UINT message, WPARAM wParam, LPARAM lParam)
    {
        App* self = reinterpret_cast<App*>(GetWindowLongPtrW(hwnd, GWLP_USERDATA));
        if (message == WM_NCCREATE) {
            auto* create = reinterpret_cast<CREATESTRUCTW*>(lParam);
            self = static_cast<App*>(create->lpCreateParams);
            self->hwnd_ = hwnd;
            SetWindowLongPtrW(hwnd, GWLP_USERDATA, reinterpret_cast<LONG_PTR>(self));
        }
        if (!self) {
            return DefWindowProcW(hwnd, message, wParam, lParam);
        }
        return self->HandleMessage(message, wParam, lParam);
    }

    LRESULT HandleMessage(UINT message, WPARAM wParam, LPARAM lParam)
    {
        switch (message) {
        case WM_CREATE:
            InitializeWebView();
            return 0;
        case WM_SIZE:
            ResizeWebView();
            return 0;
        case WM_GETMINMAXINFO:
        {
            auto* info = reinterpret_cast<MINMAXINFO*>(lParam);
            info->ptMinTrackSize.x = 420;
            info->ptMinTrackSize.y = 640;
            return 0;
        }
        case WM_SETFOCUS:
            if (controller_) {
                controller_->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
            }
            return 0;
        case WM_CLOSE:
            DestroyWindow(hwnd_);
            return 0;
        case WM_DESTROY:
            if (controller_) {
                controller_->Close();
                controller_.Reset();
            }
            webview_.Reset();
            PostQuitMessage(0);
            return 0;
        default:
            return DefWindowProcW(hwnd_, message, wParam, lParam);
        }
    }

    void InitializeWebView()
    {
        const auto html = LoadInlineHtml();
        if (html.empty()) {
            ShowError(hwnd_, L"无法读取内置页面资源。");
            return;
        }

        const auto dataRoot = DataRoot();
        if (dataRoot.empty()) {
            ShowError(hwnd_, L"无法访问本地应用数据目录。");
            return;
        }
        const auto userDataPath = dataRoot / L"WebView2";
        std::error_code ec;
        std::filesystem::create_directories(userDataPath, ec);
        const std::wstring userData = userDataPath.wstring();

        auto envHandler = Callback<ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler>(
            [this, html](HRESULT result, ICoreWebView2Environment* environment) -> HRESULT {
                if (FAILED(result) || !environment) {
                    ShowError(hwnd_,
                        L"无法启动 Microsoft Edge WebView2。\n\n"
                        L"请确认已安装 WebView2 Runtime：\n"
                        L"https://developer.microsoft.com/microsoft-edge/webview2/");
                    return result;
                }

                auto controllerHandler = Callback<ICoreWebView2CreateCoreWebView2ControllerCompletedHandler>(
                    [this, html](HRESULT controllerResult, ICoreWebView2Controller* controller) -> HRESULT {
                        if (FAILED(controllerResult) || !controller) {
                            ShowError(hwnd_, L"创建 WebView2 控制器失败。");
                            return controllerResult;
                        }

                        controller_ = controller;
                        controller_->put_IsVisible(TRUE);
                        ResizeWebView();

                        if (FAILED(controller_->get_CoreWebView2(&webview_)) || !webview_) {
                            ShowError(hwnd_, L"获取 WebView2 实例失败。");
                            return E_FAIL;
                        }

                        ConfigureWebView(html);
                        return S_OK;
                    });

                environment->CreateCoreWebView2Controller(hwnd_, controllerHandler.Get());
                return S_OK;
            });

        const HRESULT result = CreateCoreWebView2EnvironmentWithOptions(
            nullptr, userData.c_str(), nullptr, envHandler.Get());
        if (FAILED(result)) {
            ShowError(hwnd_,
                L"此电脑缺少 Microsoft Edge WebView2 Runtime。\n\n"
                L"请安装后重新打开应用：\n"
                L"https://developer.microsoft.com/microsoft-edge/webview2/");
        }
    }

    void ConfigureWebView(const std::wstring& html)
    {
        // A little zoom-out gives the desktop layout enough CSS width even
        // when Windows is running at 125%/150% scaling.
        controller_->put_ZoomFactor(0.82);

        auto navigationHandler = Callback<ICoreWebView2NavigationCompletedEventHandler>(
            [this](ICoreWebView2*, ICoreWebView2NavigationCompletedEventArgs* args) -> HRESULT {
                BOOL success = FALSE;
                args->get_IsSuccess(&success);
                if (firstNavigation_ && success) {
                    firstNavigation_ = false;
                    webview_->ExecuteScript(
                        L"setTimeout(function(){window.scrollTo(0,0);"
                        L"document.documentElement.scrollTop=0;document.body.scrollTop=0;},50);",
                        nullptr);
                }
                return S_OK;
            });
        webview_->add_NavigationCompleted(navigationHandler.Get(), &navigationToken_);

        ComPtr<ICoreWebView2Settings> settings;
        if (SUCCEEDED(webview_->get_Settings(&settings)) && settings) {
            settings->put_AreDevToolsEnabled(FALSE);
            settings->put_IsStatusBarEnabled(FALSE);
            settings->put_AreDefaultContextMenusEnabled(TRUE);
            settings->put_IsZoomControlEnabled(TRUE);
        }

        // All HTML/CSS/JS is embedded in this EXE, so no temporary web files
        // are needed and the app works for a standard, non-admin user.
        webview_->NavigateToString(html.c_str());
    }

    void ResizeWebView()
    {
        if (!controller_ || !hwnd_) {
            return;
        }
        RECT bounds{};
        GetClientRect(hwnd_, &bounds);
        controller_->put_Bounds(bounds);
    }
};

} // namespace

int WINAPI wWinMain(HINSTANCE instance, HINSTANCE, PWSTR, int showCommand)
{
    CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED);

    App app;
    if (!app.Create(instance, showCommand)) {
        CoUninitialize();
        return 1;
    }

    MSG message{};
    while (GetMessageW(&message, nullptr, 0, 0) > 0) {
        TranslateMessage(&message);
        DispatchMessageW(&message);
    }

    CoUninitialize();
    return static_cast<int>(message.wParam);
}
