// Sprites desenhados à mão (public/sprites): monta cada sobrevivente pelas camadas, recolore com a paleta
// mais próxima das cores dele, acha a mão em cada quadro e desenha a arma em pixel por cima.
import { CATALOGO_SPRITES as C } from './spritesDados.js'
import { VISUAL } from './visual.js'
import { formaDa } from './arte.js'

const BASE = `${import.meta.env.BASE_URL}sprites/`
const CEL = 64 // célula dos sobreviventes
const PES = C.linhaPes.sobrevivente
export const ANIM = C.animacoesSobrevivente // parado, andar, acao_corpo_a_corpo, dano, caido
export const ANIM_ZUMBI = C.animacoesZumbi // andar, ataque, dano, morte

const imgs = new Map()
let pronto = false
export const spritesProntos = () => pronto

const carregar = (caminho) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = BASE + caminho })
const extra = (x) => `extra_${x === 'oculosolda' ? 'oculos_de_solda' : x}`
// ordem do catálogo: corpo, calça, roupa, cabelo, acessórios
const camadasDe = ([, , cabelo, , roupa, , ex]) => ['corpo_base', 'calca', `roupa_${roupa}`, `cabelo_${cabelo}`, ...ex.split(' ').filter(Boolean).map(extra)]

export async function carregarSprites() {
  const tarefas = []
  for (const n of new Set(Object.values(VISUAL).flatMap(camadasDe))) for (const a in ANIM) tarefas.push(carregar(`camadas/${n}/${a}.png`).then((i) => imgs.set(`${n}/${a}`, i)))
  for (const z in C.celulas) if (z !== 'sobrevivente') for (const a in ANIM_ZUMBI) tarefas.push(carregar(`zumbis/${z}/${z}_${a}.png`).then((i) => imgs.set(`${z}/${a}`, i)))
  await Promise.all(tarefas)
  pronto = [...imgs.values()].every(Boolean)
  return pronto
}

// ---------- Cores ----------

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const chave = ([r, g, b]) => (r << 16) | (g << 8) | b
// A paleta do catálogo cujo tom do meio fica mais perto da cor do personagem.
function paletaDe(grupo, hex) {
  const alvo = rgb(hex)
  let melhor = null
  for (const cores of Object.values(C.paletas[grupo])) {
    const d = rgb(cores[1]).reduce((s, v, i) => s + (v - alvo[i]) * (v - alvo[i]), 0)
    if (!melhor || d < melhor[0]) melhor = [d, cores]
  }
  return melhor[1]
}
function trocaDe([pele, cabelo, , roupa, , calca]) {
  const troca = new Map()
  for (const [grupo, hex] of [['pele', pele], ['cabelo', cabelo], ['roupa', roupa], ['calca', calca]]) {
    const de = C.paletaPadrao[grupo]
    const para = paletaDe(grupo, hex)
    de.forEach((cor, i) => troca.set(chave(rgb(cor)), rgb(para[i])))
  }
  return troca
}

// ---------- Mãos ----------

const PELE = new Set(C.paletaPadrao.pele.map((h) => chave(rgb(h))))
const maos = new Map()
// Em cada quadro do corpo, a mão da frente é o pixel de pele mais à direita abaixo da cabeça.
function maosDe(anim) {
  if (maos.has(anim)) return maos.get(anim)
  const img = imgs.get(`corpo_base/${anim}`)
  const cv = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height })
  const c = cv.getContext('2d', { willReadFrequently: true })
  c.drawImage(img, 0, 0)
  const p = c.getImageData(0, 0, img.width, img.height).data
  const lista = []
  for (let f = 0; f < ANIM[anim]; f++) {
    let mao = [36, 40]
    for (let x = CEL - 1, achou = false; x >= 0 && !achou; x--) for (let y = 25; y <= 50; y++) {
      const i = (y * img.width + f * CEL + x) * 4
      if (p[i + 3] && PELE.has((p[i] << 16) | (p[i + 1] << 8) | p[i + 2])) { mao = [x, y]; achou = true; break }
    }
    lista.push(mao)
  }
  maos.set(anim, lista)
  return lista
}

// ---------- Armas em pixel ----------

const TINTA = '#1d1418'
// Partes ao longo do eixo da arma, a partir da mão: [de, até, espessura, cor]; 'travessa' é perpendicular.
const ARMAS = {
  faca: { partes: [[-2, 1, 2, '#5a3418'], [1, 8, 2, '#dfe3ec']] },
  taco: { partes: [[-3, 8, 2, '#a8743a'], [8, 15, 3, '#b8844a']] },
  marreta: { partes: [[-3, 13, 2, '#7a5028']], travessa: [13, 7, 4, '#8a8e9a'] },
  espada: { partes: [[-3, 0, 2, '#5a3418'], [2, 18, 2, '#e4e8f0']], travessa: [1, 7, 1, '#e8a83a'] },
  haste: { partes: [[-8, 21, 2, '#8a6030'], [21, 26, 2, '#dfe3ec']] },
  serra: { partes: [[-2, 5, 5, '#e07020'], [5, 16, 3, '#a0a4b0']] },
  pistola: { partes: [[-1, 5, 3, '#3a3a44']], arma: true },
  fuzil: { partes: [[-8, -3, 4, '#6a4422'], [-3, 12, 3, '#3a3a44'], [12, 16, 2, '#24242c']], arma: true },
  chama: { partes: [[-5, 10, 3, '#c0302a'], [10, 13, 2, '#3a3a44']], arma: true },
  arco: { arco: true, arma: true },
}
const DESCANSO = -1.1 // corpo a corpo em repouso: apontada para cima e para a frente
const GOLPE = [-2.0, -1.5, -0.05, -0.6] // ângulo em cada quadro do ataque
function pixel(c, x, y, e, cor) { c.fillStyle = cor; c.fillRect(Math.round(x - e / 2), Math.round(y - e / 2), Math.max(1, Math.round(e)), Math.max(1, Math.round(e))) }
function segmento(c, hx, hy, ang, de, ate, e, cor) {
  const dx = Math.cos(ang), dy = Math.sin(ang)
  for (let d = de; d <= ate; d += 0.5) pixel(c, hx + dx * d, hy + dy * d, e, cor)
}
function travessa(c, hx, hy, ang, [d, comp, e, cor]) {
  const cx = hx + Math.cos(ang) * d, cy = hy + Math.sin(ang) * d
  const px = -Math.sin(ang), py = Math.cos(ang)
  for (let t = -comp / 2; t <= comp / 2; t += 0.5) pixel(c, cx + px * t, cy + py * t, e, cor)
}
// Desenha a arma com contorno escuro: primeiro tudo um pixel mais grosso em tinta, depois as cores.
function desenharArma(c, forma, hx, hy, ang) {
  if (forma === 'escudo') {
    c.fillStyle = TINTA; c.fillRect(hx - 2, hy - 10, 10, 16)
    c.fillStyle = '#c8ccd8'; c.fillRect(hx - 1, hy - 9, 8, 14)
    c.fillStyle = '#6a7488'; c.fillRect(hx, hy - 8, 6, 12)
    c.fillStyle = '#e8a83a'; c.fillRect(hx + 2, hy - 4, 2, 3)
    return
  }
  const a = ARMAS[forma]
  if (!a) return
  if (a.arco) {
    for (const [cor, e] of [[TINTA, 3], ['#8a5a28', 1.5]]) for (let t = -8; t <= 8; t += 0.5) pixel(c, hx + 3 - (t * t) / 16, hy + t, e, cor)
    c.fillStyle = '#e8e0d0'; c.fillRect(hx - 1, hy - 8, 1, 17)
    return
  }
  for (const [de, ate, e] of a.partes) segmento(c, hx, hy, ang, de, ate, e + 2, TINTA)
  if (a.travessa) travessa(c, hx, hy, ang, [a.travessa[0], a.travessa[1] + 2, a.travessa[2] + 2, TINTA])
  for (const [de, ate, e, cor] of a.partes) segmento(c, hx, hy, ang, de, ate, e, cor)
  if (a.travessa) travessa(c, hx, hy, ang, a.travessa)
  if (forma === 'pistola') { c.fillStyle = TINTA; c.fillRect(hx - 1, hy, 3, 4); c.fillStyle = '#5a3a24'; c.fillRect(hx, hy + 1, 1, 2) }
}
const deFogo = (forma) => ARMAS[forma]?.arma

// ---------- Sobreviventes ----------

const montados = new Map()
function montar(h, anim, semArma = false) {
  const forma = anim === 'caido' || semArma ? '' : formaDa(h)
  const k = `${h.nome}|${anim}|${forma}`
  if (montados.has(k)) return montados.get(k)
  const v = VISUAL[h.nome]
  const n = ANIM[anim]
  const cv = Object.assign(document.createElement('canvas'), { width: CEL * n, height: CEL })
  const c = cv.getContext('2d', { willReadFrequently: true })
  for (const camada of camadasDe(v)) c.drawImage(imgs.get(`${camada}/${anim}`), 0, 0)
  const troca = trocaDe(v)
  const d = c.getImageData(0, 0, cv.width, CEL)
  const p = d.data
  for (let i = 0; i < p.length; i += 4) if (p[i + 3]) { const t = troca.get((p[i] << 16) | (p[i + 1] << 8) | p[i + 2]); if (t) [p[i], p[i + 1], p[i + 2]] = t }
  c.putImageData(d, 0, 0)
  if (forma) maosDe(anim).forEach(([x, y], f) => {
    const fogo = deFogo(forma)
    const ang = fogo ? 0 : anim === 'acao_corpo_a_corpo' ? GOLPE[f] : DESCANSO
    const recuo = fogo && anim === 'acao_corpo_a_corpo' && f === 2 ? -1 : 0
    c.save(); c.beginPath(); c.rect(f * CEL, 0, CEL, CEL); c.clip()
    desenharArma(c, forma, f * CEL + x + recuo, y, ang)
    c.restore()
  })
  montados.set(k, cv)
  return cv
}

// Desenha um quadro com os pés em (x, chao), em unidades do cenário, alinhado aos pixels do buffer (px por unidade).
function quadro(c, folha, f, cel, pes, x, chao, px) {
  const dx = (Math.round(x * px) - cel / 2) / px
  const dy = (Math.round(chao * px) - pes) / px
  const suave = c.imageSmoothingEnabled
  c.imageSmoothingEnabled = false
  c.drawImage(folha, f * cel, 0, cel, cel, dx, dy, cel / px, cel / px)
  c.imageSmoothingEnabled = suave
}

// Ponta da arma de fogo no quadro de ataque, em pixels do sprite a partir dos pés.
export function bocaDaArma(anim, f) {
  if (!pronto) return null
  const [x, y] = maosDe(anim)[f % ANIM[anim]]
  return [x + 6 - CEL / 2, y - PES]
}

// anim: parado, andar, acao_corpo_a_corpo, dano ou caido. Devolve false se os sprites não carregaram.
export function desenharSprite(c, x, chao, h, anim, f, px) {
  if (!pronto || !VISUAL[h.nome]) return false
  quadro(c, montar(h, anim), f % ANIM[anim], CEL, PES, x, chao, px)
  return true
}

// Retrato: busto recortado do primeiro quadro parado, ampliado sem suavizar.
export function retratoSprite(h, tam) {
  if (!pronto || !VISUAL[h.nome]) return null
  const folha = montar(h, 'parado', true)
  const c0 = folha.getContext('2d', { willReadFrequently: true })
  const p = c0.getImageData(0, 0, CEL, CEL).data
  let topo = 0
  while (topo < CEL && ![...Array(CEL).keys()].some((x) => p[(topo * CEL + x) * 4 + 3])) topo++
  let soma = 0, n = 0
  for (let y = topo; y < topo + 14; y++) for (let x = 0; x < CEL; x++) if (p[(y * CEL + x) * 4 + 3]) { soma += x; n++ }
  const cx = Math.round(soma / Math.max(1, n))
  const lado = 30
  const cv = Object.assign(document.createElement('canvas'), { width: tam, height: tam })
  const c = cv.getContext('2d')
  const g = c.createRadialGradient(tam / 2, tam * 0.4, 4, tam / 2, tam / 2, tam * 0.75)
  g.addColorStop(0, '#a04ad0'); g.addColorStop(1, '#2a0a44')
  c.fillStyle = g; c.fillRect(0, 0, tam, tam)
  c.imageSmoothingEnabled = false
  c.drawImage(folha, cx - lado / 2, topo - 3, lado, lado, 0, 0, tam, tam)
  return cv
}

// ---------- Zumbis ----------

const alturas = new Map()
// Altura do zumbi em pixels do sprite: da linha dos pés até o primeiro pixel do quadro andando.
function alturaDe(tipo) {
  if (alturas.has(tipo)) return alturas.get(tipo)
  const img = imgs.get(`${tipo}/andar`)
  const cel = C.celulas[tipo][0]
  const cv = Object.assign(document.createElement('canvas'), { width: cel, height: cel })
  const c = cv.getContext('2d', { willReadFrequently: true })
  c.drawImage(img, 0, 0, cel, cel, 0, 0, cel, cel)
  const p = c.getImageData(0, 0, cel, cel).data
  let topo = 0
  while (topo < cel && ![...Array(cel).keys()].some((x) => p[(topo * cel + x) * 4 + 3])) topo++
  alturas.set(tipo, C.linhaPes[tipo] - topo)
  return alturas.get(tipo)
}
// Devolve a altura em unidades do cenário, ou 0 se os sprites não carregaram.
export function desenharZumbiSprite(c, x, chao, tipo, anim, f, px, brilho = false) {
  if (!pronto) return 0
  const cel = C.celulas[tipo][0]
  if (brilho) c.filter = 'brightness(1.8)'
  quadro(c, imgs.get(`${tipo}/${anim}`), f % ANIM_ZUMBI[anim], cel, C.linhaPes[tipo], x, chao, px)
  if (brilho) c.filter = 'none'
  return alturaDe(tipo) / px
}
