"""Publish lacusapp.ch (npm run build:site -> dist-site/) to Firebase Hosting site
`lacusapp-ch` in lacus-app-509713. The whole site, Home at the root (open since 2026-12-16, owner;
the apps are "coming soon"); deploy/site/assemble.mjs puts it together. Addresses without a file of
their own (a trip, a search with its piers) get app.html, the app's start page.

Not the project's default site: that one holds the app-link files for email
sign-in (deploy/link-domain/). Uses gcloud's login, like that script.
Run: npm run build:site && python3 deploy/site/deploy.py
"""
import gzip, hashlib, json, os, subprocess, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

P = 'lacus-app-509713'
SITE = 'lacusapp-ch'
API = 'https://firebasehosting.googleapis.com/v1beta1'
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'dist-site')
# Only a whole, assembled site.
for need in ('index.html', 'app.html', 'sitemap.xml', 'lakes.html'):
    if not os.path.exists(os.path.join(root, need)):
        raise SystemExit(f'dist-site/{need} missing: run npm run build:site first')
SKIP = {'CNAME'}  # GitHub Pages leftover; never served from here

tok = subprocess.check_output(['gcloud', 'auth', 'print-access-token']).decode().strip()
H = {'Authorization': 'Bearer ' + tok, 'x-goog-user-project': P, 'Content-Type': 'application/json'}


def call(method, url, body=None, headers=H, raw=None):
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    r = urllib.request.urlopen(urllib.request.Request(url, data=data, method=method, headers=headers))
    t = r.read()
    return json.loads(t) if t else {}


files = {}
for d, _, names in os.walk(root):
    for n in names:
        full = os.path.join(d, n)
        rel = '/' + os.path.relpath(full, root).replace(os.sep, '/')
        if rel.lstrip('/') in SKIP:
            continue
        files[rel] = full
gz = {p: gzip.compress(open(f, 'rb').read(), mtime=0) for p, f in files.items()}
hashes = {p: hashlib.sha256(b).hexdigest() for p, b in gz.items()}

config = {
    'cleanUrls': True,
    'trailingSlashBehavior': 'REMOVE',
    # Only where no file matches: trips, searches with their piers, unknown addresses.
    'rewrites': [{'glob': '**', 'path': '/app.html'}],
    'headers': [
        # Security headers on every answer (security audit step 2, 2026-12-29). The content policy is
        # report-only first: it names every outside host the site loads (keep it in step with the
        # privacy notice; the Google Tag Manager and Analytics hosts are used only once VITE_GTM_ID is
        # set and the visitor's consent allows it); switch to enforcing once a few weeks of browsing
        # show no blocked request.
        {'glob': '**', 'headers': {
            'X-Content-Type-Options': 'nosniff',
            'Referrer-Policy': 'strict-origin-when-cross-origin',
            'X-Frame-Options': 'SAMEORIGIN',
            'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
            'Content-Security-Policy-Report-Only': '; '.join([
                "default-src 'self'",
                "script-src 'self' 'unsafe-inline' https://unpkg.com https://www.googletagmanager.com",
                "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
                "font-src 'self' https://fonts.gstatic.com",
                "img-src 'self' data: blob: https://tile.openstreetmap.org https://*.google-analytics.com https://www.googletagmanager.com",
                "connect-src 'self' https://storage.googleapis.com https://transport.opendata.ch https://unpkg.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com",
                "frame-src 'self'",
                "worker-src 'self' blob:",
                "object-src 'none'",
                "base-uri 'self'",
                "form-action 'self'",
                "frame-ancestors 'self'",
            ]),
        }},
        {'glob': '/assets/**', 'headers': {'Cache-Control': 'public, max-age=31536000, immutable'}},
        {'glob': '/lakes/**', 'headers': {'Cache-Control': 'public, max-age=604800'}},
        {'glob': '/hero/**', 'headers': {'Cache-Control': 'public, max-age=604800'}},
        {'glob': '/home/**', 'headers': {'Cache-Control': 'public, max-age=604800'}},
        {'glob': '**/*.html', 'headers': {'Cache-Control': 'public, max-age=300'}},
        # The stable loader and stylesheet every saved page points at (scripts/prerender.mjs).
        {'glob': '/app.js', 'headers': {'Cache-Control': 'public, max-age=300'}},
        {'glob': '/app.css', 'headers': {'Cache-Control': 'public, max-age=300'}},
    ],
}
v = call('POST', f'{API}/sites/{SITE}/versions', {'config': config})
name = v['name']
print('version', name.split('/')[-1], '-', len(files), 'files')
pop = call('POST', f'{API}/{name}:populateFiles', {'files': hashes})
need = set(pop.get('uploadRequiredHashes', []))
up_h = {'Authorization': H['Authorization'], 'x-goog-user-project': P, 'Content-Type': 'application/octet-stream'}
# Eight at a time: one by one, a release that changes every page (about 4,300 files) took 1.5 hours.
todo = {}
for p, h in hashes.items():
    if h in need:
        todo.setdefault(h, p)


def upload(h):
    for attempt in range(4):
        try:
            call('POST', f"{pop['uploadUrl']}/{h}", headers=up_h, raw=gz[todo[h]])
            return todo[h]
        except Exception:
            if attempt == 3:
                raise
            time.sleep(2 ** attempt)


with ThreadPoolExecutor(max_workers=8) as pool:
    for done in pool.map(upload, todo):
        print('uploaded', done, flush=True)
call('PATCH', f'{API}/{name}?update_mask=status', {'status': 'FINALIZED'})
rel = call('POST', f'{API}/sites/{SITE}/releases?versionName={name}', {'message': 'Lacus site'})
print('released', rel.get('name', rel))

# Tell the search engines (IndexNow for Bing and others, the sitemap again for Google). A failure here
# never undoes the release; run it again by hand with: node deploy/site/search-engines.mjs notify
repo = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
subprocess.run(['node', 'deploy/site/search-engines.mjs', 'notify'], cwd=repo)
