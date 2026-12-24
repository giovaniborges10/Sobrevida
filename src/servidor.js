// Regras do servidor, sem banco nem rede. A função supabase/functions/jogo chama isto com a hora do servidor.
import * as M from './motor.js'
import * as P from './partida.js'
import { RARIDADES } from './itens.js'
import * as A from './abrigo.js'
import * as S from './saque.js'
import * as PS from './passe.js'

const MS = M.PASSO * 1000
const FOLGA = 5000 // diferença tolerada entre os relógios
const erro = (status, motivo) => ({ status, corpo: { erro: motivo } })
const abrir = (linha, agora) => ({
  status: 200, linha,
  corpo: { rev: linha.rev, estado: linha.estado, acoes: linha.acoes, passos: linha.passos, fora: Math.max(0, (agora - linha.marco_em - linha.passos * MS) / 1000) },
})
const nova = (e, antiga, agora, importada) => ({ ...abrir({ rev: (antiga?.rev ?? 0) + 1, estado: M.serializar(e), acoes: [], passos: 0, marco_em: agora }, agora), pontos: pontos(e), importada })

// Quem joga sem conta e depois cria uma leva a partida junto. Se ela ainda é do começo do jogo (os primeiros minutos),
// vale como as outras. Depois disso o servidor não tem como conferir: ela fica marcada como importada, fora dos rankings
// e sem nada que passe recursos para outros jogadores (Mercado, doações, saques e chefão do clã).
// Tudo conta, não só o recorde: um save editado no navegador pode ter recorde 1 e sucata sem fim.
const ATE_RARO = RARIDADES.get('raro').i
const ateRaro = (x) => RARIDADES.get(x.raridade).i <= ATE_RARO
export const importacaoLimpa = (e) => e.recorde <= 10 && Object.values(e.melhorias).every((n) => n <= 30) &&
  e.grupo.every((h) => h.nivel <= 20 && ateRaro(h) && Object.values(h.equip).every(ateRaro) && (!h.pet || ateRaro(h.pet))) &&
  e.sucata <= 5000 && e.mochila.length <= 20 && e.mochila.every(ateRaro) && e.pets.length <= 2 && e.pets.every(ateRaro) &&
  e.baus.length <= 5 && e.baus.every((b) => b.r !== 'lendario') && Object.values(e.abrigo.nv).every((n) => n <= 2)

// O que o ranking ordena. Poder: soma da equipe.
// Central e defesa: o que o mapa de saques mostra deste abrigo para os outros.
export const pontos = (e) => ({ recorde: e.recorde, poder: Math.round(M.poderDaEquipe(e)), central: A.nivel(e.abrigo, A.CENTRAL), defesa: Math.round(M.defesaSaque(e)) })

// Apelido público: 3 a 16 letras, números, espaço, ponto, hífen ou sublinhado, começando por letra ou número.
const PROIBIDOS = ['admin', 'moderador', 'suporte', 'sobrevida', 'anthropic', 'claude', 'porra', 'caralho', 'buceta', 'puta', 'viado', 'merda', 'cuzao', 'fdp', 'nazi', 'hitler']
const semAcento = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export function apelidoValido(texto) {
  if (typeof texto !== 'string') return null
  const s = texto.normalize('NFC').trim().replace(/\s+/g, ' ')
  if (s.length < 3 || s.length > 16 || !/^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u.test(s)) return null
  const limpo = semAcento(s).replace(/[^a-z0-9]/g, '')
  return PROIBIDOS.some((p) => limpo.includes(p)) ? null : s
}

// VIP que a partida guardada conhece: a última ação "vip" depois do começo de fase, ou o do estado.
function vipDaPartida(linha) {
  for (let i = linha.acoes.length - 1; i >= 0; i--) if (linha.acoes[i][1] === 'vip') return !!linha.acoes[i][2]
  return JSON.parse(linha.estado).vip === 1
}
export const AUSENCIA_MIN = 60 // segundos: menos que isso não conta como jogo fechado

// Evento global que a partida guardada conhece, no último passo dela: [evento, passos que faltam], ou null.
function globalDaPartida(linha) {
  for (let i = linha.acoes.length - 1; i >= 0; i--) {
    const a = linha.acoes[i]
    if (a[1] !== 'global') continue
    const resta = a[2] === null ? 0 : a[3] - (linha.passos - a[0])
    return resta > 0 ? [a[2], resta] : null
  }
  const g = JSON.parse(linha.estado).global
  const resta = g ? g[1] - linha.passos : 0
  return resta > 0 ? [g[0], resta] : null
}
const FOLGA_GLOBAL = Math.round(120 / M.PASSO) // diferença de até 2 min no prazo não muda nada
// O evento global que a partida deve ter: global é { k, inicio, fim } (ms) ou null. desde: a hora real do último passo
// da partida (o tempo fora vem depois dele). Vale do último passo até o fim, se já começou.
export function globalQuerido(global, desde, agora) {
  if (!global || !(global.inicio <= agora) || !(global.fim > desde) || !Object.hasOwn(M.EVENTOS, global.k)) return null
  const passos = Math.min(M.GLOBAL_MAX, Math.round((global.fim - Math.max(desde, global.inicio)) / 1000 / M.PASSO))
  return passos > 0 ? [global.k, passos] : null
}
const mesmoGlobal = (a, b) => (!a && !b) || (!!a && !!b && a[0] === b[0] && Math.abs(a[1] - b[1]) <= FOLGA_GLOBAL)

// linha: o que está no banco, ou null. vip: se a conta tem VIP agora. global: o evento global ligado, ou null.
// Devolve { status, corpo } e, quando algo muda, a nova linha.
export function atender(p, linha, agora, vip = false, global = null) {
  if (p?.versao !== P.VERSAO) return erro(426, 'versao')

  if (p.op === 'novo' || p.op === 'importar') {
    if (linha && p.substituir !== true) return erro(409, 'existe')
    if (p.op === 'novo') return M.INICIAIS.some((s) => s.name === p.inicial) ? nova(M.novaPartida(p.inicial), linha, agora, false) : erro(400, 'inicial')
    const e = M.restaurar(p.estado)
    if (!e) return erro(400, 'save')
    e.sementes = M.novasSementes()
    return nova(e, linha, agora, !importacaoLimpa(e))
  }

  if (!linha) return p.op === 'abrir' ? { status: 200, corpo: { vazio: true } } : erro(404, 'vazio')
  // Quem fica fora mais que o limite só recebe o limite, mesmo trocando a hora do computador.
  linha = { ...linha, marco_em: Math.max(linha.marco_em, agora - linha.passos * MS - M.LIMITE_FORA * 1000) }
  if (p.op === 'abrir') {
    // Ao abrir, o servidor marca na partida o VIP (se mudou) e o tempo com o jogo fechado, que rende menos.
    const r = abrir({ ...linha, rev: linha.rev + 1 }, agora)
    const extra = []
    if (vipDaPartida(linha) !== vip) extra.push([linha.passos, 'vip', vip])
    const quer = globalQuerido(global, agora - r.corpo.fora * 1000, agora)
    if (!mesmoGlobal(globalDaPartida(linha), quer)) extra.push([linha.passos, 'global', quer?.[0] ?? null, quer?.[1] ?? 0])
    if (r.corpo.fora >= AUSENCIA_MIN) extra.push([linha.passos, 'ausente', Math.round(r.corpo.fora / M.PASSO), vip ? M.RENDE_FORA_VIP : M.RENDE_FORA])
    if (extra.length) r.linha.acoes = r.corpo.acoes = [...linha.acoes, ...extra]
    return r
  }
  if (p.op !== 'salvar') return erro(400, 'op')

  const { acoes, passos } = p
  if (p.rev !== linha.rev) {
    // a partida mudou porque alguém saqueou o abrigo: o jogo só precisa recarregar
    let k = 0
    while (k < linha.acoes.length && linha.acoes[linha.acoes.length - 1 - k][1] === 'sofrerSaque') k++
    return erro(409, p.rev < linha.rev && linha.rev - p.rev <= k ? 'saque' : 'rev')
  }
  if (!Array.isArray(acoes) || acoes.some((a) => Array.isArray(a) && P.DO_SERVIDOR.has(a[1])) || acoes.length > P.ACOES_MAX || !Number.isInteger(passos) || passos < linha.passos || passos - linha.passos > P.PASSOS_MAX) return erro(400, 'pedido')
  if (acoes.length && !(acoes[0]?.[0] >= linha.passos)) return erro(400, 'acoes')
  if (passos * MS > agora - linha.marco_em + FOLGA) return erro(400, 'tempo')

  const s = P.refazer(M.restaurar(JSON.parse(linha.estado)), [...linha.acoes, ...acoes], passos)
  if (!s) return erro(400, 'acoes')
  const rev = linha.rev + 1
  return {
    status: 200,
    corpo: { rev, marco: s.marco.passos, resumo: P.resumo(s.marco.estado) },
    pontos: pontos(s.e),
    linha: { rev, estado: s.marco.estado, acoes: P.pendentes(s), passos: passos - s.marco.passos, marco_em: linha.marco_em + s.marco.passos * MS },
  }
}

// Saque contra outro jogador. atacante e defensor: linhas do banco, com apelido, central, importada e escudo_ate (ms ou null).
// Devolve { status, corpo } e, quando dá certo, as duas linhas novas (o defensor ganha a ação sofrerSaque no fim).
export function saquear(p, atacante, defensor, agora) {
  if (p?.versao !== P.VERSAO) return erro(426, 'versao')
  if (!atacante) return erro(404, 'vazio')
  if (p.rev !== atacante.rev) return erro(409, 'rev')
  if (!atacante.apelido) return erro(403, 'apelido')
  if (atacante.importada) return erro(403, 'importada')
  if (!defensor || defensor.user_id === atacante.user_id || defensor.importada) return erro(404, 'alvo')
  if (defensor.escudo_ate && defensor.escudo_ate > agora) return erro(409, 'escudo')
  const s = P.refazer(M.restaurar(JSON.parse(atacante.estado)), atacante.acoes, atacante.passos)
  const alvo = M.restaurar(JSON.parse(defensor.estado))
  if (!s || !alvo) return erro(400, 'save')
  const central = A.nivel(s.e.abrigo, A.CENTRAL), dele = A.nivel(alvo.abrigo, A.CENTRAL)
  if (dele < S.SAQUE_CENTRAL || Math.abs(dele - central) > 2) return erro(400, 'alvo')
  const r = P.agir(s, 'saquearJogador', { nome: defensor.apelido, defesa: M.defesaSaque(alvo), poder: M.poderDaEquipe(alvo), estoque: M.estoqueExposto(alvo), equipe: M.equipeDeLuta(alvo), forte: M.forteDoAbrigo(alvo) })
  if (!r) return erro(400, 'saque')
  const rev = atacante.rev + 1
  return {
    status: 200,
    corpo: { rev, resultado: r },
    linha: { rev, estado: s.marco.estado, acoes: P.pendentes(s), passos: atacante.passos - s.marco.passos, marco_em: atacante.marco_em + s.marco.passos * MS, ...pontos(s.e) },
    defensor: {
      rev: defensor.rev + 1,
      acoes: [...defensor.acoes, [defensor.passos, 'sofrerSaque', { nome: atacante.apelido, leva: r.leva }]],
      escudo_ate: r.vitoria ? agora + S.ESCUDO * 1000 : defensor.escudo_ate,
    },
  }
}

// Grava na partida uma ação que só o servidor põe. Devolve { status, corpo } e, quando dá certo, a nova linha.
function doServidor(linha, nome, arg, motivo) {
  const s = P.refazer(M.restaurar(JSON.parse(linha.estado)), linha.acoes, linha.passos)
  if (!s) return erro(400, 'save')
  const r = P.agir(s, nome, arg)
  if (!r) return erro(400, motivo)
  const rev = linha.rev + 1
  return {
    status: 200,
    corpo: { rev, resultado: r },
    linha: { rev, estado: s.marco.estado, acoes: P.pendentes(s), passos: linha.passos - s.marco.passos, marco_em: linha.marco_em + s.marco.passos * MS, ...pontos(s.e) },
  }
}

// Contas secundárias: quem cria contas só para passar sucata e itens para a principal precisa esperar e jogar um pouco
// antes de negociar ou doar. criada: quando a conta foi criada (ms); central: nível da Central de Comando.
export const CONTA_NOVA_DIAS = 3
export const podeNegociar = (criada, central, agora) => agora - criada >= CONTA_NOVA_DIAS * 24 * 3600e3 && central >= S.SAQUE_CENTRAL

// ---------- Troca entre jogadores ----------
export const TROCA_ANUNCIOS = M.TROCA_ANUNCIOS
// linha: a partida de quem pede; eu: o user_id dele. x: o que o banco sabe:
// { apelido, abertos } ao anunciar (recurso, item ou pet), { anuncio } ao comprar ou retirar, { liquido } ao receber as vendas,
// importada (a partida veio do navegador já avançada) e novata (a conta ainda não pode negociar, veja podeNegociar).
// Devolve { status, corpo } e, quando dá certo, a nova linha (e o líquido do anúncio novo).
export function trocar(p, linha, x, eu) {
  if (p?.versao !== P.VERSAO) return erro(426, 'versao')
  if (!linha) return erro(404, 'vazio')
  if (p.rev !== linha.rev) return erro(409, 'rev')
  // Partida importada não vende nem compra: seria o caminho de um save editado para a conta de outro jogador.
  // Retirar os próprios anúncios e receber o que já vendeu continuam valendo.
  if (x?.importada && ['anunciar', 'anunciarItem', 'anunciarPet', 'comprarAnuncio'].includes(p.op)) return erro(403, 'importada')
  if (x?.novata && ['anunciar', 'anunciarItem', 'anunciarPet', 'comprarAnuncio'].includes(p.op)) return erro(403, 'nova')
  if (p.op === 'anunciar') {
    if (!x?.apelido) return erro(403, 'apelido')
    if (!(x.abertos < M.TROCA_ANUNCIOS)) return erro(409, 'cheio')
    const r = doServidor(linha, 'anunciar', { r: p.r, q: p.q, preco: p.preco }, 'anuncio')
    return r.status === 200 ? { ...r, liquido: M.liquidoDaTroca(p.preco) } : r
  }
  if (p.op === 'anunciarItem' || p.op === 'anunciarPet') {
    if (!x?.apelido) return erro(403, 'apelido')
    if (!(x.abertos < M.TROCA_ANUNCIOS)) return erro(409, 'cheio')
    const r = doServidor(linha, p.op, { id: p.id, preco: p.preco }, 'anuncio')
    return r.status === 200 ? { ...r, liquido: M.liquidoDaTroca(p.preco) } : r
  }
  if (p.op === 'comprarAnuncio' || p.op === 'retirarAnuncio') {
    const a = x?.anuncio
    if (!a || a.estado !== 'aberto' || (a.vendedor === eu) !== (p.op === 'retirarAnuncio')) return erro(404, 'anuncio')
    const compra = p.op === 'comprarAnuncio'
    if (a.pet) return compra ? doServidor(linha, 'comprarPet', { pet: a.pet, preco: a.preco }, 'compraPet') : doServidor(linha, 'retirarPet', a.pet, 'canil')
    if (a.item) return compra ? doServidor(linha, 'comprarItem', { item: a.item, preco: a.preco }, 'compraItem') : doServidor(linha, 'retirarItem', a.item, 'mochila')
    return doServidor(linha, p.op, { r: a.recurso, q: a.quantidade, ...(compra ? { preco: a.preco } : {}) }, compra ? 'compra' : 'deposito')
  }
  if (p.op === 'receberVendas') return x?.liquido > 0 ? doServidor(linha, 'receberVendas', x.liquido, 'nada') : erro(404, 'nada')
  return erro(400, 'op')
}

// ---------- Clãs ----------
export const DOACOES_DIA = M.DOACOES_DIA
// Doação para outro membro do clã. x: { mesmoCla, hoje, importada, novata } (hoje: doações feitas hoje).
export function doarNoCla(p, linha, x) {
  if (p?.versao !== P.VERSAO) return erro(426, 'versao')
  if (!linha) return erro(404, 'vazio')
  if (p.rev !== linha.rev) return erro(409, 'rev')
  if (x?.importada) return erro(403, 'importada')
  if (x?.novata) return erro(403, 'nova')
  if (!x?.mesmoCla) return erro(404, 'membro')
  if (!(x.hoje < M.DOACOES_DIA)) return erro(429, 'limite')
  return doServidor(linha, 'doar', { r: p.r, q: p.q }, 'doacao')
}
// Recebe as doações pendentes que couberem no Depósito, na ordem. Devolve também os ids recebidos.
export function receberDoacoes(p, linha, pendentes) {
  if (p?.versao !== P.VERSAO) return erro(426, 'versao')
  if (!linha) return erro(404, 'vazio')
  if (p.rev !== linha.rev) return erro(409, 'rev')
  const s = P.refazer(M.restaurar(JSON.parse(linha.estado)), linha.acoes, linha.passos)
  if (!s) return erro(400, 'save')
  const ids = [], recebido = {}
  for (const d of pendentes ?? []) {
    const r = P.agir(s, 'receberDoacao', { r: d.recurso, q: d.quantidade })
    if (r) { ids.push(d.id); recebido[r.r] = (recebido[r.r] ?? 0) + r.q }
  }
  if (!ids.length) return erro(409, 'deposito')
  const rev = linha.rev + 1
  return {
    status: 200, ids,
    corpo: { rev, recebido },
    linha: { rev, estado: s.marco.estado, acoes: P.pendentes(s), passos: linha.passos - s.marco.passos, marco_em: linha.marco_em + s.marco.passos * MS, ...pontos(s.e) },
  }
}
// Chefão do clã: a vida é 4 vezes a soma do poder dos membros quando ele aparece; cada golpe tira o poder de quem bate.
export const PREMIO_CHEFE_CLA = { bau: 'epico' }
export const nomeValidoDeCla = (n) => (typeof n === 'string' && /^[\p{L}\p{N} ]{3,20}$/u.test(n.trim()) ? n.trim().replace(/\s+/g, ' ') : null)
// Mensagem do chat com os palavrões trocados por asteriscos. Vale a palavra que começa com um deles, depois de tirar
// acentos, trocar números parecidos com letras (p0rr4) e juntar letras repetidas (puuuta): "computador" passa.
const PALAVROES = ['porra', 'caralho', 'buceta', 'puta', 'viado', 'merda', 'cuzao', 'fdp', 'arrombad', 'desgracad', 'vagabund', 'otario', 'babaca', 'piranha', 'nazi', 'hitler']
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's' }
const raizDa = (palavra) => semAcento(palavra).replace(/[0134578@$]/g, (c) => LEET[c]).replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1')
const PALAVROES_RAIZ = PALAVROES.map(raizDa)
const SO_INTEIRAS = new Set(['cu', 'vsf', 'pqp', 'krl', 'tnc', 'fdp']) // curtas demais para valer como começo de palavra (cuidado)
const feia = (p) => { const r = raizDa(p); return SO_INTEIRAS.has(r) || PALAVROES_RAIZ.some((x) => r.startsWith(x)) }
export const censurar = (t) => t.replace(/[^\s]+/gu, (p) => (feia(p) ? '*'.repeat([...p].length) : p))
export const mensagemValida = (t) => (typeof t === 'string' && t.trim().length >= 1 && t.trim().length <= 200 ? censurar(t.trim()) : null)

// ---------- Passe de temporada ----------
export const momentoDoPasse = PS.momento

// Ranking semanal: semana corrente (a 0 começou com a temporada 1 do passe), quando acaba e o prêmio de cada posição.
export const SEMANA_MS = 7 * PS.DIA_MS
export const semanaDe = (agora) => Math.floor((agora - PS.EPOCA) / SEMANA_MS)
export const fimDaSemana = (agora) => PS.EPOCA + (semanaDe(agora) + 1) * SEMANA_MS
export const premioDaPosicao = (pos) => (!pos || pos > 50 ? null : pos <= 3 ? { bau: 'lendario' } : pos <= 10 ? { bau: 'epico' } : { bau: 'raro' })
// O prêmio da semana passada entra na partida como os do passe.
export function pegarPremioSemanal(p, linha, premio) {
  if (p?.versao !== P.VERSAO) return erro(426, 'versao')
  if (!linha) return erro(404, 'vazio')
  if (p.rev !== linha.rev) return erro(409, 'rev')
  if (!premio) return erro(403, 'posicao')
  const s = P.refazer(M.restaurar(JSON.parse(linha.estado)), linha.acoes, linha.passos)
  if (!s) return erro(400, 'save')
  const r = P.agir(s, 'premio', premio)
  if (!r) return erro(400, 'premio')
  const rev = linha.rev + 1
  return {
    status: 200,
    corpo: { rev, premio: r },
    linha: { rev, estado: s.marco.estado, acoes: P.pendentes(s), passos: linha.passos - s.marco.passos, marco_em: linha.marco_em + s.marco.passos * MS, ...pontos(s.e) },
  }
}

// Presente da administração: o prêmio n vezes (1 a 10), como os do passe.
export const EVENTOS = M.EVENTOS
export const presenteValido = M.presenteValido
export function pegarPresente(p, linha, premio, n) {
  if (p?.versao !== P.VERSAO) return erro(426, 'versao')
  if (!linha) return erro(404, 'vazio')
  if (p.rev !== linha.rev) return erro(409, 'rev')
  if (!M.presenteValido(premio) || !Number.isInteger(n) || n < 1 || n > 10) return erro(400, 'presente')
  const s = P.refazer(M.restaurar(JSON.parse(linha.estado)), linha.acoes, linha.passos)
  if (!s) return erro(400, 'save')
  const ganhos = []
  for (let i = 0; i < n; i++) { const r = P.agir(s, 'premio', premio); if (!r) return erro(400, 'presente'); ganhos.push(r) }
  const rev = linha.rev + 1
  return {
    status: 200,
    corpo: { rev, ganhos },
    linha: { rev, estado: s.marco.estado, acoes: P.pendentes(s), passos: linha.passos - s.marco.passos, marco_em: linha.marco_em + s.marco.passos * MS, ...pontos(s.e) },
  }
}
// Apelido que a administração dá a quem tinha um apelido proibido: o mesmo que aparece para quem ainda não escolheu.
export const apelidoNeutro = (user_id) => `Sobrevivente ${user_id.replace(/-/g, '').slice(0, 4).toUpperCase()}`

// Prêmio do dia numa trilha. linha: a partida no banco; pegos: { gratis, vip } em bits, desta temporada.
// Devolve { status, corpo } e, quando dá certo, a nova linha, a temporada e o bit do dia.
export function pegarPremio(p, linha, agora, vip, pegos) {
  if (p?.versao !== P.VERSAO) return erro(426, 'versao')
  if (!linha) return erro(404, 'vazio')
  if (p.rev !== linha.rev) return erro(409, 'rev')
  if (!PS.TRILHAS.includes(p.trilha)) return erro(400, 'trilha')
  if (p.trilha === 'vip' && !vip) return erro(403, 'vip')
  const { temporada, dia } = PS.momento(agora)
  if (PS.pegou(pegos?.[p.trilha] ?? 0, dia)) return erro(409, 'pegou')
  const s = P.refazer(M.restaurar(JSON.parse(linha.estado)), linha.acoes, linha.passos)
  if (!s) return erro(400, 'save')
  const r = P.agir(s, 'premio', PS.PREMIOS[dia][p.trilha])
  if (!r) return erro(400, 'premio')
  const rev = linha.rev + 1
  return {
    status: 200, temporada, bit: 2 ** dia,
    corpo: { rev, premio: r, temporada, dia },
    linha: { rev, estado: s.marco.estado, acoes: P.pendentes(s), passos: linha.passos - s.marco.passos, marco_em: linha.marco_em + s.marco.passos * MS, ...pontos(s.e) },
  }
}
