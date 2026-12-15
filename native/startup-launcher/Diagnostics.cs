// SoundVisualizer — CaYaDev Ses Görselleştirici
// Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
// https://github.com/CaYatur/SoundVisualizer
// SPDX-License-Identifier: MIT
//
// Başlatıcının teşhis raporu. Hepsi Win32 ve kayıt defterinden okunur; komut çalıştırılmaz.

using System.Diagnostics;
using System.Runtime.InteropServices;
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
        L(success != null ? $"STARTED with '{success.Rung}' ({success.Outcome})."
            : crashed ? "CRASHED: the app closed twice on the same path without a block; no weaker path was tried."
            : "FAILED: every start path was blocked.");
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
