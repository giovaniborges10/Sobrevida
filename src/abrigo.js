// Abrigo: construções, recursos, trabalhadores e pesquisas. Só regras, sem nada de tela.
// A sucata é a mesma da luta (e.sucata). Os outros recursos ficam em e.abrigo.rec.
import jogo from '../dados/jogo.json' with { type: 'json' }
import { pot } from './itens.js'

export const ABRIGO = 5 // abre depois da fase 1-5
export const CENTRAL = 'Central de Comando'
export const CENTRAL_MAX = 20
export const RECURSOS = { comida: 'Comida', agua: 'Água', remedios: 'Remédios', combustivel: 'Combustível', energia: 'Energia', pecas: 'Peças' }
const CHAVE = { Comida: 'comida', Água: 'agua', Sucata: 'sucata', Remédios: 'remedios', Combustível: 'combustivel', Energia: 'energia', Peças: 'pecas' }
// Rádio e Ponto de Troca (social) e a Oficina (já aberta pela luta) ficam de fora por enquanto.
const NESTA_VERSAO = [CENTRAL, 'Horta', 'Cisterna', 'Ferro-velho', 'Alojamento', 'Depósito', 'Muros', 'Enfermaria', 'Canil e Gatil', 'Torre de Vigia', 'Destilaria', 'Gerador', 'Campo de Treino', 'Armadilhas', 'Laboratório', 'Fábrica']
export const CONSTRUCOES = new Map(jogo.construcoes.filter((c) => NESTA_VERSAO.includes(c.name)).map((c) => [c.name, {
  nome: c.name, cat: c.cat, abre: c.unlock, res: CHAVE[c.res] ?? '', prod: c.prod, minutos: c.time, funcao: c.worker,
  custo: Object.fromEntries(Object.entries(c.cost).map(([k, v]) => [CHAVE[k], v])),
}]))
export const GASTO = { Destilaria: ['comida', 10], Gerador: ['combustivel', 10], Fábrica: ['energia', 10] } // por nível, por hora
export const TRABALHO = (c) => !!c.res || c.cat === 'Defesa' || c.nome === 'Campo de Treino' // onde um trabalhador faz diferença
export const CONSUMO = 1 // de comida e de água, por sobrevivente, por hora
export const CURATIVO = 10 // remédios gastos para um ferido voltar logo

export const PESQUISAS = {
  armas: { nome: 'Armas improvisadas', ganho: { ATQ: 2 }, texto: (n) => `+${2 * n}% de ataque` },
  medicina: { nome: 'Medicina de campo', ganho: { VID: 2 }, texto: (n) => `+${2 * n}% de vida` },
  blindagem: { nome: 'Blindagem caseira', ganho: { DEF: 2 }, texto: (n) => `+${2 * n}% de defesa` },
  reciclagem: { nome: 'Reciclagem', ganho: { sucata: 3 }, texto: (n) => `+${3 * n}% de sucata` },
}
export const custoPesquisa = (n) => ({ energia: Math.round(30 * pot(1.4, n)), remedios: Math.round(20 * pot(1.4, n)), combustivel: Math.round(10 * pot(1.4, n)) }) // n: nível atual
export const pesquisaMax = (a) => 5 * nivel(a, 'Laboratório')

// ---------- Hordas ----------
export const HORDA = 6 * 3600 // segundos entre hordas
export const HORDA_CENTRAL = 2 // começam quando a Central chega a este nível, junto com os Muros
export const DEFESA = { Muros: 50, 'Torre de Vigia': 60, Armadilhas: 90 } // por nível, antes do crescimento
export const PERDA_MAX = 0.4 // do estoque, com a defesa zerada
export const defesaBase = (nome, n) => (n ? DEFESA[nome] * n * pot(1.3, n - 1) : 0)
// A força cresce com a Central: quem sobe a Central sem cuidar das defesas sofre.
export const forcaHorda = (a) => { const c = nivel(a, CENTRAL); const k = c - HORDA_CENTRAL; return (50 + 10 * k + k * k) * c * pot(1.3, c - 1) }
export const protegido = (a) => Math.min(0.5, 0.1 + 0.02 * nivel(a, 'Depósito')) // parte do estoque que a horda não leva
export const hordasAtivas = (a) => nivel(a, CENTRAL) >= HORDA_CENTRAL

export const FILA = 3 // obras pagas esperando a vez
export const novoAbrigo = () => ({ nv: { [CENTRAL]: 1 }, rec: { comida: 150, agua: 150, remedios: 0, combustivel: 0, energia: 0, pecas: 0 }, obras: [], trab: {}, pesq: {}, relogio: 0, horda: HORDA, ultima: null })
export const nivel = (a, nome) => a.nv[nome] ?? 0
// Nível depois das obras já na fila.
export const nivelFuturo = (a, nome) => nivel(a, nome) + a.obras.filter((o) => o.nome === nome).length
// n: nível que vai ter. A parte em sucata cresce menos por nível (1,3×) que os outros recursos (1,6×): a sucata da luta cresce devagar.
export const custoObra = (nome, n) => Object.fromEntries(Object.entries(CONSTRUCOES.get(nome).custo).map(([k, v]) => [k, Math.round(v * pot(k === 'sucata' ? 1.3 : 1.6, n - 1))]))
export const tempoObra = (nome, n) => Math.round(CONSTRUCOES.get(nome).minutos * 60 * pot(1.5, n - 1))
export const estoqueMax = (a) => Math.round(500 * pot(1.6, nivel(a, 'Depósito')))
export const vagasExtras = (a) => 4 * nivel(a, 'Alojamento')
export const canilExtra = (a) => 3 * nivel(a, 'Canil e Gatil')
export const moral = (a) => (a.rec.comida > 0 && a.rec.agua > 0 ? 1.1 : 0.7)
export const comFome = (a) => moral(a) < 1
export const xpReservas = (a) => 0.05 * nivel(a, 'Campo de Treino')

// Até onde dá para subir: a Central limita as outras, e cada uma abre num nível da Central.
export function podeSubir(a, nome) {
  const c = CONSTRUCOES.get(nome)
  const n = nivelFuturo(a, nome) + 1
  if (nome === CENTRAL) return n <= CENTRAL_MAX
  return nivelFuturo(a, CENTRAL) >= c.abre && n <= nivelFuturo(a, CENTRAL)
}
export const temRecursos = (a, sucata, custo) => Object.entries(custo).every(([k, v]) => (k === 'sucata' ? sucata : a.rec[k]) >= v)

// Bônus de quem trabalha: Qualidade, dobrada se a função combina com a construção.
export const bonusTrabalho = (qualidade, papel, c) => (qualidade / 100) * (papel === c.funcao ? 2 : 1)
// Produção por hora sem moral nem trabalhador.
export const producaoBase = (nome, n) => (n ? CONSTRUCOES.get(nome).prod * n * pot(1.15, n - 1) : 0)
