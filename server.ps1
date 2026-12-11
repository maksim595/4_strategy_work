param(
    [int]$Port = 8084,
    [string]$Root = ".",
    [string]$DefaultFile = "multi_bot_027.html",
    [switch]$Quiet
)

$ErrorActionPreference = 'Stop'
# Убрать \ в конце и кавычки
$Root = $Root.Trim().TrimEnd('\').Trim('"')
$rootPath = (Resolve-Path $Root).Path
Write-Host "Root: $rootPath"

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()

Write-Host "Server started: http://localhost:$Port/"
Write-Host "Default file: $DefaultFile"
Write-Host "Stop: Ctrl+C or bot_stop_powershell.bat"
if ($Quiet) { Write-Host "Quiet mode: routine 200 logs suppressed (404/502 errors still shown)" }
Write-Host ""

try {
    while ($listener.IsListening) {
        $ctx = $listener.GetContext()
        $req = $ctx.Request
        $res = $ctx.Response
        $path = $req.Url.LocalPath.TrimStart('/')
        if ([string]::IsNullOrEmpty($path)) { $path = $DefaultFile }

        # Пункт 29: прокси на Yahoo Finance (same-origin для страницы, CORS не участвует)
        if ($path -like 'yahoo/*') {
            $target = 'https://query1.finance.yahoo.com/' + $path.Substring(6)
            if ($req.Url.Query) { $target += $req.Url.Query }
            try {
                $wr = Invoke-WebRequest -UseBasicParsing -Uri $target -Headers @{ 'User-Agent' = 'Mozilla/5.0' } -TimeoutSec 30
                $bytes = $wr.Content
                if ($bytes -is [string]) { $bytes = [System.Text.Encoding]::UTF8.GetBytes($bytes) }
                $res.ContentType = 'application/json; charset=utf-8'
                $res.ContentLength64 = $bytes.Length
                $res.OutputStream.Write($bytes, 0, $bytes.Length)
                if (-not $Quiet) { Write-Host "200 PROXY /$path" }
            } catch {
                $res.StatusCode = 502
                $msg = [System.Text.Encoding]::UTF8.GetBytes('502 Yahoo proxy error: ' + $_.Exception.Message)
                $res.ContentLength64 = $msg.Length
                $res.OutputStream.Write($msg, 0, $msg.Length)
                Write-Host "502 PROXY /$path"
            }
            $res.Close()
            continue
        }

        $fullPath = Join-Path $rootPath $path
        if (Test-Path $fullPath -PathType Leaf) {
            $ext = [System.IO.Path]::GetExtension($fullPath).ToLower()
            $mime = switch ($ext) {
                '.html' { 'text/html; charset=utf-8' }
                '.htm'  { 'text/html; charset=utf-8' }
                '.js'   { 'application/javascript; charset=utf-8' }
                '.json' { 'application/json; charset=utf-8' }
                '.css'  { 'text/css; charset=utf-8' }
                '.png'  { 'image/png' }
                '.jpg'  { 'image/jpeg' }
                '.svg'  { 'image/svg+xml' }
                default { 'application/octet-stream' }
            }
            $res.ContentType = $mime
            $bytes = [System.IO.File]::ReadAllBytes($fullPath)
            $res.ContentLength64 = $bytes.Length
            $res.OutputStream.Write($bytes, 0, $bytes.Length)
            if (-not $Quiet) { Write-Host "200 $($req.HttpMethod) /$path" }
        } else {
            $res.StatusCode = 404
            $msg = [System.Text.Encoding]::UTF8.GetBytes('404 Not Found')
            $res.ContentLength64 = $msg.Length
            $res.OutputStream.Write($msg, 0, $msg.Length)
            Write-Host "404 $($req.HttpMethod) /$path"
        }
        $res.Close()
    }
} finally {
    if ($listener.IsListening) { $listener.Stop() }
    $listener.Close()
    Write-Host "Server stopped."
}