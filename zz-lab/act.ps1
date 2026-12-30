param([string]$do, [string]$a, [string]$b, [string]$c, [string]$d, [string]$e)
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type @'
using System; using System.Runtime.InteropServices;
public static class U {
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, int dx, int dy, uint d, UIntPtr e);
  [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint f, UIntPtr e);
  [DllImport("user32.dll")] public static extern bool SystemParametersInfo(uint a, int p, IntPtr v, uint w);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern int GetSystemMetricsForDpi(int i, uint dpi);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindowW(string c, string t);
  [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r);
  public struct R { public int l, t, r, b; }
}
'@
[void][U]::SetProcessDPIAware()
$z = [UIntPtr]::Zero
function Shot($file) {
  $s = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
  $m = New-Object System.Drawing.Bitmap $s.Width, $s.Height
  $g = [System.Drawing.Graphics]::FromImage($m)
  $g.CopyFromScreen(0, 0, 0, 0, $m.Size)
  $m.Save($file, [System.Drawing.Imaging.ImageFormat]::Png)
}
function Key($vk, $f) { [U]::keybd_event([byte]$vk, 0, $f, $z); Start-Sleep -Milliseconds 60 }
switch ($do) {
  'shot' { Shot $a }
  'drag' {
    $x = [int]$a; $y = [int]$b; $dx = [int]($c -replace 'n', '-'); $dy = [int]($d -replace 'n', '-')
    [void][U]::SetCursorPos($x, $y); Start-Sleep -Milliseconds 200
    [U]::mouse_event(2, 0, 0, 0, $z); Start-Sleep -Milliseconds 120
    for ($i = 1; $i -le 24; $i++) {
      [void][U]::SetCursorPos($x + [int]($dx * $i / 24), $y + [int]($dy * $i / 24)); Start-Sleep -Milliseconds 16
      if ($i -eq 16 -and $e) { Shot $e }
    }
    Start-Sleep -Milliseconds 120; [U]::mouse_event(4, 0, 0, 0, $z)
  }
  # Pictures of one part of the screen from the moment the file "shown" is there, for a second and a half, on one sheet.
  'burst' {
    $w = [int]$c; $h = [int]$d; $clock = [Diagnostics.Stopwatch]::StartNew(); $from = -1; $frames = @()
    while ($clock.ElapsedMilliseconds -lt 60000) {
      $now = $clock.ElapsedMilliseconds
      if ($from -lt 0 -and (Test-Path "$e.shown")) { $from = $now }
      $m = New-Object System.Drawing.Bitmap $w, $h; $g = [System.Drawing.Graphics]::FromImage($m); $g.CopyFromScreen([int]$a, [int]$b, 0, 0, $m.Size); $g.Dispose()
      if ($from -lt 0) { $before = $m; Start-Sleep -Milliseconds 15; continue }
      $frames += ,@($now, $m)
      if ($now - $from -gt 1500) { break }
      Start-Sleep -Milliseconds 5
    }
    "$($frames.Count) frames"
    $step = [Math]::Max(1, [Math]::Ceiling($frames.Count / 40)); $frames = @(for ($i = 0; $i -lt $frames.Count; $i += $step) { ,$frames[$i] })
    $sheet = New-Object System.Drawing.Bitmap (8 * ($w / 2 + 4)), ([Math]::Ceiling($frames.Count / 8) * ($h / 2 + 18)); $g = [System.Drawing.Graphics]::FromImage($sheet); $g.Clear([System.Drawing.Color]::Magenta)
    $font = New-Object System.Drawing.Font 'Arial', 9
    for ($i = 0; $i -lt $frames.Count; $i++) { $x = ($i % 8) * ($w / 2 + 4); $y = [Math]::Floor($i / 8) * ($h / 2 + 18); $g.DrawImage($frames[$i][1], [int]$x, [int]($y + 16), [int]($w / 2), [int]($h / 2)); $g.DrawString("$($frames[$i][0] - $from) ms", $font, [System.Drawing.Brushes]::White, [single]$x, [single]$y) }
    $sheet.Save($e, [System.Drawing.Imaging.ImageFormat]::Png)
  }
  'dbl' {
    [void][U]::SetCursorPos([int]$a, [int]$b); Start-Sleep -Milliseconds 200
    for ($i = 0; $i -lt 2; $i++) { [U]::mouse_event(2, 0, 0, 0, $z); [U]::mouse_event(4, 0, 0, 0, $z); Start-Sleep -Milliseconds 80 }
  }
  'snap' { Key 0x5B 0; Key ([int]$a) 1; Key ([int]$a) 3; Key 0x5B 2 }
  'dpi' { [U]::SystemParametersInfo(0x009F, [int]$a, [IntPtr]::Zero, 1) }
  'metrics' { foreach ($dpi in 96, 120, 144, 168, 192, 240) { "$dpi dpi: frame $([U]::GetSystemMetricsForDpi(32, $dpi)) + padding $([U]::GetSystemMetricsForDpi(92, $dpi))" } }
  'window' { $h = [U]::FindWindowW([NullString]::Value, $a); $r = New-Object U+R; [void][U]::GetWindowRect($h, [ref]$r); "{0}: style {1:x8} ex {2:x8} rect {3},{4},{5},{6}" -f $a, [U]::GetWindowLong($h, -16), [U]::GetWindowLong($h, -20), $r.l, $r.t, $r.r, $r.b }
  'full' { [U]::SystemParametersInfo(0x0025, 1, [IntPtr]::Zero, 2) }
  'size' { Set-DisplayResolution -Width ([int]$a) -Height ([int]$b) -Force }
}
[System.Windows.Forms.Screen]::PrimaryScreen.Bounds.ToString()
