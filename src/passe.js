// Passe de temporada: 30 dias, um prêmio por dia em cada trilha. Todo mundo com conta pega a grátis; o VIP pega também a VIP.
// Só vale o prêmio do dia: dia perdido não volta. Regras puras; o servidor guarda o que cada conta já pegou.

export const DIAS = 30
export const DIA_MS = 24 * 3600 * 1000
export const EPOCA = Date.UTC(2026, 11, 21, 3) // 21/12/2026, meia-noite de Brasília: começo da temporada 1
export const TRILHAS = ['gratis', 'vip']

// Temporada (de 1 em diante), dia dentro dela (0 a 29) e quando ela acaba (ms).
export function momento(agora) {
  const d = Math.floor((agora - EPOCA) / DIA_MS)
  const t = Math.floor(d / DIAS)
  return { temporada: t + 1, dia: d - t * DIAS, fim: EPOCA + (t + 1) * DIAS * DIA_MS }
}

// Prêmio: { sucata: n } (n baús comuns em sucata), { bau: raridade, pet?: 1 } ou { gente: raridade mínima }.
function gratis(n) {
  if (n === DIAS) return { bau: 'epico' }
  if (n % 10 === 0) return { bau: 'raro' }
  if (n % 5 === 0) return { bau: 'incomum' }
  if (n % 2 === 0) return { bau: 'comum' }
  return { sucata: 3 + Math.floor(n / 5) }
}
function vip(n) {
  if (n === DIAS) return { bau: 'lendario' }
  if (n % 10 === 0) return { gente: 'raro' }
  if (n % 5 === 0) return { bau: 'epico' }
  if (n % 3 === 0) return { bau: 'raro', pet: 1 }
  return { bau: 'incomum' }
}
export const PREMIOS = Array.from({ length: DIAS }, (_, d) => ({ gratis: gratis(d + 1), vip: vip(d + 1) }))

const NOMES_BAU = { comum: 'Baú Comum', incomum: 'Baú Incomum', raro: 'Baú Raro', epico: 'Baú Épico', lendario: 'Baú Lendário' }
const NOMES_RAR = { comum: 'Comum', incomum: 'Incomum', raro: 'Raro', epico: 'Épico', lendario: 'Lendário' }
export function textoPremio(p) {
  if (p.sucata) return `Sucata (${p.sucata} baús comuns)`
  if (p.bau) return NOMES_BAU[p.bau] + (p.pet ? ' com pet' : '')
  return `Sobrevivente ${NOMES_RAR[p.gente]} ou melhor`
}
// Ícone do prêmio, dos que o jogo já desenha.
export const iconePremio = (p) => (p.sucata ? 'sucata' : p.bau ? `bau-${p.bau}` : 'grupo')

// pegos: máscara de bits dos dias já pegos numa trilha.
export const pegou = (pegos, dia) => ((pegos >>> dia) & 1) === 1
