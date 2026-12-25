#!/usr/bin/env bash
# Builds every lake's timetable package from the latest official GTFS and publishes the changed
# files to the data bucket. Run by the GitHub Actions ingestion workflow (see deploy/README.md
# and .github/workflows/ingest-data.yml). Expects DATA_BUCKET in the environment (e.g.
# gs://lacus-data) and uses the workflow's Workload-Identity-Federated credentials (ADC) for
# gcloud, so no keys are needed.
#
# Each lake is built AND published before moving to the next. No top-level `set -e`: one lake's
# build failure (a bad operator match, an upstream feed quirk) must not block the others from
# publishing their already-good data. Failures are collected and fail the job at the end, after
# every lake that could publish did.
set -uo pipefail

: "${DATA_BUCKET:?set DATA_BUCKET, e.g. gs://lacus-data}"

# Automatic changes and notices from official disruption messages (pipeline/autoChanges.ts),
# written hourly by the Cloud Run job lacus-disruptions; empty to publish without them.
export AUTO_CHANGES_URL="${AUTO_CHANGES_URL-https://storage.googleapis.com/lacus-data/ops/auto-changes.json}"

OUT="$(mktemp -d)"
trap 'rm -rf "$OUT"' EXIT

# Lakes are enumerated from pipeline/lakes.ts, so adding a lake there needs no change here.
LAKES="$(node --disable-warning=ExperimentalWarning -e 'import("./pipeline/lakes.ts").then((m) => console.log(Object.keys(m.LAKES).join(" ")))')"
echo "Lakes: ${LAKES}"

FAILED=""
HELD=""
for lake in ${LAKES}; do
  echo "== Building ${lake} timetable =="
  if ! npm run build:data -- --lake "${lake}" --out "${OUT}"; then
    echo "!! ${lake} timetable failed to build; skipping its publish, continuing with the rest." >&2
    FAILED="${FAILED} ${lake}"
    continue
  fi

  # The hold (deploy/jobs/gate-timetable.mjs): a new build that gets boats wrong against the official
  # timetable where the live one got them right is not published; riders keep the live version and
  # the hold emails why. Exit 3 = hold; anything else publishes (the hold never blocks on its own
  # failure or an unreachable API).
  node deploy/jobs/gate-timetable.mjs --lake "${lake}" --out "${OUT}"
  if [ $? -eq 3 ]; then
    echo "!! ${lake}: new timetable held back (it differs from the official one where the live one doesn't); the live version stays." >&2
    HELD="${HELD} ${lake}"
    continue
  fi

  # Which boat sails which trip, from whatever this lake's scraper last committed - not required
  # for the lake to work at all (see src/utils/vesselResolver.ts), so a failure here only drops
  # boat names for a while, never blocks the timetable itself from publishing.
  echo "== Building ${lake} vessels =="
  if ! npm run build:vessels -- --lake "${lake}" --out "${OUT}"; then
    echo "!! ${lake} vessels failed to build; publishing the timetable without it." >&2
  fi

  # Special cruises for the paid apps (see pipeline/cruises.ts), compared against the timetable just
  # built above - same best-effort rule as vessels. Lakes without scraped deployments skip cleanly.
  echo "== Building ${lake} cruises =="
  if ! npm run build:cruises -- --lake "${lake}" --out "${OUT}"; then
    echo "!! ${lake} cruises failed to build; publishing the timetable without it." >&2
  fi

  echo "== Publishing ${lake} to ${DATA_BUCKET}/${lake} =="
  # Upload changed files only (rsync skips identical ones). No --delete-unmatched: content-hashed
  # files are immutable, and keeping the previous one lets in-flight downloads finish. Both the
  # timetable and vessels files (when built) land in the same output dir, so one rsync covers both.
  if ! gcloud storage rsync --recursive "${OUT}/${lake}" "${DATA_BUCKET}/${lake}"; then
    echo "!! ${lake} failed to publish." >&2
    FAILED="${FAILED} ${lake}"
    continue
  fi

  # Cache policy: the tiny manifests are re-checked often; the hashed data files never change in
  # place. Best-effort (|| true) so a transient metadata hiccup, or a lake with no vessels file
  # yet, does not fail an otherwise-good publish.
  gcloud storage objects update "${DATA_BUCKET}/${lake}/timetable.*.json" \
    --cache-control="public, max-age=31536000, immutable" || true
  gcloud storage objects update "${DATA_BUCKET}/${lake}/manifest.json" \
    --cache-control="public, max-age=300, must-revalidate" || true
  gcloud storage objects update "${DATA_BUCKET}/${lake}/vessels.*.json" \
    --cache-control="public, max-age=31536000, immutable" || true
  gcloud storage objects update "${DATA_BUCKET}/${lake}/vessels-manifest.json" \
    --cache-control="public, max-age=300, must-revalidate" || true
  if [ -f "${OUT}/${lake}/cruises-manifest.json" ]; then
    gcloud storage objects update "${DATA_BUCKET}/${lake}/cruises.*.json" \
      --cache-control="public, max-age=31536000, immutable" || true
    gcloud storage objects update "${DATA_BUCKET}/${lake}/cruises-manifest.json" \
      --cache-control="public, max-age=300, must-revalidate" || true
  fi
done

# Every lake's "Buy ticket" rule, one file at the bucket root (see src/shopLink.ts). iOS and Android
# fetch it like the packages above; the web bundles the same source file. A validation failure
# keeps the last good copy live and fails the job so it gets fixed.
# Copied as named objects, not rsynced: rsync into the bucket root needs storage.buckets.get, which
# the ingest service account deliberately doesn't have (the lake folders above are prefixes, so
# they never need it). The hashed file goes first so the manifest never names a missing file.
echo "== Building shop links =="
SHOP_LINKS_FILE=""
if npm run build:shop-links -- --out "${OUT}"; then
  SHOP_LINKS_FILE="$(cd "${OUT}/shop-links" && ls shop-links.*.json | grep -E '^shop-links\.[0-9a-f]+\.json$')"
fi
if [ -n "${SHOP_LINKS_FILE}" ] &&
  gcloud storage cp --no-clobber --cache-control="public, max-age=31536000, immutable" \
    "${OUT}/shop-links/${SHOP_LINKS_FILE}" "${DATA_BUCKET}/${SHOP_LINKS_FILE}" &&
  gcloud storage cp --cache-control="public, max-age=300, must-revalidate" \
    "${OUT}/shop-links/shop-links-manifest.json" "${DATA_BUCKET}/shop-links-manifest.json"; then
  echo "Published ${SHOP_LINKS_FILE} to ${DATA_BUCKET}"
else
  echo "!! shop links failed to build or publish." >&2
  FAILED="${FAILED} shop-links"
fi

# Lakes and piers as riders see them, one file at the bucket root (see src/directory.ts). Every
# platform reads it from here, so a pier or lake name change needs no app release. Same copy rules
# and failure handling as the shop links above.
echo "== Building directory =="
DIRECTORY_FILE=""
if npm run build:directory -- --out "${OUT}"; then
  DIRECTORY_FILE="$(cd "${OUT}/directory" && ls directory.*.json | grep -E '^directory\.[0-9a-f]+\.json$')"
fi
if [ -n "${DIRECTORY_FILE}" ] &&
  gcloud storage cp --no-clobber --cache-control="public, max-age=31536000, immutable" \
    "${OUT}/directory/${DIRECTORY_FILE}" "${DATA_BUCKET}/${DIRECTORY_FILE}" &&
  gcloud storage cp --cache-control="public, max-age=300, must-revalidate" \
    "${OUT}/directory/directory-manifest.json" "${DATA_BUCKET}/directory-manifest.json"; then
  echo "Published ${DIRECTORY_FILE} to ${DATA_BUCKET}"
else
  echo "!! directory failed to build or publish." >&2
  FAILED="${FAILED} directory"
fi

# Notices on lakes whose timetable is off from normal, one file at the bucket root (see
# src/notices.ts). Every platform reads it from here, so a notice is added, reworded or removed
# without an app release. Same copy rules and failure handling as the shop links above.
echo "== Building notices =="
NOTICES_FILE=""
if npm run build:notices -- --out "${OUT}"; then
  NOTICES_FILE="$(cd "${OUT}/notices" && ls notices.*.json | grep -E '^notices\.[0-9a-f]+\.json$')"
fi
if [ -n "${NOTICES_FILE}" ] &&
  gcloud storage cp --no-clobber --cache-control="public, max-age=31536000, immutable" \
    "${OUT}/notices/${NOTICES_FILE}" "${DATA_BUCKET}/${NOTICES_FILE}" &&
  gcloud storage cp --cache-control="public, max-age=300, must-revalidate" \
    "${OUT}/notices/notices-manifest.json" "${DATA_BUCKET}/notices-manifest.json"; then
  echo "Published ${NOTICES_FILE} to ${DATA_BUCKET}"
else
  echo "!! notices failed to build or publish." >&2
  FAILED="${FAILED} notices"
fi

# On-call water taxis shown in search results, one file at the bucket root (see src/waterTaxis.ts).
# Every platform reads it from here, so a taxi is added, changed or removed without an app release.
# Same copy rules and failure handling as the notices above.
echo "== Building water taxis =="
WATER_TAXIS_FILE=""
if npm run build:water-taxis -- --out "${OUT}"; then
  WATER_TAXIS_FILE="$(cd "${OUT}/water-taxis" && ls water-taxis.*.json | grep -E '^water-taxis\.[0-9a-f]+\.json$')"
fi
if [ -n "${WATER_TAXIS_FILE}" ] &&
  gcloud storage cp --no-clobber --cache-control="public, max-age=31536000, immutable" \
    "${OUT}/water-taxis/${WATER_TAXIS_FILE}" "${DATA_BUCKET}/${WATER_TAXIS_FILE}" &&
  gcloud storage cp --cache-control="public, max-age=300, must-revalidate" \
    "${OUT}/water-taxis/water-taxis-manifest.json" "${DATA_BUCKET}/water-taxis-manifest.json"; then
  echo "Published ${WATER_TAXIS_FILE} to ${DATA_BUCKET}"
else
  echo "!! water taxis failed to build or publish." >&2
  FAILED="${FAILED} water-taxis"
fi

# Texts the apps show that used to be bundled, so a translation is fixed without an app release
# (owner, 2026-12-18): the lake facts on Home (src/data/lakeFacts.json) and corrections to the apps'
# own on-screen texts (src/data/appTexts.json, see src/appTexts.ts). One file each at the bucket root,
# same copy rules and failure handling as the notices above.
for KIND in lake-facts app-texts; do
  echo "== Building ${KIND} =="
  KIND_FILE=""
  if npm run "build:${KIND}" -- --out "${OUT}"; then
    KIND_FILE="$(cd "${OUT}/${KIND}" && ls ${KIND}.*.json | grep -E "^${KIND}\.[0-9a-f]+\.json$")"
  fi
  if [ -n "${KIND_FILE}" ] &&
    gcloud storage cp --no-clobber --cache-control="public, max-age=31536000, immutable" \
      "${OUT}/${KIND}/${KIND_FILE}" "${DATA_BUCKET}/${KIND_FILE}" &&
    gcloud storage cp --cache-control="public, max-age=300, must-revalidate" \
      "${OUT}/${KIND}/${KIND}-manifest.json" "${DATA_BUCKET}/${KIND}-manifest.json"; then
    echo "Published ${KIND_FILE} to ${DATA_BUCKET}"
  else
    echo "!! ${KIND} failed to build or publish." >&2
    FAILED="${FAILED} ${KIND}"
  fi
done

# A held lake is not a failure of the job (the hold has emailed it, and a retry would only hold it
# again), so it is reported here and the job still succeeds.
if [ -n "${HELD}" ]; then
  echo "Held back, the live timetable stays:${HELD}" >&2
fi
if [ -n "${FAILED}" ]; then
  echo "Done, but these did NOT publish:${FAILED}" >&2
  exit 1
fi
echo "Done."
