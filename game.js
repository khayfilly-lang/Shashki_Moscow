// Правила шашек (русские шашки). Этот файл используют и сервер, и браузер.
(function (root) {
  const DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const inB = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;

  function newGame() {
    const board = [];
    for (let r = 0; r < 8; r++) {
      board.push([]);
      for (let c = 0; c < 8; c++) {
        let p = null;
        if ((r + c) % 2 === 1) {
          if (r < 3) p = { c: 'b', k: false };
          else if (r > 4) p = { c: 'w', k: false };
        }
        board[r].push(p);
      }
    }
    return { board, turn: 'w', chain: null, winner: null };
  }

  // Взятия для шашки p на клетке (r,c)
  function capturesFrom(b, r, c, p) {
    const res = [];
    for (const [dr, dc] of DIRS) {
      if (p.k) {
        let rr = r + dr, cc = c + dc;
        while (inB(rr, cc) && !b[rr][cc]) { rr += dr; cc += dc; }
        if (inB(rr, cc) && b[rr][cc].c !== p.c && !b[rr][cc].x) {
          let tr = rr + dr, tc = cc + dc;
          while (inB(tr, tc) && !b[tr][tc]) {
            res.push({ to: [tr, tc], cap: [rr, cc] });
            tr += dr; tc += dc;
          }
        }
      } else {
        const mr = r + dr, mc = c + dc, tr = r + 2 * dr, tc = c + 2 * dc;
        if (inB(tr, tc) && b[mr][mc] && b[mr][mc].c !== p.c && !b[mr][mc].x && !b[tr][tc]) {
          res.push({ to: [tr, tc], cap: [mr, mc] });
        }
      }
    }
    return res;
  }

  // Обычные ходы (без взятия)
  function simpleMoves(b, r, c, p) {
    const res = [];
    for (const [dr, dc] of DIRS) {
      if (p.k) {
        let tr = r + dr, tc = c + dc;
        while (inB(tr, tc) && !b[tr][tc]) { res.push({ to: [tr, tc] }); tr += dr; tc += dc; }
      } else {
        const fwd = p.c === 'w' ? -1 : 1;
        if (dr !== fwd) continue;
        const tr = r + dr, tc = c + dc;
        if (inB(tr, tc) && !b[tr][tc]) res.push({ to: [tr, tc] });
      }
    }
    return res;
  }

  // Все разрешённые ходы: { "r,c": [ходы] }. Бить обязательно.
  function legalMoves(g) {
    const b = g.board, out = {};
    if (g.chain) {
      const [r, c] = g.chain;
      out[r + ',' + c] = capturesFrom(b, r, c, b[r][c]);
      return out;
    }
    let anyCap = false;
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const p = b[r][c];
      if (!p || p.c !== g.turn) continue;
      const caps = capturesFrom(b, r, c, p);
      if (caps.length) { anyCap = true; out[r + ',' + c] = caps; }
    }
    if (anyCap) return out;
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const p = b[r][c];
      if (!p || p.c !== g.turn) continue;
      const sm = simpleMoves(b, r, c, p);
      if (sm.length) out[r + ',' + c] = sm;
    }
    return out;
  }

  // Сделать ход. Возвращает true, если ход разрешён.
  function applyMove(g, from, to) {
    if (g.winner) return false;
    const moves = legalMoves(g)[from[0] + ',' + from[1]];
    if (!moves) return false;
    const m = moves.find(m => m.to[0] === to[0] && m.to[1] === to[1]);
    if (!m) return false;
    const b = g.board, p = b[from[0]][from[1]];
    b[to[0]][to[1]] = p;
    b[from[0]][from[1]] = null;
    if ((p.c === 'w' && to[0] === 0) || (p.c === 'b' && to[0] === 7)) p.k = true;
    if (m.cap) {
      b[m.cap[0]][m.cap[1]].x = true; // побитая шашка снимается в конце хода
      if (capturesFrom(b, to[0], to[1], p).length) { g.chain = to; return true; }
    }
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (b[r][c] && b[r][c].x) b[r][c] = null;
    g.chain = null;
    g.turn = g.turn === 'w' ? 'b' : 'w';
    if (Object.keys(legalMoves(g)).length === 0) g.winner = p.c;
    return true;
  }

  const api = { newGame, legalMoves, applyMove };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Checkers = api;
})(this);
