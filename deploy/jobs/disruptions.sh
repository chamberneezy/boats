# Cloud Run job "lacus-disruptions" (every 15 minutes): deploy/jobs/disruptions.mjs.
set -eu
exec node deploy/jobs/disruptions.mjs
