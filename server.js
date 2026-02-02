/**
 * Krisp Webhook Receiver
 * Receives "Transcript created" webhooks from Krisp and saves transcripts to disk.
 * Run: node server.js
 * Expose locally with ngrok: ngrok http 3847
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3847;
const SAVES_DIR = path.join(__dirname, 'transcripts');

if (!fs.existsSync(SAVES_DIR)) {
  fs.mkdirSync(SAVES_DIR, { recursive: true });
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeFilename(str) {
  return String(str || '')
    .replace(/[<>:"/\\|?*]/g, '-')
    .replace(/\s+/g, '_')
    .slice(0, 80) || 'transcript';
}

function extractTranscriptText(data) {
  if (typeof data === 'string') return data;
  if (!data || typeof data !== 'object') return '';

  // Common field names for transcript content
  const textFields = [
    'transcript', 'text', 'content', 'body', 'summary',
    'meeting_transcript', 'transcript_text', 'notes'
  ];
  for (const key of textFields) {
    if (data[key] && typeof data[key] === 'string') return data[key];
    if (data[key] && typeof data[key] === 'object' && data[key].text)
      return data[key].text;
  }

  // Nested transcript (e.g. data.meeting.transcript)
  if (data.meeting?.transcript) return data.meeting.transcript;
  if (data.event?.transcript) return data.event.transcript;
  if (data.payload?.transcript) return data.payload.transcript;

  return '';
}

function getMeetingTitle(data) {
  if (!data || typeof data !== 'object') return '';
  const titleFields = ['title', 'meeting_title', 'name', 'subject', 'topic'];
  for (const key of titleFields) {
    if (data[key] && typeof data[key] === 'string') return data[key];
  }
  if (data.meeting?.title) return data.meeting.title;
  if (data.event?.title) return data.event.title;
  return '';
}

function getMeetingDate(data) {
  if (!data || typeof data !== 'object') return '';
  const dateFields = ['created_at', 'date', 'timestamp', 'created', 'started_at'];
  for (const key of dateFields) {
    if (data[key]) return new Date(data[key]).toISOString().slice(0, 19).replace(/[:T]/g, '-');
  }
  return '';
}

const server = http.createServer((req, res) => {
  const send = (status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(typeof body === 'string' ? body : JSON.stringify(body));
  };

  if (req.method === 'GET' && (req.url === '/' || req.url === '/health')) {
    return send(200, { ok: true, message: 'Krisp webhook receiver is running' });
  }

  // List saved transcripts: JSON for sync script, HTML for browser
  if (req.method === 'GET' && (req.url === '/transcripts' || req.url === '/transcripts/list')) {
    try {
      const files = fs.readdirSync(SAVES_DIR)
        .filter(f => f.endsWith('.json') || f.endsWith('.md'))
        .sort()
        .reverse();
      if (req.url === '/transcripts/list' || (req.url === '/transcripts' && req.headers.accept && req.headers.accept.includes('application/json'))) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ files }));
        return;
      }
      const html = [
        '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Transcripts</title></head><body>',
        '<h1>Saved transcripts</h1><ul>',
        ...files.map(f => `<li><a href="/transcripts/${encodeURIComponent(f)}">${escapeHtml(f)}</a></li>`),
        '</ul></body></html>'
      ].join('');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    } catch (e) {
      return send(500, { error: 'Failed to list transcripts' });
    }
  }

  // Download a transcript file (safe: only .json/.md in SAVES_DIR)
  if (req.method === 'GET' && req.url.startsWith('/transcripts/')) {
    const name = path.basename(req.url.slice('/transcripts/'.length));
    if (!name || name.includes('..') || (!name.endsWith('.json') && !name.endsWith('.md'))) {
      return send(404, { error: 'Not found' });
    }
    const filePath = path.join(SAVES_DIR, name);
    if (!fs.existsSync(filePath)) return send(404, { error: 'Not found' });
    res.writeHead(200, {
      'Content-Type': name.endsWith('.json') ? 'application/json' : 'text/markdown; charset=utf-8',
      'Content-Disposition': `attachment; filename="${name}"`
    });
    res.end(fs.readFileSync(filePath, 'utf8'));
    return;
  }

  if (req.method !== 'POST' || req.url !== '/krisp-webhook') {
    return send(404, { error: 'Not found. POST to /krisp-webhook' });
  }

  let body = '';
  req.on('data', chunk => { body += chunk; });
  req.on('end', () => {
    let data;
    try {
      data = body ? JSON.parse(body) : {};
    } catch (e) {
      return send(400, { error: 'Invalid JSON' });
    }

    const ts = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    const meetingDate = getMeetingDate(data) || ts;
    const title = getMeetingTitle(data);
    const baseName = [meetingDate, safeFilename(title || 'meeting')].filter(Boolean).join('_');

    try {
      // 1. Save full payload
      const jsonPath = path.join(SAVES_DIR, `${baseName}.json`);
      let finalBase = baseName;
      let n = 0;
      while (fs.existsSync(path.join(SAVES_DIR, `${finalBase}.json`))) {
        n++;
        finalBase = `${baseName}_${n}`;
      }
      fs.writeFileSync(
        path.join(SAVES_DIR, `${finalBase}.json`),
        JSON.stringify(data, null, 2),
        'utf8'
      );

      // 2. Save readable transcript if we can extract text
      const text = extractTranscriptText(data);
      if (text.trim()) {
        const header = [
          `# ${title || 'Meeting transcript'}`,
          `Saved: ${new Date().toISOString()}`,
          '',
          '---',
          ''
        ].join('\n');
        fs.writeFileSync(
          path.join(SAVES_DIR, `${finalBase}.md`),
          header + text,
          'utf8'
        );
      }

      console.log(`Saved transcript: ${finalBase}`);
      send(200, { ok: true, saved: finalBase });
    } catch (err) {
      console.error(err);
      send(500, { error: 'Failed to save transcript' });
    }
  });
});

server.listen(PORT, () => {
  console.log(`Krisp webhook receiver listening on http://localhost:${PORT}`);
  console.log(`Webhook URL to use in Krisp: http://localhost:${PORT}/krisp-webhook`);
  console.log(`For use from the internet, expose with ngrok: ngrok http ${PORT}`);
});
