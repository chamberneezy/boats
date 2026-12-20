"""Daily refresh of lacusapp.ch's timetable pages (owner, 2026-12-18: the schedule on the pier and
route pages comes from the data, with no full rebuild).

Visitors always see live data: every pier, route and Timetables page reads the current timetable from
the data bucket in the browser. What this refreshes is the copy saved in each page's HTML, which
search engines and AI crawlers read: it shows the boats of the day it was saved.

Run by .github/workflows/refresh-pages.yml after it has checked out the commit the live site was built
from (its /build.json), built the app and re-rendered only the timetable pages
(PRERENDER_ONLY, PRERENDER_LIST). This script then publishes a new version of the live site that is
the live version's own files and settings with only those pages (and the app files they point to)
replaced. Nothing else changes: no page is added or removed, the sitemap stays as it is.

Usage: python3 deploy/site/refresh.py <list.json> [--dry-run]   (ACCESS_TOKEN, or gcloud signed in)
--dry-run reads the live site and reports what would change, and publishes nothing.
"""
import gzip, hashlib, json, os, subprocess, sys, urllib.parse, urllib.request

P = 'lacus-app-509713'
SITE = 'lacusapp-ch'
API = 'https://firebasehosting.googleapis.com/v1beta1'
# SITE_DIR: the workflow renders the pages from the live commit but runs this script from main.
root = os.environ.get('SITE_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'dist-site')

rendered = json.load(open(sys.argv[1]))
DRY = '--dry-run' in sys.argv[2:]
if not rendered:
    raise SystemExit('refresh: nothing was re-rendered')

# ACCESS_TOKEN: the GitHub job's token (google-github-actions/auth); else gcloud's sign-in on this machine.
tok = os.environ.get('ACCESS_TOKEN') or subprocess.check_output(['gcloud', 'auth', 'print-access-token']).decode().strip()
H = {'Authorization': 'Bearer ' + tok, 'x-goog-user-project': P, 'Content-Type': 'application/json'}


def call(method, url, body=None, headers=H, raw=None):
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    r = urllib.request.urlopen(urllib.request.Request(url, data=data, method=method, headers=headers))
    t = r.read()
    return json.loads(t) if t else {}


# The live version: its settings and every file it serves (path -> hash of the gzipped content).
release = call('GET', f'{API}/sites/{SITE}/channels/live')['release']
live = release['version']
live_files, token = {}, ''
while True:
    page = call('GET', f"{API}/{live['name']}/files?pageSize=1000" + (f'&pageToken={urllib.parse.quote(token)}' if token else ''))
    for f in page.get('files', []):
        live_files[f['path']] = f['hash']
    token = page.get('nextPageToken', '')
    if not token:
        break
print('live version', live['name'].split('/')[-1], '-', len(live_files), 'files')

# Only pages the live site already has: a refresh never adds a page.
paths = ['/' + p for p in rendered]
missing = [p for p in paths if p not in live_files]
if missing:
    raise SystemExit(f'refresh: {len(missing)} pages are not on the live site (first: {missing[0]}); deploy the site instead')
# The app files the re-rendered pages point to (the same commit as live, so normally the same files).
for d, _, names in os.walk(os.path.join(root, 'assets')):
    for n in names:
        paths.append('/' + os.path.relpath(os.path.join(d, n), root).replace(os.sep, '/'))

gz = {p: gzip.compress(open(os.path.join(root, p.lstrip('/')), 'rb').read(), mtime=0) for p in paths}
new_hashes = {p: hashlib.sha256(b).hexdigest() for p, b in gz.items()}
changed = [p for p in paths if live_files.get(p) != new_hashes[p]]
if not changed:
    print('refresh: no page changed; nothing published')
    raise SystemExit(0)

if DRY:
    print(f'refresh (dry run): {len(changed)} of {len(paths)} files would change, e.g. {changed[:3]}')
    raise SystemExit(0)

files = {**live_files, **new_hashes}
v = call('POST', f'{API}/sites/{SITE}/versions', {'config': live.get('config', {})})
name = v['name']
print('version', name.split('/')[-1], '-', len(files), 'files,', len(changed), 'changed')
pop = call('POST', f'{API}/{name}:populateFiles', {'files': {p: h for p, h in files.items()}})
need = set(pop.get('uploadRequiredHashes', []))
up_h = {'Authorization': H['Authorization'], 'x-goog-user-project': P, 'Content-Type': 'application/octet-stream'}
for p in changed:
    h = new_hashes[p]
    if h in need:
        call('POST', f"{pop['uploadUrl']}/{h}", headers=up_h, raw=gz[p])
        need.discard(h)
if need:
    raise SystemExit(f'refresh: {len(need)} files the live version had could not be found again; nothing released')
call('PATCH', f'{API}/{name}?update_mask=status', {'status': 'FINALIZED'})
rel = call('POST', f'{API}/sites/{SITE}/releases?versionName={name}', {'message': 'Daily refresh of the timetable pages'})
print('released', rel.get('name', rel))
