// SoundVisualizer — CaYaDev Ses Görselleştirici
// Copyright (c) 2026 Çağan Turgut (CaYatur) — CaYaDev, https://cayadev.com
// https://github.com/CaYatur/SoundVisualizer
// SPDX-License-Identifier: MIT
//
// Başlatıcının Win32 çağrıları. Süreç açma .NET Process yerine CreateProcessW ile:
// iş nesnesinden çıkma bayrağı yalnız burada verilebiliyor.

using System.Runtime.InteropServices;
using System.Text;

namespace SoundVisualizer.Launcher;

internal sealed class Started
{
    public IntPtr Process;   // bekleme ve çıkış kodu için; yoksa IntPtr.Zero
    public int Pid;
    public string? Error;
}

internal static unsafe class Native
{
    public const uint CREATE_BREAKAWAY_FROM_JOB = 0x01000000;
    const uint SYNCHRONIZE = 0x00100000;
    const uint PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;
    public const uint WAIT_OBJECT_0 = 0;

    // Olay günlüğü (wevtapi): yalnız okuma, yönetici gerekmez
    [DllImport("wevtapi.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    public static extern IntPtr EvtQuery(IntPtr session, string path, string query, int flags);
    [DllImport("wevtapi.dll", SetLastError = true)]
    public static extern bool EvtNext(IntPtr resultSet, int count, IntPtr[] events, int timeout, int flags, out int returned);
    [DllImport("wevtapi.dll", SetLastError = true)]
    public static extern bool EvtRender(IntPtr context, IntPtr fragment, int flags, int bufferSize, IntPtr buffer, out int used, out int propertyCount);
    [DllImport("wevtapi.dll")] public static extern bool EvtClose(IntPtr handle);

    [DllImport("kernel32.dll")] public static extern ushort GetUserDefaultUILanguage();
    [DllImport("kernel32.dll")] public static extern IntPtr GetCurrentProcess();
    [DllImport("kernel32.dll", SetLastError = true)] public static extern bool CloseHandle(IntPtr h);
    [DllImport("kernel32.dll")] public static extern IntPtr LocalFree(IntPtr h);
    [DllImport("kernel32.dll", SetLastError = true)] public static extern bool IsProcessInJob(IntPtr process, IntPtr job, out bool result);
    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern bool QueryInformationJobObject(IntPtr job, int cls, ref JOBOBJECT_EXTENDED_LIMIT_INFORMATION info, int len, out int ret);
    [DllImport("kernel32.dll", SetLastError = true)] public static extern uint WaitForSingleObject(IntPtr h, uint ms);
    [DllImport("kernel32.dll", SetLastError = true)] public static extern bool GetExitCodeProcess(IntPtr h, out uint code);
    [DllImport("kernel32.dll", SetLastError = true)] public static extern IntPtr OpenProcess(uint access, bool inherit, int pid);
    [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    static extern bool CreateProcessW(string? app, IntPtr cmdLine, IntPtr pa, IntPtr ta, bool inherit, uint flags, IntPtr env, string? cwd, ref STARTUPINFOW si, out PROCESS_INFORMATION pi);
    [DllImport("advapi32.dll", SetLastError = true)] public static extern bool OpenProcessToken(IntPtr process, uint access, out IntPtr token);
    [DllImport("advapi32.dll", SetLastError = true)] public static extern bool GetTokenInformation(IntPtr token, int cls, IntPtr buf, int len, out int ret);
    [DllImport("advapi32.dll", SetLastError = true)] public static extern bool ConvertSidToStringSidW(IntPtr sid, out IntPtr str);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int MessageBoxW(IntPtr hwnd, string text, string caption, uint type);
    [DllImport("user32.dll")] public static extern IntPtr GetShellWindow();
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hwnd, out int pid);
    [DllImport("ole32.dll")] static extern int CoInitializeEx(IntPtr reserved, uint coInit);
    [DllImport("ole32.dll")] static extern void CoUninitialize();
    [DllImport("ole32.dll")] static extern int CoCreateInstance(in Guid clsid, IntPtr outer, uint ctx, in Guid iid, out IntPtr ppv);
    [DllImport("oleaut32.dll", CharSet = CharSet.Unicode)] static extern IntPtr SysAllocString(string s);
    [DllImport("oleaut32.dll")] static extern void SysFreeString(IntPtr b);
    [DllImport("oleaut32.dll")] static extern int VariantClear(IntPtr v);

    [StructLayout(LayoutKind.Sequential)]
    struct STARTUPINFOW
    {
        public int cb;
        public IntPtr lpReserved, lpDesktop, lpTitle;
        public uint dwX, dwY, dwXSize, dwYSize, dwXCountChars, dwYCountChars, dwFillAttribute, dwFlags;
        public ushort wShowWindow, cbReserved2;
        public IntPtr lpReserved2, hStdInput, hStdOutput, hStdError;
    }

    [StructLayout(LayoutKind.Sequential)]
    struct PROCESS_INFORMATION { public IntPtr hProcess, hThread; public int dwProcessId, dwThreadId; }

    [StructLayout(LayoutKind.Sequential)]
    public struct JOBOBJECT_BASIC_LIMIT_INFORMATION
    {
        public long PerProcessUserTimeLimit;
        public long PerJobUserTimeLimit;
        public uint LimitFlags;
        public UIntPtr MinimumWorkingSetSize;
        public UIntPtr MaximumWorkingSetSize;
        public uint ActiveProcessLimit;
        public UIntPtr Affinity;
        public uint PriorityClass;
        public uint SchedulingClass;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct IO_COUNTERS { public ulong a, b, c, d, e, f; }

    [StructLayout(LayoutKind.Sequential)]
    public struct JOBOBJECT_EXTENDED_LIMIT_INFORMATION
    {
        public JOBOBJECT_BASIC_LIMIT_INFORMATION BasicLimitInformation;
        public IO_COUNTERS IoInfo;
        public UIntPtr ProcessMemoryLimit;
        public UIntPtr JobMemoryLimit;
        public UIntPtr PeakProcessMemoryUsed;
        public UIntPtr PeakJobMemoryUsed;
    }

    // MSVCRT kurallarıyla tek argümanı tırnakla (CommandLineToArgvW'nin tersi)
    public static string Quote(string a)
    {
        if (a.Length > 0 && a.IndexOfAny(new[] { ' ', '\t', '"' }) < 0) return a;
        var sb = new StringBuilder("\"");
        int bs = 0;
        foreach (var c in a)
        {
            if (c == '\\') { bs++; continue; }
            if (c == '"') { sb.Append('\\', bs * 2 + 1).Append('"'); bs = 0; continue; }
            sb.Append('\\', bs).Append(c);
            bs = 0;
        }
        sb.Append('\\', bs * 2).Append('"');
        return sb.ToString();
    }

    public static Started Start(string exe, IEnumerable<string> args, string cwd, bool breakaway)
    {
        var cmd = Quote(exe) + string.Concat(args.Select(x => " " + Quote(x)));
        var si = new STARTUPINFOW { cb = Marshal.SizeOf<STARTUPINFOW>() };
        IntPtr buf = Marshal.StringToHGlobalUni(cmd); // CreateProcessW komut satırını yazılabilir ister
        try
        {
            if (!CreateProcessW(exe, buf, IntPtr.Zero, IntPtr.Zero, false, breakaway ? CREATE_BREAKAWAY_FROM_JOB : 0, IntPtr.Zero, cwd, ref si, out var pi))
                return new Started { Error = "CreateProcess failed, Win32 error " + Marshal.GetLastWin32Error() };
            CloseHandle(pi.hThread);
            return new Started { Process = pi.hProcess, Pid = pi.dwProcessId };
        }
        finally { Marshal.FreeHGlobal(buf); }
    }

    public static IntPtr OpenForWait(int pid) => OpenProcess(SYNCHRONIZE | PROCESS_QUERY_LIMITED_INFORMATION, false, pid);

    // Windows kabuğunun (Explorer) sürecinin belirteci yükseltilmiş mi. Kabuk yoksa null.
    public static bool? ShellElevated()
    {
        var hwnd = GetShellWindow();
        if (hwnd == IntPtr.Zero) return null;
        GetWindowThreadProcessId(hwnd, out int pid);
        if (pid == 0) return null;
        IntPtr p = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid);
        if (p == IntPtr.Zero) return null;
        try
        {
            if (!OpenProcessToken(p, 0x0008, out IntPtr tok)) return null;
            try { int e = SystemInfo.TokenInt(tok, 20); return e < 0 ? null : e == 1; }
            finally { CloseHandle(tok); }
        }
        finally { CloseHandle(p); }
    }

    /* Yönetici olarak çalışırken uygulamayı normal kullanıcı olarak aç: Windows kabuğuna
       (Explorer) belgelenmiş ShellExecute ile "bunu sen aç" denir. Chromium'un yükseltilmiş
       açılışta kendini düşürmek için kullandığı yol; belirteç kopyalanmaz. Kabuk süreç
       tutamacı vermez: uygulama kendi kimliğini durum dosyasına yazar (state 'started').
       Akış: ShellWindows.FindWindowSW(masaüstü) -> IServiceProvider.QueryService
       (SID_STopLevelBrowser, IShellBrowser) -> QueryActiveShellView -> GetItemObject
       (arka plan, IDispatch) -> .Application -> .ShellExecute(dosya, argümanlar, klasör). */
    public static string? ShellExecuteFromExplorer(string exe, string args, string cwd)
    {
        int hrInit = CoInitializeEx(IntPtr.Zero, 0x2 /* COINIT_APARTMENTTHREADED */);
        IntPtr shellWindows = 0, desktopDisp = 0, sp = 0, browser = 0, view = 0, bgDisp = 0, app = 0;
        try
        {
            var clsidShellWindows = new Guid("9BA05972-F6A8-11CF-A442-00A0C90A8F39");
            var iidShellWindows = new Guid("85CB6900-4D95-11CF-960C-0080C7F4EE85");
            int hr = CoCreateInstance(clsidShellWindows, IntPtr.Zero, 0x4 /* CLSCTX_LOCAL_SERVER */, iidShellWindows, out shellWindows);
            if (hr < 0) return $"ShellWindows not available (0x{hr:X8})";

            // IShellWindows::FindWindowSW, vtable 15 (IDispatch 0-6, ardından 7..15)
            byte* loc = stackalloc byte[24]; new Span<byte>(loc, 24).Clear();
            byte* root = stackalloc byte[24]; new Span<byte>(root, 24).Clear();
            *(ushort*)loc = 3;           // VT_I4
            *(int*)(loc + 8) = 0;        // CSIDL_DESKTOP
            int hwnd = 0;
            var find = (delegate* unmanaged[Stdcall]<IntPtr, byte*, byte*, int, int*, int, IntPtr*, int>)Slot(shellWindows, 15);
            hr = find(shellWindows, loc, root, 8 /* SWC_DESKTOP */, &hwnd, 1 /* SWFO_NEEDDISPATCH */, &desktopDisp);
            if (hr != 0 || desktopDisp == 0) return $"desktop window not found (0x{hr:X8})";

            var iidSp = new Guid("6D5140C1-7436-11CE-8034-00AA006009FA");
            hr = Marshal.QueryInterface(desktopDisp, in iidSp, out sp);
            if (hr < 0) return $"IServiceProvider (0x{hr:X8})";
            var sidTop = new Guid("4C96BE40-915C-11CF-99D3-00AA004AE837");
            var iidBrowser = new Guid("000214E2-0000-0000-C000-000000000046");
            var qs = (delegate* unmanaged[Stdcall]<IntPtr, Guid*, Guid*, IntPtr*, int>)Slot(sp, 3);
            hr = qs(sp, &sidTop, &iidBrowser, &browser);
            if (hr < 0) return $"IShellBrowser (0x{hr:X8})";

            // IShellBrowser::QueryActiveShellView, vtable 15
            var qasv = (delegate* unmanaged[Stdcall]<IntPtr, IntPtr*, int>)Slot(browser, 15);
            hr = qasv(browser, &view);
            if (hr < 0) return $"QueryActiveShellView (0x{hr:X8})";

            // IShellView::GetItemObject(SVGIO_BACKGROUND, IID_IDispatch), vtable 15
            var iidDispatch = new Guid("00020400-0000-0000-C000-000000000046");
            var gio = (delegate* unmanaged[Stdcall]<IntPtr, uint, Guid*, IntPtr*, int>)Slot(view, 15);
            hr = gio(view, 0, &iidDispatch, &bgDisp);
            if (hr < 0) return $"GetItemObject (0x{hr:X8})";

            // Kalan adımlar adla (IDispatch): sıra numarası tahmini yok
            string? err = DispGet(bgDisp, "Application", out app);
            if (err != null) return err;
            return DispShellExecute(app, exe, args, cwd);
        }
        catch (Exception e) { return e.GetType().Name + ": " + e.Message; }
        finally
        {
            foreach (var p in new[] { app, bgDisp, view, browser, sp, desktopDisp, shellWindows })
                if (p != 0) Marshal.Release(p);
            if (hrInit >= 0) CoUninitialize();
        }
    }

    static IntPtr Slot(IntPtr obj, int index) => (*(IntPtr**)obj)[index];

    static int DispId(IntPtr disp, string name, out int id)
    {
        var iidNull = Guid.Empty;
        IntPtr s = Marshal.StringToHGlobalUni(name);
        try
        {
            int dispid = 0;
            var gidn = (delegate* unmanaged[Stdcall]<IntPtr, Guid*, IntPtr*, uint, uint, int*, int>)Slot(disp, 5);
            int hr = gidn(disp, &iidNull, &s, 1, 0, &dispid);
            id = dispid;
            return hr;
        }
        finally { Marshal.FreeHGlobal(s); }
    }

    // DISPPARAMS: rgvarg, rgdispidNamedArgs, cArgs, cNamedArgs
    [StructLayout(LayoutKind.Sequential)]
    struct DISPPARAMS { public IntPtr rgvarg, rgdispidNamedArgs; public uint cArgs, cNamedArgs; }

    static string? DispGet(IntPtr disp, string name, out IntPtr result)
    {
        result = 0;
        int hr = DispId(disp, name, out int id);
        if (hr < 0) return $"{name}: GetIDsOfNames 0x{hr:X8}";
        var iidNull = Guid.Empty;
        var dp = new DISPPARAMS();
        byte* v = stackalloc byte[24]; new Span<byte>(v, 24).Clear();
        var inv = (delegate* unmanaged[Stdcall]<IntPtr, int, Guid*, uint, ushort, DISPPARAMS*, byte*, IntPtr, IntPtr, int>)Slot(disp, 6);
        hr = inv(disp, id, &iidNull, 0, 2 /* DISPATCH_PROPERTYGET */, &dp, v, 0, 0);
        if (hr < 0) return $"{name}: Invoke 0x{hr:X8}";
        if (*(ushort*)v != 9 /* VT_DISPATCH */) { VariantClear((IntPtr)v); return $"{name}: unexpected type {*(ushort*)v}"; }
        result = *(IntPtr*)(v + 8); // sahipliği bize geçer; VariantClear çağrılmaz
        return null;
    }

    static string? DispShellExecute(IntPtr app, string file, string args, string dir)
    {
        int hr = DispId(app, "ShellExecute", out int id);
        if (hr < 0) return $"ShellExecute: GetIDsOfNames 0x{hr:X8} (IShellDispatch2 missing)";
        // Argümanlar ters sırada: vShow, vOperation, vDir, vArgs, File
        const int n = 5;
        byte* vars = stackalloc byte[24 * n]; new Span<byte>(vars, 24 * n).Clear();
        var bstrs = new IntPtr[] { SysAllocString("open"), SysAllocString(dir), SysAllocString(args), SysAllocString(file) };
        try
        {
            *(ushort*)(vars + 0) = 3; *(int*)(vars + 8) = 1;                          // vShow = SW_SHOWNORMAL
            for (int i = 0; i < 4; i++) { *(ushort*)(vars + 24 * (i + 1)) = 8; *(IntPtr*)(vars + 24 * (i + 1) + 8) = bstrs[i]; } // VT_BSTR
            var dp = new DISPPARAMS { rgvarg = (IntPtr)vars, cArgs = n };
            var iidNull = Guid.Empty;
            var inv = (delegate* unmanaged[Stdcall]<IntPtr, int, Guid*, uint, ushort, DISPPARAMS*, byte*, IntPtr, IntPtr, int>)Slot(app, 6);
            hr = inv(app, id, &iidNull, 0, 1 /* DISPATCH_METHOD */, &dp, null, 0, 0);
            return hr < 0 ? $"ShellExecute: Invoke 0x{hr:X8}" : null;
        }
        finally { foreach (var b in bstrs) SysFreeString(b); }
    }
}
