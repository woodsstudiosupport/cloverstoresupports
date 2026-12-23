using System.IO;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Windows;
using System.Windows.Controls;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;

namespace CloverStore.UI64;

internal static class Program
{
    [STAThread]
    public static int Main(string[] args)
    {
        if (!OperatingSystem.IsWindows() || RuntimeInformation.OSArchitecture != Architecture.X64 ||
            RuntimeInformation.ProcessArchitecture != Architecture.X64)
            return 1;

        var route = args.FirstOrDefault() switch
        {
            "--updates" => "updates",
            "--downloads" => "downloads",
            "--installed" => "installed",
            _ => "discover"
        };
        var app = new Application();
        return app.Run(new StoreWindow(route));
    }
}

internal sealed class StoreWindow : Window
{
    private const string Host = "store.e3-ui64.invalid";
    private const string Entry = "https://" + Host + "/index.html";
    private readonly WebView2 view = new();
    private readonly DesktopActions desktop = new();
    private readonly string route;
    private Window? downloadWidget;
    private readonly FormaAccount forma = new();
    private readonly CancellationTokenSource formaLifetime = new();
    private readonly System.Windows.Threading.DispatcherTimer formaTimer = new() { Interval = TimeSpan.FromMinutes(4) };
    private readonly TextBlock formaStatus = new() { Text = "Checking Forma…", VerticalAlignment = VerticalAlignment.Center, TextTrimming = TextTrimming.CharacterEllipsis, Margin = new Thickness(12, 0, 8, 0) };
    private readonly Button formaSignIn = new() { Content = "Sign in with Forma", Padding = new Thickness(14, 6, 14, 6), Margin = new Thickness(4) };
    private readonly Button formaSignOut = new() { Content = "Sign out", Padding = new Thickness(12, 6, 12, 6), Margin = new Thickness(4) };
    private bool formaBusy;

    public StoreWindow(string route)
    {
        this.route = route;
        Title = "Clover Store 2.1 · E3.UI64";
        Icon = System.Windows.Media.Imaging.BitmapFrame.Create(new Uri("pack://application:,,,/Assets/Store.ico"));
        Width = 1200;
        Height = 800;
        MinWidth = 450;
        MinHeight = 480;
        Title += " · Forma Preview";
        var root = new DockPanel();
        var bar = new DockPanel { Background = System.Windows.Media.Brushes.WhiteSmoke, LastChildFill = true, MinHeight = 42 };
        DockPanel.SetDock(formaSignOut, Dock.Right); bar.Children.Add(formaSignOut);
        DockPanel.SetDock(formaSignIn, Dock.Right); bar.Children.Add(formaSignIn);
        bar.Children.Add(formaStatus); DockPanel.SetDock(bar, Dock.Top); root.Children.Add(bar); root.Children.Add(view);
        Content = root;
        formaSignIn.Click += async (_, _) => await FormaAction("signin");
        formaSignOut.Click += async (_, _) => await FormaAction("signout");
        formaTimer.Tick += async (_, _) => await FormaAction("restore");
        Loaded += async (_, _) => { await StartAsync(); await FormaAction("restore"); formaTimer.Start(); };
        Closed += (_, _) => { formaTimer.Stop(); formaLifetime.Cancel(); desktop.Dispose(); view.Dispose(); };

    }

    private async Task FormaAction(string action)
    {
        if (formaBusy || formaLifetime.IsCancellationRequested) return;
        formaBusy = true; formaSignIn.IsEnabled = formaSignOut.IsEnabled = false;
        try
        {
            if (action == "signout")
            {
                bool revoked = await forma.SignOutAsync(formaLifetime.Token);
                formaStatus.Text = revoked ? "Signed out · Forma preview" : "Signed out locally · remove Store in Forma Linked services to revoke remote access";
                return;
            }
            if (action == "signin") formaStatus.Text = "Continue in your browser…";
            var profile = action == "signin" ? await forma.SignInAsync(formaLifetime.Token) : await forma.RestoreAsync(formaLifetime.Token);
            formaStatus.Text = profile == null ? "Forma Account · Optional preview" : profile.Name + (string.IsNullOrWhiteSpace(profile.Username) ? "" : " · @" + profile.Username) + " · Forma";
        }
        catch (OperationCanceledException) { if (!formaLifetime.IsCancellationRequested) formaStatus.Text = "Sign-in expired. Try again."; }
        catch { formaStatus.Text = "Forma could not verify your sign-in. Try again when online."; }
        finally { formaBusy = false; formaSignIn.IsEnabled = formaSignOut.IsEnabled = true; }
    }

    private async Task StartAsync()
    {
        try
        {
            var environment = await CoreWebView2Environment.CreateAsync(
                userDataFolder: Path.Combine(DesktopActions.DataDirectory, "WebView2"));
            await view.EnsureCoreWebView2Async(environment);
            var core = view.CoreWebView2;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.AreHostObjectsAllowed = false;
            core.Settings.IsWebMessageEnabled = true;
            core.SetVirtualHostNameToFolderMapping(Host,
                Path.Combine(AppContext.BaseDirectory, "store"), CoreWebView2HostResourceAccessKind.Deny);
            core.NavigationStarting += (_, e) => e.Cancel = !IsEntry(e.Uri);
            core.NewWindowRequested += (_, e) => e.Handled = true;
            core.PermissionRequested += (_, e) => e.State = CoreWebView2PermissionState.Deny;
            core.WebMessageReceived += OnMessage;
            core.Navigate(Entry + "#/" + route);
            AddJumpList();
        }
        catch (Exception error)
        {
            Content = new TextBlock
            {
                Margin = new Thickness(24), TextWrapping = TextWrapping.Wrap,
                Text = "Clover Store could not start. Check that Microsoft Edge WebView2 Runtime is installed.\n\n" + error.Message
            };
        }
    }

    private static bool IsEntry(string url) =>
        Uri.TryCreate(url, UriKind.Absolute, out var uri) &&
        uri.Scheme == "https" && uri.Host == Host && uri.IsDefaultPort &&
        uri.UserInfo.Length == 0 && uri.AbsolutePath == "/index.html" && uri.Query.Length == 0;

    private async void OnMessage(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        if (!IsEntry(e.Source) || !IsEntry(view.Source?.AbsoluteUri ?? "")) return;
        string? id = null;
        try
        {
            var json = e.WebMessageAsJson;
            if (json.Length > 1_048_576) return;
            using var document = JsonDocument.Parse(json);
            var message = document.RootElement;
            id = message.GetProperty("id").GetString();
            if (id is null || id.Length > 30 || message.GetProperty("protocol").GetInt32() != 1) return;
            var action = message.GetProperty("action").GetString();
            var payload = message.GetProperty("payload");
            object? result = action switch
            {
                "capabilities" => new { kind = "windows", version = "2.1", build = 1276471, capabilities = new[] { "catalogue.read", "library.local", "downloads.request", "sandbox.test" } },
                "downloads.list" => desktop.Snapshot(),
                "downloads.enqueue" => desktop.Enqueue(payload),
                "downloads.cancel" => desktop.Cancel(payload),
                "downloads.retry" => desktop.Retry(payload),
                "website.open" => DesktopActions.OpenWebsite(payload),
                "files.open" => desktop.Reveal(payload),
                "windows.install" => await desktop.InstallAsync(this, payload),
                "sandbox.test" => await desktop.TestInSandboxAsync(this, payload),
                "windows.widget" => ShowDownloadWidget(),
                "windows.package-manager" => await PackageManagers.RunAsync(this, payload),
                "windows.pick-folder" => PickFolder(),
                "windows.summary" => DesktopActions.SystemSummary().ToArray(),
                "windows.transfer-settings" => TransferSettings(payload),
                "windows.completed" => desktop.CompletedDownloads().Select(item => new { id = item.Id, name = item.Name }).ToArray(),
                "windows.bundle-export" => await ExportBundleAsync(payload),
                "windows.hardware" => DesktopActions.Hardware(),
                "windows.inventory" => await Task.Run(() => DesktopActions.InstalledApps().ToArray()),
                _ => throw new InvalidOperationException("This Windows action is unavailable.")
            };
            Reply(new { id, ok = true, result });
        }
        catch (Exception error)
        {
            if (id is not null) Reply(new { id, ok = false, error = error.Message });
        }
    }

    private void Reply(object message)
    {
        if (view.CoreWebView2 is not null && IsEntry(view.Source?.AbsoluteUri ?? ""))
            view.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(message));
    }

    private object ShowDownloadWidget()
    {
        if (downloadWidget is not null)
        {
            downloadWidget.Activate();
            return new { opened = true };
        }

        var label = new TextBlock { Margin = new Thickness(20), FontSize = 16, TextWrapping = TextWrapping.Wrap,
            Foreground = System.Windows.Media.Brushes.White };
        var window = new Window
        {
            Owner = this, Title = "Clover Store · Downloads", Width = 320, Height = 145,
            ResizeMode = ResizeMode.NoResize, Topmost = true, Content = label,
            Background = new System.Windows.Media.SolidColorBrush(System.Windows.Media.Color.FromRgb(18, 27, 37))
        };
        downloadWidget = window;
        var previous = desktop.WidgetStats().Bytes;
        var previousAt = System.Diagnostics.Stopwatch.GetTimestamp();
        var timer = new System.Windows.Threading.DispatcherTimer { Interval = TimeSpan.FromSeconds(1) };
        timer.Tick += (_, _) => Refresh();
        window.Closed += (_, _) => { timer.Stop(); downloadWidget = null; };
        Refresh();
        timer.Start();
        window.Show();
        return new { opened = true };

        void Refresh()
        {
            var stats = desktop.WidgetStats();
            var seconds = System.Diagnostics.Stopwatch.GetElapsedTime(previousAt).TotalSeconds;
            var throughput = Math.Max(0, stats.Bytes - previous) / Math.Max(1, seconds) / 1024d;
            label.Text = $"E3.UI64 · Downloads\n{stats.Active} active · {stats.Complete} complete\n{throughput:0} KiB/s";
            previous = stats.Bytes;
            previousAt = System.Diagnostics.Stopwatch.GetTimestamp();
        }
    }

    private object PickFolder()
    {
        var picker = new Microsoft.Win32.OpenFolderDialog { Title = "Choose a Windows install directory" };
        return new { path = picker.ShowDialog(this) == true ? picker.FolderName : "" };
    }

    private object TransferSettings(JsonElement payload)
    {
        if (payload.TryGetProperty("limit", out var limit))
        {
            var value = limit.GetInt32();
            if (value is not (0 or 256 or 1024 or 5120 or 10240))
                throw new ArgumentException("Unsupported transfer limit.");
            var pause = payload.GetProperty("pause").GetBoolean();
            var focus = payload.GetProperty("focus").GetBoolean();
            desktop.DownloadLimitKiB = value;
            desktop.PauseOnLowBattery = pause;
            desktop.PauseInFocusMode = focus;
        }
        return new { limit = desktop.DownloadLimitKiB, pause = desktop.PauseOnLowBattery, focus = desktop.PauseInFocusMode };
    }

    private async Task<object> ExportBundleAsync(JsonElement payload)
    {
        var ids = payload.GetProperty("ids").EnumerateArray()
            .Select(item => item.GetString() ?? "").ToHashSet();
        var available = desktop.CompletedDownloads().Select(item => item.Id).ToHashSet();
        if (ids.Count == 0 || !ids.IsSubsetOf(available))
            throw new InvalidOperationException("Select completed downloads.");
        var picker = new Microsoft.Win32.SaveFileDialog
        {
            FileName = "CloverStore-Offline.zip", Filter = "ZIP archive (*.zip)|*.zip",
            AddExtension = true, OverwritePrompt = true
        };
        if (picker.ShowDialog(this) != true) return new { cancelled = true, count = 0 };
        return new { cancelled = false, count = await desktop.ExportOfflineBundleAsync(picker.FileName, ids) };
    }

    private static void AddJumpList()
    {
        var exe = Environment.ProcessPath;
        if (exe is null) return;
        var list = new System.Windows.Shell.JumpList();
        foreach (var (title, arg) in new[] { ("Updates", "--updates"), ("Downloads", "--downloads"), ("Installed", "--installed") })
            list.JumpItems.Add(new System.Windows.Shell.JumpTask { Title = title, Arguments = arg, ApplicationPath = exe });
        System.Windows.Shell.JumpList.SetJumpList(Application.Current, list);
    }
}

