# Cloud Run job "lacus-disruptions" (hourly, 06:00-22:00 Swiss time): deploy/jobs/disruptions.mjs.
set -eu
exec node deploy/jobs/disruptions.mjs
