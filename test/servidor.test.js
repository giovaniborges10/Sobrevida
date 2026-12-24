import test from 'node:test'
import assert from 'node:assert/strict'
import * as M from '../src/motor.js'
import * as P from '../src/partida.js'
import { atender, apelidoValido, saquear, pegarPremio, trocar, pegarPremioSemanal, premioDaPosicao, semanaDe, fimDaSemana, doarNoCla, receberDoacoes, nomeValidoDeCla, mensagemValida, pegarPresente, apelidoNeutro, podeNegociar, censurar } from '../src/servidor.js'
import * as PS from '../src/passe.js'
import * as A from '../src/abrigo.js'
import * as S from '../src/saque.js'
import * as I from '../src/itens.js'
import * as Pt from '../src/pets.js'
import { atender as publicado } from '../supabase/functions/jogo/regras.gen.js'

const versao = P.VERSAO
const T = 1.8e12
const HORA = 3600e3
const estado = (s = 1) => JSON.parse(M.serializar(Object.assign(M.novoJogo('Xande', { luta: s, item: s, grupo: s }), { resgates: 6, sucata: 5000 })))
const criar = (agora = T) => atender({ versao, op: 'importar', estado: estado() }, null, agora).linha
const abrir = (r) => P.refazer(M.restaurar(JSON.parse(r.corpo.estado)), r.corpo.acoes, r.corpo.passos)

test('conta nova começa vazia, recebe o jogo local e não é sobrescrita sem querer', () => {
  assert.deepEqual(atender({ versao, op: 'abrir' }, null, T).corpo, { vazio: true })
  const linha = criar()
  assert.equal(JSON.parse(linha.estado).sucata, 5000)
  assert.notDeepEqual(JSON.parse(linha.estado).sementes, estado().sementes) // quem sorteia é o servidor
  assert.equal(atender({ versao, op: 'novo', inicial: 'Xande' }, linha, T).status, 409)
  assert.equal(atender({ versao, op: 'novo', inicial: 'Xande', substituir: true }, linha, T).linha.rev, linha.rev + 1)
  assert.equal(atender({ versao, op: 'novo', inicial: 'Yasmin' }, null, T).status, 400)
  for (const e of [null, 'x', {}, { ...estado(), sucata: -1 }]) assert.equal(atender({ versao, op: 'importar', estado: e }, null, T).status, 400)
})

test('ganho fora usa a hora do servidor e para em 8 horas', () => {
  const linha = criar()
  assert.equal(atender({ versao, op: 'abrir' }, linha, T + 2 * HORA).corpo.fora, 7200)
  assert.equal(atender({ versao, op: 'abrir' }, linha, T + 50 * HORA).corpo.fora, 8 * 3600)
  assert.equal(atender({ versao, op: 'abrir' }, linha, T - HORA).corpo.fora, 0)
})

test('ao abrir, o servidor marca o VIP e o tempo fechado; o navegador não pode marcar', () => {
  const linha = criar()
  const fechado = atender({ versao, op: 'abrir' }, linha, T + 2 * HORA)
  assert.deepEqual(fechado.corpo.acoes.at(-1), [0, 'ausente', 7200 / M.PASSO, M.RENDE_FORA])
  assert.deepEqual(abrir(fechado).e.ausente, [7200 / M.PASSO, M.RENDE_FORA])
  const vip = atender({ versao, op: 'abrir' }, linha, T + 2 * HORA, true)
  assert.deepEqual(vip.corpo.acoes.map((a) => a[1]), ['vip', 'ausente'])
  assert.equal(vip.corpo.acoes[1][3], M.RENDE_FORA_VIP)
  assert.equal(abrir(vip).e.vip, 1)
  assert.equal(atender({ versao, op: 'abrir' }, linha, T + 30e3).corpo.acoes.length, 0) // menos de um minuto: nada
  const r = atender({ versao, op: 'abrir' }, linha, T)
  for (const a of [[0, 'vip', true], [0, 'ausente', 10, 1]]) assert.equal(atender({ versao, op: 'salvar', rev: r.linha.rev, acoes: [a], passos: 0 }, r.linha, T).status, 400)
})

test('8 horas fora, enviadas em partes, terminam iguais no navegador e no servidor', () => {
  let agora = T + 9 * HORA
  let r = atender({ versao, op: 'abrir' }, criar(), agora)
  let { linha } = r
  const p = abrir(r)
  P.andar(p, Math.round(r.corpo.fora / M.PASSO))
  let base = 0
  for (let ate = 0; ate < p.passos;) {
    ate = Math.min(p.passos, base + P.PASSOS_MAX)
    agora += 800
    const s = atender({ versao, op: 'salvar', rev: linha.rev, acoes: [], passos: ate - base }, linha, agora)
    assert.equal(s.status, 200)
    base += s.corpo.marco
    assert.equal(s.corpo.resumo, p.marcos.get(base))
    linha = JSON.parse(JSON.stringify(s.linha))
  }
  r = atender({ versao, op: 'abrir' }, linha, agora)
  assert.ok(r.corpo.fora < 4, `sobraram ${r.corpo.fora} s`)
  assert.equal(M.serializar(abrir(r).e), M.serializar(p.e))
})

test('servidor recusa tempo adiantado, save de outro aparelho e pedidos estranhos', () => {
  const linha = criar()
  const salvar = (x, agora = T + 60e3) => atender({ versao, op: 'salvar', rev: linha.rev, acoes: [], passos: 1200, ...x }, linha, agora)
  assert.equal(salvar({}).status, 200)
  assert.equal(salvar({ passos: 12000 }).corpo.erro, 'tempo')
  assert.equal(salvar({ passos: P.PASSOS_MAX + 1 }, T + 8 * HORA).status, 400)
  assert.equal(salvar({ rev: 99 }).status, 409)
  assert.equal(salvar({ versao: 0 }).status, 426)
  for (const x of [{ passos: -1 }, { passos: 1.5 }, { passos: '9' }, { acoes: {} }, { acoes: [null] }, { acoes: [[0, 'ganhar']] }, { op: 'x' }]) assert.equal(salvar(x).status, 400, JSON.stringify(x))
  assert.equal(atender(null, linha, T).status, 426)
})

test('repetir pedidos não cria tempo extra', () => {
  let linha = criar()
  let total = 0
  for (let i = 1; i <= 200; i++) {
    const agora = T + i * 1000
    const passos = linha.passos + 400 // tenta andar 20 s a cada 1 s
    const r = atender({ versao, op: 'salvar', rev: linha.rev, acoes: [], passos }, linha, agora)
    if (r.status === 200) { total += 400; linha = r.linha }
  }
  assert.ok(total * M.PASSO <= 205, `${total * M.PASSO} s em 200 s`)
})

test('a função publicada tem as mesmas regras do jogo (senão, rode npm run servidor)', () => {
  const linha = criar()
  const pedido = { versao, op: 'salvar', rev: linha.rev, passos: P.PASSOS_MAX, acoes: [[10, 'resgatar'], [10, 'resgatar'], [50, 'recuo', 'todos'], [90000, 'equiparMelhores']] }
  assert.deepEqual(publicado(pedido, linha, T + 3 * HORA), atender(pedido, linha, T + 3 * HORA))
})

test('ranking: partida importada fica marcada, e cada gravação leva recorde e poder', () => {
  const comeco = atender({ versao, op: 'importar', estado: estado() }, null, T)
  assert.deepEqual([comeco.importada, comeco.pontos.recorde, comeco.pontos.poder > 0], [false, 1, true]) // começo do jogo: entra
  for (const muda of [(e) => { e.recorde = e.fase = 11 }, (e) => { e.grupo[0].raridade = 'raro'; e.grupo[0].nivel = 21 }, (e) => { e.grupo[0].raridade = 'epico' }, (e) => { e.melhorias.ATQ = 31 },
    // recorde 1 não basta: um save editado no navegador pode trazer sucata, baús ou prédios que o começo do jogo não dá
    (e) => { e.sucata = 1e12 }, (e) => { e.baus = [{ id: e.prox++, r: 'lendario', nv: 1 }] }, (e) => { e.abrigo.nv[A.CENTRAL] = 3 },
    (e) => { e.baus = Array.from({ length: 6 }, () => ({ id: e.prox++, r: 'comum', nv: 1 })) }]) {
    const e = estado()
    muda(e)
    assert.equal(atender({ versao, op: 'importar', estado: e }, null, T).importada, true)
  }
  const imp = comeco
  const nova = atender({ versao, op: 'novo', inicial: 'Xande', substituir: true }, imp.linha, T)
  assert.equal(nova.importada, false)
  const salvo = atender({ versao, op: 'salvar', rev: nova.linha.rev, acoes: [], passos: 20 * 60 * 10 }, nova.linha, T + 11 * 60e3)
  assert.equal(salvo.status, 200)
  assert.ok(salvo.pontos.recorde > 1 && salvo.importada === undefined) // gravar não muda a marca
})

test('apelido: tamanho, caracteres e palavras proibidas', () => {
  assert.equal(apelidoValido('  Zé   do Taco '), 'Zé do Taco')
  for (const ok of ['Neguinho_42', 'ana.b', 'Ção-3']) assert.equal(apelidoValido(ok), ok)
  for (const ruim of [null, 12, 'ab', 'x'.repeat(17), '_comeco', 'a<b>c', 'emoji😀', 'Admin', 'P.U.T.A', 'sobreVIDA br']) assert.equal(apelidoValido(ruim), null, String(ruim))
})

test('saque entre jogadores: o atacante leva parte do exposto, o defensor perde ao abrir e fica protegido', () => {
  const abrigo = (s, extra, semEquipe = false) => {
    const e = M.novoJogo('Xande', { luta: s, item: s, grupo: s })
    if (semEquipe) { e.equipe = []; e.local = 'abrigo' }
    e.recorde = 30
    Object.assign(e.abrigo.nv, { [A.CENTRAL]: 4 }, extra)
    e.sucata = 10000
    e.abrigo.rec.comida = 400
    return atender({ versao, op: 'importar', estado: JSON.parse(M.serializar(e)) }, null, T).linha
  }
  const atk = { ...abrigo(1), user_id: 'a', apelido: 'Atacante', escudo_ate: null }
  const def = { ...abrigo(2, {}, true), user_id: 'd', apelido: 'Defensor', escudo_ate: null }
  const pedido = { versao, op: 'saquear', rev: atk.rev }
  assert.equal(saquear({ ...pedido, rev: 9 }, atk, def, T).status, 409)
  assert.equal(saquear(pedido, { ...atk, apelido: null }, def, T).corpo.erro, 'apelido')
  assert.equal(saquear(pedido, atk, { ...def, escudo_ate: T + 1 }, T).corpo.erro, 'escudo')
  assert.equal(saquear(pedido, atk, atk, T).corpo.erro, 'alvo')
  assert.equal(saquear(pedido, { ...atk, importada: true }, def, T).corpo.erro, 'importada') // save que o servidor não conferiu não ataca
  assert.equal(saquear(pedido, atk, { ...def, importada: true }, T).corpo.erro, 'alvo') // nem é atacado
  assert.equal(saquear(pedido, atk, { ...abrigo(3, { [A.CENTRAL]: 9 }), user_id: 'x', apelido: 'Longe' }, T).corpo.erro, 'alvo')
  const r = saquear(pedido, atk, def, T)
  assert.equal(r.status, 200)
  assert.ok(r.corpo.resultado.vitoria, 'abrigo sem equipe cai')
  const luta = r.corpo.resultado.luta
  assert.equal(luta.a.length, 1)
  assert.deepEqual(luta.d.map((l) => l.nome), ['Portão'])
  assert.ok(luta.golpes.length > 0)
  assert.equal(JSON.parse(r.linha.estado).saque?.registro?.[0]?.luta, undefined, 'a luta não fica no save')
  // o mesmo atacante contra uma equipe igual à dele mais o portão perde, e volta ferido
  const igual = saquear(pedido, atk, { ...atk, user_id: 'i', apelido: 'Igual' }, T)
  assert.equal(igual.status, 200)
  assert.equal(igual.corpo.resultado.vitoria, false)
  assert.equal(igual.corpo.resultado.luta.d.length, 2)
  assert.equal(r.defensor.escudo_ate, T + S.ESCUDO * 1000)
  const depois = P.refazer(M.restaurar(JSON.parse(r.linha.estado)), r.linha.acoes, r.linha.passos).e
  assert.equal(depois.sucata, 10000 + r.corpo.resultado.valores.sucata)
  assert.equal(depois.saque.cargas, S.CARGAS - 1)
  const d = P.refazer(M.restaurar(JSON.parse(def.estado)), r.defensor.acoes, def.passos).e
  assert.equal(d.saque.registro[0].tipo, 'sofrido')
  assert.ok(d.sucata < 10000 && d.sucata > 10000 * (1 - S.LEVA_MAX))
  // o jogador não pode mandar ações que só o servidor põe
  assert.equal(atender({ versao, op: 'salvar', rev: atk.rev, acoes: [[0, 'sofrerSaque', { nome: 'x', leva: 0 }]], passos: 10 }, atk, T + 60e3).status, 400)
  assert.equal(atender({ versao, op: 'salvar', rev: atk.rev, acoes: [[0, 'saquearJogador', {}]], passos: 10 }, atk, T + 60e3).status, 400)
})

test('quem foi saqueado com o jogo aberto recebe "saque" e só recarrega', () => {
  const linha = criar()
  const saqueada = { ...linha, rev: linha.rev + 1, acoes: [...linha.acoes, [linha.passos, 'sofrerSaque', { nome: 'x', leva: 0.1 }]] }
  assert.equal(atender({ versao, op: 'salvar', rev: linha.rev, acoes: [], passos: 10 }, saqueada, T + 60e3).corpo.erro, 'saque')
  assert.equal(atender({ versao, op: 'salvar', rev: linha.rev, acoes: [], passos: 10 }, { ...linha, rev: linha.rev + 1 }, T + 60e3).corpo.erro, 'rev')
})

test('passe: o prêmio do dia entra na partida pelo servidor, uma vez por trilha, e a VIP só com VIP', () => {
  const agora = PS.EPOCA + 4 * PS.DIA_MS + HORA // temporada 1, dia 5 (índice 4)
  assert.deepEqual(PS.momento(agora).temporada, 1)
  assert.equal(PS.momento(agora).dia, 4)
  assert.equal(PS.momento(PS.EPOCA + 31 * PS.DIA_MS).temporada, 2)
  const linha = { ...criar(agora), marco_em: agora }
  const antes = abrir(atender({ versao, op: 'abrir', rev: linha.rev }, linha, agora)).e.baus.length
  const r = pegarPremio({ versao, rev: linha.rev, trilha: 'gratis' }, linha, agora, false, { gratis: 0, vip: 0 })
  assert.equal(r.status, 200)
  assert.equal(r.bit, 16)
  assert.equal(r.temporada, 1)
  const s = P.refazer(M.restaurar(JSON.parse(r.linha.estado)), r.linha.acoes, r.linha.passos)
  assert.deepEqual(r.corpo.premio, { bau: 'incomum' })
  assert.equal(s.e.baus.length, antes + 1)
  assert.equal(pegarPremio({ versao, rev: linha.rev, trilha: 'gratis' }, linha, agora, false, { gratis: 16, vip: 0 }).status, 409)
  assert.equal(pegarPremio({ versao, rev: linha.rev, trilha: 'vip' }, linha, agora, false, { gratis: 0, vip: 0 }).status, 403)
  const v = pegarPremio({ versao, rev: linha.rev, trilha: 'vip' }, linha, agora, true, { gratis: 16, vip: 0 })
  assert.equal(v.status, 200)
  assert.equal(v.corpo.premio.bau, 'epico')
  // o navegador não pode mandar o prêmio por conta própria
  const salvo = atender({ versao, op: 'salvar', rev: linha.rev, acoes: [[linha.passos, 'premio', PS.PREMIOS[0].vip]], passos: linha.passos }, linha, agora)
  assert.equal(salvo.status, 400)
  // prêmio que não existe no passe nem nos presentes é recusado pelo motor
  const e = M.novoJogo('Xande', { luta: 1, item: 1, grupo: 1 })
  assert.equal(M.premiar(e, { bau: 'reliquia' }), null)
  assert.equal(M.premiar(e, { gente: 'reliquia' }), null)
  assert.equal(M.premiar(e, { bau: 'raro', pet: 2 }), null)
  assert.equal(M.premiar(e, { sucata: 999 }), null)
  assert.deepEqual(M.premiar(e, { gente: 'raro' }).gente !== undefined, true)
})

test('troca entre jogadores: anunciar tira o recurso, comprar paga, retirar devolve, receber dá a sucata menos a taxa', () => {
  const e = Object.assign(M.novoJogo('Xande', { luta: 1, item: 1, grupo: 1 }), { sucata: 5000, recorde: A.ABRIGO + 1 })
  const max = A.estoqueMax(e.abrigo)
  e.abrigo.rec.comida = max
  const linha = atender({ versao, op: 'importar', estado: JSON.parse(M.serializar(e)) }, null, T).linha
  const partida = (r) => P.refazer(M.restaurar(JSON.parse(r.linha.estado)), r.linha.acoes, r.linha.passos).e
  const [min, teto] = M.faixaDaTroca(e, 'comida', 100)
  const pede = (x) => ({ versao, rev: linha.rev, ...x })
  const anuncio = { op: 'anunciar', r: 'comida', q: 100, preco: min }
  assert.equal(trocar(pede(anuncio), linha, { apelido: null, abertos: 0 }, 'eu').status, 403) // sem apelido
  assert.equal(trocar(pede(anuncio), linha, { apelido: 'Eu', abertos: M.TROCA_ANUNCIOS }, 'eu').corpo.erro, 'cheio')
  assert.equal(trocar(pede(anuncio), linha, { apelido: 'Eu', abertos: 0, importada: true }, 'eu').corpo.erro, 'importada')
  assert.equal(trocar(pede(anuncio), linha, { apelido: 'Eu', abertos: 0, novata: true }, 'eu').corpo.erro, 'nova') // conta nova não vende
  for (const errado of [{ preco: min - 1 }, { preco: teto + 1 }, { q: M.TROCA_MIN - 1 }, { q: max + 1 }, { r: 'sucata' }, { q: 10.5 }])
    assert.equal(trocar(pede({ ...anuncio, ...errado }), linha, { apelido: 'Eu', abertos: 0 }, 'eu').status, 400, JSON.stringify(errado))
  const a = trocar(pede(anuncio), linha, { apelido: 'Eu', abertos: 2 }, 'eu')
  assert.equal(a.status, 200)
  assert.equal(a.liquido, min - Math.ceil(min * M.TROCA_TAXA))
  assert.equal(partida(a).abrigo.rec.comida, max - 100)
  assert.equal(a.linha.rev, linha.rev + 1)
  // o navegador não pode anunciar nem comprar por conta própria
  assert.equal(atender({ versao, op: 'salvar', rev: linha.rev, acoes: [[linha.passos, 'anunciar', { r: 'comida', q: 100, preco: min }]], passos: linha.passos }, linha, T).status, 400)
  const dele = { id: 7, vendedor: 'outro', recurso: 'agua', quantidade: 50, preco: 300, estado: 'aberto' }
  assert.equal(trocar(pede({ op: 'comprarAnuncio', id: 7 }), linha, { anuncio: dele, importada: true }, 'eu').corpo.erro, 'importada')
  assert.equal(trocar(pede({ op: 'retirarAnuncio', id: 7 }), linha, { anuncio: { ...dele, vendedor: 'eu' }, importada: true }, 'eu').status, 200) // o que é dele volta
  assert.equal(trocar(pede({ op: 'comprarAnuncio', id: 7 }), linha, { anuncio: dele, novata: true }, 'eu').corpo.erro, 'nova') // nem compra
  assert.equal(trocar(pede({ op: 'retirarAnuncio', id: 7 }), linha, { anuncio: { ...dele, vendedor: 'eu' }, novata: true }, 'eu').status, 200)
  const c = trocar(pede({ op: 'comprarAnuncio', id: 7 }), linha, { anuncio: dele }, 'eu')
  assert.equal(c.status, 200)
  assert.equal(partida(c).sucata, 5000 - 300)
  assert.equal(partida(c).abrigo.rec.agua, e.abrigo.rec.agua + 50)
  assert.equal(trocar(pede({ op: 'comprarAnuncio', id: 7 }), linha, { anuncio: { ...dele, estado: 'vendido' } }, 'eu').status, 404)
  assert.equal(trocar(pede({ op: 'comprarAnuncio', id: 7 }), linha, { anuncio: { ...dele, vendedor: 'eu' } }, 'eu').status, 404) // o próprio anúncio
  assert.equal(trocar(pede({ op: 'comprarAnuncio', id: 7 }), linha, { anuncio: { ...dele, preco: 9999 } }, 'eu').corpo.erro, 'compra') // sem sucata
  assert.equal(trocar(pede({ op: 'retirarAnuncio', id: 7 }), linha, { anuncio: dele }, 'eu').status, 404) // anúncio de outro
  assert.equal(trocar(pede({ op: 'retirarAnuncio', id: 7 }), linha, { anuncio: { ...dele, vendedor: 'eu', recurso: 'comida' } }, 'eu').corpo.erro, 'deposito') // Depósito cheio
  const t = trocar(pede({ op: 'retirarAnuncio', id: 7 }), linha, { anuncio: { ...dele, vendedor: 'eu' } }, 'eu')
  assert.equal(partida(t).abrigo.rec.agua, e.abrigo.rec.agua + 50)
  assert.equal(trocar(pede({ op: 'receberVendas' }), linha, { liquido: 0 }, 'eu').status, 404)
  assert.equal(partida(trocar(pede({ op: 'receberVendas' }), linha, { liquido: 270 }, 'eu')).sucata, 5270)
  assert.equal(trocar({ versao, rev: linha.rev - 1, op: 'receberVendas' }, linha, { liquido: 270 }, 'eu').status, 409)
})

test('troca de itens: anunciar tira da mochila, comprar põe com id novo, e o item precisa caber e servir', () => {
  const e = Object.assign(M.novoJogo('Xande', { luta: 1, item: 1, grupo: 1 }), { sucata: 5000, recorde: A.ABRIGO + 1 })
  const it = I.criarItem(e.prox++, 3, () => 0.4)
  e.mochila.push(it)
  const linha = atender({ versao, op: 'importar', estado: JSON.parse(M.serializar(e)) }, null, T).linha
  const partida = (r) => P.refazer(M.restaurar(JSON.parse(r.linha.estado)), r.linha.acoes, r.linha.passos).e
  const [min, max] = M.faixaDoItem(it)
  const pede = (x) => ({ versao, rev: linha.rev, ...x })
  const quem = { apelido: 'Eu', abertos: 0 }
  for (const errado of [{ id: 999 }, { preco: min - 1 }, { preco: max + 1 }, { id: String(it.id) }])
    assert.equal(trocar(pede({ op: 'anunciarItem', id: it.id, preco: min, ...errado }), linha, quem, 'eu').status, 400, JSON.stringify(errado))
  assert.equal(trocar(pede({ op: 'anunciarItem', id: it.id, preco: min }), linha, { ...quem, abertos: M.TROCA_ANUNCIOS }, 'eu').corpo.erro, 'cheio')
  const a = trocar(pede({ op: 'anunciarItem', id: it.id, preco: min }), linha, quem, 'eu')
  assert.equal(a.status, 200)
  assert.equal(partida(a).mochila.some((x) => x.id === it.id), false)
  assert.deepEqual(a.corpo.resultado.item, it)
  const dele = { id: 9, vendedor: 'outro', recurso: null, item: { ...it, id: 77 }, quantidade: 1, preco: 400, estado: 'aberto' }
  const c = trocar(pede({ op: 'comprarAnuncio', id: 9 }), linha, { anuncio: dele }, 'eu')
  assert.equal(c.status, 200)
  const comprado = partida(c).mochila.at(-1)
  assert.equal(partida(c).sucata, 5000 - 400)
  assert.equal(comprado.nome, it.nome)
  assert.notEqual(comprado.id, 77) // id novo, da partida de quem compra
  assert.equal(trocar(pede({ op: 'comprarAnuncio', id: 9 }), linha, { anuncio: { ...dele, item: { ...it, nv: e.recorde + 1 } } }, 'eu').corpo.erro, 'compraItem') // acima do recorde
  assert.equal(trocar(pede({ op: 'comprarAnuncio', id: 9 }), linha, { anuncio: { ...dele, item: { ...it, nome: 'Inventado' } } }, 'eu').corpo.erro, 'compraItem')
  assert.equal(trocar(pede({ op: 'comprarAnuncio', id: 9 }), linha, { anuncio: { ...dele, item: { ...it, extra: 1 } } }, 'eu').corpo.erro, 'compraItem')
  const t = trocar(pede({ op: 'retirarAnuncio', id: 9 }), linha, { anuncio: { ...dele, vendedor: 'eu' } }, 'eu')
  assert.equal(t.status, 200)
  assert.equal(partida(t).mochila.length, e.mochila.length + 1)
  // o navegador não pode pôr a ação sozinho
  assert.equal(atender({ versao, op: 'salvar', rev: linha.rev, acoes: [[linha.passos, 'comprarItem', { item: it, preco: 1 }]], passos: linha.passos }, linha, T).status, 400)
})

test('troca de pets: anunciar tira do canil, comprar põe com id novo, e precisa de lugar no canil', () => {
  const e = Object.assign(M.novoJogo('Xande', { luta: 1, item: 1, grupo: 1 }), { sucata: 50000, recorde: Math.max(A.ABRIGO, M.OFICINA) + 1 })
  const pet = Pt.criarPet(e.prox++, () => 0.6)
  e.pets.push(pet)
  const linha = atender({ versao, op: 'importar', estado: JSON.parse(M.serializar(e)) }, null, T).linha
  const partida = (r) => P.refazer(M.restaurar(JSON.parse(r.linha.estado)), r.linha.acoes, r.linha.passos).e
  const [min, max] = M.faixaDoPet(e, pet)
  const pede = (x) => ({ versao, rev: linha.rev, ...x })
  const quem = { apelido: 'Eu', abertos: 0 }
  for (const errado of [{ id: 999 }, { preco: min - 1 }, { preco: max + 1 }])
    assert.equal(trocar(pede({ op: 'anunciarPet', id: pet.id, preco: min, ...errado }), linha, quem, 'eu').status, 400, JSON.stringify(errado))
  const a = trocar(pede({ op: 'anunciarPet', id: pet.id, preco: min }), linha, quem, 'eu')
  assert.equal(a.status, 200)
  assert.equal(partida(a).pets.length, 0)
  assert.deepEqual(a.corpo.resultado.pet, pet)
  const dele = { id: 9, vendedor: 'outro', recurso: null, item: null, pet: { ...pet, id: 77, nv: 4 }, quantidade: 1, preco: 400, estado: 'aberto' }
  const c = trocar(pede({ op: 'comprarAnuncio', id: 9 }), linha, { anuncio: dele }, 'eu')
  assert.equal(c.status, 200)
  const comprado = partida(c).pets.at(-1)
  assert.equal(partida(c).sucata, 50000 - 400)
  assert.equal(comprado.nv, 4) // chega treinado como estava
  assert.notEqual(comprado.id, 77)
  assert.equal(trocar(pede({ op: 'comprarAnuncio', id: 9 }), linha, { anuncio: { ...dele, pet: { ...pet, nome: 'Inventado' } } }, 'eu').corpo.erro, 'compraPet')
  assert.equal(trocar(pede({ op: 'comprarAnuncio', id: 9 }), linha, { anuncio: { ...dele, pet: { ...pet, nv: 99 } } }, 'eu').corpo.erro, 'compraPet')
  assert.equal(trocar(pede({ op: 'retirarAnuncio', id: 9 }), linha, { anuncio: { ...dele, vendedor: 'eu' } }, 'eu').status, 200)
  assert.equal(atender({ versao, op: 'salvar', rev: linha.rev, acoes: [[linha.passos, 'comprarPet', { pet, preco: 1 }]], passos: linha.passos }, linha, T).status, 400)
})

test('ranking semanal: semanas a partir da temporada 1, prêmio pela posição e entrega na partida', () => {
  assert.equal(semanaDe(PS.EPOCA), 0)
  assert.equal(semanaDe(PS.EPOCA + 7 * PS.DIA_MS - 1), 0)
  assert.equal(semanaDe(PS.EPOCA + 7 * PS.DIA_MS), 1)
  assert.equal(fimDaSemana(PS.EPOCA + HORA), PS.EPOCA + 7 * PS.DIA_MS)
  assert.deepEqual([1, 3, 4, 10, 11, 50, 51, null].map((p) => premioDaPosicao(p)?.bau ?? null), ['lendario', 'lendario', 'epico', 'epico', 'raro', 'raro', null, null])
  const agora = PS.EPOCA + 8 * PS.DIA_MS
  const linha = { ...criar(agora), marco_em: agora }
  const antes = abrir(atender({ versao, op: 'abrir', rev: linha.rev }, linha, agora)).e.baus.length
  const r = pegarPremioSemanal({ versao, rev: linha.rev }, linha, premioDaPosicao(2))
  assert.equal(r.status, 200)
  const s = P.refazer(M.restaurar(JSON.parse(r.linha.estado)), r.linha.acoes, r.linha.passos)
  assert.equal(s.e.baus.length, antes + 1)
  assert.equal(s.e.baus.at(-1).r, 'lendario')
  assert.equal(pegarPremioSemanal({ versao, rev: linha.rev }, linha, null).status, 403)
  assert.equal(pegarPremioSemanal({ versao, rev: linha.rev + 1 }, linha, premioDaPosicao(2)).status, 409)
})

test('clãs: doar tira o recurso só para alguém do clã e com limite por dia; receber põe o que cabe no Depósito', () => {
  const e = Object.assign(M.novoJogo('Xande', { luta: 1, item: 1, grupo: 1 }), { recorde: A.ABRIGO + 1 })
  e.abrigo.rec.agua = 1000
  const linha = atender({ versao, op: 'importar', estado: JSON.parse(M.serializar(e)) }, null, T).linha
  const partida = (r) => P.refazer(M.restaurar(JSON.parse(r.linha.estado)), r.linha.acoes, r.linha.passos).e
  const pede = (x) => ({ versao, rev: linha.rev, ...x })
  assert.equal(doarNoCla(pede({ r: 'agua', q: 100 }), linha, { mesmoCla: false, hoje: 0 }).status, 404)
  assert.equal(doarNoCla(pede({ r: 'agua', q: 100 }), linha, { mesmoCla: true, hoje: M.DOACOES_DIA }).status, 429)
  assert.equal(doarNoCla(pede({ r: 'agua', q: 100 }), linha, { mesmoCla: true, hoje: 0, importada: true }).corpo.erro, 'importada')
  assert.equal(doarNoCla(pede({ r: 'agua', q: 100 }), linha, { mesmoCla: true, hoje: 0, novata: true }).corpo.erro, 'nova')
  for (const errado of [{ q: 5 }, { q: 2000 }, { r: 'sucata' }, { q: M.DOACAO_MAX + 1 }]) assert.equal(doarNoCla(pede({ r: 'agua', q: 100, ...errado }), linha, { mesmoCla: true, hoje: 0 }).status, 400, JSON.stringify(errado))
  const d = doarNoCla(pede({ r: 'agua', q: 100 }), linha, { mesmoCla: true, hoje: 0 })
  assert.equal(d.status, 200)
  assert.equal(partida(d).abrigo.rec.agua, 900)
  // o navegador não pode doar nem receber por conta própria
  assert.notEqual(atender({ versao, op: 'salvar', rev: linha.rev, acoes: [[linha.passos, 'receberDoacao', { r: 'agua', q: 100 }]], passos: linha.passos }, linha, T).status, 200)
  const max = A.estoqueMax(e.abrigo)
  const r = receberDoacoes(pede({}), linha, [{ id: 7, recurso: 'comida', quantidade: 100 }, { id: 8, recurso: 'agua', quantidade: max }, { id: 9, recurso: 'pecas', quantidade: 50 }])
  assert.equal(r.status, 200)
  assert.deepEqual(r.ids, [7, 9]) // a água não cabe: fica pendente
  assert.equal(partida(r).abrigo.rec.pecas, e.abrigo.rec.pecas + 50)
  assert.equal(receberDoacoes(pede({}), linha, [{ id: 8, recurso: 'agua', quantidade: max }]).status, 409)
  assert.equal(nomeValidoDeCla('  Os  Vivos '), 'Os Vivos')
  assert.equal(nomeValidoDeCla('<b>'), null)
  assert.equal(mensagemValida(' oi '), 'oi')
  assert.equal(mensagemValida('x'.repeat(201)), null)
})

test('evento global: o servidor põe na partida ao abrir, vale no lugar do da semana e acaba no prazo', () => {
  const linha = criar()
  const ev = { k: 'xp', inicio: T, fim: T + 3 * HORA }
  const r = atender({ versao, op: 'abrir' }, linha, T + 30e3, false, ev)
  assert.deepEqual(r.corpo.acoes.at(-1), [0, 'global', 'xp', Math.round(3 * HORA / 1000 / M.PASSO)]) // vale desde a última gravação
  const p = abrir(r)
  assert.equal(M.eventoAtivo(p.e).k, 'xp')
  assert.equal(M.eventoAtivo(p.e).global, true)
  // reabrir com o mesmo evento não muda nada; desligado, o servidor tira
  assert.equal(atender({ versao, op: 'abrir' }, r.linha, T + 40e3, false, ev).corpo.acoes.length, r.corpo.acoes.length)
  assert.deepEqual(atender({ versao, op: 'abrir' }, r.linha, T + 40e3, false, null).corpo.acoes.at(-1), [0, 'global', null, 0])
  // marcado para depois: ainda não entra
  assert.equal(atender({ versao, op: 'abrir' }, linha, T + 30e3, false, { k: 'xp', inicio: T + HORA, fim: T + 2 * HORA }).corpo.acoes.length, 0)
  // com o jogo fechado, vale desde a última gravação, se já tinha começado
  const fora = atender({ versao, op: 'abrir' }, linha, T + 2 * HORA, false, { k: 'sucata', inicio: T + HORA, fim: T + 3 * HORA })
  assert.deepEqual(fora.corpo.acoes.find((a) => a[1] === 'global'), [0, 'global', 'sucata', Math.round(2 * HORA / 1000 / M.PASSO)])
  // acaba sozinho quando os passos passam
  P.andar(p, p.passos + Math.round(3 * HORA / 1000 / M.PASSO))
  assert.equal(p.e.global, null)
  assert.equal(M.eventoAtivo(p.e)?.global, undefined)
  // o navegador não pode ligar
  assert.equal(atender({ versao, op: 'salvar', rev: r.linha.rev, acoes: [[0, 'global', 'xp', 100]], passos: 0 }, r.linha, T + 40e3).status, 400)
  assert.equal(M.definirGlobal(p.e, 'inventado', 10), false)
})

test('presentes da administração: entram na partida n vezes, e só prêmios conhecidos', () => {
  const linha = criar()
  const r = pegarPresente({ versao, rev: linha.rev }, linha, { bau: 'epico' }, 3)
  assert.equal(r.status, 200)
  assert.deepEqual(r.corpo.ganhos, [{ bau: 'epico' }, { bau: 'epico' }, { bau: 'epico' }])
  assert.equal(P.refazer(M.restaurar(JSON.parse(r.linha.estado)), r.linha.acoes, r.linha.passos).e.baus.filter((b) => b.r === 'epico').length, 3)
  assert.equal(pegarPresente({ versao, rev: linha.rev }, linha, { gente: 'lendario' }, 1).corpo.ganhos[0].raridade, 'lendario')
  assert.ok(pegarPresente({ versao, rev: linha.rev }, linha, { sucata: 20 }, 1).corpo.ganhos[0].sucata > 0)
  for (const [premio, n] of [[{ bau: 'reliquia' }, 1], [{ sucata: 101 }, 1], [{ gente: 'comum' }, 1], [{ bau: 'raro' }, 11], [{ bau: 'raro' }, 0], [{ bau: 'raro', extra: 1 }, 1]])
    assert.equal(pegarPresente({ versao, rev: linha.rev }, linha, premio, n).status, 400)
  assert.equal(pegarPresente({ versao, rev: linha.rev + 1 }, linha, { bau: 'raro' }, 1).status, 409)
  assert.equal(apelidoNeutro('ab12cd34-0000-0000-0000-000000000000'), 'Sobrevivente AB12')
})

test('contas secundárias: negociar e doar só com 3 dias de conta e a Central no nível 3', () => {
  const DIA = 24 * HORA
  assert.equal(podeNegociar(T - 3 * DIA, 3, T), true)
  assert.equal(podeNegociar(T - 3 * DIA + 1, 3, T), false) // falta um instante para os 3 dias
  assert.equal(podeNegociar(T - 30 * DIA, 2, T), false) // conta velha, abrigo no começo
})

test('chat: palavrões viram asteriscos, palavras comuns passam', () => {
  assert.equal(mensagemValida('  que merdaaa  '), 'que *******')
  assert.equal(censurar('seu p0rr4 vai no cu'), 'seu ***** vai no **')
  for (const ok of ['meu computador travou', 'cuidado com a horda', 'disputa boa', 'escuta aqui']) assert.equal(censurar(ok), ok)
  assert.equal(mensagemValida('x'.repeat(201)), null)
})
