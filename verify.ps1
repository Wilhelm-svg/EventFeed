$log = 'v.log'
node -e "fetch('http://127.0.0.1:3000/api/feed?location=Hermanus&stay=September%202027&interests=wildlife,markets&audience=family').then(r=>r.json()).then(j=>console.log('FEED ok='+j.ok+' :: '+j.summary))" *> $log
npm.cmd test *>> $log
node_modules/.bin/tsc.cmd -p . *>> $log
"TSC_EXIT=$LASTEXITCODE" | Out-File -Append $log
'--- publishable files with username/key ---' | Out-File -Append $log
git ls-files -co --exclude-standard | Where-Object { $_ -notin @('verify.ps1', 'v.log') } | ForEach-Object {
  if (Test-Path $_) { Select-String -Path $_ -Pattern 'wmull|ef_[0-9a-f]{48}|sess_[0-9a-f-]{20}' -List | ForEach-Object { "HIT $($_.Path): $($_.Line.Trim().Substring(0,[Math]::Min(100,$_.Line.Trim().Length)))" } }
} | Out-File -Append $log
'END' | Out-File -Append $log
