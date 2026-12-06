$root = $PSScriptRoot
$prefix = 'http://localhost:8080/'
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($prefix)

try {
    $listener.Start()
} catch {
    Write-Error "Cannot start server on port 8080: $($_.Exception.Message)"
    exit 1
}

Write-Host "Serving on $prefix"

$sep = [System.IO.Path]::DirectorySeparatorChar
$rootPrefix = $root.TrimEnd('\', '/') + $sep

while ($listener.IsListening) {
    $context = $null
    try {
        $context = $listener.GetContext()
        $response = $context.Response
        $path = $context.Request.Url.AbsolutePath
        if ($path -eq '/') { $path = '/index.html' }

        $relative = [System.Uri]::UnescapeDataString($path).TrimStart('/', '\')
        $full = [System.IO.Path]::GetFullPath((Join-Path $root $relative))

        if ($full.StartsWith($rootPrefix, [System.StringComparison]::OrdinalIgnoreCase) -and
            [System.IO.File]::Exists($full)) {
            switch ([System.IO.Path]::GetExtension($full).ToLowerInvariant()) {
                '.html' { $type = 'text/html' }
                '.js'   { $type = 'application/javascript' }
                '.css'  { $type = 'text/css' }
                default { $type = 'application/octet-stream' }
            }
            $bytes = [System.IO.File]::ReadAllBytes($full)
            $response.StatusCode = 200
            $response.ContentType = $type
            $response.ContentLength64 = $bytes.Length
            $response.OutputStream.Write($bytes, 0, $bytes.Length)
        } else {
            $response.StatusCode = 404
        }
        $response.Close()
    } catch {
        try {
            if ($context) {
                $context.Response.StatusCode = 404
                $context.Response.Close()
            }
        } catch { }
    }
}
