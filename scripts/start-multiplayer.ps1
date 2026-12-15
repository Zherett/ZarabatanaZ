$ErrorActionPreference = 'Continue'

$RootDir = Split-Path -Parent $PSScriptRoot
Set-Location $RootDir

$ToolsDir = Join-Path $RootDir '.tools'
$CloudflaredExe = Join-Path $ToolsDir 'cloudflared.exe'
$Port = 3000

Write-Host ''
Write-Host '======================================================' -ForegroundColor Cyan
Write-Host '   ZARABATANAZ - MULTIPLAYER + CLOUDFLARE TUNNEL      ' -ForegroundColor Yellow
Write-Host '======================================================' -ForegroundColor Cyan
Write-Host ''

# 1. Localizar ou baixar cloudflared automaticamente
$cfCmd = Get-Command cloudflared -ErrorAction SilentlyContinue
if ($cfCmd) {
  $CloudflaredExe = $cfCmd.Source
  Write-Host "[OK] cloudflared encontrado: $CloudflaredExe" -ForegroundColor Green
} elseif (Test-Path $CloudflaredExe) {
  Write-Host "[OK] cloudflared local pronto: $CloudflaredExe" -ForegroundColor Green
} else {
  Write-Host '[1/4] Baixando cloudflared oficial da Cloudflare (apenas na primeira vez)...' -ForegroundColor Yellow
  New-Item -ItemType Directory -Force -Path $ToolsDir | Out-Null
  $downloadUrl = 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe'
  try {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -Uri $downloadUrl -OutFile $CloudflaredExe -UseBasicParsing -ErrorAction Stop
    Write-Host '[OK] cloudflared baixado com sucesso!' -ForegroundColor Green
  } catch {
    Write-Host "[ERRO] Falha ao baixar cloudflared: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
  }
}

# 2. Build de producao rapido
Write-Host '[2/4] Atualizando build do jogo (npm run build)...' -ForegroundColor Yellow
cmd /c "npm run build 2>&1"
if ($LASTEXITCODE -ne 0) {
  Write-Host '[ERRO] Falha ao compilar o jogo.' -ForegroundColor Red
  exit 1
}

# 3. Iniciar servidor Multiplayer (Express + WebSocket)
Write-Host "[3/4] Iniciando servidor Multiplayer na porta $Port..." -ForegroundColor Yellow
$serverLogOut = Join-Path $ToolsDir 'server-out.log'
$serverLogErr = Join-Path $ToolsDir 'server-err.log'
New-Item -ItemType Directory -Force -Path $ToolsDir | Out-Null
if (Test-Path $serverLogOut) { Remove-Item $serverLogOut -Force }
if (Test-Path $serverLogErr) { Remove-Item $serverLogErr -Force }

$serverProc = Start-Process -FilePath 'cmd.exe' `
  -ArgumentList '/c', 'npm run start:mp' `
  -WorkingDirectory $RootDir `
  -RedirectStandardOutput $serverLogOut `
  -RedirectStandardError $serverLogErr `
  -NoNewWindow `
  -PassThru

# Aguardar /api/health ficar online
$serverReady = $false
for ($i = 0; $i -lt 30; $i++) {
  Start-Sleep -Milliseconds 500
  if ($serverProc.HasExited) {
    Write-Host '[ERRO] O servidor fechou inesperadamente. Log:' -ForegroundColor Red
    if (Test-Path $serverLogErr) { Get-Content $serverLogErr }
    if (Test-Path $serverLogOut) { Get-Content $serverLogOut }
    exit 1
  }
  try {
    $res = Invoke-RestMethod -Uri "http://127.0.0.1:$Port/api/health" -TimeoutSec 2
    if ($res.ok) {
      $serverReady = $true
      break
    }
  } catch {}
}

if (-not $serverReady) {
  Write-Host '[ERRO] Servidor nao respondeu na porta 3000. Log:' -ForegroundColor Red
  if (Test-Path $serverLogErr) { Get-Content $serverLogErr }
  if (Test-Path $serverLogOut) { Get-Content $serverLogOut }
  try { taskkill /PID $serverProc.Id /T /F | Out-Null } catch {}
  exit 1
}
Write-Host "[OK] Servidor Multiplayer rodando em http://127.0.0.1:$Port/ZarabatanaZ/" -ForegroundColor Green

# 4. Iniciar Cloudflare Quick Tunnel
Write-Host '[4/4] Abrindo tunel publico na Cloudflare...' -ForegroundColor Yellow
$cfLogOut = Join-Path $ToolsDir 'cloudflared-out.log'
$cfLogErr = Join-Path $ToolsDir 'cloudflared-err.log'
if (Test-Path $cfLogOut) { Remove-Item $cfLogOut -Force }
if (Test-Path $cfLogErr) { Remove-Item $cfLogErr -Force }

$cfProc = Start-Process -FilePath $CloudflaredExe `
  -ArgumentList 'tunnel', '--url', "http://127.0.0.1:$Port", '--no-autoupdate' `
  -WorkingDirectory $RootDir `
  -RedirectStandardOutput $cfLogOut `
  -RedirectStandardError $cfLogErr `
  -NoNewWindow `
  -PassThru

$publicBaseUrl = $null
for ($i = 0; $i -lt 45; $i++) {
  Start-Sleep -Milliseconds 500
  if ($cfProc.HasExited) {
    Write-Host '[ERRO] cloudflared encerrou inesperadamente:' -ForegroundColor Red
    if (Test-Path $cfLogErr) { Get-Content $cfLogErr }
    break
  }
  $combined = ''
  if (Test-Path $cfLogErr) { $combined += (Get-Content $cfLogErr -Raw -ErrorAction SilentlyContinue) }
  if (Test-Path $cfLogOut) { $combined += (Get-Content $cfLogOut -Raw -ErrorAction SilentlyContinue) }
  if ($combined -match 'https://[a-z0-9-]+\.trycloudflare\.com') {
    $publicBaseUrl = $Matches[0]
    break
  }
}

try {
  if ($publicBaseUrl) {
    $gameUrl = "$publicBaseUrl/ZarabatanaZ/"
    try { Set-Clipboard -Value $gameUrl } catch {}

    Write-Host '[...] Aguardando propagacao do DNS da Cloudflare...' -ForegroundColor Yellow
    for ($w = 0; $w -lt 20; $w++) {
      try {
        $pubCheck = Invoke-RestMethod -Uri "$publicBaseUrl/api/health" -TimeoutSec 2
        if ($pubCheck.ok) { break }
      } catch {}
      Start-Sleep -Seconds 1
    }

    Write-Host ''
    Write-Host '======================================================' -ForegroundColor Green
    Write-Host '   MULTIPLAYER ONLINE PRONTO PARA JOGAR!              ' -ForegroundColor Green
    Write-Host '======================================================' -ForegroundColor Green
    Write-Host ''
    Write-Host "  LINK PARA ENVIAR AOS AMIGOS (ja copiado no Ctrl+V):" -ForegroundColor White
    Write-Host "  $gameUrl" -ForegroundColor Cyan
    Write-Host ''
    Write-Host '  Dica: Dentro do lobby, use "COPIAR LINK" para enviar' -ForegroundColor Gray
    Write-Host '  o convite direto ja com o codigo da sua sala!' -ForegroundColor Gray
    Write-Host ''
    Write-Host '  Mantenha esta janela aberta enquanto estiver jogando.' -ForegroundColor Yellow
    Write-Host '  Pressione CTRL+C para encerrar o servidor.' -ForegroundColor Yellow
    Write-Host ''

    Start-Process $gameUrl
  } else {
    Write-Host '[AVISO] Nao foi possivel detectar o link da Cloudflare automaticamente.' -ForegroundColor Red
    if (Test-Path $cfLogErr) { Get-Content $cfLogErr }
  }

  # Mantem vivo enquanto servidor e tunel estiverem ativos
  while (-not $serverProc.HasExited -and -not $cfProc.HasExited) {
    Start-Sleep -Seconds 1
  }
} finally {
  Write-Host ''
  Write-Host 'Encerrando servidor Multiplayer e tunel Cloudflare...' -ForegroundColor Yellow
  if ($cfProc -and -not $cfProc.HasExited) {
    try { Stop-Process -Id $cfProc.Id -Force } catch {}
  }
  if ($serverProc -and -not $serverProc.HasExited) {
    try { taskkill /PID $serverProc.Id /T /F | Out-Null } catch {}
  }
  Write-Host 'Encerrado com sucesso.' -ForegroundColor Green
}
