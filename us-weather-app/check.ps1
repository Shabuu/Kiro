# Syntax check: runs `node --check` on every .js file in this folder.
# A file passes only with exit code 0 and empty stderr. Source files are never modified.
$root = $PSScriptRoot
$failed = 0

$files = @(Get-ChildItem -Path $root -Filter *.js -Recurse -File | Sort-Object FullName)

foreach ($file in $files) {
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = 'node'
    $psi.Arguments = '--check "' + $file.FullName + '"'
    $psi.UseShellExecute = $false
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.CreateNoWindow = $true

    try {
        $proc = [System.Diagnostics.Process]::Start($psi)
        $stdoutTask = $proc.StandardOutput.ReadToEndAsync()
        $stderr = $proc.StandardError.ReadToEnd()
        $proc.WaitForExit()
        $exitCode = $proc.ExitCode
    } catch {
        Write-Host "FAIL $($file.Name): could not run node ($($_.Exception.Message))"
        $failed++
        continue
    }

    if ($exitCode -eq 0 -and [string]::IsNullOrWhiteSpace($stderr)) {
        Write-Host "PASS $($file.Name)"
    } else {
        $failed++
        $line = $null
        $first = ($stderr -split "\r?\n" | Where-Object { $_ -match '\S' } | Select-Object -First 1)
        if ($first -and $first -match ':(\d+)\s*$') {
            $line = $Matches[1]
        }
        if ($line) {
            Write-Host "FAIL $($file.Name): syntax error at line $line"
        } else {
            Write-Host "FAIL $($file.Name): syntax error (line number not found)"
        }
        if ($stderr) { Write-Host $stderr }
    }
}

if ($failed -gt 0) {
    Write-Host "$failed of $($files.Count) file(s) failed."
    exit 1
}
Write-Host "All $($files.Count) file(s) passed."
exit 0
