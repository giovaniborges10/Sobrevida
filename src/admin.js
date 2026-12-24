// Painel da administração (/admin). Tudo passa pela função "jogo", que confere se a conta é admin a cada pedido:
// esta página não guarda segredo nenhum.
import { auth, pedir } from './nuvem.js'
import { criarCaptcha, ERRO_CAPTCHA } from './captcha.js'

const captcha = criarCaptcha(document.getElementById('captchaadmin'))
import { RARIDADES } from './itens.js'

const $ = (id) => document.getElementById(id)
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const fmt = (n) => Number(n ?? 0).toLocaleString('pt-BR')
const data = (x) => (x ? new Date(x).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—')
const BAUS = { comum: 'Baú Comum', incomum: 'Baú Incomum', raro: 'Baú Raro', epico: 'Baú Épico', lendario: 'Baú Lendário' }
const GENTE = ['raro', 'epico', 'lendario']
const nomeRar = (r) => RARIDADES.get(r)?.name ?? r
const RECURSOS = { comida: 'comida', agua: 'água', remedios: 'remédios', combustivel: 'combustível', energia: 'energia', pecas: 'peças' }

let recadoFim
function recado(t, erro = false) {
  const r = $('recado')
  r.textContent = t
  r.classList.toggle('erro', erro)
  clearTimeout(recadoFim)
  recadoFim = setTimeout(() => { r.textContent = '' }, 4000)
}
const ERROS = {
  admin: 'Esta conta não é de administração.', mfa: 'Confirme o código do aplicativo autenticador.', login: 'A sessão terminou. Entre de novo.', aviso: 'Escreva o aviso (até 200 letras) e a duração.',
  evento: 'Escolha o evento, o começo e a duração (1 a 336 h).', presente: 'Confira o prêmio, a quantidade (1 a 10), o motivo e a validade.',
  para: 'Conta não encontrada (ou sem partida).', suspensao: 'Diga quantos dias e o motivo.', voce: 'Você não pode suspender a própria conta.',
  em_uso: 'O apelido neutro já está em uso.', rev: 'A partida da pessoa mudou nesse instante. Tente de novo.', versao: 'O jogo foi atualizado. Recarregue a página.',
  anuncio: 'Esse anúncio não está mais aberto.', mensagem: 'Essa mensagem já foi apagada.',
}
async function admin(acao, dados = {}) {
  const r = await pedir({ op: 'admin', acao, ...dados })
  if (r.status === 200) return r
  if (r.status === 401) mostrarEntrar()
  if (r.erro === 'mfa') mostrarDuas()
  recado(r.status === 0 ? 'Sem conexão com o servidor.' : ERROS[r.erro] ?? `O servidor recusou (${r.erro ?? r.status}).`, true)
  return null
}

// ---------- Entrar ----------
function mostrarEntrar(msg = '') {
  $('duas').hidden = true
  $('entrar').hidden = false
  $('mesa').hidden = true
  $('sair').hidden = true
  $('quem').textContent = ''
  $('erroentrar').textContent = msg
  captcha.preparar()
}
$('formentrar').onsubmit = async (ev) => {
  ev.preventDefault()
  const f = new FormData(ev.currentTarget)
  let captchaToken
  try { captchaToken = await captcha.token() } catch { $('erroentrar').textContent = ERRO_CAPTCHA; return }
  const { error } = await auth.signInWithPassword({ email: f.get('email'), password: f.get('senha'), options: { captchaToken } })
  if (error) { $('erroentrar').textContent = error.code === 'captcha_failed' ? ERRO_CAPTCHA : 'E-mail ou senha incorretos.'; return }
  iniciar()
}
$('sair').onclick = async () => { await auth.signOut({ scope: 'local' }); mostrarEntrar() }

async function iniciar() {
  const { data: { session } } = await auth.getSession()
  if (!session) return mostrarEntrar()
  const r = await pedir({ op: 'admin', acao: 'numeros' })
  if (r.status === 403 && r.erro === 'mfa') return mostrarDuas()
  if (r.status === 403) return mostrarEntrar('Esta conta não é de administração. Entre com outra.')
  if (r.status !== 200) return mostrarEntrar(r.status === 0 ? 'Sem conexão com o servidor.' : 'O servidor não respondeu. Tente de novo.')
  $('entrar').hidden = true
  $('duas').hidden = true
  $('mesa').hidden = false
  $('sair').hidden = false
  $('quem').textContent = session.user.email ?? ''
  cache.numeros = r
  ir()
}

// ---------- Verificação em duas etapas ----------
// Quem é admin precisa de um código de aplicativo autenticador (TOTP). Na primeira vez, cadastra o aplicativo.
let fator = null
async function mostrarDuas() {
  $('entrar').hidden = true
  $('mesa').hidden = true
  $('duas').hidden = false
  $('sair').hidden = false
  $('erroduas').textContent = ''
  const { data, error } = await auth.mfa.listFactors()
  if (error) { $('erroduas').textContent = 'Não deu para ler a verificação da conta. Recarregue a página.'; return }
  const pronto = data.totp.find((f) => f.status === 'verified')
  $('duasvelho').hidden = !pronto
  $('duasnovo').hidden = !!pronto
  if (pronto) { fator = pronto.id; $('formduas').codigo.focus(); return }
  for (const f of data.all.filter((f) => f.factor_type === 'totp' && f.status !== 'verified')) await auth.mfa.unenroll({ factorId: f.id }) // cadastro que ficou pela metade
  const novo = await auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Sobrevida administração' })
  if (novo.error) { $('erroduas').textContent = 'Não deu para começar o cadastro do aplicativo. Recarregue a página.'; return }
  fator = novo.data.id
  $('duasqr').src = novo.data.totp.qr_code
  $('duaschave').textContent = novo.data.totp.secret
  $('formduas').codigo.focus()
}
$('formduas').onsubmit = async (ev) => {
  ev.preventDefault()
  const f = ev.currentTarget
  const { error } = await auth.mfa.challengeAndVerify({ factorId: fator, code: f.codigo.value.trim() })
  if (error) { $('erroduas').textContent = 'Código errado ou vencido. Use o que está no aplicativo agora.'; f.codigo.select(); return }
  f.reset()
  iniciar()
}

// ---------- Navegação ----------
const cache = { numeros: null, conta: null, presenteDe: null }
const SECOES = { painel, aovivo, presentes, jogadores, moderacao, historico }
function ir() {
  const k = location.hash.slice(1).split('/')[0]
  const secao = Object.hasOwn(SECOES, k) ? k : 'painel'
  for (const a of document.querySelectorAll('.abas a')) a.toggleAttribute('aria-current', a.getAttribute('href') === `#${secao}`)
  SECOES[secao]()
}
window.addEventListener('hashchange', ir)
const pintar = (html) => { $('conteudo').innerHTML = html }

// ---------- Painel: números, o que está ligado e o histórico recente ----------
const NUMEROS = [
  ['Contas', 'contas', (n) => `+${fmt(n.contas_dia)} hoje · +${fmt(n.contas_semana)} na semana`],
  ['Ativos hoje', 'ativos_dia', (n) => `${fmt(n.ativos_semana)} na semana · ${fmt(n.partidas)} partidas`],
  ['Maior recorde', 'recorde', (n) => `poder máximo ${fmt(n.poder)}`],
  ['Com apelido', 'apelidos', (n) => `${fmt(n.vips)} com VIP`],
  ['Mercado', 'anuncios', (n) => `anúncios abertos · ${fmt(n.vendas_semana)} vendas e ${fmt(n.sucata_semana)} de sucata na semana`],
  ['Clãs', 'clas', (n) => `${fmt(n.membros)} membros · ${fmt(n.mensagens_dia)} mensagens hoje`],
  ['Presentes pegos', 'presentes_semana', () => 'nos últimos 7 dias'],
  ['Suspensos', 'suspensos', () => 'contas suspensas agora'],
]
function estadoAoVivo(r) {
  const c = r.config, agora = r.agora
  const aviso = c.aviso?.texto && c.aviso.ate > agora ? `“${esc(c.aviso.texto)}” até ${data(c.aviso.ate)}` : 'nenhum'
  const ev = c.evento?.k && c.evento.fim > agora ? `${esc(r.eventos[c.evento.k].nome)} ${c.evento.inicio > agora ? `começa ${data(c.evento.inicio)}` : 'acontecendo'}, até ${data(c.evento.fim)}` : 'nenhum'
  return `<dl class="ligado">
    <div class="${c.manutencao?.ligada ? 'alerta' : ''}"><dt>Manutenção</dt><dd>${c.manutencao?.ligada ? 'ligada: o jogo não grava' : 'desligada'}</dd></div>
    <div><dt>Aviso</dt><dd>${aviso}</dd></div>
    <div><dt>Evento global</dt><dd>${ev}</dd></div></dl>`
}
const ACOES_LOG = {
  aviso: (d) => (d.texto ? `publicou o aviso “${esc(d.texto)}”` : 'tirou o aviso'), manutencao: (d) => (d.ligada ? 'ligou a manutenção' : 'desligou a manutenção'),
  evento: (d) => (d.k ? `ligou o evento ${esc(cache.numeros?.eventos?.[d.k]?.nome ?? d.k)} até ${data(d.fim)}` : 'desligou o evento'), presente: (d) => `deu ${esc(textoPremio(d.premio, d.n))} (“${esc(d.motivo)}”)`,
  encerrarPresente: (d) => `encerrou o presente #${d.id}`, renomear: (d) => `trocou o apelido “${esc(d.antes)}”`, suspender: (d) => `suspendeu por ${d.dias} dias (“${esc(d.motivo)}”)`,
  liberar: () => 'tirou a suspensão', apagarMensagem: (d) => `apagou a mensagem “${esc(d.texto)}”`, tirarAnuncio: (d) => `tirou o anúncio #${d.id} do Mercado`,
}
const linhaLog = (l) => `<li><time>${data(l.criado_em)}</time><span><b>${esc(l.admin)}</b> ${ACOES_LOG[l.acao]?.(l.dados) ?? esc(l.acao)}${l.alvo ? ` · <a href="#jogadores/${l.alvo}">${esc(l.alvo_nome ?? 'conta')}</a>` : ''}</span></li>`
async function painel(recarregar = true) {
  if (recarregar || !cache.numeros) { const r = await admin('numeros'); if (!r) return; cache.numeros = r }
  const r = cache.numeros, n = r.numeros
  pintar(`<div class="cabeca"><h1>Painel</h1><button type="button" id="atualizar">Atualizar</button></div>
    <div class="numeros">${NUMEROS.map(([rot, k, sub]) => `<div class="numero"><span>${rot}</span><b>${fmt(n[k])}</b><small>${sub(n)}</small></div>`).join('')}</div>
    <h2>Ligado agora</h2>${estadoAoVivo(r)}
    <h2>Últimas ações</h2>${r.log.length ? `<ol class="log">${r.log.map(linhaLog).join('')}</ol>` : '<p class="mut">Nenhuma ação ainda.</p>'}`)
  $('atualizar').onclick = () => painel()
}

// ---------- Avisos, manutenção e evento global ----------
async function aovivo() {
  const r = await admin('numeros')
  if (!r) return
  cache.numeros = r
  const c = r.config, agora = r.agora
  const manut = !!c.manutencao?.ligada
  const evAtivo = c.evento?.k && c.evento.fim > agora
  pintar(`<div class="cabeca"><h1>Avisos e eventos</h1></div>${estadoAoVivo(r)}
    <section class="bloco"><h2>Aviso para todos</h2><p class="mut">Aparece numa faixa no topo do jogo, para quem tem conta ou não. Cada pessoa pode fechar; um aviso novo aparece de novo.</p>
      <form id="formaviso" class="form"><label class="largo">Texto<textarea name="texto" maxlength="200" rows="2" required>${esc(c.aviso?.ate > agora ? c.aviso.texto : '')}</textarea></label>
        <label>Por quanto tempo<select name="horas"><option value="6">6 horas</option><option value="24" selected>1 dia</option><option value="72">3 dias</option><option value="168">7 dias</option><option value="720">30 dias</option></select></label>
        <div class="botoes"><button type="submit" class="forte">Publicar aviso</button>${c.aviso?.texto && c.aviso.ate > agora ? '<button type="button" id="tiraraviso">Tirar aviso</button>' : ''}</div></form></section>
    <section class="bloco ${manut ? 'alerta' : ''}"><h2>Manutenção</h2><p class="mut">Ligada, o servidor não grava nada de quem não é admin. Quem está jogando continua, e a partida é enviada quando você desligar. Quem abrir o jogo vê a mensagem e espera.</p>
      <form id="formmanut" class="form"><label class="largo">Mensagem<input name="texto" maxlength="200" placeholder="Atualização rápida, voltamos em 10 minutos." value="${esc(c.manutencao?.texto ?? '')}"></label>
        <div class="botoes">${manut ? '<button type="submit" class="forte">Desligar manutenção</button>' : '<button type="submit" class="perigo">Ligar manutenção</button>'}</div></form></section>
    <section class="bloco"><h2>Evento global</h2><p class="mut">Igual para todos e no calendário real. Enquanto dura, vale no lugar do evento da semana de cada jogador e conta para a meta dele (o Baú Lendário). Entra na partida de cada um em até 5 minutos, ou ao abrir o jogo.</p>
      <form id="formevento" class="form"><label>Evento<select name="k">${Object.entries(r.eventos).map(([k, x]) => `<option value="${k}">${esc(x.nome)}: ${esc(x.efeito)}</option>`).join('')}</select></label>
        <label>Começa<input type="datetime-local" name="inicio"><small>vazio: agora</small></label>
        <label>Dura<select name="horas"><option value="2">2 horas</option><option value="6">6 horas</option><option value="24" selected>1 dia</option><option value="48">2 dias</option><option value="72">3 dias</option><option value="168">7 dias</option></select></label>
        <div class="botoes"><button type="submit" class="forte">${evAtivo ? 'Trocar evento' : 'Ligar evento'}</button>${evAtivo ? '<button type="button" id="desligarevento">Desligar evento</button>' : ''}</div></form></section>`)
  $('formaviso').onsubmit = async (ev) => {
    ev.preventDefault()
    const f = new FormData(ev.currentTarget)
    if (await admin('aviso', { texto: f.get('texto'), horas: Number(f.get('horas')) })) { recado('Aviso publicado.'); aovivo() }
  }
  if ($('tiraraviso')) $('tiraraviso').onclick = async () => { if (await admin('aviso', { texto: '' })) { recado('Aviso tirado.'); aovivo() } }
  $('formmanut').onsubmit = async (ev) => {
    ev.preventDefault()
    if (!manut && !confirm('Ligar a manutenção? Ninguém grava a partida até você desligar.')) return
    if (await admin('manutencao', { ligada: !manut, texto: new FormData(ev.currentTarget).get('texto') })) { recado(manut ? 'Manutenção desligada.' : 'Manutenção ligada.'); aovivo() }
  }
  $('formevento').onsubmit = async (ev) => {
    ev.preventDefault()
    const f = new FormData(ev.currentTarget)
    const inicio = f.get('inicio') ? new Date(f.get('inicio')).getTime() : undefined
    if (await admin('evento', { k: f.get('k'), horas: Number(f.get('horas')), ...(inicio ? { inicio } : {}) })) { recado('Evento ligado.'); aovivo() }
  }
  if ($('desligarevento')) $('desligarevento').onclick = async () => { if (confirm('Desligar o evento para todos?') && (await admin('evento', { k: null }))) { recado('Evento desligado.'); aovivo() } }
}

// ---------- Presentes ----------
function textoPremio(p, n = 1) {
  const vezes = n > 1 ? `${n}× ` : ''
  if (p?.bau) return `${vezes}${BAUS[p.bau]}${p.pet ? ' de pet' : ''}`
  if (p?.sucata) return `${vezes}sucata (${p.sucata}× um Baú Comum)`
  return `${vezes}sobrevivente ${nomeRar(p?.gente)}`
}
async function presentes() {
  const r = await admin('presentes')
  if (!r) return
  const para = cache.presenteDe
  const lista = r.presentes.map((p) => {
    const ativo = Date.parse(p.ate) > Date.now()
    return `<tr><td>#${p.id}</td><td>${esc(p.motivo)}</td><td>${esc(textoPremio(p.premio, p.n))}</td><td>${p.para ? `<a href="#jogadores/${p.para}">${esc(p.para_nome)}</a>` : 'Todos'}</td><td>${fmt(p.pegos)}</td><td>${ativo ? `até ${data(p.ate)}` : 'encerrado'}</td><td>${ativo ? `<button type="button" data-encerrar="${p.id}">Encerrar</button>` : ''}</td></tr>`
  }).join('')
  pintar(`<div class="cabeca"><h1>Presentes</h1></div>
    <section class="bloco"><h2>Dar um presente</h2><p class="mut">O presente aparece na aba Missões do jogo, e a pessoa pega quando quiser, até vencer. Para todos: cada conta pega uma vez.</p>
      <form id="formpresente" class="form">
        <label>Para<select name="para"><option value="">Todas as contas</option>${para ? `<option value="${para.id}" selected>${esc(para.apelido)}</option>` : ''}</select><small>para uma conta só, use “Dar presente” em Jogadores</small></label>
        <label>Tipo<select name="tipo" id="tipopresente"><option value="bau">Baú</option><option value="pet">Baú de pet</option><option value="sucata">Sucata</option><option value="gente">Sobrevivente</option></select></label>
        <label id="campobau">Raridade<select name="bau">${Object.entries(BAUS).map(([k, v]) => `<option value="${k}"${k === 'raro' ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
        <label id="camposucata" hidden>Valor<input type="number" name="sucata" min="1" max="100" value="10"><small>vezes o valor de um Baú Comum no setor da pessoa</small></label>
        <label id="campogente" hidden>Raridade<select name="gente">${GENTE.map((k) => `<option value="${k}">${nomeRar(k)}</option>`).join('')}</select></label>
        <label>Quantidade<input type="number" name="n" min="1" max="10" value="1"></label>
        <label>Vale por<select name="dias"><option value="3">3 dias</option><option value="7" selected>7 dias</option><option value="14">14 dias</option><option value="30">30 dias</option></select></label>
        <label class="largo">Motivo (a pessoa vê)<input name="motivo" maxlength="120" required placeholder="Desculpe pela instabilidade de ontem"></label>
        <div class="botoes"><button type="submit" class="forte">Dar presente</button></div></form></section>
    <h2>Últimos presentes</h2>${lista ? `<div class="rolar"><table><thead><tr><th>#</th><th>Motivo</th><th>Prêmio</th><th>Para</th><th>Pegos</th><th>Situação</th><th></th></tr></thead><tbody>${lista}</tbody></table></div>` : '<p class="mut">Nenhum presente ainda.</p>'}`)
  const tipo = $('tipopresente')
  tipo.onchange = () => { $('campobau').hidden = !['bau', 'pet'].includes(tipo.value); $('camposucata').hidden = tipo.value !== 'sucata'; $('campogente').hidden = tipo.value !== 'gente' }
  $('formpresente').onsubmit = async (ev) => {
    ev.preventDefault()
    const f = new FormData(ev.currentTarget), t = f.get('tipo')
    const premio = t === 'bau' ? { bau: f.get('bau') } : t === 'pet' ? { bau: f.get('bau'), pet: 1 } : t === 'sucata' ? { sucata: Number(f.get('sucata')) } : { gente: f.get('gente') }
    const n = Number(f.get('n')), alvo = f.get('para')
    if (!confirm(`Dar ${textoPremio(premio, n)} para ${alvo ? para.apelido : 'todas as contas'}?`)) return
    if (await admin('presente', { para: alvo || null, premio, n, motivo: f.get('motivo'), dias: Number(f.get('dias')) })) { recado('Presente criado.'); cache.presenteDe = null; presentes() }
  }
  for (const b of document.querySelectorAll('[data-encerrar]')) b.onclick = async () => { if (confirm('Encerrar este presente? Quem ainda não pegou não pega mais.') && (await admin('encerrarPresente', { id: Number(b.dataset.encerrar) }))) presentes() }
}

// ---------- Jogadores ----------
let busca = ''
async function jogadores() {
  const id = location.hash.split('/')[1]
  if (id) return ficha(id)
  pintar(`<div class="cabeca"><h1>Jogadores</h1></div>
    <form id="formbusca" class="busca"><input name="q" value="${esc(busca)}" placeholder="Apelido ou começo do id da conta" aria-label="Buscar jogador"><button type="submit" class="forte">Buscar</button></form>
    <div id="resultado"><p class="mut">Carregando…</p></div>`)
  $('formbusca').onsubmit = (ev) => { ev.preventDefault(); busca = new FormData(ev.currentTarget).get('q').trim(); buscar() }
  buscar()
}
async function buscar() {
  const r = await admin('buscar', { q: busca })
  if (!r || !$('resultado')) return
  const linhas = r.contas.map((c) => `<tr><td><a href="#jogadores/${c.user_id}">${esc(c.apelido)}</a>${c.suspenso_ate ? ' <span class="selo alerta">suspenso</span>' : ''}${c.importada ? ' <span class="selo">importada</span>' : ''}</td>
    <td>${c.recorde ?? '—'}</td><td>${fmt(c.poder)}</td><td>${c.central ?? '—'}</td><td>${esc(c.cla ?? '')}</td><td>${data(c.ultima)}</td><td>${data(c.criado_em)}</td></tr>`).join('')
  $('resultado').innerHTML = linhas ? `<div class="rolar"><table><thead><tr><th>Apelido</th><th>Recorde</th><th>Poder</th><th>Central</th><th>Clã</th><th>Última gravação</th><th>Conta criada</th></tr></thead><tbody>${linhas}</tbody></table></div>`
    : '<p class="mut">Ninguém encontrado.</p>'
}
const coisaDoAnuncio = (a) => (a.item ? esc(a.item.nome) : a.pet ? `pet ${esc(a.pet.nome)}` : `${fmt(a.quantidade)} de ${RECURSOS[a.recurso] ?? esc(a.recurso)}`)
async function ficha(id) {
  pintar('<p class="mut">Carregando…</p>')
  const j = await admin('jogador', { id })
  if (!j) return
  const nome = j.apelido ?? j.neutro
  const p = j.partida
  pintar(`<div class="cabeca"><div><a href="#jogadores" class="voltar">← Jogadores</a><h1>${esc(nome)}${j.admin ? ' <span class="selo">admin</span>' : ''}</h1><small class="mut">${esc(j.id)}</small></div></div>
    ${j.suspensao ? `<p class="faixa alerta">Suspensa até ${data(j.suspensao.ate)}: ${esc(j.suspensao.motivo)}</p>` : ''}
    <dl class="ficha">
      <div><dt>Conta criada</dt><dd>${data(j.criado_em)}</dd></div><div><dt>Último login</dt><dd>${data(j.entrou_em)}</dd></div>
      <div><dt>Recorde</dt><dd>${p ? `${p.recorde}${p.importada ? ' (importada)' : ''}` : 'sem partida'}</dd></div><div><dt>Poder</dt><dd>${p ? fmt(p.poder) : '—'}</dd></div>
      <div><dt>Central</dt><dd>${p?.central ?? '—'}</dd></div><div><dt>Última gravação</dt><dd>${data(p?.ultima)}</dd></div>
      <div><dt>VIP</dt><dd>${j.vip_ate ? `até ${data(j.vip_ate)}` : '—'}</dd></div><div><dt>Clã</dt><dd>${esc(j.cla ?? '—')}</dd></div>
      <div><dt>Presentes pegos</dt><dd>${fmt(j.presentes)}</dd></div><div><dt>Anúncios abertos</dt><dd>${j.anuncios.length}</dd></div>
    </dl>
    <section class="bloco"><h2>Ações</h2><div class="acoes">
      ${p ? '<button type="button" id="darpresente" class="forte">Dar presente</button>' : ''}
      ${j.apelido && j.apelido !== j.neutro ? '<button type="button" id="renomear">Trocar apelido por um neutro</button>' : ''}
      ${j.suspensao ? '<button type="button" id="liberar">Tirar suspensão</button>' : ''}</div>
      ${!j.admin && !j.suspensao ? `<form id="formsuspender" class="form"><label>Suspender por<select name="dias"><option value="1">1 dia</option><option value="3">3 dias</option><option value="7" selected>7 dias</option><option value="30">30 dias</option><option value="3650">sem prazo (10 anos)</option></select></label>
        <label class="largo">Motivo (a pessoa vê)<input name="motivo" maxlength="200" required placeholder="Uso de programa para trapacear"></label><div class="botoes"><button type="submit" class="perigo">Suspender</button></div></form>
        <p class="mut">Suspensa, a conta não abre nem grava a partida e some dos rankings e do mapa de saques.</p>` : ''}</section>
    <h2>Anúncios abertos</h2>${j.anuncios.length ? `<ul class="itens">${j.anuncios.map((a) => `<li><span>#${a.id} · ${coisaDoAnuncio(a)} por ${fmt(a.preco)} de sucata · ${data(a.criado_em)}</span><button type="button" data-tirar="${a.id}">Tirar do Mercado</button></li>`).join('')}</ul>` : '<p class="mut">Nenhum.</p>'}
    <h2>Mensagens recentes nos clãs</h2>${j.mensagens.length ? `<ul class="itens">${j.mensagens.map((m) => `<li><span><time>${data(m.criado_em)}</time> ${esc(m.texto)}</span><button type="button" data-apagar="${m.id}">Apagar</button></li>`).join('')}</ul>` : '<p class="mut">Nenhuma.</p>'}
    <h2>Histórico da administração</h2>${j.log.length ? `<ol class="log">${j.log.map(linhaLog).join('')}</ol>` : '<p class="mut">Nada ainda.</p>'}`)
  if ($('darpresente')) $('darpresente').onclick = () => { cache.presenteDe = { id, apelido: nome }; location.hash = '#presentes' }
  if ($('renomear')) $('renomear').onclick = async () => { if (confirm(`Trocar o apelido “${j.apelido}” por “${j.neutro}”? A pessoa pode escolher outro na hora.`) && (await admin('renomear', { id }))) { recado('Apelido trocado.'); ficha(id) } }
  if ($('liberar')) $('liberar').onclick = async () => { if (await admin('liberar', { id })) { recado('Suspensão tirada.'); ficha(id) } }
  if ($('formsuspender')) $('formsuspender').onsubmit = async (ev) => {
    ev.preventDefault()
    const f = new FormData(ev.currentTarget)
    if (confirm(`Suspender ${nome}?`) && (await admin('suspender', { id, dias: Number(f.get('dias')), motivo: f.get('motivo') }))) { recado('Conta suspensa.'); ficha(id) }
  }
  ligarModeracao(() => ficha(id))
}

// ---------- Moderação: chat dos clãs e Mercado ----------
function ligarModeracao(depois) {
  for (const b of document.querySelectorAll('[data-apagar]')) b.onclick = async () => { if (confirm('Apagar esta mensagem?') && (await admin('apagarMensagem', { id: Number(b.dataset.apagar) }))) { recado('Mensagem apagada.'); depois() } }
  for (const b of document.querySelectorAll('[data-tirar]')) b.onclick = async () => { if (confirm('Tirar este anúncio? O que estava à venda volta para quem anunciou.') && (await admin('tirarAnuncio', { id: Number(b.dataset.tirar) }))) { recado('Anúncio tirado.'); depois() } }
}
let soDenunciadas = false
const COMO_PAR = { mercado: (p) => `comprou ${fmt(p.vezes)} vezes de`, doacao: (p) => `doou ${fmt(p.vezes)} vezes para` }
async function moderacao() {
  const [m, a, pr] = await Promise.all([admin('mensagens', { denunciadas: soDenunciadas }), admin('anuncios'), admin('pares')])
  if (!m || !a || !pr) return
  const denuncias = (x) => (x.denuncias ? ` <small class="alerta">${x.denuncias === 1 ? '1 denúncia' : `${fmt(x.denuncias)} denúncias`}</small>` : '')
  const conta = (id, nome) => `<a href="#jogadores/${id}">${esc(nome)}</a>`
  pintar(`<div class="cabeca"><h1>Moderação</h1><button type="button" id="atualizar">Atualizar</button></div>
    <div class="duas"><section><h2>Chat dos clãs</h2>
      <p class="mut">${soDenunciadas ? 'Mensagens denunciadas por jogadores, as mais denunciadas primeiro.' : 'As 60 mensagens mais novas, de todos os clãs.'} <button type="button" id="filtrochat">${soDenunciadas ? 'Ver todas' : 'Só as denunciadas'}</button></p>
      ${m.mensagens.length ? `<ul class="itens">${m.mensagens.map((x) => `<li><span><time>${data(x.criado_em)}</time> <b>${x.user_id ? conta(x.user_id, x.apelido) : esc(x.apelido)}</b> <small class="mut">${esc(x.cla)}</small>${denuncias(x)}<br>${esc(x.texto)}</span><button type="button" data-apagar="${x.id}">Apagar</button></li>`).join('')}</ul>` : `<p class="mut">${soDenunciadas ? 'Nenhuma mensagem denunciada.' : 'Nenhuma mensagem.'}</p>`}</section>
    <section><h2>Mercado</h2><p class="mut">Os 60 anúncios abertos mais novos. Tirar devolve o que estava à venda para quem anunciou.</p>
      ${a.anuncios.length ? `<ul class="itens">${a.anuncios.map((x) => `<li><span><b><a href="#jogadores/${x.vendedor}">${esc(x.apelido)}</a></b> · ${coisaDoAnuncio(x)}<br>${fmt(x.preco)} de sucata · ${data(x.criado_em)}</span><button type="button" data-tirar="${x.id}">Tirar</button></li>`).join('')}</ul>` : '<p class="mut">Nenhum anúncio aberto.</p>'}</section></div>
    <section><h2>Sempre a mesma pessoa</h2><p class="mut">Nos últimos 7 dias, quem comprou 3 vezes ou mais do mesmo vendedor, ou doou 5 vezes ou mais para o mesmo membro. Pode ser uma conta secundária passando recursos para a principal.</p>
      ${pr.pares.length ? `<ul class="itens">${pr.pares.map((p) => `<li><span><b>${conta(p.de, p.de_nome)}</b> ${COMO_PAR[p.tipo](p)} <b>${conta(p.para, p.para_nome)}</b><br><span class="mut">${p.tipo === 'mercado' ? `${fmt(p.total)} de sucata` : `${fmt(p.total)} de recursos`} · a última em ${data(p.ultima)}</span></span></li>`).join('')}</ul>` : '<p class="mut">Ninguém passou do limite nesta semana.</p>'}</section>`)
  $('atualizar').onclick = moderacao
  $('filtrochat').onclick = () => { soDenunciadas = !soDenunciadas; moderacao() }
  ligarModeracao(moderacao)
}

// ---------- Histórico ----------
async function historico() {
  const r = await admin('log')
  if (!r) return
  pintar(`<div class="cabeca"><h1>Histórico</h1></div><p class="mut">As 100 ações mais novas da administração.</p>
    ${r.log.length ? `<ol class="log">${r.log.map(linhaLog).join('')}</ol>` : '<p class="mut">Nenhuma ação ainda.</p>'}`)
}

iniciar()
