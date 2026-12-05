import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bot, ChevronLeft, ChevronRight, Crown, Flag, Handshake, Moon, RotateCcw, Sun, Undo2, Users, Volume2, VolumeX, Eye, Play, Trophy, X, Lock, Star, Lightbulb, RotateCcw as RetryIcon, Check, GraduationCap, Home, BarChart3, Sparkles, Target } from 'lucide-react';

type Color = 'W' | 'B';
type Piece = { color: Color; king: boolean } | null;
type Board = Piece[];
type Move = { from: number; path: number[]; captured: number[] };
type Cadence = 'blitz' | 'rapide' | 'longue' | 'none';
type Level = 'facile' | 'moyen' | 'fort' | 'max';
type Mode = 'ai' | 'local' | 'analyse';
const rc = (i: number) => ({ r: Math.floor(i / 10), c: i % 10 });
const idx = (r: number, c: number) => r * 10 + c;
const inside = (r: number, c: number) => r >= 0 && r < 10 && c >= 0 && c < 10;
const opp = (c: Color): Color => (c === 'W' ? 'B' : 'W');
const MANOURY = (() => {
  const a = new Array(101).fill(-1); const inv = new Array(101).fill(-1);
  for (let r = 0; r < 10; r++) { const darks: number[] = []; for (let c = 0; c < 10; c++) if ((r + c) % 2 === 1) darks.push(idx(r, c)); darks.forEach((pos, k) => { const n = r * 5 + k + 1; a[pos] = n; inv[n] = pos; }); }
  return { fromIdx: a, fromNum: inv };
})();
const man = (i: number) => MANOURY.fromIdx[i];
const fromMan = (n: number) => MANOURY.fromNum[n];
function initialBoard(): Board { const b: Board = Array(100).fill(null); for (let r = 0; r < 4; r++) for (let c = 0; c < 10; c++) if ((r + c) % 2 === 1) b[idx(r, c)] = { color: 'B', king: false }; for (let r = 6; r < 10; r++) for (let c = 0; c < 10; c++) if ((r + c) % 2 === 1) b[idx(r, c)] = { color: 'W', king: false }; return b; }
function boardKey(b: Board, turn: Color) { let s = turn; for (let i = 0; i < 100; i++) { const p = b[i]; s += !p ? '.' : p.color === 'W' ? (p.king ? 'W' : 'w') : (p.king ? 'B' : 'b'); } return s; }
function applyMove(board: Board, m: Move): Board { const nb = board.slice(); const piece = nb[m.from]!; nb[m.from] = null; for (const c of m.captured) nb[c] = null; const last = m.path[m.path.length - 1]; const { r } = rc(last); let np = piece; if (!piece.king && ((piece.color === 'W' && r === 0) || (piece.color === 'B' && r === 9))) np = { color: piece.color, king: true }; nb[last] = np; return nb; }
function notation(m: Move) { const nums = m.path.map(man); return m.captured.length > 0 ? nums.join('x') : nums.join('-'); }
function isOccupied(board: Board, sq: number, from: number, visited: Set<number>, captured: Set<number>) { if (captured.has(sq)) return true; if (board[sq] == null) return false; if (sq === from) return false; if (visited.has(sq)) return false; return true; }
function genCaptures(board: Board, from: number, piece: Exclude<Piece, null>, capturedSet: Set<number>, visited: Set<number>, path: number[], captured: number[], out: Move[]) {
  const cur = path[path.length - 1]; const { r: cr, c: cc } = rc(cur); let found = false; const DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  if (!piece.king) { for (const [dr, dc] of DIRS) { const ar = cr + dr, ac = cc + dc, br = cr + 2 * dr, bc = cc + 2 * dc; if (!inside(ar, ac) || !inside(br, bc)) continue; const a = idx(ar, ac), b = idx(br, bc); if (!isOccupied(board, a, from, visited, capturedSet)) continue; const ap = board[a]; if (!ap || ap.color === piece.color) continue; if (isOccupied(board, b, from, visited, capturedSet)) continue; if (visited.has(b)) continue; found = true; const nc = new Set(capturedSet); nc.add(a); const nv = new Set(visited); nv.add(b); genCaptures(board, from, piece, nc, nv, [...path, b], [...captured, a], out); } }
  else { for (const [dr, dc] of DIRS) { let step = 1; let victim = -1; while (true) { const rr = cr + dr * step, cc2 = cc + dc * step; if (!inside(rr, cc2)) break; const sq = idx(rr, cc2); if (!isOccupied(board, sq, from, visited, capturedSet)) { step++; continue; } const p = board[sq]; if (!p || p.color === piece.color) break; victim = sq; break; } if (victim === -1) continue; const { r: vr, c: vc } = rc(victim); let step2 = 1; while (true) { const rr = vr + dr * step2, cc2 = vc + dc * step2; if (!inside(rr, cc2)) break; const land = idx(rr, cc2); if (isOccupied(board, land, from, visited, capturedSet)) break; if (!visited.has(land)) { found = true; const nc = new Set(capturedSet); nc.add(victim); const nv = new Set(visited); nv.add(land); genCaptures(board, from, piece, nc, nv, [...path, land], [...captured, victim], out); } step2++; } } }
  if (!found && path.length > 1) out.push({ from, path: [...path], captured: [...captured] });
}
function legalMoves(board: Board, turn: Color): Move[] {
  const caps: Move[] = []; for (let i = 0; i < 100; i++) { const p = board[i]; if (!p || p.color !== turn) continue; genCaptures(board, i, p, new Set(), new Set([i]), [i], [], caps); }
  if (caps.length) { const mx = Math.max(...caps.map(m => m.captured.length)); return caps.filter(m => m.captured.length === mx); }
  const quiet: Move[] = []; for (let i = 0; i < 100; i++) { const p = board[i]; if (!p || p.color !== turn) continue; const { r, c } = rc(i); if (!p.king) { const dr = turn === 'W' ? -1 : 1; for (const dc of [-1, 1]) { const nr = r + dr, nc = c + dc; if (inside(nr, nc) && board[idx(nr, nc)] == null) quiet.push({ from: i, path: [i, idx(nr, nc)], captured: [] }); } } else { for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) { let step = 1; while (true) { const nr = r + dr * step, nc = c + dc * step; if (!inside(nr, nc)) break; const dest = idx(nr, nc); if (board[dest] != null) break; quiet.push({ from: i, path: [i, dest], captured: [] }); step++; } } } }
  return quiet;
}
function evaluate(board: Board): number { let s = 0; for (let i = 0; i < 100; i++) { const p = board[i]; if (!p) continue; const { r, c } = rc(i); const centre = (r >= 3 && r <= 6 && c >= 2 && c <= 7) ? 7 : (r >= 2 && r <= 7 && c >= 1 && c <= 8 ? 3 : 0); let v = 0; if (p.king) v = 300 + centre; else if (p.color === 'W') v = 100 + (9 - r) * 6 + centre + (r === 9 ? 4 : 0); else v = 100 + r * 6 + centre + (r === 0 ? 4 : 0); s += p.color === 'W' ? v : -v; } return s; }
class TimeoutErr extends Error {}
function search(board: Board, turn: Color, depth: number, alpha: number, beta: number, deadline: number, tt: Map<string, { d: number; s: number; f: number }>, nodes: { n: number }, ply: number): number { nodes.n++; if ((nodes.n & 1023) === 0 && Date.now() > deadline) throw new TimeoutErr(); const key = boardKey(board, turn); const hit = tt.get(key); if (hit && hit.d >= depth) { if (hit.f === 0) return hit.s; if (hit.f === 1 && hit.s > alpha) alpha = hit.s; if (hit.f === 2 && hit.s < beta) beta = hit.s; if (alpha >= beta) return hit.s; } const moves = legalMoves(board, turn); if (moves.length === 0) return -10000 + ply; if (depth <= 0) { const hasCap = moves.some(m => m.captured.length > 0); if (!hasCap) { const ev = turn === 'W' ? evaluate(board) : -evaluate(board); return ev + moves.length * 2; } depth = 1; } moves.sort((a, b) => b.captured.length - a.captured.length || (b.path.length - a.path.length)); let best = -Infinity; let origAlpha = alpha; for (const m of moves) { const nb = applyMove(board, m); const sc = -search(nb, opp(turn), depth - 1, -beta, -alpha, deadline, tt, nodes, ply + 1); if (sc > best) best = sc; if (sc > alpha) alpha = sc; if (alpha >= beta) break; } const flag = best <= origAlpha ? 2 : best >= beta ? 1 : 0; tt.set(key, { d: depth, s: best, f: flag }); return best; }
function findBestMove(board: Board, turn: Color, level: Level): Move | null { const moves = legalMoves(board, turn); if (!moves.length) return null; if (level === 'facile' && Math.random() < 0.28) return moves[Math.floor(Math.random() * moves.length)]; const cfg = level === 'facile' ? { d: 3, t: 450 } : level === 'moyen' ? { d: 5, t: 900 } : level === 'fort' ? { d: 6, t: 1600 } : { d: 7, t: 2600 }; const deadline = Date.now() + cfg.t; const tt = new Map(); const nodes = { n: 0 }; let best: Move = moves[0]; try { for (let depth = 1; depth <= cfg.d; depth++) { let curBest = best; let curScore = -Infinity; let a = -Infinity; const ordered = [...moves].sort((x, y) => y.captured.length - x.captured.length); for (const m of ordered) { const nb = applyMove(board, m); const sc = -search(nb, opp(turn), depth - 1, -Infinity, -a, deadline, tt, nodes, 1); if (sc > curScore) { curScore = sc; curBest = m; } if (sc > a) a = sc; } best = curBest; if (Date.now() > deadline) break; } } catch (e) { if (!(e instanceof TimeoutErr)) throw e; } if (level === 'facile' && Math.random() < 0.25) { const near = moves.slice(0, 3); return near[Math.floor(Math.random() * near.length)]; } return best; }

// ---------- TRAINING DATA ----------
type Ex = { prompt: string; pieces: [number, Color, boolean][]; solutions?: number[][]; target?: number; hint: string; wrong: string };
type Lesson = { id: number; chapter: number; title: string; intro: string; exercises: Ex[]; exam?: boolean };
function B(pieces: [number, Color, boolean][]): Board { const b: Board = Array(100).fill(null); for (const [m, c, k] of pieces) b[fromMan(m)] = { color: c, king: k }; return b; }
const CHAPTERS = [
  { n: 1, title: 'Les bases', desc: 'Plateau, pion, prises simples.' },
  { n: 2, title: 'La rafle', desc: 'Prise obligatoire, majorité, blocage.' },
  { n: 3, title: 'La dame', desc: 'Dame volante et promotion.' },
  { n: 4, title: 'Gagner', desc: 'Blocage, sacrifice, finales.' },
  { n: 5, title: 'Maîtrise', desc: 'Meilleure rafle, mat en 2, examen.' },
];
const LESSONS: Lesson[] = [
  { id: 1, chapter: 1, title: 'Le plateau', intro: 'Les cases sombres sont numérotées de 1 à 50, de haut en bas. Seules ces cases servent au jeu.', exercises: [
    { prompt: 'Touche la case 28.', pieces: [], target: 28, hint: 'Compte les cases sombres : la 28 est au milieu.', wrong: 'Ce n’est pas la 28. Regarde les petits numéros sur les cases.' },
    { prompt: 'Touche la case 7.', pieces: [], target: 7, hint: 'La 7 est dans la 2e rangée, près du haut.', wrong: 'Ce n’est pas la 7. Cherche près du haut du plateau.' },
    { prompt: 'Touche la case 41.', pieces: [], target: 41, hint: 'La 41 est en bas, première case sombre de la rangée.', wrong: 'Ce n’est pas la 41. Cherche en bas à gauche.' },
  ]},
  { id: 2, chapter: 1, title: 'Le pion avance', intro: 'Un pion avance d’une case en diagonale, vers l’avant. Les Blancs montent, les Noirs descendent.', exercises: [
    { prompt: 'Avance le pion blanc d’une case.', pieces: [[33, 'W', false]], solutions: [[33, 28], [33, 29]], hint: 'Le pion en 33 peut aller en 28 ou en 29.', wrong: 'Un pion avance d’une seule case en diagonale vers l’avant.' },
    { prompt: 'Avance le pion blanc d’une case.', pieces: [[38, 'W', false]], solutions: [[38, 32], [38, 33]], hint: 'Depuis la 38, regarde les deux cases devant.', wrong: 'Une seule case en diagonale vers l’avant.' },
    { prompt: 'Avance le pion blanc d’une case.', pieces: [[44, 'W', false]], solutions: [[44, 39], [44, 40]], hint: 'Depuis la 44, les deux cases devant sont libres.', wrong: 'Une seule case en diagonale vers l’avant.' },
  ]},
  { id: 3, chapter: 1, title: 'Le pion prend', intro: 'Pour prendre, saute par-dessus la pièce adverse vers la case libre juste derrière elle.', exercises: [
    { prompt: 'Prends la pièce noire.', pieces: [[28, 'W', false], [23, 'B', false]], solutions: [[28, 19]], hint: 'Saute par-dessus la pièce en 23 pour arriver en 19.', wrong: 'Il faut sauter par-dessus la pièce noire vers la case libre derrière.' },
    { prompt: 'Prends la pièce noire.', pieces: [[29, 'W', false], [24, 'B', false]], solutions: [[29, 20]], hint: 'Saute par-dessus la pièce en 24.', wrong: 'Saute par-dessus la pièce noire, ne t’arrête pas sur elle.' },
    { prompt: 'Prends la pièce noire.', pieces: [[31, 'W', false], [27, 'B', false]], solutions: [[31, 22]], hint: 'Saute par-dessus la pièce en 27.', wrong: 'La prise se fait en sautant par-dessus.' },
  ]},
  { id: 4, chapter: 1, title: 'La prise arrière', intro: 'Surprise : le pion prend aussi vers l’arrière. Une pièce derrière toi peut être prise.', exercises: [
    { prompt: 'Prends vers l’arrière.', pieces: [[28, 'W', false], [33, 'B', false]], solutions: [[28, 39]], hint: 'La pièce noire est derrière toi, en 33. Saute vers la 39.', wrong: 'Le pion prend aussi vers l’arrière. Regarde derrière ton pion.' },
    { prompt: 'Prends vers l’arrière.', pieces: [[32, 'W', false], [37, 'B', false]], solutions: [[32, 41]], hint: 'Saute par-dessus la pièce en 37 vers la 41.', wrong: 'Cherche la pièce noire derrière ton pion.' },
    { prompt: 'Prends vers l’arrière.', pieces: [[29, 'W', false], [34, 'B', false]], solutions: [[29, 40]], hint: 'La pièce en 34 est derrière toi.', wrong: 'Le pion prend dans les 4 directions.' },
  ]},
  { id: 5, chapter: 2, title: 'Prise obligatoire', intro: 'Quand une prise existe, tu DOIS prendre. Un coup calme est refusé par les règles.', exercises: [
    { prompt: 'Tu dois prendre. Trouve la prise.', pieces: [[28, 'W', false], [35, 'W', false], [23, 'B', false]], solutions: [[28, 19]], hint: 'Seul le pion en 28 peut prendre. Joue-le.', wrong: 'Ici tu dois prendre, la prise est obligatoire. Le coup calme est refusé.' },
    { prompt: 'Tu dois prendre. Trouve la prise.', pieces: [[29, 'W', false], [36, 'W', false], [24, 'B', false]], solutions: [[29, 20]], hint: 'Seul le pion en 29 peut prendre.', wrong: 'Ici tu dois prendre, la prise est obligatoire.' },
    { prompt: 'Tu dois prendre. Trouve la prise.', pieces: [[31, 'W', false], [38, 'W', false], [27, 'B', false]], solutions: [[31, 22]], hint: 'Seul le pion en 31 peut prendre.', wrong: 'Ici tu dois prendre, la prise est obligatoire.' },
  ]},
  { id: 6, chapter: 2, title: 'Rafle multiple', intro: 'Après une prise, si tu peux encore prendre, tu continues. Clique sur chaque atterrissage, l’un après l’autre.', exercises: [
    { prompt: 'Enchaîne 2 prises.', pieces: [[28, 'W', false], [23, 'B', false], [14, 'B', false]], solutions: [[28, 19, 10]], hint: 'D’abord 19, puis 10.', wrong: 'Continue la rafle : après la première prise, cherche la suivante.' },
    { prompt: 'Enchaîne 2 prises.', pieces: [[31, 'W', false], [27, 'B', false], [18, 'B', false]], solutions: [[31, 22, 13]], hint: 'D’abord 22, puis 13.', wrong: 'Ne t’arrête pas après une prise, la rafle continue.' },
    { prompt: 'Enchaîne 2 prises.', pieces: [[33, 'W', false], [28, 'B', false], [17, 'B', false]], solutions: [[33, 22, 12]], hint: 'D’abord 22, puis 12.', wrong: 'La rafle ne s’arrête que quand il n’y a plus de prise.' },
  ]},
  { id: 7, chapter: 2, title: 'Rafle longue', intro: 'Une rafle peut prendre 3 pièces ou plus. Prends ton temps, suis le chemin.', exercises: [
    { prompt: 'Rafle de 3 prises.', pieces: [[38, 'W', false], [33, 'B', false], [23, 'B', false], [13, 'B', false]], solutions: [[38, 28, 18, 9]], hint: 'Chemin : 28, puis 18, puis 9.', wrong: 'Continue : il reste une prise après ton atterrissage.' },
    { prompt: 'Rafle de 3 prises.', pieces: [[35, 'W', false], [30, 'B', false], [20, 'B', false], [10, 'B', false]], solutions: [[35, 25, 15, 5]], hint: 'Chemin : 25, puis 15, puis 5.', wrong: 'Continue la rafle jusqu’au bout.' },
    { prompt: 'Rafle de 3 prises.', pieces: [[41, 'W', false], [36, 'B', false], [27, 'B', false], [17, 'B', false]], solutions: [[41, 31, 22, 12]], hint: 'Chemin : 31, puis 22, puis 12.', wrong: 'Il reste une prise, ne t’arrête pas.' },
  ]},
  { id: 8, chapter: 2, title: 'Règle de la majorité', intro: 'Si deux prises sont possibles, seule la plus longue est légale. Tu dois prendre le plus de pièces.', exercises: [
    { prompt: 'Choisis la plus longue rafle.', pieces: [[28, 'W', false], [23, 'B', false], [33, 'B', false], [34, 'B', false]], solutions: [[28, 39, 30]], hint: 'La rafle vers l’arrière prend 2 pièces, l’autre 1 seule.', wrong: 'La majorité : tu dois prendre 2 pièces, pas 1. Recommence.' },
    { prompt: 'Choisis la plus longue rafle.', pieces: [[31, 'W', false], [26, 'B', false], [36, 'B', false], [37, 'B', false]], solutions: [[31, 41, 32]], hint: 'La rafle vers le bas prend 2 pièces.', wrong: 'La majorité : tu dois prendre 2 pièces, pas 1.' },
    { prompt: 'Choisis la plus longue rafle.', pieces: [[34, 'W', false], [29, 'B', false], [39, 'B', false], [40, 'B', false]], solutions: [[34, 44, 35]], hint: 'La rafle vers le bas prend 2 pièces.', wrong: 'La majorité : tu dois prendre 2 pièces, pas 1.' },
  ]},
  { id: 9, chapter: 2, title: 'Pièce capturée bloque', intro: 'Une pièce déjà prise reste sur le plateau jusqu’à la fin du coup. Elle bloque le passage : on ne repasse pas par elle.', exercises: [
    { prompt: 'Termine la rafle sans repasser par la pièce prise.', pieces: [[31, 'W', false], [27, 'B', false], [18, 'B', false], [17, 'B', false]], solutions: [[31, 22, 13], [31, 22, 12]], hint: 'Après 22, tu peux aller en 13 ou en 12, pas en arrière.', wrong: 'La pièce déjà prise bloque : tu ne peux pas repasser par elle.' },
    { prompt: 'Termine la rafle sans repasser par la pièce prise.', pieces: [[28, 'W', false], [23, 'B', false], [14, 'B', false], [13, 'B', false]], solutions: [[28, 19, 10], [28, 19, 8]], hint: 'Après 19, choisis 10 ou 8.', wrong: 'La pièce déjà prise bloque le passage.' },
    { prompt: 'Termine la rafle sans repasser par la pièce prise.', pieces: [[33, 'W', false], [28, 'B', false], [17, 'B', false], [18, 'B', false]], solutions: [[33, 22, 12], [33, 22, 13]], hint: 'Après 22, choisis 12 ou 13.', wrong: 'Ne repasse pas par la pièce déjà prise.' },
  ]},
  { id: 10, chapter: 3, title: 'La dame se déplace', intro: 'La dame glisse de plusieurs cases en diagonale, dans les 4 directions. Elle s’arrête où elle veut.', exercises: [
    { prompt: 'Glisse la dame jusqu’à la case 6.', pieces: [[28, 'W', true]], solutions: [[28, 6]], hint: 'La dame en 28 glisse en diagonale jusqu’à la 6.', wrong: 'La dame glisse de plusieurs cases : vise la case demandée.' },
    { prompt: 'Glisse la dame jusqu’à la case 10.', pieces: [[28, 'W', true]], solutions: [[28, 10]], hint: 'Glisse vers la droite jusqu’à la 10.', wrong: 'La dame peut aller loin en une fois.' },
    { prompt: 'Glisse la dame jusqu’à la case 15.', pieces: [[33, 'W', true]], solutions: [[33, 15]], hint: 'Glisse vers la droite jusqu’à la 15.', wrong: 'La dame glisse de n cases en diagonale.' },
  ]},
  { id: 11, chapter: 3, title: 'La dame prend à distance', intro: 'La dame prend une pièce à distance et atterrit sur une case libre au-delà de la pièce prise.', exercises: [
    { prompt: 'Prends à distance avec la dame.', pieces: [[28, 'W', true], [14, 'B', false]], solutions: [[28, 10], [28, 5]], hint: 'La pièce en 14 est à distance. Atterris au-delà, en 10 ou en 5.', wrong: 'La dame prend à distance : saute par-dessus et atterris au-delà.' },
    { prompt: 'Prends à distance avec la dame.', pieces: [[33, 'W', true], [17, 'B', false]], solutions: [[33, 11], [33, 6]], hint: 'Atterris au-delà de la pièce en 17, en 11 ou en 6.', wrong: 'Atterris sur une case libre après la pièce prise.' },
    { prompt: 'Prends à distance avec la dame.', pieces: [[44, 'W', true], [22, 'B', false]], solutions: [[44, 17], [44, 11], [44, 6]], hint: 'Atterris au-delà de la pièce en 22.', wrong: 'La dame prend de loin.' },
  ]},
  { id: 12, chapter: 3, title: 'La dame en rafle', intro: 'En rafle, la dame choisit son atterrissage. Le bon atterrissage permet de continuer la rafle.', exercises: [
    { prompt: 'Rafle de dame : choisis le bon atterrissage.', pieces: [[28, 'W', true], [14, 'B', false], [19, 'B', false]], solutions: [[28, 10, 23]], hint: 'Atterris en 10, puis prends en 19 pour finir en 23.', wrong: 'Le bon atterrissage permet de continuer : essaie en 10.' },
    { prompt: 'Rafle de dame : choisis le bon atterrissage.', pieces: [[33, 'W', true], [17, 'B', false], [7, 'B', false]], solutions: [[33, 11, 2]], hint: 'Atterris en 11, puis prends en 7 pour finir en 2.', wrong: 'Atterris en 11 pour pouvoir continuer.' },
    { prompt: 'Rafle de dame : choisis le bon atterrissage.', pieces: [[44, 'W', true], [22, 'B', false], [12, 'B', false]], solutions: [[44, 17, 8], [44, 17, 3]], hint: 'Atterris en 17, puis prends en 12.', wrong: 'Atterris en 17 pour continuer la rafle.' },
  ]},
  { id: 13, chapter: 3, title: 'La promotion', intro: 'Un pion qui termine son coup sur la dernière rangée devient dame. Mais s’il doit continuer sa rafle, il reste pion.', exercises: [
    { prompt: 'Avance et deviens dame.', pieces: [[7, 'W', false]], solutions: [[7, 1], [7, 2]], hint: 'Avance sur la dernière rangée : 1 ou 2.', wrong: 'Atteins la dernière rangée pour devenir dame.' },
    { prompt: 'Rafle en passant par la dernière rangée : restes-tu dame ?', pieces: [[12, 'W', false], [7, 'B', false], [8, 'B', false]], solutions: [[12, 2, 13]], hint: 'Tu passes par la 2 sans t’arrêter : finis en 13, tu restes pion.', wrong: 'Tu ne t’arrêtes pas sur la dernière rangée : tu dois continuer et tu restes pion.' },
    { prompt: 'Rafle en passant par la dernière rangée.', pieces: [[13, 'W', false], [8, 'B', false], [9, 'B', false]], solutions: [[13, 3, 14]], hint: 'Passe par la 3 et finis en 14.', wrong: 'Continue la rafle : tu traverses sans t’arrêter.' },
  ]},
  { id: 14, chapter: 4, title: 'Bloquer l’adversaire', intro: 'On gagne aussi quand l’adversaire n’a plus de coup légal. Bloque sa dernière pièce.', exercises: [
    { prompt: 'Bloque le pion noir.', pieces: [[28, 'W', true], [14, 'W', false], [5, 'B', false]], solutions: [[28, 10]], hint: 'Va en 10 : le pion en 5 ne pourra plus bouger.', wrong: 'Bloque la seule case où le pion noir peut aller.' },
    { prompt: 'Bloque le pion noir.', pieces: [[32, 'W', true], [6, 'W', false], [12, 'W', false], [1, 'B', false]], solutions: [[32, 7]], hint: 'Va en 7 : le pion en 1 sera bloqué.', wrong: 'Occupe la dernière case libre du pion noir.' },
    { prompt: 'Bloque le pion noir.', pieces: [[31, 'W', true], [13, 'W', false], [9, 'W', false], [14, 'W', false], [3, 'B', false]], solutions: [[31, 8]], hint: 'Va en 8 : le pion en 3 sera bloqué.', wrong: 'Bloque sa dernière case de sortie.' },
  ]},
  { id: 15, chapter: 4, title: 'Le sacrifice', intro: 'Parfois on offre un pion pour mieux reprendre. Sacrifie, laisse l’adversaire prendre, puis reprends deux pièces.', exercises: [
    { prompt: 'Sacrifie ton pion : avance en 28 pour l’offrir.', pieces: [[33, 'W', false], [38, 'W', false], [22, 'B', false], [23, 'B', false]], solutions: [[33, 28]], hint: 'Avance le pion en 33 vers la 28.', wrong: 'Offre ton pion en avançant en 28.' },
    { prompt: 'L’adversaire a pris. Reprends 2 pièces.', pieces: [[38, 'W', false], [33, 'B', false], [23, 'B', false]], solutions: [[38, 28, 18]], hint: 'Prends en 33, puis en 23, finis en 18.', wrong: 'Enchaîne les deux prises : 28 puis 18.' },
    { prompt: 'Sacrifie ton pion : avance en 27.', pieces: [[32, 'W', false], [37, 'W', false], [21, 'B', false], [22, 'B', false]], solutions: [[32, 27]], hint: 'Avance le pion en 32 vers la 27.', wrong: 'Offre ton pion en 27.' },
    { prompt: 'L’adversaire a pris. Reprends 2 pièces.', pieces: [[37, 'W', false], [32, 'B', false], [22, 'B', false]], solutions: [[37, 27, 17]], hint: 'Prends en 32, puis en 22, finis en 17.', wrong: 'Enchaîne : 27 puis 17.' },
  ]},
  { id: 16, chapter: 4, title: 'La fourchette', intro: 'Trouve le bon départ : un pion peut faire une rafle de 2, l’autre seulement 1. La majorité impose le bon.', exercises: [
    { prompt: 'Trouve le bon départ.', pieces: [[31, 'W', false], [38, 'W', false], [27, 'B', false], [33, 'B', false], [23, 'B', false]], solutions: [[38, 28, 18]], hint: 'Le pion en 38 fait une rafle de 2.', wrong: 'Choisis la rafle la plus longue : commence par le pion en 38.' },
    { prompt: 'Trouve le bon départ.', pieces: [[28, 'W', false], [35, 'W', false], [23, 'B', false], [30, 'B', false], [20, 'B', false]], solutions: [[35, 25, 15]], hint: 'Le pion en 35 fait une rafle de 2.', wrong: 'Le bon départ prend 2 pièces, pas 1.' },
    { prompt: 'Trouve le bon départ.', pieces: [[32, 'W', false], [39, 'W', false], [27, 'B', false], [34, 'B', false], [24, 'B', false]], solutions: [[39, 29, 19]], hint: 'Le pion en 39 fait une rafle de 2.', wrong: 'Cherche le pion qui enchaîne deux prises.' },
  ]},
  { id: 17, chapter: 4, title: 'Dame contre pions', intro: 'La dame volante finit le travail. Utilise sa portée pour prendre les derniers pions.', exercises: [
    { prompt: 'Gagne avec la dame.', pieces: [[28, 'W', true], [14, 'B', false], [19, 'B', false]], solutions: [[28, 10, 23]], hint: 'Prends en 14, atterris en 10, puis prends en 19.', wrong: 'La dame enchaîne : 10 puis 23.' },
    { prompt: 'Gagne avec la dame.', pieces: [[33, 'W', true], [28, 'B', false], [17, 'B', false]], solutions: [[33, 22, 11], [33, 22, 6]], hint: 'Prends en 28, atterris en 22, puis prends en 17.', wrong: 'Continue après la première prise.' },
    { prompt: 'Gagne avec la dame.', pieces: [[44, 'W', true], [33, 'B', false], [22, 'B', false]], solutions: [[44, 28, 17], [44, 28, 11], [44, 28, 6]], hint: 'Prends en 33, puis en 22.', wrong: 'La dame enchaîne les deux prises.' },
  ]},
  { id: 18, chapter: 5, title: 'Trouve la meilleure rafle', intro: 'Trois rafles sont possibles. Seule la plus longue gagne. Cherche celle qui prend 3 pièces.', exercises: [
    { prompt: 'Trouve la rafle de 3 pièces.', pieces: [[33, 'W', true], [28, 'B', false], [29, 'B', false], [19, 'B', false], [39, 'B', false], [40, 'B', false], [30, 'B', false]], solutions: [[33, 44, 35, 25]], hint: 'La rafle de 3 passe par 44, 35, puis 25.', wrong: 'La majorité : cherche la rafle qui prend 3 pièces.' },
    { prompt: 'Trouve la rafle de 3 pièces.', pieces: [[32, 'W', true], [27, 'B', false], [17, 'B', false], [18, 'B', false], [28, 'B', false], [37, 'B', false]], solutions: [[32, 21, 12, 23], [32, 21, 12, 29], [32, 21, 12, 34], [32, 21, 12, 40]], hint: 'Chemin : 21, puis 12, puis au-delà.', wrong: 'La rafle de 3 passe par 21 et 12.' },
    { prompt: 'Trouve la rafle de 3 pièces.', pieces: [[31, 'W', true], [27, 'B', false], [18, 'B', false], [9, 'B', false], [26, 'B', false], [17, 'B', false], [36, 'B', false]], solutions: [[31, 22, 13, 4]], hint: 'Chemin : 22, puis 13, puis 4.', wrong: 'La rafle de 3 passe par 22, 13 et 4.' },
  ]},
  { id: 19, chapter: 5, title: 'Mat en 2', intro: 'Gagne en 2 coups : d’abord le sacrifice, puis la reprise qui prend tout.', exercises: [
    { prompt: 'Coup 1 : sacrifie en 28.', pieces: [[33, 'W', false], [24, 'W', false], [23, 'B', false], [9, 'B', false]], solutions: [[33, 28]], hint: 'Avance en 28 pour offrir le pion.', wrong: 'Le sacrifice se joue en 28.' },
    { prompt: 'Coup 2 : reprends tout.', pieces: [[24, 'W', false], [19, 'B', false], [9, 'B', false]], solutions: [[24, 14, 4]], hint: 'Prends en 19, puis en 9, finis en 4.', wrong: 'Enchaîne : 14 puis 4.' },
    { prompt: 'Coup 1 : sacrifie en 27.', pieces: [[32, 'W', false], [37, 'W', false], [22, 'B', false], [17, 'B', false]], solutions: [[32, 27]], hint: 'Avance en 27.', wrong: 'Le sacrifice se joue en 27.' },
    { prompt: 'Coup 2 : reprends tout.', pieces: [[37, 'W', false], [32, 'B', false], [22, 'B', false]], solutions: [[37, 27, 17]], hint: 'Prends en 32, puis en 22.', wrong: 'Enchaîne : 27 puis 17.' },
  ]},
  { id: 20, chapter: 5, title: 'Examen final', intro: '5 puzzles mélangés. Réussis 4 sur 5 pour valider le mode entraînement et débloquer le badge Maître des dames.', exam: true, exercises: [
    { prompt: 'Puzzle 1 : prends la pièce noire.', pieces: [[28, 'W', false], [23, 'B', false]], solutions: [[28, 19]], hint: 'Saute par-dessus la pièce en 23.', wrong: 'Il fallait prendre en 19.' },
    { prompt: 'Puzzle 2 : choisis la plus longue rafle.', pieces: [[28, 'W', false], [23, 'B', false], [33, 'B', false], [34, 'B', false]], solutions: [[28, 39, 30]], hint: 'La rafle de 2 passe par 39 puis 30.', wrong: 'Il fallait prendre 2 pièces.' },
    { prompt: 'Puzzle 3 : prends à distance avec la dame.', pieces: [[28, 'W', true], [14, 'B', false]], solutions: [[28, 10], [28, 5]], hint: 'Atterris en 10 ou en 5.', wrong: 'Il fallait atterrir au-delà de la pièce en 14.' },
    { prompt: 'Puzzle 4 : rafle en passant par la dernière rangée.', pieces: [[12, 'W', false], [7, 'B', false], [8, 'B', false]], solutions: [[12, 2, 13]], hint: 'Passe par la 2 et finis en 13.', wrong: 'Il fallait continuer : 2 puis 13.' },
    { prompt: 'Puzzle 5 : trouve la rafle de 3.', pieces: [[33, 'W', true], [28, 'B', false], [29, 'B', false], [19, 'B', false], [39, 'B', false], [40, 'B', false], [30, 'B', false]], solutions: [[33, 44, 35, 25]], hint: 'Chemin : 44, 35, 25.', wrong: 'Il fallait la rafle de 3 pièces.' },
  ]},
];

type Hist = { move: Move; notation: string; boardAfter: Board; turnBefore: Color; fiftyAfter: number; wt: number; bt: number };
type Pending = { from: number; path: number[]; captured: number[]; piece: Exclude<Piece, null> };
const CADENCE: Record<Cadence, { label: string; start: number | null; inc: number }> = { blitz: { label: 'Blitz 3+2', start: 180, inc: 2 }, rapide: { label: 'Rapide 5+3', start: 300, inc: 3 }, longue: { label: 'Longue 10+0', start: 600, inc: 0 }, none: { label: 'Sans pendule', start: null, inc: 0 } };
const LEVELS: Record<Level, string> = { facile: 'Facile', moyen: 'Moyen', fort: 'Fort', max: 'Maximum' };
function fmt(sec: number) { const s = Math.max(0, Math.ceil(sec)); const m = Math.floor(s / 60); const r = s % 60; return `${m}:${String(r).padStart(2, '0')}`; }

async function api(action: string, args: Record<string, unknown>) {
  const res = await fetch("actions", { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action, args }) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.error) throw new Error(j.error || `Erreur ${res.status}`);
  return j.data;
}

export default function App() {
  const [tab, setTab] = useState<'jouer' | 'training' | 'analyse'>('jouer');
  const [screen, setScreen] = useState<'home' | 'game'>('home');
  const [mode, setMode] = useState<Mode>('ai');
  const [cadence, setCadence] = useState<Cadence>('rapide');
  const [level, setLevel] = useState<Level>('moyen');
  const [myColor, setMyColor] = useState<Color>('W');
  const [pseudo, setPseudo] = useState('Joueur');
  const [theme, setTheme] = useState<'clair' | 'sombre'>('clair');
  const [soundOn, setSoundOn] = useState(true);
  const [flipped, setFlipped] = useState(false);
  const [board, setBoard] = useState<Board>(initialBoard());
  const [turn, setTurn] = useState<Color>('W');
  const [history, setHistory] = useState<Hist[]>([]);
  const [status, setStatus] = useState<'playing' | 'W' | 'B' | 'draw'>('playing');
  const [drawReason, setDrawReason] = useState('');
  const [selected, setSelected] = useState<number | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [fifty, setFifty] = useState(0);
  const [whiteTime, setWhiteTime] = useState(300);
  const [blackTime, setBlackTime] = useState(300);
  const [review, setReview] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [drawOffer, setDrawOffer] = useState<Color | null>(null);
  const [showAnalysis, setShowAnalysis] = useState(false);
  const audioRef = useRef<AudioContext | null>(null);

  // Training state
  const [progress, setProgress] = useState<Record<number, { stars: number; attempts: number }>>({});
  const [progressId, setProgressId] = useState<string | null>(null);
  const [progressLoaded, setProgressLoaded] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [exIdx, setExIdx] = useState(0);
  const [tBoard, setTBoard] = useState<Board>(Array(100).fill(null));
  const [tSelected, setTSelected] = useState<number | null>(null);
  const [tPending, setTPending] = useState<Pending | null>(null);
  const [tFeedback, setTFeedback] = useState('');
  const [tOk, setTOk] = useState(false);
  const [tAttempts, setTAttempts] = useState(0);
  const [tShowHint, setTShowHint] = useState(false);
  const [examScore, setExamScore] = useState(0);
  const [examDone, setExamDone] = useState(false);
  const [examFailedStep, setExamFailedStep] = useState(false);
  const [lessonDone, setLessonDone] = useState(false);
  const [earnedStars, setEarnedStars] = useState(0);
  useEffect(() => { if (activeLesson?.exam && tFeedback && !tOk) setExamFailedStep(true); }, [tFeedback, tOk, activeLesson]);

  const aiColor: Color = opp(myColor);
  const snapshots = useMemo(() => [initialBoard(), ...history.map(h => h.boardAfter)], [history]);
  const moves = useMemo(() => (status === 'playing' ? legalMoves(board, turn) : []), [board, turn, status]);
  const captureExists = moves.some(m => m.captured.length > 0);

  const completedCount = Object.keys(progress).length;
  const totalStars = Object.values(progress).reduce((a, v) => a + v.stars, 0);
  const xp = totalStars * 20 + completedCount * 10;
  const isUnlocked = (id: number) => id === 1 || !!progress[id - 1];
  const currentLessonId = (() => { for (let i = 1; i <= 20; i++) if (!progress[i]) return i; return 20; })();

  useEffect(() => {
    (async () => {
      try {
        const data = await api('records.list', { collection: 'training_progress' }) as { records: { id: string; value: any }[] };
        if (data.records?.length) { setProgressId(data.records[0].id); setProgress(data.records[0].value?.lessons || {}); }
      } catch { /* progression indisponible, on garde la session */ }
      setProgressLoaded(true);
    })();
  }, []);

  async function saveProgress(next: Record<number, { stars: number; attempts: number }>, lessonId: number, stars: number) {
    setProgress(next);
    try {
      const value = { lessons: next, updatedAt: new Date().toISOString() };
      if (progressId) await api('records.replace', { collection: 'training_progress', id: progressId, value });
      else { const rec = await api('records.create', { collection: 'training_progress', value }) as { id: string }; setProgressId(rec.id); }
      setSaveMsg('Progression enregistrée.');
      setTimeout(() => setSaveMsg(''), 2400);
    } catch { setSaveMsg('Progression gardée pour cette session — enregistrement indisponible.'); }
  }

  function flash(msg: string) { setMessage(msg); setTimeout(() => setMessage(''), 2600); }
  function play(kind: 'move' | 'cap' | 'promo' | 'end') {
    if (!soundOn) return;
    try {
      if (!audioRef.current) audioRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      const ctx = audioRef.current; if (ctx.state === 'suspended') void ctx.resume();
      const notes = kind === 'move' ? [520] : kind === 'cap' ? [300, 220] : kind === 'promo' ? [660, 880] : [523, 659, 784];
      notes.forEach((f, i) => { const o = ctx.createOscillator(); const g = ctx.createGain(); o.connect(g); g.connect(ctx.destination); o.frequency.value = f; o.type = 'sine'; const t = ctx.currentTime + i * 0.09; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); o.start(t); o.stop(t + 0.2); });
    } catch { /* son indisponible */ }
  }

  function startGame(nextMode?: Mode) {
    const m = nextMode || mode; if (nextMode) setMode(nextMode);
    const init = initialBoard(); setBoard(init); setTurn('W'); setHistory([]); setStatus('playing'); setDrawReason(''); setSelected(null); setPending(null); setFifty(0);
    setWhiteTime(CADENCE[m === 'analyse' ? 'none' : cadence].start ?? 0); setBlackTime(CADENCE[m === 'analyse' ? 'none' : cadence].start ?? 0);
    setReview(null); setDrawOffer(null); setShowAnalysis(false); setMessage(''); setScreen('game'); setFlipped(myColor === 'B' && m === 'ai');
  }
  function commitMove(m: Move) {
    const nb = applyMove(board, m); const inc = CADENCE[cadence].inc; const nwt = turn === 'W' ? whiteTime + inc : whiteTime; const nbt = turn === 'B' ? blackTime + inc : blackTime; const onlyKings = nb.every(p => !p || p.king); const nFifty = onlyKings && m.captured.length === 0 ? fifty + 1 : 0; const entry: Hist = { move: m, notation: notation(m), boardAfter: nb, turnBefore: turn, fiftyAfter: nFifty, wt: nwt, bt: nbt }; const nh = [...history, entry]; setBoard(nb); setHistory(nh); setWhiteTime(nwt); setBlackTime(nbt); setFifty(nFifty); setSelected(null); setPending(null); const last = m.path[m.path.length - 1]; const pr = rc(last); const promoted = !board[m.from]?.king && ((turn === 'W' && pr.r === 0) || (turn === 'B' && pr.r === 9)); play(m.captured.length ? 'cap' : promoted ? 'promo' : 'move'); const next = opp(turn); const nextMoves = legalMoves(nb, next); if (nextMoves.length === 0) { setStatus(turn); play('end'); setTurn(next); return; } const allBoards = [initialBoard(), ...nh.map(h => h.boardAfter)]; const key = boardKey(nb, next); let count = 0; for (let i = 0; i < allBoards.length; i++) { const t = i === 0 ? 'W' : opp(nh[i - 1].turnBefore); if (boardKey(allBoards[i], t) === key) count++; } if (count >= 3) { setStatus('draw'); setDrawReason('Triple répétition'); setTurn(next); return; } if (nFifty >= 50) { setStatus('draw'); setDrawReason('50 demi-coups de dames seules sans prise ni mouvement de pion'); setTurn(next); return; } setTurn(next);
  }
  useEffect(() => { if (screen !== 'game' || status !== 'playing' || cadence === 'none' || review != null) return; const id = setInterval(() => { if (turn === 'W') setWhiteTime(v => Math.max(0, v - 0.25)); else setBlackTime(v => Math.max(0, v - 0.25)); }, 250); return () => clearInterval(id); }, [screen, status, cadence, turn, review]);
  useEffect(() => { if (status !== 'playing') return; if (cadence !== 'none' && whiteTime <= 0) { setStatus('B'); setDrawReason('Temps écoulé'); } if (cadence !== 'none' && blackTime <= 0) { setStatus('W'); setDrawReason('Temps écoulé'); } }, [whiteTime, blackTime, cadence, status]);
  useEffect(() => { if (screen !== 'game' || mode !== 'ai' || status !== 'playing' || turn !== aiColor || review != null) return; const t = setTimeout(() => { const mv = findBestMove(board, turn, level); if (mv) commitMove(mv); }, 320); return () => clearTimeout(t); // eslint-disable-next-line
  }, [screen, mode, status, turn, board, review]);

  function handleSquare(pos: number) {
    if (screen !== 'game' || status !== 'playing' || review != null) return; if (mode === 'ai' && turn !== myColor) return;
    const displayBoard = pending ? (() => { const b = board.slice(); const pc = b[pending.from]!; b[pending.from] = null; b[pending.path[pending.path.length - 1]] = pc; return b; })() : board;
    if (pending) { if (pos === pending.from) { setPending(null); setSelected(null); return; } const allowed = moves.filter(m => m.path.slice(0, pending.path.length).every((v, i) => v === pending.path[i])); const next = allowed.filter(m => m.path[pending.path.length] === pos); if (!next.length) { flash('Coup illégal : poursuivez la rafle sur une case surlignée.'); return; } const capIdx = pending.path.length - 1; const cap = next[0].captured[capIdx]; const nPath = [...pending.path, pos]; const nCap = [...pending.captured, cap]; const still = moves.some(m => m.path.length > nPath.length && m.path.slice(0, nPath.length).every((v, i) => v === nPath[i])); if (still) { setPending({ from: pending.from, path: nPath, captured: nCap, piece: pending.piece }); play('cap'); } else commitMove({ from: pending.from, path: nPath, captured: nCap }); return; }
    if (selected != null) { const cands = moves.filter(m => m.from === selected); const dest = cands.find(m => m.path[1] === pos); if (dest) { if (dest.captured.length > 0) { const firstCap = dest.captured[0]; const nPath = [selected, pos]; const nCap = [firstCap]; const still = moves.some(m => m.path.length > 2 && m.path[0] === selected && m.path[1] === pos); if (still) { setPending({ from: selected, path: nPath, captured: nCap, piece: board[selected]! }); setSelected(null); play('cap'); } else commitMove({ from: selected, path: nPath, captured: nCap }); } else { commitMove(dest); } return; } if (pos === selected) { setSelected(null); return; } }
    const p = displayBoard[pos]; if (p && p.color === turn) { setSelected(pos); return; } if (selected != null) { setSelected(null); flash('Coup illégal : choisissez une case d’arrivée surlignée.'); } else flash('Choisissez une de vos pièces.');
  }
  function handleUndo() { if (!history.length) return; let target = history.length - 1; if (mode === 'ai') { let idxLast = -1; for (let i = history.length - 1; i >= 0; i--) if (history[i].turnBefore === myColor) { idxLast = i; break; } if (idxLast === -1) return; target = idxLast; } const nb = target === 0 ? initialBoard() : history[target - 1].boardAfter; const prev = target === 0 ? null : history[target - 1]; setBoard(nb); setHistory(history.slice(0, target)); setTurn(target % 2 === 0 ? 'W' : 'B'); setFifty(prev ? prev.fiftyAfter : 0); setWhiteTime(prev ? prev.wt : (CADENCE[cadence].start ?? 0)); setBlackTime(prev ? prev.bt : (CADENCE[cadence].start ?? 0)); setStatus('playing'); setDrawReason(''); setSelected(null); setPending(null); setReview(null); setDrawOffer(null); setShowAnalysis(false); }
  function resign() { if (status !== 'playing') return; setStatus(opp(turn)); setDrawReason('Abandon'); play('end'); }
  function proposeDraw() { if (mode === 'ai') { const ev = evaluate(board); const aiGood = aiColor === 'W' ? ev > 25 : ev < -25; if (aiGood) flash('L’IA refuse la nulle : elle estime sa position supérieure.'); else { setStatus('draw'); setDrawReason('Nulle acceptée par l’IA'); play('end'); } } else setDrawOffer(turn); }
  function answerDraw(accept: boolean) { if (accept) { setStatus('draw'); setDrawReason('Nulle convenue'); play('end'); } else flash('Nulle refusée.'); setDrawOffer(null); }

  // ---------- TRAINING ----------
  function openLesson(lesson: Lesson) {
    setActiveLesson(lesson); setExIdx(0); setTBoard(B(lesson.exercises[0].pieces)); setTSelected(null); setTPending(null); setTFeedback(''); setTOk(false); setTAttempts(0); setTShowHint(false); setExamScore(0); setExamDone(false); setExamFailedStep(false); setLessonDone(false); setEarnedStars(0);
  }
  function restartLesson() { if (activeLesson) openLesson(activeLesson); }
  function nextLesson() { const next = LESSONS.find(l => l.id === (activeLesson?.id || 0) + 1); if (next && isUnlocked(next.id)) openLesson(next); else setActiveLesson(null); }
  function completeLesson(stars: number) {
    if (!activeLesson) return; setEarnedStars(stars); setLessonDone(true); play('end');
    if (!progress[activeLesson.id] || progress[activeLesson.id].stars < stars) { const next = { ...progress, [activeLesson.id]: { stars, attempts: tAttempts } }; void saveProgress(next, activeLesson.id, stars); }
  }
  function handleTrainingSquare(pos: number) {
    if (!activeLesson || lessonDone) return; const ex = activeLesson.exercises[exIdx];
    if (tOk || examFailedStep) return;
    if (ex.target) {
      if (man(pos) === ex.target) { setTOk(true); play('move'); setTFeedback('Bravo !'); setTimeout(() => advanceTraining(true), 650); }
      else { const a = tAttempts + 1; setTAttempts(a); setTFeedback(ex.wrong); play('cap'); }
      return;
    }
    const solutions = (ex.solutions || []).map(s => s.map(fromMan));
    const tMoves = legalMoves(tBoard, 'W');
    const display = tPending ? (() => { const b = tBoard.slice(); const pc = b[tPending.from]!; b[tPending.from] = null; b[tPending.path[tPending.path.length - 1]] = pc; return b; })() : tBoard;
    if (tPending) {
      if (pos === tPending.from) { setTPending(null); setTSelected(null); return; }
      const allowed = tMoves.filter(m => m.path.slice(0, tPending.path.length).every((v, i) => v === tPending.path[i]));
      const next = allowed.filter(m => m.path[tPending.path.length] === pos);
      if (!next.length) { const a = tAttempts + 1; setTAttempts(a); setTFeedback(ex.wrong); return; }
      const cap = next[0].captured[tPending.path.length - 1]; const nPath = [...tPending.path, pos]; const nCap = [...tPending.captured, cap];
      const stillLegal = tMoves.some(m => m.path.length > nPath.length && m.path.slice(0, nPath.length).every((v, i) => v === nPath[i]));
      const stillSolution = solutions.some(s => s.length > nPath.length && s.slice(0, nPath.length).every((v, i) => v === nPath[i]));
      if (stillLegal && !stillSolution) { const a = tAttempts + 1; setTAttempts(a); setTFeedback(ex.wrong); setTPending(null); setTSelected(null); return; }
      if (stillLegal && stillSolution) { setTPending({ from: tPending.from, path: nPath, captured: nCap, piece: tPending.piece }); play('cap'); return; }
      // coup terminé
      const full: Move = { from: tPending.from, path: nPath, captured: nCap };
      const isSolution = solutions.some(s => s.length === nPath.length && s.every((v, i) => v === nPath[i]));
      if (!isSolution) { const a = tAttempts + 1; setTAttempts(a); setTFeedback(ex.wrong); setTPending(null); setTSelected(null); return; }
      const nb = applyMove(tBoard, full); setTBoard(nb); setTPending(null); setTSelected(null); setTOk(true); play(full.captured.length ? 'cap' : 'move'); setTFeedback('Bravo !'); setTimeout(() => advanceTraining(true), 650); return;
    }
    if (tSelected != null) {
      const cands = tMoves.filter(m => m.from === tSelected); const dest = cands.find(m => m.path[1] === pos);
      if (dest) {
        if (dest.captured.length > 0) {
          const nPath = [tSelected, pos]; const nCap = [dest.captured[0]];
          const stillLegal = tMoves.some(m => m.path.length > 2 && m.path[0] === tSelected && m.path[1] === pos);
          const stillSolution = solutions.some(s => s.length > 2 && s[0] === tSelected && s[1] === pos);
          if (stillLegal && !stillSolution) { const a = tAttempts + 1; setTAttempts(a); setTFeedback(ex.wrong); setTSelected(null); return; }
          if (stillLegal && stillSolution) { setTPending({ from: tSelected, path: nPath, captured: nCap, piece: tBoard[tSelected]! }); setTSelected(null); play('cap'); return; }
          const full: Move = { from: tSelected, path: nPath, captured: nCap }; const isSolution = solutions.some(s => s.length === 2 && s[0] === tSelected && s[1] === pos);
          if (!isSolution) { const a = tAttempts + 1; setTAttempts(a); setTFeedback(ex.wrong); setTSelected(null); return; }
          const nb = applyMove(tBoard, full); setTBoard(nb); setTSelected(null); setTOk(true); play('cap'); setTFeedback('Bravo !'); setTimeout(() => advanceTraining(true), 650); return;
        }
        const full: Move = dest; const isSolution = solutions.some(s => s.length === 2 && s[0] === dest.from && s[1] === dest.path[1]);
        if (!isSolution) { const a = tAttempts + 1; setTAttempts(a); setTFeedback(ex.wrong); setTSelected(null); return; }
        const nb = applyMove(tBoard, full); setTBoard(nb); setTSelected(null); setTOk(true); play('move'); setTFeedback('Bravo !'); setTimeout(() => advanceTraining(true), 650); return;
      }
      if (pos === tSelected) { setTSelected(null); return; }
    }
    const p = display[pos];
    if (p && p.color === 'W') { setTSelected(pos); setTFeedback(''); return; }
    if (tSelected != null) { const a = tAttempts + 1; setTAttempts(a); setTFeedback(ex.wrong); setTSelected(null); }
    else if (!ex.target) setTFeedback('Choisis une de tes pièces blanches.');
  }
  function advanceTraining(wasCorrect: boolean) {
    if (!activeLesson) return;
    if (activeLesson.exam) {
      const score = examScore + (wasCorrect ? 1 : 0); setExamScore(score); setExamFailedStep(false); setTOk(false);
      if (exIdx + 1 >= activeLesson.exercises.length) {
        setExamDone(true);
        if (score >= 4) { const stars = score === 5 ? 3 : 2; completeLesson(stars); }
        return;
      }
      const ni = exIdx + 1; setExIdx(ni); setTBoard(B(activeLesson.exercises[ni].pieces)); setTFeedback(''); setTSelected(null); setTPending(null); return;
    }
    if (!wasCorrect) return;
    setTOk(false);
    if (exIdx + 1 >= activeLesson.exercises.length) { const stars = tAttempts === 0 ? 3 : tAttempts === 1 ? 2 : 1; completeLesson(stars); return; }
    const ni = exIdx + 1; setExIdx(ni); setTBoard(B(activeLesson.exercises[ni].pieces)); setTFeedback(''); setTSelected(null); setTPending(null);
  }
  function failExamStep() { setExamFailedStep(true); setTFeedback(activeLesson?.exercises[exIdx].wrong || ''); }
  // Pour l'examen, une erreur ne bloque pas : on propose de passer au puzzle suivant
  function handleExamWrong() { failExamStep(); }

  const displayBoard = useMemo(() => { if (review != null) return snapshots[review]; if (pending) { const b = board.slice(); const pc = b[pending.from]!; b[pending.from] = null; b[pending.path[pending.path.length - 1]] = pc; return b; } return board; }, [review, snapshots, pending, board]);
  const displayTurn = review != null ? (review % 2 === 0 ? 'W' : 'B') : turn;
  const lastMove = review != null ? (review > 0 ? history[review - 1].move : null) : (history.length ? history[history.length - 1].move : null);
  const dests = useMemo(() => { if (pending) { const set = new Set<number>(); const curLen = pending.path.length; for (const m of moves) if (m.path.slice(0, curLen).every((v, i) => v === pending.path[i])) set.add(m.path[curLen]); return set; } if (selected == null) return new Set<number>(); const s = new Set<number>(); for (const m of moves) if (m.from === selected) s.add(m.path[1]); return s; }, [pending, selected, moves]);
  const pendingCaptured = new Set(pending ? pending.captured : []);
  const nameW = mode === 'ai' ? (myColor === 'W' ? pseudo || 'Joueur' : `IA · ${LEVELS[level]}`) : mode === 'local' ? 'Joueur 1 · Blancs' : 'Analyse · Blancs';
  const nameB = mode === 'ai' ? (myColor === 'B' ? pseudo || 'Joueur' : `IA · ${LEVELS[level]}`) : mode === 'local' ? 'Joueur 2 · Noirs' : 'Analyse · Noirs';
  const pairs: { n: number; w?: string; b?: string }[] = []; history.forEach((h, i) => { const n = Math.floor(i / 2) + 1; if (i % 2 === 0) pairs.push({ n, w: h.notation }); else pairs[pairs.length - 1].b = h.notation; });
  const order = flipped ? [...Array(100).keys()].reverse() : [...Array(100).keys()];

  function BoardView({ b, onTap, sel, destSet, pendingCap, last, hintPos, disabled }: { b: Board; onTap: (p: number) => void; sel: number | null; destSet: Set<number>; pendingCap: Set<number>; last: Move | null; hintPos?: number | null; disabled?: boolean }) {
    return (
      <div className="mx-auto grid w-full max-w-[520px] grid-cols-10 overflow-hidden rounded-2xl border border-[var(--line)] shadow-sm" style={{ aspectRatio: '1' }}>
        {order.map(pos => { const { r, c } = rc(pos); const dark = (r + c) % 2 === 1; const p = b[pos]; const isSel = sel === pos; const isDest = destSet.has(pos); const isLast = last && (last.from === pos || last.path[last.path.length - 1] === pos); const isHint = hintPos === pos;
          return (<button key={pos} onClick={() => onTap(pos)} disabled={disabled || !dark} aria-label={dark ? `Case ${man(pos)}` : 'Case claire'} className={`relative flex items-center justify-center ${dark ? 'sq-dark' : 'sq-light'} ${isSel ? 'ring-4 ring-inset ring-[var(--accent)]' : ''} ${isHint ? 'ring-4 ring-inset ring-emerald-400' : ''} ${isLast ? 'ring-2 ring-inset ring-white/70' : ''}`}>
            {dark && <span className="absolute left-[4px] top-[2px] text-[9px] font-semibold opacity-60 sm:text-[10px]">{man(pos)}</span>}
            {isDest && !p && <span className="absolute h-[28%] w-[28%] rounded-full bg-[var(--accent)] opacity-95 ring-2 ring-white" />}
            {isDest && p && <span className="absolute inset-[4px] rounded-full border-[3px] border-[var(--accent)]" />}
            {p && <span className={`relative z-[1] flex h-[82%] w-[82%] items-center justify-center rounded-full text-[clamp(16px,4vw,24px)] ${p.color === 'W' ? 'piece-white' : 'piece-black'} ${p.king ? 'piece-king' : ''} ${pendingCap.has(pos) ? 'opacity-30' : ''}`}>{p.king ? '♛' : ''}</span>}
          </button>); })}
      </div>
    );
  }

  const tEx = activeLesson?.exercises[exIdx];
  const tMoves = activeLesson && !tEx?.target && !lessonDone ? legalMoves(tBoard, 'W') : [];
  const tDests = useMemo(() => { if (tPending) { const s = new Set<number>(); for (const m of tMoves) if (m.path.slice(0, tPending.path.length).every((v, i) => v === tPending.path[i])) s.add(m.path[tPending.path.length]); return s; } if (tSelected == null) return new Set<number>(); const s = new Set<number>(); for (const m of tMoves) if (m.from === tSelected) s.add(m.path[1]); return s; }, [tPending, tSelected, tMoves]);
  const tHintPos = tShowHint && tEx?.solutions ? fromMan(tEx.solutions[0][0]) : tShowHint && tEx?.target ? fromMan(tEx.target) : null;

  const homeContent = (
    <main className="mx-auto w-full max-w-[520px] px-4 pb-28 pt-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">Dames internationales · 10 × 10</span>
        <button onClick={() => setTheme(theme === 'clair' ? 'sombre' : 'clair')} className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)]" aria-label="Changer de thème">{theme === 'clair' ? <Moon size={18} /> : <Sun size={18} />}</button>
      </div>
      <h1 className="font-display mt-5 text-[clamp(2rem,9vw,3.2rem)] font-bold leading-[0.98]">Nouvelle partie</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-[var(--muted)]">Plateau 10 × 10, 50 cases numérotées. Prise obligatoire, majorité, dame volante. Les Blancs commencent.</p>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <button onClick={() => { setMode('ai'); startGame('ai'); }} className="rounded-3xl bg-[var(--primary)] p-4 text-left text-white shadow-sm"><Play size={26} /><div className="mt-3 text-lg font-bold leading-tight">JOUER</div><div className="mt-1 text-xs opacity-90">Contre l’IA ou à 2</div></button>
        <button onClick={() => setTab('training')} className="rounded-3xl border-2 border-[var(--accent)] bg-[var(--surface)] p-4 text-left"><GraduationCap size={26} /><div className="mt-3 text-lg font-bold leading-tight">S’ENTRAÎNER</div><div className="mt-1 text-xs text-[var(--muted)]">{completedCount}/20 leçons · {xp} XP</div></button>
      </div>
      {completedCount > 0 && <button onClick={() => { const l = LESSONS.find(x => x.id === currentLessonId); if (l) { setTab('training'); openLesson(l); } }} className="mt-3 flex w-full items-center justify-between rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-left"><span className="text-sm font-bold">Reprendre : Leçon {currentLessonId} · {LESSONS[currentLessonId - 1].title}</span><ChevronRight size={18} /></button>}
      <section className="mt-5 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-4">
        <h2 className="text-base font-bold">Choisissez un mode</h2>
        <div className="mt-3 grid gap-2">
          {([{ k: 'ai', t: 'Contre l’IA', d: '4 niveaux, pendule au choix', Icon: Bot }, { k: 'local', t: '2 joueurs', d: 'Même écran, à tour de rôle', Icon: Users }, { k: 'analyse', t: 'Analyse', d: 'Partie libre, relecture incluse', Icon: Eye }] as const).map(x => (<button key={x.k} onClick={() => setMode(x.k)} className={`flex items-center gap-3 rounded-2xl border p-3 text-left ${mode === x.k ? 'border-[var(--primary)] bg-[var(--surface2)] ring-2 ring-[var(--primary)]' : 'border-[var(--line)]'}`}><x.Icon size={22} /><span><span className="block font-bold">{x.t}</span><span className="block text-xs text-[var(--muted)]">{x.d}</span></span></button>))}
        </div>
        <label className="mt-4 block text-sm font-bold" htmlFor="pseudo">Votre pseudo</label>
        <input id="pseudo" value={pseudo} onChange={e => setPseudo(e.target.value)} className="mt-2 w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-3 [overflow-wrap:anywhere]" placeholder="Joueur" maxLength={24} />
        <div className="mt-4"><div className="text-sm font-bold">Cadence</div><div className="mt-2 flex flex-wrap gap-2">{(Object.keys(CADENCE) as Cadence[]).map(c => <button key={c} onClick={() => setCadence(c)} className={`rounded-full border px-3 py-2.5 text-sm ${cadence === c ? 'border-[var(--primary)] bg-[var(--primary)] text-white' : 'border-[var(--line)]'}`}>{CADENCE[c].label}</button>)}</div></div>
        {mode === 'ai' && (<><div className="mt-4"><div className="text-sm font-bold">Niveau de l’IA</div><div className="mt-2 flex flex-wrap gap-2">{(Object.keys(LEVELS) as Level[]).map(l => <button key={l} onClick={() => setLevel(l)} className={`rounded-full border px-3 py-2.5 text-sm ${level === l ? 'border-[var(--primary)] bg-[var(--primary)] text-white' : 'border-[var(--line)]'}`}>{LEVELS[l]}</button>)}</div></div><div className="mt-4"><div className="text-sm font-bold">Votre couleur</div><div className="mt-2 flex gap-2"><button onClick={() => setMyColor('W')} className={`flex-1 rounded-xl border px-3 py-3 text-sm font-bold ${myColor === 'W' ? 'border-[var(--primary)] bg-[var(--surface2)]' : 'border-[var(--line)]'}`}>Blancs · vous commencez</button><button onClick={() => setMyColor('B')} className={`flex-1 rounded-xl border px-3 py-3 text-sm font-bold ${myColor === 'B' ? 'border-[var(--primary)] bg-[var(--surface2)]' : 'border-[var(--line)]'}`}>Noirs</button></div></div></>)}
        <button onClick={() => startGame()} className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] px-4 py-4 font-bold text-white"><Play size={18} /> Commencer la partie</button>
      </section>
      <section className="mt-4 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-4"><h2 className="text-base font-bold">Règles retenues</h2><ul className="mt-3 space-y-2 text-sm leading-relaxed text-[var(--muted)]"><li><b className="text-[var(--ink)]">Prise obligatoire.</b> Si une prise existe, il faut prendre.</li><li><b className="text-[var(--ink)]">Majorité.</b> Seule la rafle qui capture le plus de pièces est légale.</li><li><b className="text-[var(--ink)]">Dame volante.</b> Glisse, prend à distance, atterrit au-delà.</li><li><b className="text-[var(--ink)]">Rafle.</b> Les pièces prises restent en place et bloquent.</li><li><b className="text-[var(--ink)]">Promotion.</b> Seulement si le coup se termine sur la dernière rangée.</li></ul></section>
    </main>
  );

  const trainingList = (
    <main className="mx-auto w-full max-w-[520px] px-4 pb-28 pt-4">
      <h1 className="font-display text-[clamp(1.9rem,8vw,2.6rem)] font-bold leading-tight">Entraînement</h1>
      <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">5 chapitres, 20 leçons débloquées dans l’ordre. Réussis une leçon pour débloquer la suivante.</p>
      <div className="mt-4 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-4">
        <div className="flex items-center justify-between"><div><div className="text-2xl font-bold">{completedCount}/20 leçons</div><div className="text-sm text-[var(--muted)]">{xp} XP · {totalStars} étoiles</div></div><div className="flex items-center gap-1 text-amber-500"><Star size={20} fill="currentColor" />{totalStars}</div></div>
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-[var(--surface2)]"><div className="h-full rounded-full bg-[var(--primary)] transition-all" style={{ width: `${(completedCount / 20) * 100}%` }} /></div>
        <div className="mt-2 text-xs text-[var(--muted)]">{Math.round((completedCount / 20) * 100)} % terminé</div>
        {saveMsg && <div className="mt-2 text-xs text-[var(--muted)]">{saveMsg}</div>}
        {!progressLoaded && <div className="mt-2 text-xs text-[var(--muted)]">Chargement de la progression…</div>}
        {progress[20] && <div className="mt-3 flex items-center gap-2 rounded-2xl bg-[var(--accent)] px-3 py-2 text-sm font-bold text-black"><Trophy size={17} /> Badge débloqué : Maître des dames</div>}
      </div>
      {currentLessonId <= 20 && !progress[currentLessonId] && <button onClick={() => { const l = LESSONS.find(x => x.id === currentLessonId); if (l) openLesson(l); }} className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] px-4 py-4 font-bold text-white"><Play size={18} /> Reprendre la leçon {currentLessonId} · {LESSONS[currentLessonId - 1].title}</button>}
      <div className="mt-4 space-y-4">{CHAPTERS.map(ch => { const ls = LESSONS.filter(l => l.chapter === ch.n); const done = ls.filter(l => progress[l.id]).length; return (
        <section key={ch.n} className="rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-4"><div className="flex items-baseline justify-between gap-2"><h2 className="font-bold">Chapitre {ch.n} · {ch.title}</h2><span className="shrink-0 text-xs text-[var(--muted)]">{done}/{ls.length}</span></div><p className="mt-1 text-xs text-[var(--muted)]">{ch.desc}</p><div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--surface2)]"><div className="h-full bg-[var(--accent)]" style={{ width: `${(done / ls.length) * 100}%` }} /></div>
          <div className="mt-3 space-y-2">{ls.map(l => { const unlocked = isUnlocked(l.id); const doneL = !!progress[l.id]; const stars = progress[l.id]?.stars || 0; return (
            <button key={l.id} disabled={!unlocked} onClick={() => openLesson(l)} className={`flex w-full items-center gap-3 rounded-2xl border px-3 py-3 text-left ${unlocked ? 'border-[var(--line)]' : 'border-[var(--line)] opacity-55'}`}>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--surface2)]">{doneL ? <Check size={18} /> : !unlocked ? <Lock size={17} /> : <span className="text-sm font-bold">{l.id}</span>}</span>
              <span className="min-w-0 flex-1"><span className="block truncate font-bold [overflow-wrap:anywhere]">{l.title}</span><span className="block text-xs text-[var(--muted)]">Leçon {l.id} · {l.exercises.length} exercice{l.exercises.length > 1 ? 's' : ''}</span></span>
              <span className="flex shrink-0 gap-0.5">{[1, 2, 3].map(s => <Star key={s} size={15} className={s <= stars ? 'text-amber-500' : 'text-[var(--line)]'} fill={s <= stars ? 'currentColor' : 'none'} />)}</span>
            </button>); })}</div></section>); })}
      </div>
    </main>
  );

  const lessonView = activeLesson && (
    <main className="mx-auto w-full max-w-[520px] px-4 pb-28 pt-4">
      <button onClick={() => setActiveLesson(null)} className="flex items-center gap-1 text-sm font-bold text-[var(--muted)]"><ChevronLeft size={18} /> Entraînement</button>
      <div className="mt-3 flex items-center justify-between gap-2"><span className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">Chapitre {activeLesson.chapter} · Leçon {activeLesson.id}/20</span><span className="text-xs font-bold">⭐ {earnedStars || progress[activeLesson.id]?.stars || 0} · {xp} XP</span></div>
      <h1 className="font-display mt-2 text-[clamp(1.7rem,7vw,2.3rem)] font-bold leading-tight">{activeLesson.title}</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-[var(--muted)]">{activeLesson.intro}</p>
      {!lessonDone && !examDone && <div className="mt-3 flex items-center justify-between rounded-2xl bg-[var(--surface)] px-3 py-2 text-sm font-bold border border-[var(--line)]"><span>{activeLesson.exam ? `Puzzle ${exIdx + 1}/5 · Score ${examScore}` : `Étape ${exIdx + 1}/${activeLesson.exercises.length}`}</span><span className="text-[var(--muted)]">{tAttempts} essai{tAttempts > 1 ? 's' : ''} manqué{tAttempts > 1 ? 's' : ''}</span></div>}
      <div className="mt-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3 py-3"><div className="text-sm font-bold">{tEx?.prompt}</div>{tPending && <div className="mt-1 text-xs text-[var(--muted)]">Rafle en cours : {tPending.path.map(man).join(' → ')} — choisis l’atterrissage suivant.</div>}</div>
      <div className="mt-3"><BoardView b={tBoard} onTap={handleTrainingSquare} sel={tSelected} destSet={tDests} pendingCap={new Set(tPending ? tPending.captured : [])} last={null} hintPos={tHintPos} disabled={lessonDone || examDone} /></div>
      {tFeedback && <div role="status" className={`mt-3 rounded-2xl px-3 py-3 text-sm font-bold ${tOk ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'}`}>{tFeedback}</div>}
      {examFailedStep && <button onClick={() => advanceTraining(false)} className="mt-3 w-full rounded-2xl bg-[var(--primary)] px-4 py-3.5 font-bold text-white">Puzzle suivant</button>}
      {!lessonDone && !examDone && !examFailedStep && <div className="mt-3 grid grid-cols-2 gap-2"><button onClick={() => setTShowHint(v => !v)} className="flex items-center justify-center gap-2 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3 py-3.5 text-sm font-bold"><Lightbulb size={17} /> {tShowHint ? 'Masquer l’indice' : 'Indice'}</button><button onClick={restartLesson} className="flex items-center justify-center gap-2 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3 py-3.5 text-sm font-bold"><RetryIcon size={17} /> Recommencer</button></div>}
      {tShowHint && !lessonDone && <div className="mt-2 rounded-2xl bg-[var(--surface2)] px-3 py-2 text-sm">{activeLesson.exam ? tEx?.hint : tEx?.hint}</div>}
      {(lessonDone || examDone) && (
        <div className="mt-4 rounded-3xl bg-[var(--primary)] p-5 text-white text-center">
          {activeLesson.id === 20 && examScore >= 4 ? <><Trophy size={34} className="mx-auto" /><div className="mt-2 text-xl font-bold">Examen réussi !</div><div className="mt-1 text-sm opacity-90">Badge débloqué : Maître des dames — {examScore}/5, {earnedStars} étoiles.</div></>
          : examDone && examScore < 4 ? <><div className="text-xl font-bold">Score : {examScore}/5</div><div className="mt-1 text-sm opacity-90">Il faut 4/5 pour valider. Réessaie, tu y es presque.</div><button onClick={restartLesson} className="mt-3 w-full rounded-full bg-white px-4 py-3 font-bold text-black">Réessayer l’examen</button></>
          : <><div className="flex justify-center gap-1">{[1, 2, 3].map(s => <Star key={s} size={28} className={s <= earnedStars ? 'text-amber-300' : 'text-white/40'} fill="currentColor" />)}</div><div className="mt-2 text-xl font-bold">Bravo !</div><div className="mt-1 text-sm opacity-90">Leçon terminée · {earnedStars} étoile{earnedStars > 1 ? 's' : ''} · +{earnedStars * 20 + 10} XP</div></>}
          {!examDone || examScore >= 4 ? <div className="mt-4 grid grid-cols-2 gap-2"><button onClick={() => setActiveLesson(null)} className="rounded-full border border-white px-3 py-3 text-sm font-bold">Liste des leçons</button><button onClick={nextLesson} className="rounded-full bg-white px-3 py-3 text-sm font-bold text-black">{activeLesson.id < 20 ? 'Leçon suivante' : 'Terminer'}</button></div> : <button onClick={() => setActiveLesson(null)} className="mt-4 w-full rounded-full border border-white px-3 py-3 text-sm font-bold">Liste des leçons</button>}
        </div>
      )}
      <p className="mt-3 text-center text-xs text-[var(--muted)]">{saveMsg}</p>
    </main>
  );

  const topPlayer = flipped ? { name: nameW, color: 'W' as Color, time: whiteTime } : { name: nameB, color: 'B' as Color, time: blackTime };
  const bottomPlayer = flipped ? { name: nameB, color: 'B' as Color, time: blackTime } : { name: nameW, color: 'W' as Color, time: whiteTime };

  const gameContent = (
    <main className="mx-auto w-full max-w-[520px] px-3 pb-32 pt-4 sm:px-4">
      <div className="flex items-center justify-between gap-2"><div><span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">Dames internationales · 10 × 10</span><h1 className="font-display text-[clamp(1.5rem,6vw,2.1rem)] font-bold leading-tight">{mode === 'ai' ? 'Contre l’IA' : mode === 'local' ? 'Deux joueurs' : 'Analyse'}</h1></div><div className="flex gap-1"><button onClick={() => setTheme(theme === 'clair' ? 'sombre' : 'clair')} className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)]" aria-label="Changer de thème">{theme === 'clair' ? <Moon size={17} /> : <Sun size={17} />}</button><button onClick={() => setSoundOn(!soundOn)} className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)]" aria-label="Son">{soundOn ? <Volume2 size={17} /> : <VolumeX size={17} />}</button><button onClick={() => setFlipped(!flipped)} className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)]" aria-label="Retourner le plateau"><RotateCcw size={17} /></button></div></div>
      {message && <div role="status" className="mt-3 rounded-xl border border-[var(--accent)] bg-[var(--surface)] px-3 py-2 text-sm">{message}</div>}
      {drawOffer && <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-[var(--surface)] px-3 py-2 text-sm border border-[var(--line)]"><Handshake size={17} /> Nulle proposée par les {drawOffer === 'W' ? 'Blancs' : 'Noirs'} : <button onClick={() => answerDraw(true)} className="rounded-full bg-[var(--primary)] px-3 py-1.5 text-white">Accepter</button><button onClick={() => answerDraw(false)} className="rounded-full border px-3 py-1.5">Refuser</button></div>}
      {status !== 'playing' && <div className="mt-3 rounded-2xl bg-[var(--primary)] px-4 py-3 text-white"><div className="flex items-center gap-2"><Trophy size={20} /><div className="font-bold">{status === 'draw' ? 'Partie nulle' : status === 'W' ? 'Les Blancs gagnent' : 'Les Noirs gagnent'}</div></div><div className="mt-1 text-sm opacity-90">{drawReason || 'Plus de coup légal ou plus de pièces.'}</div><div className="mt-2 flex gap-2"><button onClick={() => { setShowAnalysis(true); setReview(history.length); }} className="rounded-full bg-white px-3 py-2 text-sm font-bold text-black">Revoir la partie</button><button onClick={() => startGame()} className="rounded-full border border-white px-3 py-2 text-sm">Rejouer</button></div></div>}
      <div className="mt-4">
        <div className="flex items-center justify-between rounded-t-2xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5"><div className="flex min-w-0 items-center gap-2"><span className={`h-6 w-6 shrink-0 rounded-full ${topPlayer.color === 'W' ? 'piece-white' : 'piece-black'}`} /><span className="truncate text-sm font-bold [overflow-wrap:anywhere]">{topPlayer.name}</span>{displayTurn === topPlayer.color && status === 'playing' && review == null && <span className="shrink-0 rounded-full bg-[var(--accent)] px-2 py-0.5 text-[11px] font-bold">À jouer</span>}</div>{cadence !== 'none' && <span className={`font-mono text-sm font-bold ${displayTurn === topPlayer.color ? 'text-[var(--primary)]' : ''}`}>{fmt(topPlayer.time)}</span>}</div>
        {captureExists && status === 'playing' && review == null && <div className="border-x border-[var(--line)] bg-[var(--accent)] px-3 py-2 text-center text-sm font-bold text-black">Prise obligatoire !</div>}
        <div className="rounded-b-2xl border border-[var(--line)] bg-[var(--surface)] p-2 sm:p-3"><BoardView b={displayBoard} onTap={handleSquare} sel={selected} destSet={dests} pendingCap={pendingCaptured} last={lastMove} disabled={review != null} /><div className="mx-auto mt-2 flex max-w-[520px] flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted)]"><span>{pending ? `Rafle : ${pending.path.map(man).join(' → ')} — choisis la suite.` : status === 'playing' ? (mode === 'ai' && turn !== myColor ? 'L’IA réfléchit…' : 'Touche une pièce, puis une case surlignée.') : 'Partie terminée.'}</span><span>{CADENCE[cadence].label}</span></div></div>
        <div className="mt-2 flex items-center justify-between rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5"><div className="flex min-w-0 items-center gap-2"><span className={`h-6 w-6 shrink-0 rounded-full ${bottomPlayer.color === 'W' ? 'piece-white' : 'piece-black'}`} /><span className="truncate text-sm font-bold [overflow-wrap:anywhere]">{bottomPlayer.name}</span>{displayTurn === bottomPlayer.color && status === 'playing' && review == null && <span className="shrink-0 rounded-full bg-[var(--accent)] px-2 py-0.5 text-[11px] font-bold">À jouer</span>}</div>{cadence !== 'none' && <span className={`font-mono text-sm font-bold ${displayTurn === bottomPlayer.color ? 'text-[var(--primary)]' : ''}`}>{fmt(bottomPlayer.time)}</span>}</div>
      </div>
      <div className="mt-3 grid grid-cols-4 gap-2"><button onClick={handleUndo} disabled={!history.length} className="flex flex-col items-center gap-1 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-1 py-3 text-xs font-bold disabled:opacity-40"><Undo2 size={19} />Annuler</button><button onClick={() => startGame()} className="flex flex-col items-center gap-1 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-1 py-3 text-xs font-bold"><Play size={19} />Nouvelle</button><button onClick={resign} disabled={status !== 'playing'} className="flex flex-col items-center gap-1 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-1 py-3 text-xs font-bold disabled:opacity-40"><Flag size={19} />Abandon</button><button onClick={proposeDraw} disabled={status !== 'playing'} className="flex flex-col items-center gap-1 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-1 py-3 text-xs font-bold disabled:opacity-40"><Handshake size={19} />Nulle</button></div>
      {(status !== 'playing' || showAnalysis || mode === 'analyse') && <div className="mt-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3"><div className="flex items-center justify-between text-sm font-bold"><span>Analyse</span><button onClick={() => { setReview(null); setShowAnalysis(false); }} className="flex items-center gap-1 text-xs font-normal"><X size={13} /> Quitter</button></div><div className="mt-2 flex items-center gap-2"><button onClick={() => setReview(Math.max(0, (review ?? history.length) - 1))} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--line)]" aria-label="Coup précédent"><ChevronLeft size={19} /></button><input aria-label="Position dans la partie" type="range" min={0} max={history.length} value={review ?? history.length} onChange={e => { setReview(Number(e.target.value)); setShowAnalysis(true); }} className="w-full accent-[var(--primary)]" /><button onClick={() => setReview(Math.min(history.length, (review ?? history.length) + 1))} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--line)]" aria-label="Coup suivant"><ChevronRight size={19} /></button></div><div className="mt-1 text-xs text-[var(--muted)]">{review == null ? 'Position finale' : review === 0 ? 'Position initiale' : `Après ${review}. ${history[review - 1]?.notation}`}</div></div>}
      <div className="mt-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3"><div className="flex items-center justify-between"><h2 className="font-bold">Partie</h2><span className="text-xs text-[var(--muted)]">{history.length} demi-coups</span></div><div className="mt-2 max-h-[220px] overflow-y-auto">{pairs.length === 0 && <p className="text-sm text-[var(--muted)]">Aucun coup joué.</p>}{pairs.map(p => (<button key={p.n} onClick={() => { setReview(p.n * 2 - (p.b ? 0 : 1)); setShowAnalysis(true); }} className={`grid w-full grid-cols-[2.2rem_1fr_1fr] gap-1 rounded-lg px-2 py-2 text-left text-sm ${review != null && Math.ceil(review / 2) === p.n ? 'bg-[var(--surface2)]' : ''}`}><span className="text-[var(--muted)]">{p.n}.</span><span className="font-semibold [overflow-wrap:anywhere]">{p.w ?? ''}</span><span className="font-semibold [overflow-wrap:anywhere]">{p.b ?? ''}</span></button>))}</div></div>
      <div className="mt-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-3 text-sm leading-relaxed text-[var(--muted)]"><div className="flex items-center gap-2 font-bold text-[var(--ink)]"><Crown size={16} /> Comment jouer</div><p className="mt-2">Pion : une case en diagonale vers l’avant, prise vers l’avant et l’arrière. Dame : glisse et prend à distance. En rafle, touche chaque atterrissage. Seule la rafle la plus longue est proposée.</p></div>
    </main>
  );

  return (
    <div data-safe-area-inset-root style={{ boxSizing: 'border-box', paddingTop: 'var(--safe-area-inset-top)', minHeight: '100vh', background: 'var(--bg)' }} className={theme === 'sombre' ? 'theme-sombre' : ''}>
      {screen === 'game' ? gameContent : tab === 'training' ? (activeLesson ? lessonView : trainingList) : homeContent}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--line)] bg-[var(--surface)]/95 backdrop-blur">
        <div className="mx-auto grid max-w-[520px] grid-cols-3 px-2 py-1">
          <button onClick={() => { setTab('jouer'); setScreen('home'); setActiveLesson(null); }} className={`flex flex-col items-center gap-0.5 rounded-xl px-2 py-2 text-xs font-bold ${tab === 'jouer' && screen !== 'game' ? 'text-[var(--primary)]' : 'text-[var(--muted)]'}`}><Home size={22} />Jouer</button>
          <button onClick={() => { setTab('training'); setScreen('home'); }} className={`flex flex-col items-center gap-0.5 rounded-xl px-2 py-2 text-xs font-bold ${tab === 'training' ? 'text-[var(--primary)]' : 'text-[var(--muted)]'}`}><GraduationCap size={22} />Entraînement</button>
          <button onClick={() => { setTab('analyse'); setScreen('home'); setMode('analyse'); setCadence('none'); startGame('analyse'); }} className={`flex flex-col items-center gap-0.5 rounded-xl px-2 py-2 text-xs font-bold ${tab === 'analyse' ? 'text-[var(--primary)]' : 'text-[var(--muted)]'}`}><BarChart3 size={22} />Analyse</button>
        </div>
        <div className="flex items-center justify-center gap-1 pb-2 text-[10px] text-[var(--muted)]"><Sparkles size={11} /> {completedCount}/20 leçons · {xp} XP {progress[20] ? '· Maître des dames' : ''}</div>
      </nav>
      {screen === 'game' && <button onClick={() => { setScreen('home'); setTab('jouer'); }} className="fixed bottom-[86px] right-3 z-40 flex h-11 items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 text-xs font-bold shadow-md"><Target size={15} /> Accueil</button>}
    </div>
  );
}
