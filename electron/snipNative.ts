/**
 * Persistent native screenshot helper (Windows).
 *
 * One long-lived hidden PowerShell process compiles a small C# class once, then serves
 * line-delimited JSON requests over stdin/stdout:
 *   - capture : GDI BitBlt of a physical screen rect -> raw RGBA file + visible window rects (one round trip)
 *   - windows : visible top-level window rects (physical px, DWM extended frame bounds, Z-order front-to-back)
 *   - ocr     : Windows.Media.Ocr (built-in, offline) on a PNG file
 *
 * Electron's desktopCapturer needs 300-800ms on large/ultrawide displays; BitBlt needs ~30-60ms.
 */
import { spawn, ChildProcessWithoutNullStreams } from 'node:child_process';
import * as fsSync from 'node:fs';
import * as path from 'node:path';

const PS_SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = New-Object System.Text.UTF8Encoding($false)
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)

Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;

public static class SuijiSnipNative {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  [StructLayout(LayoutKind.Sequential)] public struct MARGINS { public int cxLeftWidth, cxRightWidth, cyTopHeight, cyBottomHeight; }
  [StructLayout(LayoutKind.Sequential)] public struct ACCENT_POLICY {
    public int AccentState; public int AccentFlags; public uint GradientColor; public int AnimationId;
  }
  [StructLayout(LayoutKind.Sequential)] public struct WINCOMPATTRDATA {
    public int Attribute; public IntPtr Data; public int SizeOfData;
  }
  [StructLayout(LayoutKind.Sequential)] public struct BITMAPINFOHEADER {
    public int biSize; public int biWidth; public int biHeight; public short biPlanes; public short biBitCount;
    public int biCompression; public int biSizeImage; public int biXPelsPerMeter; public int biYPelsPerMeter;
    public int biClrUsed; public int biClrImportant;
  }
  public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

  [DllImport("user32.dll")] static extern IntPtr SetProcessDpiAwarenessContext(IntPtr v);
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] static extern IntPtr GetDC(IntPtr h);
  [DllImport("user32.dll")] static extern int ReleaseDC(IntPtr h, IntPtr dc);
  [DllImport("gdi32.dll")] static extern IntPtr CreateCompatibleDC(IntPtr dc);
  [DllImport("gdi32.dll")] static extern bool DeleteDC(IntPtr dc);
  [DllImport("gdi32.dll")] static extern IntPtr SelectObject(IntPtr dc, IntPtr o);
  [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr o);
  [DllImport("gdi32.dll")] static extern bool BitBlt(IntPtr d, int x, int y, int w, int h, IntPtr s, int sx, int sy, int rop);
  [DllImport("gdi32.dll")] static extern IntPtr CreateDIBSection(IntPtr dc, ref BITMAPINFOHEADER bi, uint usage, out IntPtr bits, IntPtr sec, uint off);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumWindowsProc f, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] static extern int SetWindowLong(IntPtr h, int i, int v);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr ins, int x, int y, int cx, int cy, uint flags);
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint msg, IntPtr wParam, IntPtr lParam);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowTextLength(IntPtr h);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int cb);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out RECT v, int cb);
  [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h, int a, ref int v, int cb);
  [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h, int a, ref uint v, int cb);
  [DllImport("dwmapi.dll")] static extern int DwmExtendFrameIntoClientArea(IntPtr h, ref MARGINS m);
  [DllImport("user32.dll")] static extern int SetWindowCompositionAttribute(IntPtr h, ref WINCOMPATTRDATA data);

  public static void ClearLayered(long hwndVal) {
    IntPtr h = new IntPtr(hwndVal);
    try {
      int ex = GetWindowLong(h, -20);
      if ((ex & 0x00080000) != 0) {
        SetWindowLong(h, -20, ex & ~0x00080000);
        SetWindowPos(h, IntPtr.Zero, 0, 0, 0, 0, 0x0037u);
      }
    } catch {}
  }

  public static void KeepNcActive(long hwndVal) {
    IntPtr h = new IntPtr(hwndVal);
    try {
      // WM_NCACTIVATE (0x0086) with wParam = TRUE keeps Win11 DWM System Acrylic active
      // even when unfocused, WITHOUT stealing keyboard focus from other apps (same effect as WinUI 3 IsInputActive=true)!
      PostMessage(h, 0x0086u, new IntPtr(1), IntPtr.Zero);
    } catch {}
  }

  public static void SetWindowChrome(long hwndVal, uint borderColor, bool isDark) {
    IntPtr h = new IntPtr(hwndVal);
    try { int dark = isDark ? 1 : 0; DwmSetWindowAttribute(h, 20, ref dark, 4); } catch {}
    try { int corner = 2; DwmSetWindowAttribute(h, 33, ref corner, 4); } catch {}
    try { uint bc = borderColor; DwmSetWindowAttribute(h, 34, ref bc, 4); } catch {}
  }

  public static void SetUnfocusedGlass(long hwndVal, bool enableWca, uint abgr, int restoreBackdropType, uint borderColor, bool isDark) {
    IntPtr h = new IntPtr(hwndVal);
    if (enableWca) ClearLayered(hwndVal);
    SetWindowChrome(hwndVal, borderColor, isDark);
    ACCENT_POLICY accent = new ACCENT_POLICY();
    if (enableWca) {
      // Must set DWMSBT_AUTO (0), NOT DWMSBT_NONE (1)! On Win11 24H2 (26200), DWMSBT_NONE blocks WCA Acrylic blur.
      try { int autoBd = 0; DwmSetWindowAttribute(h, 38, ref autoBd, 4); } catch {}
      try {
        MARGINS m = new MARGINS { cxLeftWidth = -1, cxRightWidth = -1, cyTopHeight = -1, cyBottomHeight = -1 };
        DwmExtendFrameIntoClientArea(h, ref m);
      } catch {}
      accent.AccentState = 4; // ACCENT_ENABLE_ACRYLICBLURBEHIND (stays blurred even when unfocused!)
      accent.AccentFlags = 2;
      accent.GradientColor = abgr;
      accent.AnimationId = 0;
    } else {
      accent.AccentState = 0; // ACCENT_DISABLED
      accent.AccentFlags = 0;
      accent.GradientColor = 0u;
      accent.AnimationId = 0;
    }
    int sz = Marshal.SizeOf(accent);
    IntPtr ptr = Marshal.AllocHGlobal(sz);
    try {
      Marshal.StructureToPtr(accent, ptr, false);
      WINCOMPATTRDATA data = new WINCOMPATTRDATA();
      data.Attribute = 19; // WCA_ACCENT_POLICY
      data.Data = ptr;
      data.SizeOfData = sz;
      SetWindowCompositionAttribute(h, ref data);
    } finally {
      Marshal.FreeHGlobal(ptr);
    }
    if (!enableWca) {
      try { int bd = restoreBackdropType; DwmSetWindowAttribute(h, 38, ref bd, 4); } catch {}
    }
  }

  public static void SetAcrylic(long hwndVal, bool enable, uint abgr) {
    IntPtr h = new IntPtr(hwndVal);
    if (enable) ClearLayered(hwndVal);
    // Keep Win11 rounded corners (DWMWA_WINDOW_CORNER_PREFERENCE = 33, DWMWCP_ROUND = 2)
    try { int corner = 2; DwmSetWindowAttribute(h, 33, ref corner, 4); } catch {}
    if (enable) {
      // Must set DWMSBT_AUTO (0), NOT DWMSBT_NONE (1), so Win11 24H2 allows WCA Acrylic blur!
      try { int autoBd = 0; DwmSetWindowAttribute(h, 38, ref autoBd, 4); } catch {}
      try {
        MARGINS m = new MARGINS { cxLeftWidth = -1, cxRightWidth = -1, cyTopHeight = -1, cyBottomHeight = -1 };
        DwmExtendFrameIntoClientArea(h, ref m);
      } catch {}
    }
    ACCENT_POLICY accent = new ACCENT_POLICY();
    accent.AccentState = enable ? 4 : 0;
    accent.AccentFlags = enable ? 2 : 0;
    accent.GradientColor = enable ? abgr : 0u;
    int sz = Marshal.SizeOf(accent);
    IntPtr ptr = Marshal.AllocHGlobal(sz);
    try {
      Marshal.StructureToPtr(accent, ptr, false);
      WINCOMPATTRDATA data = new WINCOMPATTRDATA();
      data.Attribute = 19; // WCA_ACCENT_POLICY
      data.Data = ptr;
      data.SizeOfData = sz;
      SetWindowCompositionAttribute(h, ref data);
    } finally {
      Marshal.FreeHGlobal(ptr);
    }
  }

  public static void Init() {
    try { SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch { try { SetProcessDPIAware(); } catch {} }
  }

  public static string Capture(int x, int y, int w, int h, string path) {
    IntPtr screenDc = GetDC(IntPtr.Zero);
    IntPtr memDc = CreateCompatibleDC(screenDc);
    BITMAPINFOHEADER bi = new BITMAPINFOHEADER();
    bi.biSize = 40; bi.biWidth = w; bi.biHeight = -h; bi.biPlanes = 1; bi.biBitCount = 32; bi.biCompression = 0;
    IntPtr bits;
    IntPtr dib = CreateDIBSection(screenDc, ref bi, 0, out bits, IntPtr.Zero, 0);
    IntPtr old = SelectObject(memDc, dib);
    // SRCCOPY | CAPTUREBLT (include layered windows such as pinned images / tooltips)
    BitBlt(memDc, 0, 0, w, h, screenDc, x, y, 0x00CC0020 | 0x40000000);
    int len = w * h * 4;
    byte[] buf = new byte[len];
    Marshal.Copy(bits, buf, 0, len);
    SelectObject(memDc, old);
    DeleteObject(dib);
    DeleteDC(memDc);
    ReleaseDC(IntPtr.Zero, screenDc);
    // BGRA -> RGBA, force opaque, so the renderer can putImageData directly
    for (int i = 0; i < len; i += 4) { byte b = buf[i]; buf[i] = buf[i + 2]; buf[i + 2] = b; buf[i + 3] = 255; }
    File.WriteAllBytes(path, buf);
    return ListWindows();
  }

  public static string ListWindows() {
    StringBuilder sb = new StringBuilder();
    EnumWindows(delegate (IntPtr hWnd, IntPtr l) {
      if (!IsWindowVisible(hWnd) || IsIconic(hWnd)) return true;
      int cloaked = 0;
      DwmGetWindowAttribute(hWnd, 14, out cloaked, 4);
      if (cloaked != 0) return true;
      int ex = GetWindowLong(hWnd, -20);
      if ((ex & 0x00000020) != 0) return true; // WS_EX_TRANSPARENT (click-through overlays)
      StringBuilder cls = new StringBuilder(64);
      GetClassName(hWnd, cls, 64);
      string c = cls.ToString();
      if (c == "Progman" || c == "WorkerW" || c == "Shell_TrayWnd" || c == "Shell_SecondaryTrayWnd" ||
          c == "Windows.UI.Core.CoreWindow" || c == "SuijiSnipOverlay") return true;
      RECT r;
      if (DwmGetWindowAttribute(hWnd, 9, out r, 16) != 0) GetWindowRect(hWnd, out r);
      int ww = r.Right - r.Left, hh = r.Bottom - r.Top;
      if (ww >= 24 && hh >= 24) {
        if (sb.Length > 0) sb.Append(';');
        sb.Append(r.Left).Append(',').Append(r.Top).Append(',').Append(ww).Append(',').Append(hh);
      }
      return true;
    }, IntPtr.Zero);
    return sb.ToString();
  }
}
"@

[SuijiSnipNative]::Init()

$script:ocrReady = $false
function Initialize-SuijiOcr {
  if ($script:ocrReady) { return }
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  $null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
  $null = [Windows.Storage.Streams.IRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime]
  $null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics, ContentType = WindowsRuntime]
  $null = [Windows.Graphics.Imaging.SoftwareBitmap, Windows.Graphics, ContentType = WindowsRuntime]
  $null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
  $null = [Windows.Globalization.Language, Windows.Globalization, ContentType = WindowsRuntime]
  $script:asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
      $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation` + '`' + String.raw`1'
    })[0]
  $script:ocrReady = $true
}
function Wait-SuijiOp($op, [Type]$type) {
  $task = $script:asTask.MakeGenericMethod($type).Invoke($null, @($op))
  $null = $task.Wait(-1)
  return $task.Result
}
function Invoke-SuijiOcr([string]$imgPath, [string]$langTag) {
  Initialize-SuijiOcr
  $file = Wait-SuijiOp ([Windows.Storage.StorageFile]::GetFileFromPathAsync($imgPath)) ([Windows.Storage.StorageFile])
  $stream = Wait-SuijiOp ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
  try {
    $decoder = Wait-SuijiOp ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
    $bmp = Wait-SuijiOp ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
    $engine = $null
    $tags = @()
    if ($langTag) { $tags += $langTag }
    $tags += @('zh-Hans-CN', 'zh-CN', 'zh-Hans', 'zh-Hant-TW', 'en-US')
    foreach ($t in $tags) {
      try {
        $lang = New-Object Windows.Globalization.Language $t
        if ([Windows.Media.Ocr.OcrEngine]::IsLanguageSupported($lang)) { $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($lang); if ($engine) { break } }
      } catch {}
    }
    if ($null -eq $engine) { $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages() }
    if ($null -eq $engine) { throw 'NO_OCR_LANG' }
    $result = Wait-SuijiOp ($engine.RecognizeAsync($bmp)) ([Windows.Media.Ocr.OcrResult])
    $lines = New-Object System.Collections.Generic.List[string]
    foreach ($ln in $result.Lines) { $lines.Add($ln.Text) }
    return @{ text = ($lines -join "` + '`' + String.raw`n"); lang = $engine.RecognizerLanguage.LanguageTag }
  } finally {
    $stream.Dispose()
  }
}

function Write-SuijiOut($obj) {
  [Console]::Out.WriteLine(($obj | ConvertTo-Json -Compress -Depth 4))
  [Console]::Out.Flush()
}

Write-SuijiOut @{ id = 0; ok = $true; ready = $true }

while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  if (-not $line.Trim()) { continue }
  $req = $null
  try {
    $req = $line | ConvertFrom-Json
    switch ($req.cmd) {
      'capture' {
        $wins = [SuijiSnipNative]::Capture([int]$req.x, [int]$req.y, [int]$req.w, [int]$req.h, [string]$req.path)
        Write-SuijiOut @{ id = $req.id; ok = $true; windows = $wins }
      }
      'windows' { Write-SuijiOut @{ id = $req.id; ok = $true; windows = [SuijiSnipNative]::ListWindows() } }
      'ocr' {
        $r = Invoke-SuijiOcr ([string]$req.path) ([string]$req.lang)
        Write-SuijiOut @{ id = $req.id; ok = $true; text = $r.text; lang = $r.lang }
      }
      'acrylic' {
        [SuijiSnipNative]::SetAcrylic([long]$req.hwnd, [bool]$req.enable, [uint32]$req.abgr)
        Write-SuijiOut @{ id = $req.id; ok = $true }
      }
      'clearLayered' {
        [SuijiSnipNative]::ClearLayered([long]$req.hwnd)
        Write-SuijiOut @{ id = $req.id; ok = $true }
      }
      'keepNcActive' {
        [SuijiSnipNative]::KeepNcActive([long]$req.hwnd)
        Write-SuijiOut @{ id = $req.id; ok = $true }
      }
      'windowChrome' {
        [SuijiSnipNative]::SetWindowChrome([long]$req.hwnd, [uint32]$req.borderColor, [bool]$req.isDark)
        Write-SuijiOut @{ id = $req.id; ok = $true }
      }
      'unfocusedGlass' {
        [SuijiSnipNative]::SetUnfocusedGlass([long]$req.hwnd, [bool]$req.enableWca, [uint32]$req.abgr, [int]$req.restoreBackdropType, [uint32]$req.borderColor, [bool]$req.isDark)
        Write-SuijiOut @{ id = $req.id; ok = $true }
      }
      'ping' { Write-SuijiOut @{ id = $req.id; ok = $true } }
      default { Write-SuijiOut @{ id = $req.id; ok = $false; error = 'UNKNOWN_CMD' } }
    }
  } catch {
    $rid = 0
    if ($req -and $req.id) { $rid = $req.id }
    Write-SuijiOut @{ id = $rid; ok = $false; error = $_.Exception.Message }
  }
}
`;

type Pending = { resolve: (v: any) => void; timer: NodeJS.Timeout };

export interface PhysRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export class SnipNativeHelper {
  private proc: ChildProcessWithoutNullStreams | null = null;
  private buffer = '';
  private seq = 1;
  private pending = new Map<number, Pending>();
  private readyPromise: Promise<boolean> | null = null;
  private readyResolve: ((ok: boolean) => void) | null = null;
  private ready = false;
  private scriptPath: string;

  constructor(dataDir: string) {
    this.scriptPath = path.join(dataDir, 'suiji-snip-native.ps1');
  }

  get isSupported(): boolean {
    return process.platform === 'win32';
  }

  get isReady(): boolean {
    return this.ready && Boolean(this.proc);
  }

  /** Start (or reuse) the daemon. Resolves true once the C# helper is compiled and listening. */
  start(): Promise<boolean> {
    if (!this.isSupported) return Promise.resolve(false);
    if (this.readyPromise && this.proc) return this.readyPromise;
    this.readyPromise = new Promise<boolean>((resolve) => {
      this.readyResolve = resolve;
    });
    try {
      // UTF-8 BOM so Windows PowerShell 5.1 reads the script correctly
      fsSync.mkdirSync(path.dirname(this.scriptPath), { recursive: true });
      fsSync.writeFileSync(this.scriptPath, '\ufeff' + PS_SCRIPT, 'utf8');
      const proc = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', this.scriptPath],
        { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }
      );
      this.proc = proc;
      proc.stdout.setEncoding('utf8');
      proc.stdout.on('data', (chunk: string) => this.onData(chunk));
      proc.stderr.on('data', () => {
        /* swallow — errors are reported per request */
      });
      proc.on('exit', () => this.onExit());
      proc.on('error', () => this.onExit());
      setTimeout(() => {
        if (!this.ready) this.readyResolve?.(false);
      }, 15000);
    } catch {
      this.onExit();
    }
    return this.readyPromise;
  }

  private onExit(): void {
    this.ready = false;
    this.proc = null;
    this.readyPromise = null;
    this.readyResolve?.(false);
    this.readyResolve = null;
    for (const [, p] of this.pending) {
      clearTimeout(p.timer);
      p.resolve({ ok: false, error: 'HELPER_EXITED' });
    }
    this.pending.clear();
  }

  private onData(chunk: string): void {
    this.buffer += chunk;
    let idx: number;
    while ((idx = this.buffer.indexOf('\n')) >= 0) {
      const line = this.buffer.slice(0, idx).trim();
      this.buffer = this.buffer.slice(idx + 1);
      if (!line) continue;
      let msg: any;
      try {
        msg = JSON.parse(line);
      } catch {
        continue;
      }
      if (msg.id === 0 && msg.ready) {
        this.ready = true;
        this.readyResolve?.(true);
        continue;
      }
      const p = this.pending.get(msg.id);
      if (p) {
        clearTimeout(p.timer);
        this.pending.delete(msg.id);
        p.resolve(msg);
      }
    }
  }

  call(cmd: string, args: Record<string, unknown>, timeoutMs = 3000): Promise<any> {
    if (!this.proc || !this.ready) return Promise.resolve({ ok: false, error: 'HELPER_NOT_READY' });
    const id = this.seq++;
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        resolve({ ok: false, error: 'TIMEOUT' });
      }, timeoutMs);
      this.pending.set(id, { resolve, timer });
      try {
        this.proc!.stdin.write(JSON.stringify({ id, cmd, ...args }) + '\n');
      } catch {
        clearTimeout(timer);
        this.pending.delete(id);
        resolve({ ok: false, error: 'WRITE_FAILED' });
      }
    });
  }

  async setAcrylic(hwnd: number, enable: boolean, abgr: number): Promise<boolean> {
    const ok = await this.start();
    if (!ok) return false;
    const res = await this.call('acrylic', { hwnd, enable, abgr }, 1200);
    return Boolean(res?.ok);
  }

  async clearLayered(hwnd: number): Promise<boolean> {
    const ok = await this.start();
    if (!ok) return false;
    const res = await this.call('clearLayered', { hwnd }, 1200);
    return Boolean(res?.ok);
  }

  async keepNcActive(hwnd: number): Promise<boolean> {
    if (!this.isReady) return false;
    const res = await this.call('keepNcActive', { hwnd }, 500);
    return Boolean(res?.ok);
  }

  async setWindowChrome(hwnd: number, borderColor: number, isDark: boolean): Promise<boolean> {
    const ok = await this.start();
    if (!ok) return false;
    const res = await this.call('windowChrome', { hwnd, borderColor, isDark }, 1200);
    return Boolean(res?.ok);
  }

  async setUnfocusedGlass(
    hwnd: number,
    enableWca: boolean,
    abgr: number,
    restoreBackdropType: number,
    borderColor: number,
    isDark: boolean
  ): Promise<boolean> {
    const ok = await this.start();
    if (!ok) return false;
    const res = await this.call(
      'unfocusedGlass',
      { hwnd, enableWca, abgr, restoreBackdropType, borderColor, isDark },
      1200
    );
    return Boolean(res?.ok);
  }

  stop(): void {
    try {
      this.proc?.stdin.end();
      this.proc?.kill();
    } catch {
      // ignore
    }
    this.proc = null;
    this.ready = false;
  }
}

export function parsePhysRects(raw: unknown): PhysRect[] {
  if (typeof raw !== 'string' || !raw) return [];
  const out: PhysRect[] = [];
  for (const part of raw.split(';')) {
    const n = part.split(',').map(Number);
    if (n.length === 4 && n.every((v) => Number.isFinite(v))) out.push({ x: n[0], y: n[1], w: n[2], h: n[3] });
  }
  return out;
}

/** Remove the spaces Windows OCR inserts between CJK characters. */
export function tidyOcrText(text: string): string {
  const cjk = '\\u2E80-\\u9FFF\\uF900-\\uFAFF\\uFF00-\\uFFEF\\u3000-\\u303F';
  return text
    .replace(new RegExp(`([${cjk}])[ \\t]+(?=[${cjk}])`, 'g'), '$1')
    .replace(new RegExp(`([${cjk}])[ \\t]+(?=[A-Za-z0-9])`, 'g'), '$1 ')
    .trim();
}
