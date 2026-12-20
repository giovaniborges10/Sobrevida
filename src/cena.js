// Desenho da batalha em pixel art, feito só com retângulos (P = tamanho do "pixel").
import { CATALOGO, RARIDADES, TIPOS } from './itens.js'
import { funcao } from './motor.js'

const P = 5
const CHAO = 300
// pele, cabelo, roupa
const VISUAL = {
  'Chico Tatuado': ['#d8b48a', '#2a1a14', '#2b2b33'], 'Dona Carol': ['#e0b890', '#b9b2aa', '#6f7f5a'], Treinador: ['#8a5a3a', '#1a100c', '#5a4a8a'], 'Cris Ruivo': ['#d8b48a', '#8c4a24', '#2f5a3a'], 'Sang-ho': ['#e0b890', '#1a100c', '#8a8f96'],
  Selene: ['#8a5a3a', '#1a100c', '#d9d2c4'], 'Seu Ercílio': ['#e0b890', '#e4e0d8', '#8a7a5a'], 'Dr. Roberto Nevile': ['#8a5a3a', '#1a100c', '#e8e4da'], Elis: ['#e0b890', '#8c4a24', '#7a3a4a'],
  'Luís do TI': ['#8a5a3a', '#1a100c', '#d8d4cc'], Zoé: ['#e0b890', '#3a1e16', '#b8404a'], 'Jéssica Valentim': ['#e0b890', '#3a1e16', '#3f78a8'], Tocantins: ['#d8b48a', '#c9a06a', '#a8752a'],
  Xande: ['#d8b48a', '#a86a35', '#8c2f24'], Micaela: ['#7a4c30', '#1a100c', '#6a5a3a'], Cinza: ['#d8b48a', '#1a100c', '#3f5f9a'], Diácono: ['#d8b48a', '#3a2a1a', '#4a4038'], Erre: ['#a9b89a', '#2a1a14', '#8c2f24'],
  'Nina Gambiarra': ['#c9956b', '#5a2340', '#4a5aa0'], 'Elinho Mecânico': ['#e0b890', '#8c5a24', '#d9c23a'], 'Dr. Gerson Freire': ['#d8b48a', '#5a3018', '#d8741f'],
  Glênio: ['#e0b890', '#1a100c', '#5f7d32'], 'Franco Oeste': ['#d8b48a', '#1a100c', '#7a5a34'], 'Caio Grua': ['#d8b48a', '#3a2a1a', '#3a6a7a'], 'Dario Dias': ['#d8b48a', '#4a3020', '#3f4a34'],
}
const FORMA_INICIAL = { muralha: 'escudo', medico: 'pistola', atirador: 'pistola', retalhador: 'taco', engenheiro: 'pistola', batedor: 'faca' }
const ZUMBI = {
  errante: { pele: '#7f9a6c', roupa: '#4a5646', l: 6, a: 7 },
  corredor: { pele: '#a3b36a', roupa: '#70402f', l: 5, a: 7 },
  inchado: { pele: '#9a8f5a', roupa: '#5f5532', l: 10, a: 9 },
  blindado: { pele: '#7f9a6c', roupa: '#39485a', l: 11, a: 12 },
}

// Desenha um sobrevivente do grupo com a arma que ele está usando.
export function heroi(c, x, chao, h, t = 0, golpe = 0, caido = false) {
  const [pele, cabelo, roupa] = VISUAL[h.nome]
  const f = funcao(h)
  const q = (cor, a, b, l, a2) => { c.fillStyle = cor; c.fillRect(x + a * P, chao + b * P, l * P, a2 * P) }
  if (caido) {
    q(roupa, -4, -3, 6, 3); q(pele, 2, -4, 4, 4); q(cabelo, 5, -4, 1, 4); q('#0b0606', -7, -2, 3, 2)
    return
  }
  const r = Math.sin(t * 3 + h.id) > 0 ? 0 : 1
  q('#0b0606', -3, -5, 2, 5); q('#0b0606', 1, -5, 2, 5)
  q(roupa, -3, -12 + r, 6, 7)
  q(pele, -2, -17 + r, 5, 5); q(cabelo, -3, -18 + r, 6, 2); q(cabelo, -3, -17 + r, 1, 3); q('#140c0a', 1, -15 + r, 1, 1)
  if (f === 'medico') { q('#e5482f', -1, -11 + r, 1, 3); q('#e5482f', -2, -10 + r, 3, 1) }
  if (f === 'engenheiro') q('#e6b23a', -3, -19 + r, 7, 2)
  if (f === 'batedor') q('#c0392b', -3, -18 + r, 7, 1)
  const g = golpe > 0
  q(pele, 2, -11 + r, g ? 5 : 4, 2)
  arma(q, h.equip.arma ? TIPOS[CATALOGO.get(h.equip.arma.nome).tipo].forma : FORMA_INICIAL[f], r, g)
}

function arma(q, forma, r, g) {
  const k = g ? 1 : 0 // recuo do tiro
  if (forma === 'escudo') { q('#8fa3a0', 5 + k, -16 + r, 3, 13); q('#5d706d', 6 + k, -14 + r, 1, 4) }
  if (forma === 'taco') g ? q('#c9a06a', 6, -11 + r, 8, 2) : q('#c9a06a', 6, -20 + r, 2, 10)
  if (forma === 'marreta') { if (g) { q('#8a6238', 6, -10 + r, 7, 1); q('#8fa3a0', 12, -13 + r, 3, 6) } else { q('#8a6238', 6, -19 + r, 1, 10); q('#8fa3a0', 4, -21 + r, 6, 3) } }
  if (forma === 'faca') g ? q('#cfd6da', 6, -11 + r, 6, 1) : q('#cfd6da', 6, -16 + r, 1, 6)
  if (forma === 'espada') g ? q('#e4ecef', 6, -11 + r, 11, 1) : q('#e4ecef', 6, -22 + r, 1, 12)
  if (forma === 'haste') { q('#8a6238', 2 + k * 5, -10 + r, 12, 1); q('#cfd6da', 14 + k * 5, -11 + r, 3, 3) }
  if (forma === 'serra') { q('#d8741f', 5, -12 + r, 4, 4); q('#cfd6da', 9, -11 + r, 8, 2) }
  if (forma === 'pistola') { q('#5d666e', 6 - k, -12 + r, 4, 2); q('#3a3f45', 6 - k, -10 + r, 1, 2) }
  if (forma === 'fuzil') { q('#5d666e', 3 - k, -12 + r, 10, 2); q('#6a4a2a', 2 - k, -11 + r, 3, 2) }
  if (forma === 'arco') { q('#8a6238', 7, -16 + r, 1, 11); q('#8a6238', 6, -17 + r, 1, 2); q('#8a6238', 6, -6 + r, 1, 2); q('#efe6d8', 3, -11 + r, g ? 2 : 6, 1) }
  if (forma === 'chama') { q('#8c2f24', 4, -12 + r, 6, 3); if (g) { q('#ff8a1f', 10, -13 + r, 8, 5); q('#ffd27a', 10, -12 + r, 5, 3) } }
}

function zumbi(c, z, t) {
  const s = ZUMBI[z.tipo]
  const passo = Math.sin(t * (z.vel / 14) + z.max) > 0 ? 1 : 0
  const e = s.l / 2
  const q = (cor, a, b, l, h) => { c.fillStyle = cor; c.fillRect(z.x + a * P, CHAO + b * P, l * P, h * P) }
  q('#0b0606', -e, -5 + passo, 2, 5 - passo); q('#0b0606', e - 2, -4 - passo, 2, 4 + passo)
  q(s.roupa, -e, -5 - s.a, s.l, s.a)
  q(s.pele, -2, -10 - s.a, 5, 5); q('#e5482f', -1, -8 - s.a, 1, 1)
  q(s.pele, -e - 4, -4 - s.a + passo, 4, 2); q(s.pele, -e - 3, -1 - s.a, 3, 2)
  if (z.tipo === 'blindado') { q('#222d3a', -3, -11 - s.a, 7, 3); q('#8fa3b5', -3, -3 - s.a, 6, 3) }
  if (z.tipo === 'inchado') q('#c8b85e', -2, -8, 3, 3)
  if (z.atordoado > 0) { q('#ffd27a', -3, -13 - s.a, 1, 1); q('#ffd27a', 0, -14 - s.a, 1, 1); q('#ffd27a', 3, -13 - s.a, 1, 1) }
  if (z.vida < z.max) {
    q('#0b0606', -4, -16 - s.a, 8, 1); q('#e5482f', -4, -16 - s.a, (8 * Math.max(0, z.vida)) / z.max, 1)
  }
}

const CEUS = [['#1a0e10', '#8a3a22'], ['#140f1c', '#7a3350'], ['#0d1518', '#2f6a5e'], ['#0c1220', '#3a5580'], ['#17100a', '#8a6a22']]
let fundo, fundoZona
function cenario(zona) {
  if (fundoZona === zona) return fundo
  fundoZona = zona
  fundo = Object.assign(document.createElement('canvas'), { width: 720, height: 360 })
  const c = fundo.getContext('2d')
  let s = 77 + zona * 991
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  const g = c.createLinearGradient(0, 0, 0, CHAO)
  g.addColorStop(0, CEUS[zona][0]); g.addColorStop(1, CEUS[zona][1])
  c.fillStyle = g; c.fillRect(0, 0, 720, 360)
  c.fillStyle = '#f1dcb4'; c.beginPath(); c.arc(400, 70, 30, 0, 7); c.fill()
  for (const [cor, alt, janela] of [['#2b1513', 170, '#7a3a24'], ['#170c0c', 110, '#e8a648']]) {
    for (let x = -10; x < 720;) {
      const l = 48 + Math.floor(r() * 16) * P
      const a = alt * (0.45 + r() * 0.65)
      c.fillStyle = cor; c.fillRect(x, CHAO - a, l, a)
      for (let i = 0; i < 4; i++) c.fillRect(x + Math.floor((r() * l) / 12) * 12, CHAO - a - 8, 12, 10)
      c.fillStyle = janela
      for (let jx = x + 10; jx < x + l - 12; jx += 18) for (let jy = CHAO - a + 14; jy < CHAO - 16; jy += 22) if (r() < 0.22) c.fillRect(jx, jy, 8, 10)
      x += l + Math.floor(r() * 4) * 8
    }
  }
  c.fillStyle = '#120909'; c.fillRect(0, CHAO, 720, 60)
  c.fillStyle = '#3a2016'; for (let x = 8; x < 720; x += 44) c.fillRect(x, CHAO + 34, 22, 4)
  return fundo
}

const TEMPO_GOLPE = 0.18
let textos = []
let pedacos = []
let golpes = new Map() // id do sobrevivente -> { resta, alvo }

const escrever = (x, y, s, cor, g, vida) => textos.push({ x, y, s, cor, g, vida })

function lerEventos(e, fmt) {
  const l = e.luta
  for (const v of e.eventos.splice(0)) {
    if (v.tipo === 'dano' && (v.critico || textos.length < 14)) escrever(v.x - 14 + Math.random() * 28, CHAO - 100, fmt(v.valor), v.critico ? '#ffd27a' : '#efe6d8', v.critico ? 24 : 16, 0.7)
    if (v.tipo === 'ferido' && textos.length < 18) escrever(v.x, CHAO - 104, '-' + fmt(v.valor), '#ff7a5c', 16, 0.6)
    if (v.tipo === 'cura') escrever(v.x, CHAO - 112, '+' + fmt(v.valor), '#8fd67a', 18, 0.9)
    if (v.tipo === 'nivel') escrever(v.x, CHAO - 130, 'Nv ' + v.nivel, '#e6cc80', 17, 1.4)
    if (v.tipo === 'habilidade') escrever(v.x, CHAO - 150 - (v.id % 3) * 18, v.nome, '#9fd6cf', 17, 1.1)
    if (v.tipo === 'item') escrever(Math.min(v.x, 600), CHAO - 170, v.nome, RARIDADES.get(v.raridade).color, 20, 2)
    if (v.tipo === 'resgate') escrever(360, 150, 'Sobrevivente encontrado!', '#e6cc80', 30, 2.4)
    if (v.tipo === 'golpe') golpes.set(v.id, { resta: TEMPO_GOLPE, alvo: v.x })
    if (v.tipo === 'torreta') { const x = l.frente + 64; pedacos.push({ x, y: CHAO - 32, vx: 600, vy: 0, cor: '#ffd27a', vida: Math.max(0.02, (v.x - x) / 600) }) }
    if (v.tipo === 'abate') for (let i = 0; i < 9; i++) pedacos.push({ x: v.x, y: CHAO - 34, vx: (Math.random() - 0.3) * 180, vy: -Math.random() * 180, cor: i % 3 ? ZUMBI[v.zumbi].pele : '#8c2f24', vida: 0.6, cai: true })
  }
  textos = textos.slice(-40)
  pedacos = pedacos.slice(-120)
}

function membro(c, l, p, t) {
  const g = golpes.get(p.h.id)
  let x = p.x
  if (g && p.a.perto && !p.caido) x += (l.frente - p.x + 14) * Math.sin((Math.PI * g.resta) / TEMPO_GOLPE) // avança, bate e volta
  heroi(c, x, CHAO, p.h, t, g?.resta ?? 0, p.caido)
  if (g && !p.a.perto && !p.caido) {
    c.fillStyle = '#ffd27a'; c.fillRect(x + 50, CHAO - 60, 8, 8)
    c.globalAlpha = 0.5; c.fillRect(x + 58, CHAO - 57, Math.max(0, g.alvo - x - 58), 2); c.globalAlpha = 1
  }
  if (!p.caido && (p.guarda > 0 || p.escudo > 0 || l.imune > 0)) { c.strokeStyle = l.imune > 0 ? '#e6cc80' : '#9fd6cf'; c.lineWidth = 3; c.strokeRect(x - 19, CHAO - 98, 40, 98) }
  const v = Math.max(0, p.vida) / p.a.VID
  c.fillStyle = '#0b0606'; c.fillRect(p.x - 19, CHAO + 8, 38, 10)
  c.fillStyle = p.infec > 0 ? '#a3b36a' : v < 0.3 ? '#e5482f' : '#5fa8a0'; c.fillRect(p.x - 17, CHAO + 10, 34 * v, 6)
}

export function desenhar(c, e, t, dt, fmt) {
  const l = e.luta
  lerEventos(e, fmt)
  for (const [id, g] of golpes) if ((g.resta -= dt) <= 0) golpes.delete(id)

  c.drawImage(cenario(Math.min(4, Math.floor((e.fase - 1) / 10))), 0, 0)
  for (let i = l.zumbis.length - 1; i >= 0; i--) zumbi(c, l.zumbis[i], t)
  if (l.torreta > 0) {
    const x = l.frente
    c.fillStyle = '#7a7f86'; c.fillRect(x + 38, CHAO - 36, 20, 12); c.fillRect(x + 56, CHAO - 33, 10, 5)
    c.fillStyle = '#3a3f45'; c.fillRect(x + 44, CHAO - 24, 4, 24); c.fillRect(x + 36, CHAO - 4, 22, 4)
  }
  for (let i = l.herois.length - 1; i >= 0; i--) membro(c, l, l.herois[i], t)

  for (const p of pedacos) {
    p.vida -= dt; p.x += p.vx * dt; p.y += p.vy * dt
    if (p.cai) p.vy += 700 * dt
    c.fillStyle = p.cor; c.fillRect(p.x, Math.min(p.y, CHAO - P), P, P)
  }
  c.textAlign = 'center'; c.lineJoin = 'round'; c.strokeStyle = '#140c0a'; c.lineWidth = 4
  for (const s of textos) {
    s.vida -= dt; s.y -= 30 * dt
    c.globalAlpha = Math.max(0, Math.min(1, s.vida * 3))
    c.font = `700 ${s.g}px Oswald, Impact, sans-serif`; c.strokeText(s.s, s.x, s.y); c.fillStyle = s.cor; c.fillText(s.s, s.x, s.y)
  }
  c.globalAlpha = 1
  pedacos = pedacos.filter((p) => p.vida > 0)
  textos = textos.filter((s) => s.vida > 0)
  if (l.perdeu) {
    c.fillStyle = '#0b060699'; c.fillRect(0, 130, 720, 66)
    c.font = '700 30px Oswald, Impact, sans-serif'; c.fillStyle = '#ff7a5c'; c.fillText('A equipe caiu! Recuando uma fase', 360, 173)
  }
}
