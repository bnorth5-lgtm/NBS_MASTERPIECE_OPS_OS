# Registers a Windows Scheduled Task to run the Director's report + optional email relay every 6 hours.
# Run in an elevated PowerShell if Task Scheduler requires it.

$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$repo = (Resolve-Path (Join-Path $here "..")).Path
$runner = Join-Path $here "email-directors-report.ps1"

$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$runner`""
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Hours 6) -RepetitionDuration (New-TimeSpan -Days 3650)
$principal = New-ScheduledTaskPrincipal -UserId "$env:USERNAME" -LogonType Interactive -RunLevel Highest
Register-ScheduledTask -TaskName "NBS_Directors_Report_6h" -Action $action -Trigger $trigger -Principal $principal -Description "NBS: Director report every 6h (MASTERPIECE OS OPS)"

Write-Host "Registered task NBS_Directors_Report_6h"
