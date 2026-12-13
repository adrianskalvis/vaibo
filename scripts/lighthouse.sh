#!/bin/bash
# Lighthouse Performance produkcijas būvei 390 un 1440 px (BACKLOG punkts 34).
# Palaišana: PORT=3100 npm start, tad bash scripts/lighthouse.sh [lapas...]. Rezultāts: tabula stdout.
# Sīkdatni dod scripts/perf.ts (demo kapteinis ar vienreizēju saiti). Fails /tmp mapē ar tiesībām 600, saturs netiek drukāts.
set -euo pipefail
# Atskaitēs un galvenēs ir sesijas sīkdatne: faili tikai īpašniekam.
umask 077
BASE="${PERF_BASE:-http://localhost:3100}"
OUT="${LH_OUT:-/tmp/vaibo-lh}"
mkdir -p "$OUT"
CHROME_PATH="${CHROME_PATH:-$(ls -d "$HOME"/Library/Caches/ms-playwright/chromium-*/chrome-mac-arm64/*.app/Contents/MacOS/* 2>/dev/null | tail -1)}"
export CHROME_PATH
PERF_COOKIE_OUT="$OUT/cookie" npx tsx --env-file-if-exists=.env.local scripts/perf.ts >/dev/null 2>&1
python3 -c "import json,sys; print(json.dumps({'Cookie': open(sys.argv[1]).read()}))" "$OUT/cookie" > "$OUT/headers.json"
chmod 600 "$OUT/headers.json"

PAGES=("$@")
if [ ${#PAGES[@]} -eq 0 ]; then
  PAGES=(/ /atklat /g/vaibo/forums /g/vtdt-web/cats /g/vtdt-web/pasakumi /balvas /vaibo-plus /compilo)
fi

echo "| Lapa | 390 px | 1440 px | LCP 390 ms | LCP 1440 ms |"  # mediāna no $RUNS
echo "|---|---|---|---|---|"
# Lighthouse simulācija svārstās par ±8 punktiem, tāpēc katrai lapai 3 palaidieni un mediāna.
RUNS="${LH_RUNS:-3}"
for path in "${PAGES[@]}"; do
  name=$(echo "$path" | tr '/' '_')
  for run in $(seq 1 "$RUNS"); do
    npx -y lighthouse@12 "$BASE$path" --quiet --only-categories=performance --output=json --output-path="$OUT/m$name.$run.json" \
      --extra-headers="$OUT/headers.json" --chrome-flags="--headless=new" \
      --form-factor=mobile --screenEmulation.mobile --screenEmulation.width=390 --screenEmulation.height=844 --screenEmulation.deviceScaleFactor=3 >/dev/null 2>&1 || true
    npx -y lighthouse@12 "$BASE$path" --quiet --only-categories=performance --output=json --output-path="$OUT/d$name.$run.json" \
      --extra-headers="$OUT/headers.json" --chrome-flags="--headless=new" \
      --preset=desktop --screenEmulation.width=1440 --screenEmulation.height=900 >/dev/null 2>&1 || true
  done
  python3 - "$path" "$OUT" "$name" "$RUNS" <<'PY'
import json, sys, statistics
path, out, name, runs = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
def med(prefix):
    scores, lcps = [], []
    for r in range(1, runs + 1):
        try:
            d = json.load(open(f"{out}/{prefix}{name}.{r}.json"))
            scores.append(d["categories"]["performance"]["score"] * 100)
            lcps.append(d["audits"]["largest-contentful-paint"]["numericValue"])
        except Exception:
            pass
    if not scores:
        return "?", "?"
    return round(statistics.median(scores)), round(statistics.median(lcps))
m, d = med("m"), med("d")
print(f"| `{path}` | {m[0]} | {d[0]} | {m[1]} | {d[1]} |")
PY
done

# Lighthouse saglabā --extra-headers atskaitē (configSettings.extraHeaders): sīkdatni izņem, sesiju izraksta.
python3 - "$OUT" <<'PY'
import glob, json, sys
for path in glob.glob(f"{sys.argv[1]}/*.json"):
    if path.endswith("headers.json"):
        continue
    try:
        data = json.load(open(path))
    except Exception:
        continue
    data.get("configSettings", {}).pop("extraHeaders", None)
    json.dump(data, open(path, "w"))
PY
rm -f "$OUT/headers.json"
PERF_SIGN_OUT="$OUT/cookie" npx tsx --env-file-if-exists=.env.local scripts/perf.ts >/dev/null 2>&1 || echo "Sesiju izrakstīt neizdevās" >&2
