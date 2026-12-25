# Cloud Run job "lacus-publish" (06:00, 12:00, 18:00 Swiss time): the timetable data publish that
# .github/workflows/ingest-data.yml used to run on a GitHub schedule (it still runs on a push).
# deploy/publish.sh prints expected noise on stderr (e.g. "Unknown lake" for lakes with no boat
# names yet), which Cloud Logging files as ERROR; the failure alert therefore only reacts to the
# structured line below (lacusAlert), a failed execution and a schedule that can't start the job.
set -u
fail() {
  printf '{"severity":"ERROR","message":"Lacus: the timetable publish failed at: %s","lacusAlert":"job-failed"}\n' "$1"
  exit 1
}
npm ci --no-audit --no-fund --loglevel=error || fail "npm ci"
DATA_BUCKET=gs://lacus-data ./deploy/publish.sh || fail "deploy/publish.sh (see the lines above)"
# For the disruption check's alarm: it emails when this is more than 14 hours old.
printf '{"finishedAt":"%s","commit":"%s"}\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$(git rev-parse HEAD)" \
  | gcloud storage cp --cache-control=no-store - gs://lacus-data/ops/last-publish.json || fail "writing ops/last-publish.json"
# Email when the timetable has a pier riders can't pick (deploy/jobs/check-piers.mjs).
node deploy/jobs/check-piers.mjs || exit 1
# Once a Swiss day, compare what was published with the official timetable and email what differs
# (deploy/jobs/check-timetable.mjs). It never fails the job: its own errors go to the failure alert.
node deploy/jobs/check-timetable.mjs
