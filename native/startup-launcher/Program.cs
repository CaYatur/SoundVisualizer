// SoundVisualizer — CaYaDev Ses Görselleştirici
// Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
// https://github.com/CaYatur/SoundVisualizer
// SPDX-License-Identifier: MIT
//
// Windows başlatıcısı (#1335).
//
// Electron'u `--sv-supervised=<durum dosyası>` ile açar ve uygulamanın gerçekten
// açılıp açılmadığını o dosyadan ve çıkış kodundan anlar (src/main/child-launch-guard.js).
// Açılamazsa güvenlik bedeli küçükten büyüğe sıralı bir merdivenle başka yolları dener.
// Önce Chromium bayrakları (GPU korumalı alanı, GPU ana süreçte, yazılımla çizim,
// korumalı alan kapalı), sonra engelin nedenini değiştiren yollar: üst sürecin iş
// nesnesinin dışında açma ve yönetici olarak çalışıyorsa Windows kabuğu üzerinden normal
// kullanıcı olarak açma. Engelin nedeni ölçüldükçe işe yaramayacak basamaklar atlanır.
// Çalışan basamak bu bilgisayar için hatırlanır; uygulama değişince (güncelleme)
// yeniden en baştan denenir. Bir basamak başarısız olduysa Electron'un dışından
// ayrıntılı bir rapor (startup-report.txt) yazar; hepsi başarısızsa raporu açar ve
// engeli kaldıran adımları gösterir.
//
// Güvenlik yazılımlarını kışkırtmamak için bilerek sade: komut kabuğu (PowerShell,
// cmd, wmic, whoami) çalıştırmaz, süreci askıda başlatmaz, iş nesnesi kurmaz. Her şey
// Win32 çağrıları ve kayıt defteriyle okunur.

using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using Microsoft.Win32;

namespace SoundVisualizer.Launcher;

internal enum Mode { Direct, Breakaway, Shell }

// Base: bu basamak, aynı yolun bayraksız basamağı açılamadıysa denenir (null: her zaman)
internal sealed record Rung(string Id, Mode Mode, string[] Args, bool GpuOnly, string? Base, string Tr, string En);

internal sealed class Attempt
{
    public string Rung = "";
    public Mode Mode;
    public string Args = "";
    public string Outcome = "";          // ready | blocked | exited | timeout | start-failed | skipped
    public int? ExitCode;
    public long ElapsedMs;
    public string? Kind;                 // renderer | gpu (durum dosyasından)
    public int? Code;                    // 18 | 63
    public string? Diagnostics;          // uygulamanın kendi teşhis bloğu
    public bool? InJob;
    public List<string> Modules = new();
    public List<string> ChromiumErrors = new();
    public string? StartError;
}

internal static class Program
{
    const int SupervisedExit = 87;
    const string AppExeName = "CAYADEV Visualizer.exe";
    const string ReportUrl = "https://github.com/CaYatur/SoundVisualizer/issues";
    const string WebUrl = "https://app.cayadev.com";
    static readonly TimeSpan ReadyTimeout = TimeSpan.FromSeconds(120);

    static readonly string[] NoSandbox = { "--no-sandbox" };
    static readonly string[] Software = { "--in-process-gpu", "--disable-gpu", "--disable-gpu-compositing" };

    internal static readonly Rung[] Ladder =
    {
        new("default", Mode.Direct, Array.Empty<string>(), false, null, "olağan açılış", "normal start"),
        new("gpu-sandbox-off", Mode.Direct, new[] { "--disable-gpu-sandbox" }, true, null, "GPU korumalı alanı kapalı", "GPU sandbox off"),
        new("in-process-gpu", Mode.Direct, new[] { "--in-process-gpu" }, true, null, "GPU ana süreçte", "GPU in the main process"),
        new("software-gpu", Mode.Direct, Software, true, null, "yazılımla çizim (GPU kapalı)", "software rendering (GPU off)"),
        new("no-sandbox", Mode.Direct, NoSandbox, false, null, "Chromium korumalı alanı kapalı", "Chromium sandbox off"),
        new("no-sandbox-minimal", Mode.Direct, NoSandbox.Concat(Software).ToArray(), false, null, "korumalı alan kapalı, yazılımla çizim", "sandbox off, software rendering"),
        new("breakaway", Mode.Breakaway, Array.Empty<string>(), false, null, "üst sürecin iş sınırının dışında", "outside the parent's job limits"),
        new("breakaway-no-sandbox", Mode.Breakaway, NoSandbox, false, "breakaway", "iş sınırının dışında, korumalı alan kapalı", "outside job limits, sandbox off"),
        new("shell", Mode.Shell, Array.Empty<string>(), false, null, "yönetici yetkisi olmadan (Windows kabuğu üzerinden)", "without administrator rights (through the Windows shell)"),
        new("shell-no-sandbox", Mode.Shell, NoSandbox, false, "shell", "yönetici yetkisi olmadan, korumalı alan kapalı", "without administrator rights, sandbox off"),
    };

    internal sealed class Ctx
    {
        public bool InJob;
        public uint JobFlags;
        public bool Elevated;
        public bool? ShellElevated;
    }

    // Bu basamak neden denenmiyor; null: denenir
    internal static string? SkipReason(Rung r, List<Attempt> done, Ctx c)
    {
        bool renderer = done.Any(a => a.Kind == "renderer");
        bool exeFails = done.Any(a => a.Outcome == "start-failed" && a.Mode == Mode.Direct);
        bool creation = done.Any(a => a.Code == 63);
        if (r.Base != null)
        {
            var b = done.LastOrDefault(a => a.Rung == r.Base);
            if (b == null || b.Outcome == "skipped") return "'" + r.Base + "' was not tried";
            if (b.Outcome == "start-failed") return "'" + r.Base + "' could not start the app at all";
        }
        if (r.Mode == Mode.Direct)
        {
            if (exeFails) return "the app's exe itself cannot be started; flags cannot help";
            if (r.GpuOnly && renderer) return "the blocked process is the renderer, not the GPU process";
            if (r.GpuOnly && creation) return "process creation is blocked even without the sandbox";
        }
        if (r.Mode == Mode.Breakaway)
        {
            if (!c.InJob) return "the launcher is not inside a job";
            if ((c.JobFlags & 0x1000) != 0) return "the job already lets child processes leave silently";
            if ((c.JobFlags & 0x800) == 0) return "the job does not allow breakaway";
        }
        if (r.Mode == Mode.Shell)
        {
            if (!c.Elevated) return "the launcher is not running as administrator";
            if (c.ShellElevated == null) return "the Windows shell (Explorer) is not running";
            if (c.ShellElevated == true) return "the Windows shell is elevated too (UAC off or the built-in Administrator account)";
        }
        return null;
    }

    static bool Tr => (Native.GetUserDefaultUILanguage() & 0x3FF) == 0x1F;
    static string T(string tr, string en) => Tr ? tr : en;

    [STAThread]
    static int Main(string[] args)
    {
        Options? opt = null;
        try
        {
            opt = Options.Parse(args);
            return Run(opt);
        }
        catch (Exception e)
        {
            // Başlatıcının kendi hatası uygulamayı açmaya engel olmasın: düz açılışa düş.
            try
            {
                var dir = opt?.StartupDir ?? Path.Combine(Path.GetTempPath(), "soundvisualizer-startup");
                Directory.CreateDirectory(dir);
                File.WriteAllText(Path.Combine(dir, "launcher-crash.txt"), DateTime.Now.ToString("s") + "\r\n" + e);
            }
            catch { /* yazılamadı */ }
            try
            {
                var target = opt?.Target ?? Path.Combine(AppContext.BaseDirectory, AppExeName);
                var psi = new ProcessStartInfo(target) { UseShellExecute = false, WorkingDirectory = Path.GetDirectoryName(target) ?? "" };
                foreach (var a in opt?.PassThrough ?? new List<string>(args)) psi.ArgumentList.Add(a);
                Process.Start(psi);
                return 0;
            }
            catch { return 1; }
        }
    }

    public static DateTime StartedUtc = DateTime.UtcNow;

    static int Run(Options opt)
    {
        if (!File.Exists(opt.Target))
        {
            Box(T("Uygulama dosyası bulunamadı:\n" + opt.Target + "\n\nUygulamayı yeniden kurun.",
                  "The application file was not found:\n" + opt.Target + "\n\nPlease reinstall the app."), error: true);
            return 1;
        }
        Directory.CreateDirectory(opt.StartupDir);
        var key = TargetKey(opt.Target);
        // Yönetici olarak açılış ayrı tutulur: orada bulunan (daha zayıf olabilecek) yol normal
        // açılışa taşınmaz, raporu da normal açılışın raporunun üzerine yazılmaz.
        var suffix = SystemInfo.Elevated() ? "-admin" : "";
        var stateFile = Path.Combine(opt.StartupDir, "launcher" + suffix + ".json");
        var state = LauncherState.Load(stateFile);
        int start = 0;
        if (state.Key == key)
        {
            var i = Array.FindIndex(Ladder, r => r.Id == state.Rung);
            if (i > 0) start = i;
        }

        var (inJob, jobFlags) = SystemInfo.JobState();
        var ctx = new Ctx { InJob = inJob, JobFlags = jobFlags, Elevated = SystemInfo.Elevated() };
        if (ctx.Elevated) ctx.ShellElevated = Native.ShellElevated();
        // Hatırlanan basamak artık uygulanamıyorsa (ör. artık yönetici değil) baştan başla
        if (start > 0 && Ladder[start].Base == null && SkipReason(Ladder[start], new List<Attempt>(), ctx) != null) start = 0;
        if (start > 0 && Ladder[start].Base != null) start = Array.FindIndex(Ladder, r => r.Id == Ladder[start].Base);

        var attempts = new List<Attempt>();
        Attempt? success = null;
        Attempt? crash = null;
        bool retried = false;
        for (int i = start; i < Ladder.Length; i++)
        {
            var r = Ladder[i];
            var skip = SkipReason(r, attempts, ctx);
            if (skip != null) { attempts.Add(new Attempt { Rung = r.Id, Mode = r.Mode, Outcome = "skipped", StartError = skip }); continue; }
            // Başka sürecin modül listesini okumak (bellek okuma izni) güvenlik yazılımlarına şüpheli
            // görünür: yalnız bir yol başarısız olduktan sonra ya da --sv-diagnose ile yapılır.
            bool probe = opt.Diagnose || attempts.Any(x => x.Outcome != "skipped");
            var a = Launch(opt, r, probe);
            attempts.Add(a);
            if (a.Outcome == "ready" || a.Outcome == "timeout") { success = a; break; }
            if (a.Outcome == "exited" && a.ExitCode == 0) { success = a; break; } // kullanıcı kapattı ya da uygulama zaten açıktı
            if (a.Outcome == "exited")
            {
                // Engel değil, çökme: güvenliği gevşetmek çözüm değil ve yanlış ayar hatırlanır.
                // Aynı yolu bir kez daha dene (geçici olabilir), yine olmazsa dur.
                if (!retried) { retried = true; i--; continue; }
                crash = a;
                break;
            }
        }

        bool anyFailure = attempts.Any(x => x != success && x.Outcome != "skipped");
        string? reportPath = null;
        if (anyFailure || opt.Diagnose)
        {
            reportPath = Path.Combine(opt.StartupDir, "startup-report" + suffix + ".txt");
            File.WriteAllText(reportPath, Report.Build(opt, attempts, success, state), new UTF8Encoding(true));
        }

        if (success != null)
        {
            var rung = success.Rung;
            var firstTime = state.Key != key || state.Rung != rung;
            if (success.Outcome != "exited") LauncherState.Save(stateFile, key, rung);
            if (rung != "default" && firstTime && success.Outcome == "ready")
            {
                var r = Ladder.First(x => x.Id == rung);
                var msg = T(
                    "SoundVisualizer olağan yolla açılamadı ve \"" + r.Tr + "\" ayarıyla açıldı.\n\n"
                    + "Bu ayar bu bilgisayar için hatırlanır; uygulama güncellenince olağan açılış yeniden denenir.",
                    "SoundVisualizer could not start the normal way and started with \"" + r.En + "\".\n\n"
                    + "This is remembered for this computer; the normal start is tried again after an update.");
                if (r.Args.Contains("--disable-gpu"))
                    msg += T("\n\nBu ayarda görüntü ekran kartı yerine işlemciyle çizilir; ağır sahneler yavaşlayabilir.",
                             "\n\nIn this mode the picture is drawn by the CPU instead of the graphics card; heavy scenes may be slower.");
                if (r.Args.Contains("--no-sandbox"))
                    msg += T("\n\nBu ayarda Chromium korumalı alanı kapalıdır. Web katmanlarında yalnız güvendiğiniz sayfaları açın.",
                             "\n\nIn this mode the Chromium sandbox is off. Only open pages you trust in web layers.");
                if (reportPath != null) msg += T("\n\nAyrıntılar: ", "\n\nDetails: ") + reportPath;
                Box(msg, error: false);
            }
            if (opt.Diagnose && reportPath != null) OpenReport(reportPath);
            return 0;
        }

        if (crash != null)
        {
            if (reportPath != null) OpenReport(reportPath);
            Box(T("SoundVisualizer açılırken iki kez kapandı (çıkış kodu 0x" + (crash.ExitCode ?? 0).ToString("X8") + ").\n\n"
                  + "Bu bir engel değil, uygulamanın kendi hatası görünüyor; bu yüzden başka açılış yolları denenmedi.\n\n"
                  + (reportPath != null ? "Ayrıntılı rapor açıldı:\n" + reportPath + "\n\n" : "")
                  + "Lütfen raporla birlikte bildirin: " + ReportUrl,
                  "SoundVisualizer closed twice while starting (exit code 0x" + (crash.ExitCode ?? 0).ToString("X8") + ").\n\n"
                  + "This is not a block but an error in the app itself, so no other start paths were tried.\n\n"
                  + (reportPath != null ? "A detailed report was opened:\n" + reportPath + "\n\n" : "")
                  + "Please report it with the report: " + ReportUrl), error: true);
            return 1;
        }
        if (reportPath != null) OpenReport(reportPath);
        if (Box(FailureMessage(attempts, reportPath) + T("\n\nWeb sürümü şimdi açılsın mı?", "\n\nOpen the web version now?"), error: true, yesNo: true) == 6 /* IDYES */)
        {
            try { Process.Start(new ProcessStartInfo(WebUrl) { UseShellExecute = true }); } catch { /* tarayıcı yok */ }
        }
        return 1;
    }

    static string TargetKey(string target)
    {
        var fi = new FileInfo(target);
        string ver = "";
        try { ver = FileVersionInfo.GetVersionInfo(target).FileVersion ?? ""; } catch { }
        return ver + "|" + fi.Length + "|" + fi.LastWriteTimeUtc.Ticks;
    }

    static Attempt Launch(Options opt, Rung rung, bool probe)
    {
        var a = new Attempt { Rung = rung.Id, Mode = rung.Mode };
        var status = Path.Combine(opt.StartupDir, "status.json");
        var log = Path.Combine(opt.StartupDir, "chromium-" + rung.Id + ".log");
        TryDelete(status);
        TryDelete(log);

        var list = new List<string>(opt.PassThrough);
        list.AddRange(rung.Args);
        list.Add("--sv-supervised=" + status);
        list.Add("--enable-logging=file");
        list.Add("--log-file=" + log);
        if (opt.DevApp != null) list.Add(opt.DevApp);      // geliştirme: electron.exe <uygulama klasörü>
        a.Args = string.Join(" ", list.Select(Native.Quote));
        var cwd = Path.GetDirectoryName(opt.Target) ?? "";

        var sw = Stopwatch.StartNew();
        IntPtr h = IntPtr.Zero;
        int pid = 0;
        if (rung.Mode == Mode.Shell)
        {
            var err = Native.ShellExecuteFromExplorer(opt.Target, a.Args, cwd);
            if (err != null) { a.Outcome = "start-failed"; a.StartError = err; return a; }
            // Kabuk tutamaç vermez: uygulamanın kendi yazdığı kimliği bekle
            while (sw.Elapsed < TimeSpan.FromSeconds(20))
            {
                var st0 = ReadStatus(status);
                if (st0.state != null) { pid = st0.pid ?? 0; break; }
                Thread.Sleep(100);
            }
            if (pid == 0) { a.Outcome = "start-failed"; a.StartError = "the shell accepted the request but the app never reported in"; a.ElapsedMs = sw.ElapsedMilliseconds; a.ChromiumErrors = ChromiumErrors(log); return a; }
            h = Native.OpenForWait(pid);
        }
        else
        {
            var s0 = Native.Start(opt.Target, list, cwd, rung.Mode == Mode.Breakaway);
            if (s0.Error != null) { a.Outcome = "start-failed"; a.StartError = s0.Error; return a; }
            h = s0.Process;
            pid = s0.Pid;
        }

        try
        {
            bool snap1 = false, snap2 = false;
            if (h != IntPtr.Zero && Native.IsProcessInJob(h, IntPtr.Zero, out var inJob)) a.InJob = inJob;
            while (true)
            {
                bool exited = h != IntPtr.Zero && Native.WaitForSingleObject(h, 100) == Native.WAIT_OBJECT_0;
                if (h == IntPtr.Zero) Thread.Sleep(100);
                var st = ReadStatus(status);
                if (st.state == "ready") { a.Outcome = "ready"; break; }
                if (st.state == "blocked")
                {
                    a.Outcome = "blocked"; a.Kind = st.kind; a.Code = st.code; a.Diagnostics = st.diag;
                    if (h != IntPtr.Zero && Native.WaitForSingleObject(h, 5000) == Native.WAIT_OBJECT_0 && Native.GetExitCodeProcess(h, out var c0)) a.ExitCode = (int)c0;
                    break;
                }
                if (exited)
                {
                    if (Native.GetExitCodeProcess(h, out var code)) a.ExitCode = (int)code;
                    st = ReadStatus(status);
                    a.Outcome = st.state == "ready" ? "ready" : (st.state == "blocked" || a.ExitCode == SupervisedExit ? "blocked" : "exited");
                    a.Kind = st.kind; a.Code = st.code; a.Diagnostics = st.diag;
                    break;
                }
                // Ana sürece yüklenen yabancı DLL'ler: güvenlik yazılımı kancaları burada görünür
                if (probe && !snap1 && sw.ElapsedMilliseconds > 300) { snap1 = true; a.Modules = Modules(pid); }
                if (probe && !snap2 && sw.ElapsedMilliseconds > 1500) { snap2 = true; var m = Modules(pid); if (m.Count >= a.Modules.Count) a.Modules = m; }
                if (sw.Elapsed > ReadyTimeout) { a.Outcome = "timeout"; break; }
            }
        }
        finally { if (h != IntPtr.Zero) Native.CloseHandle(h); }
        a.ElapsedMs = sw.ElapsedMilliseconds;
        a.ChromiumErrors = ChromiumErrors(log);
        return a;
    }

    internal static List<string> Modules(int pid)
    {
        try { using var p = Process.GetProcessById(pid); return Modules(p); }
        catch (Exception e) { return new List<string> { "(module list not readable: " + e.Message + ")" }; }
    }

    static (string? state, string? kind, int? code, string? diag, int? pid) ReadStatus(string file)
    {
        try
        {
            if (!File.Exists(file)) return (null, null, null, null, null);
            using var fs = new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete);
            using var doc = JsonDocument.Parse(fs);
            var r = doc.RootElement;
            string? S(string n) => r.TryGetProperty(n, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;
            int? I(string n) => r.TryGetProperty(n, out var v) && v.ValueKind == JsonValueKind.Number ? v.GetInt32() : null;
            return (S("state"), S("kind"), I("code"), S("diagnostics"), I("pid"));
        }
        catch { return (null, null, null, null, null); }
    }

    internal static List<string> Modules(Process p)
    {
        var list = new List<string>();
        try
        {
            p.Refresh();
            foreach (ProcessModule m in p.Modules)
            {
                string company = "";
                try { company = m.FileVersionInfo.CompanyName ?? ""; } catch { }
                if (company.Contains("Microsoft", StringComparison.OrdinalIgnoreCase)) continue;
                list.Add(m.FileName + (company.Length > 0 ? "  [" + company + "]" : ""));
            }
        }
        catch (Exception e) { list.Add("(module list not readable: " + e.Message + ")"); }
        return list;
    }

    static List<string> ChromiumErrors(string log)
    {
        var lines = new List<string>();
        try
        {
            if (!File.Exists(log)) return lines;
            using var fs = new FileStream(log, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete);
            using var sr = new StreamReader(fs);
            string? l;
            while ((l = sr.ReadLine()) != null && lines.Count < 40)
                if (l.Contains(":ERROR:") || l.Contains(":FATAL:") || l.Contains("launch-failed")) lines.Add(l.Length > 300 ? l[..300] : l);
        }
        catch { }
        return lines;
    }

    static string FailureMessage(List<Attempt> attempts, string? reportPath)
    {
        var products = SystemInfo.SecurityProducts();
        var sb = new StringBuilder();
        sb.Append(T("SoundVisualizer açılamadı.\n\n", "SoundVisualizer could not start.\n\n"));
        var started = attempts.Any(x => x.Outcome != "start-failed" && x.Outcome != "skipped");
        if (!started)
            sb.Append(T("Uygulama dosyası çalıştırılamadı: ", "The application file could not be run: ") + attempts.FirstOrDefault()?.StartError + "\n\n");
        else
            sb.Append(T(
                "Başlatıcı " + attempts.Count(x => x.Outcome != "skipped") + " açılış yolu denedi. Windows ya da bir güvenlik yazılımı, uygulamanın grafik ve pencere süreçlerini her seferinde engelledi.\n\n",
                "The launcher tried " + attempts.Count(x => x.Outcome != "skipped") + " ways to start. Each time, Windows or security software blocked the app's graphics and window processes.\n\n"));
        if (products.Count > 0)
            sb.Append(T("Bu bilgisayarda bulunan güvenlik ve sistem yazılımları: ", "Security and system software found on this PC: ") + string.Join(", ", products) + "\n\n");
        sb.Append(T("Engeli kaldırmak için:\n", "To remove the block:\n"));
        sb.Append(T(
            "- Güvenlik yazılımınızda uygulamaya davranış korumasından ya da uygulama denetiminden izin verin; yalnız dosya taraması istisnası yetmez. Karantina ya da güvenlik geçmişinde \"" + AppExeName + "\" varsa geri yükleyip izin verin.\n",
            "- In your security software, allow the app in its behavior protection or application control; a file-scan exclusion alone is not enough. If \"" + AppExeName + "\" is in its quarantine or history, restore and allow it.\n"));
        sb.Append(T(
            "- Windows Güvenliği > Uygulama ve tarayıcı denetimi > Exploit protection ayarları > Program ayarları listesinde \"" + AppExeName + "\" varsa kaldırın.\n",
            "- In Windows Security > App & browser control > Exploit protection settings > Program settings, remove \"" + AppExeName + "\" if it is listed.\n"));
        sb.Append(T("- Uygulamayı başka bir programın başlatıcısı, oyun hızlandırıcı ya da korumalı alan aracı üzerinden açmayın.\n",
                    "- Do not start the app through another program's launcher, a game booster or a sandboxing tool.\n"));
        sb.Append(T("- Uygulamayı yönetici olarak değil, normal açın.\n\n", "- Start the app normally, not as administrator.\n\n"));
        if (reportPath != null)
            sb.Append(T("Ayrıntılı rapor açıldı:\n", "A detailed report was opened:\n") + reportPath + "\n\n");
        sb.Append(T("Sorun sürerse raporla birlikte bildirin: ", "If it keeps happening, report it with the report: ") + ReportUrl + "\n");
        sb.Append(T("Bu sırada web sürümünü kullanabilirsiniz: ", "Meanwhile you can use the web version: ") + WebUrl);
        return sb.ToString();
    }

    static void OpenReport(string path)
    {
        try
        {
            var psi = new ProcessStartInfo(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "notepad.exe")) { UseShellExecute = false };
            psi.ArgumentList.Add(path);
            Process.Start(psi);
        }
        catch
        {
            try { Process.Start(new ProcessStartInfo(path) { UseShellExecute = true }); } catch { /* açılamadı; yol iletide yazıyor */ }
        }
    }

    static int Box(string text, bool error, bool yesNo = false)
    {
        return Native.MessageBoxW(IntPtr.Zero, text, "CaYaDev SoundVisualizer", (error ? 0x10u : 0x40u) | (yesNo ? 0x4u : 0u) | 0x10000u);
    }

    static void TryDelete(string f) { try { if (File.Exists(f)) File.Delete(f); } catch { } }
}

internal sealed class Options
{
    public string Target = "";
    public string? DevApp;
    public string UserData = "";
    public string StartupDir = "";
    public bool Diagnose;
    public List<string> PassThrough = new();

    public static Options Parse(string[] args)
    {
        var o = new Options();
        string? userData = null;
        foreach (var a in args)
        {
            if (a == "--sv-diagnose") { o.Diagnose = true; continue; }
            if (a.StartsWith("--sv-target=")) { o.Target = a["--sv-target=".Length..]; continue; }
            if (a.StartsWith("--sv-app=")) { o.DevApp = a["--sv-app=".Length..]; continue; }
            if (a.StartsWith("--sv-supervised=")) continue; // başlatıcının kendi bayrağı; dışarıdan gelirse yut
            if (a.StartsWith("--user-data-dir=")) userData = a["--user-data-dir=".Length..].Trim('"');
            o.PassThrough.Add(a);
        }
        if (o.Target.Length == 0) o.Target = Path.Combine(AppContext.BaseDirectory, "CAYADEV Visualizer.exe");
        o.UserData = userData ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "soundvisualizer");
        o.StartupDir = Path.Combine(o.UserData, "startup");
        return o;
    }
}

internal sealed class LauncherState
{
    public string? Key;
    public string? Rung;
    public string? Since;

    public static LauncherState Load(string file)
    {
        var s = new LauncherState();
        try
        {
            if (!File.Exists(file)) return s;
            using var doc = JsonDocument.Parse(File.ReadAllText(file));
            var r = doc.RootElement;
            if (r.TryGetProperty("key", out var k)) s.Key = k.GetString();
            if (r.TryGetProperty("rung", out var g)) s.Rung = g.GetString();
            if (r.TryGetProperty("since", out var d)) s.Since = d.GetString();
        }
        catch { }
        return s;
    }

    public static void Save(string file, string key, string rung)
    {
        try
        {
            var prev = Load(file);
            using var ms = new MemoryStream();
            using (var w = new Utf8JsonWriter(ms, new JsonWriterOptions { Indented = true }))
            {
                w.WriteStartObject();
                w.WriteString("key", key);
                w.WriteString("rung", rung);
                w.WriteString("since", prev.Key == key && prev.Rung == rung && prev.Since != null ? prev.Since : DateTime.Now.ToString("s"));
                w.WriteEndObject();
            }
            File.WriteAllBytes(file, ms.ToArray());
        }
        catch { }
    }
}
