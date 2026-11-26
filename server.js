// Сервер: отдаёт страницу игры и передаёт ходы между игроками через WebSocket.
const express = require('express');
const http = require('http');
const path = require('path');
const { WebSocketServer } = require('ws');
const Checkers = require('./game.js');

const app = express();
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.get('/game.js', (req, res) => res.sendFile(path.join(__dirname, 'game.js')));

const server = http.createServer(app);
const wss = new WebSocketServer({ server });

// Комнаты: id -> { game, teams: { w: [...], b: [...] }, sockets }
const rooms = {};
const MAX_TEAM = 5;

function teamNames(room) {
  return { w: room.teams.w.map(p => p.name), b: room.teams.b.map(p => p.name) };
}

function broadcast(room) {
  for (const s of room.sockets) {
    s.send(JSON.stringify({ type: 'state', game: room.game, teams: teamNames(room), you: s.color }));
  }
}

wss.on('connection', (ws) => {
  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }

    if (msg.type === 'join') {
      const id = String(msg.room || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32);
      if (!id) return;
      const uid = String(msg.uid || '').slice(0, 40);
      const name = String(msg.name || 'Игрок').slice(0, 30);
      let room = rooms[id];
      if (!room) room = rooms[id] = { game: Checkers.newGame(), teams: { w: [], b: [] }, sockets: new Set() };

      // Уже в команде? Иначе — в команду, где меньше людей.
      let color = ['w', 'b'].find(c => room.teams[c].some(p => p.uid === uid));
      if (!color) {
        const t = room.teams.w.length <= room.teams.b.length ? 'w' : 'b';
        if (room.teams[t].length < MAX_TEAM) { room.teams[t].push({ uid, name }); color = t; }
      }
      ws.room = id;
      ws.uid = uid;
      ws.color = color || null; // null = зритель
      room.sockets.add(ws);
      broadcast(room);
      return;
    }

    const room = rooms[ws.room];
    if (!room) return;

    if (msg.type === 'move') {
      if (!ws.color || ws.color !== room.game.turn) return;
      if (Checkers.applyMove(room.game, msg.from, msg.to)) broadcast(room);
    }
    // Реакции-смайлики: отправляем всем в комнате (не чаще 1 раза в секунду)
    if (msg.type === 'react') {
      const i = Number(msg.i);
      const now = Date.now();
      if (!Number.isInteger(i) || i < 0 || i > 20 || now - (ws.lastReact || 0) < 1000) return;
      ws.lastReact = now;
      const who = [...room.teams.w, ...room.teams.b].find(p => p.uid === ws.uid);
      const out = JSON.stringify({ type: 'react', i, name: who ? who.name : 'Зритель' });
      for (const s of room.sockets) s.send(out);
    }
    if (msg.type === 'restart' && ws.color) {
      room.game = Checkers.newGame();
      broadcast(room);
    }
  });

  ws.on('close', () => {
    const room = rooms[ws.room];
    if (!room) return;
    room.sockets.delete(ws);
    // Если все ушли — удалить комнату через 30 минут
    if (room.sockets.size === 0) {
      setTimeout(() => {
        if (rooms[ws.room] === room && room.sockets.size === 0) delete rooms[ws.room];
      }, 30 * 60 * 1000);
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('Сервер работает на порту ' + PORT));
