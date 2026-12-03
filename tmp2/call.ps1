param([string]$Method="GET",[string]$Path,[string]$BodyFile="",[string]$Out="out.json")
$B="http://127.0.0.1:3000"
$h=@{}
if (Test-Path "$PSScriptRoot\key.txt") { $h.Authorization = "Bearer " + (Get-Content "$PSScriptRoot\key.txt" -Raw).Trim() }
try {
  if ($BodyFile) { $body = Get-Content $BodyFile -Raw; $r = Invoke-WebRequest -UseBasicParsing -Method $Method -Uri "$B$Path" -Headers $h -ContentType 'application/json' -Body ([Text.Encoding]::UTF8.GetBytes($body)) }
  else { $r = Invoke-WebRequest -UseBasicParsing -Method $Method -Uri "$B$Path" -Headers $h }
  $c = $r.Content
} catch { $c = "HTTP ERROR: " + $_.Exception.Message + "`n"; try { $c += (New-Object IO.StreamReader($_.Exception.Response.GetResponseStream())).ReadToEnd() } catch {} }
Set-Content -Encoding utf8 "$PSScriptRoot\$Out" $c
Write-Host "DONE $Out"
