# Data ingestion (GitHub Actions)

Scheduled GitHub Actions workflow that builds the per-lake timetable packages from the latest
official GTFS and publishes them to `gs://lacus-data`. The live app reads from that bucket
(`VITE_DATA_BASE_URL` in `.env.production`). Users never see this URL.

The workflow (`.github/workflows/ingest-data.yml`) is already scheduled 3×/day. This doc covers
the one-time GCP setup that lets it authenticate to the bucket without a stored key (Workload
Identity Federation), plus the two GitHub repository variables it needs. Adding a lake later is
just adding it to `pipeline/lakes.ts`; the next scheduled run picks it up, no further setup here.

## What it does

1. Enumerates every lake in `pipeline/lakes.ts`.
2. Runs `npm run build:data -- --lake <id>` for each (downloads a new official GTFS only
   when the feed changed; publishes only when the resulting data changed).
3. `gcloud storage rsync`s the output to `gs://lacus-data`, lake by lake — one lake's build or
   publish failure doesn't block the others (see `deploy/publish.sh`).
4. Sets cache headers: hashed `timetable.*.json` is immutable (1 year); `manifest.json` is
   revalidated every 5 minutes.

## Cost

GitHub Actions minutes are free on this public repo. The only recurring cost is GCS storage for
the published data — a few cents a month. No Cloud Run, Cloud Build, Artifact Registry or Cloud
Scheduler involved.

## One-time GCP setup (Cloud Shell)

Replace `PROJECT` and `REPO` if different from below. The rest is copy-paste.

```bash
export PROJECT=lacus-app-509713
export BUCKET=lacus-data
export REPO="chamberneezy/boats" # <org-or-user>/<repo>, scopes the trust below
gcloud config set project "${PROJECT}"
```

### 1. Enable APIs (once)

```bash
gcloud services enable iamcredentials.googleapis.com sts.googleapis.com
```

### 2. Service account (once)

The workflow only needs to write to the data bucket. Nothing else.

```bash
gcloud iam service-accounts create lacus-ingest \
  --display-name="Lacus data ingest" \
  || echo "SA already exists"

gcloud storage buckets add-iam-policy-binding "gs://${BUCKET}" \
  --member="serviceAccount:lacus-ingest@${PROJECT}.iam.gserviceaccount.com" \
  --role=roles/storage.objectAdmin
```

### 3. Workload Identity Federation (once)

Lets the GitHub Actions run impersonate the service account with a short-lived token — no JSON
key stored anywhere, scoped so only workflow runs from this exact repo can use it.

```bash
gcloud iam workload-identity-pools create "github" \
  --location="global" \
  --display-name="GitHub Actions" \
  || echo "pool already exists"

gcloud iam workload-identity-pools providers create-oidc "github-actions" \
  --location="global" \
  --workload-identity-pool="github" \
  --display-name="GitHub Actions OIDC" \
  --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository" \
  --attribute-condition="assertion.repository=='${REPO}'" \
  --issuer-uri="https://token.actions.githubusercontent.com" \
  || echo "provider already exists"

PROJECT_NUMBER="$(gcloud projects describe "${PROJECT}" --format='value(projectNumber)')"

gcloud iam service-accounts add-iam-policy-binding \
  "lacus-ingest@${PROJECT}.iam.gserviceaccount.com" \
  --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/github/attribute.repository/${REPO}"
```

### 4. GitHub repository variables (once)

GitHub → repo → Settings → Secrets and variables → Actions → **Variables** tab (these are not
secrets — no key material, just resource names, safe in plain variables):

- `GCP_WIF_PROVIDER` — print it with:
  ```bash
  echo "projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/github/providers/github-actions"
  ```
- `GCP_INGEST_SERVICE_ACCOUNT` — `lacus-ingest@${PROJECT}.iam.gserviceaccount.com`

### 5. Run it once by hand (sanity check)

GitHub → Actions tab → "Publish timetable data" → **Run workflow**. When it finishes, both
lakes' manifests should show a fresh `generatedAt`:

```bash
curl -s "https://storage.googleapis.com/${BUCKET}/lake-lucerne/manifest.json"
curl -s "https://storage.googleapis.com/${BUCKET}/lake-zurich/manifest.json"
```

The schedule in `.github/workflows/ingest-data.yml` takes over from here — no further setup.

## After setup

Merge the "Serve timetable data from the GCS bucket" PR so the live site reads from
`https://storage.googleapis.com/lacus-data/` instead of the committed `public/data` copy. The
committed `public/data` stays as a harmless safety net until you drop it.

## Notes

- The workflow does not run `scrape:sgv` / `scrape:zsg`. `scrape:sgv` has its own daily workflow
  (`.github/workflows/scrape-sgv.yml`), writing to committed `src/data/scraped/` (used by the
  vessel resolver). `scrape:zsg` is not scheduled anywhere yet.
- If the official feed layout changes, `build:data` exits non-zero for that lake; the run still
  publishes every other lake that succeeded, then fails at the end. Check the failed run's log
  under the Actions tab.
- Adding a lake: add it to `pipeline/lakes.ts` (and its photo/pier names in the app) — the next
  scheduled run publishes it, no other wiring needed.

## Daily page refresh (lacusapp.ch, 2026-12-18)

`.github/workflows/refresh-pages.yml` re-renders the timetable pages (piers, popular trips, Timetables,
guides) every morning from the commit the live site was built from (`/build.json`) and publishes them
over the live site with `deploy/site/refresh.py`. It signs in as its own service account, which may
publish to Firebase Hosting and nothing else, and only from runs on `main`:

```sh
PROJECT=lacus-app-509713
PROJECT_NUMBER=$(gcloud projects describe $PROJECT --format='value(projectNumber)')
SA=lacus-site-refresh@$PROJECT.iam.gserviceaccount.com
gcloud iam service-accounts create lacus-site-refresh --project=$PROJECT \
  --display-name="lacusapp.ch daily page refresh (GitHub Actions)"
gcloud projects add-iam-policy-binding $PROJECT --member=serviceAccount:$SA --role=roles/firebasehosting.admin
gcloud projects add-iam-policy-binding $PROJECT --member=serviceAccount:$SA --role=roles/serviceusage.serviceUsageConsumer
gcloud iam service-accounts add-iam-policy-binding $SA --project=$PROJECT --role=roles/iam.workloadIdentityUser \
  --member="principal://iam.googleapis.com/projects/$PROJECT_NUMBER/locations/global/workloadIdentityPools/github/subject/repo:chamberneezy@81742479/boats@1309921651:ref:refs/heads/main"
# GitHub uses immutable subjects for this repo (owner@id/repo@id: gh api repos/chamberneezy/boats/actions/oidc/customization/sub),
# so the plain repo:owner/name form never matches.
```

A site deployed from uncommitted changes (`"dirty": true` in `/build.json`) is not refreshed; the
workflow says so in a warning. Test without publishing: `python3 deploy/site/refresh.py <list.json> --dry-run`.

## Scheduled jobs on Cloud Run (2026-12-21)

GitHub's scheduled workflows started hours late and skipped runs, so the time-critical jobs run on
Google Cloud, in `europe-west4` next to the data bucket. The scrapers and the daily page refresh
stay on GitHub, where a late run does little harm.

| Job | Schedule (Europe/Zurich) | What |
|---|---|---|
| `lacus-publish` | 06:00, 12:00, 18:00 | `deploy/jobs/publish.sh`: the timetable data publish (`deploy/publish.sh`, which holds back a lake whose new build gets boats wrong against the official timetable where the live one got them right: `deploy/jobs/gate-timetable.mjs`, also on GitHub's publish after a push; only what the build changes in the next 30 days is asked, at most 40 calls a lake, usually none; never holds on its own failure or an unreachable API; emails `lacusAlert: "timetable-held"`), then `ops/last-publish.json`, then `check-piers.mjs`: emails a pier in the timetable that riders can't pick, then once a Swiss day `check-timetable.mjs`: compares the published boats with the official timetable (transport.opendata.ch: every pier riders can pick, today and tomorrow, and the search's answer for every guide's popular trip, today; about 740 calls, one at a time, at most 1000 calls and 20 minutes, a stop after 5 refusals in a row, anything left unchecked named in the report; the API has no fixed quota but throttles clients that repeat questions) and emails boats missing in Lacus, boats our own rules remove (naming the rule) and Swiss boats Lacus shows that the official timetable lacks; each finding once, again after 14 days without it (`ops/timetable-check-state.json` lists every open one; `node deploy/jobs/check-timetable.mjs --dry-run --force` to try it) |
| `lacus-disruptions` | hourly, 06:00 to 22:00 | `deploy/jobs/disruptions.mjs`: official disruption messages (SIRI-SX, public copy) about our boat operators; then `operator-pages.mjs`: the operators' own disruption pages (14 of the 18 sources), emailed when their notice text changes |

- **Automatic changes** (`deploy/jobs/autoChanges.mjs`, run by `lacus-disruptions`): an official
  message "pier X not served" (with its lines) or "service interrupted between ..." naming its trips
  becomes a timetable change and a notice in `ops/auto-changes.json`, and the job starts
  `lacus-publish` at once (`lacus-ingest@` has Cloud Run Invoker on that job only); `deploy/publish.sh`
  merges the file (`AUTO_CHANGES_URL`). The alert email lists them as "APPLIED AUTOMATICALLY".
  `src/data/autoChanges.json` switches it off (`enabled`) or ignores single message ids.
- **Four operator pages refuse Google Cloud** (ZSG a bot check, BSB HTTP 406, SNL Maggiore and the
  Konstanz ferry no connection; never worked around). GitHub's servers get them normally, so
  `.github/workflows/watch-operator-pages.yml` reads those four hourly (about 06:00 to 22:00) as
  `lacus-ingest@` (Workload Identity Federation), keeps `ops/operator-pages-blocked-state.json` and
  writes its alerts to the Cloud Logging log `lacus-watch` (`lacus-ingest@` has Logs Writer for
  it), which both alerts below include. GitHub's schedule can run late or skip: `lacus-disruptions`
  emails once when those readings are over 12 hours old.
- **Image** `europe-west4-docker.pkg.dev/lacus-app-509713/lacus/jobs`: Node 24, git, gcloud.
  Every run clones this repo at `main` (photos left out) and runs `deploy/jobs/<job>.sh`, so a
  change to a job works from its next run. Rebuild only when the Dockerfile or `entry.sh` changes:
  `gcloud builds submit deploy/jobs --config=deploy/jobs/cloudbuild.yaml --region=europe-west4 --project=lacus-app-509713`.
  The image store keeps the two newest images.
- **Accounts, no keys:** the jobs run as `lacus-ingest@` (the data bucket only); Cloud Scheduler
  starts them as `lacus-scheduler@` (Cloud Run Invoker on these two jobs only); Cloud Build builds
  the image as `lacus-build@` (push to the image store, write build logs).
- **Alerts** (Cloud Monitoring, emailed to the owner when they open, not when they close): "Lacus:
  something to review" (a new official message or one whose text changed, a changed operator page with its new and removed lines, or a
  pier missing from `directory.json`, the daily timetable check's new findings (`lacusAlert: "timetable-check"`) or a held-back timetable (`"timetable-held"`, also from GitHub's publish through the `lacus-watch` log); lists in `gs://lacus-data/ops/`; then add a notice, a service
  change or the pier by hand) and "Lacus: scheduled job failed or data stale" (a job or its schedule
  failed, the feed stopped changing for 12 hours, no publish for 14 hours, or GitHub's page
  readings over 12 hours old).
- **Run by hand:** `gcloud run jobs execute lacus-publish --region=europe-west4 --project=lacus-app-509713`.
  Test the disruption check locally without writing: `node deploy/jobs/disruptions.mjs --dry-run`.
- **Cost:** inside the free allowances (Cloud Scheduler: 3 jobs; Cloud Run: 180,000 vCPU-seconds a
  month; the image store: 0.5 GB). The billing account's "Alert above 1" budget emails at CHF 0.50.

Setup, once (done 2026-12-21):

```sh
P=lacus-app-509713; R=europe-west4; IMG=$R-docker.pkg.dev/$P/lacus/jobs:latest
gcloud services enable run.googleapis.com cloudscheduler.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com --project=$P
gcloud artifacts repositories create lacus --repository-format=docker --location=$R --project=$P
gcloud iam service-accounts create lacus-build --project=$P
gcloud artifacts repositories add-iam-policy-binding lacus --location=$R --project=$P --member=serviceAccount:lacus-build@$P.iam.gserviceaccount.com --role=roles/artifactregistry.writer
gcloud projects add-iam-policy-binding $P --member=serviceAccount:lacus-build@$P.iam.gserviceaccount.com --role=roles/logging.logWriter
gcloud storage buckets add-iam-policy-binding gs://${P}_cloudbuild --member=serviceAccount:lacus-build@$P.iam.gserviceaccount.com --role=roles/storage.objectViewer
gcloud run jobs create lacus-publish --image=$IMG --args=publish --service-account=lacus-ingest@$P.iam.gserviceaccount.com --cpu=2 --memory=4Gi --task-timeout=30m --max-retries=1 --region=$R --project=$P
gcloud run jobs create lacus-disruptions --image=$IMG --args=disruptions --service-account=lacus-ingest@$P.iam.gserviceaccount.com --cpu=1 --memory=2Gi --task-timeout=5m --max-retries=1 --region=$R --project=$P
gcloud iam service-accounts create lacus-scheduler --project=$P
gcloud run jobs add-iam-policy-binding lacus-publish --region=$R --project=$P --member=serviceAccount:lacus-scheduler@$P.iam.gserviceaccount.com --role=roles/run.invoker   # and lacus-disruptions
gcloud scheduler jobs create http lacus-publish --location=$R --project=$P --schedule="0 6,12,18 * * *" --time-zone=Europe/Zurich \
  --uri=https://run.googleapis.com/v2/projects/$P/locations/$R/jobs/lacus-publish:run --http-method=POST --oauth-service-account-email=lacus-scheduler@$P.iam.gserviceaccount.com
# lacus-disruptions the same with --schedule="0 6-22 * * *"; the alert policies were created through the Monitoring API.
```
