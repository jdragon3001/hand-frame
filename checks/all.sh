#!/bin/zsh
# Runs every check and keeps what each one said in out/checks/. Usage: checks/all.sh [c1 c4 …]   (no names = all)
# The speed, recording and beat checks need a quiet Mac, so they go through the shared queue when it is there.
cd "$(dirname "$0")/.." || exit 1
mkdir -p out/checks
HEAVY=../../plans/tools/heavy
typeset -A CMD
CMD=(c1 "node checks/c1-truth.mjs" c4 "node checks/c4-steady.mjs" c5 "node checks/c5-gestures.mjs" c8 "node checks/c8-perspective.mjs" c9 "node checks/c9-media.mjs" c2c3 "node checks/c2-c3-speed.mjs" c10 "node checks/c10-record.mjs" c11 "node checks/c11-sound.mjs" c12 "node checks/c12-open.mjs" c13 "node checks/c13-mishaps.mjs" c14 "node checks/c14-abuse.mjs" judges "node checks/judges.mjs")
names=($@); [ $#names -eq 0 ] && names=(c1 c4 c5 c8 c9 c11 c12 c13 c14 judges c2c3 c10)
run() { # the exit code goes last in the saved file, so an old pass can never be mistaken for a new one
  local n=$1 q=""; [[ $n == c2c3 || $n == c10 || $n == c11 ]] && [ -x $HEAVY ] && q="$HEAVY --kind bench --mem 3 --"
  { date; ${=q} ${=CMD[$n]}; echo "exit $?"; } > out/checks/$n.txt 2>&1
}
# The untimed ones share nothing, so they run together; the timed ones run alone, afterwards.
for n in $names; do [[ $n == c2c3 || $n == c10 || $n == c11 ]] || run $n & done; wait
for n in $names; do [[ $n == c2c3 || $n == c10 || $n == c11 ]] && run $n; done
bad=0
for n in $names; do if [ "$(tail -1 out/checks/$n.txt)" = "exit 0" ]; then echo "pass  $n"; else echo "FAIL  $n   (out/checks/$n.txt)"; bad=1; fi; done | tee out/checks/summary.txt
grep -q FAIL out/checks/summary.txt && exit 1; exit 0
