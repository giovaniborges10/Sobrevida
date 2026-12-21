// Sprites dos pets (public/pets, quadros de 32 px virados para a direita).
// Os 12 desenhos do pacote cobrem 20 pets: quem divide desenho ganha um tom próprio (matiz, saturação, luz).
// Os exóticos não têm desenho e continuam com o do código.

const PETS = {
  Neguinho: ['terrier', { l: 0.55 }],
  Julie: ['vira_lata'],
  Mila: ['pastor'],
  Niko: ['vira_lata', { s: 0.15, l: 1.1 }],
  Timão: ['pastor', { s: 0.45, l: 1.25 }],
  Fumaça: ['cinzento', { s: 0.05, l: 1.6 }],
  Faísca: ['tigrado'],
  Pipoca: ['malhado', { s: 0.1, l: 1.2 }],
  Milo: ['tigrado', { h: -12, l: 1.18 }],
  Luna: ['malhado'],
  Correio: ['pombo'],
  Falador: ['pardal', { h: 85, s: 1.3 }],
  Sentinela: ['pombo', { s: 0.15, l: 0.45 }],
  Harpia: ['coruja'],
  Celeste: ['pardal', { h: 195, s: 1.5 }],
  'Varre-Varre': ['escaravelho'],
  Zumbido: ['sonda'],
  'K9-Ferrugem': ['canirobo'],
  'Sentinela-7': ['escaravelho', { s: 0.25, l: 0.85 }],
  ÍRIS: ['sonda', { h: 170 }],
}
const ANIMS = { parado: 4, andar: 4, reacao: 4, voar: 4, levitar: 4 }
const VOAM = new Set(['pombo', 'pardal', 'coruja']) // na luta, voam por cima do dono
const FLUTUA = 'sonda'
export const CEL_PET = 32
export const PES_PET = 30

const imgs = new Map()
export async function carregarPets(base) {
  const ids = new Set(Object.values(PETS).map(([id]) => id))
  const tarefas = []
  for (const id of ids) for (const a of ['parado', 'reacao', VOAM.has(id) ? 'voar' : id === FLUTUA ? 'levitar' : 'andar']) {
    tarefas.push(new Promise((ok) => { const i = new Image(); i.onload = () => { imgs.set(`${id}/${a}`, i); ok() }; i.onerror = ok; i.src = `${base}pets/${id}/${a}.png` }))
  }
  await Promise.all(tarefas)
}

// Muda matiz (graus), saturação e luz de cada pixel, sem mexer no contorno escuro.
function tingir(cv, { h = 0, s = 1, l = 1 }) {
  const c = cv.getContext('2d')
  const d = c.getImageData(0, 0, cv.width, cv.height)
  const p = d.data
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue
    let r = p[i] / 255, g = p[i + 1] / 255, b = p[i + 2] / 255
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b)
    let H = 0, S = 0, L = (mx + mn) / 2
    if (L < 0.16) continue // contorno
    if (mx !== mn) {
      const dd = mx - mn
      S = L > 0.5 ? dd / (2 - mx - mn) : dd / (mx + mn)
      H = mx === r ? (g - b) / dd + (g < b ? 6 : 0) : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4
      H /= 6
    }
    H = (H + h / 360 + 1) % 1; S = Math.min(1, S * s); L = Math.min(0.97, L * l)
    const q = L < 0.5 ? L * (1 + S) : L + S - L * S, o = 2 * L - q
    const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? o + (q - o) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? o + (q - o) * (2 / 3 - t) * 6 : o }
    p[i] = f(H + 1 / 3) * 255; p[i + 1] = f(H) * 255; p[i + 2] = f(H - 1 / 3) * 255
  }
  c.putImageData(d, 0, 0)
  return cv
}

const faixas = new Map()
// Faixa de quadros já tingida do pet, ou null se ele não tem desenho (ou não carregou).
export function faixaPet(nome, anim) {
  const k = `${nome}|${anim}`
  if (faixas.has(k)) return faixas.get(k)
  const [id, tom] = PETS[nome] ?? []
  const img = id && imgs.get(`${id}/${anim}`)
  if (!img) return null
  const cv = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height })
  cv.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0)
  if (tom) tingir(cv, tom)
  faixas.set(k, cv)
  return cv
}
export const temSpritePet = (nome) => Object.hasOwn(PETS, nome)
// Como o pet se move na luta: voa (pássaros), flutua (sonda) ou fica no chão.
export const jeitoDoPet = (nome) => { const id = PETS[nome]?.[0]; return VOAM.has(id) ? 'voar' : id === FLUTUA ? 'levitar' : 'chao' }
export const quadrosPet = (anim) => ANIMS[anim] ?? 4
