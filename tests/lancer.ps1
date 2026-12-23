# Lance les tests de l'Écosystème dans un Edge headless jetable (jamais vos données). Rien à installer.
#   powershell -ExecutionPolicy Bypass -File tests\lancer.ps1
#   powershell -ExecutionPolicy Bypass -File tests\lancer.ps1 -Suites calculs -Groupe SM-2
# Pour aller plus vite, lancez chaque suite dans sa fenêtre avec un -Port différent.
# Code de sortie : nombre de suites en échec.
param([string[]]$Suites = @('calculs', 'contenus', 'interface', 'vocabulaire', 'agenda', 'robustesse'), [int]$Port = 8597, [int]$MaxMinutes = 15, [string]$Groupe = "", [int]$Graine = 11)
. (Join-Path $PSScriptRoot 'headless.ps1')
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$Suites = $Suites | ForEach-Object { $_ -split ',' }
$probe = "window.__tests && __tests.done ? JSON.stringify({ ok: __tests.pass, ko: __tests.fail.length, details: __tests.fail }) : ''"
$site = $null; $bad = 0; $total = 0
try {
  $site = Start-Site (Join-Path $PSScriptRoot 'serveur.ps1') $Port
  foreach ($s in $Suites) {
    # Un profil neuf par suite : aucune ne voit les données d'une autre
    $edge = Start-Edge
    try {
      $r = ''; foreach ($try in 1, 2) { # un onglet qui tombe (mémoire) est signalé, puis la suite est relancée une fois
        try {
          $t = Get-Date; $page = Open-Page $edge; Set-Size $page 1280 900
          Open-Url $page "http://localhost:$Port/tests/$s.html?jetable=1&graine=$Graine&groupe=$([Uri]::EscapeDataString($Groupe))"
          while (-not $r -and ((Get-Date) - $t).TotalMinutes -lt $MaxMinutes) { Start-Sleep -Milliseconds 500; $r = Invoke-Js $page $probe }; break
        } catch { $r = ''; Write-Output "[coupure] $s : $($_.Exception.InnerException.Message) $($_.Exception.Message)"; Stop-Edge $edge; $edge = Start-Edge }
      }
      $sec = [int]((Get-Date) - $t).TotalSeconds
      if (-not $r) { $bad++; Write-Output "ECHEC $s : pas terminé en $MaxMinutes min"; $page.Errors | Select-Object -First 10 | ForEach-Object { Write-Output "    $_" }; continue }
      $o = $r | ConvertFrom-Json; $total += $o.ok + $o.ko
      $con = @($page.Errors | Where-Object { $_ -notlike '*favicon.ico*' } | Select-Object -Unique -First 10)
      if ($o.ko -or -not $o.ok) { $bad++ }
      Write-Output ('{0} {1} : {2} réussis, {3} échecs, {4} s' -f $(if ($o.ko -or -not $o.ok) { 'ECHEC' } else { 'OK   ' }), $s, $o.ok, $o.ko, $sec)
      $o.details | ForEach-Object { Write-Output "    $_" }; $con | ForEach-Object { Write-Output "    [console] $_" }
    } finally { Stop-Edge $edge }
  }
  Write-Output "Total : $total tests, $bad suite(s) en échec"
} finally { if ($site) { Stop-Process -Id $site.Id -Force -ErrorAction SilentlyContinue } }
exit $bad
