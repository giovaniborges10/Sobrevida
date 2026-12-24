// Batalha: cenário, personagens e luz em 400x160 pixels, ampliados 3x. Textos e barras entram por cima, nítidos.
import { RARIDADES } from './itens.js'
import { BAU_X, BAUS, abrigoAberto } from './motor.js'
import { METAIS } from './icones.js'
import { tela, pincel } from './pixel.js'
import { desenharHeroi, desenharZumbi, corDoZumbi } from './arte.js'
import { desenharSprite, desenharSpriteAbrigo, desenharAndante, nomesComSprite, desenharPet, desenharZumbiSprite, bocaDaArma, ANIM_ZUMBI } from './sprites.js'
import { jeitoDoPet } from './petsSprites.js'
import { quintal, LARG, ALT, CHAO } from './cenario.js'
import { paisagem, LUZES } from './paisagem.js'
import { fundoDoSetor, setorDaFase } from './setores.js'
import { desenharPatio, LUGARES } from './patio.js'
import * as A from './abrigo.js'

const K = 3
export const CENA = { largura: LARG * K, altura: ALT * K }
const X = (x) => Math.round((x + 50) / 2) // posição do motor -> pixel do cenário
const PASSOS = 1 / 11 // quadros de caminhada por unidade de chão do motor (Errante, a 95 por segundo: ~8,6 quadros/s)
const FONTE = '"Nunito", "Segoe UI", sans-serif'
const TITULO = FONTE
const ESC = 0.85 // tamanho dos personagens: a câmera fica um pouco mais longe
const calmo = matchMedia('(prefers-reduced-motion: reduce)')

// pixel art fina: tudo é pintado em 600x240 (1,5 pixel por unidade do cenário) e ampliado 2x sem suavizar
const PX = 1.5
const [baixo, b] = tela(LARG * PX, ALT * PX)
b.setTransform(PX, 0, 0, PX, 0, 0)
const r = (cor, x, y, w = 1, h = 1) => { b.fillStyle = cor; b.fillRect(x, y, w, h) }
const bola = (cor, x, y, rx, ry = rx) => { b.fillStyle = cor; b.beginPath(); b.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); b.fill() }
const [escuro, l2] = tela(LARG, ALT)
// névoa no fim da rua, de onde vêm os zumbis
const [nevoa, nv] = tela(LARG, ALT)
{ const g = nv.createLinearGradient(LARG - 90, 0, LARG, 0); g.addColorStop(0, 'rgba(200,180,220,0)'); g.addColorStop(1, 'rgba(200,180,220,0.3)'); nv.fillStyle = g; nv.fillRect(0, 0, LARG, ALT) }

const TEMPO_GOLPE = 0.18
let textos = []
let pedacos = []
let manchas = []
let golpes = new Map() // id do sobrevivente -> { resta, alvo }
let feridos = new Map() // quem acabou de apanhar
let jeito = new WeakMap() // zumbi -> aparência sorteada
// Os especiais usam o corpo de um zumbi comum, com uma aura na cor deles.
const CORPO_ESPECIAL = { pustulento: ['inchado', '#8fdc4a'], encouracado: ['errante', '#b8c4d0'], cuspidor: ['corredor', '#c86ae0'] }
const corpo = (tipo) => CORPO_ESPECIAL[tipo]?.[0] ?? tipo
let lutaAntes = null
let corpos = [] // zumbis caindo (animação de morte)
let hordaFim = null // { vitoria, desde }: a horda acabou de bater no abrigo
const gotas = Array.from({ length: 90 }, () => ({ x: Math.random() * (LARG + 60), y: Math.random() * ALT, v: 230 + Math.random() * 120 }))

const escrever = (x, y, s, cor, g, vida) => textos.push({ x: x * K, y: y * K, s, cor, g, vida })

function lerEventos(e, fmt) {
  const l = e.luta
  for (const v of e.eventos.splice(0)) {
    const x = X(v.x)
    if (v.tipo === 'dano') {
      if (v.critico || textos.length < 14) escrever(x - 8 + Math.random() * 16, CHAO - 52, fmt(v.valor) + (v.critico ? '!' : ''), v.critico ? '#f0bf4c' : '#efe8d2', v.critico ? 34 : 22, 0.7)
      if (pedacos.length < 60) for (let i = 0; i < 3; i++) pedacos.push({ x: x - 3, y: CHAO - 24, vx: 10 + Math.random() * 50, vy: -20 - Math.random() * 50, cor: '#7d241e', vida: 0.5, cai: true })
    }
    if (v.tipo === 'ferido') { const p = l.herois.find((q) => q.x === v.x); if (p) feridos.set(p.h.id, 0.12); if (textos.length < 18) escrever(x, CHAO - 54, '-' + fmt(v.valor), '#e8705a', 20, 0.6) }
    if (v.tipo === 'cura') escrever(x, CHAO - 58, '+' + fmt(v.valor), '#9cc46a', 24, 0.9)
    if (v.tipo === 'nivel') escrever(x, CHAO - 66, 'Nível ' + v.nivel, '#f0bf4c', 24, 1.4)
    if (v.tipo === 'habilidade') escrever(x, CHAO - 74 - (v.id % 3) * 9, v.nome, '#9fc7c2', 22, 1.1)
    if (v.tipo === 'achado') { // um zumbi soltou um baú: faíscas na cor da raridade voam até a pilha
      const cor = RARIDADES.get(v.raridade).color
      escrever(x, CHAO - 60, BAUS[v.raridade].nome, cor, 22, 1.2)
      for (let i = 0; i < 6; i++) pedacos.push({ x, y: CHAO - 26, vx: (X(BAU_X) - x) / 0.7 + (Math.random() - 0.5) * 20, vy: -70 - Math.random() * 30, cor: i % 2 ? cor : '#fff4c0', vida: 0.7, cai: true })
      bauNovo = 1.2
    }
    if (v.tipo === 'horda') escrever(LARG / 2, 128, v.vitoria ? `Horda repelida no abrigo! +${fmt(v.sucata)} de sucata` : 'Uma horda invadiu o abrigo!', v.vitoria ? '#9cc46a' : '#e8705a', 28, 3)
    if (v.tipo === 'obra') escrever(LARG / 2, 104, `Obra pronta: ${v.nome}, nível ${v.nivel}`, '#9cc46a', 26, 2.6)
    if (v.tipo === 'saque') escrever(LARG / 2, 82, v.vitoria ? `A expedição venceu em ${v.nome}! Voltando com o saque` : `${v.nome} segurou a expedição`, v.vitoria ? '#9cc46a' : '#e8705a', 26, 3)
    if (v.tipo === 'voltou') escrever(LARG / 2, 82, `A expedição voltou de ${v.nome}`, '#f0bf4c', 26, 2.6)
    if (v.tipo === 'resgate') escrever(LARG / 2, 58, 'Sobrevivente encontrado!', '#f0bf4c', 38, 2.4)
    if (v.tipo === 'cuspe') { const a = X(v.alvo); pedacos.push({ x: x - 4, y: CHAO - 26, vx: (a - x) / 0.35, vy: -40, cor: '#b6e04a', vida: 0.35, l: 3 }) }
    if (v.tipo === 'golpe') golpes.set(v.id, { resta: TEMPO_GOLPE, alvo: x })
    if (v.tipo === 'torreta') { const t = X(l.frente) + 30; pedacos.push({ x: t, y: CHAO - 18, vx: 340, vy: 0, cor: '#ffe2a0', vida: Math.max(0.02, (x - t) / 340), l: 4 }) }
    if (v.tipo === 'abate') {
      if (corpos.length < 10) corpos.push({ x, tipo: corpo(v.zumbi), t: 0 })
      for (let i = 0; i < 12; i++) pedacos.push({ x, y: CHAO - 20, vx: (Math.random() - 0.3) * 90, vy: -Math.random() * 95, cor: i % 3 ? '#7d241e' : CORPO_ESPECIAL[v.zumbi]?.[1] ?? corDoZumbi(v.zumbi), vida: 0.7, cai: true, l: 1 + (i % 2) })
      manchas.push({ x: x - 8 + Math.random() * 16, y: CHAO - 1 + Math.random() * 8, l: 8 + Math.random() * 14 })
    }
  }
  textos = textos.slice(-40)
  pedacos = pedacos.slice(-140)
  manchas = manchas.slice(-24)
}

const sombra = (x, l) => { b.globalAlpha = 0.35; bola('#0a0d0c', x, CHAO + 0.5, l * ESC, 2.4); b.globalAlpha = 1 }

function membro(l, p, t) {
  const g = golpes.get(p.h.id)
  let x = X(p.x)
  if (g && p.a.perto && !p.caido) x += Math.round((X(l.frente) - X(p.x) + 8) * Math.sin((Math.PI * g.resta) / TEMPO_GOLPE)) // avança, bate e volta
  sombra(x, p.caido ? 18 : 9)
  if (feridos.has(p.h.id)) x -= 1
  // sprite: caído, golpe (avança o quadro com o tempo do golpe), tiro (recuo do corpo), dano ou parado
  const passo = g ? 1 - g.resta / TEMPO_GOLPE : 0
  const [anim, f] = p.caido ? ['caido', 0] : g ? (p.a.perto ? ['ataque_corpo_a_corpo', Math.min(3, Math.floor(passo * 4))] : ['recuo', Math.min(2, Math.floor(passo * 3))]) : feridos.has(p.h.id) ? ['dano', 0] : ['parado', Math.floor(t * 5 + p.h.id)]
  if (!desenharSprite(b, x, CHAO, p.h, anim, f, PX)) desenharHeroi(b, x, CHAO, p.h, g ? 2 : Math.sin(t * 3 + p.h.id) > 0 ? 0 : 1, p.caido, ESC)
  if (g && !p.a.perto && !p.caido) {
    const [bx, by] = (bocaDaArma(p.h, 'recuo', f) ?? [28, -39]).map((v) => v / PX)
    const y = CHAO + by
    b.globalAlpha = 0.55; r('#ffe2a0', x + bx + 3, y, Math.max(0, g.alvo - x - bx - 3), 0.7); b.globalAlpha = 1
    bola('#f0a03c', x + bx + 1.5, y, 2.6, 2); bola('#fff0c4', x + bx + 1.5, y, 1.4, 1)
  }
  if (!p.caido && (p.guarda > 0 || p.escudo > 0 || l.imune > 0)) {
    const cor = l.imune > 0 ? '#ffe08a' : '#9fe0dc'
    const g2 = b.createRadialGradient(x, CHAO - 19 * ESC, 4, x, CHAO - 19 * ESC, 22 * ESC)
    g2.addColorStop(0, cor + '00'); g2.addColorStop(0.8, cor + '30'); g2.addColorStop(1, cor + 'aa')
    b.fillStyle = g2; b.beginPath(); b.ellipse(x, CHAO - 19 * ESC, 16 * ESC, 23 * ESC, 0, 0, Math.PI * 2); b.fill()
  }
}

const FOGO = ['#7a2a18', '#c4541f', '#f0a03c', '#ffe9a8']
// braseiro: tambor de ferro com fogo que dança
function tambor(x, t) {
  sombra(x, 9)
  const g = b.createLinearGradient(x - 6, 0, x + 6, 0)
  g.addColorStop(0, '#3a2016'); g.addColorStop(0.6, '#7a4228'); g.addColorStop(1, '#a85a30')
  b.fillStyle = g; b.strokeStyle = '#1d1714'; b.lineWidth = 0.8
  b.beginPath(); b.roundRect(x - 6, CHAO - 16, 12, 16, 2); b.fill(); b.stroke()
  b.fillStyle = '#2a1810'; b.fillRect(x - 6, CHAO - 11, 12, 1); b.fillRect(x - 6, CHAO - 5, 12, 1)
  bola('#ffb04a', x - 1.5, CHAO - 8, 1, 1.2); bola('#ffb04a', x + 2, CHAO - 8, 0.8, 1.2)
  for (let k = 0; k < FOGO.length; k++) {
    b.fillStyle = FOGO[k]
    b.beginPath(); b.moveTo(x - 6 + k * 1.4, CHAO - 16)
    for (let i = 0; i <= 8; i++) {
      const px = x - 6 + k * 1.4 + (i / 8) * (12 - k * 2.8)
      const h = (9 - k * 2.2) * (0.6 + 0.4 * Math.sin(t * 9 + i * 1.7 + k)) * Math.sin((i / 8) * Math.PI)
      b.lineTo(px, CHAO - 16 - h)
    }
    b.closePath(); b.fill()
  }
}

function brilho(x, y, raio, cor, forca) {
  const g = l2.createRadialGradient(x, y, 0, x, y, raio)
  g.addColorStop(0, cor); g.addColorStop(1, '#00000000')
  l2.globalAlpha = forca; l2.fillStyle = g; l2.fillRect(x - raio, y - raio, raio * 2, raio * 2); l2.globalAlpha = 1
}
const TAMBOR = 12

// Pilha de baús ainda fechados, atrás da equipe. Brilha quando chega um novo; um toque abre o menu de baús.
let bauNovo = 0
export let areaDoBau = null
const ORDEM_BAUS = Object.keys(BAUS)
// Folhas dos baús (public/baus): 4 quadros de 64 × 64 (fechado, abrindo, meio aberto, aberto).
const FOLHA_BAU = typeof Image === 'function' ? Object.fromEntries(ORDEM_BAUS.map((r) => [r, Object.assign(new Image(), { src: `/baus/${r}.png` })])) : {}
function bau(x, aberto, t, metal = ['#e8a83a', '#e8a83a'], r) {
  sombra(x, 9)
  const brilha = aberto > 0
  if (brilha) { // luz saindo do baú
    const g = b.createRadialGradient(x, CHAO - 10, 1, x, CHAO - 10, 26)
    g.addColorStop(0, '#fff4c0cc'); g.addColorStop(1, '#ffd34a00')
    b.fillStyle = g; b.fillRect(x - 28, CHAO - 38, 56, 40)
    b.globalAlpha = Math.min(1, aberto) * 0.5; b.fillStyle = '#fff4c0'
    for (let i = -2; i <= 2; i++) { b.beginPath(); b.moveTo(x + i * 2.2, CHAO - 9); b.lineTo(x + i * 7 - 2, CHAO - 34 - Math.abs(i) * 2); b.lineTo(x + i * 7 + 2, CHAO - 34 - Math.abs(i) * 2); b.fill() }
    b.globalAlpha = 1
  }
  const pula = Math.max(0, Math.sin(t * 3)) * 0.6
  const img = FOLHA_BAU[r]
  if (img?.complete && img.naturalWidth) { // arte do baú: tampa entreaberta quando chega um novo
    const q = aberto > 0.6 ? 1 : 0
    const liso = b.imageSmoothingEnabled
    b.imageSmoothingEnabled = false
    b.drawImage(img, q * 64, 0, 64, 64, x - 11, CHAO - 21 - Math.round(pula), 22, 22)
    b.imageSmoothingEnabled = liso
    return
  }
  b.strokeStyle = '#14041f'; b.lineWidth = 0.8
  // corpo
  b.fillStyle = '#7a4524'; b.beginPath(); b.roundRect(x - 8, CHAO - 8, 16, 8, 1); b.fill(); b.stroke()
  b.fillStyle = '#9a5a2e'; b.fillRect(x - 7, CHAO - 7, 14, 2)
  // tampa
  b.fillStyle = '#8a4e28'; b.beginPath(); b.roundRect(x - 8.5, CHAO - 13 - pula, 17, 6, [3, 3, 0.5, 0.5]); b.fill(); b.stroke()
  // ferragens na cor da raridade
  b.fillStyle = metal[1]
  b.fillRect(x - 8, CHAO - 8, 1.6, 8); b.fillRect(x + 6.4, CHAO - 8, 1.6, 8)
  b.fillStyle = metal[0]; b.fillRect(x - 1.5, CHAO - 9 - pula, 3, 3.4)
  b.fillStyle = '#5a2a08'; b.fillRect(x - 0.4, CHAO - 8 - pula, 0.8, 1.4)
}

// ---------- Abrigo ----------
// O que dá para tocar na cena do abrigo, em pixels do cenário. main.js marca o foco ao passar o mouse.
export let areasDoAbrigo = []
let focoAbrigo = null
export const focarAbrigo = (nome) => { focoAbrigo = nome }
const CAMAS = [[226, 145], [192, 145], [158, 145], [124, 145], [90, 145], [56, 145]] // macas na frente da Enfermaria

function chuva(dt) {
  b.globalAlpha = 0.3
  if (!calmo.matches) for (const g of gotas) {
    g.y += g.v * dt; g.x -= g.v * 0.22 * dt
    if (g.y > ALT) { g.y = -6; g.x = Math.random() * (LARG + 60) }
    r('#b9ccd0', g.x, g.y, 1, 4)
  }
  b.globalAlpha = 1
}

// ---------- Abrigo pintado (public/abrigo/patio.webp, 1999 × 864) ----------
// A cena mostra uma faixa da arte (2,5 : 1). Cada construção tem seu retângulo na arte; as que ainda não existem ficam
// apagadas. A arte é o panorama original com um anexo de 463 px à esquerda (Fábrica, Laboratório e Destilaria);
// as Armadilhas são as estacas em frente ao muro, e por isso têm dois retângulos (um de cada lado do portão).
let PATIO = null // carrega na primeira vez que o abrigo aparece
const patio = () => (PATIO ??= Object.assign(new Image(), { src: '/abrigo/patio.webp', decoding: 'async' }))
const RECORTE = { x: 0, y: 64, w: 1999, h: 800 }
const ANEXO = 463 // os retângulos abaixo estão em pixels do panorama original (o anexo fica em x negativo)
const NA_ARTE = Object.fromEntries(Object.entries({
  Enfermaria: [78, 330, 195, 135],
  'Ferro-velho': [290, 265, 235, 200],
  'Central de Comando': [555, 185, 445, 285],
  Depósito: [1020, 290, 300, 175],
  'Torre de Vigia': [1355, 185, 130, 290],
  Horta: [-303, 510, 703, 165], // os canteiros do anexo e os do original
  Cisterna: [415, 478, 140, 195],
  Gerador: [565, 550, 140, 120],
  Alojamento: [770, 485, 210, 195],
  'Canil e Gatil': [1018, 535, 185, 135],
  'Campo de Treino': [1215, 505, 310, 175],
  Muros: [560, 690, 420, 74],
  Fábrica: [-459, 265, 241, 195],
  Laboratório: [-213, 333, 212, 132],
  Destilaria: [-445, 478, 148, 195],
  Armadilhas: [[-463, 812, 1063, 52], [850, 812, 686, 52]],
}).map(([n, r]) => [n, (Array.isArray(r[0]) ? r : [r]).map(([x, y, w, h]) => [x + ANEXO, y, w, h])]))
const NA_CENA = LARG / RECORTE.w
const naCena = ([x, y, w, h]) => ({ x: (x - RECORTE.x) * NA_CENA, y: (y - RECORTE.y) * NA_CENA, w: w * NA_CENA, h: h * NA_CENA })
const ponto = (x, y) => { const q = naCena([x + ANEXO, y, 0, 0]); return [q.x, q.y] }
// a equipe fica no caminho de pedra em frente à Central; as macas, na frente da Enfermaria (pixels do original)
const FILA_PATIO = (i) => ponto(614 + i * 65, i % 2 ? 503 : 522)
const MACAS_PATIO = [[138, 488], [238, 488], [92, 522], [192, 522], [292, 522], [392, 522]].map(([x, y]) => ponto(x, y))
const TAM = PX * 1.8, TAM_ARTE = ESC * 0.55 // personagens na escala da arte
// Os moradores (quem não está na equipe, nem ferido, nem fora) andam pelos dois caminhos de pedra, de um lado ao outro.
const CAMINHOS = [{ y: 497, de: -440, ate: 1480 }, { y: 694, de: -450, ate: 1500 }]
function moradores(e) {
  const livres = e.grupo.filter((h) => !e.equipe.includes(h.id) && !h.ferido && !h.fora).slice(0, 6)
  if (livres.length < 3) { // abrigo vazio demais: completa com sobreviventes que ainda não entraram no grupo
    const tem = new Set(e.grupo.map((h) => h.nome))
    for (const nome of nomesComSprite()) { if (livres.length >= 3) break; if (!tem.has(nome)) livres.push({ nome, id: 1000 + livres.length }) }
  }
  return livres
}
function andar(id, i, t, v = 7 + ((id * 7) % 5)) {
  const cm = CAMINHOS[i % 2], [x0, y] = ponto(cm.de, cm.y), [x1] = ponto(cm.ate, cm.y)
  const vai = (x1 - x0) * 2, s = (t * v + id * 53 + i * 97) % vai
  const ida = s < vai / 2
  return { x: ida ? x0 + s : x0 + vai - s, y: y + (i % 3) * 1.5, vira: ida ? 1 : -1, f: Math.floor(t * v * 0.9) }
}
// Pet no abrigo: os do chão andam (ou ficam parados ao lado do dono), os pássaros voam e a sonda flutua.
function petNoAbrigo(nome, x, y, f, vira, parado) {
  const jeito = jeitoDoPet(nome)
  const anim = jeito === 'voar' ? 'voar' : jeito === 'levitar' ? 'levitar' : parado ? 'parado' : 'andar'
  const alto = jeito === 'voar' ? 16 + Math.sin(f * 0.4) * 1.5 : jeito === 'levitar' ? 3 + Math.sin(f * 0.5) : 0
  if (jeito !== 'voar') { b.globalAlpha = 0.3; bola('#0a0d0c', x, y + 0.5, 3.5, 1); b.globalAlpha = 1 }
  b.save(); b.translate(x, 0); b.scale(vira, 1); desenharPet(b, 0, y - alto, nome, anim, f, TAM); b.restore()
}
const FUMACA = ponto(-398, 270) // boca da chaminé da Fábrica
// Zumbis do lado de fora do muro, na grama da frente: vagam devagar e de vez em quando param para arranhar o muro.
const ZUMBIS_FORA = [['errante', 3.2], ['corredor', 4.5], ['errante', 2.6], ['inchado', 2.2]]
// Com as Armadilhas construídas, quem para fora do portão ataca as estacas, se fere nelas e às vezes cai;
// quanto maior o nível, mais zumbis caem. O que cai some e outro chega andando no lugar.
const [PORTAO_DE] = ponto(550, 0), [PORTAO_ATE] = ponto(850, 0)
function zumbiDeFora(i, t, armadilhas) {
  const [tipo, v] = ZUMBIS_FORA[i], [x0, y] = ponto(-450, 851), [x1] = ponto(1520, 851)
  const ciclo = 16 + i * 3, para = armadilhas ? 5 : 4, fase = (t + i * 11) % ciclo, n = Math.floor((t + i * 11) / ciclo)
  const anda = n * (ciclo - para) + Math.max(0, fase - para) // tempo andado, sem as paradas
  const vai = (x1 - x0) * 2, s = (anda * v + i * 131) % vai, ida = s < vai / 2
  const z = { tipo, x: ida ? x0 + s : x0 + vai - s, y: y + (i % 2) * 1.5, vira: ida ? -1 : 1, anim: 'andar', f: Math.floor(t * 4 + i), alfa: 1, brilho: false, sangue: 0 }
  const caiu = (k) => armadilhas && (k * 7 + i) % 4 < Math.min(3, 1 + Math.floor(armadilhas / 4))
  const estacas = (x) => armadilhas && (x < PORTAO_DE || x > PORTAO_ATE)
  if (fase >= para) { // andando; logo depois de uma queda, quem chega aparece aos poucos
    if (caiu(n) && estacas(z.x)) z.alfa = Math.min(1, (fase - para) / 1.5)
    return z
  }
  z.f = Math.floor(t * 5 + i); z.anim = 'ataque'
  if (!estacas(z.x)) return z // no portão (ou sem Armadilhas), só arranha
  const golpe = fase % 1.2
  if (golpe > 0.85 && fase < 3.6) { z.anim = 'dano'; z.brilho = true; z.sangue = (golpe - 0.85) / 0.35 }
  if (caiu(n) && fase >= 3.6) { const m = fase - 3.6; z.anim = 'morte'; z.f = Math.min(3, Math.floor(m * 4)); z.alfa = Math.max(0, 1 - Math.max(0, m - 1) / 0.4) }
  return z
}
// A horda: nos últimos segundos antes dela, uma leva de zumbis chega pelos lados e ataca o muro. Quando ela bate,
// os zumbis caem se o abrigo aguentou, ou continuam atacando e somem se a horda entrou.
const AVISO_HORDA = 45, CHEGADA = 12, FIM_HORDA = 6
const TIPOS_HORDA = ['errante', 'corredor', 'errante', 'inchado', 'errante', 'corredor', 'errante', 'blindado', 'errante', 'corredor', 'inchado', 'errante']
let hordaVem = null // instante em que a cena viu a horda se aproximar
function zumbisDaHorda(a, t, armadilhas) {
  const vem = A.hordasAtivas(a) && a.horda <= AVISO_HORDA
  if (!vem) hordaVem = null; else if (hordaVem === null) hordaVem = t
  if (hordaFim && hordaFim.desde === null) hordaFim.desde = t
  const fim = hordaFim ? t - hordaFim.desde : null
  if (fim !== null && fim > FIM_HORDA) hordaFim = null
  if (!vem && (fim === null || fim > FIM_HORDA)) return []
  const [xa] = ponto(-470, 0), [xb] = ponto(1540, 0), [, y] = ponto(0, 851)
  return TIPOS_HORDA.map((tipo, i) => {
    const alvo = xa + 12 + ((i * 7) % TIPOS_HORDA.length + 0.5) * (xb - xa - 24) / TIPOS_HORDA.length
    const daEsquerda = alvo < (xa + xb) / 2, de = daEsquerda ? xa - 20 : xb + 20
    const p = fim !== null ? 1 : Math.min(1, Math.max(0, ((t - hordaVem) / CHEGADA) * (1.4 - i * 0.03)))
    const z = { tipo, x: de + (alvo - de) * p, y: y - 2 + (i % 3) * 1.8, vira: daEsquerda ? -1 : 1, anim: p < 1 ? 'andar' : 'ataque', f: Math.floor(t * (p < 1 ? 4 : 5) + i), alfa: 1, brilho: false, sangue: 0 }
    if (p >= 1 && armadilhas && (t + i * 0.37) % 1.4 > 1.15) { z.anim = 'dano'; z.brilho = true; z.sangue = ((t + i * 0.37) % 1.4 - 1.15) / 0.25 }
    if (fim !== null) {
      const cai = fim - i * 0.25 // vitória: um a um, os zumbis caem
      if (hordaFim.vitoria && cai > 0) { z.anim = 'morte'; z.f = Math.min(3, Math.floor(cai * 4)); z.brilho = false; z.alfa = Math.max(0, 1 - Math.max(0, cai - 1.5) / 0.8) }
      if (!hordaFim.vitoria) z.alfa = Math.max(0, 1 - Math.max(0, fim - 3.5) / 1.5)
    }
    return z
  })
}
function abrigoPintado(c, e, t, dt, fmt = String) {
  const a = e.abrigo
  b.clearRect(0, 0, LARG, ALT)
  const feridos = e.grupo.filter((h) => h.ferido)
  feridos.slice(0, MACAS_PATIO.length).forEach((h, i) => {
    const [x, y] = MACAS_PATIO[i]
    r('#0a0d0c88', x - 11, y, 22, 2); r('#8a7a5a', x - 10, y - 2, 20, 2); r('#d8d0b8', x - 10, y - 3, 20, 1)
    if (!desenharSprite(b, x, y + 7, h, 'caido', 0, TAM)) desenharHeroi(b, x, y + 7, h, 0, true, TAM_ARTE)
  })
  if (A.nivel(a, 'Fábrica')) for (let k = 0; k < 4; k++) { // fumaça subindo da chaminé
    const s = (t * 0.35 + k / 4) % 1
    b.globalAlpha = 0.45 * (1 - s); bola('#9a96a0', FUMACA[0] + s * 6 + Math.sin(t + k) * 1.5, FUMACA[1] - s * 22, 2 + s * 4); b.globalAlpha = 1
  }
  const gente = [
    ...(e.local === 'luta' ? [] : e.equipe).map((id) => e.grupo.find((h) => h.id === id)).filter(Boolean).map((h, i) => { const [x, y] = FILA_PATIO(i); return { h, x, y } }), // lutando, a equipe está fora
    ...moradores(e).map((h, i) => ({ h, anda: true, ...andar(h.id, i, t) })),
  ]
  // pets: o de quem está na equipe fica ao lado do dono, o de quem anda vai atrás, e os do canil passeiam soltos
  const bichos = gente.filter((g) => g.h.pet).map((g) => ({ pet: g.h.pet.nome, parado: !g.anda, vira: g.vira ?? 1, f: g.anda ? g.f : Math.floor(t * 4 + g.h.id), x: g.x - (g.vira ?? 1) * 7, y: g.y + 1 }))
  e.pets.slice(0, 4).forEach((p, i) => { const a = andar(p.id, i + 1, t, 10 + (p.id % 6)); bichos.push({ pet: p.nome, ...a, f: Math.floor(t * 8 + p.id), y: a.y + 3 }) })
  ;[...gente, ...bichos].sort((p, q) => p.y - q.y).forEach(({ h, pet, parado, x, y, anda, vira, f }) => {
    if (pet) return petNoAbrigo(pet, x, y, f, vira, parado)
    b.globalAlpha = 0.35; bola('#0a0d0c', x, y + 0.5, 5, 1.5); b.globalAlpha = 1
    if (anda) { if (!desenharAndante(b, x, y, h, f, TAM, vira)) desenharHeroi(b, x, y, h, f % 2, false, TAM_ARTE) }
    else if (!desenharSpriteAbrigo(b, x, y, h, Math.floor(t * 4 + h.id), TAM)) desenharHeroi(b, x, y, h, Math.sin(t * 1.5 + h.id) > 0.7 ? 1 : 0, false, TAM_ARTE)
  })
  const armadilhas = A.nivel(a, 'Armadilhas')
  const horda = zumbisDaHorda(a, t, armadilhas)
  ;[...ZUMBIS_FORA.map((_, i) => zumbiDeFora(i, t, armadilhas)), ...horda].sort((p, q) => p.y - q.y).forEach(({ tipo, x, y, vira, anim, f, alfa, brilho, sangue }) => {
    if (alfa <= 0) return
    b.globalAlpha = 0.35 * alfa; bola('#0a0d0c', x, y + 0.5, 5, 1.5); b.globalAlpha = alfa
    b.save(); b.translate(x, 0); b.scale(vira, 1) // o desenho olha para a esquerda; vira = -1 quando anda para a direita
    if (!desenharZumbiSprite(b, 0, y, tipo, anim, f, TAM, brilho)) desenharZumbi(b, 0, y, tipo, 0, f % 4, brilho, TAM_ARTE)
    if (sangue > 0) for (let k = 0; k < 4; k++) r('#8a1c1c', -4 - k * 1.5 - sangue * 3, y - 9 + k * 1.3 - sangue * (3 - k), 1, 1) // respingos para o lado das estacas
    b.restore(); b.globalAlpha = 1
  })
  chuva(dt)

  const W = CENA.largura, H = CENA.altura, k = W / LARG
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'
  c.drawImage(PATIO, RECORTE.x, RECORTE.y, RECORTE.w, RECORTE.h, 0, 0, W, H)
  areasDoAbrigo = []
  for (const [nome, rets] of Object.entries(NA_ARTE)) {
    if (!A.CONSTRUCOES.has(nome)) continue
    const nv = A.nivel(a, nome)
    const livre = A.nivelFuturo(a, A.CENTRAL) >= A.CONSTRUCOES.get(nome).abre
    rets.forEach((ret, i) => {
    const q = naCena(ret)
    if (!nv) { // ainda não construída: a parte da arte fica sem cor e escura
      c.save(); c.beginPath(); c.roundRect(q.x * k, q.y * k, q.w * k, q.h * k, 18); c.clip()
      c.globalCompositeOperation = 'saturation'; c.fillStyle = '#808080'; c.fillRect(q.x * k, q.y * k, q.w * k, q.h * k)
      c.globalCompositeOperation = 'multiply'; c.fillStyle = livre ? '#8a8496' : '#55505e'; c.fillRect(q.x * k, q.y * k, q.w * k, q.h * k)
      c.restore()
    }
    if (nv || livre) areasDoAbrigo.push({ nome, nv, ...q, extra: i > 0 }) // só o primeiro retângulo leva o rótulo
    })
  }
  for (const foco of areasDoAbrigo.filter((x) => x.nome === focoAbrigo)) { c.save(); c.strokeStyle = '#ffe2a0'; c.lineWidth = 4; c.setLineDash([10, 8]); c.beginPath(); c.roundRect(foco.x * k, foco.y * k, foco.w * k, foco.h * k, 18); c.stroke(); c.restore() }
  c.imageSmoothingEnabled = false
  c.drawImage(baixo, 0, 0, W, H)
  c.textAlign = 'center'; c.lineJoin = 'round'; c.strokeStyle = '#14041f'; c.lineWidth = 6
  c.font = `30px ${FONTE}`
  const rotulo = (s, x, y, cor) => { const m = c.measureText(s).width / 2 + 8; x = Math.min(Math.max(x * K, m), W - m); c.strokeText(s, x, y * K); c.fillStyle = cor; c.fillText(s, x, y * K) }
  for (const ar of areasDoAbrigo.filter((x) => !x.extra)) {
    const forte = ar.nome === focoAbrigo
    if (ar.nv) rotulo(forte ? `${ar.nome} ${ar.nv}` : String(ar.nv), ar.x + ar.w / 2, ar.y + 9, forte ? '#ffe2a0' : '#d9cfae')
    else if (forte) rotulo(`Construir ${ar.nome}`, ar.x + ar.w / 2, ar.y + ar.h / 2, '#c8d8a8')
  }
  if (horda.length && !hordaFim) rotulo(`A horda está atacando o muro! ${Math.max(0, a.horda)} s`, LARG / 2, 146, '#e8705a')
  if (hordaFim) rotulo(hordaFim.vitoria ? `O muro aguentou: horda repelida! +${fmt(hordaFim.sucata)} de sucata` : 'A horda invadiu o abrigo e levou parte do estoque!', LARG / 2, 146, hordaFim.vitoria ? '#9cc46a' : '#e8705a')
  feridos.slice(0, MACAS_PATIO.length).forEach((h, i) => rotulo(`${Math.ceil(h.ferido / 60)} min`, MACAS_PATIO[i][0], MACAS_PATIO[i][1] - 8, '#e8a090'))
  if (feridos.length > MACAS_PATIO.length) rotulo(`+${feridos.length - MACAS_PATIO.length} feridos`, MACAS_PATIO[4][0], MACAS_PATIO[4][1] + 10, '#e8a090')
}

function abrigo(c, e, t, dt, fmt) {
  if (abrigoAberto(e) && patio().complete && PATIO.naturalWidth) return abrigoPintado(c, e, t, dt, fmt)
  const tf = calmo.matches ? 0 : t
  const a = e.abrigo
  b.imageSmoothingEnabled = false // o pátio ainda é pixel art
  b.drawImage(quintal(), 0, 0)
  b.imageSmoothingEnabled = true
  // céu de entardecer roxo, igual ao das lutas
  const ceu = b.createLinearGradient(0, 0, 0, 96); ceu.addColorStop(0, '#5a1e86cc'); ceu.addColorStop(0.7, '#c0608a66'); ceu.addColorStop(1, '#f0a07a00')
  b.globalCompositeOperation = 'overlay'; b.fillStyle = ceu; b.fillRect(0, 0, LARG, 96); b.globalCompositeOperation = 'source-over'
  areasDoAbrigo = desenharPatio(pincel(b), a, tf, focoAbrigo)
  tambor(TAMBOR, tf)
  const feridos = e.grupo.filter((h) => h.ferido)
  feridos.slice(0, CAMAS.length).forEach((h, i) => {
    const [x, y] = CAMAS[i]
    r('#0a0d0c', x - 16, y - 1, 32, 4); r('#8a7a5a', x - 15, y - 2, 30, 2); r('#d8d0b8', x - 15, y - 3, 30, 1); r('#3e3a32', x - 15, y + 1, 1, 3); r('#3e3a32', x + 14, y + 1, 1, 3)
    if (!desenharSprite(b, x, y + 9, h, 'caido', 0, PX)) desenharHeroi(b, x, y + 9, h, 0, true, ESC)
  })
  const ficam = (e.local === 'luta' ? [] : e.equipe).map((id) => e.grupo.find((h) => h.id === id)).filter(Boolean)
  // em duas fileiras, a de trás primeiro
  const lugar = (i) => [36 + i * 15, CHAO + (i % 2 ? 0 : 9)]
  ficam.map((h, i) => [h, ...lugar(i)]).sort((p, q) => p[2] - q[2]).forEach(([h, x, y]) => { b.globalAlpha = 0.35; bola('#0a0d0c', x, y + 0.5, 8, 2.2); b.globalAlpha = 1; if (!desenharSpriteAbrigo(b, x, y, h, Math.floor(t * 4 + h.id), PX)) desenharHeroi(b, x, y, h, Math.sin(t * 1.5 + h.id) > 0.7 ? 1 : 0, false, ESC) })

  const treme = 1 + 0.05 * Math.sin(tf * 11) + 0.04 * Math.sin(tf * 23)
  l2.globalCompositeOperation = 'source-over'; l2.fillStyle = '#b4a4cc'; l2.fillRect(0, 0, LARG, ALT)
  l2.globalCompositeOperation = 'lighter'
  brilho(TAMBOR + 14, CHAO - 22, 150 * treme, '#ff9a48', 0.62)
  const nv = (n) => areasDoAbrigo.find((x) => x.nome === n)?.nv
  if (nv('Central de Comando')) brilho(LUGARES['Central de Comando'][0], 52, 60, '#ffd08a', 0.35)
  if (nv('Enfermaria')) brilho(LUGARES.Enfermaria[0] + 14, CHAO - 24, 36, '#fff0b8', 0.4)
  if (nv('Laboratório')) brilho(LUGARES.Laboratório[0] - 6, 70, 26, '#7af0c8', 0.35)
  if (nv('Torre de Vigia')) brilho(LUGARES['Torre de Vigia'][0], CHAO - 68, 30, '#fff0b8', 0.4)
  b.globalCompositeOperation = 'multiply'; b.drawImage(escuro, 0, 0); b.globalCompositeOperation = 'source-over'
  chuva(dt)

  c.imageSmoothingEnabled = false
  c.drawImage(baixo, 0, 0, CENA.largura, CENA.altura)
  c.textAlign = 'center'; c.lineJoin = 'round'; c.strokeStyle = '#14041f'; c.lineWidth = 6
  c.font = `30px ${FONTE}`
  const rotulo = (s, x, y, cor) => { c.strokeText(s, x * K, y * K); c.fillStyle = cor; c.fillText(s, x * K, y * K) }
  for (const ar of areasDoAbrigo) {
    const forte = ar.nome === focoAbrigo
    if (ar.nv) rotulo(forte ? `${ar.nome} ${ar.nv}` : String(ar.nv), ar.x + ar.w / 2, ar.y + 2, forte ? '#ffe2a0' : '#d9cfae')
    else if (forte) rotulo(`Construir ${ar.nome}`, ar.x + ar.w / 2, ar.y + ar.h - 14, '#c8d8a8')
  }
  feridos.slice(0, CAMAS.length).forEach((h, i) => rotulo(`${Math.ceil(h.ferido / 60)} min`, CAMAS[i][0] - 6, CAMAS[i][1] - 9, '#e8a090'))
  if (feridos.length > CAMAS.length) rotulo(`+${feridos.length - CAMAS.length} feridos`, 110, 156, '#e8a090')
  if (!areasDoAbrigo.length) { c.font = `36px ${FONTE}`; rotulo('O grupo ainda acampa na rua. O abrigo abre depois da fase 1-5.', LARG / 2, 30, '#d9cfae') }
}

// verAbrigo: mostra o abrigo mesmo com a equipe lutando (abas Abrigo e Saquear).
export function desenhar(c, e, t, dt, fmt, verAbrigo = false) {
  if (e.local !== 'luta' || verAbrigo) { // no abrigo só a horda importa: a cena mostra como ela terminou
    for (const v of e.eventos.splice(0)) if (v.tipo === 'horda') hordaFim = { vitoria: v.vitoria, sucata: v.sucata, desde: null }
    return abrigo(c, e, t, dt, fmt)
  }
  const l = e.luta
  if (l !== lutaAntes) { lutaAntes = l; manchas = manchas.slice(-8) }
  lerEventos(e, fmt)
  for (const [id, g] of golpes) if ((g.resta -= dt) <= 0) golpes.delete(id)
  for (const [id, n] of feridos) n - dt <= 0 ? feridos.delete(id) : feridos.set(id, n - dt)
  const zona = Math.min(4, Math.floor((e.fase - 1) / 10))
  const tf = calmo.matches ? 0 : t

  b.imageSmoothingEnabled = true
  // fundo pintado do setor, cobrindo a cena pela altura: a rua da imagem fica na linha dos pés
  const fundo = fundoDoSetor(setorDaFase(e.fase))
  if (fundo) { const w = ALT * fundo.naturalWidth / fundo.naturalHeight; b.drawImage(fundo, (LARG - w) / 2, 0, w, ALT) }
  else b.drawImage(paisagem(zona), 0, 0, LARG, ALT)
  for (const m of manchas) { b.globalAlpha = 0.6; bola('#5a1b17', m.x, m.y + 1, m.l / 2, 1.6); bola('#421310', m.x + 2, m.y + 1.6, m.l / 3, 1); b.globalAlpha = 1 }
  tambor(TAMBOR, tf)
  const achados = e.baus.length
  bauNovo = Math.max(0, bauNovo - dt)
  areaDoBau = achados ? { x: X(BAU_X) - 12, y: CHAO - 26, w: 24, h: 30 } : null
  if (achados) {
    const melhor = e.baus.reduce((m, x) => Math.max(m, ORDEM_BAUS.indexOf(x.r)), 0)
    if (achados > 1) bau(X(BAU_X) - 5, 0, 0, METAIS.comum, 'comum') // mais de um: outro baú atrás
    bau(X(BAU_X), bauNovo, tf, METAIS[ORDEM_BAUS[melhor]], ORDEM_BAUS[melhor])
  }
  // zumbis abatidos: tocam a animação de morte e somem aos poucos
  for (const k of corpos) {
    k.t += dt
    const f = Math.min(ANIM_ZUMBI.morte - 1, Math.floor(k.t / 0.12))
    b.globalAlpha = Math.max(0, Math.min(1, 2.2 - k.t))
    desenharZumbiSprite(b, k.x, CHAO, k.tipo, 'morte', f, PX)
    b.globalAlpha = 1
  }
  corpos = corpos.filter((k) => k.t < 2.2)
  const barras = []
  for (let i = l.zumbis.length - 1; i >= 0; i--) {
    const z = l.zumbis[i]
    if (!jeito.has(z)) jeito.set(z, { v: Math.floor(Math.random() * 12), f: Math.random() * 4, vida: z.vida, luz: 0 })
    const j = jeito.get(z)
    if (z.vida < j.vida - z.max * 0.02) j.luz = 0.06
    j.vida = z.vida; j.luz -= dt
    const x = X(z.x)
    const tz = corpo(z.tipo), aura = CORPO_ESPECIAL[z.tipo]?.[1]
    sombra(x, tz === 'blindado' || tz === 'inchado' ? 14 : 8)
    if (aura) { b.save(); b.globalAlpha = 0.28 + 0.12 * Math.sin(t * 4 + j.f); b.fillStyle = aura; b.beginPath(); b.ellipse(x + 4, CHAO - 16, 14, 20, 0, 0, Math.PI * 2); b.fill(); b.restore() }
    // parado na fila: ataca no ritmo do golpe; andando: passos.
    // O motor anda em passos de 0,05 s e a tela desenha mais vezes que isso: o zumbi conta como andando
    // por um instante depois de se mexer, senão a animação pisca entre passo e pose parada e ele parece deslizar.
    const moveu = Math.abs(z.x - (j.x ?? z.x))
    if (moveu > 0.01) j.anda = t + 0.2
    j.x = z.x
    const andando = (j.anda ?? 0) > t
    // o passo avança pelo chão percorrido, para os pés não escorregarem (vale também com o jogo acelerado)
    j.passo = (j.passo ?? j.f) + moveu * PASSOS
    const [anim, f] = j.luz > 0 ? ['dano', 0] : z.atordoado > 0 ? ['andar', 1] : andando ? ['andar', Math.floor(j.passo)] : ['ataque', z.golpe < 0.36 ? Math.min(2, Math.floor((0.36 - z.golpe) / 0.12)) : 0]
    const alt = desenharZumbiSprite(b, x, CHAO, tz, anim, f, PX, j.luz > 0) || desenharZumbi(b, x, CHAO, tz, j.v, z.atordoado > 0 ? 1 : Math.floor(j.passo) % 4, j.luz > 0, ESC)
    if (z.atordoado > 0) for (let k = 0; k < 3; k++) bola('#ffd34a', x - 2 + 6 * Math.sin(t * 5 + k * 2.1), CHAO - alt - 3 + 2 * Math.cos(t * 5 + k * 2.1), 1.2)
    if (z.vida < z.max) barras.push([x - 4, CHAO - alt - 7, z.tipo === 'blindado' ? 30 : 16, z.vida / z.max, '#b8392f'])
  }
  if (l.torreta > 0) {
    const x = X(l.frente) + 16
    sombra(x + 5, 9); r('#0d0f0e', x - 1, CHAO - 23, 19, 9); r('#6d7771', x, CHAO - 22, 11, 7); r('#9aa3a3', x + 1, CHAO - 22, 9, 1); r('#454d4f', x + 11, CHAO - 20, 6, 3); r('#a8322a', x + 2, CHAO - 19, 2, 2)
    r('#33383a', x + 4, CHAO - 15, 3, 9); for (let i = 0; i < 6; i++) { r('#33383a', x + 3 - i, CHAO - 7 + i, 2, 1); r('#33383a', x + 6 + i, CHAO - 7 + i, 2, 1) }
  }
  // pets atrás de todos: no chão entre o dono e quem vem atrás; pássaros voam e a sonda flutua acima
  for (const p of l.herois) {
    const nome = p.h.pet?.nome
    if (!nome) continue
    const x = X(p.x) - 12, jeito = jeitoDoPet(nome), f = Math.floor(t * 6 + p.h.id), reage = golpes.has(p.h.id) && !p.caido
    if (jeito === 'voar') desenharPet(b, x + 2, CHAO - 37 + Math.round(Math.sin(t * 2 + p.h.id) * 2), nome, 'voar', f, PX)
    else if (jeito === 'levitar') { sombra(x, 5); desenharPet(b, x, CHAO - 5 + Math.round(Math.sin(t * 2.5 + p.h.id)), nome, reage ? 'reacao' : 'levitar', f, PX) }
    else { sombra(x, 7); desenharPet(b, x, CHAO, nome, reage ? 'reacao' : 'parado', Math.floor(t * 4 + p.h.id), PX) }
  }
  for (let i = l.herois.length - 1; i >= 0; i--) {
    const p = l.herois[i]
    membro(l, p, t)
    if (!p.caido) { const v = Math.max(0, p.vida) / p.a.VID; barras.push([X(p.x), CHAO - 32, 18, v, p.infec > 0 ? '#a7a24a' : v < 0.3 ? '#b8392f' : '#7f9f4f']) }
  }
  for (const p of pedacos) {
    p.vida -= dt; p.x += p.vx * dt; p.y += p.vy * dt
    if (p.cai) p.vy += 320 * dt
    if (p.l > 2) r(p.cor, p.x, p.y, p.l, 0.6); else bola(p.cor, p.x, Math.min(p.y, CHAO + 2), (p.l ?? 1) * 0.55)
  }

  // luz: o entardecer escurece um pouco, o fogo e os postes devolvem a cor
  const treme = 1 + 0.05 * Math.sin(tf * 11) + 0.04 * Math.sin(tf * 23)
  // os fundos pintados já trazem a própria luz: escurecem menos e os postes do cenário antigo não acendem
  l2.globalCompositeOperation = 'source-over'; l2.fillStyle = fundo ? '#e2dce8' : '#c4b8d4'; l2.fillRect(0, 0, LARG, ALT)
  l2.globalCompositeOperation = 'lighter'
  brilho(TAMBOR + 14, CHAO - 22, 150 * treme, '#ff9a48', 0.62)
  const pisca = calmo.matches || Math.sin(t * 1.7) + Math.sin(t * 5.3) > -1.75 ? 0.5 : 0.2
  if (!fundo) for (const [lx, ly, raio, cor] of LUZES[zona]) brilho(lx, ly, raio, cor, pisca)
  for (const g of golpes.values()) if (g.alvo > 170) brilho(X(l.frente) + 10, CHAO - 26, 46, '#ffd08a', 0.3)
  b.globalCompositeOperation = 'multiply'; b.drawImage(escuro, 0, 0, LARG, ALT); b.globalCompositeOperation = 'source-over'
  // névoa no fim da rua e chuva
  b.drawImage(nevoa, 0, 0, LARG, ALT)
  b.globalAlpha = 0.3
  if (!calmo.matches) for (const g of gotas) {
    g.y += g.v * dt; g.x -= g.v * 0.22 * dt
    if (g.y > ALT) { g.y = -6; g.x = Math.random() * (LARG + 60) }
    b.strokeStyle = '#c9dadd'; b.lineWidth = 0.35; b.beginPath(); b.moveTo(g.x, g.y); b.lineTo(g.x - 0.9, g.y + 4); b.stroke()
    if (g.y > CHAO + 6 && g.v > 300) bola('#d3dfdf', g.x - 1, CHAO + 8 + (g.v % 18), 1.4, 0.4)
  }
  b.globalAlpha = 1

  c.imageSmoothingEnabled = false
  c.drawImage(baixo, 0, 0, CENA.largura, CENA.altura)
  if (achados && !bauNovo) { // quantos baús esperam ser abertos
    c.textAlign = 'center'; c.font = `26px ${FONTE}`; c.lineJoin = 'round'; c.lineWidth = 6; c.strokeStyle = '#14041f'
    c.strokeText(achados, X(BAU_X) * K, (CHAO - 17) * K); c.fillStyle = '#ffe08a'; c.fillText(achados, X(BAU_X) * K, (CHAO - 17) * K)
  }
  for (const [x, y, w, v, cor] of barras) {
    const a = (x - w / 2) * K
    c.fillStyle = '#1d1714'; c.beginPath(); c.roundRect(a - 3, y * K - 3, w * K * 0.8 + 6, 11, 5); c.fill()
    c.fillStyle = '#3a2a26'; c.beginPath(); c.roundRect(a, y * K, w * K * 0.8, 5, 2.5); c.fill()
    if (v > 0) { c.fillStyle = cor; c.beginPath(); c.roundRect(a, y * K, w * K * 0.8 * v, 5, 2.5); c.fill() }
  }
  c.textAlign = 'center'; c.lineJoin = 'round'; c.strokeStyle = '#1d1714'; c.lineWidth = 6
  for (const s of textos) {
    s.vida -= dt; s.y -= 45 * dt
    c.globalAlpha = Math.max(0, Math.min(1, s.vida * 3))
    c.font = `900 ${Math.round(s.g * 1.05)}px ${s.g >= 26 ? TITULO : FONTE}`; c.strokeText(s.s, s.x, s.y); c.fillStyle = s.cor; c.fillText(s.s, s.x, s.y)
  }
  c.globalAlpha = 1
  pedacos = pedacos.filter((p) => p.vida > 0)
  textos = textos.filter((s) => s.vida > 0)
  if (l.perdeu) {
    const g = c.createLinearGradient(0, 180, 0, 276); g.addColorStop(0, '#1d171400'); g.addColorStop(0.5, '#1d1714dd'); g.addColorStop(1, '#1d171400')
    c.fillStyle = g; c.fillRect(0, 170, CENA.largura, 116)
    c.font = `700 44px ${TITULO}`; c.fillStyle = '#e8705a'; c.fillText('A equipe caiu! Recuando uma fase', CENA.largura / 2, 243)
  }
}
