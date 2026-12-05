// Sudoku leaderboard API — Node.js + Express, no database.
// Scores are stored in a JSON file on the app disk (data/leaderboard.json).
// Note: if the app is redeployed or moved to another node, the file can reset.
const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'leaderboard.json');
const DIFFICULTIES = ['gampang', 'sedang', 'susah'];
const MAX_NAME = 20;
const MAX_STORED_PER_DIFFICULTY = 100;
const TOP_N = 10;

app.use(express.json({ limit: '8kb' }));

// Allow the Sudoku page (Muse artifact + Netlify) to call this API from the browser.
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// Tiny per-IP rate limit: 60 requests per minute.
const hits = new Map();
app.use((req, res, next) => {
  const now = Date.now();
  const ip = req.ip || 'unknown';
  const list = (hits.get(ip) || []).filter((t) => now - t < 60000);
  list.push(now);
  hits.set(ip, list);
  if (list.length > 60) return res.status(429).json({ error: 'terlalu banyak permintaan' });
  next();
});

function loadBoard() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const data = JSON.parse(raw);
    const board = {};
    for (const d of DIFFICULTIES) board[d] = Array.isArray(data[d]) ? data[d] : [];
    return board;
  } catch {
    return { gampang: [], sedang: [], susah: [] };
  }
}

function saveBoard(board) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(board, null, 2));
}

function cleanName(name) {
  if (typeof name !== 'string') return 'Pemain';
  const n = name.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME);
  return n || 'Pemain';
}

app.get('/health', (req, res) => res.json({ ok: true }));

// GET /leaderboard?difficulty=gampang  -> { difficulty, top: [{name, seconds, date}] }
app.get('/leaderboard', (req, res) => {
  const difficulty = String(req.query.difficulty || 'gampang').toLowerCase();
  if (!DIFFICULTIES.includes(difficulty)) {
    return res.status(400).json({ error: 'difficulty harus gampang, sedang, atau susah' });
  }
  const board = loadBoard();
  const top = [...board[difficulty]]
    .sort((a, b) => a.seconds - b.seconds)
    .slice(0, TOP_N);
  res.json({ difficulty, top });
});

// POST /score  { name, difficulty, seconds }  -> { rank } (rank 1-based in top 10, or null)
app.post('/score', (req, res) => {
  const { difficulty, seconds } = req.body || {};
  if (!DIFFICULTIES.includes(difficulty)) {
    return res.status(400).json({ error: 'difficulty harus gampang, sedang, atau susah' });
  }
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0 || seconds >= 3600) {
    return res.status(400).json({ error: 'seconds harus angka 1 sampai 3599' });
  }
  const board = loadBoard();
  const entry = { name: cleanName(req.body.name), seconds: Math.round(seconds), date: new Date().toISOString().slice(0, 10) };
  board[difficulty].push(entry);
  board[difficulty].sort((a, b) => a.seconds - b.seconds);
  board[difficulty] = board[difficulty].slice(0, MAX_STORED_PER_DIFFICULTY);
  saveBoard(board);
  const rank = board[difficulty].slice(0, TOP_N).findIndex((e) => e === entry) + 1;
  res.json({ ok: true, rank: rank || null });
});

app.listen(PORT, '0.0.0.0', () => console.log('sudoku leaderboard jalan di port ' + PORT));
