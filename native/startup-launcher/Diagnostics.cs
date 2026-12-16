// SoundVisualizer — CaYaDev Ses Görselleştirici
// Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
// https://github.com/CaYatur/SoundVisualizer
// SPDX-License-Identifier: MIT
//
// Başlatıcının teşhis raporu. Hepsi Win32 ve kayıt defterinden okunur; komut çalıştırılmaz.

using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Security.AccessControl;
using System.Security.Principal;
using System.Text;
using Microsoft.Win32;

namespace SoundVisualizer.Launcher;

internal static class SystemInfo
{
    // Süreç adı -> ürün. Yalnız bilinen güvenlik ve süreç açmayı etkileyebilen araçlar.
    static readonly (string Proc, string Product)[] KnownProcesses =
    {
        ("NortonSecurity", "Norton"), ("ns", "Norton"), ("nsWscSvc", "Norton"), ("NortonUI", "Norton"),
        ("mcshield", "McAfee"), ("McAPExe", "McAfee"), ("mfemms", "McAfee"), ("mfevtps", "McAfee"), ("ModuleCoreService", "McAfee"),
        ("AvastSvc", "Avast"), ("AvastUI", "Avast"), ("AVGSvc", "AVG"), ("AVGUI", "AVG"),
        ("avp", "Kaspersky"), ("avpui", "Kaspersky"),
        ("bdservicehost", "Bitdefender"), ("vsserv", "Bitdefender"), ("bdagent", "Bitdefender"),
        ("ekrn", "ESET"), ("egui", "ESET"),
        ("Avira.ServiceHost", "Avira"), ("avguard", "Avira"),
        ("MBAMService", "Malwarebytes"), ("mbamtray", "Malwarebytes"),
        ("SophosHealth", "Sophos"), ("SavService", "Sophos"),
        ("coreServiceShell", "Trend Micro"), ("PccNTMon", "Trend Micro"),
        ("WRSA", "Webroot"), ("cmdagent", "Comodo"), ("ZhuDongFangYu", "360 Total Security"), ("360Tray", "360 Total Security"),
        ("PSANHost", "Panda"), ("fsorsp64", "F-Secure"), ("GDScan", "G DATA"), ("a2service", "Emsisoft"),
        ("SentinelAgent", "SentinelOne"), ("CSFalconService", "CrowdStrike"), ("cb", "Carbon Black"),
        ("MsMpEng", "Microsoft Defender"),
        ("ProcessLasso", "Process Lasso"), ("ProcessGovernor", "Process Lasso"), ("SbieSvc", "Sandboxie"),
        ("RazerCortex", "Razer Cortex"), ("RTSS", "RivaTuner Statistics Server"), ("MSIAfterburner", "MSI Afterburner"),
    };

    // Kurulu programlar listesinde aranacak ad parçaları
    static readonly string[] KnownInstalled =
    {
        "Norton", "McAfee", "Avast", "AVG ", "Kaspersky", "Bitdefender", "ESET", "Avira", "Malwarebytes", "Sophos",
        "Trend Micro", "Webroot", "Comodo", "360 Total Security", "Panda", "F-Secure", "G DATA", "Emsisoft",
        "ZoneAlarm", "Quick Heal", "Acronis Cyber Protect", "Process Lasso", "Sandboxie", "Razer Cortex", "MSI Afterburner", "RivaTuner",
    };

    public static List<string> SecurityProducts()
    {
        var set = new SortedSet<string>(StringComparer.OrdinalIgnoreCase);
        try
        {
            foreach (var p in Process.GetProcesses())
            {
                string n;
                try { n = p.ProcessName; } catch { continue; }
                foreach (var k in KnownProcesses)
                    if (string.Equals(n, k.Proc, StringComparison.OrdinalIgnoreCase) && k.Product != "Microsoft Defender") set.Add(k.Product + " (running)");
            }
        }
        catch { }
        foreach (var name in InstalledMatches()) set.Add(name);
        return set.ToList();
    }

    static IEnumerable<string> InstalledMatches()
    {
        var found = new SortedSet<string>(StringComparer.OrdinalIgnoreCase);
        var roots = new (RegistryKey Hive, string Path)[]
        {
            (Registry.LocalMachine, @"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall"),
            (Registry.LocalMachine, @"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall"),
            (Registry.CurrentUser, @"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall"),
        };
        foreach (var (hive, path) in roots)
        {
            try
            {
                using var k = hive.OpenSubKey(path);
                if (k == null) continue;
                foreach (var sub in k.GetSubKeyNames())
                {
                    try
                    {
                        using var s = k.OpenSubKey(sub);
                        var dn = s?.GetValue("DisplayName") as string;
                        if (string.IsNullOrWhiteSpace(dn)) continue;
                        foreach (var m in KnownInstalled)
                            if (dn.Contains(m.Trim(), StringComparison.OrdinalIgnoreCase)) { found.Add(dn.Trim()); break; }
                    }
                    catch { }
                }
            }
            catch { }
        }
        return found;
    }

    public static string Os()
    {
        try
        {
            using var k = Registry.LocalMachine.OpenSubKey(@"SOFTWARE\Microsoft\Windows NT\CurrentVersion");
            return $"{k?.GetValue("ProductName")} {k?.GetValue("DisplayVersion")} (build {k?.GetValue("CurrentBuild")}.{k?.GetValue("UBR")}, edition {k?.GetValue("EditionID")})";
        }
        catch (Exception e) { return "unknown (" + e.Message + ")"; }
    }

    public static string Account()
    {
        var sb = new StringBuilder();
        IntPtr tok = IntPtr.Zero;
        try
        {
            if (!Native.OpenProcessToken(Native.GetCurrentProcess(), 0x0008 /* TOKEN_QUERY */, out tok)) return "token not readable";
            int elevated = TokenInt(tok, 20);       // TokenElevation
            int type = TokenInt(tok, 18);           // TokenElevationType: 1 default, 2 full, 3 limited
            var integrity = TokenSid(tok, 25, 8);   // TokenIntegrityLevel: TOKEN_MANDATORY_LABEL.Label.Sid
            var user = TokenSid(tok, 1, 0);         // TokenUser: TOKEN_USER.User.Sid
            var level = integrity switch
            {
                "S-1-16-16384" => "system",
                "S-1-16-12288" => "high (elevated)",
                "S-1-16-8192" => "medium",
                "S-1-16-4096" => "low",
                _ => integrity ?? "unknown",
            };
            sb.Append("integrity ").Append(level);
            sb.Append(", elevated ").Append(elevated == 1 ? "yes" : elevated == 0 ? "no" : "unknown");
            sb.Append(", elevation type ").Append(type switch { 1 => "default (no split token: UAC off or built-in admin)", 2 => "full", 3 => "limited", _ => "unknown" });
            sb.Append(", built-in Administrator (RID 500) ").Append(user == null ? "unknown" : user.EndsWith("-500") ? "yes" : "no");
        }
        catch (Exception e) { sb.Append("error: ").Append(e.Message); }
        finally { if (tok != IntPtr.Zero) Native.CloseHandle(tok); }
        return sb.ToString();
    }

    public static int TokenInt(IntPtr tok, int cls)
    {
        IntPtr buf = Marshal.AllocHGlobal(4);
        try { return Native.GetTokenInformation(tok, cls, buf, 4, out _) ? Marshal.ReadInt32(buf) : -1; }
        finally { Marshal.FreeHGlobal(buf); }
    }

    static string? TokenSid(IntPtr tok, int cls, int _)
    {
        Native.GetTokenInformation(tok, cls, IntPtr.Zero, 0, out int len);
        if (len <= 0) return null;
        IntPtr buf = Marshal.AllocHGlobal(len);
        try
        {
            if (!Native.GetTokenInformation(tok, cls, buf, len, out _)) return null;
            IntPtr sid = Marshal.ReadIntPtr(buf); // TOKEN_USER ve TOKEN_MANDATORY_LABEL ikisi de SID_AND_ATTRIBUTES ile başlar
            if (!Native.ConvertSidToStringSidW(sid, out IntPtr str)) return null;
            try { return Marshal.PtrToStringUni(str); } finally { Native.LocalFree(str); }
        }
        finally { Marshal.FreeHGlobal(buf); }
    }

    public static string Uac()
    {
        try
        {
            using var k = Registry.LocalMachine.OpenSubKey(@"SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System");
            return $"EnableLUA={k?.GetValue("EnableLUA")} ConsentPromptBehaviorAdmin={k?.GetValue("ConsentPromptBehaviorAdmin")} FilterAdministratorToken={k?.GetValue("FilterAdministratorToken")}";
        }
        catch (Exception e) { return "unknown (" + e.Message + ")"; }
    }

    // Başlatıcı bir iş nesnesinin içinde mi; öyleyse sınırları. ActiveProcessLimit alt süreçleri keser.
    public static string Job()
    {
        try
        {
            if (!Native.IsProcessInJob(Native.GetCurrentProcess(), IntPtr.Zero, out bool inJob)) return "unknown";
            if (!inJob) return "not in a job";
            var info = new Native.JOBOBJECT_EXTENDED_LIMIT_INFORMATION();
            int size = Marshal.SizeOf<Native.JOBOBJECT_EXTENDED_LIMIT_INFORMATION>();
            if (!Native.QueryInformationJobObject(IntPtr.Zero, 9, ref info, size, out _)) return "in a job (limits not readable, error " + Marshal.GetLastWin32Error() + ")";
            uint f = info.BasicLimitInformation.LimitFlags;
            var parts = new List<string> { $"in a job, LimitFlags=0x{f:X}" };
            if ((f & 0x8) != 0) parts.Add("ActiveProcessLimit=" + info.BasicLimitInformation.ActiveProcessLimit + " (limits child processes)");
            if ((f & 0x800) != 0) parts.Add("breakaway allowed");
            if ((f & 0x1000) != 0) parts.Add("silent breakaway");
            if ((f & 0x2000) != 0) parts.Add("kill on close");
            return string.Join(", ", parts);
        }
        catch (Exception e) { return "error: " + e.Message; }
    }

    // (iş nesnesinde mi, LimitFlags); okunamazsa (false, 0)
    public static (bool InJob, uint Flags) JobState()
    {
        try
        {
            if (!Native.IsProcessInJob(Native.GetCurrentProcess(), IntPtr.Zero, out bool inJob) || !inJob) return (false, 0);
            var info = new Native.JOBOBJECT_EXTENDED_LIMIT_INFORMATION();
            if (!Native.QueryInformationJobObject(IntPtr.Zero, 9, ref info, Marshal.SizeOf<Native.JOBOBJECT_EXTENDED_LIMIT_INFORMATION>(), out _)) return (true, 0);
            return (true, info.BasicLimitInformation.LimitFlags);
        }
        catch { return (false, 0); }
    }

    public static bool Elevated()
    {
        if (!Native.OpenProcessToken(Native.GetCurrentProcess(), 0x0008, out IntPtr tok)) return false;
        try { return TokenInt(tok, 20) == 1; } finally { Native.CloseHandle(tok); }
    }

    public static IEnumerable<string> AppCompat(string exePath)
    {
        foreach (var hive in new[] { Registry.CurrentUser, Registry.LocalMachine })
        {
            RegistryKey? k = null;
            try { k = hive.OpenSubKey(@"Software\Microsoft\Windows NT\CurrentVersion\AppCompatFlags\Layers"); } catch { }
            if (k == null) continue;
            using (k)
                foreach (var n in k.GetValueNames())
                    if (string.Equals(n, exePath, StringComparison.OrdinalIgnoreCase) || n.EndsWith(Path.GetFileName(exePath), StringComparison.OrdinalIgnoreCase))
                        yield return (hive == Registry.CurrentUser ? "HKCU " : "HKLM ") + n + " = " + k.GetValue(n);
        }
    }

    public static IEnumerable<string> KeyValues(RegistryKey hive, string path)
    {
        RegistryKey? k = null;
        string? err = null;
        try { k = hive.OpenSubKey(path); } catch (Exception e) { err = e.Message; }
        if (err != null) { yield return "(not readable: " + err + ")"; yield break; }
        if (k == null) { yield return "(none)"; yield break; }
        using (k)
        {
            var names = k.GetValueNames();
            if (names.Length == 0) yield return "(key exists, no values)";
            foreach (var n in names)
            {
                var v = k.GetValue(n);
                yield return (n.Length == 0 ? "(default)" : n) + " = " + (v is byte[] b ? Convert.ToHexString(b) : Convert.ToString(v));
            }
        }
    }

    public static bool KeyExists(RegistryKey hive, string path)
    {
        try { using var k = hive.OpenSubKey(path); return k != null; } catch { return false; }
    }
}

internal static class Report
{
    public static string Build(Options opt, List<Attempt> attempts, Attempt? success, LauncherState prev)
    {
        var sb = new StringBuilder();
        void L(string s = "") => sb.Append(s).Append("\r\n");
        var exeName = Path.GetFileName(opt.Target);

        L("CaYaDev SoundVisualizer startup report");
        L("Created " + DateTime.Now.ToString("s") + " by the launcher " + typeof(Program).Assembly.GetName().Version);
        L("Please attach this file to https://github.com/CaYatur/SoundVisualizer/issues (check it first: paths contain your Windows user name).");
        L();
        L("== Result");
        var crashed = success == null && attempts.Count >= 2 && attempts[^1].Outcome == "exited" && attempts[^2].Outcome == "exited" && attempts[^1].Rung == attempts[^2].Rung;
        var unreadable = attempts.Any(a => a.ChromiumErrors.Any(e => e.Contains("install_dir_access")));
        L(success != null ? $"STARTED with '{success.Rung}' ({success.Outcome})."
            : unreadable ? "INSTALL FOLDER NOT READABLE: the app's sandboxed processes cannot read its install folder (see '== App package entries in folder permissions')."
            : crashed ? "CRASHED: the app closed twice on the same path without a block; no weaker path was tried."
            : "FAILED: every start path was blocked.");
        if (unreadable && success == null)
        {
            L("fix: open Command Prompt as administrator and run:");
            L("  icacls \"" + Path.GetDirectoryName(opt.Target) + "\" /grant *S-1-15-2-1:(OI)(CI)(RX)");
        }
        L("previous remembered start path: " + (prev.Rung ?? "none") + (prev.Since != null ? " since " + prev.Since : ""));
        L();
        L("== Start attempts");
        foreach (var a in attempts)
        {
            if (a.Outcome == "skipped") { L($"-- {a.Rung}: skipped, {a.StartError}"); continue; }
            L($"-- {a.Rung}: {a.Outcome} via {a.Mode}, exit code {(a.ExitCode.HasValue ? "0x" + a.ExitCode.Value.ToString("X8") : "-")}, {a.ElapsedMs} ms, in job: {(a.InJob.HasValue ? (a.InJob.Value ? "yes" : "no") : "unknown")}");
            if (a.StartError != null) L((a.Outcome == "skipped" ? "   reason: " : "   start error: ") + a.StartError);
            if (a.Kind != null || a.Code != null) L($"   blocked process: {a.Kind}, code {a.Code} ({CodeMeaning(a.Code)})");
            L("   args: " + a.Args);
            if (a.Diagnostics != null) foreach (var line in a.Diagnostics.Split('\n')) L("   app> " + line.TrimEnd('\r'));
            if (a.ChromiumErrors.Count > 0) { L("   chromium errors:"); foreach (var e in a.ChromiumErrors) L("     " + e); }
            if (a.Modules.Count > 0) { L("   non-Microsoft modules in the app process:"); foreach (var m in a.Modules) L("     " + m); }
        }
        L();
        L("== Application");
        L("exe: " + opt.Target);
        try
        {
            var fi = new FileInfo(opt.Target);
            var vi = FileVersionInfo.GetVersionInfo(opt.Target);
            L($"version {vi.FileVersion}, {fi.Length} bytes, modified {fi.LastWriteTime:s}");
        }
        catch (Exception e) { L("not readable: " + e.Message); }
        L("user data: " + opt.UserData);
        L("passed arguments: " + (opt.PassThrough.Count == 0 ? "(none)" : string.Join(" ", opt.PassThrough)));
        L();
        L("== Windows and account");
        L("os: " + SystemInfo.Os());
        L("account: " + SystemInfo.Account());
        L("uac: " + SystemInfo.Uac());
        L("launcher job: " + SystemInfo.Job());
        var shell = Native.ShellElevated();
        L("windows shell (explorer) elevated: " + (shell == null ? "not found" : shell.Value ? "yes" : "no"));
        L();
        L("== App package entries in folder permissions");
        L("(an S-1-15-2 entry without ALL APPLICATION PACKAGES stops the app's sandboxed processes from reading its files)");
        foreach (var line in FolderAcl.Report(opt.Target)) L(line);
        L();
        L("== Security and system software");
        var products = SystemInfo.SecurityProducts();
        L(products.Count == 0 ? "(none of the known products found)" : string.Join("\r\n", products));
        L();
        L("== Non-Microsoft modules in the launcher (security software hooks show up here)");
        foreach (var m in Program.Modules(Process.GetCurrentProcess())) L(m);
        L();
        L("== Compatibility flags for " + exeName);
        var compat = SystemInfo.AppCompat(opt.Target).ToList();
        L(compat.Count == 0 ? "(none)" : string.Join("\r\n", compat));
        L();
        L("== Image File Execution Options for " + exeName);
        foreach (var v in SystemInfo.KeyValues(Registry.LocalMachine, @"SOFTWARE\Microsoft\Windows NT\CurrentVersion\Image File Execution Options\" + exeName)) L(v);
        L();
        L("== System exploit protection (kernel MitigationOptions)");
        var mit = SystemInfo.KeyValues(Registry.LocalMachine, @"SYSTEM\CurrentControlSet\Control\Session Manager\kernel")
            .Where(v => v.StartsWith("Mitigation", StringComparison.OrdinalIgnoreCase) || v.StartsWith("(")).ToList();
        L(mit.Count == 0 ? "(none set)" : string.Join("\r\n", mit));
        L();
        L("== Microsoft Defender attack surface reduction and controlled folder access");
        foreach (var v in SystemInfo.KeyValues(Registry.LocalMachine, @"SOFTWARE\Policies\Microsoft\Windows Defender\Windows Defender Exploit Guard\ASR\Rules")) L("policy ASR: " + v);
        foreach (var v in SystemInfo.KeyValues(Registry.LocalMachine, @"SOFTWARE\Microsoft\Windows Defender\Windows Defender Exploit Guard\ASR\Rules")) L("local ASR: " + v);
        foreach (var v in SystemInfo.KeyValues(Registry.LocalMachine, @"SOFTWARE\Microsoft\Windows Defender\Windows Defender Exploit Guard\Controlled Folder Access")) L("controlled folder access: " + v);
        L();
        L("== Restriction policies");
        L("AppLocker (SrpV2): " + (SystemInfo.KeyExists(Registry.LocalMachine, @"SOFTWARE\Policies\Microsoft\Windows\SrpV2") ? "present" : "none"));
        L("Software Restriction Policies (Safer): " + (SystemInfo.KeyExists(Registry.LocalMachine, @"SOFTWARE\Policies\Microsoft\Windows\Safer\CodeIdentifiers") ? "present" : "none"));
        L();
        L("== Windows security event logs since the launcher started");
        L("(entries here usually name the protection that blocked the app)");
        foreach (var line in EventLogs.Recent(Program.StartedUtc.AddMinutes(-2), opt.Target)) L(line);
        L();
        L("== How to read this");
        L("code 18: the sandboxed process could not be created. code 63: it could not be created even with the sandbox off.");
        L("If every attempt fails with 18 and then 63, Windows or security software blocks this app from starting processes.");
        L("Exit code 0x80000003 without a 'blocked' line means the app crashed before its own check ran.");
        return sb.ToString();
    }

    static string CodeMeaning(int? c) => c switch
    {
        18 => "sandboxed process creation failed",
        63 => "unsandboxed process creation failed",
        _ => "unknown",
    };
}

/* Güvenlik olay günlükleri. Engelin asıl nedeni (exploit protection, saldırı yüzeyi azaltma,
   kod bütünlüğü, AppLocker) çoğu zaman burada yazar ve yönetici olmadan okunur. Yalnız
   başlatıcının çalıştığı dakikalar okunur; gürültülü günlüklerde uygulamayı anan kayıtlar. */
internal static class EventLogs
{
    const int QueryChannelPath = 0x1, QueryReverse = 0x200, RenderXml = 1, PerLog = 25;
    static readonly string[] Quiet = {
        "Microsoft-Windows-Security-Mitigations/KernelMode",
        "Microsoft-Windows-Security-Mitigations/UserMode",
        "Microsoft-Windows-CodeIntegrity/Operational",
        "Microsoft-Windows-AppLocker/EXE and DLL",
    };
    static readonly string[] Noisy = {
        "Microsoft-Windows-Windows Defender/Operational",
        "Application",
    };
    // Defender: tehdit, saldırı yüzeyi azaltma, korumalı klasör, exploit protection olayları
    static readonly HashSet<int> DefenderIds = new() { 1006, 1007, 1008, 1015, 1116, 1117, 1118, 1119, 1121, 1122, 1123, 1124, 1125, 1126, 1127, 1128 };

    public static IEnumerable<string> Recent(DateTime sinceUtc, string target)
    {
        var exe = Path.GetFileName(target);
        var dir = Path.GetDirectoryName(target) ?? "";
        var xpath = "*[System[TimeCreated[@SystemTime>='" + sinceUtc.ToString("yyyy-MM-ddTHH:mm:ss.fffZ") + "']]]";
        foreach (var log in Quiet.Concat(Noisy))
        {
            bool noisy = Noisy.Contains(log);
            var (events, error) = Read(log, xpath);
            if (error != null) { yield return log + ": " + error; continue; }
            var kept = new List<string>();
            foreach (var xml in events)
            {
                var id = Tag(xml, "EventID");
                bool mentions = Has(xml, exe) || Has(xml, "electron.exe") || (dir.Length > 0 && Has(xml, dir)) || Has(xml, "Launcher.exe");
                if (noisy && !mentions && !(log.Contains("Defender") && int.TryParse(id, out var n) && DefenderIds.Contains(n))) continue;
                // Kod bütünlüğü her açılışta bilgi kaydı yazar (ör. 3010 katalog); yalnız uyarı ve hata
                if (log.Contains("CodeIntegrity") && !mentions && !(int.TryParse(Tag(xml, "Level"), out var lv) && lv is >= 1 and <= 3)) continue;
                kept.Add(Line(xml));
                if (kept.Count >= PerLog) break;
            }
            yield return log + ": " + (kept.Count == 0 ? "no entries" : kept.Count + " entr" + (kept.Count == 1 ? "y" : "ies"));
            foreach (var k in kept) yield return "  " + k;
        }
    }

    static bool Has(string s, string part) => s.IndexOf(part, StringComparison.OrdinalIgnoreCase) >= 0;

    static (List<string>, string?) Read(string log, string xpath)
    {
        var list = new List<string>();
        var q = Native.EvtQuery(IntPtr.Zero, log, xpath, QueryChannelPath | QueryReverse);
        if (q == IntPtr.Zero)
        {
            int e = Marshal.GetLastWin32Error();
            return (list, e == 15007 ? "not present on this Windows" : e == 5 ? "not readable (access denied)" : "not readable (error " + e + ")");
        }
        try
        {
            var handles = new IntPtr[16];
            while (list.Count < 400 && Native.EvtNext(q, handles.Length, handles, 1000, 0, out int got))
            {
                for (int i = 0; i < got; i++)
                {
                    try { var x = Render(handles[i]); if (x != null) list.Add(x); }
                    finally { Native.EvtClose(handles[i]); }
                }
            }
        }
        finally { Native.EvtClose(q); }
        return (list, null);
    }

    static string? Render(IntPtr evt)
    {
        Native.EvtRender(IntPtr.Zero, evt, RenderXml, 0, IntPtr.Zero, out int used, out _);
        if (used <= 0) return null;
        var buf = Marshal.AllocHGlobal(used);
        try
        {
            return Native.EvtRender(IntPtr.Zero, evt, RenderXml, used, buf, out _, out _) ? Marshal.PtrToStringUni(buf) : null;
        }
        finally { Marshal.FreeHGlobal(buf); }
    }

    static string Tag(string xml, string name)
    {
        var m = System.Text.RegularExpressions.Regex.Match(xml, "<" + name + "(?:\\s[^>]*)?>([^<]*)</" + name + ">");
        return m.Success ? m.Groups[1].Value : "";
    }

    static string Line(string xml)
    {
        var time = System.Text.RegularExpressions.Regex.Match(xml, "SystemTime=['\"]([^'\"]+)['\"]").Groups[1].Value;
        if (DateTime.TryParse(time, null, System.Globalization.DateTimeStyles.RoundtripKind, out var t)) time = t.ToLocalTime().ToString("HH:mm:ss");
        var provider = System.Text.RegularExpressions.Regex.Match(xml, "<Provider Name=['\"]([^'\"]+)['\"]").Groups[1].Value;
        var data = System.Text.RegularExpressions.Regex.Matches(xml, "<Data(?: Name=['\"]([^'\"]*)['\"])?>([^<]*)</Data>")
            .Select(m => (m.Groups[1].Value.Length > 0 ? m.Groups[1].Value + "=" : "") + System.Net.WebUtility.HtmlDecode(m.Groups[2].Value).Trim())
            .Where(d => d.Length > 0 && !d.EndsWith("="));
        var line = time + " id " + Tag(xml, "EventID") + " " + provider.Replace("Microsoft-Windows-", "") + ": " + string.Join("; ", data);
        return line.Length > 600 ? line[..600] + " ..." : line;
    }
}

/* #1335: kurulum klasörü ve üstleri ile %TEMP% için uygulama paketi
   (S-1-15-2-…) izin satırları. Yalnız okur. Bizim kimlik paketimizin SID'i
   ayrıca işaretlenir: satırı kimin bıraktığı (biz mi, başka program mı)
   ilk raporda görünsün. */
internal static class FolderAcl
{
    const string Ours = "S-1-15-2-2241375920-59977569-2036863800-1373678111-1581434484-3687213614-419963609";

    public static List<string> Report(string target)
    {
        var lines = new List<string>();
        var dirs = new List<string>();
        try
        {
            for (var d = new DirectoryInfo(Path.GetDirectoryName(target)!); d != null; d = d.Parent) dirs.Add(d.FullName);
        }
        catch { }
        try { dirs.Add(Path.GetTempPath().TrimEnd('\\')); } catch { }
        var icu = Path.Combine(Path.GetDirectoryName(target) ?? "", "icudtl.dat");
        foreach (var d in dirs) lines.Add(Describe(d, false));
        if (File.Exists(icu)) lines.Add(Describe(icu, true));
        return lines;
    }

    static string Describe(string path, bool file)
    {
        try
        {
            FileSystemSecurity sec = file ? new FileInfo(path).GetAccessControl() : new DirectoryInfo(path).GetAccessControl();
            var parts = new List<string>();
            bool aap = false, arap = false;
            foreach (FileSystemAccessRule r in sec.GetAccessRules(true, true, typeof(SecurityIdentifier)))
            {
                var sid = r.IdentityReference.Value;
                if (!sid.StartsWith("S-1-15-2-")) continue;
                if (sid == "S-1-15-2-1") { if (r.AccessControlType == AccessControlType.Allow) aap = true; continue; }
                if (sid == "S-1-15-2-2") { if (r.AccessControlType == AccessControlType.Allow) arap = true; continue; }
                parts.Add(sid + (sid == Ours ? " (this app's identity)" : " (another package)") + (r.IsInherited ? " inherited" : " explicit") + (r.AccessControlType == AccessControlType.Deny ? " DENY" : ""));
            }
            var head = path + ": ALL APPLICATION PACKAGES " + (aap ? "yes" : "no") + ", ALL RESTRICTED APPLICATION PACKAGES " + (arap ? "yes" : "no");
            return parts.Count == 0 ? head + ", package entries: none" : head + ", package entries: " + string.Join("; ", parts);
        }
        catch (Exception e) { return path + ": not readable (" + e.Message + ")"; }
    }
}
