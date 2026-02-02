/**
 * Sync transcripts from Render to local transcripts/ folder.
 * Run: npm run sync
 * Set RENDER_URL in .env or pass as env, e.g. RENDER_URL=https://call-transcripts.onrender.com
 */

const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

const RENDER_URL = process.env.RENDER_URL || 'https://call-transcripts.onrender.com';
const LOCAL_DIR = path.join(__dirname, 'transcripts');

if (!fs.existsSync(LOCAL_DIR)) {
  fs.mkdirSync(LOCAL_DIR, { recursive: true });
}

function get(url) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith('https') ? https : http;
    lib.get(url, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, data }));
    }).on('error', reject);
  });
}

async function main() {
  const base = RENDER_URL.replace(/\/$/, '');
  console.log(`Syncing from ${base} to ${LOCAL_DIR}...`);

  const listRes = await get(`${base}/transcripts/list`);
  if (listRes.status !== 200) {
    console.error('Failed to fetch file list:', listRes.status);
    process.exit(1);
  }

  let list;
  try {
    list = JSON.parse(listRes.data);
  } catch (e) {
    console.error('Invalid list response');
    process.exit(1);
  }

  const files = list.files || [];
  if (files.length === 0) {
    console.log('No transcripts on server.');
    return;
  }

  let downloaded = 0;
  for (const name of files) {
    if (!name.endsWith('.json') && !name.endsWith('.md')) continue;
    const localPath = path.join(LOCAL_DIR, name);
    if (fs.existsSync(localPath)) continue;

    const fileRes = await get(`${base}/transcripts/${encodeURIComponent(name)}`);
    if (fileRes.status !== 200) {
      console.warn(`Skip ${name}: ${fileRes.status}`);
      continue;
    }

    fs.writeFileSync(localPath, fileRes.data, 'utf8');
    console.log('  +', name);
    downloaded++;
  }

  if (downloaded === 0) {
    console.log('Already up to date.');
  } else {
    console.log(`Downloaded ${downloaded} file(s) to ${LOCAL_DIR}`);
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
