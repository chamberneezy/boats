# Cloud Run job "lacus-publish" (06:00, 12:00, 18:00 Swiss time): the timetable data publish that
# .github/workflows/ingest-data.yml used to run on a GitHub schedule (it still runs on a push).
set -eu
npm ci --no-audit --no-fund --loglevel=error
DATA_BUCKET=gs://lacus-data ./deploy/publish.sh
# For the disruption check's alarm: it emails when this is more than 14 hours old.
printf '{"finishedAt":"%s","commit":"%s"}\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$(git rev-parse HEAD)" \
  | gcloud storage cp --cache-control=no-store - gs://lacus-data/ops/last-publish.json
# Email when the timetable has a pier riders can't pick (deploy/jobs/check-piers.mjs).
node deploy/jobs/check-piers.mjs
