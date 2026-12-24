import * as M from './motor.js'
import * as P from './partida.js'
import * as I from './itens.js'
import * as Pt from './pets.js'
import * as A from './abrigo.js'
import * as S from './saque.js'
import { desenharMapa, alvoNoPonto, MAPA } from './mapaSaque.js'
import { HABILIDADES } from './habilidades.js'
import { desenhar, CENA, areasDoAbrigo, focarAbrigo, areaDoBau } from './cena.js'
import { retratoPet, icone, iconeDoItem, ladoIcone, vestirPagina, RETRATO } from './pixel.js'
import { retrato as pintarRetrato } from './arte.js'
import { vestirFundo } from './fundo.js'
import { iconeDeMenu } from './icones.js'
import { carregarSprites, retratoSprite } from './sprites.js'
import * as PS from './passe.js'
const ROSTO = 128 // resolução dos retratos dos sobreviventes
import { cenario } from './cenario.js'
import { SETORES, nomeDoSetor, arquivoDoSetor } from './setores.js'
import { auth, pedir, criarEnvio, contarOnline, lerAvisos } from './nuvem.js'
import { criarCaptcha, ERRO_CAPTCHA } from './captcha.js'
import { senhaVazada, ERRO_VAZADA } from './senhaVazada.js'

const CHAVE = 'sobrevida-fase1' // mantém a chave antiga: o motor converte o save da Fase 1
const AJUDA = 'sobrevida-ajuda' // já viu o Como jogar
const $ = (id) => document.getElementById(id)
// Números grandes encurtados: 4,7 mil, 1,2 mi.
const fmt = (n) => (n < 1e3 ? Math.floor(n).toLocaleString('pt-BR') : Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(n))
const fmtAtributo = (n) => (n < 100 ? (Math.floor(n * 10) / 10).toLocaleString('pt-BR') : fmt(n)) // ataque baixo com uma casa: 4,2
const fmtGolpe = (n) => (n < 10 ? Math.max(0.1, Math.round(n * 10) / 10).toLocaleString('pt-BR') : fmt(n)) // dano e cura na cena: 2,4
const pct = (n) => n.toFixed(1).replace('.', ',').replace(',0', '') + '%'
const texto = (id, s) => { const el = $(id); if (el.textContent !== s) el.textContent = s }
const relogio = (s) => { const n = Math.max(0, Math.ceil(s)); const h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), x = String(n % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}` }
const tempo = (s) => { if (s < 60) return `${Math.max(1, Math.ceil(s))} s`; const m = Math.floor(s / 60); return m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h` }
const ROTULOS = { VID: 'Vida', ATQ: 'Ataque', DEF: 'Defesa', VEL: 'Velocidade', CRT: 'Crítico', RES: 'Resistência' }
const FORMAS = { muralha: 'escudo', medico: 'pistola', atirador: 'pistola', retalhador: 'taco', engenheiro: 'pistola', batedor: 'faca' } // armas iniciais
const CATEGORIAS = { arma: 'Armas', cabeca: 'Cabeça', peito: 'Peito', botas: 'Botas', acessorio: 'Acessórios' }

let partida = null
let e = null // o estado da partida aberta
let conta = null // { email, enviar } quando a pessoa entrou
const agir = (nome, ...args) => P.agir(partida, nome, ...args)
let aba = 'equipe'
let escolhido = null // sobrevivente aberto na aba Equipe
let filtro = ''
const forja = { modo: 'combinar', rar: 'comum', sel: [], cat: '' } // aba Forja: parte aberta, raridade, os itens escolhidos e o filtro por tipo
const filtroPets = { raridade: '', familia: '' } // aba Pets: filtro do canil
let filtroGente = { funcao: '', raridade: '', situacao: '', ordem: 'poder' } // filtros da aba Sobreviventes
let velocidade = 1
let ultimo = Date.now()
let sobra = 0
vestirPagina()
vestirFundo()
// Sprites dos personagens; se falharem, o jogo usa os desenhos do código. Com a rede lenta, o jogo não espera
// mais que 4 s: começa com os desenhos e troca pelos sprites quando eles chegam.
const sprites = carregarSprites()
await Promise.race([sprites, new Promise((ok) => setTimeout(ok, 4000))])
sprites.then(() => setTimeout(() => { desenhado = '' }, 0))
Object.assign($('tela'), { width: CENA.largura, height: CENA.altura })
const c = $('tela').getContext('2d')

// ---------- Pedaços de HTML ----------

const rar = (x) => I.RARIDADES.get(x.raridade)
const retrato = (h) => `<canvas class="retrato" width="${ROSTO}" height="${ROSTO}" data-retrato="${h.nome}" aria-hidden="true"></canvas>`
// Arte pintada do abrigo (public/abrigo): recursos, construções e o laboratório. O resto ainda é desenhado em pixels.
const ARTE_ABRIGO = new Set(['sucata', 'comida', 'agua', 'remedios', 'combustivel', 'energia', 'saquear', 'central-comando', 'horta', 'cisterna', 'ferro-velho', 'alojamento', 'deposito', 'enfermaria', 'canil-gatil', 'destilaria', 'gerador', 'campo-treino', 'laboratorio', 'muros', 'torre-vigia', 'armadilhas'])
const desenho = (nome) => { if (ARTE_ABRIGO.has(nome)) return `<img class="icone arte" src="/abrigo/${nome}.png" alt="" aria-hidden="true" draggable="false">`; const n = ladoIcone(nome); return `<canvas class="icone${n > 24 ? ' i32' : ''}" width="${n}" height="${n}" data-icone="${nome}" aria-hidden="true"></canvas>` }
const botao = (acao, rotulo, dados = {}, extra = '') => `<button type="button" data-a="${acao}" data-k="${acao}${Object.values(dados).join('-')}" ${Object.entries(dados).map(([k, v]) => `data-${k}="${v}"`).join(' ')} ${extra}>${rotulo}</button>`
const tipoItem = (it) => { const b = I.CATALOGO.get(it.nome); return b.categoria === 'arma' ? b.tipo : b.categoria === 'acessorio' ? 'Acessório' : `${CATEGORIAS[b.categoria]}, ${b.tipo.toLowerCase()}` }

function bonus(it) {
  const b = I.bonusItem({ ...it, afixos: [] })
  const partes = Object.keys(ROTULOS).filter((k) => b[k]).map((k) => `+${Math.round(b[k])}${k === 'RES' ? '' : '%'} ${ROTULOS[k].toLowerCase()}`)
  const cj = I.conjuntoDoItem(it.nome)
  return `<li>${partes.join(', ')}</li>${it.afixos.map(([k, v]) => `<li class="afixo">${I.AFIXOS[k].texto(v)}</li>`).join('')}${cj ? `<li class="conjunto">Conjunto ${I.CONJUNTOS[cj].nome}</li>` : ''}`
}
// Conjuntos com alguma peça no equipamento deste sobrevivente, no quadrado do Ao vivo.
function conjuntosDoHeroi(h) {
  const nomes = new Set(Object.values(h.equip).filter(Boolean).map((it) => it.nome))
  return Object.values(I.CONJUNTOS).map((c) => [c, c.pecas.filter((p) => nomes.has(p)).length]).filter(([, n]) => n).map(([c, n]) =>
    `<div class="conj${n >= 2 ? ' ativo' : ''}"><b>${c.nome}</b> <span class="mut">${n} de 4 peças</span><span class="efeito">2 peças: ${I.textoBonus(c.b2)}${n >= 2 ? ' ✓' : ''}. 4 peças: ${I.textoBonus(c.b4)}${n >= 4 ? ' ✓' : ''}.</span><small class="pecas">${c.pecas.map((p) => `<span class="${nomes.has(p) ? 'tem' : ''}">${p}</span>`).join('')}</small></div>`).join('')
}
const item = (it, lado) => `<div class="item" style="--c:${rar(it).color}">${desenho(iconeDoItem(it))}<div><b>${it.nome}${it.rf ? ` <span class="refino">+${it.rf}</span>` : ''}</b><div class="mut">${rar(it).name} · ${tipoItem(it)} · Qualidade ${it.q} · nível ${it.nv}</div><ul>${bonus(it)}</ul></div><div>${lado}</div></div>`
const ICONE_OBRA = { 'Central de Comando': 'central-comando', Horta: 'horta', Cisterna: 'cisterna', 'Ferro-velho': 'ferro-velho', Alojamento: 'alojamento', Depósito: 'deposito', Enfermaria: 'enfermaria', 'Canil e Gatil': 'canil-gatil', Destilaria: 'destilaria', Gerador: 'gerador', 'Campo de Treino': 'campo-treino', Laboratório: 'laboratorio', Muros: 'muros', 'Torre de Vigia': 'torre-vigia', Armadilhas: 'armadilhas', Fábrica: 'fabrica' }
const NOME_REC = { sucata: 'sucata', ...Object.fromEntries(Object.entries(A.RECURSOS).map(([k, v]) => [k, v.toLowerCase()])) }
const trabalhoDo = (h) => Object.keys(e.abrigo.trab).find((k) => e.abrigo.trab[k] === h.id)
const custos = (custo) => Object.entries(custo).map(([k, v]) => `<span class="${(k === 'sucata' ? e.sucata : e.abrigo.rec[k]) >= v ? '' : 'falta'}">${desenho(k)}${fmt(v)}</span>`).join('')
function defesa() {
  const a = e.abrigo
  if (!A.hordasAtivas(a)) return `<section class="defesa"><h3>Hordas</h3><p class="mut">Quando a Central chegar ao nível ${A.HORDA_CENTRAL}, hordas vão atacar o abrigo a cada ${A.HORDA / 3600} horas. Construa Muros antes.</p></section>`
  const p = M.previsaoHorda(e)
  const d = M.defesaTotal(e), f = A.forcaHorda(a)
  const u = a.ultima
  const ultima = !u ? '' : u.vitoria ? `<p class="mut">Última horda: repelida, +${fmt(u.sucata)} de sucata.</p>` : `<p class="mut">Última horda: invadiu e levou ${Object.entries(u.perdas).map(([k, v]) => `${fmt(v)} de ${NOME_REC[k]}`).join(', ') || 'nada'}.</p>`
  return `<section class="defesa ${p.vitoria ? 'segura' : 'risco'}"><div class="linha"><h3>Próxima horda em <span data-horda>${tempo(a.horda)}</span></h3><span>Defesa <b>${fmt(d)}</b> contra força <b>${fmt(f)}</b></span></div>
    <div class="barra"><i style="transform:scaleX(${Math.min(1, d / f)})"></i></div>
    <p class="${p.vitoria ? 'mais' : 'menos'}">${p.vitoria ? `O abrigo aguenta. Vitória dá ${fmt(p.sucata)} de sucata.` : `A horda passa: leva ${fmt(p.leva * 100)}% do estoque. O Depósito protege ${fmt(A.protegido(a) * 100)}%. Melhore as defesas e ponha gente nelas.`}</p>${ultima}</section>`
}
function efeitoObra(nome, n) {
  const c = A.CONSTRUCOES.get(nome)
  const prod = c.res ? `${fmt(M.producaoDe(e, nome, n))} de ${NOME_REC[c.res]} por hora` : ''
  return {
    'Central de Comando': `Libera as outras construções até o nível ${n}`,
    Alojamento: `+${A.vagasExtras({ nv: { Alojamento: n } })} vagas no grupo`,
    Depósito: `Guarda até ${fmt(A.estoqueMax({ nv: { Depósito: n } }))} de cada recurso`,
    Enfermaria: `${prod}. Feridos se curam ${fmt(30 * n)}% mais rápido, e ${A.CURATIVO} remédios curam na hora`,
    'Canil e Gatil': `+${A.canilExtra({ nv: { 'Canil e Gatil': n } })} vagas no canil`,
    'Campo de Treino': `Quem fica fora da equipe ganha ${fmt(A.xpReservas({ nv: { 'Campo de Treino': n } }) * 100 * (1 + M.trabalhoDe(e, nome)))}% do XP da luta`,
    Destilaria: `${prod}, gastando ${A.GASTO.Destilaria[1] * n} de comida`,
    Gerador: `${prod}, gastando ${A.GASTO.Gerador[1] * n} de combustível`,
    Fábrica: `${prod}, gastando ${A.GASTO.Fábrica[1] * n} de energia. As peças refinam itens do +${I.REFINO_SUCATA + 1} ao +${I.REFINO_MAX}`,
    Laboratório: `Pesquisas até o nível ${5 * n}`,
    Muros: `${fmt(M.defesaDe(e, nome, n))} de defesa contra hordas`,
    'Torre de Vigia': `${fmt(M.defesaDe(e, nome, n))} de defesa: atira nas hordas que chegam`,
    Armadilhas: `${fmt(M.defesaDe(e, nome, n))} de defesa: dano automático nas hordas`,
  }[nome] ?? prod
}
const fotoPet = (nome) => `<canvas class="retrato" width="${RETRATO}" height="${RETRATO}" data-pet="${nome}" aria-hidden="true"></canvas>`
// ---------- Saques ----------
let opcaoSaque = 'mapa'
let alvoSel = null // chave do alvo escolhido no mapa
let jogadores = { lista: [], em: 0, escudo: null, apelido: null, erro: '' }
const NOME_SAQUE = { sucata: 'sucata', ...Object.fromEntries(Object.entries(A.RECURSOS).map(([k, v]) => [k, v.toLowerCase()])) }
const valores = (v) => Object.entries(v).filter(([, n]) => n > 0).map(([k, n]) => `<span>${desenho(k)}${fmt(n)}</span>`).join('') || '<span class="mut">nada</span>'
function alvosDoMapa() {
  const meu = M.poderDaEquipe(e)
  const npcs = e.saque.alvos.map((n) => ({ ...n, tipo: 'npc', chave: `n${n.id}`, poder: meu }))
  const lista = npcs.map((x) => ({ ...x, sel: x.chave === alvoSel })) // os abrigos de jogadores ficam na aba PVP
  const x = e.saque.exp
  // a expedição andando no mapa: p vai de 0 (abrigo) a 1 (alvo) e volta, lido a cada quadro
  if (x) lista.push({ tipo: 'rota', chave: 'rota', id: x.alvo.id, x: x.alvo.x, y: x.alvo.y, get p() { const ex = e.saque.exp; if (!ex) return 0; const f = 1 - ex.resta / ex.total; return ex.fase === 'ida' ? f : 1 - f } })
  return lista
}
// Defensores de um acampamento em palavras: "3 saqueadores, portão e torre".
const NOME_FORCA = { bandido: ['saqueador', 'saqueadores'], portao: ['portão', 'portões'], torre: ['torre', 'torres'] }
function forcasTexto(fs) {
  const n = {}
  for (const l of fs) n[l.raridade] = (n[l.raridade] ?? 0) + 1
  const partes = Object.entries(n).map(([k, q]) => (q > 1 ? `${q} ${NOME_FORCA[k]?.[1] ?? k}` : NOME_FORCA[k]?.[0] ?? k))
  return partes.length > 1 ? `${partes.slice(0, -1).join(', ')} e ${partes.at(-1)}` : partes[0] ?? 'ninguém'
}
const CHANCE_SAQUE = [[0.85, 'Fácil', 'mais'], [0.5, 'Equilibrado', ''], [0.15, 'Difícil', 'menos'], [-1, 'Quase impossível', 'menos']]
const rotuloChance = (c) => CHANCE_SAQUE.find(([min]) => c > min)
const livresParaSaque = () => e.grupo.filter((h) => M.saudavel(h) && !e.equipe.includes(h.id)).sort((a, b) => M.poder(e, b) - M.poder(e, a))
const podeExpedicao = () => e.saque.cargas >= 1 && !e.saque.exp && (M.membros(e).length > 0 || livresParaSaque().length > 0)
// A luta de uma expedição é refeita da semente: o save guarda só os lutadores.
const lutaDe = (u) => { const b = S.lutaDaExpedicao(u.a, u.d, u.semente); return { expedicao: true, nome: u.nome ?? u.alvo.nome, vitoria: u.vitoria, luta: { a: u.a, d: b.d, golpes: b.golpes } } }
function cartaoAlvo(x) {
  if (x.tipo === 'rota') return ''
  const minha = M.lutadoresDe(e, M.membros(e))
  const [, rotulo, cls] = minha.length ? rotuloChance(M.chanceContra(minha, x.forcas)) : [0, 'sem equipe de luta agora', 'mut']
  const pode = podeExpedicao()
  const ida = S.tempoIda(x)
  const rende = x.tipo === 'npc' ? `<p class="mut">Pode render até</p><p class="custo">${valores(Object.fromEntries(Object.entries(x.estoque).map(([k, v]) => [k, Math.floor(v * S.LEVA_MAX)])))}</p>` : `<p class="mut">Leva até ${S.LEVA_MAX * 100}% do estoque que o Depósito dele não protege.</p>`
  return `<article class="cartao alvo ${x.sel ? 'sel' : ''}" id="alvo-${x.chave}" style="--c:${x.tipo === 'npc' ? '#c4541f' : '#437a9c'}">${desenho(x.tipo === 'npc' ? 'saquear' : 'grupo')}<div>
    <h3>${esc(x.nome)} <small class="mut">${x.tipo === 'npc' ? 'acampamento' : 'jogador'}, Central ${x.central}</small></h3>
    <p>Defendem: <b>${forcasTexto(x.forcas)}</b>. Contra sua equipe: <span class="${cls}">${rotulo}</span></p>
    <p class="mut">Caminho: ${tempo(ida)} para ir e ${tempo(ida)} para voltar (mais, se alguém desmaiar)${S.fatorDistancia(x) > 1.05 ? `. Longe: rende ${fmt((S.fatorDistancia(x) - 1) * 100)}% a mais` : ''}</p>${rende}
    <div class="acoes">${botao('expedicao', `Saquear <small>${e.saque.cargas} de ${S.CARGAS}</small>`, { id: x.id }, `class="forte" ${pode ? '' : 'disabled'}`)}</div></div></article>`
}
// Aba PVP: atacar outros jogadores, pelo apelido ou pelos abrigos ao alcance. Gasta os mesmos saques guardados.
const FORCAS = [[1.3, 'Fácil', 'mais'], [1, 'Equilibrado', ''], [0.75, 'Difícil', 'menos'], [0, 'Quase impossível', 'menos']]
function cartaoJogador(j, meu) {
  const [, rotulo, cls] = FORCAS.find(([min]) => meu / Math.max(1, j.poder) >= min)
  const pode = e.saque.cargas >= 1 && M.membros(e).length >= 1
  return `<article class="cartao alvo" style="--c:#437a9c">${desenho('grupo')}<div><h3>${esc(j.apelido)} <small class="mut">Central ${j.central}</small></h3>
    <p>Poder da equipe <b>${fmt(j.poder)}</b> contra o seu <b>${fmt(meu)}</b>: <span class="${cls}">${rotulo}</span></p>
    <div class="acoes">${botao('saquear', `Atacar <small>${e.saque.cargas} de ${S.CARGAS}</small>`, { t: 'jogador', id: j.apelido }, `class="forte" ${pode ? '' : 'disabled'}`)}${conta && M.abrigoAberto(e) ? botao('verAnuncios', 'Ver anúncios', { id: j.apelido }) : ''}</div></div></article>`
}
// ---------- Forja ----------
function abaForja() {
  if (!M.oficinaAberta(e)) return `<h2>Forja</h2><p class="mut">Abre depois da fase ${M.nomeFase(M.OFICINA)}, junto com a Oficina. Na Forja você junta 4 itens para tentar subir de raridade e refina itens para deixá-los mais fortes.</p>`
  const modos = `<div class="filtros">${botao('forjaModo', 'Combinar', { v: 'combinar' }, `aria-pressed="${forja.modo === 'combinar'}"`)}${botao('forjaModo', 'Refinar', { v: 'refinar' }, `aria-pressed="${forja.modo === 'refinar'}"`)}</div>`
  return `<h2>Forja</h2>${modos}${forja.modo === 'refinar' ? forjaRefinar() : forjaCombinar()}`
}
const doFiltroDaForja = (it) => !forja.cat || I.CATALOGO.get(it.nome).categoria === forja.cat
function filtrosDaForja(lista) {
  const n = (k) => lista.filter((it) => !k || I.CATALOGO.get(it.nome).categoria === k).length
  return `<div class="filtros">${botao('forjaFiltro', `Tudo <span class="mut">${n('')}</span>`, { v: '' }, `aria-pressed="${!forja.cat}"`)}${Object.entries(CATEGORIAS).map(([k, nome]) => botao('forjaFiltro', `${nome} <span class="mut">${n(k)}</span>`, { v: k }, `aria-pressed="${forja.cat === k}"`)).join('')}</div>`
}
function forjaCombinar() {
  const r = forja.rar
  const x = I.RARIDADES.get(r), cima = I.RARIDADES.get(M.acimaDe(r))
  const livres = e.mochila.filter((it) => it.raridade === r && M.podeCombinar(it)).sort((a, b) => I.forcaItem(a) - I.forcaItem(b) || a.id - b.id)
  forja.sel = forja.sel.filter((id) => livres.some((it) => it.id === id))
  const escolhidos = forja.sel.map((id) => livres.find((it) => it.id === id))
  const chips = Object.keys(M.COMBINA).map((k) => {
    const c = I.RARIDADES.get(k)
    return botao('forjaRar', `<b>${c.name}</b><small>${pct(M.COMBINA[k] * 100)} → ${I.RARIDADES.get(M.acimaDe(k)).name}</small>`, { v: k }, `class="chip" style="--c:${c.color}" aria-pressed="${k === r}"`)
  }).join('')
  const vagas = [0, 1, 2, 3].map((i) => {
    const it = escolhidos[i]
    return it ? botao('forjaItem', `${desenho(iconeDoItem(it))}<small>${it.nome}</small>`, { id: it.id }, `class="vaga cheia" style="--c:${x.color}" aria-label="Tirar ${it.nome}"`) : '<span class="vaga" aria-hidden="true">+</span>'
  }).join('')
  const erros = e.garantia[r] ?? 0
  const certo = erros >= M.GARANTIA
  const chance = certo ? 100 : M.COMBINA[r] * 100
  const barra = Array.from({ length: M.GARANTIA }, (_, i) => `<i class="${i < erros ? 'cheio' : ''}"></i>`).join('')
  const iguais = M.itemComQuatro(e, r)
  return `<div class="chips">${chips}</div>
    <div class="combinar">
      <div class="vagas">${vagas}</div>
      <div class="resultado" style="--c:${cima.color}"><b>${pct(chance)}</b><span>${cima.name}</span><small>${certo ? 'garantido pela garantia' : `${pct(100 - chance)}: volta 1 ${x.name}`}</small></div>
      <div class="garantia"><div class="linha"><b>Garantia</b><span>${erros}/${M.GARANTIA}</span></div><div class="segmentos">${barra}</div>
        <p class="mut">${certo ? `A próxima combinação de ${x.name} sobe com certeza.` : `Mais ${M.GARANTIA - erros} ${M.GARANTIA - erros > 1 ? 'erros' : 'erro'} seguidos e vem ${cima.name} garantido.`}</p></div>
    </div>
    <div class="acoes">${botao('forjaFracos', 'Escolher os 4 mais fracos', {}, livres.length >= 4 ? '' : 'disabled')}${botao('forjaCombinar', 'Combinar', {}, `class="forte" ${escolhidos.length === 4 ? '' : 'disabled'}`)}${botao('forjaIguais', 'Combinar 4 iguais', {}, iguais ? `title="${iguais}"` : 'disabled')}${botao('forjaTodos', 'Combinar todos', {}, livres.length >= 4 ? '' : 'disabled')}</div>
    <p class="mut">Os 4 somem e viram 1 item, com o maior nível entre eles. Com 4 do mesmo item, o resultado é desse item (ou do mesmo tipo, se subir); misturados, é do tipo de um dos 4. Não entram itens equipados nem refinados. Relíquia é a raridade mais alta e não combina.</p>
    <h3>${x.name} na mochila <small class="mut">${livres.length} ${livres.length === 1 ? 'item' : 'itens'}</small></h3>
    ${livres.length ? filtrosDaForja(livres) : ''}
    ${livres.filter(doFiltroDaForja).length ? `<div class="lista">${livres.filter(doFiltroDaForja).map((it) => item(it, botao('forjaItem', forja.sel.includes(it.id) ? 'Tirar' : 'Escolher', { id: it.id }, forja.sel.includes(it.id) ? 'class="forte"' : forja.sel.length >= 4 ? 'disabled' : ''))).join('')}</div>` : livres.length ? '<p class="mut">Nenhum item desse tipo nesta raridade.</p>' : `<p class="mut">Nenhum item ${x.name} na mochila pode combinar agora.</p>`}`
}
function forjaRefinar() {
  const equipados = e.grupo.flatMap((h) => Object.values(h.equip).map((it) => [it, h]))
  const lista = [...equipados, ...e.mochila.map((it) => [it, null])].sort((a, b) => !!b[1] - !!a[1] || I.forcaItem(b[0]) - I.forcaItem(a[0]))
  return `<p class="mut">Cada refino dá +${fmt(I.REFINO_GANHO * 100)}% nos atributos base do item (os afixos não mudam). Do +1 ao +${I.REFINO_SUCATA} usa sucata, e o custo dobra a cada nível. Do +${I.REFINO_SUCATA + 1} ao +${I.REFINO_MAX} também gasta peças, que só a Fábrica do abrigo produz (${fmt(I.pecasDoRefino(I.REFINO_SUCATA))} no +${I.REFINO_SUCATA + 1}, dobrando a cada nível). Você tem ${fmt(e.abrigo.rec.pecas)} peças.</p>
    ${filtrosDaForja(lista.map(([it]) => it))}
    <div class="lista">${lista.filter(([it]) => doFiltroDaForja(it)).map(([it, h]) => item(it, `${h ? `<span class="mut">Com ${h.nome}</span><br>` : ''}${refino(it)}`)).join('') || '<p class="mut">Nenhum item desse tipo.</p>'}</div>`
}
// Mostra o resultado de uma ou mais combinações.
// usados: os 4 itens que entraram, quando foi uma combinação só.
function mostrarCombinacao(resultados, usados = []) {
  const feitos = (resultados ?? []).filter(Boolean)
  if (!feitos.length) return
  if (feitos.length === 1) {
    const { subiu, item: it } = feitos[0]
    const antes = usados[0] ? I.RARIDADES.get(usados[0].raridade) : rar(it)
    const erros = e.garantia[antes.id] ?? 0
    const entrada = usados.length ? `<div class="forjou">${usados.map((u) => `<span class="usado" style="--c:${rar(u).color}" title="${u.nome}">${desenho(iconeDoItem(u))}<small>${u.nome}</small></span>`).join('')}<b class="seta" aria-hidden="true">→</b></div>` : ''
    return abrirCaixa(`<div class="combinou ${subiu ? 'subiu' : 'falhou'}"><h2>${subiu ? 'Deu certo: subiu de raridade!' : 'Não subiu desta vez'}</h2>
      <p>${subiu ? `Os 4 itens ${antes.name} viraram um item novo ${rar(it).name}.` : `Os 4 itens ${antes.name} viraram 1 item ${rar(it).name}. Garantia: ${erros} de ${M.GARANTIA}${erros >= M.GARANTIA ? ', a próxima sobe com certeza' : ''}.`}</p>
      ${entrada}<div class="lista">${item(it, subiu ? '<span class="mais">Item novo</span>' : '<span class="mut">Voltou</span>')}</div></div>`)
  }
  const subiram = feitos.filter((r) => r.subiu).length
  abrirCaixa(`<h2>${feitos.length} combinações</h2><p>${subiram ? `${subiram} ${subiram > 1 ? 'subiram' : 'subiu'} de raridade.` : 'Nenhuma subiu de raridade desta vez.'}</p>
    <div class="lista">${feitos.map((r) => item(r.item, r.subiu ? '<span class="mais">Subiu</span>' : '<span class="mut">Não subiu</span>')).join('')}</div>`)
}
// Combina 4 itens e mostra a janela do resultado com os 4 que entraram.
function combinarEMostrar(ids) {
  const usados = ids.map((id) => e.mochila.find((it) => it.id === id)).filter(Boolean).map((it) => ({ ...it }))
  mostrarCombinacao([agir('combinar', ids)], usados)
}
const doFiltroDePets = (p) => (!filtroPets.raridade || p.raridade === filtroPets.raridade) && (!filtroPets.familia || Pt.PETS.get(p.nome).familia === filtroPets.familia)
let soltarOpcoes = [] // ids de cada opção da janela Soltar em massa
// Quem pode sair no Dispensar em massa: fora da equipe, sem trabalho no abrigo, sem saque e sem ferida.
const podeDispensarJa = (h) => !e.equipe.includes(h.id) && !h.fora && !h.ferido && !trabalhoDo(h)
let dispensarOpcoes = []

function abaPvp() {
  if (!M.saqueAberto(e)) return `<h2>PVP</h2><p class="mut">Com a Central de Comando no nível ${S.SAQUE_CENTRAL}, sua equipe pode atacar abrigos de outros jogadores. Eles também podem atacar o seu.</p>`
  const s = e.saque
  const cabeca = `<div class="linha"><div><h2>PVP</h2><p class="mut">${s.cargas} de ${S.CARGAS} ataques guardados (os mesmos do Saquear)${s.cargas < S.CARGAS ? `, mais um em <span data-recarga>${tempo(s.recarga)}</span>` : ''}. Sua equipe luta contra a equipe do outro jogador e o portão do abrigo. Se perder, volta ferida.</p></div></div>`
  if (!conta) return `${cabeca}<p class="mut">Entre numa conta para atacar outros jogadores.</p>`
  if (jogadores.erro) return `${cabeca}<p class="mut">${jogadores.erro}</p>`
  if (!jogadores.apelido) return `${cabeca}<p class="mut">Escolha um apelido no Ranking para atacar outros jogadores: é o nome que eles vão ver.</p>`
  const escudo = jogadores.escudo && jogadores.escudo > Date.now() ? `<p class="mais">Seu abrigo está protegido de ataques por mais ${tempo((jogadores.escudo - Date.now()) / 1000)}.</p>` : ''
  const meu = M.poderDaEquipe(e)
  const lutas = s.registro.filter((r) => r.jogador).slice(0, 5).map((r) => {
    const frase = r.tipo === 'feito' ? (r.vitoria ? `Você venceu ${esc(r.nome)}` : `${esc(r.nome)} segurou seu ataque`) : r.vitoria ? `${esc(r.nome)} venceu seu abrigo` : `Você segurou ${esc(r.nome)}`
    return `<li class="${(r.tipo === 'feito') === r.vitoria ? 'bom' : 'ruim'}"><b>${frase}</b><span class="mut">há ${tempo(s.tempo - r.em + 1)}</span>${Object.keys(r.valores).length ? `<span class="custo">${r.tipo === 'feito' ? '+' : '−'} ${valores(r.valores)}</span>` : ''}</li>`
  }).join('')
  return `${cabeca}${escudo}${`<div class="porapelido"><label for="apelidoalvo">Atacar um jogador pelo apelido</label><div><input id="apelidoalvo" data-k="apelidoalvo" maxlength="16" autocomplete="off" spellcheck="false" placeholder="Apelido" value="${esc(apelidoAlvo)}">${botao('atacarNome', 'Atacar', {}, 'class="forte"')}</div><small class="mut">Vale a mesma regra do mapa: Central de Comando até 2 níveis de diferença e abrigo sem proteção. A luta é sua equipe contra a equipe dele e o portão do abrigo.</small></div>`}
    <h3>Abrigos ao seu alcance</h3>${jogadores.lista.length ? `<div class="lista">${jogadores.lista.map((j) => cartaoJogador(j, meu)).join('')}</div>` : '<p class="mut">Nenhum abrigo de jogador com a Central parecida está sem proteção agora.</p>'}
    ${lutas ? `<h3>Últimas lutas</h3><ul class="registro">${lutas}</ul>` : ''}`
}
// A expedição em andamento (ou a última), no alto da aba Saquear.
function painelExpedicao() {
  const x = e.saque.exp, u = e.saque.ultima
  if (!x) return u ? `<p class="mut expedicao-fim">Última expedição: ${esc(u.nome)}, ${u.vitoria ? 'vitória' : 'derrota'}. ${botao('verLuta', 'Ver a luta', { q: 'ultima' })}</p>` : ''
  const quem = x.ids.map((id) => M.doGrupo(e, id)).filter(Boolean)
  const frase = x.fase === 'ida' ? `A caminho de <b>${esc(x.alvo.nome)}</b>`
    : `Voltando de <b>${esc(x.alvo.nome)}</b>: ${x.vitoria ? '<span class="mais">venceu a luta</span>' : '<span class="menos">foi repelida</span>'}${x.caidos.length ? `. ${x.caidos.length === 1 ? 'Um desmaiado atrasa' : `${x.caidos.length} desmaiados atrasam`} a volta` : ''}`
  return `<section class="expedicao"><div class="fotos">${quem.map((h) => `<span class="foto${x.caidos?.includes(h.id) ? ' caiu' : ''}" title="${esc(h.nome)}">${retrato(h)}</span>`).join('')}</div>
    <div><p>${frase}</p><span class="barra"><i data-exp-barra style="width:${(100 * (1 - x.resta / x.total)).toFixed(1)}%"></i></span>
    <p class="mut">${x.fase === 'ida' ? 'Chega' : 'Volta'} em <b data-exp-resta>${relogio(x.resta)}</b>${x.equipe ? '. A equipe de luta saiu da luta até voltar.' : '. A equipe de luta continua lutando.'}</p></div>
    ${x.fase === 'volta' ? botao('verLuta', 'Ver a luta', { q: 'exp' }) : ''}</section>`
}
// Janela para escolher quem vai saquear um acampamento.
let escolhaSaque = null // { id, modo: 'equipe' | 'outro', ids }
function abrirExpedicao() {
  const x = e.saque.alvos.find((a) => a.id === escolhaSaque?.id)
  if (!x) { if ($('caixa').open) $('caixa').close(); return }
  const livres = livresParaSaque()
  const equipe = M.membros(e)
  escolhaSaque.ids = escolhaSaque.ids.filter((id) => livres.some((h) => h.id === id))
  const hs = escolhaSaque.modo === 'equipe' ? equipe : escolhaSaque.ids.map((id) => M.doGrupo(e, id))
  const [, rotulo, cls] = hs.length ? rotuloChance(M.chanceContra(M.lutadoresDe(e, hs), x.forcas)) : [0, 'escolha quem vai', 'mut']
  const ida = S.tempoIda(x)
  const cartao = (h, sel, extra) => `<article class="cartao${sel ? ' sel' : ''}" style="--c:${rar(h).color}">${retrato(h)}<div><h3>${h.nome}</h3><p class="mut">${M.FUNCOES[M.funcao(h)]} · Poder ${fmt(M.poder(e, h))}${trabalhoDo(h) ? `<br>Trabalha: ${trabalhoDo(h)} (deixa o posto)` : ''}</p></div>${extra}</article>`
  const corpo = escolhaSaque.modo === 'equipe'
    ? `<p class="mut">A equipe de luta sai da luta até voltar. A fase de zumbis fica parada.</p><div class="lista">${equipe.map((h) => cartao(h, true, '')).join('')}</div>`
    : `<p class="mut">Escolha até ${M.EQUIPE_MAX} de quem está fora da equipe. A equipe de luta continua lutando.</p><div class="lista">${livres.map((h) => { const sel = escolhaSaque.ids.includes(h.id); return cartao(h, sel, botao('quemSaque', sel ? 'Vai' : 'Escolher', { id: h.id }, `aria-pressed="${sel}"${sel ? ' class="forte"' : ''}${!sel && escolhaSaque.ids.length >= M.EQUIPE_MAX ? ' disabled' : ''}`)) }).join('') || '<p class="mut">Ninguém saudável fora da equipe.</p>'}</div>`
  abrirCaixa(`<div class="expedir"><h2>Expedição a ${esc(x.nome)}</h2>
    <p>Defendem: <b>${forcasTexto(x.forcas)}</b>. Caminho: ${tempo(ida)} para ir e ${tempo(ida)} para voltar, mais ${S.ATRASO_DESMAIO * 100}% para cada um que desmaiar.</p>
    <div class="filtros">${botao('modoSaque', 'Equipe de luta', { v: 'equipe' }, `aria-pressed="${escolhaSaque.modo === 'equipe'}"${equipe.length ? '' : ' disabled'}`)}${botao('modoSaque', 'Outro time', { v: 'outro' }, `aria-pressed="${escolhaSaque.modo === 'outro'}"${livres.length ? '' : ' disabled'}`)}</div>
    ${corpo}<p>Chance: <span class="${cls}">${rotulo}</span></p>
    <div class="acoes">${botao('enviarSaque', 'Enviar expedição', {}, `class="forte"${hs.length ? '' : ' disabled'}`)}</div></div>`)
}
function abaSaque() {
  if (!M.saqueAberto(e)) return `<h2>Saquear</h2><p class="mut">Com a Central de Comando no nível ${S.SAQUE_CENTRAL}, sua equipe pode saquear acampamentos e abrigos de outros jogadores. Eles também podem saquear o seu.</p>`
  const s = e.saque
  const opcoes = `<div class="filtros">${[['mapa', 'Mapa'], ['defesa', 'Sua defesa'], ['registro', 'Registro']].map(([k, n]) => botao('opcaoSaque', n, { v: k }, `aria-pressed="${opcaoSaque === k}"`)).join('')}</div>`
  const cabeca = `<div class="linha"><div><h2>Saquear</h2><p class="mut">${s.cargas} de ${S.CARGAS} saques guardados${s.cargas < S.CARGAS ? `, mais um em <span data-recarga>${tempo(s.recarga)}</span>` : ''}. A expedição anda até o alvo, luta contra os saqueadores e as estruturas e volta com o saque. Quem desmaia é carregado e deixa a volta mais lenta.</p></div></div>${painelExpedicao()}${opcoes}`
  if (opcaoSaque === 'defesa') {
    const esc_ = jogadores.escudo && jogadores.escudo > Date.now() ? `<p class="mais">Seu abrigo está protegido de saques por mais ${tempo((jogadores.escudo - Date.now()) / 1000)}.</p>` : ''
    return `${cabeca}<section class="defesa"><h3>Seu abrigo contra saques</h3><p>Defesa <b>${fmt(M.defesaSaque(e))}</b>: Muros, Torre de Vigia, Armadilhas e quem trabalha neles, mais o básico da Central.</p>
      <p class="mut">O Depósito protege ${fmt(A.protegido(e.abrigo) * 100)}% do estoque e da sucata. Um saque leva até ${S.LEVA_MAX * 100}% do resto. Depois de saqueado, o abrigo fica ${S.ESCUDO / 3600} horas protegido.</p>${esc_}
      <p class="mut">Hoje um saque levaria até:</p><p class="custo">${valores(Object.fromEntries(Object.entries(M.estoqueExposto(e)).map(([k, v]) => [k, Math.floor(v * S.LEVA_MAX)])))}</p></section>`
  }
  if (opcaoSaque === 'registro') {
    const linhas = s.registro.map((r) => {
      const frase = r.tipo === 'feito' ? (r.vitoria ? `Você saqueou ${esc(r.nome)}` : `${esc(r.nome)} repeliu sua equipe`) : r.vitoria ? `${esc(r.nome)} saqueou seu abrigo` : `Você repeliu ${esc(r.nome)}`
      const bom = (r.tipo === 'feito') === r.vitoria
      return `<li class="${bom ? 'bom' : 'ruim'}"><b>${frase}</b><span class="mut">há ${tempo(s.tempo - r.em + 1)}</span>${Object.keys(r.valores).length ? `<span class="custo">${r.tipo === 'feito' ? '+' : '−'} ${valores(r.valores)}</span>` : ''}</li>`
    }).join('')
    return `${cabeca}${linhas ? `<ul class="registro">${linhas}</ul>` : '<p class="mut">Nenhum saque ainda.</p>'}`
  }
  const alvos = alvosDoMapa()
  const aviso = 'Abrigos de outros jogadores ficam na aba PVP.'
  const ordem = [...alvos].sort((a, b) => b.sel - a.sel)
  return `${cabeca}<div class="mapasaque"><canvas id="mapasaque" width="${MAPA.largura}" height="${MAPA.altura}" data-mapa role="img" aria-label="Mapa do estado com seu abrigo no centro e os alvos em volta"></canvas>
    <p class="mut legenda"><span class="m npc"></span>Acampamento. Os acampamentos ficam nas vilas do estado: quanto mais longe do seu abrigo, mais demora a viagem (de ${tempo(S.IDA_PERTO)} a ${tempo(S.IDA_LONGE)} para ir) e mais ele rende. Toque num alvo no mapa para ver os detalhes. O mapa troca os acampamentos a cada ${S.RENOVA / 3600} horas (próxima troca em <span data-renova>${tempo(s.renova)}</span>).</p></div>
    ${aviso ? `<p class="mut">${aviso}</p>` : ''}<div class="lista">${ordem.map(cartaoAlvo).join('')}</div>`
}
let apelidoAlvo = ''
async function buscarJogadores(forcar = false) {
  if (!conta || !e || !M.saqueAberto(e) || (!forcar && Date.now() - jogadores.em < 60000)) return
  jogadores.em = Date.now()
  const r = await pedir({ op: 'alvos' })
  if (r.status === 200) nomeDaAba(r.apelido)
  if (r.status === 200) jogadores = { lista: r.alvos ?? [], em: Date.now(), escudo: r.escudo_ate ? Date.parse(r.escudo_ate) : null, apelido: r.apelido, erro: '' }
  else jogadores = { ...jogadores, erro: 'Não deu para carregar os abrigos dos outros jogadores agora.' }
  desenhado = ''
}
function contarSaque(r) {
  if (!r) return
  avisar(r.vitoria ? `Saque em ${r.nome}` : `${r.nome} repeliu o saque`, r.vitoria ? `A equipe voltou com: ${Object.entries(r.valores).map(([k, v]) => `${fmt(v)} de ${NOME_SAQUE[k]}`).join(', ') || 'nada, o Depósito estava cheio'}.` : 'A equipe voltou ferida para o abrigo e se recupera em alguns minutos.', 'Continuar')
}
async function saquearJogador(apelido) {
  texto('situacao', 'Saqueando…')
  if ((await conta.enviar()) !== 'ok') return recado('Sem conexão com o servidor. Tente de novo.')
  const r = await pedir({ op: 'saquear', alvo: apelido, rev: conta.enviar.rev() })
  if (r.status === 200) { await abrirNuvem(false, true); if (r.resultado?.luta) await mostrarLuta(r.resultado); contarSaque(r.resultado); jogadores.em = 0; return buscarJogadores() }
  const motivo = { importada: IMPORTADA, pedidos: PEDIDOS, escudo: 'Esse abrigo está protegido de saques agora.', alvo: 'Esse abrigo não existe ou não está ao seu alcance (Central de Comando com mais de 2 níveis de diferença).', apelido: 'Escolha um apelido no Ranking primeiro.', rev: 'A partida mudou. Tente de novo.' }[r.erro] ?? 'O servidor não aceitou o saque. Tente de novo.'
  recado(motivo)
  jogadores.em = 0
  buscarJogadores(true)
}
// Avisa de saques sofridos desde a última vez que a pessoa viu.
function avisarSaques() {
  const novos = e.saque.registro.filter((r) => r.tipo === 'sofrido' && r.em > Number(localStorage.getItem('sobrevida-saque-visto') ?? -1))
  if (!novos.length) return
  localStorage.setItem('sobrevida-saque-visto', String(e.saque.registro[0].em))
  const perdeu = novos.filter((r) => r.vitoria)
  avisar(perdeu.length ? 'Seu abrigo foi saqueado' : 'Você repeliu um saque', novos.map((r) => r.vitoria ? `${r.nome} levou ${Object.entries(r.valores).map(([k, v]) => `${fmt(v)} de ${NOME_SAQUE[k]}`).join(', ') || 'nada'}.` : `${r.nome} tentou e foi repelido.`).join(' ') + (perdeu.length ? ` Seu abrigo fica protegido por ${S.ESCUDO / 3600} horas. Muros, Torre e Armadilhas seguram os próximos.` : ''), 'Entendi')
}
const petsTodos = () => [...e.pets, ...e.grupo.filter((h) => h.pet).map((h) => h.pet)]
const donoDe = (pet) => e.grupo.find((h) => h.pet === pet)
const familia = (pet) => Pt.FAMILIAS[Pt.PETS.get(pet.nome).familia].nome
function cartaoPet(pet, lado) {
  return `<article class="cartao" style="--c:${rar(pet).color}">${fotoPet(pet.nome)}<div><h3>${pet.nome}</h3><p class="mut">${familia(pet)} · ${rar(pet).name} · Qualidade ${pet.q} · nível ${pet.nv} de ${Pt.NIVEL_MAX}</p>
    <ul class="efeitos"><li>${Pt.textoPet(pet)}.</li><li class="afixo">${Pt.textoSecundario(pet)}.</li></ul><div class="acoes">${lado}</div></div></article>`
}
const treino = (p) => (p.nv < Pt.NIVEL_MAX ? botao('treinarPet', `Treinar<br><span class="mut">${fmt(Pt.custoTreino(p, e.recorde))}</span>`, { id: p.id }, `class="forte" data-preco="${Pt.custoTreino(p, e.recorde)}"`) : '<span class="mut">Nível máximo</span>')
function refino(it) {
  const rf = it.rf ?? 0
  if (!M.oficinaAberta(e)) return ''
  if (rf >= I.REFINO_MAX) return '<span class="mut">Refino máximo</span>'
  if (rf >= I.REFINO_SUCATA && !A.nivel(e.abrigo, 'Fábrica')) return `<span class="mut">+${rf + 1} precisa de peças: construa a Fábrica no abrigo</span>`
  return botao('refinar', `Refinar +${rf + 1}<span class="custo">${custos(M.custoRefinoTotal(it))}</span>`, { id: it.id }, M.podeRefinar(e, it) ? '' : 'disabled')
}
const diferenca = (n) => (Math.abs(n) < 0.5 ? '<span class="mut">igual</span>' : `<span class="${n > 0 ? 'mais' : 'menos'}">${n > 0 ? '+' : '−'}${fmt(Math.abs(n))} de força</span>`)

// ---------- Abas ----------

// Filtros da aba Sobreviventes. Situação: [nome, teste]. Ordem: [nome, comparação].
const ROTULO_FILTRO = { raridade: 'Raridade', situacao: 'Situação', ordem: 'Ordenar por' }
const SITUACOES = {
  equipe: ['Na equipe', (h) => e.equipe.includes(h.id)],
  livres: ['Fora da equipe', (h) => !e.equipe.includes(h.id) && M.saudavel(h)],
  feridos: ['Feridos', (h) => !!h.ferido],
  saque: ['Em saque', (h) => !!h.fora],
  trabalhando: ['Trabalhando', (h) => !!trabalhoDo(h)],
  ascender: ['Podem ascender', (h) => M.podeSubir(h) && M.copias(e, h).length >= M.copiasPara(h)],
}
const ORDENS = {
  poder: ['Poder', (a, b) => M.poder(e, b) - M.poder(e, a)],
  nivel: ['Nível', (a, b) => b.nivel - a.nivel],
  qualidade: ['Qualidade', (a, b) => b.qualidade - a.qualidade],
  raridade: ['Raridade', (a, b) => rar(b).i - rar(a).i],
  nome: ['Nome', (a, b) => a.nome.localeCompare(b.nome, 'pt-BR')],
}

// ---------- Mercado (o comerciante NPC) ----------
function podeNegociar(o) {
  const a = e.abrigo
  if (o.k === 'venda') return a.rec[o.r] >= o.q
  if (o.k === 'bau') return e.sucata >= o.preco && e.baus.length < M.BAUS_MAX
  return e.sucata >= o.preco && a.rec[o.r] + o.q <= A.estoqueMax(a)
}
function porqueNao(o) {
  const a = e.abrigo
  if (o.resta <= 0) return 'Esgotado nesta visita'
  if (o.k === 'venda') return `Você tem ${fmt(a.rec[o.r])}`
  if (o.k === 'bau' && e.baus.length >= M.BAUS_MAX) return 'Baús cheios'
  if (e.sucata < o.preco) return 'Falta sucata'
  return 'Depósito cheio'
}
function abaMercado() {
  if (!M.abrigoAberto(e)) return `<h2>Mercado</h2><p class="mut">Um comerciante passa pelo abrigo trocando recursos por sucata. O abrigo abre depois da fase ${M.nomeFase(A.ABRIGO)}.</p>`
  const m = e.mercado
  if (!m.ofertas.length) return '<h2>Mercado</h2><p class="mut">O comerciante está chegando.</p>'
  const falta = Math.ceil(m.renova / 60), h = Math.floor(falta / 60), min = falta % 60
  const cartao = (o, i) => {
    const ok = o.resta > 0 && podeNegociar(o)
    const arte = o.k === 'bau' ? arteBau(o.r) : desenho(o.r)
    const nome = o.k === 'bau' ? M.BAUS[o.r].nome : `${fmt(o.q)} de ${NOME_REC[o.r]}`
    const preco = o.k === 'venda' ? `<b class="ganha">+${fmt(o.preco)}</b> de sucata` : `<b>${fmt(o.preco)}</b> de sucata`
    const rotulo = o.k === 'venda' ? 'Vender' : 'Comprar'
    return `<article class="oferta${ok ? '' : ' sem'}"${o.k === 'bau' ? ` style="--c:${I.RARIDADES.get(o.r).color}"` : ''}>${arte}<div><h3>${nome}</h3><p>${desenho('sucata')}${preco}</p>
      <small class="mut">${o.resta > 0 ? `${o.resta} ${o.resta > 1 ? 'vezes' : 'vez'} nesta visita` : ''}</small></div>
      ${botao('negociar', ok ? rotulo : porqueNao(o), { i }, `class="forte" ${ok ? '' : 'disabled'}`)}</article>`
  }
  const grupo = (titulo, sub, k) => `<section class="balcao"><h3>${titulo}</h3><p class="mut">${sub}</p><div class="ofertas">${m.ofertas.map((o, i) => [o, i]).filter(([o]) => o.k === k).map(([o, i]) => cartao(o, i)).join('')}</div></section>`
  return `<div class="linha"><div><h2>Mercado</h2><p class="mut">O comerciante fica no abrigo por um dia e troca recursos por sucata. Volta com ofertas novas em ${[h && `${h} h`, min && `${min} min`].filter(Boolean).join(' ') || 'instantes'}.</p></div><div class="estoque mini">${desenho('sucata')}<b>${fmt(e.sucata)}</b></div></div>
    ${grupo('Ele vende', `Recursos para o abrigo, até o limite do Depósito (${fmt(A.estoqueMax(e.abrigo))}).`, 'compra')}
    ${grupo('Ele compra', `Paga ${Math.round(M.MERCADO_VENDA * 100)}% do que cobraria.`, 'venda')}
    ${grupo('Baú da visita', 'Um só por visita.', 'bau')}
    ${secaoTroca()}`
}

// ---------- Troca entre jogadores: recursos por sucata. O servidor guarda os anúncios, então só funciona com conta. ----------
let bolsa = { anuncios: [], meus: [], historico: [], apelido: null, em: 0, filtro: '', erro: '', lendo: false }
const anuncioNovo = { tipo: 'rec', r: 'comida', q: '', preco: '', item: null, pet: null } // item: id na mochila; pet: id no canil
async function buscarAnuncios(forcar = false) {
  if (!conta || !e || !M.abrigoAberto(e) || bolsa.lendo || (!forcar && Date.now() - bolsa.em < 30000)) return
  bolsa.lendo = true
  const r = await pedir({ op: 'anuncios', r: bolsa.filtro || null })
  bolsa = r.status === 200
    ? { ...bolsa, anuncios: r.anuncios ?? [], meus: r.meus ?? [], historico: r.historico ?? bolsa.historico, apelido: r.apelido, em: Date.now(), erro: '', lendo: false }
    : { ...bolsa, em: Date.now(), erro: 'Não deu para carregar os anúncios agora.', lendo: false }
  desenhado = ''
}
const NOVA = 'O Mercado entre jogadores e as doações abrem 3 dias depois de criar a conta, com a Central de Comando no nível 3.'
const PEDIDOS = 'Pedidos demais seguidos. Espere um minuto e tente de novo.'
const IMPORTADA = 'Sua partida veio do navegador já avançada e o servidor não viu como ela foi jogada. Por isso ela não negocia, não doa, não saqueia e não golpeia o chefão. Para jogar com tudo, comece uma partida nova na conta.'
const MOTIVO_TROCA = {
  apelido: 'Escolha um apelido no Ranking primeiro.', importada: IMPORTADA, pedidos: PEDIDOS, nova: NOVA, cheio: `Você já tem ${M.TROCA_ANUNCIOS} anúncios abertos.`, anuncio: 'Esse anúncio já foi vendido ou retirado.',
  compra: 'Falta sucata ou espaço no Depósito.', deposito: 'Sem espaço no Depósito para receber de volta.',
  compraItem: 'Falta sucata, lugar na mochila ou recorde para usar esse item.', mochila: 'Sem lugar na mochila para receber de volta.',
  compraPet: 'Falta sucata ou lugar no canil.', canil: 'Sem lugar no canil para receber de volta.', nada: 'Nenhuma venda para receber.', rev: 'A partida mudou. Tente de novo.',
}
async function pedirTroca(corpo, feito) {
  texto('situacao', 'Falando com o Mercado…')
  if ((await conta.enviar()) !== 'ok') return recado('Sem conexão com o servidor. Tente de novo.')
  const r = await pedir({ ...corpo, rev: conta.enviar.rev() })
  if (r.status === 200) { await abrirNuvem(false, true); recado(feito(r.resultado)) }
  else recado(MOTIVO_TROCA[r.erro] ?? 'O servidor não aceitou agora. Tente de novo.')
  await buscarAnuncios(true)
}
const itemEscolhido = () => e.mochila.find((x) => x.id === anuncioNovo.item) ?? null
const petEscolhido = () => e.pets.find((x) => x.id === anuncioNovo.pet) ?? null
function contaDoAnuncio() {
  const { r, q, preco } = anuncioNovo, n = Math.floor(Number(q)), v = Math.floor(Number(preco))
  const taxa = v >= 1 ? `Você recebe ${fmt(M.liquidoDaTroca(v))} quando vender (taxa de ${M.TROCA_TAXA * 100}%).` : `O Mercado fica com ${M.TROCA_TAXA * 100}% de cada venda.`
  const media = (tipo, chave, unidade = '') => { const h = precoMedio(tipo, chave); return h ? ` Média dos últimos 7 dias: ${fmtPreco(h.medio)}${unidade}.` : '' }
  if (anuncioNovo.tipo === 'pet') { const p = petEscolhido(); return p ? `Preço entre ${fmt(M.faixaDoPet(e, p)[0])} e ${fmt(M.faixaDoPet(e, p)[1])} de sucata.${media('pet', p.raridade)} ${taxa}` : `Escolha um pet solto no canil (o de um sobrevivente não entra). ${taxa}` }
  if (anuncioNovo.tipo === 'item') { const it = itemEscolhido(); return it ? `Preço entre ${fmt(M.faixaDoItem(it)[0])} e ${fmt(M.faixaDoItem(it)[1])} de sucata.${media('item', it.raridade)} ${taxa}` : `Escolha um item da mochila (equipados não entram). ${taxa}` }
  const [min, max] = M.faixaDaTroca(e, r, Math.max(M.TROCA_MIN, n || 0))
  return [`Você tem ${fmt(Math.floor(e.abrigo.rec[r]))}; mínimo de ${M.TROCA_MIN}.`, `Preço entre ${fmt(min)} e ${fmt(max)} de sucata.${media('recurso', r, ' por unidade')}`, v >= 1 ? `Você recebe ${fmt(M.liquidoDaTroca(v))} quando vender (taxa de ${M.TROCA_TAXA * 100}%).` : `O Mercado fica com ${M.TROCA_TAXA * 100}% de cada venda.`].join(' ')
}
// Anúncios de outros jogadores, prontos para comprar: recursos, itens e pets. Usado no Mercado e na janela de um abrigo do PVP.
function anuncioDeRecurso(a) {
  const falta = e.sucata < a.preco ? 'Falta sucata' : !M.cabeNoDeposito(e, a.recurso, a.quantidade) ? 'Depósito cheio' : ''
  return `<article class="oferta${falta ? ' sem' : ''}">${desenho(a.recurso)}<div><h3>${fmt(a.quantidade)} de ${NOME_REC[a.recurso]}</h3><p>${desenho('sucata')}<b>${fmt(a.preco)}</b> de sucata</p>
    <small class="mut">de ${esc(a.apelido)}, ${fmt(a.preco / a.quantidade)} cada</small></div>${botao('comprarAnuncio', falta || 'Comprar', { id: a.id }, `class="forte" ${falta ? 'disabled' : ''}`)}</article>`
}
function anuncioDeItem(a) {
  const falta = e.sucata < a.preco ? 'Falta sucata' : e.mochila.length >= M.MOCHILA_MAX ? 'Mochila cheia' : a.item.nv > e.recorde ? `Precisa de recorde ${M.nomeFase(a.item.nv)}` : ''
  return item(a.item, `<p class="preco-item">${desenho('sucata')}<b>${fmt(a.preco)}</b></p><small class="mut">de ${esc(a.apelido)}</small>${botao('comprarAnuncio', falta || 'Comprar', { id: a.id }, `class="forte" ${falta ? 'disabled' : ''}`)}`)
}
function anuncioDePet(a) {
  const falta = e.sucata < a.preco ? 'Falta sucata' : !M.oficinaAberta(e) ? 'Pets ainda fechados' : !M.podeReceberPet(e) ? 'Canil cheio' : ''
  return cartaoPet(a.pet, `<p class="preco-item">${desenho('sucata')}<b>${fmt(a.preco)}</b></p><small class="mut">de ${esc(a.apelido)}</small>${botao('comprarAnuncio', falta || 'Comprar', { id: a.id }, `class="forte" ${falta ? 'disabled' : ''}`)}`)
}
function listaDeAnuncios(lista) {
  const recursos = lista.filter((a) => a.recurso), itens = lista.filter((a) => a.item), pets = lista.filter((a) => a.pet)
  return `${recursos.length ? `<div class="ofertas">${recursos.map(anuncioDeRecurso).join('')}</div>` : ''}${itens.length ? `<div class="lista anuncios-itens">${itens.map(anuncioDeItem).join('')}</div>` : ''}${pets.length ? `<div class="lista anuncios-itens">${pets.map(anuncioDePet).join('')}</div>` : ''}`
}
// Janela com o que um jogador está vendendo, aberta pelo abrigo dele no PVP.
let vitrine = { nome: '', lista: [] }
async function verAnunciosDe(nome) {
  const titulo = `<h2>Anúncios de ${esc(nome)}</h2>`
  vitrine = { nome, lista: [] }
  abrirCaixa(`${titulo}<p class="mut">Carregando…</p>`)
  const r = await pedir({ op: 'anuncios', de: nome })
  if (vitrine.nome !== nome || !$('caixa').open) return
  if (r.status !== 200) return abrirCaixa(`${titulo}<p class="mut">Não deu para carregar os anúncios agora. Tente de novo.</p>`)
  vitrine.lista = r.anuncios ?? []
  abrirCaixa(`${titulo}${vitrine.lista.length ? `<p class="mut">${vitrine.lista.length} ${vitrine.lista.length === 1 ? 'anúncio aberto' : 'anúncios abertos'}. Você tem ${fmt(e.sucata)} de sucata.</p>${listaDeAnuncios(vitrine.lista)}` : `<p class="mut">${esc(nome)} não está vendendo nada agora.</p>`}`)
}

function secaoTroca() {
  const caixa = (corpo) => `<section class="balcao troca"><h3>Troca entre jogadores</h3>${corpo}</section>`
  if (!conta) return caixa('<p class="mut">Entre numa conta para anunciar recursos e comprar de outros sobreviventes.</p>')
  if (!bolsa.em) { buscarAnuncios(); return caixa('<p class="mut">Carregando os anúncios…</p>') }
  const vendidos = bolsa.meus.filter((a) => a.estado === 'vendido'), abertos = bolsa.meus.length - vendidos.length
  const receber = vendidos.reduce((s, a) => s + a.liquido, 0)
  const cabe = (a) => (a.pet ? M.podeReceberPet(e) : a.item ? M.podeReceberItem(e, a.item) : M.cabeNoDeposito(e, a.recurso, a.quantidade))
  const meus = bolsa.meus.map((a) => `<li>${a.pet ? fotoPet(a.pet.nome) : a.item ? desenho(iconeDoItem(a.item)) : desenho(a.recurso)}<span>${a.pet ? `<b style="color:${rar(a.pet).color}">${a.pet.nome}</b>` : a.item ? `<b style="color:${rar(a.item).color}">${a.item.nome}</b>` : `<b>${fmt(a.quantidade)} de ${NOME_REC[a.recurso]}</b>`}<small class="mut">por ${fmt(a.preco)} de sucata</small></span>
    ${a.estado === 'vendido' ? `<em class="mais">Vendido: +${fmt(a.liquido)}</em>` : botao('retirarAnuncio', 'Retirar', { id: a.id }, cabe(a) ? '' : `disabled title="${a.pet ? 'Sem lugar no canil' : a.item ? 'Sem lugar na mochila' : 'Sem espaço no Depósito'}"`)}</li>`).join('')
  const opcoes = Object.keys(M.PRECO).map((k) => `<option value="${k}" ${anuncioNovo.r === k ? 'selected' : ''}>${A.RECURSOS[k]} (${fmt(Math.floor(e.abrigo.rec[k]))})</option>`).join('')
  const novo = !bolsa.apelido ? '<p class="mut">Escolha um apelido no Ranking para anunciar.</p>'
    : abertos >= M.TROCA_ANUNCIOS ? `<p class="mut">Você já tem ${M.TROCA_ANUNCIOS} anúncios abertos. Retire um ou espere vender.</p>`
    : `<div class="filtros">${botao('tipoTroca', 'Recurso', { v: 'rec' }, `aria-pressed="${anuncioNovo.tipo === 'rec'}"`)}${botao('tipoTroca', 'Item', { v: 'item' }, `aria-pressed="${anuncioNovo.tipo === 'item'}"`)}${M.oficinaAberta(e) ? botao('tipoTroca', 'Pet', { v: 'pet' }, `aria-pressed="${anuncioNovo.tipo === 'pet'}"`) : ''}</div>
      ${anuncioNovo.tipo === 'pet' && petEscolhido() ? `<div class="lista">${cartaoPet(petEscolhido(), botao('escolherPetTroca', 'Trocar de pet'))}</div>` : ''}
      ${anuncioNovo.tipo === 'item' ? (itemEscolhido() ? `<div class="lista">${item(itemEscolhido(), botao('escolherItemTroca', 'Trocar de item'))}</div>` : '') : ''}
      <div class="anunciar">${anuncioNovo.tipo === 'pet' ? (petEscolhido() ? '' : botao('escolherPetTroca', 'Escolher pet do canil', {}, e.pets.length ? '' : 'disabled')) : anuncioNovo.tipo === 'item' ? (itemEscolhido() ? '' : botao('escolherItemTroca', 'Escolher item da mochila', {}, e.mochila.length ? '' : 'disabled')) : `<label>Recurso<select data-troca="r" data-k="trocar">${opcoes}</select></label>
      <label>Quantidade<input type="number" inputmode="numeric" min="${M.TROCA_MIN}" step="1" data-troca="q" data-k="trocaq" value="${esc(String(anuncioNovo.q))}"></label>`}
      <label>Preço em sucata<input type="number" inputmode="numeric" min="1" step="1" data-troca="preco" data-k="trocapreco" value="${esc(String(anuncioNovo.preco))}"></label>
      ${botao('anunciar', 'Anunciar', {}, 'class="forte"')}</div><p class="mut" id="contaanuncio">${contaDoAnuncio()}</p>`
  const filtros = `<div class="filtros">${botao('filtroTroca', 'Todos', { v: '' }, `aria-pressed="${!bolsa.filtro}"`)}${Object.keys(M.PRECO).map((k) => botao('filtroTroca', A.RECURSOS[k], { v: k }, `aria-pressed="${bolsa.filtro === k}"`)).join('')}${botao('filtroTroca', 'Itens', { v: 'item' }, `aria-pressed="${bolsa.filtro === 'item'}"`)}${botao('filtroTroca', 'Pets', { v: 'pet' }, `aria-pressed="${bolsa.filtro === 'pet'}"`)}</div>`
  return caixa(`<p class="mut">Anuncie recursos, itens e pets por sucata para outros sobreviventes. O que você anuncia sai do abrigo na hora e volta se você retirar o anúncio.</p>
    <div class="linha"><h4>Seus anúncios <span class="mut">${abertos} de ${M.TROCA_ANUNCIOS} abertos</span></h4>${receber ? botao('receberVendas', `Receber ${fmt(receber)} de sucata`, {}, 'class="forte"') : ''}</div>
    ${meus ? `<ul class="meus">${meus}</ul>` : '<p class="mut">Nenhum anúncio seu agora.</p>'}
    ${novo}
    ${historicoDoMercado()}
    <div class="linha"><h4>Anúncios de outros jogadores</h4>${botao('atualizarTroca', bolsa.lendo ? 'Carregando…' : 'Atualizar')}</div>
    ${filtros}${bolsa.erro ? `<p class="menos">${bolsa.erro}</p>` : ''}
    ${bolsa.anuncios.length ? listaDeAnuncios(bolsa.anuncios) : '<p class="mut">Nenhum anúncio aberto agora.</p>'}`)
}

// Preços das vendas entre jogadores nos últimos 7 dias, para ajudar a decidir quanto pedir.
document.addEventListener('toggle', (ev) => { if (ev.target.classList?.contains('historico')) bolsa.verHistorico = ev.target.open }, true) // o painel se redesenha: lembra se estava aberto
const precoMedio = (tipo, chave) => bolsa.historico.find((h) => h.tipo === tipo && h.chave === chave)
const fmtPreco = (x) => (x == null ? '–' : x < 10 ? x.toFixed(1).replace('.', ',') : fmt(Math.round(x)))
function historicoDoMercado() {
  if (!bolsa.historico.length) return '<p class="mut">Ainda não houve vendas entre jogadores nos últimos 7 dias.</p>'
  const nome = (h) => (h.tipo === 'recurso' ? `${desenho(h.chave)} ${A.RECURSOS[h.chave]}` : `${h.tipo === 'item' ? 'Item' : 'Pet'} <b style="color:${I.RARIDADES.get(h.chave)?.color ?? 'inherit'}">${I.RARIDADES.get(h.chave)?.name ?? h.chave}</b>`)
  const linhas = bolsa.historico.map((h) => `<tr><td>${nome(h)}</td><td>${fmt(h.vendas)}</td><td><b>${fmtPreco(h.medio)}</b>${h.tipo === 'recurso' ? '<small class="mut"> por unidade</small>' : ''}</td><td>${fmtPreco(h.minimo)} a ${fmtPreco(h.maximo)}</td><td>${fmtPreco(h.hoje)}</td></tr>`).join('')
  return `<details class="historico"${bolsa.verHistorico ? ' open' : ''}><summary>Preços dos últimos 7 dias</summary>
    <div class="rolar"><table><thead><tr><th>O quê</th><th>Vendas</th><th>Preço médio</th><th>Faixa</th><th>Últimas 24 h</th></tr></thead><tbody>${linhas}</tbody></table></div>
    <p class="mut">Preços em sucata das vendas concluídas entre jogadores. Itens e pets: por peça, pela raridade.</p></details>`
}

// As habilidades de quem está selecionado no Ao vivo: a dele e a do pet que ele leva.
function secaoHabilidades(h) {
  const hab = HABILIDADES[h.nome]
  const tipo = hab.recarga ? `Ativa, a cada ${hab.recarga} s` : 'Passiva, sempre ligada'
  const efeito = hab.efeito.replace(/^A cada \d+ s, /, '')
  const cartao = (cor, figura, nome, sub, texto) => `<div class="hab" style="--c:${cor}">${figura}<span><span class="mut">${sub}</span><br><b>${nome}</b><span class="efeito">${texto[0].toUpperCase()}${texto.slice(1)}.</span></span></div>`
  const tem = M.talentos(h).length
  const extras = M.TALENTOS[M.funcao(h)].map((x, i) => i < tem
    ? cartao(rar(h).color, desenho(FORMAS[M.funcao(h)]), x.nome, `talento ${i + 1}, passivo`, x.efeito)
    : `<div class="hab trancada">${desenho(FORMAS[M.funcao(h)])}<span><span class="mut">talento ${i + 1}, trancado</span><br><b>${x.nome}</b><span class="efeito">${x.efeito[0].toUpperCase()}${x.efeito.slice(1)}. Abre na raridade ${I.RARIDADES.get(M.raridadeDoTalento(i)).name}: ascenda este sobrevivente.</span></span></div>`).join('')
  return `<div class="slots habs">${cartao(rar(h).color, retrato(h), M.ficha(h).skill.split(':')[0], tipo, efeito)}${extras}${h.pet
    ? cartao(rar(h.pet).color, fotoPet(h.pet.nome), h.pet.nome, `pet, nível ${h.pet.nv}`, `${Pt.textoPet(h.pet)}. ${Pt.textoSecundario(h.pet)}`)
    : M.oficinaAberta(e) ? '<p class="mut">Sem pet: ele não soma outra habilidade. Escolha um no espaço Pet acima.</p>' : ''}</div>`
}

// ---------- Guia dos primeiros minutos: uma dica por vez, que aponta a aba certa quando ela passa a valer ----------
const GUIA = 'sobrevida-guia'
const PASSOS = [
  { k: 'luta', aba: 'equipe', quando: () => true, texto: 'Sua equipe luta sozinha, fase por fase, mesmo com o jogo fechado. Acompanhe a luta aqui no Ao vivo.' },
  { k: 'baus', aba: 'baus', quando: () => e.baus.length > 0, texto: 'Um zumbi deixou um baú! Abra na aba Baús para ganhar itens.' },
  { k: 'mochila', aba: 'mochila', quando: () => e.mochila.length > 0, texto: 'Itens novos na Mochila. Use "Equipar melhores" para vestir a equipe de uma vez.' },
  { k: 'resgate', aba: 'grupo', quando: () => e.resgates > 0, texto: 'Há um sobrevivente para resgatar. Abra a aba Equipe e chame mais gente para lutar.' },
  { k: 'missoes', aba: 'missoes', quando: () => prontasMissoes() > 0, texto: 'Você já tem prêmios para pegar nas Missões. Elas renovam todo dia.' },
  { k: 'abrigo', aba: 'abrigo', quando: () => M.abrigoAberto(e), texto: 'O abrigo abriu! Construa e melhore as obras para produzir comida, água e o que mais a equipe precisa.' },
  { k: 'mercado', aba: 'mercado', quando: () => M.abrigoAberto(e) && e.mercado.dia > 0, texto: 'O comerciante chegou ao Mercado: compre e venda recursos, e troque com outros jogadores.' },
  { k: 'forja', aba: 'forja', quando: () => M.oficinaAberta(e), texto: 'A Forja abriu: combine 4 itens iguais em raridade para tentar um melhor, e refine os seus.' },
  { k: 'pets', aba: 'pets', quando: () => M.oficinaAberta(e) && e.pets.length > 0, texto: 'Você ganhou um pet! Dê ele a um sobrevivente na aba Pets: cada pet tem um bônus.' },
  { k: 'saquear', aba: 'saquear', quando: () => M.saqueAberto(e), texto: 'A Central de Comando liberou o Saquear: mande expedições aos acampamentos do mapa.' },
  { k: 'cla', aba: 'cla', quando: () => !!conta && M.abrigoAberto(e), texto: 'Junte-se a um clã para conversar, trocar doações e enfrentar o chefão da semana.' },
]
// Abas de partes que ainda não abriram: aparecem esmaecidas, com a fase em que abrem.
const TRAVAS = {
  abrigo: [() => M.abrigoAberto(e), () => `Abre depois da fase ${M.nomeFase(A.ABRIGO)}`], mercado: [() => M.abrigoAberto(e), () => `Abre depois da fase ${M.nomeFase(A.ABRIGO)}`],
  loja: [() => M.abrigoAberto(e), () => `Abre depois da fase ${M.nomeFase(A.ABRIGO)}`], forja: [() => M.oficinaAberta(e), () => `Abre depois da fase ${M.nomeFase(M.OFICINA)}`],
  pets: [() => M.oficinaAberta(e), () => `Abre depois da fase ${M.nomeFase(M.OFICINA)}`], saquear: [() => M.saqueAberto(e), () => `Abre com a Central de Comando no nível ${S.SAQUE_CENTRAL}`],
  pvp: [() => M.saqueAberto(e), () => `Abre com a Central de Comando no nível ${S.SAQUE_CENTRAL}`],
}
const guiaFeito = () => { try { return new Set(JSON.parse(localStorage.getItem(GUIA) ?? '[]')) } catch { return new Set() } }
function marcarGuia(k) { const f = guiaFeito(); if (f.has(k)) return; f.add(k); localStorage.setItem(GUIA, JSON.stringify([...f])); desenhado = '' }
function passoDoGuia() {
  if (!e) return null
  if (localStorage.getItem(GUIA) === null && e.recorde > 20) localStorage.setItem(GUIA, JSON.stringify(PASSOS.map((p) => p.k))) // quem já joga há tempo não precisa do guia
  const f = guiaFeito()
  return PASSOS.find((p) => !f.has(p.k) && p.quando()) ?? null
}
function caixaDoGuia() {
  const p = passoDoGuia()
  if (!p) return ''
  return `<aside class="guia" role="status"><span class="selo">Dica</span><p>${p.texto}</p><div class="acoes">${aba === p.aba ? '' : botao('irGuia', `Ir para ${ABAS[p.aba][0]}`, { v: p.aba }, 'class="forte"')}${botao('fecharGuia', 'Entendi', { passo: p.k })}${botao('pularGuia', 'Desligar as dicas')}</div></aside>`
}

// ---------- Clã: chat, doações e o chefão da semana. Só com conta: o servidor guarda tudo. ----------
let cla = { em: 0, lendo: false, erro: '', dados: null, nome: '', texto: '', para: '', r: 'comida', q: '' }
const ERRO_CLA = { apelido: 'Escolha um apelido no Ranking primeiro.', importada: IMPORTADA, pedidos: PEDIDOS, nova: NOVA, mensagem: 'Essa mensagem não está mais no chat.', nome: 'Use de 3 a 20 letras, números ou espaços.', nome_em_uso: 'Já existe um clã com esse nome.', membro: 'Essa pessoa não está no seu clã.', cheio: 'Esse clã está cheio.', limite: `Você já fez ${M.DOACOES_DIA} doações hoje.`, doacao: 'Falta esse recurso no abrigo, ou a quantidade não vale.', deposito: 'Sem espaço no Depósito para receber.', rapido: 'Muitas mensagens seguidas. Espere um pouco.', texto: 'Escreva de 1 a 200 letras.', premio: 'O prêmio não está disponível.', rev: 'A partida mudou. Tente de novo.' }
async function lerCla(forcar = false) {
  if (!conta || cla.lendo || (!forcar && Date.now() - cla.em < 20000)) return
  cla.lendo = true
  const r = await pedir({ op: 'cla' })
  cla = r.status === 200 ? { ...cla, dados: r, em: Date.now(), erro: '', lendo: false } : { ...cla, em: Date.now(), erro: 'Não deu para carregar o clã agora.', lendo: false }
  desenhado = ''
}
// Pede ao servidor e, se mexeu na partida, recarrega ela da nuvem.
async function pedirCla(corpo, mexePartida = false) {
  if (mexePartida && (await conta.enviar()) !== 'ok') { recado('Sem conexão com o servidor. Tente de novo.'); return null }
  const r = await pedir(mexePartida ? { ...corpo, rev: conta.enviar.rev() } : corpo)
  if (r.status !== 200) { recado(ERRO_CLA[r.erro] ?? 'O servidor não respondeu. Tente de novo.'); return null }
  if (mexePartida) await abrirNuvem(false, true)
  if (r.membros || r.abertos) cla = { ...cla, dados: r, em: Date.now() }
  desenhado = ''
  painel(true)
  return r
}
function abaCla() {
  if (!conta) return '<h2>Clã</h2><p class="mut">Entre numa conta para criar ou entrar num clã: o chat, as doações e o chefão ficam no servidor.</p>'
  lerCla()
  const d = cla.dados
  if (!d) return `<h2>Clã</h2><p class="mut">${cla.erro || 'Carregando…'}</p>`
  if (!d.cla) {
    const lista = d.abertos.map((c) => `<li><b>${esc(c.nome)}</b><span class="mut">${c.membros} de 20 membros · ${fmt(Number(c.poder))} de poder</span>${botao('entrarCla', 'Entrar', { id: c.id }, d.apelido ? '' : 'disabled')}</li>`).join('')
    return `<h2>Clã</h2><p class="mut">Um clã junta até 20 sobreviventes: chat, doação de recursos entre membros e um chefão por semana, que cai com os golpes de todos.</p>
      ${d.apelido ? '' : '<p class="menos">Escolha um apelido no Ranking para criar ou entrar num clã.</p>'}
      <section class="balcao"><h3>Criar um clã</h3><div class="anunciar"><label>Nome<input data-cla="nome" data-k="clanome" maxlength="20" value="${esc(cla.nome)}"></label>${botao('criarCla', 'Criar clã', {}, d.apelido ? 'class="forte"' : 'disabled')}</div></section>
      <section class="balcao"><h3>Clãs com vaga</h3>${lista ? `<ul class="clas">${lista}</ul>` : '<p class="mut">Nenhum clã ainda. Crie o primeiro.</p>'}</section>`
  }
  const ch = d.chefe, vida = ch.vida ?? 0, caiu = ch.vida !== null && ch.dano >= ch.vida
  const chefe = `<section class="balcao chefe-cla"><h3>Chefão da semana</h3>
    ${ch.vida === null ? '<p class="mut">O chefão aparece no primeiro golpe da semana. A vida dele é 4 vezes o poder somado dos membros.</p>'
      : `<div class="barra vida"><i style="width:${Math.max(0, 100 - (100 * ch.dano) / vida)}%"></i></div><p class="mut">${caiu ? 'Caiu! Quem bateu nele nesta semana pega um Baú Épico.' : `Vida: ${fmt(Math.max(0, vida - ch.dano))} de ${fmt(vida)}.`} Um novo chega daqui a ${prazo(Math.max(60, (ch.fim - Date.now()) / 1000))}.</p>`}
    <div class="acoes">${caiu ? (ch.bateu ? (ch.premioPego ? '<span class="mut">Prêmio pego</span>' : botao('premioCla', 'Pegar o Baú Épico', {}, 'class="forte"')) : '<span class="mut">Você não bateu nele nesta semana.</span>')
      : botao('golpearChefe', ch.bateuHoje ? 'Já bateu hoje' : 'Golpear (1 por dia)', {}, ch.bateuHoje ? 'disabled' : 'class="forte"')}</div>
    <p class="mut">Cada golpe tira o poder da sua equipe.</p></section>`
  const outros = d.membros.filter((m) => !m.eu)
  const receber = d.pendentes.length ? `<ul class="doados">${d.pendentes.map((p) => `<li>${desenho(p.recurso)}<span>${fmt(p.quantidade)} de ${NOME_REC[p.recurso]} <span class="mut">de ${esc(p.de)}</span></span></li>`).join('')}</ul>${botao('receberDoacoes', 'Receber doações', {}, 'class="forte"')}` : '<p class="mut">Nenhuma doação esperando.</p>'
  const doar = !M.abrigoAberto(e) ? '<p class="mut">As doações abrem junto com o abrigo.</p>' : !outros.length ? '<p class="mut">Chame mais gente para o clã para poder doar.</p>'
    : `<div class="anunciar"><label>Para<select data-cla="para" data-k="clapara">${outros.map((m) => `<option ${cla.para === m.apelido ? 'selected' : ''}>${esc(m.apelido)}</option>`).join('')}</select></label>
      <label>Recurso<select data-cla="r" data-k="clar">${Object.keys(M.PRECO).map((k) => `<option value="${k}" ${cla.r === k ? 'selected' : ''}>${A.RECURSOS[k]} (${fmt(Math.floor(e.abrigo.rec[k]))})</option>`).join('')}</select></label>
      <label>Quantidade<input type="number" inputmode="numeric" min="${M.TROCA_MIN}" max="${M.DOACAO_MAX}" data-cla="q" data-k="claq" value="${esc(String(cla.q))}"></label>
      ${botao('doarCla', 'Doar', {}, d.doacoesHoje < d.doacoesDia ? 'class="forte"' : 'disabled')}</div><p class="mut">${d.doacoesHoje} de ${d.doacoesDia} doações hoje. De ${M.TROCA_MIN} a ${fmt(M.DOACAO_MAX)} por doação; o recurso sai do seu abrigo na hora.</p>`
  const membros = d.membros.map((m) => `<li class="${m.eu ? 'meu' : ''}"><b>${esc(m.apelido)}</b>${m.dono ? ' <small class="mut">líder</small>' : ''}<span class="mut">Setor ${M.nomeFase(m.recorde)} · ${fmt(m.poder)} de poder</span></li>`).join('')
  const chat = d.mensagens.map((m) => `<li class="${m.eu ? 'meu' : ''}"><b>${esc(m.apelido)}</b> <small class="mut">${new Date(m.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</small>${m.eu ? '' : botao('denunciarMsg', 'Denunciar', { id: m.id }, 'class="denunciar" title="Mandar esta mensagem para a moderação"')}<p>${esc(m.texto)}</p></li>`).join('')
  return `<div class="linha"><div><h2>${esc(d.cla.nome)}</h2><p class="mut">${d.membros.length} de ${d.limite} membros${d.cla.dono ? ' · você é o líder' : ''}</p></div>${botao('atualizarCla', cla.lendo ? 'Carregando…' : 'Atualizar')}</div>
    <div class="cla-grade"><div>${chefe}
      <section class="balcao"><h3>Doações</h3><h4>Para você</h4>${receber}<h4>Doar para alguém</h4>${doar}</section>
      <section class="balcao"><h3>Membros</h3><ul class="membros">${membros}</ul>${botao('sairCla', 'Sair do clã', {}, 'class="perigo"')}</section></div>
      <section class="balcao chat"><h3>Chat</h3><ol class="mensagens">${chat || '<li class="mut">Nenhuma mensagem ainda.</li>'}</ol>
        <div class="anunciar"><input data-cla="texto" data-k="clatexto" maxlength="200" placeholder="Escreva para o clã" aria-label="Mensagem para o clã" value="${esc(cla.texto)}">${botao('mensagemCla', 'Enviar', {}, 'class="forte"')}</div></section></div>`
}
document.addEventListener('input', (ev) => { const k = ev.target.dataset?.cla; if (k) cla[k] = ev.target.value })
document.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.dataset?.cla === 'texto') ACOES.mensagemCla() })

// ---------- Missões e presença ----------
const NOME_BAU = (r) => M.BAUS[r].nome
const prontasMissoes = () => ['d', 's'].reduce((n, t) => n + [...M.missoesAbertas(e, t), 'tudo'].filter((k) => M.podePegarMissao(e, `${t}:${k}`)).length, 0) + (M.podePegarPresenca(e) ? 1 : 0) + (M.podePegarEvento(e) ? 1 : 0) + (conta ? mimos.lista.length : 0)
function listaDeMissoes(t) {
  const abertas = M.missoesAbertas(e, t)
  const linhas = abertas.map((k) => {
    const x = M.MISSOES[t][k], n = M.progressoMissao(e, t, k), ch = `${t}:${k}`, pegou = M.pegouMissao(e, ch)
    return `<li class="missao${pegou ? ' feita' : ''}"><div><b>${x.nome}</b><div class="barra"><i style="width:${(100 * n) / x.meta}%"></i></div><small class="mut">${fmt(n)} de ${fmt(x.meta)}</small></div>
      ${arteBau(M.PREMIO_MISSAO[t])}${pegou ? '<span class="mut">Pego</span>' : botao('pegarMissao', 'Pegar', { ch }, M.podePegarMissao(e, ch) ? 'class="forte"' : 'disabled')}</li>`
  }).join('')
  const ch = `${t}:tudo`, pegou = M.pegouMissao(e, ch), feitas = abertas.filter((k) => M.pegouMissao(e, `${t}:${k}`)).length
  return `<ul class="missoes">${linhas}<li class="missao tudo${pegou ? ' feita' : ''}"><div><b>Feche todas as ${t === 'd' ? 'diárias' : 'semanais'}</b><small class="mut">${feitas} de ${abertas.length} pegas</small></div>
    ${arteBau(M.PREMIO_TUDO[t])}${pegou ? '<span class="mut">Pego</span>' : botao('pegarMissao', 'Pegar', { ch }, M.podePegarMissao(e, ch) ? 'class="forte"' : 'disabled')}</li></ul>`
}
function abaMissoes() {
  const prox = M.proximaPresenca(e), pode = M.podePegarPresenca(e), seq = e.missoes.pres.seq
  const dias = Array.from({ length: M.PRESENCA_CICLO }, (_, i) => {
    const n = i + 1, p = M.premioPresenca(e, n)
    const feito = pode ? n < prox : n <= seq
    return `<li class="${feito ? 'feito' : ''}${pode && n === prox ? ' hoje' : ''}"><small>Dia ${n}</small>${p.bau ? arteBau(p.bau) : desenho('sucata')}<span>${p.bau ? NOME_BAU(p.bau) : fmt(p.sucata)}</span></li>`
  }).join('')
  return `<div class="linha"><div><h2>Missões</h2><p class="mut">Cumpra as metas e pegue os baús. O dia de missões tem 24 h de jogo e vira daqui a ${tempo(M.fimDoDiaMissao(e))}; a semana vira daqui a ${prazo(M.fimDaSemanaMissao(e))}.</p></div></div>
    ${caixaDePresentes()}${faixaDoEvento()}
    <section class="presenca"><div class="linha"><div><h3>Presença</h3><p class="mut">Um prêmio por dia. Dias seguidos sobem a sequência; pular um dia volta ao dia 1.</p></div>
      ${botao('pegarPresenca', pode ? `Pegar o dia ${prox}` : 'Já pego hoje', {}, pode ? 'class="forte"' : 'disabled')}</div><ol class="dias">${dias}</ol></section>
    <section><h3>Diárias</h3>${listaDeMissoes('d')}</section>
    <section><h3>Semanais</h3>${listaDeMissoes('s')}</section>`
}
// Presentes da administração: ficam no servidor até a pessoa pegar.
const mimos = { lista: [], pegando: false }
function textoPresente(p) {
  const x = p.premio, vezes = p.n > 1 ? `${p.n}× ` : ''
  if (x.bau) return `${vezes}${NOME_BAU(x.bau)}${x.pet ? ' de pet' : ''}`
  if (x.sucata) return `${vezes}sucata (${x.sucata}× um Baú Comum)`
  return `${vezes}sobrevivente ${I.RARIDADES.get(x.gente).name}`
}
function caixaDePresentes() {
  if (!conta || !mimos.lista.length) return ''
  const linhas = mimos.lista.map((p) => `<li class="missao"><div><b>${esc(p.motivo)}</b><small class="mut">${textoPresente(p)} · até ${new Date(p.ate).toLocaleDateString('pt-BR')}</small></div>
    ${p.premio.bau ? arteBau(p.premio.bau) : desenho('sucata')}${botao('pegarPresente', 'Pegar', { pid: p.id }, mimos.pegando ? 'disabled' : 'class="forte"')}</li>`).join('')
  return `<section class="presentes"><h3>Presentes</h3><ul class="missoes">${linhas}</ul></section>`
}
async function lerPresentes() {
  if (!conta) return
  const r = await pedir({ op: 'presentes' })
  if (r.status !== 200 || !conta) return
  const novos = r.presentes.filter((p) => !mimos.lista.some((q) => q.id === p.id)).length
  mimos.lista = r.presentes
  if (novos) recado(novos > 1 ? `Chegaram ${novos} presentes na aba Missões.` : 'Chegou um presente na aba Missões.')
  desenhado = ''
}
const textoDosGanhos = (g) => {
  const baus = {}, gente = []
  let sucata = 0
  for (const x of g) { if (x.bau) baus[x.bau] = (baus[x.bau] ?? 0) + 1; else if (x.gente) gente.push(x.gente); else sucata += x.sucata }
  return [...Object.entries(baus).map(([r, n]) => `${n > 1 ? `${n}× ` : ''}${NOME_BAU(r)}`), ...gente, ...(sucata ? [`${fmt(sucata)} de sucata`] : [])].join(', ')
}

// Aviso e manutenção da administração, numa faixa no topo. O aviso fechado não volta (até mudar).
let avisos = { aviso: null, manutencao: null, evento: null }
function mostrarAvisos(a) {
  if (!a) return
  avisos = { aviso: a.aviso ?? null, manutencao: a.manutencao ?? null, evento: a.evento ?? null }
  const lido = localStorage.getItem('sobrevida-aviso-lido')
  const t = avisos.manutencao ? `Manutenção: ${avisos.manutencao.texto || 'o jogo volta em instantes.'} A partida continua aqui e é salva quando acabar.`
    : avisos.aviso && lido !== String(avisos.aviso.ate) ? avisos.aviso.texto : ''
  const f = $('faixaaviso')
  f.hidden = !t
  f.classList.toggle('manutencao', !!avisos.manutencao)
  f.querySelector('span').textContent = t
  $('fecharaviso').hidden = !!avisos.manutencao
}
$('fecharaviso').onclick = () => { if (avisos.aviso) localStorage.setItem('sobrevida-aviso-lido', String(avisos.aviso.ate)); $('faixaaviso').hidden = true }
lerAvisos().then(mostrarAvisos)
setInterval(() => { if (!conta) lerAvisos().then(mostrarAvisos) }, 5 * 60e3) // com conta, vêm junto do perfil

const prazo = (s) => (s >= 86400 ? `${Math.floor(s / 86400)} d ${tempo(s % 86400 || 60)}` : tempo(s))
function faixaDoEvento() {
  const ev = M.eventoAtivo(e)
  if (!ev) { const p = M.proximoEvento(e); return `<section class="evento fora"><div><small class="mut">Próximo evento</small><h3>${M.EVENTOS[p.k].nome}</h3><p class="mut">${M.EVENTOS[p.k].efeito}, por ${M.DIAS_DE_EVENTO} dias. Começa daqui a ${prazo(p.em)}.</p></div></section>` }
  const pegou = e.missoes.pegas.includes('e:evento')
  return `<section class="evento"><div><small>${ev.global ? 'Evento especial, para todos' : 'Evento acontecendo'}</small><h3>${ev.nome}</h3><p>${ev.efeito} até o fim do evento, daqui a ${prazo(ev.fim)}.</p>
    <p class="meta">Vença ${M.META_EVENTO} chefões de setor durante o evento: <b>${e.missoes.ev} de ${M.META_EVENTO}</b></p></div>
    <div class="lado">${arteBau(M.PREMIO_EVENTO)}${pegou ? '<span class="mut">Pego</span>' : botao('pegarEvento', 'Pegar', {}, M.podePegarEvento(e) ? 'class="forte"' : 'disabled')}</div></section>`
}
const textoGanho = (r) => (r.bau ? `${NOME_BAU(r.bau)}: está na aba Baús.` : `${fmt(r.sucata)} de sucata${r.chave ? ' (sem lugar para baús)' : ''}.`)

// ---------- Loja: por enquanto, tudo é pago com sucata ----------
const COR_LOJA = { kit: '#f2b544', saqueador: '#ef6a5a', forja: '#4fd1e0', muro: '#b48cff', fundador: '#f2b544', pacto: '#7cc85a' }
function brindesDaLoja(p) {
  const contagem = {}
  for (const r of p.baus) contagem[r] = (contagem[r] ?? 0) + 1
  return [
    ...Object.entries(contagem).map(([r, n]) => ['bau', r, `${n > 1 ? `${n}× ` : ''}${M.BAUS[r].nome}`]),
    ...Object.entries(p.rec).map(([k, q]) => ['rec', k, `${fmt(q)} de ${NOME_REC[k]}`]),
    ...(p.pet ? [['rec', 'pets', `Pet ${I.RARIDADES.get(p.pet).name} ou melhor`]] : []),
    ...(p.gente ? [['rec', 'grupo', `Sobrevivente ${I.RARIDADES.get(p.gente).name} ou melhor`]] : []),
  ]
}
const brindeDaLoja = ([t, k, texto]) => `<li>${t === 'bau' ? arteBau(k) : desenho(k)}<span>${texto}</span></li>`
function botaoDaLoja(k) {
  const comprou = M.comprouNaLoja(e, k), preco = M.precoDaLoja(e, k)
  const rotulo = comprou ? (M.LOJA[k].vezes === 'dia' ? 'Comprado hoje' : 'Comprado') : e.sucata < preco ? 'Falta sucata' : 'Comprar'
  return botao('comprarLoja', rotulo, { pac: k }, `class="comprar" ${M.podeComprarNaLoja(e, k) ? '' : 'disabled'}`)
}
const precoDaLoja = (k, grande = false) => `<p class="preco${grande ? ' grande' : ''}">${desenho('sucata')}${fmt(M.precoDaLoja(e, k))}</p>`
function abaLoja() {
  if (!M.abrigoAberto(e)) return `<h2>Loja</h2><p class="mut">A Loja abre junto com o abrigo, depois da fase ${M.nomeFase(A.ABRIGO)}.</p>`
  const falta = Math.ceil(e.mercado.renova / 60), h = Math.floor(falta / 60), min = falta % 60
  const semana = Object.entries(M.LOJA).filter(([, p]) => p.vezes === 'dia').map(([k, p]) => `<article class="pacote${M.comprouNaLoja(e, k) ? ' feito' : ''}" style="--c:${COR_LOJA[k]}"><em>1 por dia</em><h3>${p.nome}</h3><ul>${brindesDaLoja(p).map(brindeDaLoja).join('')}</ul>
    ${precoDaLoja(k)}${botaoDaLoja(k)}</article>`).join('')
  const unica = (k, extra) => `<section class="vitrine ${k}"><div>${extra}<h2>${M.LOJA[k].nome}</h2><ul class="brindes">${brindesDaLoja(M.LOJA[k]).map(brindeDaLoja).join('')}</ul></div>
      <div class="lado">${precoDaLoja(k, true)}${botaoDaLoja(k)}</div></section>`
  return `<div class="loja">
    <p class="loja-aviso">Por enquanto a Loja vende com sucata. Os preços crescem com o setor, como no Mercado. Você tem ${fmt(e.sucata)} de sucata.</p>
    <section class="vitrine semana"><header><div><span class="selo">Novo</span><h2>Ofertas do Dia</h2><p>4 pacotes, 1 de cada por dia. Renovam quando o comerciante volta ao Mercado.</p></div>
      <div class="relogio"><small>Renovam em</small><b>${[h && `${h} h`, min && `${min} min`].filter(Boolean).join(' ') || 'instantes'}</b></div></header><div class="pacotes">${semana}</div></section>
    ${unica('fundador', '<small class="selo-ouro">Pacote de lançamento, compra única</small>')}
    ${unica('pacto', '<span class="selo">Novo</span> <small class="mut">compra única</small>')}
  </div>`
}
// O que veio de uma compra na Loja.
function mostrarCompraDaLoja(r) {
  const g = r.ganhos, linhas = []
  for (const b of g.baus) linhas.push(`<li>${arteBau(b)}<span>${M.BAUS[b].nome}: está na aba Baús</span></li>`)
  for (const [k, q] of Object.entries(g.rec)) linhas.push(`<li>${desenho(k)}<span>${q ? `${fmt(q)} de ${NOME_REC[k]}${q < M.LOJA[r.k].rec[k] ? ' (o Depósito encheu)' : ''}` : `${NOME_REC[k]}: o Depósito já estava cheio`}</span></li>`)
  if (g.pet) linhas.push(`<li>${fotoPet(g.pet.nome)}<span>${g.pet.nome} (${I.RARIDADES.get(g.pet.raridade).name})${g.pet.sucata ? ': canil cheio, virou sucata' : ': está no canil'}</span></li>`)
  if (g.gente) linhas.push(`<li>${desenho('grupo')}<span>${g.gente.raridade === 'sucata' ? 'Grupo cheio: o sobrevivente virou sucata' : `${g.gente.nome} (${I.RARIDADES.get(g.gente.raridade).name}) entrou para o grupo`}</span></li>`)
  if (g.sucata) linhas.push(`<li>${desenho('sucata')}<span>${fmt(g.sucata)} de sucata (sem lugar para baús)</span></li>`)
  abrirCaixa(`<h2>${M.LOJA[r.k].nome}</h2><p>Compra feita. Você recebeu:</p><ul class="brindes compra">${linhas.join('')}</ul>`)
}

const ABAS = {
  equipe: ['Ao vivo', () => 0, () => {
    const time = M.membros(e)
    if (!time.length) return `<h2>Equipe</h2><p class="mut">Ninguém na equipe agora. ${e.voltam.length ? 'A equipe está ferida e volta quando sarar, ou' : 'Ponha'} sobreviventes saudáveis na equipe pela aba Sobreviventes.</p>`
    const h = time.find((x) => x.id === escolhido) ?? time[0]
    escolhido = h.id
    const a = M.atributos(e, h)
    const q = I.faixa(h.qualidade)
    const slots = Object.entries(I.SLOTS).map(([s, nome]) => {
      const it = h.equip[s]
      const melhor = Math.max(0, ...M.servem(e, h, s).map((x) => M.ganhoDeForca(e, h, s, x)))
      const inicial = s === 'arma' ? `${M.ficha(h).weapon} <span class="mut">(inicial)</span>` : '<span class="mut">Vazio</span>'
      const figura = it ? iconeDoItem(it) : s === 'arma' ? FORMAS[M.funcao(h)] : s.replace(/\d/, '')
      return `<button type="button" data-a="slot" data-k="slot${s}" data-s="${s}" class="${it || s === 'arma' ? '' : 'livre'}" ${it ? `style="--c:${rar(it).color}"` : ''}>${desenho(figura)}<span><span class="mut">${nome}</span><br>${it ? `<b>${it.nome}</b> <span class="mut">${rar(it).name}, Q${it.q}</span>` : inicial}</span>${melhor > 0.5 ? '<span class="mais">Há melhor</span>' : '<span></span>'}</button>`
    }).join('')
    return `<div class="detalhe"><div>
        <div class="linha ficha">${retrato(h)}<div><h2 class="r" style="--c:${rar(h).color}">${h.nome}</h2><p class="mut">${M.FUNCOES[M.funcao(h)]}, ${rar(h).name}</p></div><div class="qual" style="color:${q.color}"><b>${h.qualidade}</b><span>${q.name}</span></div></div>
        <p class="poderh"><b>Poder ${fmt(M.poder(e, h))}</b><span class="mut">nível ${h.nivel} × itens ${M.nivelDosItens(h.equip)} × ${rar(h).name} ${M.PESO_RARIDADE[h.raridade] ?? 1}</span></p>
        <p class="linha mut" style="margin-top:6px"><span>Nível ${h.nivel} de ${M.nivelMaximo(h)}</span><span data-xpt="${h.id}"></span></p><div class="barra"><i data-xp="${h.id}"></i></div>
        <dl class="atributos">${Object.entries(ROTULOS).map(([k, n]) => `<div><dt>${n}</dt><dd>${k === 'CRT' ? pct(a.CRT) : fmtAtributo(a[k])}</dd></div>`).join('')}</dl>
        <p class="mut" style="margin-top:6px">${a.perto ? 'Luta de perto' : 'Ataca de longe'}, acerta ${a.alvos} ${a.alvos > 1 ? 'alvos' : 'alvo'} por golpe. Força na luta ${fmt(M.forca(e, h))}.</p>
        <div class="acoes">${botao('tirar', 'Tirar da equipe', { id: h.id }, time.length < 2 ? 'disabled' : '')}</div>
      </div><div><div class="slots">${slots}${M.oficinaAberta(e) ? `<button type="button" data-a="escolherPet" data-k="escolherPet" class="${h.pet ? '' : 'livre'}" ${h.pet ? `style="--c:${rar(h.pet).color}"` : ''}>${h.pet ? fotoPet(h.pet.nome) : desenho('pets')}<span><span class="mut">Pet</span><br>${h.pet ? `<b>${h.pet.nome}</b> <span class="mut">${rar(h.pet).name}, nível ${h.pet.nv}</span>` : '<span class="mut">Nenhum</span>'}</span>${!h.pet && e.pets.length ? '<span class="mais">Há pets livres</span>' : '<span></span>'}</button>` : ''}${conjuntosDoHeroi(h)}</div>${secaoHabilidades(h)}</div></div>`
  }],

  grupo: ['Equipe', () => e.resgates, () => {
    const cheio = e.grupo.length >= M.grupoMax(e)
    const f = filtroGente
    const lista = e.grupo.filter((h) => (!f.funcao || M.funcao(h) === f.funcao) && (!f.raridade || h.raridade === f.raridade) && (!f.situacao || SITUACOES[f.situacao][1](h)))
    const ordem = lista.sort((a, b) => (f.ordem === 'poder' ? e.equipe.includes(b.id) - e.equipe.includes(a.id) : 0) || ORDENS[f.ordem][1](a, b) || M.poder(e, b) - M.poder(e, a))
    const opcoes = (k, lista) => `<select data-gente="${k}" data-k="gente${k}" aria-label="${ROTULO_FILTRO[k]}">${lista.map(([v, n]) => `<option value="${v}" ${f[k] === v ? 'selected' : ''}>${n}</option>`).join('')}</select>`
    const filtros = `<div class="filtros">${botao('filtroFuncao', 'Todas', { v: '' }, `aria-pressed="${!f.funcao}"`)}${Object.entries(M.FUNCOES).map(([k, n]) => botao('filtroFuncao', `${n} <span class="mut">${e.grupo.filter((h) => M.funcao(h) === k).length}</span>`, { v: k }, `aria-pressed="${f.funcao === k}"`)).join('')}</div>
      <div class="filtros selecoes"><label>Raridade ${opcoes('raridade', [['', 'Todas'], ...[...I.RARIDADES.values()].filter((r) => r.lvl).map((r) => [r.id, r.name])])}</label>
      <label>Situação ${opcoes('situacao', [['', 'Todos'], ...Object.entries(SITUACOES).map(([k, [n]]) => [k, n])])}</label>
      <label>Ordenar por ${opcoes('ordem', Object.entries(ORDENS).map(([k, [n]]) => [k, n]))}</label>
      ${f.funcao || f.raridade || f.situacao ? botao('limparGente', 'Limpar filtros') : ''}<span class="mut">Mostrando ${ordem.length} de ${e.grupo.length}</span>${e.grupo.some(podeDispensarJa) ? botao('dispensarEmMassa', 'Dispensar em massa') : ''}</div>`
    return `<div class="linha"><div><h2>Sobreviventes</h2><p class="mut">${e.grupo.length} de ${M.grupoMax(e)} sobreviventes. Um novo é resgatado ao vencer o chefão de um setor pela primeira vez, e em ${M.RESGATE_CHEFE * 100}% das vitórias quando você repete a fase do chefão. Os baús também podem trazer alguém.</p></div>
      ${botao('resgatar', cheio ? 'Grupo cheio' : e.resgates ? `Resgatar (${e.resgates})` : 'Nenhum resgate agora', {}, `class="forte" ${e.resgates && !cheio ? '' : 'disabled'}`)}${e.resgates > 1 && !cheio ? botao('resgatarTodos', 'Resgatar todos') : ''}</div>
      ${filtros}
      <div class="lista">${ordem.length ? '' : '<p class="mut">Ninguém com esses filtros.</p>'}${ordem.map((h) => {
        const dentro = e.equipe.includes(h.id)
        const iguais = M.copias(e, h).length
        const entrar = h.fora ? '<span class="mut">Em saque</span>' : h.ferido ? (A.nivel(e.abrigo, 'Enfermaria') ? botao('tratar', `Tratar <span class="custo">${custos({ remedios: A.CURATIVO })}</span>`, { id: h.id }, e.abrigo.rec.remedios >= A.CURATIVO ? 'class="forte"' : 'disabled') : '') : dentro ? botao('tirar', 'Tirar', { id: h.id }, e.equipe.length < 2 ? 'disabled' : '') : botao('entrar', e.equipe.length < M.EQUIPE_MAX ? 'Colocar na equipe' : 'Trocar por alguém', { id: h.id })
        return `<article class="cartao" style="--c:${rar(h).color}">${retrato(h)}<div><h3>${h.nome}</h3><p class="mut">${M.FUNCOES[M.funcao(h)]} · ${rar(h).name}<br>Poder ${fmt(M.poder(e, h))} · nível ${h.nivel} · Qualidade ${h.qualidade}${M.podeSubir(h) && iguais > 1 ? `<br>${Math.min(iguais, M.copiasPara(h))} de ${M.copiasPara(h)} cópias para ascender` : ''}${trabalhoDo(h) ? `<br>Trabalha: ${trabalhoDo(h)}` : ''}${h.fora ? `<br><span class="mut">Numa expedição de saque</span>` : ''}${h.ferido ? `<br><span class="menos ferido">Ferido: volta em <span data-ferido="${h.id}">${tempo(h.ferido / M.ritmoCura(e))}</span>${e.voltam.includes(h.id) ? ', direto para a equipe' : ''}</span>` : ''}</p>
          <p class="habilidade"><b>${M.ficha(h).skill.split(':')[0]}:</b> ${HABILIDADES[h.nome].efeito}.</p>
          ${h.pet ? `<p class="leva-pet" style="--c:${rar(h.pet).color}">${fotoPet(h.pet.nome)}<span>Leva <b>${h.pet.nome}</b> <span class="mut">${rar(h.pet).name}, nível ${h.pet.nv}</span><br><span class="mut">${Pt.textoPet(h.pet)}.</span></span></p>` : ''}
          <div class="acoes">${entrar}${M.podeSubir(h) && iguais >= M.copiasPara(h) ? botao('ascender', 'Ascender', { id: h.id }, 'class="forte"') : ''}${dentro ? '' : botao('dispensar', 'Dispensar', { id: h.id })}</div></div></article>`
      }).join('')}</div>`
  }],

  mochila: ['Mochila', () => 0, () => {
    const lista = e.mochila.filter((it) => !filtro || I.CATALOGO.get(it.nome).categoria === filtro).sort((a, b) => rar(b).i - rar(a).i || I.forcaItem(b) - I.forcaItem(a))
    const opcoes = ['', 'sucata', 'comum', 'incomum', 'raro'].map((r) => `<option value="${r}" ${r === e.descartar ? 'selected' : ''}>${r ? `até ${I.RARIDADES.get(r).name}` : 'nada'}</option>`).join('')
    const fracos = lista.filter((it) => rar(it).i <= 1)
    const oficina = M.oficinaAberta(e) ? `<section class="oficina"><div class="linha"><div><h2>Oficina</h2><p class="mut">Fabrica um item Incomum ou melhor, no nível do seu recorde (${e.recorde}). Para combinar e refinar itens, use a Forja.</p></div></div>
      <div class="acoes">${Object.entries(CATEGORIAS).map(([k, n]) => botao('fabricar', `${n}<br><span class="mut">${fmt(M.custoFabricar(e))}</span>`, { c: k }, `data-preco="${M.custoFabricar(e)}"`)).join('')}</div></section>` : ''
    return `${oficina}<div class="linha"><div><h2>Mochila</h2><p class="mut">${e.mochila.length} de ${M.MOCHILA_MAX} itens. Quando enche, o mais fraco vira sucata.</p></div>
      <label class="mut">Desmontar ao achar: <select data-descartar data-k="descartar">${opcoes}</select></label></div>
      <div class="filtros">${botao('filtro', 'Tudo', { v: '' }, `aria-pressed="${!filtro}"`)}${Object.entries(CATEGORIAS).map(([k, n]) => botao('filtro', n, { v: k }, `aria-pressed="${filtro === k}"`)).join('')}</div>
      ${fracos.length ? `<div class="acoes">${botao('limpar', `Desmontar ${fracos.length} de Sucata e Comum`)}</div>` : ''}
      ${lista.length ? `<div class="lista">${lista.map((it) => item(it, botao('desmontar', `Desmontar<br><span class="mut">+${fmt(I.valorSucata(it))}</span>`, { id: it.id }))).join('')}</div>` : '<p class="mut" style="margin-top:20px">Nada por aqui. Os zumbis às vezes deixam itens, e os Blindados sempre deixam um.</p>'}`
  }],

  pets: ['Pets', () => (M.oficinaAberta(e) ? Math.min(M.membros(e).filter((h) => !h.pet).length, e.pets.length) : 0), () => {
    if (!M.oficinaAberta(e)) return `<h2>Pets</h2><p class="mut">Cães, gatos, pássaros, robôs e uns bichos estranhos andam pelas ruas. O primeiro aparece quando a equipe vence o Blindado do setor 1 (fase ${M.nomeFase(M.OFICINA)}).</p>`
    const ativos = Pt.bonusDaEquipe(M.petsDaEquipe(e)).familias
    const ordem = [...e.pets].sort((a, b) => rar(b).i - rar(a).i || Pt.forcaPet(b) - Pt.forcaPet(a))
    const vistos = ordem.filter(doFiltroDePets)
    const escolha = (k, lista) => `<select data-petf="${k}" data-k="petf${k}" aria-label="${k === 'raridade' ? 'Raridade' : 'Família'}">${lista.map(([v, n]) => `<option value="${v}" ${filtroPets[k] === v ? 'selected' : ''}>${n}</option>`).join('')}</select>`
    const filtros = `<div class="filtros selecoes"><label>Raridade ${escolha('raridade', [['', 'Todas'], ...[...I.RARIDADES.values()].filter((r) => r.rate && e.pets.some((p) => p.raridade === r.id)).map((r) => [r.id, r.name])])}</label>
      <label>Família ${escolha('familia', [['', 'Todas'], ...Object.entries(Pt.FAMILIAS).map(([k, f]) => [k, f.nome])])}</label>
      ${filtroPets.raridade || filtroPets.familia ? botao('limparPets', 'Limpar filtros') : ''}<span class="mut">Mostrando ${vistos.length} de ${ordem.length}</span>${ordem.length ? botao('soltarEmMassa', 'Soltar em massa') : ''}</div>`
    const vagas = M.membros(e).map((h) => `<button type="button" data-a="petDe" data-k="petDe${h.id}" data-id="${h.id}" class="${h.pet ? '' : 'livre'}" ${h.pet ? `style="--c:${rar(h.pet).color}"` : ''}>${retrato(h)}<span><b>${h.nome}</b><br>${h.pet ? `<span class="mut">com</span> ${h.pet.nome}` : '<span class="mut">sem pet</span>'}</span>${h.pet ? fotoPet(h.pet.nome) : '<span></span>'}</button>`).join('')
    return `<h2>Pets</h2><p class="mut">Cada sobrevivente da equipe leva um pet. O efeito do pet vale para a equipe toda, e o dono ganha um bônus a mais. Cópias do mesmo pet não somam. Todo Blindado vencido pela primeira vez traz um pet.</p>
      <div class="vagas">${vagas}</div>
      <h3>Famílias</h3><p class="mut">Três pets diferentes da mesma família na equipe dão um bônus extra.</p>
      <ul class="familias">${Object.entries(Pt.FAMILIAS).map(([k, f]) => `<li class="${ativos.includes(k) ? 'ativa' : ''}"><b>${f.nome}</b> ${f.texto}${ativos.includes(k) ? ' <span class="mais">ativo</span>' : ''}</li>`).join('')}</ul>
      <div class="linha"><h3>Canil</h3><p class="mut">${e.pets.length} de ${M.canilMax(e)}. Com o canil cheio, um pet novo vira sucata.</p></div>
      ${ordem.length ? filtros : ''}
      ${vistos.length ? `<div class="lista">${vistos.map((p) => cartaoPet(p, treino(p) + botao('soltarPet', `Soltar<br><span class="mut">+${fmt(Pt.valorPet(p, e.recorde))}</span>`, { id: p.id }))).join('')}</div>` : ordem.length ? '<p class="mut">Nenhum pet do canil com esses filtros.</p>' : '<p class="mut">Todos os pets estão com a equipe.</p>'}
      ${M.petsDaEquipe(e).length ? `<h3>Com a equipe</h3><div class="lista">${M.petsDaEquipe(e).map((p) => cartaoPet(p, `<span class="mut">Com ${donoDe(p).nome}</span>` + treino(p))).join('')}</div>` : ''}`
  }],

  abrigo: ['Seu abrigo', () => (M.abrigoAberto(e) ? Math.min(A.FILA - e.abrigo.obras.length, [...A.CONSTRUCOES.keys()].filter((n) => A.podeSubir(e.abrigo, n) && A.temRecursos(e.abrigo, e.sucata, A.custoObra(n, A.nivelFuturo(e.abrigo, n) + 1))).length) : 0), () => {
    if (!M.abrigoAberto(e)) return `<h2>Abrigo</h2><p class="mut">Depois da fase ${M.nomeFase(A.ABRIGO)}, o grupo ocupa um prédio e monta um abrigo: horta, cisterna, ferro-velho e mais. Quem fica fora da equipe trabalha lá.</p>`
    const a = e.abrigo
    const b = M.balanco(e)
    const recursos = ['sucata', ...Object.keys(A.RECURSOS)].map((k) => `<div>${desenho(k)}<span><b data-rec="${k}">${fmt(k === 'sucata' ? e.sucata : a.rec[k])}</b>${k === 'sucata' ? '' : `<small> de ${fmt(A.estoqueMax(a))}</small>`}<br><small class="${b[k] < 0 ? 'menos' : 'mut'}">${b[k] < 0 ? '−' : '+'}${fmt(Math.abs(b[k]))} por hora</small></span></div>`).join('')
    const fome = A.comFome(a)
    const fila = a.obras.map((o, i) => `<li>${desenho(ICONE_OBRA[o.nome])}<span>${o.nome}, nível ${A.nivel(a, o.nome) + 1 + a.obras.slice(0, i).filter((x) => x.nome === o.nome).length}</span><span class="mut" ${i ? '' : 'data-obra'}>${i ? 'na fila' : tempo(o.resta)}</span></li>`).join('')
    const porCategoria = ['Especial', 'Produção', 'Defesa', 'Suporte'].map((cat) => `<h3>${{ Especial: 'Comando', Produção: 'Produção', Defesa: 'Defesa', Suporte: 'Apoio' }[cat]}</h3><div class="lista">${[...A.CONSTRUCOES.values()].filter((c) => c.cat === cat).map(cartaoObra).join('')}</div>`).join('')
    const max = A.pesquisaMax(a)
    const lab = A.nivel(a, 'Laboratório') ? `<h3>Pesquisas</h3><p class="mut">Valem para sempre, para todo o grupo.</p><div class="lista">${Object.entries(A.PESQUISAS).map(([k, p]) => {
      const nv = a.pesq[k] ?? 0
      const custo = A.custoPesquisa(nv)
      return `<article class="cartao obra" style="--c:#7ab0d0">${desenho('laboratorio')}<div><h3>${p.nome} <small class="mut">nível ${nv} de ${max}</small></h3><p>${nv ? p.texto(nv) : '<span class="mut">Ainda não pesquisada.</span>'}</p>
        <div class="acoes">${nv >= max ? '<span class="mut">Melhore o Laboratório para continuar</span>' : botao('pesquisar', `Pesquisar <span class="custo">${custos(custo)}</span>`, { k }, `class="forte" ${A.temRecursos(a, e.sucata, custo) ? '' : 'disabled'}`)}</div></div></article>`
    }).join('')}</div>` : ''
    return `<h2>Abrigo</h2><p class="mut">Cada sobrevivente gasta ${A.CONSUMO} de comida e ${A.CONSUMO} de água por hora. Quem fica fora da equipe pode trabalhar numa construção: rende mais com Qualidade alta, e o dobro se a função combina.</p>
      <div class="estoque">${recursos}</div>
      <p class="abrigo-moral ${fome ? 'menos' : 'mais'}">${fome ? 'Falta comida ou água: a produção cai 30% e a equipe luta com 10% menos ataque e vida.' : 'Comida e água em dia: +10% de produção.'}</p>
      ${defesa()}
      ${fila ? `<ol class="fila">${fila}</ol>` : `<p class="mut">Nenhuma obra em andamento. Cabem ${A.FILA} na fila.</p>`}
      ${porCategoria}${lab}`
  }],

  saquear: ['Saquear', () => (M.saqueAberto(e) && podeExpedicao() ? e.saque.cargas : 0), abaSaque],
  pvp: ['PVP', () => 0, abaPvp],
  mercado: ['Mercado', () => (M.abrigoAberto(e) ? e.mercado.ofertas.filter((o) => o.resta > 0 && podeNegociar(o)).length + (conta ? bolsa.meus.filter((a) => a.estado === 'vendido').length : 0) : 0), abaMercado],
  loja: ['Loja', () => 0, abaLoja],
  missoes: ['Missões', prontasMissoes, abaMissoes],
  cla: ['Clã', () => (cla.dados?.pendentes?.length ?? 0) + (cla.dados?.chefe && !cla.dados.chefe.bateuHoje && !(cla.dados.chefe.vida !== null && cla.dados.chefe.dano >= cla.dados.chefe.vida) ? 1 : 0), abaCla],

  baus: ['Baús', () => e.baus.length, () => {
    const pct = (v) => `${fmt(v * 100)}%`
    const cartoes = Object.entries(M.BAUS).map(([r, b]) => {
      const n = e.baus.filter((x) => x.r === r).length
      const cor = I.RARIDADES.get(r).color
      const dentro = [`${b.itens} ${b.itens > 1 ? 'itens' : 'item'} ${I.RARIDADES.get(I.CHAVES[b.item]).name} ou melhor`,
        M.oficinaAberta(e) ? `${pct(b.pet)} de chance de pet` : 'Pets depois do primeiro Blindado',
        `${pct(b.gente)} de chance de um sobrevivente ${b.min > 1 ? `${I.RARIDADES.get(I.CHAVES[b.min]).name} ou melhor` : ''}`]
      return `<article class="cartao bau${n ? '' : ' sem'}" style="--c:${cor}">${arteBau(r)}<div><h3>${b.nome} <span class="conta">× ${n}</span></h3><ul class="efeitos">${dentro.map((t) => `<li>${t}</li>`).join('')}</ul></div>
        <div class="acoes">${botao('abrirBau', 'Abrir', { r }, `class="forte" ${n ? '' : 'disabled'}`)}${e.vip && n > 1 ? botao('abrirBaus', `Abrir todos (${n})`, { r }) : ''}</div></article>`
    }).join('')
    return `<div class="linha"><div><h2>Baús</h2><p class="mut">${e.baus.length} de ${M.BAUS_MAX}. Os zumbis soltam baús, e o Blindado sempre solta um melhor. Abra para ganhar itens, pets e, com sorte, sobreviventes. Com ${M.BAUS_MAX} guardados, os novos viram sucata.</p></div>
      ${e.vip ? '' : '<button type="button" disabled title="Abrir todos de uma vez é um benefício do VIP">Abrir todos: só VIP</button>'}</div>
      <div class="lista baus">${cartoes}</div>`
  }],

  mapa: ['Mapa', () => 0, () => {
    const atual = Math.floor((e.fase - 1) / 10)
    const ultimo = Math.max(5, Math.ceil(e.recorde / 10))
    const setores = Array.from({ length: ultimo }, (_, i) => i) // do setor 1 até o do recorde (no começo, os 5 primeiros)
    return `<div class="linha"><div><h2>Mapa</h2><p class="mut">${e.parada ? `A equipe fica repetindo a fase ${M.nomeFase(e.parada)}. Se cair, recua uma e continua lá.` : `A equipe avança sozinha. Quando perde, recua uma fase e vence ${M.TREINO} lutas antes de tentar de novo. Quem cai fica ferido e se cura no abrigo.`} Toque numa fase já alcançada para ficar nela.</p></div>
      ${e.parada ? botao('ir', 'Voltar a avançar', { f: 0 }, 'class="forte"') : ''}</div>
      <ol class="mapa">${setores.map((i) => {
        const base = i * 10
        const aberta = e.recorde > base
        const nos = Array.from({ length: 10 }, (_, k) => {
          const f = base + k + 1
          const estado = e.fase === f ? 'aqui' : f < e.recorde ? 'feita' : f === e.recorde ? 'nova' : ''
          return botao('ir', k + 1, { f }, `class="${estado}${k === 9 ? ' chefe' : ''}" aria-label="Fase ${M.nomeFase(f)}${estado === 'aqui' ? ', equipe aqui' : ''}" aria-pressed="${e.parada === f}" ${f <= e.recorde ? '' : 'disabled'}`)
        }).join('')
        return `<li class="${aberta ? '' : 'fechada'}" ${i === atual ? 'aria-current="true"' : ''}><img src="${arquivoDoSetor(i % SETORES.length)}" width="200" height="80" alt="" loading="lazy"><div><h3>Setor ${i + 1}: ${nomeDoSetor(base + 1)}</h3><p class="mut">${!aberta ? `Abre ao vencer o setor ${M.nomeFase(base)}` : e.recorde > base + 10 ? 'Blindado vencido' : 'O Blindado espera na fase 10'}</p><div class="nos">${nos}</div></div></li>`
      }).join('')}</ol>`
  }],

  forja: ['Forja', () => 0, abaForja],
}

// ---------- Ações ----------

const ACOES = {
  minimizar: () => { const m = document.body.classList.toggle('docamin'); texto('minimizar', m ? 'Abrir' : 'Minimizar'); localStorage['sobrevida-docamin'] = m ? '1' : '' },
  pip: () => alternarPip(),
  pausa: () => { pausado = !pausado },
  aba: ({ v }) => { aba = v; const g = passoDoGuia(); if (g?.aba === v && v !== 'equipe') marcarGuia(g.k); if (v === 'saquear' || v === 'pvp') buscarJogadores(); if (v === 'mercado') buscarAnuncios(); if ($('caixa').open) $('caixa').close() },
  abrir: ({ id }) => { escolhido = Number(id); aba = 'equipe' },
  slot: ({ s }) => abrirSlot(s),
  melhorEquipe: () => {
    const r = agir('montarMelhorEquipe')
    const nomes = (ids) => ids.map((id) => M.doGrupo(e, id).nome).join(', ')
    recado(!r ? 'A equipe já é a mais forte' : r.entram.length ? `Entram: ${nomes(r.entram)}. Saem: ${nomes(r.saem) || 'ninguém'}` : `Mesma equipe, ${r.trocas} ${r.trocas === 1 ? 'item trocado' : 'itens trocados'}`)
  },
  melhores: () => { const n = agir('equiparMelhores'); recado(n ? `${n} ${n > 1 ? 'itens equipados' : 'item equipado'}` : 'A equipe já usa os melhores itens') },
  resgatar: () => { const h = agir('resgatar'); if (h) mostrarAchado(h, 'Sobrevivente resgatado') },
  resgatarTodos: () => {
    const novos = []
    while (e.resgates > 0 && e.grupo.length < M.grupoMax(e)) { const h = agir('resgatar'); if (!h) break; novos.push(h) }
    if (novos.length === 1) return mostrarAchado(novos[0], 'Sobrevivente resgatado')
    if (novos.length) mostrarResgatados(novos)
  },
  abrirBau: ({ r }) => {
    const b = e.baus.filter((x) => x.r === r).sort((x, y) => y.nv - x.nv)[0] // primeiro o de fase mais alta
    if (b) mostrarBau(agir('abrirBau', b.id), 1)
  },
  negociar: ({ i }) => {
    const o = agir('mercado', Number(i))
    if (o) recado(o.k === 'venda' ? `Vendeu ${fmt(o.q)} de ${NOME_REC[o.r]} por ${fmt(o.preco)} de sucata` : o.k === 'bau' ? `${M.BAUS[o.r].nome} comprado: está na aba Baús` : `Comprou ${fmt(o.q)} de ${NOME_REC[o.r]}`)
  },
  tipoTroca: ({ v }) => { anuncioNovo.tipo = ['item', 'pet'].includes(v) ? v : 'rec' },
  escolherPetTroca: () => {
    const lista = [...e.pets].sort((a, b) => rar(b).i - rar(a).i || Pt.forcaPet(b) - Pt.forcaPet(a))
    abrirCaixa(`<h2>Qual pet anunciar?</h2><p class="mut">Só os soltos no canil; tire antes o pet de um sobrevivente.</p><div class="lista">${lista.map((p) => cartaoPet(p, botao('petTroca', 'Escolher', { id: p.id }, 'class="forte"'))).join('')}</div>`)
  },
  petTroca: ({ id }) => { anuncioNovo.pet = Number(id); anuncioNovo.tipo = 'pet'; $('caixa').close() },
  escolherItemTroca: () => {
    const lista = [...e.mochila].sort((a, b) => rar(b).i - rar(a).i || I.forcaItem(b) - I.forcaItem(a))
    abrirCaixa(`<h2>Qual item anunciar?</h2><p class="mut">Só os da mochila; tire da equipe antes um item equipado.</p><div class="lista">${lista.map((it) => item(it, botao('itemTroca', 'Escolher', { id: it.id }, 'class="forte"'))).join('')}</div>`)
  },
  itemTroca: ({ id }) => { anuncioNovo.item = Number(id); anuncioNovo.tipo = 'item'; $('caixa').close() },
  anunciar: async () => {
    if (anuncioNovo.tipo === 'pet') {
      const p = petEscolhido(), preco = Number(anuncioNovo.preco)
      if (!p) return recado('Escolha um pet do canil.')
      const [min, max] = M.faixaDoPet(e, p)
      if (!Number.isInteger(preco) || preco < min || preco > max) return recado(`O preço precisa ficar entre ${fmt(min)} e ${fmt(max)} de sucata.`)
      return pedirTroca({ op: 'anunciarPet', id: p.id, preco }, () => { anuncioNovo.pet = null; anuncioNovo.preco = ''; return `Anúncio publicado: ${p.nome} por ${fmt(preco)} de sucata` })
    }
    if (anuncioNovo.tipo === 'item') {
      const it = itemEscolhido(), preco = Number(anuncioNovo.preco)
      if (!it) return recado('Escolha um item da mochila.')
      const [min, max] = M.faixaDoItem(it)
      if (!Number.isInteger(preco) || preco < min || preco > max) return recado(`O preço precisa ficar entre ${fmt(min)} e ${fmt(max)} de sucata.`)
      return pedirTroca({ op: 'anunciarItem', id: it.id, preco }, () => { anuncioNovo.item = null; anuncioNovo.preco = ''; return `Anúncio publicado: ${it.nome} por ${fmt(preco)} de sucata` })
    }
    const r = anuncioNovo.r, q = Number(anuncioNovo.q), preco = Number(anuncioNovo.preco)
    const [min, max] = M.faixaDaTroca(e, r, q || M.TROCA_MIN)
    const erro = !Number.isInteger(q) || q < M.TROCA_MIN ? `Anuncie pelo menos ${M.TROCA_MIN}.` : q > e.abrigo.rec[r] ? `Você só tem ${fmt(Math.floor(e.abrigo.rec[r]))} de ${NOME_REC[r]}.`
      : !Number.isInteger(preco) || preco < min || preco > max ? `O preço precisa ficar entre ${fmt(min)} e ${fmt(max)} de sucata.` : ''
    if (erro) return recado(erro)
    await pedirTroca({ op: 'anunciar', r, q, preco }, () => { anuncioNovo.q = anuncioNovo.preco = ''; return `Anúncio publicado: ${fmt(q)} de ${NOME_REC[r]} por ${fmt(preco)} de sucata` })
  },
  verAnuncios: ({ id }) => verAnunciosDe(id),
  pegarMissao: ({ ch }) => { const r = agir('missao', ch); if (r) avisar(ch.endsWith(':tudo') ? 'Todas fechadas!' : 'Missão cumprida', textoGanho(r), 'Ótimo') },
  irGuia: ({ v }) => ACOES.aba({ v }),
  fecharGuia: ({ passo }) => { marcarGuia(passo); painel(true) },
  pularGuia: () => { localStorage.setItem(GUIA, JSON.stringify(PASSOS.map((p) => p.k))); desenhado = ''; painel(true) },
  atualizarCla: () => lerCla(true),
  denunciarMsg: async ({ id }) => { if (!(await perguntar('Denunciar mensagem?', 'A moderação do jogo vai ler esta mensagem e decidir se ela sai do chat. Quem escreveu não fica sabendo quem denunciou.', 'Denunciar'))) return; const r = await pedirCla({ op: 'denunciar', id: Number(id) }); if (r) recado('Mensagem denunciada') },
  criarCla: () => pedirCla({ op: 'criarCla', nome: cla.nome }),
  entrarCla: ({ id }) => pedirCla({ op: 'entrarCla', id: Number(id) }),
  sairCla: async () => { if (await perguntar('Sair do clã?', 'Você deixa o chat, as doações e o chefão desta semana. Dá para entrar de novo depois, se houver vaga.', 'Sair')) pedirCla({ op: 'sairCla' }) },
  mensagemCla: async () => { if (!cla.texto.trim()) return; const r = await pedirCla({ op: 'mensagem', texto: cla.texto }); if (r) { cla.texto = ''; painel(true) } },
  golpearChefe: async () => { const r = await pedirCla({ op: 'golpearChefe' }); if (r?.golpe) avisar('Golpe no chefão', `Você tirou ${fmt(r.golpe)} de vida dele.`, 'Ótimo') },
  premioCla: async () => { const r = await pedirCla({ op: 'premioCla' }, true); if (r) avisar('Chefão do clã', `Você ganhou um ${M.BAUS[r.premio.bau].nome}. Ele está na aba Baús.`, 'Ótimo') },
  doarCla: async () => {
    const para = cla.para || cla.dados?.membros.find((m) => !m.eu)?.apelido, q = Math.floor(Number(cla.q))
    if (!para || !(q >= M.TROCA_MIN)) return recado(`Escolha para quem e uma quantidade de pelo menos ${M.TROCA_MIN}.`)
    if (!(await perguntar(`Doar ${fmt(q)} de ${NOME_REC[cla.r]} para ${para}?`, 'O recurso sai do seu abrigo agora e fica esperando no clã até a pessoa receber.', 'Doar'))) return
    const r = await pedirCla({ op: 'doar', para, r: cla.r, q }, true)
    if (r) { cla.q = ''; avisar('Doação feita', `${fmt(q)} de ${NOME_REC[cla.r]} foram para ${para}.`, 'Ótimo') }
  },
  receberDoacoes: async () => { const r = await pedirCla({ op: 'receberDoacoes' }, true); if (r) avisar('Doações recebidas', Object.entries(r.recebido).map(([k, q]) => `${fmt(q)} de ${NOME_REC[k]}`).join(', ') + '.', 'Ótimo') },
  pegarPresente: async ({ pid }) => {
    if (mimos.pegando) return
    mimos.pegando = true
    desenhado = ''
    try {
      if ((await conta.enviar()) !== 'ok') return recado('Sem conexão com o servidor. Tente de novo.')
      const r = await pedir({ op: 'pegarPresente', id: pid, rev: conta.enviar.rev() })
      if (r.status !== 200) { recado({ pegou: 'Esse presente já foi pego.', presente: 'Esse presente não está mais disponível.', rev: 'A partida mudou. Tente de novo.' }[r.erro] ?? 'O servidor não entregou o presente agora. Tente de novo.'); return lerPresentes() }
      mimos.lista = mimos.lista.filter((p) => p.id !== pid)
      await abrirNuvem(false, true)
      avisar('Presente recebido', `${r.motivo}: ${textoDosGanhos(r.ganhos)}. Baús ficam na aba Baús e sobreviventes na aba Equipe.`, 'Ótimo')
    } finally {
      mimos.pegando = false
      desenhado = ''
    }
  },
  pegarEvento: () => { const r = agir('evento'); if (r) avisar('Meta do evento cumprida', textoGanho(r), 'Ótimo') },
  pegarPresenca: () => { const r = agir('presenca'); if (r) avisar(`Presença: dia ${r.n}`, textoGanho(r), 'Ótimo') },
  comprarLoja: async ({ pac: k }) => {
    if (!M.podeComprarNaLoja(e, k)) return
    if (!(await perguntar(`Comprar ${M.LOJA[k].nome}?`, `Custa ${fmt(M.precoDaLoja(e, k))} de sucata.`, 'Comprar'))) return
    const r = agir('loja', k)
    if (r) mostrarCompraDaLoja(r)
  },
  comprarAnuncio: async ({ id }) => {
    const daVitrine = vitrine.lista.find((x) => x.id === Number(id))
    const a = bolsa.anuncios.find((x) => x.id === Number(id)) ?? daVitrine
    if (daVitrine) $('caixa').close()
    if (a && await perguntar(a.pet ? `Comprar ${a.pet.nome}?` : a.item ? `Comprar ${a.item.nome}?` : `Comprar ${fmt(a.quantidade)} de ${NOME_REC[a.recurso]}?`, `Custa ${fmt(a.preco)} de sucata. Quem vende é ${esc(a.apelido)}.`, 'Comprar'))
      await pedirTroca({ op: 'comprarAnuncio', id: a.id }, (x) => (x.pet ? `Comprou ${x.pet.nome}: está no canil, na aba Pets` : x.item ? `Comprou ${x.item.nome}: está na Mochila` : `Comprou ${fmt(x.q)} de ${NOME_REC[x.r]}`))
    if (daVitrine) verAnunciosDe(vitrine.nome) // volta para a vitrine dele, já sem o que foi comprado
  },
  retirarAnuncio: ({ id }) => pedirTroca({ op: 'retirarAnuncio', id: Number(id) }, (x) => (x.pet ? `${x.pet.nome} voltou para o canil` : x.item ? `${x.item.nome} voltou para a mochila` : `${fmt(x.q)} de ${NOME_REC[x.r]} voltaram para o Depósito`)),
  receberVendas: () => pedirTroca({ op: 'receberVendas' }, (x) => `Recebeu ${fmt(x.sucata)} de sucata das vendas`),
  filtroTroca: async ({ v }) => { bolsa.filtro = v; await buscarAnuncios(true) },
  atualizarTroca: () => buscarAnuncios(true),
  abrirBaus: ({ r }) => { const n = e.baus.filter((b) => b.r === r).length; const res = agir('abrirBaus', r); if (res) mostrarBau(res, n) },
  entrar: ({ id }) => { if (!agir('escalar', Number(id))) abrirTroca(Number(id)) },
  trocar: ({ sai, entra }) => { agir('trocar', Number(sai), Number(entra)); escolhido = Number(entra); $('caixa').close() },
  tirar: ({ id }) => agir('tirar', Number(id)),
  ascender: async ({ id }) => {
    const h = M.doGrupo(e, Number(id))
    if (await perguntar('Ascender?', `${M.copiasPara(h)} cópias de ${h.nome} viram uma só, de raridade maior. Os itens das outras voltam para a mochila.`, 'Ascender')) {
      const novo = agir('ascender', h.id)
      if (novo) mostrarAchado(novo, 'Ascensão')
    }
  },
  dispensar: async ({ id }) => {
    const h = M.doGrupo(e, Number(id))
    if (await perguntar(`Dispensar ${h.nome}?`, `Você recebe ${fmt(M.valorDispensa(e, h))} de sucata e não dá para desfazer.`, 'Dispensar')) agir('dispensar', h.id)
  },
  filtro: ({ v }) => { filtro = v },
  filtroFuncao: ({ v }) => { filtroGente.funcao = v },
  limparGente: () => { filtroGente = { ...filtroGente, funcao: '', raridade: '', situacao: '' } },
  desmontar: async ({ id }) => {
    const it = e.mochila.find((x) => x.id === Number(id))
    if (it && (rar(it).i < 4 || (await perguntar(`Desmontar ${it.nome}?`, `É um item ${rar(it).name} e não dá para desfazer.`, 'Desmontar')))) recado(`+${fmt(agir('desmontar', [it.id]))} de sucata`)
  },
  limpar: () => recado(`+${fmt(agir('desmontar', e.mochila.filter((it) => rar(it).i <= 1 && (!filtro || I.CATALOGO.get(it.nome).categoria === filtro)).map((it) => it.id)))} de sucata`),
  ir: ({ f }) => { agir('irPara', Number(f)) },
  fabricar: ({ c }) => { const it = agir('fabricar', c); if (it) recado(`Fabricado: ${it.nome} (${rar(it).name})`) },
  refinar: ({ id }) => { if (agir('refinar', Number(id))) { recado('Item refinado'); if ($('caixa').open && slotAberto) abrirSlot(slotAberto) } },
  forjaModo: ({ v }) => { forja.modo = v },
  forjaRar: ({ v }) => { forja.rar = v; forja.sel = [] },
  forjaItem: ({ id }) => { const n = Number(id); forja.sel = forja.sel.includes(n) ? forja.sel.filter((x) => x !== n) : forja.sel.length < 4 ? [...forja.sel, n] : forja.sel },
  forjaFracos: () => { forja.sel = M.quatroMaisFracos(e, forja.rar) ?? [] },
  forjaCombinar: () => { if (forja.sel.length === 4) combinarEMostrar(forja.sel); forja.sel = [] },
  forjaIguais: () => { const nome = M.itemComQuatro(e, forja.rar); if (nome) combinarEMostrar(M.quatroMaisFracos(e, forja.rar, nome)); forja.sel = [] },
  forjaFiltro: ({ v }) => { forja.cat = v },
  forjaTodos: async () => {
    const n = e.mochila.filter((it) => it.raridade === forja.rar && M.podeCombinar(it)).length
    if (!(await perguntar(`Combinar todos os ${I.RARIDADES.get(forja.rar).name}?`, `${n} itens da mochila entram, de 4 em 4, os mais fracos primeiro, até sobrarem menos de 4. Equipados e refinados ficam de fora.`, 'Combinar todos'))) return
    forja.sel = []
    mostrarCombinacao(agir('combinarTodos', forja.rar))
  },
  escolherPet: () => abrirPets(escolhido),
  ordem: () => { if (e.local === 'luta') agir('voltar'); else if (!agir('sair')) recado('Ninguém em condição de lutar. Ponha alguém saudável na equipe.') },
  opcaoSaque: ({ v }) => { opcaoSaque = v; if (v === 'defesa') buscarJogadores(true) },
  expedicao: ({ id }) => { escolhaSaque = { id: Number(id), modo: M.membros(e).length ? 'equipe' : 'outro', ids: [] }; abrirExpedicao() },
  modoSaque: ({ v }) => { if (escolhaSaque) { escolhaSaque.modo = v; abrirExpedicao() } },
  quemSaque: ({ id }) => {
    if (!escolhaSaque) return
    const n = Number(id), ids = escolhaSaque.ids
    escolhaSaque.ids = ids.includes(n) ? ids.filter((x) => x !== n) : ids.length < M.EQUIPE_MAX ? [...ids, n] : ids
    abrirExpedicao()
  },
  enviarSaque: () => {
    if (!escolhaSaque) return
    const r = agir('saquearNpc', escolhaSaque.id, escolhaSaque.modo === 'equipe' ? 'equipe' : [...escolhaSaque.ids])
    escolhaSaque = null
    if ($('caixa').open) $('caixa').close()
    if (!r) return recado('Não deu para mandar a expedição.')
    aba = 'saquear'
    recado(`A expedição saiu para ${r.alvo.nome}. Chega em ${tempo(r.resta)}.`)
  },
  verLuta: ({ q }) => {
    const u = q === 'exp' ? e.saque.exp : e.saque.ultima
    if (u && (q !== 'exp' || u.fase === 'volta')) mostrarLuta(lutaDe(u))
  },
  saquear: async ({ t, id }) => {
    if (t === 'npc') return ACOES.expedicao({ id })
    if (await perguntar(`Atacar ${id}?`, 'Gasta 1 dos seus saques. Sua equipe luta contra a equipe dele e o portão do abrigo. Se perder, volta ferida.', 'Atacar')) await saquearJogador(id)
  },
  atacarNome: async () => {
    const nome = ($('apelidoalvo')?.value ?? '').trim()
    if (!nome) return recado('Escreva o apelido de quem você quer atacar.')
    if (nome.toLowerCase() === (jogadores.apelido ?? '').toLowerCase()) return recado('Esse é o seu apelido.')
    if (e.saque.cargas < 1) return recado('Sem saques guardados agora.')
    if (await perguntar(`Atacar ${nome}?`, 'Gasta 1 dos seus saques. Sua equipe luta contra a equipe dele e o portão do abrigo. Se perder, volta ferida.', 'Atacar')) await saquearJogador(nome)
  },
  tratar: ({ id }) => { if (agir('tratar', Number(id))) recado('Curado') },
  obra: ({ n }) => abrirObra(n),
  construir: ({ n }) => { if (agir('construir', n)) { recado(`Obra de ${n} na fila`); if ($('caixa').open && obraAberta === n) abrirObra(n) } },
  pesquisar: ({ k }) => { if (agir('pesquisar', k)) recado(`${A.PESQUISAS[k].nome}: nível ${e.abrigo.pesq[k]}`) },
  vagaObra: ({ n }) => abrirTrabalho(n),
  trabalhar: ({ n, id }) => { agir('trabalhar', n, Number(id)); $('caixa').close() },
  petDe: ({ id }) => abrirPets(Number(id)),
  darPet: ({ h, id }) => { agir('darPet', Number(h), Number(id)); $('caixa').close() },
  tirarPet: ({ h }) => { agir('tirarPet', Number(h)); $('caixa').close() },
  treinarPet: ({ id }) => agir('treinarPet', Number(id)),
  limparPets: () => { filtroPets.raridade = filtroPets.familia = '' },
  soltarEmMassa: () => {
    const opcoes = [['comum', 'Comuns'], ['incomum', 'Comuns e Incomuns'], ['raro', 'até Raros']].map(([r, nome]) => [nome, e.pets.filter((p) => rar(p).i <= I.RARIDADES.get(r).i)])
    const vistos = e.pets.filter(doFiltroDePets)
    if (filtroPets.raridade || filtroPets.familia) opcoes.push(['os do filtro atual', vistos])
    const linha = ([nome, lista], i) => `<li><span><b>Soltar ${nome}</b><br><span class="mut">${lista.length} ${lista.length === 1 ? 'pet' : 'pets'}, +${fmt(lista.reduce((s, p) => s + Pt.valorPet(p, e.recorde), 0))} de sucata</span></span>${botao('soltarVarios', 'Soltar', { i }, lista.length ? 'class="forte"' : 'disabled')}</li>`
    soltarOpcoes = opcoes.map(([, l]) => l.map((p) => p.id))
    abrirCaixa(`<h2>Soltar em massa</h2><p class="mut">Só pets do canil; os que estão com a equipe ficam. Cada pet solto vira sucata e não dá para desfazer.</p><ul class="emmassa">${opcoes.map(linha).join('')}</ul>`)
  },
  dispensarEmMassa: () => {
    const f = filtroGente
    const livres = e.grupo.filter(podeDispensarJa)
    const opcoes = [['Comuns', 'comum'], ['Comuns e Incomuns', 'incomum'], ['até Raros', 'raro']].map(([nome, r]) => [nome, livres.filter((h) => rar(h).i <= I.RARIDADES.get(r).i)])
    if (f.funcao || f.raridade || f.situacao) opcoes.push(['os do filtro atual', livres.filter((h) => (!f.funcao || M.funcao(h) === f.funcao) && (!f.raridade || h.raridade === f.raridade) && (!f.situacao || SITUACOES[f.situacao][1](h)))])
    dispensarOpcoes = opcoes.map(([, l]) => l.map((h) => h.id))
    const linha = ([nome, lista], i) => `<li><span><b>Dispensar ${nome}</b><br><span class="mut">${lista.length} ${lista.length === 1 ? 'sobrevivente' : 'sobreviventes'}, +${fmt(lista.reduce((s, h) => s + M.valorDispensa(e, h), 0))} de sucata</span></span>${botao('dispensarVarios', 'Dispensar', { i }, lista.length ? 'class="forte"' : 'disabled')}</li>`
    abrirCaixa(`<h2>Dispensar em massa</h2><p class="mut">Quem está na equipe, trabalhando no abrigo, em saque ou ferido fica. Os itens de quem sai vão para a mochila e o pet para o canil. Não dá para desfazer.</p><ul class="emmassa">${opcoes.map(linha).join('')}</ul>`)
  },
  dispensarVarios: async ({ i }) => {
    const ids = dispensarOpcoes[Number(i)] ?? []
    $('caixa').close()
    const lista = ids.map((id) => M.doGrupo(e, id)).filter((h) => h && podeDispensarJa(h))
    if (!lista.length) return
    const total = lista.reduce((s, h) => s + M.valorDispensa(e, h), 0)
    if (!(await perguntar(`Dispensar ${lista.length} ${lista.length === 1 ? 'sobrevivente' : 'sobreviventes'}?`, `Você recebe ${fmt(total)} de sucata e não dá para desfazer.`, 'Dispensar todos'))) return
    let ganho = 0
    for (const h of lista) ganho += agir('dispensar', h.id) || 0
    recado(`${lista.length} ${lista.length === 1 ? 'dispensado' : 'dispensados'}: +${fmt(ganho)} de sucata`)
  },
  soltarVarios: async ({ i }) => {
    const ids = soltarOpcoes[Number(i)] ?? []
    $('caixa').close()
    const lista = ids.map((id) => e.pets.find((p) => p.id === id)).filter(Boolean)
    if (!lista.length) return
    const total = lista.reduce((s, p) => s + Pt.valorPet(p, e.recorde), 0)
    if (!(await perguntar(`Soltar ${lista.length} ${lista.length === 1 ? 'pet' : 'pets'}?`, `Você recebe ${fmt(total)} de sucata e não dá para desfazer.`, 'Soltar todos'))) return
    let ganho = 0
    for (const p of lista) ganho += agir('soltarPet', p.id) || 0
    recado(`${lista.length} ${lista.length === 1 ? 'pet solto' : 'pets soltos'}: +${fmt(ganho)} de sucata`)
  },
  soltarPet: async ({ id }) => {
    const p = e.pets.find((x) => x.id === Number(id))
    if (p && (await perguntar(`Soltar ${p.nome}?`, `Você recebe ${fmt(Pt.valorPet(p, e.recorde))} de sucata e não dá para desfazer.`, 'Soltar'))) agir('soltarPet', p.id)
  },
  equipar: ({ s, id }) => { agir('equipar', escolhido, s, Number(id)); $('caixa').close() },
  desequipar: ({ s }) => { agir('desequipar', escolhido, s); $('caixa').close() },
  velocidade: () => { velocidade = { 1: 3, 3: 10, 10: 1 }[velocidade]; texto('velocidade', `Velocidade ${velocidade}×`) },
  ajuda: () => $('ajuda').showModal(),
  recomecar: async () => {
    if ($('conta').open) $('conta').close()
    if (await perguntar('Recomeçar do zero?', 'Você perde todos os sobreviventes, itens e progresso.', 'Apagar e recomeçar')) {
      if (!conta) localStorage.removeItem(CHAVE)
      mostrarEscolha(true)
    }
  },
}
document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('[data-a]')
  if (!b || b.disabled || !e) return
  await ACOES[b.dataset.a](b.dataset)
  if (!e) return
  painel(true)
  guardar()
})
document.addEventListener('change', (ev) => {
  if (e && ev.target.matches('[data-descartar]')) { agir('descartar', ev.target.value); guardar() }
  if (e && ev.target.id === 'recuo') { agir('recuo', ev.target.value); guardar() }
  if (e && ev.target.dataset.gente) { filtroGente[ev.target.dataset.gente] = ev.target.value; painel(true) }
  if (e && ev.target.dataset.petf) { filtroPets[ev.target.dataset.petf] = ev.target.value; painel(true) }
})
// O anúncio novo da troca: guarda o que foi digitado (o painel é refeito) e mostra a faixa de preço.
document.addEventListener('input', (ev) => {
  const k = ev.target.dataset?.troca
  if (!e || !k) return
  anuncioNovo[k] = ev.target.value
  texto('contaanuncio', contaDoAnuncio())
})

function abrirCaixa(html) {
  $('caixa').classList.remove('comproximo')
  $('caixac').innerHTML = html
  pintar($('caixac'))
  if (!$('caixa').open) $('caixa').showModal()
}
// O resultado de um baú fecha com um toque em qualquer lugar (dentro ou fora da janela), menos nos botões.
$('caixa').addEventListener('click', (ev) => {
  if ($('caixac').querySelector('.aberto') && !ev.target.closest('button, a, input, select')) $('caixa').close()
})
let slotAberto = null
function abrirSlot(s) {
  slotAberto = s
  obraAberta = null
  const h = M.doGrupo(e, escolhido)
  const atual = h.equip[s]
  const lista = M.servem(e, h, s).map((it) => [it, M.ganhoDeForca(e, h, s, it)]).sort((a, b) => b[1] - a[1])
  abrirCaixa(`<h2>${I.SLOTS[s]} de ${h.nome}</h2>${atual ? item(atual, botao('desequipar', 'Tirar', { s }) + refino(atual)) : '<p>Nada equipado.</p>'}
    <div class="lista">${lista.map(([it, g]) => item(it, `${diferenca(g)}<br>${botao('equipar', 'Equipar', { s, id: it.id }, g > 0 ? 'class="forte"' : '')}`)).join('') || `<p>Nenhum item da mochila serve para ${M.FUNCOES[M.funcao(h)]} aqui.</p>`}</div>`)
}
function cartaoObra(c) {
  const a = e.abrigo
  const n = A.nivel(a, c.nome), futuro = A.nivelFuturo(a, c.nome)
  const custo = A.custoObra(c.nome, futuro + 1)
  const trava = !A.podeSubir(a, c.nome) ? (c.nome === A.CENTRAL ? 'Nível máximo' : A.nivelFuturo(a, A.CENTRAL) < c.abre ? `Abre com a Central no nível ${c.abre}` : `Suba a Central para o nível ${futuro + 1}`) : a.obras.length >= A.FILA ? `Fila cheia (${A.FILA} obras)` : Object.entries(custo).some(([k, v]) => k !== 'sucata' && v > A.estoqueMax(a)) ? `Custa mais do que o Depósito guarda (${fmt(A.estoqueMax(a))}). Melhore o Depósito primeiro` : ''
  const h = M.doGrupo(e, a.trab[c.nome])
  const vaga = A.TRABALHO(c) && n ? botao('vagaObra', h ? `${h.nome} <span class="mut">+${fmt(M.trabalhoDe(e, c.nome) * 100)}%</span>` : 'Pôr alguém para trabalhar', { n: c.nome }, h ? '' : 'class="livre"') : ''
  return `<article class="cartao obra" style="--c:${n ? '#9cc46a' : '#48524c'}">${desenho(ICONE_OBRA[c.nome])}<div><h3>${c.nome} <small class="mut">${n ? `nível ${n}` : 'não construída'}</small></h3>
    <p>${n ? efeitoObra(c.nome, n) : '<span class="mut">Ainda não existe.</span>'}</p>${trava ? '' : `<p class="mut">Nível ${futuro + 1}: ${efeitoObra(c.nome, futuro + 1)}</p>`}
    <div class="acoes">${trava ? `<span class="mut">${trava}</span>` : botao('construir', `${n || futuro ? 'Melhorar' : 'Construir'} <span class="custo">${custos(custo)}</span><small>${tempo(A.tempoObra(c.nome, futuro + 1))}</small>`, { n: c.nome }, `class="forte" ${A.temRecursos(a, e.sucata, custo) ? '' : 'disabled'}`)}${vaga}</div></div></article>`
}
let obraAberta = null
function abrirObra(nome) {
  const c = A.CONSTRUCOES.get(nome)
  obraAberta = nome
  abrirCaixa(`<div class="lista">${cartaoObra(c)}</div><div class="acoes">${botao('aba', 'Ver o abrigo inteiro', { v: 'abrigo' })}</div>`)
}
// Nas abas Abrigo e Saquear, a cena mostra o abrigo no lugar de sempre, mesmo com a equipe lutando.
const verAbrigo = () => aba === 'abrigo' || aba === 'saquear'
// Toque e mouse na cena do abrigo: a cena é ampliada e pode estar cortada (object-fit: cover).
function obraNoPonto(ev) {
  if (!e || (e.local === 'luta' && !verAbrigo())) return null
  const t = $('tela'), q = t.getBoundingClientRect()
  const s = Math.max(q.width / t.width, q.height / t.height)
  const x = (ev.clientX - q.left) / s / 3, y = (ev.clientY - q.top - (q.height - t.height * s) / 2) / s / 3
  return areasDoAbrigo.find((a) => x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h)?.nome ?? null
}
// Na luta, a pilha de baús atrás da equipe abre o menu de baús.
function bauNoPonto(ev) {
  if (!e || e.local !== 'luta' || verAbrigo() || !areaDoBau) return false
  const t = $('tela'), q = t.getBoundingClientRect()
  const s = Math.max(q.width / t.width, q.height / t.height)
  const x = (ev.clientX - q.left - (q.width - t.width * s) / 2) / s / 3, y = (ev.clientY - q.top - (q.height - t.height * s) / 2) / s / 3
  const a = areaDoBau
  return x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h
}
$('tela').addEventListener('pointermove', (ev) => { const n = obraNoPonto(ev); focarAbrigo(n); $('tela').style.cursor = n || bauNoPonto(ev) ? 'pointer' : '' })
$('tela').addEventListener('pointerleave', () => focarAbrigo(null))
document.addEventListener('click', (ev) => {
  if (ev.target.id !== 'mapasaque' || !e) return
  const al = alvoNoPonto(ev.target, ev, alvosDoMapa().filter((a) => a.tipo !== 'rota'))
  alvoSel = al?.chave ?? null
  painel(true)
  if (al) document.getElementById(`alvo-${al.chave}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
})
$('tela').addEventListener('click', (ev) => {
  const n = obraNoPonto(ev)
  if (document.body.classList.contains('doca') && !n) { aba = 'equipe'; painel(true); return } // a janelinha leva de volta ao Ao vivo
  if (n) abrirObra(n)
  else if (bauNoPonto(ev)) { aba = 'baus'; painel(true); $('painel').scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }
})
$('recuo').innerHTML = Object.entries(M.RECUAR).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')
function abrirTrabalho(nome) {
  obraAberta = null
  const c = A.CONSTRUCOES.get(nome)
  const livres = e.grupo.filter((h) => !e.equipe.includes(h.id) && M.saudavel(h)).map((h) => [h, A.bonusTrabalho(h.qualidade, M.funcao(h), c)]).sort((x, y) => y[1] - x[1])
  const atual = M.doGrupo(e, e.abrigo.trab[nome])
  abrirCaixa(`<h2>Quem trabalha em ${nome}?</h2><p>Rende mais com Qualidade alta. ${M.FUNCOES[c.funcao]} rende o dobro aqui. Quem está na equipe não pode trabalhar.</p>
    ${atual ? `<div class="acoes">${botao('trabalhar', `Liberar ${atual.nome}`, { n: nome, id: 0 })}</div>` : ''}
    <div class="lista">${livres.map(([h, g]) => `<article class="cartao" style="--c:${rar(h).color}">${retrato(h)}<div><h3>${h.nome}</h3><p class="mut">${M.FUNCOES[M.funcao(h)]} · Qualidade ${h.qualidade}${trabalhoDo(h) ? ` · trabalha: ${trabalhoDo(h)}` : ''}</p><p class="mais">+${fmt(g * 100)}% de produção</p></div>${h === atual ? '<span class="mut">Aqui</span>' : botao('trabalhar', 'Escolher', { n: nome, id: h.id }, 'class="forte"')}</article>`).join('') || '<p>Todos estão na equipe. Resgate mais gente para trabalhar.</p>'}</div>`)
}
function abrirPets(id) {
  slotAberto = null
  const h = M.doGrupo(e, id)
  const ordem = [...e.pets].sort((a, b) => rar(b).i - rar(a).i || Pt.forcaPet(b) - Pt.forcaPet(a))
  abrirCaixa(`<h2>Pet de ${h.nome}</h2>${h.pet ? cartaoPet(h.pet, e.pets.length >= M.canilMax(e) ? '<span class="mut">Canil cheio: troque por outro pet ou libere espaço</span>' : botao('tirarPet', 'Tirar', { h: h.id })) : '<p>Sem pet.</p>'}
    <div class="lista">${ordem.map((p) => cartaoPet(p, `${M.petsDaEquipe(e).some((x) => x.nome === p.nome && x !== h.pet) ? '<span class="mut">Já tem um igual na equipe</span>' : ''}${botao('darPet', 'Levar', { h: h.id, id: p.id }, 'class="forte"')}`)).join('') || '<p>Nenhum pet no canil.</p>'}</div>`)
}
const abrirTroca = (entra) => abrirCaixa(`<h2>Quem sai da equipe?</h2><p>${M.doGrupo(e, entra).nome} entra no lugar. Cada um mantém os próprios itens.</p>
  <div class="lista">${M.membros(e).map((h) => `<article class="cartao" style="--c:${rar(h).color}">${retrato(h)}<div><h3>${h.nome}</h3><p class="mut">${M.FUNCOES[M.funcao(h)]} · poder ${fmt(M.poder(e, h))}</p></div>${botao('trocar', 'Trocar', { sai: h.id, entra })}</article>`).join('')}</div>`)
// O que saiu dos baús abertos, do mais raro para o mais comum.
// Baú desenhado (public/baus): a folha tem 4 quadros; ao abrir, a animação passa por eles e fica no último.
const arteBau = (r, abre = false) => `<span class="bau-arte${abre ? ' abre' : ''}" style="--bau:url(/baus/${r}.png)" aria-hidden="true"></span>`
function mostrarBau(res, n) {
  if (!res) return
  const r = (a) => I.RARIDADES.get(a.raridade)
  const figura = (a) => a.tipo === 'item' ? desenho(iconeDoItem(a)) : a.tipo === 'pet' ? fotoPet(a.nome) : a.raridade === 'sucata' ? desenho('acessorio') : retrato(a)
  const tipo = { item: 'Item', pet: 'Pet', gente: 'Sobrevivente' }
  const lista = [...res.achados].sort((x, y) => r(y).i - r(x).i)
  // o próximo é da mesma raridade; se acabou, o melhor que sobrou
  const iguais = e.baus.filter((b) => b.r === res.r).length
  const proximo = iguais ? res.r : Object.keys(M.BAUS).reverse().find((k) => e.baus.some((b) => b.r === k))
  abrirCaixa(`<div class="aberto">${arteBau(res.r, true)}<h2>${n > 1 ? `${n} baús abertos` : M.BAUS[res.r].nome}</h2>
    <ul class="saiu">${lista.map((a) => `<li style="--c:${r(a).color}">${figura(a)}<span><b>${a.nome}</b><small>${tipo[a.tipo]}${a.raridade === 'sucata' ? '' : ` · ${r(a).name}`}${a.sucata ? ' · virou sucata' : ''}</small></span></li>`).join('')}</ul>
    ${proximo ? `<div class="acoes" style="justify-content:center">${botao('abrirBau', `Abrir o próximo baú${proximo === res.r ? '' : ` (${M.BAUS[proximo].nome.replace('Baú ', '')})`}`, { r: proximo }, 'class="forte"')}${e.vip && iguais > 1 ? botao('abrirBaus', `Abrir todos (${iguais})`, { r: res.r }) : ''}</div>` : ''}</div>`)
  $('caixa').classList.toggle('comproximo', !!proximo) // com um próximo baú, ele fica no lugar do Fechar
}
function mostrarAchado(h, titulo) {
  const q = I.faixa(h.qualidade)
  abrirCaixa(`<div class="achado" style="--c:${rar(h).color}"><p>${titulo}</p>${retrato(h)}<h2>${h.nome}</h2><p><b class="r">${rar(h).name}</b>, ${rar(h).title}<br>${M.FUNCOES[M.funcao(h)]}</p><div class="nota" style="color:${q.color}">${h.qualidade}</div><p>Qualidade: ${q.name}</p>
    <p style="margin-top:12px">${M.ficha(h).story}</p><p style="margin-top:8px">${e.equipe.includes(h.id) ? 'Está na equipe.' : 'Está no grupo, esperando uma vaga.'}</p>
    ${titulo !== 'Ascensão' && e.resgates && e.grupo.length < M.grupoMax(e) ? `<div class="acoes" style="justify-content:center">${botao('resgatar', `Resgatar outro (${e.resgates})`, {}, 'class="forte"')}${e.resgates > 1 ? botao('resgatarTodos', `Resgatar todos (${Math.min(e.resgates, M.grupoMax(e) - e.grupo.length)})`) : ''}</div>` : ''}</div>`)
}
// Vários resgates de uma vez: a lista de quem chegou, da raridade mais alta para a mais baixa.
function mostrarResgatados(novos) {
  const lista = [...novos].sort((a, b) => rar(b).i - rar(a).i || b.qualidade - a.qualidade)
  const sobra = e.resgates && e.grupo.length >= M.grupoMax(e) ? `<p class="mut">Grupo cheio: ${e.resgates} ${e.resgates > 1 ? 'resgates continuam guardados' : 'resgate continua guardado'}.</p>` : ''
  abrirCaixa(`<div class="aberto"><h2>${novos.length} sobreviventes resgatados</h2>
    <ul class="saiu">${lista.map((h) => `<li style="--c:${rar(h).color}">${retrato(h)}<span><b>${h.nome}</b><small>${rar(h).name} · ${M.FUNCOES[M.funcao(h)]} · Qualidade ${h.qualidade}</small></span></li>`).join('')}</ul>${sobra}</div>`)
}
function perguntar(titulo, detalhe, sim, nao = 'Cancelar') {
  texto('perguntat', titulo)
  texto('perguntad', detalhe)
  texto('perguntas', sim)
  texto('perguntan', nao)
  const d = $('pergunta')
  d.returnValue = ''
  d.showModal()
  return new Promise((ok) => d.addEventListener('close', () => ok(d.returnValue === 'sim'), { once: true }))
}
function avisar(titulo, detalhe, botao) {
  texto('avisot', titulo)
  texto('avisod', detalhe)
  texto('avisob', botao)
  const d = $('aviso')
  d.showModal()
  return new Promise((ok) => d.addEventListener('close', ok, { once: true }))
}
let recadoFim
function recado(s) {
  texto('recado', s)
  clearTimeout(recadoFim)
  recadoFim = setTimeout(() => texto('recado', ''), 2500)
}

// o menu em seções, cada uma com sua cor
// Ícone de cada aba do menu (public/menu)
const ICONE_ABA = { equipe: 'ao-vivo', mapa: 'mapa', pvp: 'pvp', saquear: 'saquear', grupo: 'equipe', mochila: 'mochila', baus: 'baus', pets: 'pets', abrigo: 'seu-abrigo', mercado: 'mercado' }
const iconeAba = (k) => (k === 'forja' ? desenho('oficina') : k === 'loja' || k === 'missoes' || k === 'cla' ? `<canvas class="icone arte" width="96" height="96" data-menu="${k}" aria-hidden="true"></canvas>` : `<img class="icone arte" src="/menu/${ICONE_ABA[k]}.png" width="48" height="48" alt="" aria-hidden="true" draggable="false">`)
const SECOES = [['Combate', '#e2a83a', ['equipe', 'mapa', 'pvp', 'saquear']], ['Sobreviventes', '#5aa8e0', ['grupo', 'mochila', 'forja', 'baus', 'pets']], ['Abrigo', '#7cc85a', ['abrigo']], ['Comércio', '#e07ad0', ['mercado', 'loja']], ['Diário', '#f2b544', ['missoes', 'cla']]]

// ---------- Redesenho do painel ----------

let desenhado = ''
let apertando = false // não troca o HTML no meio de um clique
addEventListener('pointerdown', () => { apertando = true }, true)
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => setTimeout(() => { apertando = false }), true)

// Copia para a página os desenhos já prontos.
function pintar(onde) {
  for (const t of onde.querySelectorAll('[data-retrato]')) t.getContext('2d').drawImage(retratoSprite({ nome: t.dataset.retrato }, ROSTO) ?? pintarRetrato({ nome: t.dataset.retrato }, ROSTO), 0, 0)
  for (const t of onde.querySelectorAll('[data-pet]')) t.getContext('2d').drawImage(retratoPet(t.dataset.pet), 0, 0)
  for (const t of onde.querySelectorAll('[data-menu]')) t.getContext('2d').drawImage(iconeDeMenu(t.dataset.menu), 0, 0)
  for (const t of onde.querySelectorAll('[data-icone]')) t.getContext('2d').drawImage(icone(t.dataset.icone), 0, 0)
  for (const t of onde.querySelectorAll('[data-mapa]')) desenharMapa(t, alvosDoMapa())
  for (const t of onde.querySelectorAll('[data-zona]')) t.getContext('2d').drawImage(cenario(Number(t.dataset.zona)), 90, 44, 200, 80, 0, 0, 200, 80)
}

function faixaDaEquipe() {
  const cartoes = M.membros(e).map((h) => `<button type="button" data-a="abrir" data-k="abrir${h.id}" data-id="${h.id}" aria-pressed="${aba === 'equipe' && h.id === escolhido}" style="--c:${rar(h).color}">
    <span class="foto">${retrato(h)}<em data-caido="${h.id}" hidden>Caiu</em></span>
    <span class="dados"><b>${h.nome}</b><small>Nv. ${h.nivel} · ${M.FUNCOES[M.funcao(h)]}</small><small class="pdr">${fmt(M.poder(e, h))} de poder</small><span class="barra vida"><i data-vida="${h.id}"></i></span><span class="barra"><i data-xp="${h.id}"></i></span></span></button>`)
  while (cartoes.length < M.EQUIPE_MAX) cartoes.push(`<button type="button" class="vazio" data-a="aba" data-k="vaga${cartoes.length}" data-v="grupo">Vaga livre</button>`)
  return cartoes.join('')
}

function painel(ja) {
  document.body.classList.toggle('doca', aba !== 'equipe' && !verAbrigo()) // nas abas Abrigo e Saquear a cena do abrigo fica no lugar dela, inteira
  const marca = `${e.rev} ${aba}`
  const ocupado = apertando || ['SELECT', 'INPUT'].includes(document.activeElement?.tagName)
  if (ja || (marca !== desenhado && !ocupado)) {
    desenhado = marca
    const foco = document.activeElement?.closest?.('#painel, #abas, #time') ? document.activeElement.dataset.k : null
    const guia = passoDoGuia()
    const aBotao = (k) => {
      const [n, conta, , breve] = ABAS[k]
      if (breve) return `<button type="button" class="embreve" disabled>${iconeAba(k)}<span>${n}<small>Em breve</small></span></button>`
      const trava = TRAVAS[k] && !TRAVAS[k][0]() ? TRAVAS[k][1]() : '', classes = [n.length > 10 && 'longo', trava && 'travada', guia?.aba === k && k !== aba && 'guia'].filter(Boolean).join(' ')
      return botao('aba', `${iconeAba(k)}<span>${n}</span>` + (conta() ? `<i>${conta()}</i>` : ''), { v: k }, `aria-current="${k === aba}"${classes ? ` class="${classes}"` : ''}${trava ? ` title="${trava}"` : ''}`)
    }
    $('abas').innerHTML = SECOES.map(([titulo, cor, ks]) => `<div class="secao" style="--g:${cor}"><small>${titulo}</small><div>${ks.map(aBotao).join('')}</div></div>`).join('')
    $('painel').innerHTML = caixaDoGuia() + ABAS[aba][2]()
    $('time').innerHTML = faixaDaEquipe()
    for (const id of ['abas', 'painel', 'time']) pintar($(id))
    if (foco) document.querySelector(`main [data-k="${foco}"]`)?.focus({ preventScroll: true })
    texto('poder', fmt(M.membros(e).reduce((s, h) => s + M.poder(e, h), 0)))
  }
  aoVivo()
}

function aoVivo() {
  const l = e.luta
  const fora = e.local !== 'luta'
  const feridos = e.grupo.filter((h) => h.ferido)
  const vendo = fora || verAbrigo() // a cena mostra o abrigo
  texto('fase', vendo ? 'Abrigo' : 'Setor ' + M.nomeFase(e.fase))
  const xs = e.saque?.exp
  const emSaque = e.local === 'curando' && xs?.equipe && !M.membros(e).length && !e.voltam.length
  const curando = e.local === 'curando' && !emSaque ? tempo(Math.max(...feridos.filter((h) => e.voltam.includes(h.id)).map((h) => h.ferido), 0) / M.ritmoCura(e)) : ''
  texto('estado', fora ? (emSaque ? `Em saque: ${xs.fase === 'ida' ? 'chega' : 'volta'} em ${relogio(xs.resta)}` : curando ? `Feridos: saem em ${curando}` : 'No abrigo') : pausado ? 'Pausado' : e.parada ? 'Repetindo a fase' : e.treino ? `Treinando: faltam ${e.treino}` : 'Em combate')
  if ($('estado').dataset.v !== String(fora)) { $('estado').dataset.v = String(fora); $('estado').className = `estado ${fora ? 'fora' : 'luta'}` }
  texto('ondat', fora ? 'Próxima luta' : vendo ? 'Equipe lutando' : 'Zumbis')
  $('pausa').hidden = $('pausa2').hidden = e.local !== 'luta'
  texto('pausa', pausado ? '▶ Continuar' : '❚❚ Pausar')
  texto('pausa2', pausado ? '▶' : '❚❚')
  $('pausa2').title = pausado ? 'Continuar' : 'Pausar'
  $('pausa2').setAttribute('aria-label', $('pausa2').title)
  for (const id of ['pausa', 'pausa2']) $(id).classList.toggle('forte', pausado)
  document.querySelector('.cena').classList.toggle('pausada', pausado)
  texto('docanome', verAbrigo() ? 'Seu abrigo' : 'Luta ao vivo')
  texto('docatit', fora ? 'No abrigo' : `${verAbrigo() ? 'Equipe no setor' : 'Setor'} ${M.nomeFase(e.fase)} · ${l.total - l.espera.length - l.zumbis.length}/${l.total} zumbis`)
  if (!fora) $('onda').style.transform = `scaleX(${l.total ? (l.total - l.espera.length - l.zumbis.length) / l.total : 0})`
  texto('zona', vendo ? 'Base / Abrigo' : `Expedição / ${nomeDoSetor(e.fase)}`)
  texto('resto', vendo ? `Setor ${M.nomeFase(e.fase)}` : `${l.total - l.espera.length - l.zumbis.length} / ${l.total}`)
  texto('ordem', fora ? 'Sair para lutar' : 'Voltar ao abrigo')
  $('ordem').classList.toggle('forte', fora)
  $('tela').setAttribute('aria-label', vendo ? 'O abrigo e suas construções' : 'Batalha automática entre sua equipe e os zumbis')
  document.querySelector('.cena').classList.toggle('no-abrigo', vendo)
  if ($('recuo').value !== e.recuar && document.activeElement !== $('recuo')) $('recuo').value = e.recuar
  vigiarExpedicao()
  const xv = e.saque?.exp
  if (xv) { for (const t of document.querySelectorAll('[data-exp-resta]')) t.textContent = relogio(xv.resta); for (const b of document.querySelectorAll('[data-exp-barra]')) b.style.width = `${(100 * (1 - xv.resta / xv.total)).toFixed(1)}%` }
  for (const f of document.querySelectorAll('[data-ferido]')) { const h = M.doGrupo(e, Number(f.dataset.ferido)); if (h?.ferido) f.textContent = tempo(h.ferido / M.ritmoCura(e)) }
  texto('recorde', 'Recorde ' + M.nomeFase(e.recorde))
  texto('sucata', fmt(e.sucata))
  const trilha = Array.from({ length: 10 }, (_, i) => (i < (e.fase - 1) % 10 ? 'f' : i === (e.fase - 1) % 10 ? 'a' : '')).join()
  if ($('trilha').dataset.v !== trilha) { $('trilha').dataset.v = trilha; $('trilha').innerHTML = trilha.split(',').map((x) => `<i class="${x}"></i>`).join('') }
  for (const p of l.herois) {
    const cheio = p.h.nivel >= M.nivelMaximo(p.h)
    for (const v of document.querySelectorAll(`[data-vida="${p.h.id}"]`)) v.style.transform = `scaleX(${Math.max(0, p.vida) / p.a.VID})`
    for (const x of document.querySelectorAll(`[data-xp="${p.h.id}"]`)) x.style.transform = `scaleX(${cheio ? 1 : p.h.xp / M.xpProximo(p.h.nivel)})`
    const t = document.querySelector(`[data-xpt="${p.h.id}"]`)
    if (t) t.textContent = cheio ? 'Nível máximo' : `${fmt(p.h.xp)} / ${fmt(M.xpProximo(p.h.nivel))} XP`
    const caido = document.querySelector(`[data-caido="${p.h.id}"]`)
    if (caido) caido.hidden = !p.caido
    const hab = document.querySelector(`[data-hab="${p.h.id}"]`)
    const s = p.hab.recarga ? `${p.caido ? '' : `${Math.max(0, Math.ceil(p.espera))} s `}${M.ficha(p.h).skill.split(':')[0]}` : M.ficha(p.h).skill.split(':')[0]
    if (hab && hab.textContent !== s) hab.textContent = s
  }
  for (const b of document.querySelectorAll('[data-preco]')) b.disabled = e.sucata < Number(b.dataset.preco)
  for (const r of document.querySelectorAll('[data-rec]')) r.textContent = fmt(r.dataset.rec === 'sucata' ? e.sucata : e.abrigo.rec[r.dataset.rec])
  const obra = document.querySelector('[data-obra]')
  for (const [sel, v] of [['[data-recarga]', e.saque.recarga], ['[data-renova]', e.saque.renova]]) { const el = document.querySelector(sel); if (el) el.textContent = tempo(v) }
  const horda = document.querySelector('[data-horda]')
  if (horda) horda.textContent = tempo(e.abrigo.horda)
  if (obra && e.abrigo.obras[0]) obra.textContent = tempo(e.abrigo.obras[0].resta)
}

// ---------- Início, tempo e save ----------

function guardar() {
  if (!e) return
  if (conta) return void (enviarEm = Math.min(enviarEm, Date.now() + 5000))
  P.esquecer(partida)
  try { localStorage.setItem(CHAVE, M.salvar(e, ultimo)) } catch { /* sem espaço ou modo privado: segue sem salvar */ }
}

function telas(qual) {
  for (const id of ['carregando', 'escolha', 'jogo']) $(id).hidden = id !== qual
  texto('abrirconta', conta ? 'Conta' : 'Entrar ou criar conta')
}

// Para a partida e fecha as janelas dela, para nenhuma resposta atrasada cair em outra partida.
function parar(tela = 'carregando') {
  partida = e = null
  if (conta) conta.enviar = null
  for (const id of ['caixa', 'pergunta', 'volta', 'conta', 'ranking', 'passe', 'batalha', 'ajuda']) if ($(id).open) { $(id).returnValue = ''; $(id).close() }
  texto('situacao', '')
  telas(tela)
}

function mostrarEscolha(substituir = false) {
  parar('escolha')
  $('lista').innerHTML = M.INICIAIS.map((s, i) => `<button type="button" data-inicial="${i}">${retrato({ nome: s.name })}<div><h3>${s.name}</h3><small>${M.FUNCOES[s.role]}</small><span><b>${s.skill.split(':')[0]}:</b> ${HABILIDADES[s.name].efeito}</span></div></button>`).join('')
  pintar($('lista'))
  $('lista').querySelectorAll('button').forEach((b, i) => {
    const s = M.INICIAIS[i]
    b.onclick = async () => {
      if (!conta) { comecar(P.criarPartida(M.novaPartida(s.name))); return guardar() }
      telas('carregando')
      receber(await insistir({ op: 'novo', inicial: s.name, substituir }))
    }
  })
}

function comecar(p) {
  partida = p
  e = p.e
  aba = 'equipe'
  escolhido = null
  desenhado = ''
  if (conta) velocidade = 1
  ultimo = Date.now()
  sobra = 0
  telas('jogo')
  painel(true)
  scrollTo(0, 0)
  avisarSaques()
  if (!localStorage.getItem(AJUDA)) { // só quem está começando vê sozinho; os outros acham na janela da Conta
    localStorage.setItem(AJUDA, '1')
    if (e.recorde <= 1) $('ajuda').showModal()
  }
}

function recuperar(segundos, silencioso = false) {
  const fator = e.ausente?.[1] // jogo fechado: a equipe rendeu menos
  const antes = fotoDaVolta()
  const g = P.pular(partida, segundos)
  e.eventos.length = 0
  if (segundos >= 60 && !silencioso) {
    const limite = conta ? segundos >= M.LIMITE_FORA : segundos > M.LIMITE_FORA
    texto('voltat', `Passaram ${tempo(g.segundos)}${limite ? ', o máximo por ausência' : ''}. ${e.local === 'luta' ? 'A equipe está lutando.' : e.local === 'curando' ? 'A equipe está no abrigo cuidando dos feridos.' : 'A equipe está no abrigo, esperando você mandar sair.'}${fator ? ` Com o jogo fechado, a equipe rende ${Math.round(fator * 100)}% de sucata, XP, baús e produção${e.vip ? ' (VIP)' : `; com VIP, ${Math.round(M.RENDE_FORA_VIP * 100)}%`}.` : ''}`)
    $('ganhos').innerHTML = [['Zumbis abatidos', g.abates], ['Sucata', g.sucata], ['Baús achados', g.baus], ['Resgates', g.resgates], ['Fases novas', g.recorde], ...(g.hordas ? [['Hordas no abrigo', g.hordas]] : []), ...(g.feridos ? [['Vezes que alguém caiu', g.feridos]] : [])].map(([n, v]) => `<div><dt>${n}</dt><dd>+${fmt(v)}</dd></div>`).join('')
    $('voltamais').innerHTML = maisDaVolta(antes)
    pintar($('voltamais'))
    if (!$('volta').open) $('volta').showModal()
  }
  guardar()
}
// O que mudou fora dos números da luta: níveis, abrigo, saques, comerciante, missões e quem está ferido.
const fotoDaVolta = () => ({ niveis: new Map(e.grupo.map((h) => [h.id, h.nivel])), rec: { ...e.abrigo.rec }, saque: e.saque.registro[0], dia: e.mercado.dia, dmis: e.missoes.dia })
function maisDaVolta(a) {
  const linhas = []
  const subiram = e.grupo.filter((h) => h.nivel > (a.niveis.get(h.id) ?? h.nivel))
  if (subiram.length) linhas.push(`<li>${iconeAba('grupo')}<span><b>Subiram de nível:</b> ${subiram.slice(0, 6).map((h) => `${h.nome} (${a.niveis.get(h.id)} → ${h.nivel})`).join(', ')}${subiram.length > 6 ? ` e mais ${subiram.length - 6}` : ''}.</span></li>`)
  if (M.abrigoAberto(e)) {
    const rec = Object.keys(A.RECURSOS).map((k) => [k, Math.round(e.abrigo.rec[k] - (a.rec[k] ?? 0))]).filter(([, n]) => n)
    if (rec.length) linhas.push(`<li>${iconeAba('abrigo')}<span><b>Estoque do abrigo:</b> ${rec.map(([k, n]) => `${n > 0 ? '+' : ''}${fmt(n)} de ${NOME_REC[k]}`).join(', ')}.</span></li>`)
    if (e.mercado.dia !== a.dia) linhas.push(`<li>${iconeAba('mercado')}<span><b>O comerciante voltou</b> com ofertas novas no Mercado.</span></li>`)
  }
  const novos = []
  for (const r of e.saque.registro) { if (r === a.saque) break; novos.push(r) }
  for (const r of novos.slice(0, 3)) linhas.push(`<li>${iconeAba('saquear')}<span><b>${r.tipo === 'feito' ? `Saque em ${r.nome}` : `${r.nome} saqueou o abrigo`}:</b> ${r.tipo === 'feito' ? (r.vitoria ? 'vitória' : 'derrota') : r.vitoria ? 'o muro não segurou' : 'o muro segurou'}.</span></li>`)
  const feridos = e.grupo.filter((h) => h.ferido)
  if (feridos.length) linhas.push(`<li>${desenho('remedios')}<span><b>Feridos agora:</b> ${feridos.slice(0, 6).map((h) => h.nome).join(', ')}${feridos.length > 6 ? ` e mais ${feridos.length - 6}` : ''}. ${A.nivel(e.abrigo, 'Enfermaria') ? 'Dá para tratar na aba Equipe.' : 'Eles saram com o tempo.'}</span></li>`)
  if (e.missoes.dia !== a.dmis) linhas.push(`<li>${iconeAba('missoes')}<span><b>Dia novo de missões:</b> as diárias recomeçaram.</span></li>`)
  const prontas = prontasMissoes()
  if (prontas) linhas.push(`<li>${iconeAba('missoes')}<span><b>${prontas} ${prontas > 1 ? 'prêmios esperando' : 'prêmio esperando'}</b> na aba Missões.</span></li>`)
  const vendidos = conta ? bolsa.meus.filter((x) => x.estado === 'vendido').length : 0
  if (vendidos) linhas.push(`<li>${desenho('sucata')}<span><b>${vendidos} ${vendidos > 1 ? 'anúncios vendidos' : 'anúncio vendido'}</b>: receba a sucata no Mercado.</span></li>`)
  return linhas.length ? `<ul class="brindes volta">${linhas.join('')}</ul>` : ''
}

// Luta em janela PiP: o vídeo sai do próprio canvas. Com a aba do navegador escondida o requestAnimationFrame para,
// então um relógio comum continua desenhando enquanto a janela PiP estiver aberta.
let video = null, relogioPip = 0
const podePip = !!(document.pictureInPictureEnabled && HTMLCanvasElement.prototype.captureStream)
$('pip').hidden = !podePip
async function alternarPip() {
  if (document.pictureInPictureElement) return document.exitPictureInPicture()
  if (!video) {
    video = Object.assign(document.createElement('video'), { muted: true, playsInline: true, srcObject: $('tela').captureStream(30) })
    video.addEventListener('enterpictureinpicture', () => { relogioPip = setInterval(() => { if (document.hidden) passo(performance.now()) }, 50) })
    video.addEventListener('leavepictureinpicture', () => clearInterval(relogioPip))
  }
  try { await video.play(); await video.requestPictureInPicture() } catch { recado('Seu navegador não abriu a janela PiP.') }
}
if (localStorage['sobrevida-docamin']) { document.body.classList.add('docamin'); texto('minimizar', 'Abrir') }

// Pausa: a luta para na tela. O tempo parado não volta como luta: o servidor conta como tempo fora na próxima vez que o jogo abrir.
let pausado = false
let quadroAntes = 0
let painelEm = 0
function quadro(t) {
  requestAnimationFrame(quadro)
  passo(t)
}
function passo(t) {
  const dt = Math.min(0.1, (t - quadroAntes) / 1000)
  quadroAntes = t
  if (!e) return
  const agora = Date.now()
  if (pausado && e.local !== 'luta') pausado = false
  if (pausado) { ultimo = agora; if (t - painelEm > 200) { painelEm = t; painel() } return }
  const real = Math.max(0, (agora - ultimo) / 1000)
  ultimo = agora
  if (real > 5) recuperar(real) // aba escondida ou computador suspenso
  else {
    sobra += real * velocidade
    const passos = Math.floor(sobra / M.PASSO)
    P.andar(partida, partida.passos + passos)
    sobra -= passos * M.PASSO
  }
  desenhar(c, e, t / 1000, dt, fmtGolpe, verAbrigo())
  if (t - painelEm > 200) { painelEm = t; painel() }
}

// Nome da aba do navegador: Sobrevida, e o apelido do ranking quando há um.
const nomeDaAba = (apelido) => { document.title = apelido ? `Sobrevida - ${apelido}` : 'Sobrevida' }

// O que o servidor disse da conta (apelido e fim do VIP), mostrado na janela da conta.
let perfil = { apelido: null, vip_ate: null }
function mostrarVip(ate) {
  perfil.vip_ate = ate
  if ($('conta').open && !$('logado').hidden) mostrarInfoConta()
}
function mostrarInfoConta() {
  const fim = perfil.vip_ate ? new Date(perfil.vip_ate).getTime() : 0 // o servidor manda a data em milissegundos
  const dias = fim > Date.now() ? Math.max(1, Math.ceil((fim - Date.now()) / 864e5)) : 0
  const linhas = [
    ['E-mail', esc(conta?.email ?? '')],
    ['Apelido', perfil.apelido ? esc(perfil.apelido) : '<span class="mut">nenhum ainda (escolha no Ranking)</span>'],
    ['VIP', dias ? `<span class="selovip">VIP</span> ${dias} ${dias > 1 ? 'dias' : 'dia'}` : '<span class="mut">sem VIP</span>'],
    ...(e ? [['Recorde', `setor ${M.nomeFase(e.recorde)}`], ['Poder da equipe', fmt(M.poderDaEquipe(e))]] : []),
  ]
  $('infoconta').innerHTML = linhas.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')
}

function abrirLocal() {
  conta = null
  perfil.apelido = null
  mostrarVip(null)
  $('abrirpasse').hidden = true // o passe é só de quem entrou numa conta
  $('abrirranking').hidden = true // o ranking é só de quem entrou numa conta
  nomeDaAba(null)
  const salvo = M.carregar(localStorage.getItem(CHAVE))
  if (!salvo) return mostrarEscolha()
  parar()
  // sem conta não há servidor: o próprio jogo marca o tempo fechado, que rende 50%
  if (salvo.fora >= 60) M.ausentar(salvo.estado, Math.round(Math.min(salvo.fora, M.LIMITE_FORA) / M.PASSO), M.RENDE_FORA)
  comecar(P.criarPartida(salvo.estado))
  if (salvo.fora > 1) recuperar(salvo.fora)
}

// ---------- Conta e nuvem ----------

let enviarEm = 0

async function insistir(corpo) {
  for (;;) {
    const r = await pedir(corpo)
    if (r.status && r.status < 500) return r
    if (r.status === 503 && r.erro === 'manutencao') { await avisar('Jogo em manutenção', `${r.texto || 'O jogo volta em instantes.'} Sua partida está guardada na nuvem.`, 'Tentar de novo'); continue }
    await avisar('Sem conexão com o servidor', 'A partida está guardada na nuvem. Confira sua internet.', 'Tentar de novo')
  }
}

// entrando: a pessoa acabou de digitar a senha, então vale perguntar sobre a partida deste aparelho.
async function abrirNuvem(entrando = false, silencioso = false) {
  parar()
  let r = await insistir({ op: 'abrir' })
  const local = r.status === 200 && (r.vazio || entrando) ? M.carregar(localStorage.getItem(CHAVE)) : null
  if (local && !r.vazio) {
    const daConta = M.nomeFase(JSON.parse(r.estado).recorde)
    if (!(await perguntar('Com qual partida você quer ficar?', `A da conta chegou ao setor ${daConta}. A deste aparelho chegou ao setor ${M.nomeFase(local.estado.recorde)}. Se usar a deste aparelho, a da conta é apagada.`, 'Usar a deste aparelho', 'Usar a da conta'))) return receber(r, silencioso)
  }
  if (local) {
    if (local.fora >= 60) M.ausentar(local.estado, Math.round(Math.min(local.fora, M.LIMITE_FORA) / M.PASSO), M.RENDE_FORA)
    M.avancar(local.estado, local.fora)
    r = await insistir({ op: 'importar', estado: JSON.parse(M.serializar(local.estado)), substituir: !r.vazio })
    if (r.status === 200) localStorage.removeItem(CHAVE)
  }
  receber(r, silencioso)
}

function receber(r, silencioso = false) {
  if (r.status === 401) return sairDaConta('Sua sessão terminou. Entre de novo para continuar a partida da conta.')
  if (r.status === 403 && r.erro === 'suspenso') return sairDaConta(`Esta conta está suspensa até ${new Date(r.ate).toLocaleDateString('pt-BR')}. Motivo: ${r.motivo}`)
  if (r.status === 426) return atualizar()
  if (r.status === 409) return abrirNuvem()
  if (r.status !== 200 || r.vazio) return mostrarEscolha()
  const p = P.refazer(M.restaurar(JSON.parse(r.estado)), r.acoes, r.passos)
  conta.enviar = criarEnvio(p, r.rev)
  enviarEm = Date.now() + 3000
  comecar(p)
  if (r.fora > 1) recuperar(r.fora, silencioso)
  texto('situacao', 'Salvo na nuvem')
  pedir({ op: 'perfil' }).then((s) => { if (s.status === 200 && conta) { nomeDaAba(s.apelido); perfil.apelido = s.apelido; mostrarVip(s.vip_ate); usarPerfil(s) } })
}
// O que vem junto do perfil: avisos, presentes e o evento global. Um evento que a partida ainda não tem pede reabrir,
// porque só o servidor põe o evento na partida (uma vez por evento, para não ficar reabrindo).
let eventoPedido = ''
async function usarPerfil(s) {
  mostrarAvisos(s)
  if (s.presentes !== mimos.lista.length) lerPresentes()
  if (!e || !conta?.enviar) return false
  const quer = s.evento && s.evento.inicio <= Date.now() ? s.evento.k : null
  const marca = quer ? `${quer}:${s.evento.fim}` : `-${e.global?.[0] ?? ''}`
  if (quer === (e.global?.[0] ?? null) || eventoPedido === marca) return false
  eventoPedido = marca
  if ((await conta.enviar()) !== 'ok') return false
  await abrirNuvem(false, true)
  recado(quer ? `Evento ${M.EVENTOS[quer].nome} começou: ${M.EVENTOS[quer].efeito}.` : 'O evento terminou.')
  return true
}

async function atualizar() {
  parar()
  await avisar('O jogo foi atualizado', 'Recarregue a página para continuar com a versão nova.', 'Recarregar')
  location.reload()
}

async function sincronizar(saindo = false) {
  const enviar = conta?.enviar
  if (!enviar || !e) return
  enviarEm = Date.now() + 60000
  const r = await enviar(saindo)
  if (conta?.enviar !== enviar) return
  if (r === 'ok') return texto('situacao', 'Salvo na nuvem')
  if (r === 'depois') { enviarEm = Date.now() + 15000; return texto('situacao', 'Sem conexão, tentando de novo') }
  if (r === 'versao') return atualizar()
  if (r === 'login') return receber({ status: 401 })
  if (r === 'manutencao') { enviarEm = Date.now() + 60000; return texto('situacao', 'Em manutenção: salva quando acabar') }
  if (r === 'outro') {
    parar()
    await avisar('Partida aberta em outro lugar', 'Sua conta está jogando em outra aba ou aparelho.', 'Continuar aqui')
  }
  abrirNuvem(false, r === 'reabrir') // reabrir: um saque ou um pedido sem resposta; volta sem a janela de ausência
}

async function sairDaConta(motivo) {
  await auth.signOut({ scope: 'local' })
  abrirLocal()
  if (motivo) avisar('Você saiu da conta', motivo, 'Entendi')
}

const ERROS = {
  invalid_credentials: 'E-mail ou senha incorretos.',
  email_not_confirmed: 'Confirme o e-mail pelo link que enviamos e entre de novo.',
  user_already_exists: 'Já existe uma conta com esse e-mail. Use Entrar.',
  email_exists: 'Já existe uma conta com esse e-mail. Use Entrar.',
  weak_password: 'Escolha uma senha mais forte, com 8 caracteres ou mais.',
  same_password: 'A senha nova precisa ser diferente da atual.',
  email_address_invalid: 'Esse e-mail não é válido.',
  email_address_not_authorized: 'O jogo ainda não consegue enviar e-mail para esse endereço.',
  over_email_send_rate_limit: 'Muitos e-mails enviados agora há pouco. Tente de novo mais tarde.',
  over_request_rate_limit: 'Muitas tentativas. Espere alguns minutos.',
  email_provider_disabled: 'O login por e-mail está desligado no servidor do jogo. Sua partida continua salva.',
  signup_disabled: 'O jogo não está aceitando contas novas agora.',
  captcha_failed: ERRO_CAPTCHA,
}
const explicar = (erro) => ERROS[erro.code] ?? (erro.status ? `O servidor recusou o pedido (${erro.code ?? erro.status}). Tente de novo mais tarde.` : 'Sem conexão com o servidor. Confira a internet e tente de novo.')

function abrirConta(qual = conta ? 'logado' : 'entrar') {
  for (const id of ['entrar', 'novasenha', 'logado']) $(id).hidden = id !== qual
  // sem conta: a velocidade de teste e o Recomeçar ficam aqui (na conta, o Zerar a partida faz o mesmo)
  $('velocidade').hidden = $('recomecar').hidden = !!conta || !e
  texto('velocidade', `Velocidade ${velocidade}×`)
  for (const p of $('conta').querySelectorAll('.erro')) p.textContent = ''
  if (qual === 'logado') mostrarInfoConta()
  if (qual === 'entrar') captcha.preparar()
  if (!$('conta').open) $('conta').showModal()
}

async function entrou(sessao, entrando) {
  if (!conta) guardar()
  conta = { email: sessao.user.email, enviar: null }
  $('abrirpasse').hidden = false
  $('abrirranking').hidden = false
  await abrirNuvem(entrando)
}

// Roda o envio de um formulário com os botões travados; fazer() devolve a mensagem a mostrar, se houver.
function formulario(id, fazer) {
  $(id).addEventListener('submit', async (ev) => {
    ev.preventDefault()
    const f = ev.target
    const botoes = [...f.querySelectorAll('button')]
    const msg = f.querySelector('.erro')
    msg.textContent = ''
    for (const b of botoes) b.disabled = true
    try { msg.textContent = (await fazer(f, ev.submitter?.value)) ?? '' } finally { for (const b of botoes) b.disabled = false }
  })
}
const captcha = criarCaptcha($('captchaconta'))
formulario('entrar', async (f, acao) => {
  const email = f.email.value.trim()
  const password = f.senha.value
  const redirectTo = location.origin + location.pathname
  if (acao === 'esqueci' && (!email || !f.email.checkValidity())) return 'Digite seu e-mail acima e toque de novo em Esqueci a senha.'
  if (acao === 'criar' && await senhaVazada(password)) return ERRO_VAZADA
  let captchaToken
  try { captchaToken = await captcha.token() } catch { return ERRO_CAPTCHA }
  if (acao === 'esqueci') {
    const { error } = await auth.resetPasswordForEmail(email, { redirectTo, captchaToken })
    return error ? explicar(error) : 'Se houver uma conta com esse e-mail, o link para trocar a senha chega em alguns minutos.'
  }
  const { data, error } = acao === 'criar' ? await auth.signUp({ email, password, options: { emailRedirectTo: redirectTo, captchaToken } }) : await auth.signInWithPassword({ email, password, options: { captchaToken } })
  if (error) return explicar(error)
  if (!data.session) return 'Enviamos um link de confirmação para o seu e-mail. Abra-o neste aparelho para levar a partida junto.'
  f.reset()
  await entrou(data.session, true)
})
formulario('novasenha', async (f) => {
  if (await senhaVazada(f.senha.value)) return ERRO_VAZADA
  const { error } = await auth.updateUser({ password: f.senha.value })
  if (error) return explicar(error)
  f.reset()
  $('conta').close()
  recado('Senha trocada')
})
$('abrirconta').onclick = () => { abrirConta(); conferirVip() }

// O VIP muda sem recarregar: de tempos em tempos, ao voltar para a aba e ao abrir a conta, o jogo confere o VIP.
// Se mudou, salva e reabre a partida em silêncio; ao reabrir, o servidor marca o VIP nela.
let vipConferido = 0
async function conferirVip(forcar = false) {
  if (!conta?.enviar || !e || (!forcar && Date.now() - vipConferido < 60e3)) return
  vipConferido = Date.now()
  const s = await pedir({ op: 'perfil' })
  if (s.status !== 200 || !conta?.enviar || !e) return
  perfil.apelido = s.apelido
  mostrarVip(s.vip_ate)
  if (await usarPerfil(s)) return
  if (!!s.vip_ate === (e.vip === 1)) return
  if ((await conta.enviar()) !== 'ok') return
  await abrirNuvem(false, true)
  recado(s.vip_ate ? 'VIP ativado.' : 'Seu VIP terminou.')
}
setInterval(() => conferirVip(true), 5 * 60e3)
document.addEventListener('visibilitychange', () => { if (!document.hidden) conferirVip() })

// ---------- Ranking ----------

const ERRO_APELIDO = { 400: 'Use de 3 a 16 letras ou números. Pode ter espaço, ponto, hífen e sublinhado, sem palavrões.', 409: 'Esse apelido já tem dono. Tente outro.', 429: 'Dá para mudar o apelido uma vez por dia.', 0: 'Sem conexão com o servidor. Tente de novo.' }
let tipoRanking = 'recorde'
const esc = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
function formApelido(atual, erro = '') {
  return `<form id="apelidof" class="apelido"><label>${atual ? 'Mudar apelido' : 'Você já aparece no ranking com um nome provisório. Escolha um apelido: ele fica visível para todos.'}<input name="apelido" maxlength="16" minlength="3" required value="${esc(atual ?? '')}" autocomplete="nickname"></label>
    <button class="forte">${atual ? 'Mudar' : 'Salvar apelido'}</button><p class="erro" role="alert">${erro}</p></form>`
}
async function abrirRanking(tipo = tipoRanking) {
  tipoRanking = tipo
  const c = $('rankingc')
  if (!$('ranking').open) $('ranking').showModal()
  if (!conta) {
    c.innerHTML = '<p>O ranking só aparece para quem entrou numa conta, porque o servidor confere cada partida. Entre ou crie uma conta para ver o ranking.</p><div class="acoes"><button type="button" class="forte" id="rankingentrar">Entrar ou criar conta</button></div>'
    $('rankingentrar').onclick = () => { $('ranking').close(); abrirConta() }
    return
  }
  c.innerHTML = '<p class="mut">Carregando…</p>'
  if (tipo.startsWith('semana')) return rankingSemanal(c, tipo)
  const r = await pedir({ op: 'ranking', tipo })
  if (r.status !== 200) { c.innerHTML = `<p class="erro">${r.status ? 'O servidor não respondeu. Tente de novo mais tarde.' : ERRO_APELIDO[0]}</p>`; return }
  nomeDaAba(r.apelido)
  let antes = 0
  const linhas = r.linhas.map((l) => {
    const pulo = l.posicao > antes + 1 ? '<li class="pulo" aria-hidden="true">…</li>' : ''
    antes = l.posicao
    return `${pulo}<li class="${l.meu ? 'meu' : ''}"><b>${l.importada ? '–' : `${l.posicao}º`}</b><span>${esc(l.apelido)}${l.importada ? ' <small class="mut">importada</small>' : ''}</span><span>Setor ${M.nomeFase(l.recorde)}</span><span>${fmt(l.poder)} de poder</span></li>`
  }).join('')
  c.innerHTML = `${filtrosRanking(tipo)}
    ${r.importada ? '<p class="mut">Sua partida já estava avançada quando veio do navegador para a conta. O servidor não viu como ela foi jogada, então ela aparece no fim da lista, sem posição, e fica fora do Mercado entre jogadores, das doações, dos saques e do chefão do clã.</p>' : ''}
    ${r.apelido ? '' : formApelido(null)}
    ${linhas ? `<ol class="placar">${linhas}</ol>` : '<p class="mut">Ninguém no ranking ainda.</p>'}
    <p class="mut">Atualiza sempre que a partida é salva na nuvem. Desempate: quem chegou primeiro.</p>
    ${r.apelido ? `<details><summary>Seu apelido: ${esc(r.apelido)}</summary>${formApelido(r.apelido)}</details>` : ''}`
  for (const b of c.querySelectorAll('[data-tipo]')) b.onclick = () => abrirRanking(b.dataset.tipo)
  $('apelidof').onsubmit = async (ev) => {
    ev.preventDefault()
    const f = ev.currentTarget
    f.querySelector('button').disabled = true
    const s = await pedir({ op: 'apelido', apelido: f.apelido.value })
    if (s.status === 200) { perfil.apelido = f.apelido.value.trim(); return abrirRanking() }
    f.querySelector('button').disabled = false
    f.querySelector('.erro').textContent = ERRO_APELIDO[s.status] ?? 'O servidor não respondeu. Tente de novo mais tarde.'
  }
}
$('abrirranking').onclick = () => abrirRanking()
const NOMES_RANKING = { recorde: 'Recorde', poder: 'Poder da equipe', 'semana-fases': 'Semana: fases novas', 'semana-pvp': 'Semana: vitórias no PVP' }
const filtrosRanking = (tipo) => `<div class="filtros">${Object.entries(NOMES_RANKING).map(([t, n]) => `<button type="button" data-tipo="${t}" aria-pressed="${t === tipo}">${n}</button>`).join('')}</div>`
async function rankingSemanal(c, tipo) {
  const r = await pedir({ op: 'semanal', tipo: tipo === 'semana-pvp' ? 'pvp' : 'fases' })
  if (r.status !== 200) { c.innerHTML = `<p class="erro">${r.status ? 'O servidor não respondeu. Tente de novo mais tarde.' : ERRO_APELIDO[0]}</p>`; return }
  let antes = 0
  const linhas = r.linhas.map((l) => {
    const pulo = l.posicao > antes + 1 ? '<li class="pulo" aria-hidden="true">…</li>' : ''
    antes = l.posicao
    const p = premioSemanal(l.posicao)
    return `${pulo}<li class="${l.meu ? 'meu' : ''}"><b>${l.posicao}º</b><span>${esc(l.apelido)}</span><span>${fmt(l.valor)} ${tipo === 'semana-pvp' ? (l.valor > 1 ? 'vitórias' : 'vitória') : l.valor > 1 ? 'fases novas' : 'fase nova'}</span><span class="mut">${p ? M.BAUS[p].nome : ''}</span></li>`
  }).join('')
  const pas = r.passada
  const faixa = pas.premio
    ? `<section class="semanal-premio"><p>Semana passada você ficou em <b>${pas.posicao}º</b> e ganhou um <b>${M.BAUS[pas.premio.bau].nome}</b>.</p>${pas.pego ? '<span class="mut">Prêmio pego</span>' : '<button type="button" class="forte" id="pegarsemanal">Pegar o prêmio</button>'}</section>` : ''
  c.innerHTML = `${filtrosRanking(tipo)}${faixa}
    <p class="mut">A semana acaba daqui a ${prazo(Math.max(60, (r.fim - Date.now()) / 1000))} (vira na segunda, 0 h de Brasília). No fim, do 1º ao 3º ganham um Baú Lendário, do 4º ao 10º um Baú Épico e do 11º ao 50º um Baú Raro. Vale a melhor posição nos dois rankings da semana.</p>
    ${linhas ? `<ol class="placar">${linhas}</ol>` : '<p class="mut">Ninguém pontuou nesta semana ainda.</p>'}`
  for (const b of c.querySelectorAll('[data-tipo]')) b.onclick = () => abrirRanking(b.dataset.tipo)
  if ($('pegarsemanal')) $('pegarsemanal').onclick = async (ev) => {
    const b = ev.currentTarget
    b.disabled = true
    if ((await conta.enviar()) !== 'ok') { b.disabled = false; return recado('Sem conexão com o servidor. Tente de novo.') }
    const s = await pedir({ op: 'premioSemanal', rev: conta.enviar.rev() })
    if (s.status !== 200) { recado({ pegou: 'Esse prêmio já foi pego.', posicao: 'Você não ficou entre os 50 na semana passada.', rev: 'A partida mudou. Tente de novo.' }[s.erro] ?? 'O servidor não entregou o prêmio agora. Tente de novo.'); return abrirRanking(tipo) }
    await abrirNuvem(false, true)
    await abrirRanking(tipo)
    avisar('Prêmio da semana', `Você ganhou um ${M.BAUS[s.premio.bau].nome}. Ele está na aba Baús.`, 'Entendi')
  }
}
const premioSemanal = (pos) => (pos > 50 ? null : pos <= 3 ? 'lendario' : pos <= 10 ? 'epico' : 'raro')
document.addEventListener('input', (ev) => { if (ev.target.id === 'apelidoalvo') apelidoAlvo = ev.target.value })
document.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.id === 'apelidoalvo') { ev.preventDefault(); document.querySelector('[data-a=atacarNome]')?.click() } })

// ---------- Batalha entre jogadores ----------

// Mostra a luta golpe a golpe. r: o resultado do saque, com luta { a, d, golpes }. Termina quando a janela fecha.
const ARTE_LUTA = { portao: '/abrigo/muros.png', torre: '/abrigo/torre-vigia.png', bandido: '/menu/pvp.png' }
const COR_LUTA = { portao: '#9a8a70', torre: '#9a8a70', bandido: '#c4541f' }
// Mostra a luta quando a expedição chega e o resultado quando ela volta, se a página estiver à vista e sem outra janela aberta.
let vistoExp = null, vigiaDe = null
function vigiarExpedicao() {
  if (vigiaDe !== e) { vigiaDe = e; vistoExp = null }
  const x = e.saque?.exp
  const k = x ? `${x.semente}:${x.fase}` : `fim:${e.saque?.ultima?.semente ?? ''}`
  if (k === vistoExp) return
  const antes = vistoExp
  vistoExp = k
  if (antes === null || document.hidden || document.querySelector('dialog[open]')) return
  if (x?.fase === 'volta' && antes === `${x.semente}:ida`) mostrarLuta(lutaDe(x))
  else if (!x && e.saque.ultima && antes.startsWith(`${e.saque.ultima.semente}:`)) contarSaque(e.saque.registro[0])
}
function mostrarLuta(r) {
  const { a, d, golpes } = r.luta
  const janela = $('batalha')
  const cartao = (l, k, i) => `<li data-l="${k}-${i}" style="--c:${COR_LUTA[l.raridade] ?? I.RARIDADES.get(l.raridade)?.color ?? '#888'}">
    ${ARTE_LUTA[l.raridade] ? `<img class="retrato" src="${ARTE_LUTA[l.raridade]}" alt="" aria-hidden="true" draggable="false">` : `<canvas class="retrato" width="${ROSTO}" height="${ROSTO}" data-retrato="${esc(l.nome)}" aria-hidden="true"></canvas>`}
    <b>${esc(l.nome)}</b><span class="barra vida"><i style="width:100%"></i></span><small>${fmt(l.vid)}</small></li>`
  $('batalhat').textContent = `Ataque a ${r.nome}`
  $('batalhac').innerHTML = `<div class="lados"><section><h3>${r.expedicao ? 'Sua expedição' : 'Sua equipe'}</h3><ol>${a.map((l, i) => cartao(l, 0, i)).join('')}</ol></section>
    <span class="contra" aria-hidden="true">×</span><section><h3>${esc(r.nome)}</h3><ol>${d.map((l, i) => cartao(l, 1, i)).join('')}</ol></section></div>
    <p id="batalhaf" class="mut" role="status">A luta começou.</p>`
  pintar($('batalhac'))
  const lados = [a, d]
  const vida = [a.map((l) => l.vid), d.map((l) => l.vid)]
  const el = (k, i) => $('batalhac').querySelector(`[data-l="${k}-${i}"]`)
  const aplicar = ([k, i, j, dano, crit], animar) => {
    vida[1 - k][j] = Math.max(0, vida[1 - k][j] - dano)
    const alvo = el(1 - k, j), quem = el(k, i), resta = vida[1 - k][j]
    alvo.querySelector('i').style.width = `${(100 * resta) / lados[1 - k][j].vid}%`
    alvo.querySelector("small").textContent = fmt(resta)
    if (!resta) alvo.classList.add('caiu')
    if (!animar) return
    for (const [n, c] of [[quem, 'bate'], [alvo, 'apanha']]) { n.classList.remove(c); void n.offsetWidth; n.classList.add(c) }
    const num = document.createElement('em')
    num.className = crit ? 'dano crit' : 'dano'
    num.textContent = fmt(dano)
    alvo.append(num)
    setTimeout(() => num.remove(), 700)
  }
  const fim = () => { $('batalhaf').textContent = r.vitoria ? 'Sua equipe venceu.' : `${r.nome} segurou o ataque.`; $('batalhaf').className = r.vitoria ? 'mais' : 'menos'; $('batalhab').textContent = 'Ver o resultado' }
  let n = 0, timer = 0
  const passo = Math.max(25, Math.min(140, 9000 / Math.max(1, golpes.length)))
  const pular = () => { clearTimeout(timer); while (n < golpes.length) aplicar(golpes[n++], false); fim() }
  const andar = () => { if (n >= golpes.length) return fim(); aplicar(golpes[n++], true); timer = setTimeout(andar, passo) }
  $('batalhab').textContent = 'Pular'
  $('batalhab').onclick = (ev) => { if (n < golpes.length) { ev.preventDefault(); pular() } }
  janela.showModal()
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) pular()
  else timer = setTimeout(andar, 500)
  return new Promise((ok) => janela.addEventListener('close', () => { clearTimeout(timer); ok() }, { once: true }))
}

// ---------- Passe de temporada ----------

async function abrirPasse() {
  const c = $('passec')
  if (!$('passe').open) $('passe').showModal()
  if (!conta) { c.innerHTML = '<p>O passe é de quem joga com conta.</p>'; return }
  c.innerHTML = '<p class="mut">Carregando…</p>'
  const r = await pedir({ op: 'passe' })
  if (r.status !== 200) { c.innerHTML = '<p class="mut">Não deu para carregar o passe agora. Tente de novo em instantes.</p>'; return }
  const resta = Math.max(1, Math.ceil((r.fim - Date.now()) / PS.DIA_MS))
  $('passet').textContent = `Passe da temporada ${r.temporada}`
  const celula = (d, trilha) => {
    const p = PS.PREMIOS[d][trilha], pego = PS.pegou(r.pegos[trilha], d)
    const estado = pego ? 'pego' : d < r.dia ? 'perdido' : d === r.dia ? 'hoje' : 'futuro'
    const pode = estado === 'hoje' && (trilha === 'gratis' || r.vip_ate)
    const figura = p.bau ? arteBau(p.bau).replace('bau-arte', 'bau-arte mini') : desenho(PS.iconePremio(p))
    return `<li class="${estado}" title="Dia ${d + 1}: ${PS.textoPremio(p)}"><b>${d + 1}</b>${figura}<small>${PS.textoPremio(p)}</small>${pego ? '<i>Pego</i>' : ''}${pode ? botao('premio', 'Pegar', { trilha }, 'class="forte"') : ''}</li>`
  }
  const trilha = (k, nome, nota) => `<h3>${nome} <small class="mut">${nota}</small></h3><ol class="passe">${PS.PREMIOS.map((_, d) => celula(d, k)).join('')}</ol>`
  c.innerHTML = `<p class="mut">Dia ${r.dia + 1} de ${PS.DIAS}. A temporada termina em ${resta} ${resta > 1 ? 'dias' : 'dia'}. Cada prêmio só pode ser pego no próprio dia.</p>
    ${trilha('gratis', 'Grátis', 'para todos com conta')}
    ${trilha('vip', 'VIP', r.vip_ate ? `seu VIP vai até ${new Date(r.vip_ate).toLocaleDateString('pt-BR')}` : 'só com VIP')}`
  pintar(c)
  for (const o of c.querySelectorAll('ol.passe')) { const h = o.querySelector('li.hoje, li:nth-child(' + (r.dia + 1) + ')'); if (h) o.scrollLeft = h.offsetLeft - o.clientWidth / 2 + h.clientWidth / 2 }
  for (const b of c.querySelectorAll('[data-a=premio]')) b.onclick = () => pegarPremio(b.dataset.trilha, b)
}
async function pegarPremio(trilha, b) {
  b.disabled = true
  if ((await conta.enviar()) !== 'ok') { b.disabled = false; return recado('Sem conexão com o servidor. Tente de novo.') }
  const r = await pedir({ op: 'premio', trilha, rev: conta.enviar.rev() })
  if (r.status !== 200) {
    recado({ pegou: 'Esse prêmio já foi pego hoje.', vip: 'A trilha VIP é só para quem tem VIP.', rev: 'A partida mudou. Tente de novo.' }[r.erro] ?? 'O servidor não entregou o prêmio agora. Tente de novo.')
    return abrirPasse()
  }
  await abrirNuvem(false, true)
  await abrirPasse()
  const p = r.premio
  avisar('Prêmio do dia', p.sucata ? `Você ganhou ${fmt(p.sucata)} de sucata.` : p.bau ? `Você ganhou um ${M.BAUS[p.bau].nome}. Ele está na aba Baús.` : `${p.gente} entrou para o grupo.`, 'Entendi')
}
$('abrirpasse').onclick = () => abrirPasse()
contarOnline((n) => { $('online').hidden = !n; texto('online', `${fmt(n)} online`) })
$('zerar').onclick = async () => {
  $('conta').close()
  if (e) await ACOES.recomecar()
}
$('apagarconta').onclick = async () => {
  if (!(await perguntar('Apagar sua conta?', 'A conta, a partida salva nela, o apelido e o lugar no ranking são apagados de vez. Não dá para desfazer.', 'Apagar conta'))) return abrirConta()
  abrirConta()
  $('apagarconta').disabled = true
  texto('apagarerro', '')
  const r = await pedir({ op: 'apagarConta' })
  $('apagarconta').disabled = false
  if (r.status !== 200) return texto('apagarerro', r.status ? 'Não deu para apagar agora. Tente de novo mais tarde.' : 'Sem conexão com o servidor. Confira a internet e tente de novo.')
  $('conta').close()
  await sairDaConta('Sua conta e a partida dela foram apagadas.')
}
$('sair').onclick = async () => {
  $('sair').disabled = true
  await sincronizar()
  await sairDaConta()
  $('sair').disabled = false
}

let trocandoSenha = false
auth.onAuthStateChange((evento) => { if (evento === 'PASSWORD_RECOVERY') trocandoSenha = true })

setInterval(() => { if (conta) { if (Date.now() >= enviarEm) sincronizar() } else guardar() }, 1000)
const aoSair = () => (conta ? sincronizar(true) : guardar())
addEventListener('pagehide', aoSair)
document.addEventListener('visibilitychange', () => (document.hidden ? aoSair() : (enviarEm = Math.min(enviarEm, Date.now() + 3000))))
requestAnimationFrame(quadro)
pintar(document.querySelector('.recursos'))

const { data: { session } } = await auth.getSession()
if (session) await entrou(session, false)
else abrirLocal()
if (trocandoSenha && conta) abrirConta('novasenha')
