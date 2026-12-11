#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DOCS = path.join(ROOT, 'docs');

const index = [];

// Skip non-app directories
const SKIP = new Set(['docs', 'scripts', '.git', '.github']);

// why: only apps CI actually builds and publishes (scripts/published-apps.txt)
// may be listed on the site. The app.* dirs are auto-generated Flathub-mirror
// stubs that are not in the published repo; indexing them advertised apps
// visitors could not install.
const PUBLISHED = new Set(
  fs.readFileSync(path.join(ROOT, 'scripts/published-apps.txt'), 'utf-8')
    .split('\n')
    .map(l => l.split(/\s+/)[0])
    .filter(l => l && !l.startsWith('#'))
);

// Walk all top-level directories looking for flatpak manifests
for (const entry of fs.readdirSync(ROOT)) {
  const dir = path.join(ROOT, entry);
  if (!fs.statSync(dir).isDirectory() || entry.startsWith('.') || SKIP.has(entry)) continue;

  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith('.json') && !file.endsWith('.yml') && !file.endsWith('.yaml')) continue;
    if (file === 'search.json') continue;
    const manifestPath = path.join(dir, file);
    try {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
      const appId = manifest['id'] || entry;
      if (!PUBLISHED.has(appId)) continue;
      const moduleName = manifest.modules?.[0]?.name || appId.split('.').pop();
      const cleanName = moduleName.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_]/g, ' ');
      const desc = manifest['description'] || `${cleanName} — ${manifest.runtime || 'cross-platform'} app`;

      const license = manifest['license'] || manifest['x-license'] || 'FOSS';
      const projectLicense = manifest['project-license'] || '';

      index.push({
        id: appId,
        name: cleanName,
        description: desc,
        runtime: manifest.runtime || 'unknown',
        runtimeVersion: manifest['runtime-version'] || '',
        categories: manifest['categories'] || [],
        license: license,
        projectLicense: projectLicense,
        manifest: file,
        path: `${entry}/${file}`
      });
    } catch (e) {
      console.warn(`Skipping ${manifestPath}: ${e.message}`);
    }
  }
}

fs.writeFileSync(path.join(DOCS, 'search.json'), JSON.stringify(index, null, 2));
console.log(`Generated search index: ${index.length} app(s)`);
