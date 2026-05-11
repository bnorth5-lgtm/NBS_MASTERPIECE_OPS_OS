param(
  [string]$SmtpHost = $env:NBS_SMTP_HOST,
  [int]$SmtpPort = $(if ($env:NBS_SMTP_PORT) { [int]$env:NBS_SMTP_PORT } else { 587 }),
  [string]$From = $env:NBS_SMTP_FROM,
  [string]$To = $(if ($env:NBS_REPORT_TO) { $env:NBS_REPORT_TO } else { "northbusinessservices@gmail.com" }),
  [string]$User = $env:NBS_SMTP_USER,
  [string]$Pass = $env:NBS_SMTP_PASS
)

$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$repo = Join-Path $here ".."
Set-Location $repo

node (Join-Path $here "directors-report.mjs")
$latest = Get-ChildItem (Join-Path $repo "reports") -Filter "directors-report-*.json" -ErrorAction SilentlyContinue |
  Sort-Object LastWriteTime -Descending |
  Select-Object -First 1

if (-not $latest) { throw "No directors report file found under reports/." }

$body = Get-Content $latest.FullName -Raw

if (-not $SmtpHost -or -not $From) {
  Write-Host "SMTP env not configured (NBS_SMTP_HOST / NBS_SMTP_FROM). Report saved locally:" $latest.FullName
  exit 0
}

$sendArgs = @{
  SmtpServer = $SmtpHost
  Port       = $SmtpPort
  UseSsl     = $true
  From       = $From
  To         = $To
  Subject    = "Director's Report — MASTERPIECE OS OPS"
  Body       = $body
}

if ($User -and $Pass) {
  $sendArgs["Credential"] =
    (New-Object PSCredential ($User, (ConvertTo-SecureString $Pass -AsPlainText -Force)))
}

Send-MailMessage @sendArgs

Write-Host "Emailed Director's report to" $To
