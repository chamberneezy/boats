// Shared by the Cloud Run jobs' checks (deploy/README.md, "Scheduled jobs on Cloud Run"): logging
// that Cloud Logging reads as structured entries, and the data bucket through the Storage JSON API
// with the job's own account (gcloud's sign-in when run on this machine; ACCESS_TOKEN on GitHub).
// Off Cloud Run (GitHub's run of the pages Google Cloud can't read), LACUS_LOG_NAME also sends each
// entry to that Cloud Logging log, so the same alerts email it; await flushLogs() before exiting.
import { execFileSync } from 'node:child_process';

export const BUCKET = 'lacus-data';
export const DRY = process.argv.includes('--dry-run');
export const USER_AGENT = 'Mozilla/5.0 (compatible; LacusBot/1.0; +https://lacusapp.ch)';

// severity INFO / WARNING / ERROR. `lacusAlert` on an entry makes a Cloud Monitoring alert email it.
const pending = [];
export const log = (severity, message, extra = {}) => {
  const entry = { severity, message, ...extra };
  console.log(JSON.stringify(entry));
  if (process.env.LACUS_LOG_NAME && !DRY) pending.push(sendLog(entry));
};
export const flushLogs = () => Promise.all(pending);

async function sendLog({ severity, ...payload }) {
  const project = process.env.LACUS_PROJECT ?? 'lacus-app-509713';
  const response = await fetch('https://logging.googleapis.com/v2/entries:write', {
    method: 'POST',
    headers: { Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      logName: `projects/${project}/logs/${process.env.LACUS_LOG_NAME}`,
      resource: { type: 'global', labels: { project_id: project } },
      entries: [{ severity, jsonPayload: payload }],
    }),
  });
  if (!response.ok) {
    console.error(`Cloud Logging refused the entry: HTTP ${response.status} ${(await response.text()).slice(0, 200)}`);
    process.exitCode = 1;
  }
}
export const hoursSince = (iso) => (Date.now() - Date.parse(iso)) / 3_600_000;

let token;
async function accessToken() {
  if (token) return token;
  if (process.env.ACCESS_TOKEN) return (token = process.env.ACCESS_TOKEN);
  try {
    const response = await fetch('http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token', {
      headers: { 'Metadata-Flavor': 'Google' },
      signal: AbortSignal.timeout(2000),
    });
    if (response.ok) return (token = (await response.json()).access_token);
  } catch {}
  return (token = execFileSync('gcloud', ['auth', 'print-access-token'], { encoding: 'utf8' }).trim());
}

export async function readObject(name) {
  const response = await fetch(`https://storage.googleapis.com/storage/v1/b/${BUCKET}/o/${encodeURIComponent(name)}?alt=media`, {
    headers: { Authorization: `Bearer ${await accessToken()}` },
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`read gs://${BUCKET}/${name}: HTTP ${response.status}`);
  return response.json();
}

// Writes nothing with --dry-run. Objects under ops/ are public like the rest of the bucket: public data only.
export async function writeObject(name, value) {
  if (DRY) return;
  const boundary = 'lacus-boundary';
  const body = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify({ name, cacheControl: 'no-store', contentType: 'application/json' }),
    `--${boundary}`,
    'Content-Type: application/json',
    '',
    JSON.stringify(value, null, 1),
    `--${boundary}--`,
    '',
  ].join('\r\n');
  const response = await fetch(`https://storage.googleapis.com/upload/storage/v1/b/${BUCKET}/o?uploadType=multipart`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await accessToken()}`, 'Content-Type': `multipart/related; boundary=${boundary}` },
    body,
  });
  if (!response.ok) throw new Error(`write gs://${BUCKET}/${name}: HTTP ${response.status} ${(await response.text()).slice(0, 200)}`);
}

// Starts a Cloud Run job of this project (the disruption check starts the publish when its automatic
// changes change). Needs Cloud Run Invoker on that job.
export async function runJob(name, region = 'europe-west4', project = process.env.LACUS_PROJECT ?? 'lacus-app-509713') {
  if (DRY) return;
  const response = await fetch(`https://run.googleapis.com/v2/projects/${project}/locations/${region}/jobs/${name}:run`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (!response.ok) throw new Error(`start job ${name}: HTTP ${response.status} ${(await response.text()).slice(0, 200)}`);
}
