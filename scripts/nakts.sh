#!/bin/bash
# Vaibo nakts cikls.
# Lietošana: caffeinate -i bash scripts/nakts.sh 8 [tavi claude karogi, piemēram --model opus]
HOURS=${1:-8}; shift
cd "$(dirname "$0")/.." || exit 1
mkdir -p docs/nakts-log
END=$(( $(date +%s) + HOURS*3600 ))
END_TXT=$(date -r "$END" '+%H:%M')
i=1
echo "Nakts būve līdz $END_TXT. Kopsavilkums: docs/nakts-log/kopsavilkums.txt"
while [ "$(date +%s)" -lt "$END" ]; do
  START=$(date +%s)
  LOG="docs/nakts-log/cikls-$(printf '%02d' "$i")-$(date '+%H%M').md"
  echo "$(date '+%H:%M') cikls $i sākas" | tee -a docs/nakts-log/kopsavilkums.txt
  claude -p "Izlasi docs/NAKTS_CIKLS.md un izpildi vienu ciklu. Šis ir cikls $i. Būve beidzas $END_TXT." "$@" > "$LOG" 2>&1
  RC=$?
  DUR=$(( $(date +%s) - START ))
  echo "$(date '+%H:%M') cikls $i beidzās: kods $RC, $((DUR/60)) min, žurnāls $LOG" | tee -a docs/nakts-log/kopsavilkums.txt
  if [ "$DUR" -lt 120 ]; then
    echo "$(date '+%H:%M') cikls bija īsāks par 2 min (limits vai kļūda). Gaidu 10 min." | tee -a docs/nakts-log/kopsavilkums.txt
    sleep 600
  fi
  i=$((i+1))
done
echo "$(date '+%H:%M') nakts būve pabeigta pēc $((i-1)) cikliem" | tee -a docs/nakts-log/kopsavilkums.txt
