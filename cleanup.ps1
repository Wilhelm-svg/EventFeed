$out = @()
git rm -q --cached fin.log t4.log v.log verify.ps1 ship.ps1 ship.txt 2>&1 | Out-Null
Remove-Item fin.log, t4.log, v.log, verify.ps1, ship.ps1, ship.txt, gc.log -ErrorAction SilentlyContinue
git add -A 2>&1 | Out-Null
git commit -q -m "Remove local helper scripts and logs" 2>&1 | Out-Null
git push -q origin main 2>&1 | Out-Null
git fetch -q origin 2>&1 | Out-Null
$out += "local=$(git rev-parse HEAD) remote=$(git rev-parse origin/main)"
$out += git log --oneline -4
$out += 'tracked helper/log files left:'
$out += git ls-files | Where-Object { $_ -match '\.log$|^ship|^verify|^cleanup|^scan' }
$out += 'username in tracked files:'
$out += git grep -l -i 'wmull' -- . 2>$null
$out += 'status:'
$out += git status --short
$out | Out-File done.txt
