# Cloud Run job "lacus-disruptions" (hourly, 06:00-22:00 Swiss time): the official disruption feed
# (deploy/jobs/disruptions.mjs), then the operators' own disruption pages (operator-pages.mjs).
# Both run even if the other fails; the job fails if either did, so the failure alert sees it.
set -u
status=0
node deploy/jobs/disruptions.mjs || status=1
node deploy/jobs/operator-pages.mjs || status=1
exit $status
