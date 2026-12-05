$log = 'ship.txt'
"status-before: $((git status --short | Measure-Object).Count) changes" | Out-File $log
git log --oneline -1 | Out-File -Append $log
git add -A *>> $log
git commit -q -m "Planner layer, design write-up and portfolio clean-up" -m "Adds trip_feed and check_saved_events (relevance vs confidence vs next step, explained bands, partial overlaps, revisit diffs), DESIGN.md, product and relevance docs, generated feed examples, weekly LLM-free recheck and npm run examples. Reorganises scratch work into agent-runs/, prototype/ and context/, removes local paths, keeps API keys ignored, and rewrites the README for a public audience. 81 tests." *>> $log
git push origin main *>> $log
git fetch -q origin
"local=$(git rev-parse HEAD) remote=$(git rev-parse origin/main)" | Out-File -Append $log
git log --oneline -3 | Out-File -Append $log
"status-after:" | Out-File -Append $log
git status --short | Out-File -Append $log
"ignored keys present but untracked: $((git ls-files agent-runs | Select-String 'key.txt' | Measure-Object).Count) tracked key files" | Out-File -Append $log
'END' | Out-File -Append $log
