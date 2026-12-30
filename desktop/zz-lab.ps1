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
    $x = [int]$a; $y = [int]$b; $dx = [int]$c; $dy = [int]$d
    [void][U]::SetCursorPos($x, $y); Start-Sleep -Milliseconds 200
    [U]::mouse_event(2, 0, 0, 0, $z); Start-Sleep -Milliseconds 120
    for ($i = 1; $i -le 24; $i++) {
      [void][U]::SetCursorPos($x + [int]($dx * $i / 24), $y + [int]($dy * $i / 24)); Start-Sleep -Milliseconds 16
      if ($i -eq 16 -and $e) { Shot $e }
    }
    Start-Sleep -Milliseconds 120; [U]::mouse_event(4, 0, 0, 0, $z)
  }
  'dbl' {
    [void][U]::SetCursorPos([int]$a, [int]$b); Start-Sleep -Milliseconds 200
    for ($i = 0; $i -lt 2; $i++) { [U]::mouse_event(2, 0, 0, 0, $z); [U]::mouse_event(4, 0, 0, 0, $z); Start-Sleep -Milliseconds 80 }
  }
  'snap' { Key 0x5B 0; Key ([int]$a) 1; Key ([int]$a) 3; Key 0x5B 2 }
  'dpi' { [U]::SystemParametersInfo(0x009F, [int]$a, [IntPtr]::Zero, 1) }
  'size' { Set-DisplayResolution -Width ([int]$a) -Height ([int]$b) -Force }
}
[System.Windows.Forms.Screen]::PrimaryScreen.Bounds.ToString()
