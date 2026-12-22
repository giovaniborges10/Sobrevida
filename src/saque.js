// Saques entre abrigos: regras puras, sem estado. O motor guarda as cargas, os alvos e o registro em e.saque.
import * as A from './abrigo.js'

import { batalhar } from './pvp.js'

export const SAQUE_CENTRAL = 3 // abre com a Central neste nível
export const CARGAS = 3 // saques guardados
export const RECARGA = 8 * 3600 // segundos para ganhar mais um
export const RENOVA = 8 * 3600 // o mapa troca os acampamentos
export const ESCUDO = 8 * 3600 // quem foi saqueado fica protegido (jogadores; controlado pelo servidor)
export const LEVA_MAX = 0.2 // parte do estoque desprotegido que um saque leva
export const NPCS = 5
export const REGISTRO = 15
// Expedição: a equipe anda até o alvo, luta e volta. O mapa é o estado, com o seu abrigo no centro:
// a ida vai de 5 min (vizinho) a 1 h (outra ponta), pela distância no mapa (0 a 100), e quanto mais longe, mais saque.
// Quem desmaia na luta é carregado e deixa a volta mais lenta.
export const ATRASO_DESMAIO = 0.5 // cada desmaiado deixa a volta 50% mais longa
export const PERTO = 10, LONGE = 46 // distância no mapa do alvo mais perto e do mais longe
export const IDA_PERTO = 5 * 60, IDA_LONGE = 60 * 60
export const BONUS_LONGE = 1.5 // o mais longe rende até +150%
// O mapa é mais largo que alto: na vertical, 0,8 unidade vale 1 de caminho.
export const distancia = (alvo) => Math.hypot(alvo.x - 50, (alvo.y - 50) / 0.8)
const longe = (alvo) => Math.min(1, Math.max(0, (distancia(alvo) - PERTO) / (LONGE - PERTO)))
export const tempoIda = (alvo) => Math.round(IDA_PERTO + (IDA_LONGE - IDA_PERTO) * longe(alvo))
export const fatorDistancia = (alvo) => 1 + BONUS_LONGE * longe(alvo)
export const tempoVolta = (alvo, desmaiados) => Math.round(tempoIda(alvo) * (1 + ATRASO_DESMAIO * desmaiados))
// As peças da Fábrica ficam de fora: acampamentos dariam peças demais e saque não leva.
export const RECURSOS_SAQUE = ['sucata', ...Object.keys(A.RECURSOS).filter((k) => k !== 'pecas')]

const NOMES = ['Bando do Viaduto', 'Posto Abandonado', 'Gangue da Feira', 'Acampamento do Rio', 'Galpão dos Corvos', 'Seita do Farol', 'Clube de Tiro', 'Oficina dos Ratos', 'Escola Ocupada', 'Mercado Fortificado', 'Turma do Ferro', 'Igreja Murada', 'Garagem 13', 'Fazenda Cercada', 'Hotel Sem Luz']
// Cidades do estado (inventadas): os alvos de fora da sua cidade levam o nome do lugar.
const CIDADES = ['Vila Seca', 'Serra Alta', 'Pedra Branca', 'Rio Turvo', 'Campo Raso', 'Santa Cinza', 'Vale do Corvo', 'Ponte Quebrada', 'Morro Frio', 'Lagoa Escura']
export const DIFICULDADES = [0.55, 0.75, 0.9, 1.05, 1.25] // de fácil a quase impossível

export const saqueAberto = (a) => A.nivel(a, A.CENTRAL) >= SAQUE_CENTRAL
export const novoSaque = () => ({ cargas: CARGAS, recarga: RECARGA, renova: 0, tempo: 0, seq: 0, alvos: [], registro: [], exp: null, ultima: null })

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

// Posição no mapa, de 0 a 100, em volta do seu abrigo (no centro). faixa: de 0 (perto) a 1 (longe); sem ela, sorteia.
export function lugar(rnd, i, n, faixa = rnd()) {
  const ang = ((i + rnd() * 0.6) / n) * 2 * Math.PI
  const raio = PERTO + (LONGE - PERTO) * Math.min(1, Math.max(0, faixa))
  return { x: Math.round(50 + Math.cos(ang) * raio), y: Math.round(50 + Math.sin(ang) * raio * 0.8) }
}

// Acampamentos de NPC para o mapa. a: o abrigo de quem joga, ataque: a força dele agora.
// Quem defende um acampamento: saqueadores e as estruturas (portão e, nos mais fortes, uma torre).
// ref: a soma dos lutadores da sua melhor equipe; dif: a dificuldade. Somando tudo, a defesa fica perto de dif vezes a sua equipe.
export const BANDIDOS = [2, 3, 3, 4, 5]
export const FORCA_NPC = 1.2 // calibrado para a dificuldade 1 ser uma luta parelha contra a melhor equipe
const NOMES_BANDIDO = ['Saqueador', 'Atiradora', 'Brutamontes', 'Batedor', 'Caçadora', 'Vigia']
export function defensores(ref, difBase, i, rnd) {
  const torre = difBase >= 0.9
  const dif = difBase * FORCA_NPC
  const n = BANDIDOS[i] ?? 3
  const lut = (nome, raridade, vid, atq, extra = {}) => ({ nome, raridade, vid: Math.max(1, Math.round(vid)), atq: Math.max(1, Math.round(atq)), def: Math.round(ref.def), vel: Math.round(ref.vel), crt: Math.round(ref.crt), alvos: 1, ...extra })
  const vidB = (torre ? 0.6 : 0.68) * dif * ref.vid, atqB = (torre ? 0.72 : 0.92) * dif * ref.atq
  const lista = []
  for (let k = 0; k < n; k++) {
    const peso = 0.8 + rnd() * 0.4
    lista.push(lut(NOMES_BANDIDO[k % NOMES_BANDIDO.length], 'bandido', (vidB / n) * peso, (atqB / n) * peso))
  }
  lista.push(lut('Portão', 'portao', 0.32 * dif * ref.vid, 0.08 * dif * ref.atq, { vel: 60, crt: 0, def: Math.round(ref.def * 1.5) }))
  if (torre) lista.push(lut('Torre', 'torre', 0.08 * dif * ref.vid, 0.2 * dif * ref.atq, { alvos: 2, crt: 0 }))
  return lista
}

// A luta de uma expedição sai toda da semente: primeiro a sorte do dia (os defensores de 30% mais fracos a 30% mais fortes),
// depois os golpes. O servidor, o save e a tela que mostra a luta chegam na mesma coisa.
export const SORTE = 0.3
export function lutaDaExpedicao(a, d, semente) {
  const rnd = sorteio(semente)
  const f = 1 - SORTE + 2 * SORTE * rnd()
  const fortes = d.map((l) => ({ ...l, vid: Math.max(1, Math.round(l.vid * f)), atq: Math.max(1, Math.round(l.atq * f)) }))
  return { d: fortes, ...batalhar(a, fortes, rnd) }
}

// Cada mapa tem alvos perto e longe: as faixas de distância são embaralhadas entre as dificuldades.
export function gerarNpcs(rnd, central, ref, estoque, sucata, primeiro) {
  const nomes = [...NOMES], cidades = [...CIDADES]
  const faixas = DIFICULDADES.map((_, i) => i / (DIFICULDADES.length - 1))
  for (let i = faixas.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [faixas[i], faixas[j]] = [faixas[j], faixas[i]] }
  return DIFICULDADES.map((dif, i) => {
    const onde = lugar(rnd, i, DIFICULDADES.length, faixas[i] + (rnd() - 0.5) * 0.15)
    const mais = fatorDistancia(onde)
    return {
      id: primeiro + i,
      nome: nomes.splice(Math.floor(rnd() * nomes.length), 1)[0] + (faixas[i] > 0.2 ? `, ${cidades.splice(Math.floor(rnd() * cidades.length), 1)[0]}` : ''),
      central: Math.max(1, central + Math.round((dif - 1) * 3)),
      forcas: defensores(ref, dif * (0.9 + rnd() * 0.2), i, rnd),
      estoque: Object.fromEntries(RECURSOS_SAQUE.map((k) => [k, Math.round((k === 'sucata' ? sucata : estoque) * dif * mais * (0.3 + rnd() * 0.4))])),
      ...onde,
    }
  })
}
