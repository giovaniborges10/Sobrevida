import test from 'node:test'
import assert from 'node:assert/strict'
import * as M from '../src/motor.js'
import * as P from '../src/partida.js'
import { atender, apelidoValido } from '../src/servidor.js'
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
  const pedido = { versao, op: 'salvar', rev: linha.rev, passos: P.PASSOS_MAX, acoes: [[10, 'resgatar'], [10, 'resgatar'], [50, 'melhorar', 'ATQ'], [90000, 'equiparMelhores']] }
  assert.deepEqual(publicado(pedido, linha, T + 3 * HORA), atender(pedido, linha, T + 3 * HORA))
})

test('ranking: partida importada fica marcada, e cada gravação leva recorde e poder', () => {
  const comeco = atender({ versao, op: 'importar', estado: estado() }, null, T)
  assert.deepEqual([comeco.importada, comeco.pontos.recorde, comeco.pontos.poder > 0], [false, 1, true]) // começo do jogo: entra
  for (const muda of [(e) => { e.recorde = e.fase = 11 }, (e) => { e.grupo[0].raridade = 'raro'; e.grupo[0].nivel = 21 }, (e) => { e.grupo[0].raridade = 'epico' }, (e) => { e.melhorias.ATQ = 31 }]) {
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
