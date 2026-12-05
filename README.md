# Sudoku Leaderboard API

API kecil buat papan peringkat game Sudoku. Jalan di Altare (Always Free, Node.js 22).

## Endpoint

- `GET /health` — cek hidup.
- `GET /leaderboard?difficulty=gampang|sedang|susah` — top 10 waktu tercepat.
- `POST /score` — kirim skor, body JSON `{ "name": "Zeph", "difficulty": "gampang", "seconds": 123 }`.

## Penyimpanan

Skor disimpan di file `data/leaderboard.json` di disk aplikasi. Kalau aplikasi di-deploy ulang atau pindah node, file bisa ke-reset. Buat leaderboard serius, pindah ke Postgres.
