// Saques entre abrigos: regras puras, sem estado. O motor guarda as cargas, os alvos e o registro em e.saque.
import * as A from './abrigo.js'

export const SAQUE_CENTRAL = 3 // abre com a Central neste nível
export const CARGAS = 3 // saques guardados
export const RECARGA = 8 * 3600 // segundos para ganhar mais um
export const RENOVA = 8 * 3600 // o mapa troca os acampamentos
export const ESCUDO = 8 * 3600 // quem foi saqueado fica protegido (jogadores; controlado pelo servidor)
export const LEVA_MAX = 0.2 // parte do estoque desprotegido que um saque leva
export const NPCS = 5
export const REGISTRO = 15
// As peças da Fábrica ficam de fora: acampamentos dariam peças demais e saque não leva.
export const RECURSOS_SAQUE = ['sucata', ...Object.keys(A.RECURSOS).filter((k) => k !== 'pecas')]

const NOMES = ['Bando do Viaduto', 'Posto Abandonado', 'Gangue da Feira', 'Acampamento do Rio', 'Galpão dos Corvos', 'Seita do Farol', 'Clube de Tiro', 'Oficina dos Ratos', 'Escola Ocupada', 'Mercado Fortificado', 'Turma do Ferro', 'Igreja Murada', 'Garagem 13', 'Fazenda Cercada', 'Hotel Sem Luz']
export const DIFICULDADES = [0.55, 0.75, 0.9, 1.05, 1.25] // de fácil a quase impossível

export const saqueAberto = (a) => A.nivel(a, A.CENTRAL) >= SAQUE_CENTRAL
export const novoSaque = () => ({ cargas: CARGAS, recarga: RECARGA, renova: 0, tempo: 0, seq: 0, alvos: [], registro: [] })

// Sorteio próprio do mapa, para não mexer nas sequências da luta, dos itens e do grupo.
export function sorteio(semente) {
  let s = semente >>> 0 || 1
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

// Força de quem saqueia, na escala das hordas: a Central dá a base, a equipe e o Campo de Treino ajustam.
export const forcaBase = (central) => 2 * A.forcaHorda({ nv: { [A.CENTRAL]: central } })
export const fatorEquipe = (n) => 0.5 + 0.1 * Math.min(5, n)
export const fatorPoder = (meu, dele) => Math.min(1.4, Math.max(0.7, (Math.max(1, meu) / Math.max(1, dele)) ** 0.25))
export const defesaMinima = (central) => 0.25 * A.forcaHorda({ nv: { [A.CENTRAL]: central } })

// Parte do estoque que vai embora, de 10% numa vitória apertada a 20% numa folgada.
export const leva = (r) => (r < 1 ? 0 : LEVA_MAX * Math.min(1, 0.5 + (r - 1)))

export function chance(ataque, defesa) {
  // o ataque varia entre 85% e 115%: chance de passar da defesa
  const r = defesa / ataque
  return Math.min(1, Math.max(0, (1.15 - r) / 0.3))
}

// Posição no mapa, de 0 a 100, em volta do seu abrigo (no centro).
export function lugar(rnd, i, n) {
  const ang = ((i + rnd() * 0.6) / n) * 2 * Math.PI
  const raio = 24 + rnd() * 18
  return { x: Math.round(50 + Math.cos(ang) * raio), y: Math.round(50 + Math.sin(ang) * raio * 0.8) }
}

// Acampamentos de NPC para o mapa. a: o abrigo de quem joga, ataque: a força dele agora.
export function gerarNpcs(rnd, central, ataque, estoque, sucata, primeiro) {
  const nomes = [...NOMES]
  return DIFICULDADES.map((dif, i) => ({
    id: primeiro + i,
    nome: nomes.splice(Math.floor(rnd() * nomes.length), 1)[0],
    central: Math.max(1, central + Math.round((dif - 1) * 3)),
    defesa: Math.round(ataque * dif * (0.9 + rnd() * 0.2)),
    estoque: Object.fromEntries(RECURSOS_SAQUE.map((k) => [k, Math.round((k === 'sucata' ? sucata : estoque) * dif * (0.3 + rnd() * 0.4))])),
    ...lugar(rnd, i, DIFICULDADES.length),
  }))
}
