// Run: YT_CHANNEL_ID=UCxxxx PUBLIC_URL=https://your-public-host node youtube-feed-server.js
// Needs Node 18+. PUBLIC_URL must be reachable by YouTube's WebSub hub (HTTPS).
'use strict';

const http = require('http');
const fs = require('fs');
const crypto = require('crypto');

const CHANNEL_ID = process.env.YT_CHANNEL_ID;
const PUBLIC_URL = (process.env.PUBLIC_URL || '').replace(/\/$/, '');
const PORT = Number(process.env.PORT || 8787);
const ALLOW_ORIGIN = process.env.ALLOW_ORIGIN || '*';
const STORE = 'youtube-feed.json';
const SECRET = crypto.randomBytes(16).toString('hex');
const TOPIC = `https://www.youtube.com/xml/feeds/videos.xml?channel_id=${CHANNEL_ID}`;
const HUB = 'https://pubsubhubbub.appspot.com/subscribe';
const LEASE_SECONDS = 432000;

if (!/^UC[\w-]{22}$/.test(CHANNEL_ID || '')) throw new Error('Set a valid YT_CHANNEL_ID');

let videos = fs.existsSync(STORE) ? JSON.parse(fs.readFileSync(STORE, 'utf8')) : [];
const clients = new Set();

function parseEntries(xml) {
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => ({
    id: (e.match(/<yt:videoId>([\w-]+)<\/yt:videoId>/) || [])[1],
    title: ((e.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '')
      .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'"),
    published: (e.match(/<published>(.*?)<\/published>/) || [])[1]
  })).filter(v => v.id);
}

function addVideos(list) {
  const fresh = list.filter(v => !videos.some(x => x.id === v.id));
  if (!fresh.length) return;
  videos = [...fresh, ...videos].sort((a, b) => new Date(b.published) - new Date(a.published));
  fs.writeFileSync(STORE, JSON.stringify(videos));
  fresh.forEach(v => clients.forEach(res => res.write(`data: ${JSON.stringify(v)}\n\n`)));
}

async function seedFromFeed() {
  const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`);
  if (res.ok) addVideos(parseEntries(await res.text()));
}

async function subscribe() {
  if (!PUBLIC_URL) return console.warn('PUBLIC_URL not set: push disabled, polling only.');
  const body = new URLSearchParams({
    'hub.mode': 'subscribe', 'hub.topic': TOPIC, 'hub.callback': `${PUBLIC_URL}/websub`,
    'hub.verify': 'async', 'hub.secret': SECRET, 'hub.lease_seconds': String(LEASE_SECONDS)
  });
  const res = await fetch(HUB, { method: 'POST', body });
  console.log('WebSub subscribe status', res.status);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  res.setHeader('Access-Control-Allow-Origin', ALLOW_ORIGIN);

  if (url.pathname === '/websub' && req.method === 'GET') {
    if (url.searchParams.get('hub.topic') !== TOPIC) { res.writeHead(404); return res.end(); }
    res.writeHead(200); return res.end(url.searchParams.get('hub.challenge') || '');
  }

  if (url.pathname === '/websub' && req.method === 'POST') {
    const chunks = [];
    req.on('data', c => { chunks.push(c); if (Buffer.concat(chunks).length > 1e6) req.destroy(); });
    req.on('end', () => {
      const raw = Buffer.concat(chunks);
      const sig = (req.headers['x-hub-signature'] || '').replace('sha1=', '');
      const expected = crypto.createHmac('sha1', SECRET).update(raw).digest('hex');
      const ok = sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
      if (ok) addVideos(parseEntries(raw.toString('utf8')));
      res.writeHead(204); res.end();
    });
    return;
  }

  if (url.pathname === '/videos') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(videos));
  }

  if (url.pathname === '/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write(': connected\n\n');
    clients.add(res);
    const ping = setInterval(() => res.write(': ping\n\n'), 25000);
    req.on('close', () => { clearInterval(ping); clients.delete(res); });
    return;
  }

  res.writeHead(404); res.end();
});

server.listen(PORT, () => console.log(`Feed server on :${PORT}`));
seedFromFeed().catch(console.error);
subscribe().catch(console.error);
setInterval(() => subscribe().catch(console.error), (LEASE_SECONDS / 2) * 1000);
setInterval(() => seedFromFeed().catch(console.error), 5 * 60 * 1000); // fallback if a push is missed
