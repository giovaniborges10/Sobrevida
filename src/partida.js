// Partida que pode ser refeita: guarda cada ação com o passo em que aconteceu.
// O navegador joga e envia as ações; o servidor repete tudo com o mesmo motor e fica com o resultado dele.
import * as M from './motor.js'

// Suba este número a cada mudança nas regras do jogo e publique a função "jogo" junto.
export const VERSAO = 43
export const ACOES_MAX = 2000 // por envio
export const PASSOS_MAX = (2 * 3600) / M.PASSO // por envio, para caber no limite de CPU do servidor

const ACOES = {
  resgatar: (e) => M.resgatar(e),
  escalar: (e, id) => M.escalar(e, id),
  tirar: (e, id) => M.tirar(e, id),
  trocar: (e, sai, entra) => M.trocar(e, sai, entra),
  dispensar: (e, id) => M.dispensar(e, id),
  ascender: (e, id) => M.ascender(e, id),
  equipar: (e, quem, slot, id) => M.equipar(e, M.doGrupo(e, quem), slot, id),
  desequipar: (e, quem, slot) => M.desequipar(e, M.doGrupo(e, quem), slot),
  equiparMelhores: (e) => M.equiparMelhores(e),
  montarMelhorEquipe: (e) => M.montarMelhorEquipe(e),
  desmontar: (e, ids) => M.desmontar(e, Array.isArray(ids) ? ids : []),
  irPara: (e, f) => M.irPara(e, f),
  fabricar: (e, c) => M.fabricar(e, c),
  combinar: (e, ids) => M.combinar(e, ids),
  combinarTodos: (e, r) => M.combinarTodos(e, r),
  refinar: (e, id) => M.refinar(e, id),
  darPet: (e, heroi, pet) => M.darPet(e, heroi, pet),
  tirarPet: (e, heroi) => M.tirarPet(e, heroi),
  treinarPet: (e, id) => M.treinarPet(e, id),
  soltarPet: (e, id) => M.soltarPet(e, id),
  construir: (e, nome) => M.construir(e, nome),
  voltar: (e) => M.voltarAoAbrigo(e),
  sair: (e) => M.sairParaLutar(e),
  recuo: (e, quando) => M.definirRecuo(e, quando),
  tratar: (e, id) => M.tratar(e, id),
  saquearNpc: (e, id) => M.saquearNpc(e, id),
  mercado: (e, i) => M.negociar(e, i),
  loja: (e, k) => M.comprarNaLoja(e, k),
  missao: (e, k) => M.pegarMissao(e, k),
  presenca: (e) => M.pegarPresenca(e),
  evento: (e) => M.pegarEvento(e),
  doar: (e, d) => M.doar(e, d),
  receberDoacao: (e, d) => M.receberDoacao(e, d),
  anunciar: (e, d) => M.anunciar(e, d),
  comprarAnuncio: (e, d) => M.comprarAnuncio(e, d),
  retirarAnuncio: (e, d) => M.retirarAnuncio(e, d),
  receberVendas: (e, v) => M.receberVendas(e, v),
  anunciarItem: (e, d) => M.anunciarItem(e, d),
  comprarItem: (e, d) => M.comprarItem(e, d),
  retirarItem: (e, it) => M.retirarItem(e, it),
  anunciarPet: (e, d) => M.anunciarPet(e, d),
  comprarPet: (e, d) => M.comprarPet(e, d),
  retirarPet: (e, pet) => M.retirarPet(e, pet),
  saquearJogador: (e, d) => M.saquearJogador(e, d),
  sofrerSaque: (e, d) => M.sofrerSaque(e, d),
  trabalhar: (e, nome, id) => M.trabalhar(e, nome, id),
  pesquisar: (e, k) => M.pesquisar(e, k),
  descartar: (e, r) => M.descartarAte(e, r),
  abrirBau: (e, id) => M.abrirBau(e, id),
  abrirBaus: (e, r) => M.abrirBaus(e, r),
  vip: (e, sim) => M.definirVip(e, sim),
  ausente: (e, passos, fator) => M.ausentar(e, passos, fator),
  premio: (e, p) => M.premiar(e, p),
  global: (e, k, passos) => M.definirGlobal(e, k, passos),
}

// Só o servidor põe estas na partida: trazem dados de outro jogador.
export const DO_SERVIDOR = new Set(['saquearJogador', 'sofrerSaque', 'vip', 'ausente', 'global', 'premio', 'anunciar', 'comprarAnuncio', 'retirarAnuncio', 'receberVendas', 'anunciarItem', 'comprarItem', 'retirarItem', 'anunciarPet', 'comprarPet', 'retirarPet', 'doar', 'receberDoacao'])

export function resumo(texto) {
  let a = 0xdeadbeef
  let b = 0x41c6ce57
  for (let i = 0; i < texto.length; i++) {
    const n = texto.charCodeAt(i)
    a = Math.imul(a ^ n, 2654435761)
    b = Math.imul(b ^ n, 1597334677)
  }
  return (a >>> 0).toString(16) + (b >>> 0).toString(16)
}

// marco: último começo de fase. Só ali o estado cabe inteiro no save, sem a luta em andamento.
export function criarPartida(e) {
  const p = { e, passos: 0, acoes: [], marco: null, marcos: new Map() }
  marcar(p)
  return p
}
function marcar(p) {
  const estado = M.serializar(p.e)
  p.marco = { estado, passos: p.passos, acoes: p.acoes.length }
  p.marcos.set(p.passos, resumo(estado))
}

export function andar(p, ate) {
  while (p.passos < ate) {
    const antes = p.e.luta
    M.passo(p.e)
    p.passos++
    if (p.e.luta !== antes) marcar(p)
  }
}

export const pular = (p, segundos) => M.avancar(p.e, segundos, (n) => andar(p, p.passos + n))

// Sem conta não há servidor para conferir, então o histórico não precisa crescer.
export function esquecer(p) {
  p.acoes.length = 0
  p.marco.acoes = 0
  p.marcos.clear()
}

export function agir(p, nome, ...args) {
  if (!Object.hasOwn(ACOES, nome)) return null
  const antes = p.e.luta
  const r = ACOES[nome](p.e, ...args)
  p.acoes.push([p.passos, nome, ...args])
  if (p.e.luta !== antes) marcar(p)
  return r
}

// Refaz a partida a partir de um começo de fase: ações em ordem e depois até o passo pedido. null se a lista não fizer sentido.
export function refazer(e, acoes, ate) {
  const p = criarPartida(e)
  for (const a of acoes) {
    if (!Array.isArray(a) || !Number.isInteger(a[0]) || a[0] < p.passos || a[0] > ate || !Object.hasOwn(ACOES, a[1])) return null
    andar(p, a[0])
    agir(p, ...a.slice(1))
  }
  andar(p, ate)
  return p
}

// Ações que ainda não estão dentro do marco, com os passos contados a partir dele.
export const pendentes = (p) => p.acoes.slice(p.marco.acoes).map(([n, ...a]) => [n - p.marco.passos, ...a])
