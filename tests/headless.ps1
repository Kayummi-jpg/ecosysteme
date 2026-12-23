# Pilote un Edge headless jetable : profil temporaire, donc jamais les vraies sauvegardes.
# Rien à installer. Utilisé par lancer.ps1 ; se charge avec « . .\headless.ps1 ».
$ErrorActionPreference = 'Stop'
function Start-Site([string]$Script, [int]$Port) {
  $p = Start-Process powershell -WindowStyle Hidden -PassThru -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$Script`"", '-Port', $Port)
  foreach ($i in 1..60) { try { $c = New-Object Net.Sockets.TcpClient('localhost', $Port); $c.Close(); return $p } catch { Start-Sleep -Milliseconds 250 } }
  Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue; throw "Serveur absent sur le port $Port"
}
function Start-Edge {
  $exe = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Google\Chrome\Application\chrome.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
  if (-not $exe) { throw 'Ni Edge ni Chrome' }
  $dir = Join-Path ([IO.Path]::GetTempPath()) ('eco-test-' + [Guid]::NewGuid().ToString('N'))
  $a = @('--headless=new', '--remote-debugging-port=0', "--user-data-dir=`"$dir`"", '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync', '--disable-background-networking', '--mute-audio', '--window-size=1280,900', 'about:blank')
  $p = Start-Process $exe -PassThru -ArgumentList $a
  $f = Join-Path $dir 'DevToolsActivePort'; foreach ($i in 1..120) { if ((Test-Path $f) -and @(Get-Content $f).Count -ge 2) { break }; Start-Sleep -Milliseconds 250 }
  if (-not (Test-Path $f)) { throw 'Edge ne répond pas' }
  @{ Process = $p; Port = [int](Get-Content $f)[0]; Dir = $dir }
}
function Stop-Edge($Edge) {
  # Seulement les processus lancés avec CE profil temporaire
  $id = Split-Path $Edge.Dir -Leaf
  Get-CimInstance Win32_Process -Filter "Name='msedge.exe' OR Name='chrome.exe'" | Where-Object { $_.CommandLine -like "*$id*" } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Start-Sleep -Milliseconds 700
  if ($id -like 'eco-test-*') { Remove-Item -LiteralPath $Edge.Dir -Recurse -Force -ErrorAction SilentlyContinue }
}
function Open-Page($Edge) {
  $t = Invoke-RestMethod -Method Put "http://127.0.0.1:$($Edge.Port)/json/new?about:blank"
  $ws = New-Object Net.WebSockets.ClientWebSocket; $ws.Options.KeepAliveInterval = [TimeSpan]::FromSeconds(20)
  $ws.ConnectAsync([Uri]$t.webSocketDebuggerUrl, [Threading.CancellationToken]::None).Wait()
  $page = @{ Ws = $ws; Id = 0; Errors = New-Object Collections.ArrayList; Edge = $Edge; Target = $t.id }
  foreach ($m in 'Runtime.enable', 'Page.enable', 'Log.enable') { [void](Send-Cdp $page $m) }
  $page
}
function Close-Page($Page) { try { $Page.Ws.Dispose(); [void](Invoke-RestMethod "http://127.0.0.1:$($Page.Edge.Port)/json/close/$($Page.Target)") } catch { } }
function Send-Cdp($Page, [string]$Method, $Params = @{}, [int]$TimeoutSec = 120) {
  $id = ++$Page.Id
  $b = [Text.Encoding]::UTF8.GetBytes((@{ id = $id; method = $Method; params = $Params } | ConvertTo-Json -Depth 12 -Compress))
  $Page.Ws.SendAsync((New-Object ArraySegment[byte] (, $b)), 'Text', $true, [Threading.CancellationToken]::None).Wait()
  $end = (Get-Date).AddSeconds($TimeoutSec); $buf = New-Object byte[] 262144
  while ($true) {
    $ms = New-Object IO.MemoryStream
    do {
      $task = $Page.Ws.ReceiveAsync((New-Object ArraySegment[byte] (, $buf)), [Threading.CancellationToken]::None)
      $left = [int]($end - (Get-Date)).TotalMilliseconds; if ($left -le 0 -or -not $task.Wait($left)) { throw "Pas de réponse à $Method en $TimeoutSec s" }
      $ms.Write($buf, 0, $task.Result.Count)
    } while (-not $task.Result.EndOfMessage)
    $m = [Text.Encoding]::UTF8.GetString($ms.ToArray()) | ConvertFrom-Json
    if ($m.method -eq 'Runtime.exceptionThrown') { $d = $m.params.exceptionDetails; [void]$Page.Errors.Add("exception : $($d.text) $($d.exception.description)") }
    elseif ($m.method -eq 'Runtime.consoleAPICalled' -and $m.params.type -eq 'error') { [void]$Page.Errors.Add('console : ' + (($m.params.args | ForEach-Object { if ($_.value) { $_.value } else { $_.description } }) -join ' ')) }
    elseif ($m.method -eq 'Log.entryAdded' -and $m.params.entry.level -eq 'error') { [void]$Page.Errors.Add("journal : $($m.params.entry.text) $($m.params.entry.url)") }
    elseif ($m.method -eq 'Page.javascriptDialogOpening') { $n = ++$Page.Id; $x = [Text.Encoding]::UTF8.GetBytes("{`"id`":$n,`"method`":`"Page.handleJavaScriptDialog`",`"params`":{`"accept`":true}}"); $Page.Ws.SendAsync((New-Object ArraySegment[byte] (, $x)), 'Text', $true, [Threading.CancellationToken]::None).Wait() }
    if ($m.id -eq $id) { if ($m.error) { throw "$Method : $($m.error.message)" }; return $m.result }
  }
}
# Évalue une expression (await permis) et rend sa valeur
function Invoke-Js($Page, [string]$Code, [int]$TimeoutSec = 120) {
  $r = Send-Cdp $Page 'Runtime.evaluate' @{ expression = $Code; awaitPromise = $true; returnByValue = $true; replMode = $true; userGesture = $true } $TimeoutSec
  if ($r.exceptionDetails) { throw "JS : $($r.exceptionDetails.text) $($r.exceptionDetails.exception.description)" }
  $r.result.value
}
function Set-Size($Page, [int]$W, [int]$H) { [void](Send-Cdp $Page 'Emulation.setDeviceMetricsOverride' @{ width = $W; height = $H; deviceScaleFactor = 1; mobile = ($W -lt 700) }) }
function Open-Url($Page, [string]$Url) {
  [void](Send-Cdp $Page 'Page.navigate' @{ url = $Url })
  foreach ($i in 1..200) { try { if (Invoke-Js $Page "document.readyState === 'complete' && location.href !== 'about:blank'") { return } } catch { }; Start-Sleep -Milliseconds 100 }
}
function Save-Shot($Page, [string]$File) { $r = Send-Cdp $Page 'Page.captureScreenshot' @{ format = 'png' }; [IO.File]::WriteAllBytes($File, [Convert]::FromBase64String($r.data)) }
