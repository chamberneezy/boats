# Baked into the job image: clone the repo (no photos) and run deploy/jobs/<job>.sh from it.
set -eu
JOB="${1:?job name}"
case "$JOB" in *[!a-z-]*) echo "bad job name: $JOB" >&2; exit 2 ;; esac
git clone --quiet --depth 1 --filter=blob:none --no-checkout --branch "${REF:-main}" "${REPO:-https://github.com/chamberneezy/boats.git}" /work
cd /work
git sparse-checkout set --no-cone '/*' '!/public/lakes/' '!/public/hero/' '!/public/home/' '!/public/splash/' '!/landing/'
git checkout --quiet
echo "lacus-job $JOB at $(git rev-parse --short HEAD)"
exec sh "deploy/jobs/$JOB.sh"
