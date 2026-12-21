// Cenários pintados das cinco zonas, em alta resolução: céu de tempestade, silhuetas ao longe, névoa,
// ruínas da zona, chão de terra com mato. Desenhados uma vez por zona e guardados.
import { LARG, ALT, CHAO } from './cenario.js'

export const K = 3 // pixels por unidade do cenário
const W = LARG * K, H = ALT * K

const ZONAS = [
  // céu (alto, meio, horizonte), longe, prédios, terra, mato, luz das janelas, astro
  { ceu: ['#2a2452', '#8a4f86', '#f4a77a'], longe: '#7a5a8a', perto: '#6e4c48', terra: ['#8a6a4e', '#5a4434'], mato: ['#5f8a3a', '#9ac04a'], janela: '#ffc860', astro: [300, 50, '#ffd9a0'] },
  { ceu: ['#3a1f4a', '#b0506a', '#ffb070'], longe: '#8a5a7a', perto: '#5e4258', terra: ['#8a6e58', '#5e4a3e'], mato: ['#6a8a3a', '#a8b850'], janela: '#ffd890', astro: [90, 58, '#ffe0a0'] },
  { ceu: ['#1a2a4a', '#3f6a8a', '#a8d8cc'], longe: '#4f708a', perto: '#465a68', terra: ['#6e6a58', '#4a4840'], mato: ['#4f8a50', '#86c060'], janela: '#d8f8e0', astro: [330, 30, '#e8fff8'] },
  { ceu: ['#141c3e', '#2f4a7e', '#8aa8d0'], longe: '#3e5888', perto: '#3a4466', terra: ['#5e5a52', '#3e3c38'], mato: ['#4a7a58', '#7aaa62'], janela: '#ffe0a0', astro: [200, 26, '#f4f0ff'] },
  { ceu: ['#3a2a1e', '#9a6a3a', '#ffd08a'], longe: '#8a7050', perto: '#62503a', terra: ['#8a7450', '#5c4c32'], mato: ['#7a8a3a', '#b8b050'], janela: '#ffc870', astro: [120, 44, '#fff0c0'] },
]
// postes de luz da rua: x de cada um; a cabeça fica em CHAO - 40
const POSTES = [[96, 300], [60, 250], [40, 200], [150, 350], [200, 380]]
// fontes de luz de cada zona, em unidades do cenário: [x, y, raio, cor]
export const LUZES = POSTES.map((xs) => xs.map((x) => [x, CHAO - 40, 60, '#ffcf7a']))

function sorteio(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647 }

function nuvens(c, a, cores, y0, y1, n) {
  c.save(); c.filter = 'blur(5px)'
  for (let i = 0; i < n; i++) {
    const x = a() * (LARG + 80) - 40, y = y0 + a() * (y1 - y0), rx = 25 + a() * 55, ry = 8 + a() * 14
    const g = c.createLinearGradient(0, y - ry, 0, y + ry)
    g.addColorStop(0, cores[0]); g.addColorStop(1, cores[1])
    c.fillStyle = g; c.globalAlpha = 0.55 + a() * 0.35
    c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill()
  }
  c.restore()
}

function silhueta(c, a, cor, base, alto, larg, telhados) {
  c.fillStyle = cor
  c.beginPath(); c.moveTo(-10, base)
  for (let x = -10; x < LARG + 20;) {
    const l = larg * (0.6 + a() * 0.8), h = alto * (0.4 + a() * 0.7)
    if (telhados && a() < 0.45) { c.lineTo(x, base - h); c.lineTo(x + l / 2, base - h - l * 0.35); c.lineTo(x + l, base - h) }
    else { c.lineTo(x, base - h); if (a() < 0.3) { c.lineTo(x + l * 0.3, base - h); c.lineTo(x + l * 0.35, base - h - 6); c.lineTo(x + l * 0.45, base - h) } c.lineTo(x + l, base - h) }
    x += l + a() * 4
  }
  c.lineTo(LARG + 20, base); c.closePath(); c.fill()
}

// Prédio arruinado pintado: parede com degradê, janelas (algumas acesas), telhado e rachaduras.
function predio(c, a, x, base, l, h, cor, janela, empena) {
  const g = c.createLinearGradient(x, 0, x + l, 0)
  g.addColorStop(0, shade(cor, -18)); g.addColorStop(0.7, cor); g.addColorStop(1, shade(cor, 12))
  c.fillStyle = g
  c.beginPath()
  c.moveTo(x, base); c.lineTo(x, base - h)
  if (empena) c.lineTo(x + l / 2, base - h - l * 0.4)
  else { c.lineTo(x + l * 0.6, base - h); c.lineTo(x + l * 0.7, base - h + 5); c.lineTo(x + l * 0.8, base - h - 2) }
  c.lineTo(x + l, base - h); c.lineTo(x + l, base); c.closePath(); c.fill()
  c.strokeStyle = 'rgba(20,16,14,0.55)'; c.lineWidth = 0.6; c.stroke()
  if (empena) { c.fillStyle = shade(cor, -34); c.beginPath(); c.moveTo(x - 2, base - h); c.lineTo(x + l / 2, base - h - l * 0.4 - 2); c.lineTo(x + l + 2, base - h); c.lineTo(x + l + 2, base - h + 2); c.lineTo(x + l / 2, base - h - l * 0.4 + 1); c.lineTo(x - 2, base - h + 2); c.fill() }
  for (let jy = base - h + 6; jy < base - 10; jy += 11) for (let jx = x + 4; jx < x + l - 7; jx += 9) {
    const acesa = a() < 0.3
    c.fillStyle = acesa ? janela : a() < 0.5 ? 'rgba(14,18,20,0.85)' : 'rgba(40,50,56,0.9)'
    c.beginPath(); c.roundRect(jx, jy, 4.5, 6, 0.8); c.fill()
    if (!acesa && a() < 0.3) { c.strokeStyle = '#6a5034'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(jx - 0.6, jy + 2); c.lineTo(jx + 5, jy + 3.4); c.stroke() } // tábua
  }
  c.strokeStyle = 'rgba(20,16,14,0.4)'; c.lineWidth = 0.5
  for (let i = 0; i < 3; i++) { const rx = x + a() * l, ry = base - a() * h; c.beginPath(); c.moveTo(rx, ry); c.lineTo(rx + 3 - a() * 6, ry + 4); c.lineTo(rx + 2 - a() * 4, ry + 8); c.stroke() }
}
function shade(hex, n) {
  const v = parseInt(hex.slice(1), 16)
  const f = (x) => Math.max(0, Math.min(255, Math.round(x + n)))
  return '#' + ((f(v >> 16) << 16) | (f((v >> 8) & 255) << 8) | f(v & 255)).toString(16).padStart(6, '0')
}

// O que dá cara a cada zona, na frente das ruínas.
const MARCO = [
  (c) => { // Bairro: cerca de madeira e caixa d'água
    c.fillStyle = '#4a3a2a'; for (let x = 6; x < 150; x += 7) { c.beginPath(); c.roundRect(x, CHAO - 22, 4, 22, 1); c.fill() }
    c.fillRect(4, CHAO - 18, 148, 2.2); c.fillRect(4, CHAO - 9, 148, 2.2)
    // caixa d'água sobre pernas de ferro
    c.strokeStyle = '#2a2026'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(303, 52); c.lineTo(299, CHAO - 14); c.moveTo(323, 52); c.lineTo(327, CHAO - 14); c.moveTo(302, 66); c.lineTo(325, 88); c.moveTo(324, 66); c.lineTo(301, 88); c.stroke()
    const t = c.createLinearGradient(300, 0, 326, 0); t.addColorStop(0, '#4a3a4a'); t.addColorStop(0.6, '#7a6070'); t.addColorStop(1, '#5a4656')
    c.fillStyle = t; c.beginPath(); c.roundRect(300, 34, 26, 19, 2); c.fill()
    c.fillStyle = '#3a2a36'; c.beginPath(); c.moveTo(298, 35); c.lineTo(313, 27); c.lineTo(328, 35); c.closePath(); c.fill()
    c.fillStyle = '#2a2026'; for (const y of [40, 46]) c.fillRect(300, y, 26, 1)
  },
  (c) => { // Centro comercial: letreiro torto
    c.save(); c.translate(150, 52); c.rotate(-0.06); c.fillStyle = '#6a3a2e'; c.beginPath(); c.roundRect(0, 0, 86, 16, 3); c.fill(); c.fillStyle = '#e8c070'; c.font = 'bold 10px Georgia, serif'; c.fillText('MERCADO', 18, 12); c.restore()
  },
  (c) => { // Hospital: cruz vermelha na fachada
    const g = c.createLinearGradient(222, 0, 306, 0); g.addColorStop(0, '#5e625c'); g.addColorStop(1, '#7c8078')
    c.fillStyle = g; c.beginPath(); c.roundRect(222, 30, 84, CHAO - 44, 2); c.fill(); c.strokeStyle = 'rgba(20,16,14,0.55)'; c.lineWidth = 0.6; c.stroke()
    for (let y = 62; y < CHAO - 22; y += 11) for (let x = 228; x < 300; x += 9) { c.fillStyle = (x * 7 + y) % 5 ? 'rgba(14,18,20,0.85)' : '#cfe8d0'; c.beginPath(); c.roundRect(x, y, 4.5, 6, 0.8); c.fill() }
    c.fillStyle = '#e4ddd0'; c.beginPath(); c.roundRect(250, 34, 28, 24, 2); c.fill(); c.fillStyle = '#a8302a'; c.fillRect(260, 37, 8, 18); c.fillRect(254, 42, 20, 8)
  },
  (c) => { // Porto: guindaste e contêineres
    c.strokeStyle = '#a8462e'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(300, 100); c.lineTo(300, 22); c.lineTo(372, 22); c.moveTo(300, 40); c.lineTo(330, 22); c.stroke()
    for (const [x, y, cor] of [[40, CHAO - 14, '#2e6a7a'], [78, CHAO - 14, '#a8462e'], [58, CHAO - 28, '#c89a3a']]) { c.fillStyle = cor; c.beginPath(); c.roundRect(x, y - 14, 36, 14, 1.5); c.fill(); c.fillStyle = 'rgba(0,0,0,0.2)'; for (let i = 3; i < 34; i += 4) c.fillRect(x + i, y - 13, 1, 12) }
  },
  (c) => { // Base militar: torre de vigia e sacos de areia
    c.strokeStyle = '#4a3a28'; c.lineWidth = 2; c.beginPath(); c.moveTo(316, CHAO - 14); c.lineTo(324, 40); c.moveTo(348, CHAO - 14); c.lineTo(340, 40); c.stroke(); c.fillStyle = '#5a4630'; c.beginPath(); c.roundRect(314, 30, 36, 12, 2); c.fill()
    for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? '#8a7a54' : '#7a6a48'; c.beginPath(); c.ellipse(20 + i * 11, CHAO - 6, 6, 3.6, 0, 0, Math.PI * 2); c.fill() }
  },
]

const prontos = []
export function paisagem(z) {
  if (prontos[z]) return prontos[z]
  const cv = Object.assign(document.createElement('canvas'), { width: W, height: H })
  const c = cv.getContext('2d')
  c.scale(K, K)
  const a = sorteio(97 + z * 131)
  const Z = ZONAS[z]
  // céu
  const g = c.createLinearGradient(0, 0, 0, CHAO)
  g.addColorStop(0, Z.ceu[0]); g.addColorStop(0.6, Z.ceu[1]); g.addColorStop(1, Z.ceu[2])
  c.fillStyle = g; c.fillRect(0, 0, LARG, ALT)
  nuvens(c, a, [shade(Z.ceu[1], 30), shade(Z.ceu[0], -6)], 4, 50, 26)
  nuvens(c, a, [shade(Z.ceu[2], 10), shade(Z.ceu[1], -10)], 40, 72, 14)
  // ao longe: morros e cidade azulada
  // lua ou sol baixo, com halo
  { const [ax, ay, cor] = Z.astro; const h = c.createRadialGradient(ax, ay, 2, ax, ay, 46); h.addColorStop(0, cor + 'aa'); h.addColorStop(1, cor + '00'); c.fillStyle = h; c.fillRect(ax - 50, ay - 50, 100, 100); c.fillStyle = cor; c.beginPath(); c.arc(ax, ay, 9, 0, Math.PI * 2); c.fill() }
  silhueta(c, a, Z.longe, 100, 34, 40, false)
  const neb = c.createLinearGradient(0, 70, 0, 104)
  neb.addColorStop(0, Z.ceu[2] + '00'); neb.addColorStop(1, Z.ceu[2] + 'aa')
  c.fillStyle = neb; c.fillRect(0, 60, LARG, 50)
  silhueta(c, a, shade(Z.longe, -22), 108, 26, 24, true)
  // ruínas da zona
  for (let x = -8; x < LARG;) {
    const l = 30 + a() * 30, h = 34 + a() * 40
    predio(c, a, x, CHAO - 14, l, h, shade(Z.perto, Math.round(a() * 24)), Z.janela, a() < 0.4)
    x += l + 6 + a() * 22
  }
  MARCO[z](c)
  // postes acesos
  for (const x of POSTES[z]) {
    c.fillStyle = '#231c24'; c.fillRect(x - 0.8, CHAO - 40, 1.6, 40); c.fillRect(x - 2.2, CHAO - 3, 4.4, 3); c.fillRect(x - 3.5, CHAO - 42, 7, 1.6)
    const h = c.createRadialGradient(x, CHAO - 38, 0.5, x, CHAO - 38, 22); h.addColorStop(0, '#fff2c0'); h.addColorStop(0.15, '#ffcf7a99'); h.addColorStop(1, '#ffcf7a00')
    c.fillStyle = h; c.fillRect(x - 24, CHAO - 62, 48, 48)
    c.fillStyle = '#fff4cc'; c.beginPath(); c.roundRect(x - 2, CHAO - 40.4, 4, 4, 1); c.fill()
  }
  // névoa baixa entre as ruínas e a rua
  const nev = c.createLinearGradient(0, CHAO - 36, 0, CHAO - 8)
  nev.addColorStop(0, 'rgba(190,210,215,0)'); nev.addColorStop(1, 'rgba(190,210,215,0.22)')
  c.fillStyle = nev; c.fillRect(0, CHAO - 40, LARG, 34)
  // chão de terra batida com bordas de mato
  const t = c.createLinearGradient(0, CHAO - 14, 0, ALT)
  t.addColorStop(0, Z.terra[0]); t.addColorStop(1, Z.terra[1])
  c.fillStyle = t
  c.beginPath(); c.moveTo(0, CHAO - 12)
  for (let x = 0; x <= LARG; x += 8) c.lineTo(x, CHAO - 12 + Math.sin(x / 23) * 2 + a() * 1.5)
  c.lineTo(LARG, ALT); c.lineTo(0, ALT); c.closePath(); c.fill()
  // trilha mais clara
  c.fillStyle = shade(Z.terra[0], 14); c.globalAlpha = 0.5
  c.beginPath(); c.ellipse(LARG / 2, CHAO + 4, LARG * 0.62, 7, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1
  // pedras
  for (let i = 0; i < 24; i++) { const x = a() * LARG, y = CHAO - 8 + a() * 26, r = 0.8 + a() * 2.4; c.fillStyle = shade(Z.terra[1], -14); c.beginPath(); c.ellipse(x, y + 0.6, r, r * 0.6, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = shade(Z.terra[0], 22); c.beginPath(); c.ellipse(x - 0.3, y, r * 0.8, r * 0.45, 0, 0, Math.PI * 2); c.fill() }
  // tufos de mato
  for (let i = 0; i < 70; i++) {
    const x = a() * LARG, y = a() < 0.6 ? CHAO - 12 + a() * 4 : CHAO + 10 + a() * 18
    c.strokeStyle = a() < 0.5 ? Z.mato[0] : Z.mato[1]; c.lineWidth = 0.7
    for (let k = 0; k < 5; k++) { const ang = -Math.PI / 2 + (k - 2) * 0.3 + (a() - 0.5) * 0.2, len = 3 + a() * 4; c.beginPath(); c.moveTo(x + k * 0.6, y); c.quadraticCurveTo(x + k * 0.6 + Math.cos(ang) * len * 0.5, y + Math.sin(ang) * len * 0.6, x + k * 0.6 + Math.cos(ang) * len, y + Math.sin(ang) * len); c.stroke() }
  }
  // vinheta
  c.setTransform(1, 0, 0, 1, 0, 0)
  const v = c.createRadialGradient(W / 2, H * 0.55, H * 0.35, W / 2, H * 0.55, W * 0.7)
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.45)')
  c.fillStyle = v; c.fillRect(0, 0, W, H)
  return (prontos[z] = cv)
}
