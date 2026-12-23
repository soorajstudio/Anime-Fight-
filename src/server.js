const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const PORT = process.env.PORT || 3000;
const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const MEDIA_DIR = path.join(ROOT_DIR, 'media', 'videos');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const VIDEOS_META_FILE = path.join(DATA_DIR, 'videos.json');
const STATE_FILE = path.join(DATA_DIR, 'state.json');

for (const dir of [DATA_DIR, MEDIA_DIR]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

const DEFAULT_STATE = {
  likes: {
    'luffy-vs-naruto-ultimate': 1840,
    'luffy-vs-naruto-full': 1290,
    'luffy-vs-naruto-breakdown': 765,
    'goku-vs-saitama-10': 1421,
    'goku-ssj4-vs-saitama': 985
  },
  comments: {
    'luffy-vs-naruto-ultimate': [
      {
        id: 'c-ln1',
        author: 'Gear5_Joyboy',
        text: 'Luffy grabbing lightning while Naruto charges a Bijuudama is pure cinema!',
        likes: 48,
        createdAt: '2026-12-23T08:10:00Z'
      }
    ],
    'luffy-vs-naruto-full': [
      {
        id: 'c-ln2',
        author: 'KonohaPirate',
        text: 'The transition from Gear 4 Snakeman into Sage Mode clash was so smooth.',
        likes: 27,
        createdAt: '2026-12-23T08:45:00Z'
      }
    ],
    'goku-vs-saitama-10': [
      {
        id: 'c1',
        author: 'UltraInstinct_Kai',
        text: 'The shockwave choreography when Goku dodges the Serious Punch is insane!',
        likes: 42,
        createdAt: '2026-12-22T18:30:00Z'
      }
    ]
  },
  polls: [
    {
      id: 'poll-gojo-goku',
      fighterA: 'Gojo Satoru',
      universeA: 'Jujutsu Kaisen',
      fighterB: 'Son Goku (UI)',
      universeB: 'Dragon Ball Super',
      tagline: 'Can Ultra Instinct bypass Limitless & Infinity?',
      votes: 418,
      accent: '#00e5ff'
    },
    {
      id: 'poll-sukuna-madara',
      fighterA: 'Ryomen Sukuna',
      universeA: 'Jujutsu Kaisen',
      fighterB: 'Madara Uchiha',
      universeB: 'Naruto Shippuden',
      tagline: 'Malevolent Shrine vs Perfect Susanoo & Infinite Tsukuyomi.',
      votes: 352,
      accent: '#ff3b5c'
    },
    {
      id: 'poll-naruto-ichigo',
      fighterA: 'Naruto (Baryon Mode)',
      universeA: 'Boruto / Naruto',
      fighterB: 'Ichigo (True Bankai)',
      universeB: 'Bleach: TYBW',
      tagline: 'High-speed spiritual & chakra clash across dimensions.',
      votes: 289,
      accent: '#ff9f1c'
    },
    {
      id: 'poll-saitama-beerus',
      fighterA: 'Saitama',
      universeA: 'One Punch Man',
      fighterB: 'Lord Beerus',
      universeB: 'Dragon Ball Super',
      tagline: 'Gag-level limitless strength vs God of Destruction Hakai.',
      votes: 505,
      accent: '#a855f7'
    }
  ]
};

function loadState() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    }
  } catch (err) {
    console.error('Failed to read state.json, using default:', err.message);
  }
  saveState(DEFAULT_STATE);
  return JSON.parse(JSON.stringify(DEFAULT_STATE));
}

function saveState(state) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf8');
}

function loadCuratedVideos() {
  try {
    if (fs.existsSync(VIDEOS_META_FILE)) {
      return JSON.parse(fs.readFileSync(VIDEOS_META_FILE, 'utf8'));
    }
  } catch (err) {
    console.error('Failed to read data/videos.json:', err.message);
  }
  return [];
}

let appState = loadState();

function getVideoList() {
  const curated = loadCuratedVideos();
  const curatedByFilename = new Map(curated.map((v) => [v.filename, v]));

  const mediaFiles = fs.existsSync(MEDIA_DIR)
    ? fs.readdirSync(MEDIA_DIR).filter((f) => f.toLowerCase().endsWith('.mp4'))
    : [];

  const rootFiles = fs
    .readdirSync(ROOT_DIR)
    .filter((f) => f.toLowerCase().endsWith('.mp4'))
    .map((f) => ({ filename: f, location: 'root' }));

  const available = [
    ...mediaFiles.map((f) => ({ filename: f, location: 'media' })),
    ...rootFiles
  ];

  const availableMap = new Map(available.map((item) => [item.filename, item]));
  const result = [];

  for (const v of curated) {
    const match = availableMap.get(v.filename);
    if (match) {
      const urlPrefix = match.location === 'media' ? '/media/videos/' : '/media/root/';
      result.push({
        ...v,
        url: `${urlPrefix}${encodeURIComponent(v.filename)}`,
        likes: appState.likes[v.id] ?? 0,
        comments: appState.comments[v.id] ?? []
      });
    }
  }

  for (const item of available) {
    if (!curatedByFilename.has(item.filename)) {
      const base = path.basename(item.filename, path.extname(item.filename));
      const id =
        base
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 48) || `video-${result.length + 1}`;
      const urlPrefix = item.location === 'media' ? '/media/videos/' : '/media/root/';
      result.push({
        id,
        filename: item.filename,
        title: base,
        fighterA: 'Anime Fighter A',
        universeA: 'Crossover',
        fighterB: 'Anime Fighter B',
        universeB: 'Multiverse',
        creator: 'Community Upload',
        tag: 'NEW DROP',
        accent: '#00e5ff',
        description: 'Newly uploaded AI anime crossover battle.',
        url: `${urlPrefix}${encodeURIComponent(item.filename)}`,
        likes: appState.likes[id] ?? 0,
        comments: appState.comments[id] ?? []
      });
    }
  }

  return result;
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 1e6) {
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function streamVideo(req, res, filePath) {
  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404);
      res.end('Video not found');
      return;
    }

    const total = stats.size;
    const range = req.headers.range;

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : Math.min(start + 1024 * 1024 * 2 - 1, total - 1);

      if (isNaN(start) || isNaN(end) || start >= total || end >= total || start > end) {
        res.writeHead(416, { 'Content-Range': `bytes */${total}` });
        res.end();
        return;
      }

      const chunkSize = end - start + 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${total}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': 'video/mp4',
        'Cache-Control': 'public, max-age=3600'
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
    } else {
      res.writeHead(200, {
        'Content-Length': total,
        'Content-Type': 'video/mp4',
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=3600'
      });
      fs.createReadStream(filePath).pipe(res);
    }
  });
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;

  try {
    if (pathname.startsWith('/media/videos/')) {
      const filename = decodeURIComponent(pathname.slice('/media/videos/'.length));
      const resolved = path.resolve(MEDIA_DIR, filename);
      if (!resolved.startsWith(MEDIA_DIR) || !resolved.toLowerCase().endsWith('.mp4')) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      return streamVideo(req, res, resolved);
    }

    if (pathname.startsWith('/media/root/')) {
      const filename = decodeURIComponent(pathname.slice('/media/root/'.length));
      const resolved = path.resolve(ROOT_DIR, filename);
      if (!resolved.startsWith(ROOT_DIR) || !resolved.toLowerCase().endsWith('.mp4')) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      return streamVideo(req, res, resolved);
    }

    if (pathname === '/api/videos' && req.method === 'GET') {
      return sendJson(res, 200, { videos: getVideoList() });
    }

    if (pathname === '/api/polls' && req.method === 'GET') {
      return sendJson(res, 200, { polls: appState.polls });
    }

    if (pathname === '/api/polls' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const fighterA = String(body.fighterA || '').trim().slice(0, 40);
      const universeA = String(body.universeA || 'Anime').trim().slice(0, 32);
      const fighterB = String(body.fighterB || '').trim().slice(0, 40);
      const universeB = String(body.universeB || 'Anime').trim().slice(0, 32);
      const tagline = String(body.tagline || 'Fan-requested crossover showdown!').trim().slice(0, 120);

      if (!fighterA || !fighterB) {
        return sendJson(res, 400, { error: 'Both fighters are required.' });
      }

      const accents = ['#00e5ff', '#ff3b5c', '#ff9f1c', '#a855f7', '#22c55e'];
      const newPoll = {
        id: `poll-${Date.now()}`,
        fighterA,
        universeA,
        fighterB,
        universeB,
        tagline,
        votes: 1,
        accent: accents[appState.polls.length % accents.length]
      };
      appState.polls.unshift(newPoll);
      saveState(appState);
      return sendJson(res, 201, { poll: newPoll, polls: appState.polls });
    }

    const voteMatch = pathname.match(/^\/api\/polls\/([^/]+)\/vote$/);
    if (voteMatch && req.method === 'POST') {
      const pollId = decodeURIComponent(voteMatch[1]);
      const body = await readJsonBody(req);
      const delta = body.delta === -1 ? -1 : 1;
      const poll = appState.polls.find((p) => p.id === pollId);
      if (!poll) {
        return sendJson(res, 404, { error: 'Poll not found' });
      }
      poll.votes = Math.max(0, poll.votes + delta);
      saveState(appState);
      return sendJson(res, 200, { poll, polls: appState.polls });
    }

    const likeMatch = pathname.match(/^\/api\/videos\/([^/]+)\/like$/);
    if (likeMatch && req.method === 'POST') {
      const videoId = decodeURIComponent(likeMatch[1]);
      const body = await readJsonBody(req);
      const delta = body.delta === -1 ? -1 : 1;
      appState.likes[videoId] = Math.max(0, (appState.likes[videoId] ?? 0) + delta);
      saveState(appState);
      return sendJson(res, 200, { id: videoId, likes: appState.likes[videoId] });
    }

    const commentMatch = pathname.match(/^\/api\/videos\/([^/]+)\/comments$/);
    if (commentMatch && req.method === 'POST') {
      const videoId = decodeURIComponent(commentMatch[1]);
      const body = await readJsonBody(req);
      const author = String(body.author || 'AnimeFan').trim().slice(0, 32) || 'AnimeFan';
      const text = String(body.text || '').trim().slice(0, 500);
      if (!text) {
        return sendJson(res, 400, { error: 'Comment text cannot be empty.' });
      }
      if (!appState.comments[videoId]) {
        appState.comments[videoId] = [];
      }
      const comment = {
        id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        author,
        text,
        likes: 0,
        createdAt: new Date().toISOString()
      };
      appState.comments[videoId].unshift(comment);
      saveState(appState);
      return sendJson(res, 201, { comment, comments: appState.comments[videoId] });
    }

    const commentLikeMatch = pathname.match(/^\/api\/videos\/([^/]+)\/comments\/([^/]+)\/like$/);
    if (commentLikeMatch && req.method === 'POST') {
      const videoId = decodeURIComponent(commentLikeMatch[1]);
      const commentId = decodeURIComponent(commentLikeMatch[2]);
      const list = appState.comments[videoId] || [];
      const comment = list.find((c) => c.id === commentId);
      if (!comment) {
        return sendJson(res, 404, { error: 'Comment not found' });
      }
      comment.likes = (comment.likes || 0) + 1;
      saveState(appState);
      return sendJson(res, 200, { comment });
    }

    const targetPath = pathname === '/' ? '/index.html' : pathname;
    const filePath = path.resolve(PUBLIC_DIR, `.${targetPath}`);
    if (!filePath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    fs.readFile(filePath, (err, content) => {
      if (err) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      res.end(content);
    });
  } catch (err) {
    console.error(err);
    sendJson(res, 500, { error: 'Internal server error' });
  }
});

server.listen(PORT, () => {
  console.log(`AnimeClash AI server running at http://localhost:${PORT}`);
});
