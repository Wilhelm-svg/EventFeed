$T = 'c:\Users\wmull\src\EventFeed\tmp'
node "$T\api.mjs" GET "/api/records/search?location=Hermanus&limit=100" - "$T\search.json" | Out-Null
$s = Get-Content "$T\search.json" -Raw | ConvertFrom-Json
$out = @($s.summary)
$out += ($s.result.PSObject.Properties.Name -join ',')
$s.result.results | ForEach-Object { $out += ($_ | ConvertTo-Json -Depth 3 -Compress).Substring(0, 300) }
$out | Out-File "$T\sum.txt"
Write-Host "DONE"
