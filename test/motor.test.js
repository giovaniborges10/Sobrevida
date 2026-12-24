import test from 'node:test'
import assert from 'node:assert/strict'
import jogo from '../dados/jogo.json' with { type: 'json' }
import * as M from '../src/motor.js'
import * as I from '../src/itens.js'
import { HABILIDADES } from '../src/habilidades.js'
import * as Pt from '../src/pets.js'
import * as A from '../src/abrigo.js'
import * as S from '../src/saque.js'

const sementes = (n) => ({ luta: n, item: n + 1000, grupo: n + 2000 })
const gerador = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
const item = (nome, extra) => ({ id: 900, nome, raridade: I.CATALOGO.get(nome).raridade, q: 50, nv: 1, afixos: [], ...extra })
function comGrupo(nomes, seed = 1) {
  const e = M.novoJogo('Xande', sementes(seed))
  for (const nome of nomes) e.grupo.push({ ...structuredClone(e.grupo[0]), id: e.prox++, nome, raridade: jogo.sobreviventes.find((s) => s.name === nome).rarity })
  return e
}

test('há um inicial por função, e todo sobrevivente e tipo de arma tem regra', () => {
  assert.deepEqual(new Set(M.INICIAIS.map((s) => s.role)), new Set(Object.keys(M.FUNCOES)))
  assert.deepEqual(Object.keys(HABILIDADES).sort(), jogo.sobreviventes.map((s) => s.name).sort())
  assert.deepEqual(Object.keys(I.TIPOS).sort(), jogo.tipos_de_arma.map((t) => t.tipo).sort())
})

test('atributos seguem a fórmula da Wiki', () => {
  const e = M.novoJogo('Luís do TI', sementes(1))
  const h = e.grupo[0]
  h.notas = [50, 50, 50, 50, 50, 50]
  const { VID, ATQ, DEF, VEL, CRT, RES } = M.atributos(e, h)
  // vida e ataque valem 1/50 da Wiki e crescem com o Poder (nível 1, arma inicial e Comum: Poder 1)
  assert.equal(M.poder(e, h), 1)
  assert.deepEqual([VID * M.ESCALA, ATQ * M.ESCALA, DEF, VEL, CRT, RES].map(Math.round), [650, 90, 20, 105, 12, 20])
  // Poder = nível x soma dos níveis dos itens x raridade (1 a 5); vida e ataque com a raiz quarta dele
  h.raridade = 'lendario'
  h.nivel = 4
  h.equip = { cabeca: { id: 1, nome: 'x', raridade: 'comum', q: 50, nv: 2, afixos: [] }, botas: { id: 2, nome: 'y', raridade: 'comum', q: 50, nv: 2, afixos: [] } }
  assert.equal(M.poder(e, h), 4 * 4 * 5)
  assert.equal(M.fatorDoPoder(16), 2)
  assert.equal(Math.round(M.atributos(e, h, {}).ATQ * M.ESCALA), Math.round(90 * M.fatorDoPoder(4 * 1 * 5) * 1.2)) // Lendário: o talento Munição Pesada do Atirador dá +20% de ataque
})

test('todas as habilidades rodam em combate sem quebrar os números', () => {
  for (const s of jogo.sobreviventes) {
    const e = comGrupo([s.name, 'Selene', 'Nina Gambiarra'])
    e.grupo.slice(1).forEach((h) => M.escalar(e, h.id))
    e.fase = 12
    M.avancar(e, 120)
    assert.ok(e.luta.herois.every((p) => Number.isFinite(p.vida)) && Number.isFinite(e.sucata), s.name)
  }
})

test('zumbi que avançou volta para a frente quando alguém revive', () => {
  const e = comGrupo(['Chico Tatuado'])
  M.escalar(e, 2)
  e.recuar = 'todos'
  const l = e.luta
  const [frente, tras] = l.herois
  for (const p of l.herois) p.a.VID = p.vida = 1e9
  frente.caido = true
  for (let i = 0; i < 200; i++) M.passo(e)
  assert.ok(l.zumbis[0].x < frente.x + 55)
  frente.caido = false
  for (const z of l.zumbis) z.vida = 1e9
  for (let i = 0; i < 60; i++) M.passo(e)
  assert.ok(l.zumbis.every((z) => z.x >= frente.x + 54) && tras.x < frente.x)
})

test('os primeiros resgates completam a equipe com funções diferentes', () => {
  for (let seed = 1; seed < 40; seed++) {
    const e = M.novoJogo('Xande', sementes(seed))
    e.resgates = 5
    for (let i = 0; i < 4; i++) assert.ok(M.resgatar(e))
    assert.equal(e.equipe.length, 5)
    assert.equal(e.resgates, 1)
    assert.ok(new Set(M.membros(e).map(M.funcao)).size >= 4)
  }
  assert.equal(M.resgatar(M.novoJogo('Xande')), null)
})

test('equipe: no máximo 5, sem repetir, e nunca vazia', () => {
  const e = comGrupo(['Selene', 'Glênio', 'Zoé', 'Cinza', 'Elis'])
  assert.equal(M.tirar(e, 1), false)
  e.grupo.slice(1).forEach((h) => M.escalar(e, h.id))
  assert.equal(e.equipe.length, 5)
  assert.equal(M.escalar(e, 6), false)
  assert.equal(M.trocar(e, 1, 6), true)
  assert.ok(e.equipe.includes(6) && !e.equipe.includes(1))
  assert.equal(M.dispensar(e, 6), 0)
  assert.ok(M.dispensar(e, 1) > 0)
})

test('de Comum, a ascensão gasta 3 cópias, sobe a raridade e devolve os itens', () => {
  const e = comGrupo(['Xande', 'Xande'])
  e.grupo[0].qualidade = 40
  e.grupo[1].qualidade = 60
  e.grupo[2].equip.botas = item('Tênis de Corrida')
  const h = M.ascender(e, 1)
  assert.deepEqual([h.raridade, h.qualidade, e.grupo.length, e.mochila.length], ['incomum', 65, 1, 1])
  assert.equal(M.ascender(e, 1), null)
})

test('subir de Incomum pede 4 cópias, e de Raro pede 5', () => {
  const e = comGrupo(['Xande', 'Xande'])
  for (const h of e.grupo) h.raridade = 'incomum'
  assert.equal(M.ascender(e, 1), null)
  e.grupo.push({ ...structuredClone(e.grupo[1]), id: e.prox++ })
  assert.equal(M.ascender(e, 1).raridade, 'raro')
  assert.equal(e.grupo.length, 1)
  assert.deepEqual([M.copiasPara({ raridade: 'comum' }), M.copiasPara({ raridade: 'raro' }), M.copiasPara({ raridade: 'epico' })], [3, 5, Infinity])
})

test('equipamento respeita a função, troca com a mochila e aumenta o poder', () => {
  const e = M.novoJogo('Luís do TI', sementes(2))
  const h = e.grupo[0]
  e.mochila = [item('Marreta de Obra', { id: 901 }), item('Kalash 47', { id: 902 }), item('Armadura de Pneus', { id: 903 })]
  assert.equal(M.equipar(e, h, 'arma', 901), false)
  assert.equal(M.equipar(e, h, 'peito', 903), false)
  const antes = M.forca(e, h)
  assert.equal(M.equiparMelhores(e), 1)
  assert.equal(h.equip.arma.nome, 'Kalash 47')
  assert.ok(M.forca(e, h) > antes)
  assert.equal(M.desequipar(e, h, 'arma'), true)
  assert.equal(e.mochila.length, 3)
})

test('itens sorteados são válidos e a mochila não passa do limite', () => {
  const rnd = gerador(9)
  for (let i = 0; i < 3000; i++) {
    const it = I.criarItem(i, 5, rnd, i % 10 === 0 ? 2 : 0)
    assert.ok(it.q >= I.RARIDADES.get(it.raridade).qmin && it.q <= 100)
    assert.equal(I.CATALOGO.get(it.nome).raridade, it.raridade)
    assert.equal(new Set(it.afixos.map(([k]) => k)).size, it.afixos.length)
    assert.ok(Object.keys(M.FUNCOES).some((f) => I.podeUsar(f, it)))
    if (i % 10 === 0) assert.ok(I.RARIDADES.get(it.raridade).i >= 2)
  }
  const e = M.novoJogo('Glênio', sementes(3))
  M.avancar(e, 8 * 3600)
  e.vip = 1
  M.abrirBaus(e)
  assert.ok(e.mochila.length <= M.MOCHILA_MAX && e.mochila.length > 15, e.mochila.length)
  e.descartar = 'reliquia'
  e.mochila = []
  M.avancar(e, 1800)
  e.vip = 1
  M.abrirBaus(e)
  assert.equal(e.mochila.length, 0)
})

test('toda função passa do começo sozinha', () => {
  for (const s of M.INICIAIS) {
    // Um sorteio só depende da sorte; a mediana de 15 mostra se a função está fraca demais.
    const jogos = Array.from({ length: 15 }, (_, i) => M.novaPartida(s.name, sementes((i + 1) * 7919)))
    for (const e of jogos) M.avancar(e, 600)
    const meio = jogos.sort((x, y) => x.recorde - y.recorde)[7]
    assert.ok(meio.recorde >= 4 && meio.grupo[0].nivel > 3 && meio.grupo.length === M.EQUIPE_INICIAL, `${s.name} parou em ${meio.recorde}`)
  }
})

test('escolher a fase: fica nela, não passa do recorde e volta a avançar', () => {
  const e = comGrupo(['Selene', 'Luís do TI'])
  e.grupo.slice(1).forEach((h) => M.escalar(e, h.id))
  e.melhorias = { ATQ: 60, VID: 60, DEF: 60 }
  e.recorde = 6
  assert.equal(M.irPara(e, 7), false)
  assert.equal(M.irPara(e, 2), true)
  M.avancar(e, 1200)
  assert.deepEqual([e.fase, e.recorde], [2, 6])
  M.irPara(e, 0)
  assert.equal(e.fase, 6)
  M.avancar(e, 120)
  assert.ok(e.recorde > 6)
})

test('quem cai fica ferido, a equipe recua, se cura no abrigo e volta sozinha', () => {
  const e = M.novoJogo('Xande', sementes(1))
  e.fase = e.recorde = 2
  M.irPara(e, 0)
  const id = e.equipe[0]
  for (const p of e.luta.herois) p.vida = 0
  M.passo(e)
  assert.deepEqual([e.fase, e.treino, e.quedas, e.local, e.equipe, e.voltam], [1, M.TREINO, 1, 'curando', [], [id]])
  assert.ok(M.carregar(M.salvar(e)), 'save com a equipe no abrigo')
  assert.equal(M.escalar(e, id), false) // ferido não entra na equipe
  segundos(e, M.FERIDO - 2)
  assert.equal(e.local, 'curando')
  segundos(e, 3)
  assert.deepEqual([e.local, e.equipe, e.voltam, e.grupo[0].ferido], ['luta', [id], [], undefined])
  let vitorias = 0
  for (let i = 0; i < 1e5 && e.fase === 1; i++) { const b = e.treino; M.passo(e); if (e.treino !== b) vitorias++ }
  assert.equal(vitorias, M.TREINO)
})

test('luta não tem limite de tempo: continua até a horda morrer', () => {
  const e = M.novoJogo('Chico Tatuado', sementes(1))
  const fase = e.fase
  const l = e.luta
  l.imune = 1e9 // ninguém da equipe apanha
  for (const p of l.herois) { p.a.ATQ = 0; p.a.RES = 100 } // e ninguém mata nem adoece
  for (let i = 0; i < 600 / M.PASSO; i++) M.passo(e)
  assert.equal(e.quedas, 0)
  assert.equal(e.luta, l, 'dez minutos depois ainda é a mesma luta')
  for (const p of l.herois) p.a.ATQ = 1e9
  for (let i = 0; i < 120 / M.PASSO && e.luta === l; i++) M.passo(e)
  assert.notEqual(e.luta, l, 'agora a horda morreu e a luta acabou')
  assert.equal(e.quedas, 0)
})

test('o nível para no máximo da raridade', () => {
  const e = M.novoJogo('Glênio', sementes(3))
  Object.assign(e.grupo[0], { nivel: 39, xp: 1e15 })
  M.avancar(e, 60)
  assert.equal(e.grupo[0].nivel, M.nivelMaximo(e.grupo[0]))
  assert.deepEqual([...['comum', 'incomum', 'raro', 'epico', 'lendario', 'reliquia']].map((r) => M.nivelMaximo({ raridade: r })), [40, 50, 60, 75, 90, 99])
})

test('pet: treina até o 90, com a curva mais suave depois do 10', () => {
  const pet = { nome: 'x', raridade: 'comum', q: 50, nv: 10 }
  const forca = (nv) => Pt.forcaPet({ ...pet, nv })
  assert.ok(Math.abs(forca(90) / forca(10) - 3.4) < 1e-9)
  assert.ok(Math.abs(forca(11) / forca(10) - 1.03) < 1e-9)
  assert.equal(Pt.custoTreino({ ...pet, nv: 11 }, 1), Math.round(Pt.custoTreino({ ...pet, nv: 10 }, 1) * 1.06))
  assert.equal(Pt.NIVEL_MAX, 90)
})

test('save volta igual e recusa lixo', () => {
  const e = comGrupo(['Selene', 'Elis'])
  M.escalar(e, 2)
  M.avancar(e, 1200)
  e.vip = 1
  M.abrirBaus(e)
  M.equiparMelhores(e)
  if (!e.mochila.length) e.mochila.push(I.criarItem(e.prox++, 1, gerador(5))) // um item na mochila, para conferir que nível alto é recusado
  const { estado, fora } = M.carregar(M.salvar(e, 1000), 61000)
  assert.equal(fora, 60)
  assert.equal(M.salvar(estado, 0), M.salvar(e, 0))
  assert.equal(M.carregar(M.salvar(e, 1000), 0).fora, 0) // relógio atrasado não dá prejuízo
  const ruim = (f) => { const x = JSON.parse(M.salvar(e)); f(x); return JSON.stringify(x) }
  for (const t of [null, '', '{}', 'x', '{"v":1}', ruim((x) => { x.equipe = [99] }), ruim((x) => { x.grupo[0].nome = '<b>' }), ruim((x) => { x.sucata = null }), ruim((x) => { x.grupo[0].nivel = 99 }), ruim((x) => { x.grupo[0].notas[0] = 101 }), ruim((x) => { x.mochila.push(x.mochila[0]) }), ruim((x) => { x.grupo[0].id = x.grupo[1].id }), ruim((x) => { x.mochila[0].nv = 900 })]) assert.equal(M.carregar(t), null)
})

test('save da Fase 1 é convertido sem perder progresso', () => {
  const v1 = { v: 1, heroi: 'Nina Gambiarra', qualidade: 78, notas: [80, 70, 78, 90, 60, 75], nivel: 14, xp: 50, sucata: 321, abates: 400, quedas: 3, fase: 11, recorde: 12, melhorias: { ATQ: 4, VID: 3, DEF: 2 }, t: 1000 }
  const { estado: e } = M.carregar(JSON.stringify(v1), 2000)
  const h = e.grupo[0]
  assert.deepEqual([h.nome, h.nivel, h.qualidade, e.sucata, e.recorde, e.melhorias.ATQ, e.resgates], ['Nina Gambiarra', 14, 78, 0, 12, 4, 5]) // a sucata zerou na v14
  assert.ok(M.carregar(M.salvar(e)))
})

test('save v3, de antes da escolha de fase, abre com tudo no lugar', () => {
  const e = comGrupo(['Selene'])
  M.avancar(e, 600)
  const { parada, treino, busca, ...antigo } = JSON.parse(M.salvar(e, 1000))
  const { estado } = M.carregar(JSON.stringify({ ...antigo, v: 3 }), 1000)
  assert.equal(estado.recuar, e.recuar)
  assert.deepEqual([estado.v, estado.recorde, estado.sucata, estado.parada, estado.treino, estado.busca], [18, e.recorde, 0, 0, 0, 0])
})

const pet = (nome, extra) => ({ id: 800 + nome.length, nome, raridade: Pt.PETS.get(nome).raridade, q: 50, nv: 1, sec: ['ATQ', 3], ...extra })

test('todo pet tem efeito, e o primeiro Blindado vencido traz um e abre a Oficina', () => {
  for (const p of Pt.PETS.values()) assert.ok(p.efeito && Pt.textoPet(pet(p.nome)).length > 5, p.nome)
  const e = comGrupo(['Selene', 'Luís do TI', 'Chico Tatuado'])
  e.grupo.slice(1).forEach((h) => M.escalar(e, h.id))
  e.melhorias = { ATQ: 40, VID: 40, DEF: 40 }
  M.irPara(e, 0)
  e.fase = e.recorde = 10
  M.irPara(e, 0)
  assert.equal(M.oficinaAberta(e), false)
  M.avancar(e, 120)
  assert.ok(e.recorde > 10 && M.oficinaAberta(e))
  assert.ok(e.baus.some((b) => b.pet && ['raro', 'epico', 'lendario'].includes(b.r)), 'o Blindado inédito solta um baú Raro ou melhor com pet')
  e.vip = 1
  M.abrirBaus(e)
  assert.ok(e.pets.length >= 1)
  assert.ok(Pt.petValido(e.pets[0]))
})

test('Oficina: fabrica na categoria pedida e refina com sucata até o +4', () => {
  const e = M.novoJogo('Chico Tatuado', sementes(4))
  e.recorde = e.fase = 25
  assert.equal(M.fabricar(e, 'botas'), null)
  e.sucata = M.custoFabricar(e) * 3
  const it = M.fabricar(e, 'botas')
  assert.deepEqual([I.CATALOGO.get(it.nome).categoria, it.nv, I.RARIDADES.get(it.raridade).i >= 2], ['botas', 25, true])
  assert.equal(M.fabricar(e, 'pizza'), null)
  const velho = item('Porta de Fusca', { id: 950, nv: 3 })
  e.grupo[0].equip.arma = velho
  const antes = M.poder(e, e.grupo[0])
  e.sucata = 0
  assert.equal(M.refinar(e, 950), false) // sem sucata
  e.sucata = 1e9
  const custos = []
  for (let i = 0; i < 4; i++) { custos.push(M.custoRefino(velho)); assert.equal(M.refinar(e, 950), true) }
  assert.equal(velho.rf, 4)
  assert.deepEqual(custos.map((c) => c / custos[0]), [1, 2, 4, 8]) // dobra a cada nível
  assert.ok(Math.abs(I.forcaItem(velho) / I.forcaItem({ ...velho, rf: 0 }) - 1.2) < 1e-9) // +5% por nível
  assert.equal(M.poder(e, e.grupo[0]), antes) // o poder vem do nível do item; o refino mexe nos atributos
  assert.ok(I.bonusItem(velho).ATQ > I.bonusItem({ ...velho, rf: 0 }).ATQ)
  assert.equal(M.refinar(e, 950), false) // o +5 precisa de peças, que só a Fábrica faz
  e.abrigo.rec.pecas = 30
  const sucataAntes = e.sucata
  assert.equal(M.refinar(e, 950), true)
  assert.deepEqual([velho.rf, e.abrigo.rec.pecas, sucataAntes - e.sucata], [5, 10, custos[0] * 16])
  assert.equal(M.refinar(e, 950), false) // o +6 pede 40 peças
  e.prox = Math.max(e.prox, 951) // o item do teste usa um id fixo
  assert.ok(M.carregar(M.salvar(e, 1000), 1000))
})

test('forja: 4 da mesma raridade viram 1, sobe com a chance ou pela garantia', () => {
  const e = M.novoJogo('Xande', sementes(3))
  e.recorde = e.fase = 25
  const quatro = (nome, extra = {}) => { const ids = []; for (let i = 0; i < 4; i++) { const it = item(nome, { id: e.prox++, nv: 5 + i, ...extra }); e.mochila.push(it); ids.push(it.id) } return ids }
  const comum = [...I.CATALOGO.values()].find((i) => i.raridade === 'comum' && i.categoria === 'arma').nome
  // misturar raridades, repetir item, ou usar refinado não vale
  const ids = quatro(comum)
  assert.equal(M.combinar(e, [ids[0], ids[0], ids[1], ids[2]]), null)
  e.mochila.find((it) => it.id === ids[3]).rf = 1
  assert.equal(M.combinar(e, ids), null)
  delete e.mochila.find((it) => it.id === ids[3]).rf
  let subiu = 0, erros = 0, maxErros = 0
  for (let n = 0; n < 200; n++) {
    const lista = n ? quatro(comum) : ids
    const r = M.combinar(e, lista)
    assert.equal(r.item.nv, 8) // fica com o maior nível dos 4
    if (r.subiu) { subiu++; erros = 0; assert.equal(r.item.raridade, 'incomum'); assert.equal(I.CATALOGO.get(r.item.nome).categoria, 'arma') }
    else { erros++; assert.equal(r.item.nome, comum) } // 4 iguais: volta o mesmo item
    maxErros = Math.max(maxErros, erros)
    e.mochila = e.mochila.filter((it) => it.id !== r.item.id)
  }
  assert.ok(maxErros <= M.GARANTIA) // depois de 5 erros seguidos, o próximo sobe
  assert.ok(subiu > 200 * 0.4 && subiu < 200 * 0.65, `subiu ${subiu}`) // 40% mais o que a garantia empurra
  assert.ok(M.carregar(M.salvar(e, 1000), 1000))
  // combinar todos: de 4 em 4 até sobrar menos de 4
  e.mochila = []
  for (let i = 0; i < 10; i++) e.mochila.push(item(comum, { id: e.prox++ }))
  const feitos = M.combinarTodos(e, 'comum')
  assert.ok(feitos.length >= 2 && feitos.every((r) => r && r.item))
  assert.ok(e.mochila.filter((it) => it.raridade === 'comum').length < 4)
  // relíquia não combina
  const rel = [...I.CATALOGO.values()].find((i) => i.raridade === 'reliquia').nome
  e.mochila = []
  assert.equal(M.combinar(e, quatro(rel)), null)
})

test('pets: dono ganha o secundário, a equipe o bônus, e cópias não somam', () => {
  const e = comGrupo(['Selene', 'Glênio'])
  e.grupo.slice(1).forEach((h) => M.escalar(e, h.id))
  const [a, b, c] = e.grupo
  e.pets = [pet('Neguinho', { id: 801, sec: ['VID', 5] }), pet('Neguinho', { id: 802 }), pet('Fumaça', { id: 803 }), pet('Mila', { id: 804 })]
  const vidaB = M.atributos(e, b).VID
  const atqB = M.atributos(e, b).ATQ
  const atqC = M.atributos(e, c).ATQ
  assert.ok(M.darPet(e, a.id, 801))
  assert.ok(M.atributos(e, a).VID > M.atributos(e, { ...a, pet: undefined }).VID * 1.04) // secundário só no dono
  assert.equal(Math.round(M.atributos(e, b).VID), Math.round(vidaB))
  assert.ok(Math.abs(M.atributos(e, b).ATQ / atqB - 1.03) < 0.001) // +3% de ataque para todos
  M.darPet(e, b.id, 802)
  assert.ok(Math.abs(M.atributos(e, c).ATQ / atqC - 1.03) < 0.01)
  assert.equal(Pt.bonusDaEquipe(M.petsDaEquipe(e)).familias.length, 0)
  M.tirarPet(e, b.id)
  M.darPet(e, b.id, 804)
  e.pets.push(pet('Timão', { id: 805 }))
  M.darPet(e, c.id, 805)
  assert.deepEqual(Pt.bonusDaEquipe(M.petsDaEquipe(e)).familias, ['caes']) // 3 cães diferentes
  M.tirar(e, c.id)
  assert.ok(M.dispensar(e, c.id) > 0)
  assert.ok(e.pets.some((p) => p.id === 805)) // pet volta para o canil
  e.sucata = 1e9
  assert.ok(M.treinarPet(e, 801) && M.doGrupo(e, a.id).pet.nv === 2)
  assert.ok(M.soltarPet(e, 803) > 0 && !e.pets.some((p) => p.id === 803))
})

test('Luna levanta quem cai, uma vez por fase', () => {
  const e = M.novoJogo('Xande', sementes(2))
  e.pets = [pet('Luna', { id: 801 })]
  M.darPet(e, 1, 801)
  const p = e.luta.herois[0]
  p.vida = -5
  M.passo(e)
  assert.ok(!p.caido && p.vida > 0)
  p.vida = -5
  M.passo(e)
  assert.ok(p.caido)
})

test('save v4, de antes dos pets, ganha um pet por Blindado vencido', () => {
  const e = comGrupo(['Selene'])
  e.recorde = e.fase = 34
  const { pets, ...antigo } = JSON.parse(M.salvar(e, 1000))
  const um = M.carregar(JSON.stringify({ ...antigo, v: 4 }), 1000).estado
  const dois = M.carregar(JSON.stringify({ ...antigo, v: 4 }), 1000).estado
  assert.equal(um.pets.length, 3)
  assert.equal(M.serializar(um), M.serializar(dois)) // navegador e servidor chegam ao mesmo resultado
})

const segundos = (e, s) => { for (let i = 0; i < s / M.PASSO; i++) M.passo(e) }
const comAbrigo = (nomes = []) => { const e = comGrupo(nomes); e.recorde = A.ABRIGO + 1; return e }

test('abrigo: fechado no começo, obra cobra, leva tempo e respeita a Central', () => {
  const e = comGrupo([])
  assert.equal(M.construir(e, 'Horta'), false)
  e.recorde = A.ABRIGO + 1
  e.sucata = 1000
  assert.equal(M.construir(e, 'Laboratório'), false) // abre no nível 10 da Central
  assert.ok(M.construir(e, 'Horta'))
  assert.deepEqual([e.sucata, Math.round(e.abrigo.rec.agua)], [940, 110])
  e.sucata = 1e6
  e.abrigo.rec.comida = 1e3
  assert.ok(M.construir(e, A.CENTRAL) && M.construir(e, 'Cisterna'))
  assert.equal(M.construir(e, 'Ferro-velho'), false) // fila cheia
  segundos(e, A.tempoObra('Horta', 1) - 2)
  assert.equal(A.nivel(e.abrigo, 'Horta'), 0)
  segundos(e, 3)
  assert.equal(A.nivel(e.abrigo, 'Horta'), 1)
  segundos(e, A.tempoObra(A.CENTRAL, 2) + A.tempoObra('Cisterna', 1) + 2)
  assert.deepEqual([A.nivel(e.abrigo, A.CENTRAL), A.nivel(e.abrigo, 'Cisterna'), e.abrigo.obras.length], [2, 1, 0])
  e.abrigo.nv[A.CENTRAL] = 1
  assert.equal(A.podeSubir(e.abrigo, 'Horta'), false) // não passa da Central
})

test('abrigo: produz por hora, trabalhador com a função certa rende o dobro, e quem entra na equipe larga o trabalho', () => {
  const e = comAbrigo(['Selene', 'Chico Tatuado'])
  e.abrigo.nv.Horta = 1
  const selene = e.grupo.find((h) => h.nome === 'Selene'), chico = e.grupo.find((h) => h.nome === 'Chico Tatuado')
  const sem = M.balanco(e).comida
  assert.ok(M.trabalhar(e, 'Horta', chico.id))
  const outro = M.balanco(e).comida
  assert.ok(M.trabalhar(e, 'Horta', selene.id)) // Médica: função da Horta
  assert.equal(e.abrigo.trab.Horta, selene.id)
  const certo = M.balanco(e).comida
  const consumo = 3 * A.CONSUMO
  assert.ok(Math.abs((certo + consumo) / (sem + consumo) - (1 + 2 * selene.qualidade / 100)) < 1e-9)
  assert.ok(Math.abs((outro + consumo) / (sem + consumo) - (1 + chico.qualidade / 100)) < 1e-9)
  const antes = e.abrigo.rec.comida
  segundos(e, 3600)
  assert.ok(Math.abs(e.abrigo.rec.comida - antes - certo) < 1)
  M.escalar(e, selene.id)
  assert.equal(e.abrigo.trab.Horta, undefined)
  assert.equal(M.trabalhar(e, 'Horta', selene.id), false)
})

test('abrigo: sem comida o grupo enfraquece; Destilaria para sem matéria-prima', () => {
  const e = comAbrigo()
  const forte = M.atributos(e, e.grupo[0]).ATQ
  e.abrigo.rec.comida = 0
  assert.ok(M.atributos(e, e.grupo[0]).ATQ < forte * 0.95)
  e.abrigo.nv[A.CENTRAL] = 5
  e.abrigo.nv.Destilaria = 1
  assert.equal(M.balanco(e).combustivel, 0)
  e.abrigo.rec.comida = 100
  assert.ok(M.balanco(e).combustivel > 0)
})

test('abrigo: Enfermaria cura mais rápido e remédios curam na hora; Alojamento e Canil dão vagas', () => {
  const e = comAbrigo()
  const id = e.equipe[0]
  for (const p of e.luta.herois) p.vida = 0
  M.passo(e)
  assert.equal(M.tratar(e, id), false) // sem Enfermaria
  e.abrigo.nv.Enfermaria = 1
  assert.equal(M.ritmoCura(e), 1.3)
  assert.equal(M.tratar(e, id), false) // sem remédios
  e.abrigo.rec.remedios = A.CURATIVO
  assert.ok(M.tratar(e, id))
  assert.deepEqual([e.local, e.equipe, e.abrigo.rec.remedios], ['luta', [id], 0])
  e.abrigo.nv.Alojamento = 2
  e.abrigo.nv['Canil e Gatil'] = 1
  assert.deepEqual([M.grupoMax(e), M.canilMax(e)], [M.GRUPO_MAX + 8, Pt.CANIL_MAX + 3])
})

test('abrigo: pesquisa custa recursos e vale na luta; save recusa abrigo estragado', () => {
  const e = comAbrigo()
  e.abrigo.rec = { comida: 1e5, agua: 1e5, remedios: 1e5, combustivel: 1e5, energia: 1e5, pecas: 0 }
  assert.equal(M.pesquisar(e, 'armas'), false) // sem Laboratório
  e.abrigo.nv[A.CENTRAL] = 10
  e.abrigo.nv['Laboratório'] = 1
  const atq = M.atributos(e, e.grupo[0]).ATQ
  assert.ok(M.pesquisar(e, 'armas'))
  assert.ok(Math.abs(M.atributos(e, e.grupo[0]).ATQ / atq - 1.02) < 1e-9)
  const bom = JSON.parse(M.salvar(e, 1000))
  assert.ok(M.carregar(JSON.stringify(bom), 1000))
  for (const estraga of [(a) => { a.nv.Horta = 50 }, (a) => { a.nv['Rádio'] = 1 }, (a) => { a.rec.comida = -1 }, (a) => { a.trab.Horta = 1 }, (a) => { a.pesq.armas = 99 }, (a) => { a.obras = [{ nome: 'Horta', resta: 1e9 }] }, (a) => { a.obras = Array(4).fill({ nome: 'Horta', resta: 1 }) }, (a) => { a.nv[A.CENTRAL] = 1; a.obras = [{ nome: 'Horta', resta: 1 }, { nome: 'Horta', resta: 1 }] }]) {
    const ruim = structuredClone(bom)
    estraga(ruim.abrigo)
    assert.equal(M.carregar(JSON.stringify(ruim), 1000), null)
  }
  const { abrigo, ...v5 } = bom
  assert.deepEqual(M.carregar(JSON.stringify({ ...v5, v: 5 }), 1000).estado.abrigo, A.novoAbrigo())
})

test('hordas: começam com a Central 2, defesa vence e dá sucata, derrota leva parte do estoque', () => {
  const e = comAbrigo(['Chico Tatuado'])
  const chico = e.grupo.find((h) => h.nome === 'Chico Tatuado')
  chico.qualidade = 90
  segundos(e, 60)
  assert.equal(e.abrigo.horda, A.HORDA) // Central 1: nada
  e.abrigo.nv[A.CENTRAL] = 2
  e.abrigo.rec.comida = 1000
  const p = M.previsaoHorda(e)
  assert.deepEqual([p.vitoria, Math.abs(p.leva - A.PERDA_MAX * (1 - A.protegido(e.abrigo))) < 1e-9], [false, true])
  e.abrigo.horda = 2
  segundos(e, 2.5)
  assert.ok(Math.abs(e.abrigo.rec.comida - 1000 * (1 - p.leva)) < 1)
  assert.deepEqual([e.abrigo.ultima.vitoria, e.abrigo.horda > A.HORDA - 5], [false, true])
  e.abrigo.nv.Muros = 1
  assert.ok(!M.previsaoHorda(e).vitoria) // sem ninguém nos Muros ainda não basta
  M.trabalhar(e, 'Muros', chico.id) // Muralha rende o dobro
  assert.ok(M.previsaoHorda(e).vitoria)
  const s = e.sucata
  const r = M.avancar(e, A.HORDA)
  assert.equal(r.hordas, 1)
  assert.ok(e.abrigo.ultima.vitoria && e.sucata - s >= M.premioHorda(e))
})

test('8 horas fora com equipe cheia são calculadas rápido', () => {
  const e = comGrupo(['Chico Tatuado', 'Selene', 'Luís do TI', 'Nina Gambiarra'])
  e.grupo.slice(1).forEach((h) => M.escalar(e, h.id))
  const t0 = Date.now()
  assert.equal(M.avancar(e, 1e9).segundos, M.LIMITE_FORA)
  assert.ok(Date.now() - t0 < 5000)
})

test('recuo escolhido na tela: metade, primeiro ou só quando todos caem', () => {
  const caem = (quando, n) => {
    const e = comGrupo(['Selene', 'Elis', 'Chico Tatuado'])
    for (const id of [2, 3, 4]) M.escalar(e, id)
    M.definirRecuo(e, quando)
    for (const p of e.luta.herois) p.a.VID = p.vida = 1e12
    for (const p of e.luta.herois.slice(0, n)) p.vida = 0
    M.passo(e)
    return e.local
  }
  assert.deepEqual([caem('primeiro', 1), caem('metade', 1), caem('metade', 2), caem('todos', 4), caem('todos', 3)], ['curando', 'luta', 'curando', 'curando', 'luta'])
  const e = comGrupo([])
  assert.equal(M.definirRecuo(e, 'nunca'), false)
  e.recuar = 'nunca'
  assert.equal(M.carregar(M.salvar(e)), null)
})

test('voltar ao abrigo para a luta até mandar sair; quem caiu na luta que terminou volta ferido', () => {
  const e = comGrupo(['Selene'])
  M.escalar(e, 2)
  M.definirRecuo(e, 'todos')
  e.luta.herois[1].vida = 0
  M.passo(e)
  assert.equal(e.local, 'luta')
  assert.ok(M.voltarAoAbrigo(e))
  assert.deepEqual([e.local, e.equipe, e.voltam], ['abrigo', [1], [2]])
  const fase = e.fase, abates = e.abates
  segundos(e, M.FERIDO + 60)
  assert.deepEqual([e.local, e.fase, e.abates, e.equipe], ['abrigo', fase, abates, [1, 2]]) // curou, mas espera a ordem
  assert.equal(M.voltarAoAbrigo(e), false)
  assert.ok(M.sairParaLutar(e))
  segundos(e, 30)
  assert.ok(e.abates > abates)
})

const comSaque = () => { const e = comAbrigo(['Selene', 'Elis']); M.escalar(e, 2); M.escalar(e, 3); e.abrigo.nv[A.CENTRAL] = S.SAQUE_CENTRAL; return e }
test('saque: a expedição vai, luta, volta com o saque e a equipe retoma a luta', () => {
  const e = comAbrigo()
  segundos(e, 2)
  assert.equal(e.saque.alvos.length, 0)
  const f = comSaque()
  segundos(f, 2)
  assert.equal(f.saque.alvos.length, S.NPCS)
  assert.ok(f.saque.alvos.every((x) => x.forcas.some((l) => l.raridade === 'portao') && x.forcas.some((l) => l.raridade === 'bandido')))
  const facil = f.saque.alvos[0]
  const ids = [...f.equipe]
  const antes = f.sucata
  const x = M.saquearNpc(f, facil.id, 'equipe')
  assert.deepEqual([x.fase, x.resta, f.equipe, f.local, f.saque.cargas], ['ida', S.tempoIda(facil), [], 'curando', S.CARGAS - 1])
  assert.ok(ids.every((id) => M.doGrupo(f, id).fora === 1 && !M.escalar(f, id)))
  assert.equal(M.saquearNpc(f, f.saque.alvos[0].id, 'equipe'), null) // uma expedição por vez
  assert.ok(M.carregar(M.salvar(f)))
  segundos(f, x.total + 1)
  assert.equal(f.saque.exp.fase, 'volta')
  assert.ok(f.saque.exp.vitoria, 'o mais fácil cai')
  assert.equal(f.sucata, antes) // o saque só chega com a equipe
  assert.ok(M.carregar(M.salvar(f)))
  segundos(f, f.saque.exp.total + 1)
  assert.equal(f.saque.exp, null)
  assert.ok(f.sucata > antes && f.saque.registro[0].vitoria && f.saque.ultima.vitoria)
  segundos(f, M.FERIDO + 2) // quem desmaiou se cura e a equipe volta a lutar
  assert.equal(f.local, 'luta')
  assert.ok(f.grupo.every((h) => !h.fora))
  assert.ok(M.carregar(M.salvar(f)))
  segundos(f, S.RECARGA + 1)
  assert.equal(f.saque.cargas, S.CARGAS)
  assert.equal(f.saque.alvos.length, S.NPCS) // o mapa renovou
})

test('saque: o mapa é o estado, com alvos de 5 min a 1 h e mais saque longe', () => {
  assert.equal(S.tempoIda(S.BASE), S.IDA_PERTO)
  const longe = S.LUGARES.reduce((a, b) => (S.distancia(b) > S.distancia(a) ? b : a))
  assert.equal(S.tempoIda(longe), S.IDA_LONGE)
  assert.ok(S.fatorDistancia(longe) === 1 + S.BONUS_LONGE && S.fatorDistancia(S.BASE) === 1)
  const e = comSaque()
  segundos(e, 2)
  const idas = e.saque.alvos.map(S.tempoIda).sort((a, b) => a - b)
  assert.ok(idas[0] < 15 * 60 && idas.at(-1) > 40 * 60, `idas ${idas}`)
  assert.ok(e.saque.alvos.every((x) => S.LUGARES.some((l) => l.x === x.x && l.y === x.y) && x.nome.length < 40)) // só nas vilas da arte
  assert.equal(new Set(e.saque.alvos.map((x) => `${x.x},${x.y}`)).size, S.NPCS)
})

test('saque: na derrota todos desmaiam, a volta demora mais e a equipe volta ferida', () => {
  const e = comSaque()
  segundos(e, 2)
  const alvo = e.saque.alvos.at(-1)
  for (const l of alvo.forcas) { l.vid = 1e12; l.atq = 1e12 }
  const ids = [...e.equipe]
  const x = M.saquearNpc(e, alvo.id, 'equipe')
  segundos(e, x.total + 1)
  assert.deepEqual([e.saque.exp.vitoria, e.saque.exp.caidos, e.saque.exp.total], [false, ids, S.tempoVolta(alvo, ids.length)])
  assert.ok(S.tempoVolta(alvo, ids.length) > S.tempoIda(alvo))
  segundos(e, e.saque.exp.total + 1)
  assert.deepEqual([e.equipe, e.voltam, e.local], [[], ids, 'curando'])
  assert.ok(ids.every((id) => M.doGrupo(e, id).ferido))
  assert.ok(M.carregar(M.salvar(e)))
  segundos(e, M.FERIDO + 2)
  assert.equal(e.local, 'luta')
  e.saque.cargas = 0
  assert.equal(M.saquearNpc(e, e.saque.alvos[0].id, 'equipe'), null)
})

test('saque: outro time vai e a equipe de luta continua lutando', () => {
  const e = comAbrigo(['Selene', 'Elis'])
  M.escalar(e, 2)
  e.abrigo.nv[A.CENTRAL] = S.SAQUE_CENTRAL
  segundos(e, 2)
  const fora = e.grupo.find((h) => !e.equipe.includes(h.id))
  const equipe = [...e.equipe]
  assert.equal(M.saquearNpc(e, e.saque.alvos[0].id, [equipe[0]]), null) // quem está na equipe vai com 'equipe'
  assert.equal(M.saquearNpc(e, e.saque.alvos[0].id, [fora.id, fora.id]), null)
  const x = M.saquearNpc(e, e.saque.alvos[0].id, [fora.id])
  assert.ok(x)
  assert.deepEqual([e.equipe, e.local, x.equipe], [equipe, 'luta', 0])
  assert.equal(M.dispensar(e, fora.id), 0)
  assert.equal(M.escalar(e, fora.id), false)
  assert.ok(M.carregar(M.salvar(e)))
  segundos(e, x.total + 2)
  segundos(e, e.saque.exp.total + 2)
  assert.equal(e.saque.exp, null)
  assert.ok(!e.equipe.includes(fora.id)) // quem foi saquear não entra na equipe de luta sozinho
  assert.ok(!fora.fora)
})

test('saque: jogador saqueado perde parte do exposto; contra jogador a luta é na hora', () => {
  const d = comSaque()
  d.sucata = 1000
  d.abrigo.rec.comida = 500
  const exposto = M.estoqueExposto(d)
  const s = M.sofrerSaque(d, { nome: 'Fulano', leva: 0.2 })
  assert.deepEqual([d.sucata, s.valores.sucata, s.tipo], [1000 - Math.floor(exposto.sucata * 0.2), Math.floor(exposto.sucata * 0.2), 'sofrido'])
  assert.equal(M.sofrerSaque(d, { nome: 'x', leva: 0.9 }), null)
  const j = comSaque()
  assert.equal(M.saquearJogador(j, { nome: 'Fulano', defesa: 1, poder: 1, estoque: Object.fromEntries(S.RECURSOS_SAQUE.map((k) => [k, 100])) }).vitoria, true)
  assert.equal(M.saquearJogador(j, { nome: 'Fulano', defesa: -1, poder: 1, estoque: {} }), null)
  assert.ok(M.carregar(M.salvar(j)))
})

test('montar a melhor equipe põe os mais fortes, passa os itens e devolve o que sobrou ao dono', () => {
  const e = comGrupo(['Selene', 'Glênio', 'Zoé', 'Nina Gambiarra', 'Sang-ho', 'Tocantins'])
  e.equipe = e.grupo.slice(0, 5).map((h) => h.id)
  e.grupo[1].nivel = 20 // Selene forte agora
  e.grupo[1].notas = [100, 100, 100, 100, 100, 100]
  const fraco = e.grupo[2] // Glênio, comum no nível 1
  const ferido = e.grupo[6]; ferido.ferido = 60 // Tocantins ferido não entra
  const taco = { ...item('Cassetete'), id: 901 }
  fraco.equip.arma = taco
  const r = M.montarMelhorEquipe(e)
  assert.ok(r)
  assert.ok(e.equipe.includes(e.grupo[5].id), 'a lendária entra')
  assert.ok(!e.equipe.includes(ferido.id))
  assert.ok(e.equipe.includes(e.grupo[1].id))
  assert.equal(e.equipe.length, 5)
  assert.equal(new Set(e.equipe).size, 5)
  const notas = M.notasDeEquipe(e)
  const corte = Math.min(...e.equipe.map((id) => notas.get(M.doGrupo(e, id))))
  for (const [h, n] of notas) if (!e.equipe.includes(h.id)) assert.ok(n <= corte)
  // o taco foi para quem pode usar na equipe, ou voltou para o dono
  const comTaco = e.grupo.find((h) => h.equip.arma === taco)
  assert.ok(comTaco)
  assert.equal(M.montarMelhorEquipe(e), null, 'na segunda vez nada muda')
})

test('zumbis soltam baús que ficam guardados; abrir dá itens, pets e às vezes sobreviventes', () => {
  const e = M.novoJogo('Chico Tatuado', sementes(4))
  M.avancar(e, 3 * 3600)
  assert.ok(e.baus.length > 3, e.baus.length)
  assert.ok(e.baus.every((b) => Object.hasOwn(M.BAUS, b.r)))
  assert.ok(M.carregar(M.salvar(e)), 'save com baús é válido')
  const [b] = e.baus
  const antes = e.mochila.length
  const r = M.abrirBau(e, b.id)
  assert.equal(r.r, b.r)
  assert.equal(r.achados.filter((a) => a.tipo === 'item').length, M.BAUS[b.r].itens)
  assert.ok(e.mochila.length > antes)
  assert.ok(r.achados.filter((a) => a.tipo === 'item').every((a) => I.RARIDADES.get(a.raridade).i >= M.BAUS[b.r].item))
  assert.equal(M.abrirBau(e, b.id), null, 'não abre duas vezes')
  const resto = e.baus.length
  assert.equal(M.abrirBaus(e), null) // sem VIP, um por vez
  e.vip = 1
  const todos = M.abrirBaus(e)
  assert.equal(todos.baus, resto)
  assert.equal(e.baus.length, 0)
  assert.equal(M.abrirBaus(e), null)
  assert.ok(M.carregar(M.salvar(e)))
  // Baús Lendários trazem gente com frequência, e sempre Épico ou melhor
  const grupo = e.grupo.length
  const gente = []
  for (let n = 0; n < 12; n++) {
    e.baus.push({ id: e.prox++, r: 'lendario', nv: 1 })
    gente.push(...M.abrirBau(e, e.prox - 1).achados.filter((a) => a.tipo === 'gente'))
  }
  assert.ok(gente.length >= 2, gente.length)
  assert.equal(e.grupo.length, grupo + gente.length)
  assert.ok(gente.every((a) => I.RARIDADES.get(a.raridade).i >= M.BAUS.lendario.min))
})

test('com o jogo fechado a equipe rende menos, e o corte acaba depois do tempo marcado', () => {
  const rodar = (fator) => {
    const e = M.novoJogo('Xande', sementes(3))
    if (fator) assert.ok(M.ausentar(e, Math.round(600 / M.PASSO), fator))
    M.avancar(e, 600)
    return [e.sucata, e.ausente]
  }
  const [cheio] = rodar(0)
  const [metade, depois] = rodar(M.RENDE_FORA)
  assert.ok(metade < cheio * 0.7 && metade > cheio * 0.3, `${metade} de ${cheio}`)
  assert.equal(depois, null)
  assert.equal(M.ausentar(M.novoJogo('Xande', sementes(3)), 0, 0.5), false)
})

test('VIP abre todos os baús de uma raridade só', () => {
  const e = M.novoJogo('Chico Tatuado', sementes(7))
  e.baus = [['comum', 1], ['raro', 1], ['comum', 1], ['incomum', 1]].map(([r, nv]) => ({ id: e.prox++, r, nv }))
  assert.equal(M.abrirBaus(e, 'comum'), null, 'sem VIP, não')
  e.vip = 1
  assert.equal(M.abrirBaus(e, 'lendario'), null, 'nenhum dessa raridade')
  assert.equal(M.abrirBaus(e, 'qualquer'), null)
  const r = M.abrirBaus(e, 'comum')
  assert.equal(r.baus, 2)
  assert.deepEqual(e.baus.map((b) => b.r).sort(), ['incomum', 'raro'])
  assert.equal(M.abrirBaus(e).baus, 2, 'sem raridade, abre o resto')
})

test('save com mais pets que o canil abre, e os que sobram viram sucata', () => {
  const e = M.novoJogo('Selene')
  const max = M.canilMax(e)
  const bruto = JSON.parse(M.serializar(e))
  bruto.pets = Array.from({ length: max + 2 }, (_, i) => ({ id: bruto.prox + i, nome: 'Correio', raridade: 'comum', q: 50, nv: 1, sec: ['VID', 3] }))
  bruto.prox += max + 2
  const antes = bruto.sucata
  const r = M.restaurar(bruto)
  assert.ok(r)
  assert.equal(r.pets.length, max)
  assert.ok(r.sucata > antes)
})

test('tirar o pet com o canil cheio não deixa passar do limite', () => {
  const e = M.novoJogo('Selene')
  const max = M.canilMax(e)
  e.pets = Array.from({ length: max }, (_, i) => ({ id: e.prox + i, nome: 'Correio', raridade: 'comum', q: 50, nv: 1, sec: ['VID', 3] }))
  e.prox += max
  const h = e.grupo[0]
  h.pet = { id: e.prox++, nome: 'Fumaça', raridade: 'comum', q: 40, nv: 1, sec: ['ATQ', 3] }
  assert.equal(M.tirarPet(e, h.id), false)
  assert.equal(e.pets.length, max)
  assert.ok(h.pet)
})

test('resgates só no chefão: garantido na primeira vitória, nunca em fase comum', () => {
  const e = M.novaPartida('Selene', sementes(11))
  assert.equal(e.grupo.length, M.EQUIPE_INICIAL)
  assert.equal(new Set(e.grupo.map(M.funcao)).size, M.EQUIPE_INICIAL) // funções diferentes
  e.melhorias = { ATQ: 200, VID: 200, DEF: 200 }
  M.avancar(e, 600)
  assert.ok(e.recorde > 10, e.recorde)
  assert.equal(e.resgates, Math.floor((e.recorde - 1) / 10)) // um por chefão vencido
})

test('mercado: o comerciante chega com ofertas, cada uma tem poucos usos, e volta com outras depois de 24 h', () => {
  const e = comAbrigo()
  assert.equal(M.negociar(e, 0), null) // ainda não chegou
  segundos(e, 2)
  const m = e.mercado
  assert.equal(m.ofertas.length, 7)
  assert.deepEqual(m.ofertas.map((o) => o.k), ['compra', 'compra', 'compra', 'venda', 'venda', 'venda', 'bau'])
  const compra = m.ofertas[0], venda = m.ofertas[3], bau = m.ofertas[6]
  e.sucata = 0
  assert.equal(M.negociar(e, 0), null) // sem sucata
  e.sucata = compra.preco * 10 + bau.preco
  const antes = e.abrigo.rec[compra.r]
  assert.ok(M.negociar(e, 0))
  assert.equal(e.abrigo.rec[compra.r], antes + compra.q)
  e.abrigo.rec[venda.r] = venda.q * 10
  const sucata = e.sucata
  assert.ok(M.negociar(e, 3))
  assert.equal(e.sucata, sucata + venda.preco)
  for (let i = 0; i < M.MERCADO_VEZES; i++) M.negociar(e, 3)
  assert.equal(venda.resta, 0)
  assert.equal(M.negociar(e, 3), null) // acabou nesta visita
  const baus = e.baus.length
  assert.ok(M.negociar(e, 6))
  assert.equal(e.baus.length, baus + 1)
  assert.equal(M.negociar(e, 6), null)
  assert.ok(venda.preco < Math.round(venda.q * M.PRECO[venda.r] * M.escalaSucata(e.recorde))) // paga menos do que cobra
  assert.equal(M.negociar(e, 99), null)
  assert.equal(M.negociar(e, '0'), null)
  const dia = m.dia
  assert.ok(m.renova > M.MERCADO_RENOVA - 10)
  assert.ok(M.carregar(M.salvar(e)), 'save com o mercado')
  m.renova = 1 // pula para o fim das 24 h
  segundos(e, 2)
  assert.equal(e.mercado.dia, dia + 1)
  assert.ok(e.mercado.ofertas.every((o) => o.resta >= 1))
})

test('loja: compra com sucata, uma oferta da semana por dia do comerciante e o Fundador uma vez só', () => {
  const e = comAbrigo()
  segundos(e, 2) // o comerciante chega: dia 1
  e.sucata = 1e7
  const baus = e.baus.length
  const antes = e.sucata
  const r = M.comprarNaLoja(e, 'kit')
  assert.ok(r)
  assert.equal(e.sucata, antes - M.precoDaLoja(e, 'kit'))
  assert.equal(e.baus.length, baus + 1)
  assert.equal(e.baus.at(-1).r, 'raro')
  assert.ok(e.abrigo.rec.comida <= A.estoqueMax(e.abrigo)) // para no limite do Depósito
  assert.equal(M.comprarNaLoja(e, 'kit'), null) // uma por dia
  assert.ok(M.comprarNaLoja(e, 'forja')) // as outras continuam abertas
  e.mercado.renova = 1
  segundos(e, 2) // o comerciante volta: dia novo
  assert.ok(M.comprarNaLoja(e, 'kit'))
  const grupo = e.grupo.length
  assert.ok(M.comprarNaLoja(e, 'pacto'))
  assert.equal(e.grupo.length, grupo + 1)
  assert.ok(I.RARIDADES.get(e.grupo.at(-1).raridade).i >= I.RARIDADES.get('epico').i)
  assert.equal(M.comprarNaLoja(e, 'pacto'), null) // compra única
  e.sucata = 0
  assert.equal(M.comprarNaLoja(e, 'fundador'), null) // sem sucata
  assert.equal(M.comprarNaLoja(e, 'inventado'), null)
  const volta = M.restaurar(JSON.parse(M.serializar(e)))
  assert.deepEqual(volta.loja, e.loja)
  assert.equal(M.restaurar({ ...JSON.parse(M.serializar(e)), loja: { dia: 0, hoje: ['fundador'], unicos: [] } }), null) // compra única não entra no "hoje"
})

test('missões: contam no dia, dão baú uma vez, viram com o dia e a semana; presença em sequência', () => {
  const e = M.novoJogo('Xande', sementes(7))
  e.missoes.d.abates = 299
  assert.equal(M.podePegarMissao(e, 'd:abates'), false)
  e.missoes.d.abates = 300
  const baus = e.baus.length
  assert.ok(M.pegarMissao(e, 'd:abates'))
  assert.equal(e.baus.at(-1).r, M.PREMIO_MISSAO.d)
  assert.equal(e.baus.length, baus + 1)
  assert.equal(M.pegarMissao(e, 'd:abates'), null) // uma vez só
  assert.equal(M.pegarMissao(e, 'd:tudo'), null) // faltam as outras
  assert.equal(M.pegarMissao(e, 'd:forja'), null) // a forja ainda está fechada
  for (const k of M.missoesAbertas(e, 'd')) { e.missoes.d[k] = M.MISSOES.d[k].meta; M.pegarMissao(e, `d:${k}`) }
  assert.ok(M.pegarMissao(e, 'd:tudo'))
  e.missoes.s.chefes = 5
  assert.ok(M.pegarMissao(e, 's:chefes'))
  // presença: dia 1, depois o dia vira e a sequência sobe
  const r1 = M.pegarPresenca(e)
  assert.equal(r1.n, 1)
  assert.equal(M.pegarPresenca(e), null)
  e.missoes.t = M.DIA_MISSAO - 1
  segundos(e, 2)
  assert.equal(e.missoes.dia, 1)
  assert.deepEqual(e.missoes.d, {}) // as diárias recomeçam
  assert.ok(M.pegouMissao(e, 's:chefes')) // a semanal fica até a semana virar
  assert.equal(M.pegarPresenca(e).n, 2)
  // pula um dia: volta para 1
  e.missoes.dia += 2
  assert.equal(M.proximaPresenca(e), 1)
  e.missoes.dia = 6; e.missoes.t = M.DIA_MISSAO - 1
  segundos(e, 2)
  assert.equal(e.missoes.dia, 7)
  assert.deepEqual(e.missoes.pegas, []) // semana nova
  const volta = M.restaurar(JSON.parse(M.serializar(e)))
  assert.deepEqual(volta.missoes, e.missoes)
  assert.equal(M.restaurar({ ...JSON.parse(M.serializar(e)), missoes: { ...e.missoes, d: { abates: 999 } } }), null)
})

test('missões: abater zumbis e vencer fases contam sozinhos', () => {
  const e = M.novoJogo('Xande', sementes(3))
  segundos(e, 600)
  assert.ok(e.missoes.d.abates > 0)
  assert.ok(e.missoes.d.vitorias > 0)
  assert.equal(e.missoes.d.abates, Math.min(e.abates, 300))
})

test('talentos: a raridade abre habilidades passivas extras que somam nos atributos', () => {
  const e = M.novoJogo('Xande', sementes(5))
  const h = e.grupo[0]
  assert.equal(M.talentos(h).length, 0) // Comum: só a habilidade dele
  const antes = M.atributos(e, h)
  const lend = { ...h, raridade: 'lendario' }
  assert.equal(M.talentos(lend).length, 2)
  const raro = { ...h, raridade: 'raro' }
  assert.equal(M.talentos(raro).length, 1)
  const t = M.TALENTOS[M.funcao(h)][0].t
  for (const k of Object.keys(t)) assert.ok(M.atributos(e, raro)[k] > antes[k] * 0.99, k)
  assert.equal(M.raridadeDoTalento(0), 'raro')
  assert.equal(M.raridadeDoTalento(1), 'lendario')
  for (const f of Object.keys(M.FUNCOES)) assert.equal(M.TALENTOS[f].length, 2)
})

test('conjuntos: 2 peças dão o 1º bônus e 4 dão os dois', () => {
  const e = M.novoJogo('Xande', sementes(9))
  const h = e.grupo[0]
  const peca = (nome, id) => ({ id, nome, raridade: I.CATALOGO.get(nome).raridade, q: 50, nv: 1, afixos: [] })
  const [a, b, c, d] = I.CONJUNTOS.estrada.pecas
  assert.deepEqual(I.conjuntosAtivos({ cabeca: peca(a, 1) }), [])
  assert.deepEqual(I.conjuntosAtivos({ cabeca: peca(a, 1), peito: peca(b, 2) }), [{ k: 'estrada', n: 2, t: { VEL: 6 } }])
  assert.deepEqual(I.conjuntosAtivos({ cabeca: peca(a, 1), peito: peca(b, 2), botas: peca(c, 3), acessorio1: peca(d, 4) })[0].t, { VEL: 14, CRT: 4 })
  const sem = M.atributos(e, h, { cabeca: peca(a, 1), peito: peca(b, 2), botas: peca(c, 3) })
  const com = M.atributos(e, h, { cabeca: peca(a, 1), peito: peca(b, 2), botas: peca(c, 3), acessorio1: peca(d, 4) })
  assert.ok(com.CRT > sem.CRT)
  for (const cj of Object.values(I.CONJUNTOS)) for (const p of cj.pecas) assert.ok(I.CATALOGO.has(p), p)
})

test('zumbis especiais: aparecem nos setores altos e cada um tem seu jeito', () => {
  assert.ok(!M.tiposDaFase(20).some((t) => M.ZUMBIS[t].desde))
  assert.ok(M.tiposDaFase(21).includes('pustulento'))
  assert.ok(M.tiposDaFase(31).includes('encouracado'))
  assert.ok(M.tiposDaFase(45).includes('cuspidor'))
  // a luta anda sem travar com os especiais na fila
  const e = M.novoJogo('Xande', sementes(11))
  e.recorde = 45
  assert.ok(M.irPara(e, 45))
  for (let i = 0; i < 40; i++) M.passo(e)
  assert.ok(e.luta.espera.includes('cuspidor') || e.luta.zumbis.some((z) => z.tipo === 'cuspidor'))
  const antes = e.abates + e.quedas
  segundos(e, 900)
  assert.ok(e.abates + e.quedas > antes)
})

test('eventos: 2 dias no fim da semana, bônus valendo e meta de chefões com baú lendário uma vez', () => {
  const e = M.novoJogo('Xande', sementes(13))
  assert.equal(M.eventoAtivo(e), null)
  e.missoes.dia = 5
  const ev = M.eventoAtivo(e)
  assert.ok(ev && M.EVENTOS[ev.k])
  e.missoes.ev = M.META_EVENTO - 1
  assert.equal(M.pegarEvento(e), null)
  e.missoes.ev = M.META_EVENTO
  assert.equal(M.pegarEvento(e).bau, M.PREMIO_EVENTO)
  assert.equal(M.pegarEvento(e), null)
  e.missoes.t = M.DIA_MISSAO - 1
  segundos(e, 2) // dia 6: ainda é o mesmo evento e o prêmio continua pego
  assert.ok(M.eventoAtivo(e))
  assert.equal(M.pegarEvento(e), null)
  e.missoes.t = M.DIA_MISSAO - 1
  segundos(e, 2) // semana nova: acabou, e o próximo é outro
  assert.equal(M.eventoAtivo(e), null)
  assert.equal(e.missoes.ev, 0)
  assert.notEqual(M.proximoEvento(e).k, ev.k)
  assert.ok(M.restaurar(JSON.parse(M.serializar(e))))
})
