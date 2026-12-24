// Ícones do menu: desenhados com curvas em 96x96, contorno escuro, cores vivas e um brilho por cima.
const TINTA = '#14041f'
const TAM = 96

// Preenche a forma com contorno grosso por baixo.
function forma(c, caminho, cor, linha = 6) {
  c.beginPath(); caminho(c)
  c.lineJoin = 'round'; c.lineCap = 'round'
  c.lineWidth = linha; c.strokeStyle = TINTA; c.stroke()
  c.fillStyle = cor; c.fill()
}
// Degradê vertical de claro para escuro.
const tom = (c, y0, y1, claro, escuro) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, claro); g.addColorStop(1, escuro); return g }
// Reflexo branco curto, no alto da forma.
function reflexo(c, pontos, larg = 4) {
  c.beginPath(); c.moveTo(...pontos[0]); for (const p of pontos.slice(1)) c.lineTo(...p)
  c.lineWidth = larg; c.lineCap = 'round'; c.strokeStyle = '#ffffff99'; c.stroke()
}
const elipse = (x, y, rx, ry) => (k) => k.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
const caixa = (x, y, w, h, r) => (k) => k.roundRect(x, y, w, h, r)

const DESENHOS = {
  equipe(c) { // espada atrás de um escudo
    forma(c, (k) => { k.moveTo(70, 12); k.lineTo(80, 16); k.lineTo(38, 70); k.lineTo(30, 64); k.closePath() }, tom(c, 10, 70, '#f4f4ff', '#9aa0c0'))
    forma(c, (k) => { k.moveTo(22, 60); k.lineTo(44, 80); k.lineTo(40, 84); k.lineTo(18, 64); k.closePath() }, '#e8a83a')
    forma(c, (k) => { k.moveTo(24, 26); k.quadraticCurveTo(46, 30, 54, 22); k.quadraticCurveTo(62, 30, 84, 26); k.quadraticCurveTo(86, 66, 54, 86); k.quadraticCurveTo(22, 66, 24, 26); k.closePath() }, tom(c, 22, 86, '#ff6a5a', '#a01e2a'))
    c.lineWidth = 4; c.strokeStyle = '#ffd36a'; c.beginPath(); c.moveTo(29, 31); c.quadraticCurveTo(46, 34, 54, 28); c.quadraticCurveTo(62, 34, 79, 31); c.quadraticCurveTo(80, 62, 54, 80); c.quadraticCurveTo(28, 62, 29, 31); c.stroke()
    forma(c, elipse(54, 52, 9, 9), tom(c, 43, 61, '#fff0b0', '#e0a020'), 4)
    reflexo(c, [[34, 36], [44, 38]])
  },
  mapa(c) { // mapa dobrado com caminho e X
    forma(c, (k) => { k.moveTo(12, 24); k.lineTo(36, 16); k.lineTo(60, 24); k.lineTo(84, 16); k.lineTo(84, 74); k.lineTo(60, 82); k.lineTo(36, 74); k.lineTo(12, 82); k.closePath() }, tom(c, 16, 82, '#fff0c8', '#d8b878'))
    c.fillStyle = '#00000018'; c.beginPath(); c.moveTo(36, 16); c.lineTo(60, 24); c.lineTo(60, 82); c.lineTo(36, 74); c.fill()
    c.fillStyle = '#7cc85a'; c.beginPath(); c.ellipse(28, 40, 10, 7, 0.3, 0, Math.PI * 2); c.fill()
    c.fillStyle = '#5ab0e0'; c.beginPath(); c.ellipse(68, 62, 10, 6, -0.3, 0, Math.PI * 2); c.fill()
    c.setLineDash([5, 5]); c.lineWidth = 3.5; c.strokeStyle = '#c0302a'; c.beginPath(); c.moveTo(22, 66); c.quadraticCurveTo(40, 40, 52, 56); c.quadraticCurveTo(62, 66, 68, 36); c.stroke(); c.setLineDash([])
    c.lineWidth = 6; c.strokeStyle = TINTA; c.beginPath(); c.moveTo(62, 28); c.lineTo(74, 40); c.moveTo(74, 28); c.lineTo(62, 40); c.stroke()
    c.lineWidth = 3.5; c.strokeStyle = '#e0302a'; c.stroke()
  },
  grupo(c) { // três sobreviventes
    const pessoa = (x, y, s, roupa, pele, cabelo) => {
      forma(c, (k) => { k.moveTo(x - 17 * s, y + 34 * s); k.quadraticCurveTo(x - 16 * s, y + 10 * s, x, y + 10 * s); k.quadraticCurveTo(x + 16 * s, y + 10 * s, x + 17 * s, y + 34 * s); k.closePath() }, tom(c, y + 10 * s, y + 34 * s, roupa[0], roupa[1]))
      forma(c, elipse(x, y, 11 * s, 12 * s), pele)
      forma(c, (k) => { k.ellipse(x, y - 3 * s, 11.5 * s, 9 * s, 0, Math.PI, Math.PI * 2); k.closePath() }, cabelo, 5)
    }
    pessoa(26, 36, 0.85, ['#7cc8ff', '#2a70c0'], '#e8b48a', '#3a2418')
    pessoa(70, 36, 0.85, ['#9ae070', '#3a8a2a'], '#8a5a3a', '#1a1010')
    pessoa(48, 44, 1, ['#ff8a5a', '#c0402a'], '#f0c49a', '#8a4a20')
  },
  mochila(c) { // mochila com bolso e alças
    forma(c, (k) => k.roundRect(34, 10, 28, 18, 9), '#6a3a1a', 6)
    forma(c, caixa(18, 22, 60, 66, 18), tom(c, 22, 88, '#d8904a', '#8a4a20'))
    forma(c, (k) => { k.moveTo(18, 44); k.quadraticCurveTo(48, 30, 78, 44); k.lineTo(78, 40); k.quadraticCurveTo(78, 22, 60, 22); k.lineTo(36, 22); k.quadraticCurveTo(18, 22, 18, 40); k.closePath() }, tom(c, 22, 44, '#7cc85a', '#3a7a2a'), 5)
    forma(c, caixa(30, 54, 36, 24, 8), tom(c, 54, 78, '#b06a30', '#6a3a14'), 5)
    forma(c, caixa(44, 38, 8, 10, 2), '#ffd36a', 4)
    reflexo(c, [[26, 32], [34, 27]])
  },
  pets(c) { // pegada
    forma(c, (k) => { k.moveTo(48, 50); k.bezierCurveTo(30, 50, 22, 66, 26, 76); k.bezierCurveTo(30, 86, 42, 82, 48, 82); k.bezierCurveTo(54, 82, 66, 86, 70, 76); k.bezierCurveTo(74, 66, 66, 50, 48, 50); k.closePath() }, tom(c, 50, 86, '#ffb05a', '#d0601a'))
    for (const [x, y, rx, ry] of [[22, 44, 8, 10], [38, 28, 9, 11], [58, 28, 9, 11], [74, 44, 8, 10]]) forma(c, elipse(x, y, rx, ry), tom(c, y - ry, y + ry, '#ffb05a', '#d0601a'), 5)
    reflexo(c, [[36, 60], [44, 56]])
  },
  melhorias(c) { // seta verde subindo sobre uma barra de ouro
    forma(c, caixa(16, 68, 64, 18, 6), tom(c, 68, 86, '#ffe08a', '#c08a20'))
    forma(c, (k) => { k.moveTo(48, 8); k.lineTo(80, 42); k.lineTo(60, 42); k.lineTo(60, 64); k.lineTo(36, 64); k.lineTo(36, 42); k.lineTo(16, 42); k.closePath() }, tom(c, 8, 64, '#b8f090', '#3a9a2a'))
    reflexo(c, [[46, 16], [28, 36]])
  },
  abrigo(c) { // casa com bandeira e janela acesa
    c.lineWidth = 5; c.strokeStyle = TINTA; c.beginPath(); c.moveTo(66, 30); c.lineTo(66, 6); c.stroke()
    forma(c, (k) => { k.moveTo(66, 6); k.lineTo(84, 12); k.lineTo(66, 18); k.closePath() }, '#ff5a5a', 4)
    forma(c, caixa(20, 44, 56, 42, 4), tom(c, 44, 86, '#d8a070', '#8a5a30'))
    forma(c, (k) => { k.moveTo(10, 50); k.lineTo(48, 18); k.lineTo(86, 50); k.closePath() }, tom(c, 18, 50, '#ff7a5a', '#b02a20'))
    forma(c, caixa(40, 62, 16, 24, 3), '#5a3418', 4)
    forma(c, caixa(24, 54, 12, 12, 2), '#ffe08a', 4)
    forma(c, caixa(60, 54, 12, 12, 2), '#ffe08a', 4)
    reflexo(c, [[22, 46], [44, 28]])
  },
  saquear(c) { // saco amarrado com moedas
    forma(c, (k) => { k.moveTo(36, 30); k.bezierCurveTo(10, 46, 12, 88, 48, 88); k.bezierCurveTo(84, 88, 86, 46, 60, 30); k.closePath() }, tom(c, 30, 88, '#e0c080', '#9a7030'))
    forma(c, (k) => { k.moveTo(34, 14); k.lineTo(42, 30); k.lineTo(54, 30); k.lineTo(62, 14); k.quadraticCurveTo(48, 22, 34, 14); k.closePath() }, '#c8a060', 5)
    c.lineWidth = 5; c.strokeStyle = TINTA; c.beginPath(); c.moveTo(36, 31); c.lineTo(60, 31); c.stroke(); c.lineWidth = 3; c.strokeStyle = '#8a3a20'; c.stroke()
    forma(c, elipse(48, 62, 13, 13), tom(c, 49, 75, '#fff0a0', '#e0a020'), 5)
    c.fillStyle = '#a06a10'; c.font = 'bold 18px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', 48, 63)
    forma(c, elipse(76, 80, 9, 6), tom(c, 74, 86, '#fff0a0', '#e0a020'), 4)
    reflexo(c, [[28, 52], [32, 42]])
  },
}

// Baú de madeira com ferragens na cor da raridade.
function bau(c, metal, brilho) {
  if (brilho) { const g = c.createRadialGradient(48, 52, 4, 48, 52, 46); g.addColorStop(0, brilho); g.addColorStop(1, '#00000000'); c.fillStyle = g; c.fillRect(0, 0, TAM, TAM) }
  forma(c, caixa(14, 46, 68, 38, 6), tom(c, 46, 84, '#b0703a', '#6a3a18'))
  forma(c, (k) => { k.moveTo(12, 50); k.lineTo(12, 38); k.bezierCurveTo(12, 14, 84, 14, 84, 38); k.lineTo(84, 50); k.closePath() }, tom(c, 18, 50, '#c88448', '#7a4420'))
  for (const x of [24, 66]) forma(c, caixa(x, 22, 8, 62, 2), tom(c, 22, 84, metal[0], metal[1]), 4)
  forma(c, caixa(12, 46, 72, 8, 2), tom(c, 46, 54, metal[0], metal[1]), 4)
  forma(c, caixa(40, 44, 16, 20, 4), tom(c, 44, 64, metal[0], metal[1]), 4)
  c.fillStyle = TINTA; c.beginPath(); c.arc(48, 52, 2.6, 0, Math.PI * 2); c.fill(); c.fillRect(46.8, 52, 2.4, 6)
  reflexo(c, [[20, 34], [34, 24]])
}
export const METAIS = {
  comum: ['#ffe08a', '#c08a20'], incomum: ['#b8f090', '#3a9a2a'], raro: ['#a8d4ff', '#2a70c0'], epico: ['#e0b0ff', '#8a3ad0'], lendario: ['#ffd090', '#e06a10'],
}
// Duas espadas cruzadas (PVP).
DESENHOS.pvp = (c) => {
  for (const lado of [1, -1]) {
    c.save(); c.translate(48, 48); c.scale(lado, 1); c.translate(-48, -48)
    forma(c, (k) => { k.moveTo(20, 14); k.lineTo(28, 12); k.lineTo(70, 62); k.lineTo(64, 68); k.closePath() }, tom(c, 12, 68, '#f4f4ff', '#9aa0c0'))
    forma(c, (k) => { k.moveTo(56, 66); k.lineTo(74, 52); k.lineTo(78, 57); k.lineTo(61, 71); k.closePath() }, '#e8a83a', 5)
    forma(c, (k) => { k.moveTo(68, 66); k.lineTo(80, 80); k.lineTo(75, 84); k.lineTo(63, 70); k.closePath() }, '#7a4a2a', 5)
    forma(c, elipse(80, 83, 5, 5), '#ffd36a', 4)
    reflexo(c, [[25, 17], [44, 39]], 3)
    c.restore()
  }
}
// Barraca de feira com toldo listrado (Mercado).
DESENHOS.mercado = (c) => {
  forma(c, caixa(18, 44, 60, 38, 4), tom(c, 44, 82, '#c8865a', '#7a4a2a'))
  forma(c, caixa(30, 58, 36, 24, 2), '#3a2216', 4)
  forma(c, (k) => { k.moveTo(12, 44); k.lineTo(22, 18); k.lineTo(74, 18); k.lineTo(84, 44); k.closePath() }, '#f4ecd8')
  c.fillStyle = '#e0302a'
  for (const x of [0, 2, 4]) { c.beginPath(); const a = 12 + x * 14.4, b = 22 + x * 10.4; c.moveTo(a, 44); c.lineTo(b, 18); c.lineTo(b + 10.4, 18); c.lineTo(a + 14.4, 44); c.fill() }
  c.lineWidth = 5; c.strokeStyle = TINTA; c.lineJoin = 'round'; c.beginPath(); c.moveTo(12, 44); c.lineTo(22, 18); c.lineTo(74, 18); c.lineTo(84, 44); c.closePath(); c.stroke()
  forma(c, elipse(40, 70, 6, 6), '#ffd36a', 3); forma(c, elipse(56, 70, 6, 6), '#7cc85a', 3)
}
// Diamante lapidado (Loja).
DESENHOS.loja = (c) => {
  const topo = (k) => { k.moveTo(28, 22); k.lineTo(68, 22); k.lineTo(84, 40); k.lineTo(12, 40); k.closePath() }
  const corpo = (k) => { k.moveTo(12, 40); k.lineTo(84, 40); k.lineTo(48, 82); k.closePath() }
  forma(c, corpo, tom(c, 40, 82, '#5fd4ff', '#1f6fb0'))
  forma(c, topo, tom(c, 22, 40, '#d8f8ff', '#7fe0ff'))
  c.lineWidth = 3; c.strokeStyle = '#1b4f86'; c.beginPath(); c.moveTo(36, 40); c.lineTo(48, 82); c.lineTo(60, 40); c.moveTo(28, 22); c.lineTo(36, 40); c.lineTo(48, 22); c.lineTo(60, 40); c.lineTo(68, 22); c.stroke()
  c.fillStyle = '#ffffff'; c.fillRect(30, 27, 6, 4); c.fillRect(74, 14, 4, 10); c.fillRect(71, 17, 10, 4)
}
// Prancheta com a lista marcada (Missões).
DESENHOS.missoes = (c) => {
  forma(c, caixa(18, 14, 60, 72, 6), tom(c, 14, 86, '#c8865a', '#7a4a2a'))
  forma(c, caixa(26, 24, 44, 56, 2), '#f4ecd8', 4)
  forma(c, caixa(36, 8, 24, 14, 4), tom(c, 8, 22, '#d8dce8', '#8a90a8'), 4)
  c.lineWidth = 5; c.lineCap = 'round'; c.lineJoin = 'round'
  for (const [y, feito] of [[36, 1], [50, 1], [64, 0]]) {
    c.strokeStyle = feito ? '#3a9a2a' : '#b0a890'
    c.beginPath(); if (feito) { c.moveTo(31, y); c.lineTo(35, y + 4); c.lineTo(42, y - 4) } else { c.moveTo(31, y); c.lineTo(42, y) } c.stroke()
    c.strokeStyle = '#6a5a48'; c.lineWidth = 3; c.beginPath(); c.moveTo(48, y); c.lineTo(64, y); c.stroke(); c.lineWidth = 5
  }
}
// Bandeira num mastro (Clã).
DESENHOS.cla = (c) => {
  forma(c, caixa(20, 10, 8, 78, 3), tom(c, 10, 88, '#d8dce8', '#8a90a8'), 4)
  forma(c, (k) => { k.moveTo(28, 14); k.lineTo(80, 14); k.lineTo(68, 32); k.lineTo(80, 50); k.lineTo(28, 50); k.closePath() }, tom(c, 14, 50, '#ef6a5a', '#a02a20'))
  forma(c, elipse(48, 32, 8, 8), '#ffd36a', 3)
  forma(c, elipse(24, 9, 6, 6), '#ffd36a', 3)
}
DESENHOS.baus = (c) => bau(c, METAIS.comum)
for (const [r, m] of Object.entries(METAIS)) DESENHOS[`bau-${r}`] = (c) => bau(c, m, r === 'comum' ? null : m[0] + '66')

const prontos = new Map()
export const temIconeDeMenu = (nome) => Object.hasOwn(DESENHOS, nome)
export function iconeDeMenu(nome) {
  if (!prontos.has(nome)) {
    const cv = Object.assign(document.createElement('canvas'), { width: TAM, height: TAM })
    DESENHOS[nome](cv.getContext('2d'))
    prontos.set(nome, cv)
  }
  return prontos.get(nome)
}
