import { createClient } from 'npm:@supabase/supabase-js@2'
import { atender, apelidoValido, saquear, pegarPremio, momentoDoPasse, trocar, TROCA_ANUNCIOS, pegarPremioSemanal, premioDaPosicao, semanaDe, fimDaSemana, doarNoCla, receberDoacoes, DOACOES_DIA, PREMIO_CHEFE_CLA, nomeValidoDeCla, mensagemValida, pegarPresente, presenteValido, apelidoNeutro, EVENTOS, podeNegociar } from './regras.gen.js' // gerado por "npm run servidor" a partir de src/servidor.js

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Max-Age': '86400' }
const responder = (status: number, corpo: unknown) => Response.json(corpo, { status, headers: cors })

const chaves = Deno.env.get('SUPABASE_SECRET_KEYS')
const banco = createClient(Deno.env.get('SUPABASE_URL')!, chaves ? JSON.parse(chaves).default : Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } })

const DIA = 24 * 3600 * 1000
// VIP de lançamento: toda conta, nova ou antiga, tem VIP até esta data (30 dias a partir de 23/12/2026, fim do dia em Brasília).
const VIP_LANCAMENTO = Date.parse('2027-01-23T03:00:00Z')
// VIP liberado à mão (tabela vips, função dar_vip) ou o de lançamento, o que durar mais. Devolve a data de fim, ou null.
async function vipAte(user_id: string): Promise<number | null> {
  const { data, error } = await banco.from('vips').select('ate').eq('user_id', user_id).maybeSingle()
  if (error) throw error
  const ate = Math.max(data ? Date.parse(data.ate) : 0, VIP_LANCAMENTO)
  return ate > Date.now() ? ate : null
}
// Apelido e ranking. Devolve [status, corpo].
async function social(pedido: { op: string, apelido?: unknown, tipo?: unknown }, user_id: string): Promise<[number, unknown]> {
  const perfil = await banco.from('perfis').select('apelido, mudou_em').eq('user_id', user_id).maybeSingle()
  if (perfil.error) throw perfil.error
  if (pedido.op === 'perfil') return [200, { apelido: perfil.data?.apelido ?? null, vip_ate: await vipAte(user_id) }]
  if (pedido.op === 'ranking') {
    const { data, error } = await banco.rpc('ranking', { tipo: pedido.tipo === 'poder' ? 'poder' : 'recorde', eu: user_id })
    if (error) throw error
    const save = await banco.from('saves').select('importada').eq('user_id', user_id).maybeSingle()
    return [200, { linhas: data, apelido: perfil.data?.apelido ?? null, importada: save.data?.importada ?? false }]
  }
  const apelido = apelidoValido(pedido.apelido)
  if (!apelido) return [400, { erro: 'apelido' }]
  if (perfil.data && perfil.data.apelido !== apelido && Date.now() - Date.parse(perfil.data.mudou_em) < DIA) return [429, { erro: 'cedo' }]
  const { error } = await banco.from('perfis').upsert({ user_id, apelido, mudou_em: new Date().toISOString() })
  if (error?.code === '23505') return [409, { erro: 'em_uso' }]
  if (error) throw error
  return [200, { apelido }]
}

const LINHA = 'user_id, rev, estado, acoes, passos, marco_em, recorde, central, escudo_ate, importada'
const lerLinha = (d: Record<string, unknown> | null) => d && { ...d, marco_em: Date.parse(d.marco_em as string), escudo_ate: d.escudo_ate ? Date.parse(d.escudo_ate as string) : null }

// Saques entre jogadores: a lista do mapa e o ataque. Devolve [status, corpo].
async function saques(pedido: { op: string, alvo?: unknown, rev?: unknown, versao?: unknown }, user_id: string): Promise<[number, unknown]> {
  const meu = await banco.from('saves').select(LINHA).eq('user_id', user_id).maybeSingle()
  if (meu.error) throw meu.error
  if (!meu.data) return [404, { erro: 'vazio' }]
  const perfil = await banco.from('perfis').select('apelido').eq('user_id', user_id).maybeSingle()
  if (perfil.error) throw perfil.error
  if (pedido.op === 'alvos') {
    const { data, error } = await banco.rpc('alvos', { eu: user_id, nivel: meu.data.central })
    if (error) throw error
    return [200, { alvos: data, escudo_ate: meu.data.escudo_ate, apelido: perfil.data?.apelido ?? null }]
  }
  if (typeof pedido.alvo !== 'string' || pedido.alvo.length > 16) return [400, { erro: 'alvo' }]
  const dono = await banco.from('perfis').select('user_id, apelido').ilike('apelido', pedido.alvo.replace(/[\\%_]/g, '\\$&')).maybeSingle()
  if (dono.error) throw dono.error
  const dele = dono.data ? await banco.from('saves').select(LINHA).eq('user_id', dono.data.user_id).maybeSingle() : { data: null, error: null }
  if (dele.error) throw dele.error
  const atacante = { ...lerLinha(meu.data), apelido: perfil.data?.apelido ?? null }
  const defensor = dele.data && { ...lerLinha(dele.data), apelido: dono.data!.apelido }
  const r = saquear(pedido, atacante, defensor, Date.now())
  if (r.status !== 200) return [r.status, r.corpo]
  const iso = (ms: number | null) => (ms ? new Date(ms).toISOString() : null)
  const { data: gravou, error } = await banco.rpc('aplicar_saque', {
    atacante: user_id, rev_atacante: atacante.rev, linha_atacante: { ...r.linha, marco_em: iso(r.linha.marco_em) },
    defensor: defensor!.user_id, rev_defensor: defensor!.rev, linha_defensor: { ...r.defensor, escudo_ate: iso(r.defensor.escudo_ate) },
  })
  if (error?.code === 'P0001' || (!error && !gravou)) return [409, { erro: 'rev' }]
  if (error) throw error
  if ((r.corpo as any).resultado?.vitoria) { const m = await banco.rpc('marcar_pvp', { dono: user_id }); if (m.error) console.error(m.error) } // o saque já está gravado: o ranking não o desfaz
  return [200, r.corpo]
}

// Ranking semanal: as listas da semana e o prêmio da semana passada. Devolve [status, corpo].
async function semanal(pedido: { op: string, tipo?: unknown, rev?: unknown, versao?: unknown }, user_id: string): Promise<[number, unknown]> {
  const agora = Date.now()
  const passada = await banco.rpc('minha_semana_passada', { eu: user_id })
  if (passada.error) throw passada.error
  const { posicao, pego } = passada.data?.[0] ?? { posicao: null, pego: false }
  const premio = premioDaPosicao(posicao)
  if (pedido.op === 'semanal') {
    const { data, error } = await banco.rpc('ranking_semanal', { tipo: pedido.tipo === 'pvp' ? 'pvp' : 'fases', eu: user_id, sem: semanaDe(agora) })
    if (error) throw error
    return [200, { linhas: data, fim: fimDaSemana(agora), passada: { posicao, pego, premio } }]
  }
  if (pego) return [409, { erro: 'pegou' }]
  const meu = await banco.from('saves').select(LINHA).eq('user_id', user_id).maybeSingle()
  if (meu.error) throw meu.error
  const r: any = pegarPremioSemanal(pedido, lerLinha(meu.data), premio)
  if (r.status !== 200) return [r.status, r.corpo]
  const { data: gravou, error } = await banco.rpc('pegar_premio_semanal', { dono: user_id, rev_antes: meu.data!.rev, linha: { ...r.linha, marco_em: new Date(r.linha.marco_em).toISOString() } })
  if (error?.code === 'P0001') return [409, { erro: 'rev' }]
  if (error) throw error
  if (!gravou) return [409, { erro: 'pegou' }]
  return [200, r.corpo]
}

// Clãs: o estado do clã (ou a lista para entrar), criar, entrar, sair, chat, chefão e doações. Devolve [status, corpo].
const CLA_MAX = 20
const DIA_MS = 24 * 3600 * 1000
const OPS_CLA = new Set(['cla', 'criarCla', 'entrarCla', 'sairCla', 'mensagem', 'denunciar', 'golpearChefe', 'premioCla', 'doar', 'receberDoacoes'])
async function estadoDoCla(user_id: string, cla_id: number): Promise<unknown> {
  const sem = semanaDe(Date.now())
  const [cla, membros, msgs, chefe, golpes, premio, pendentes, hoje] = await Promise.all([
    banco.from('clas').select('id, nome, dono').eq('id', cla_id).single(),
    banco.rpc('membros_do_cla', { cla: cla_id }),
    banco.from('cla_mensagens').select('id, user_id, texto, criado_em').eq('cla_id', cla_id).order('id', { ascending: false }).limit(50),
    banco.from('cla_chefes').select('vida, dano').eq('cla_id', cla_id).eq('semana', sem).maybeSingle(),
    banco.from('cla_golpes').select('dia').eq('cla_id', cla_id).eq('semana', sem).eq('user_id', user_id),
    banco.from('cla_premios').select('user_id').eq('cla_id', cla_id).eq('semana', sem).eq('user_id', user_id).maybeSingle(),
    banco.from('doacoes').select('id, de, recurso, quantidade, criado_em').eq('para', user_id).eq('estado', 'pendente').order('id').limit(50),
    banco.from('doacoes').select('id', { count: 'exact', head: true }).eq('de', user_id).gte('criado_em', new Date(Date.now() - DIA_MS).toISOString()),
  ])
  for (const r of [cla, membros, msgs, chefe, golpes, premio, pendentes, hoje]) if (r.error) throw r.error
  const nomes = new Map((membros.data ?? []).map((m: any) => [m.user_id, m.apelido]))
  const hojeDia = Math.floor((Date.now() - Date.UTC(2026, 11, 21, 3)) / DIA_MS)
  const nomeDe = async (ids: string[]) => { // quem doou e já saiu do clã ainda aparece pelo apelido
    const faltam = ids.filter((id) => id && !nomes.has(id))
    if (faltam.length) { const r = await banco.from('perfis').select('user_id, apelido').in('user_id', faltam); for (const p of r.data ?? []) nomes.set(p.user_id, p.apelido) }
  }
  await nomeDe([...(msgs.data ?? []).map((m: any) => m.user_id), ...(pendentes.data ?? []).map((d: any) => d.de)])
  return {
    cla: { nome: cla.data!.nome, dono: cla.data!.dono === user_id },
    membros: (membros.data ?? []).map((m: any) => ({ apelido: m.apelido, poder: m.poder, recorde: m.recorde, eu: m.user_id === user_id, dono: m.user_id === cla.data!.dono })),
    mensagens: (msgs.data ?? []).reverse().map((m: any) => ({ id: m.id, apelido: nomes.get(m.user_id) ?? 'Ex-membro', texto: m.texto, em: m.criado_em, eu: m.user_id === user_id })),
    chefe: { vida: chefe.data?.vida ?? null, dano: chefe.data?.dano ?? 0, bateuHoje: (golpes.data ?? []).some((g: any) => g.dia === hojeDia), bateu: (golpes.data ?? []).length > 0, premioPego: !!premio.data, fim: fimDaSemana(Date.now()) },
    pendentes: (pendentes.data ?? []).map((d: any) => ({ id: d.id, de: nomes.get(d.de) ?? 'Ex-membro', recurso: d.recurso, quantidade: d.quantidade })),
    doacoesHoje: hoje.count ?? 0, limite: CLA_MAX, doacoesDia: DOACOES_DIA,
  }
}
async function clas(pedido: { op: string, nome?: unknown, id?: unknown, texto?: unknown, para?: unknown, r?: unknown, q?: unknown, rev?: unknown, versao?: unknown }, user_id: string, criada: number): Promise<[number, unknown]> {
  const perfil = await banco.from('perfis').select('apelido').eq('user_id', user_id).maybeSingle()
  if (perfil.error) throw perfil.error
  const membro = await banco.from('cla_membros').select('cla_id').eq('user_id', user_id).maybeSingle()
  if (membro.error) throw membro.error
  const cla_id = membro.data?.cla_id ?? null
  const listar = async (): Promise<[number, unknown]> => {
    const { data, error } = await banco.rpc('clas_abertos', { limite: CLA_MAX })
    if (error) throw error
    return [200, { cla: null, abertos: data, apelido: perfil.data?.apelido ?? null }]
  }
  if (pedido.op === 'cla') return cla_id ? [200, await estadoDoCla(user_id, cla_id)] : await listar()
  if (!perfil.data?.apelido) return [403, { erro: 'apelido' }]
  if (pedido.op === 'criarCla') {
    const nome = nomeValidoDeCla(pedido.nome)
    if (!nome) return [400, { erro: 'nome' }]
    const { data, error } = await banco.rpc('criar_cla', { eu: user_id, nome_cla: nome })
    if (error) throw error
    if (!data) return [409, { erro: cla_id ? 'membro' : 'nome_em_uso' }]
    return [200, await estadoDoCla(user_id, data)]
  }
  if (pedido.op === 'entrarCla') {
    if (!Number.isSafeInteger(pedido.id)) return [400, { erro: 'cla' }]
    const { data, error } = await banco.rpc('entrar_cla', { eu: user_id, cla: pedido.id, limite: CLA_MAX })
    if (error) throw error
    if (!data) return [409, { erro: 'cheio' }]
    return [200, await estadoDoCla(user_id, pedido.id as number)]
  }
  if (!cla_id) return [404, { erro: 'sem_cla' }]
  if (pedido.op === 'sairCla') {
    const { error } = await banco.rpc('sair_cla', { eu: user_id })
    if (error) throw error
    return await listar()
  }
  if (pedido.op === 'mensagem') {
    const texto = mensagemValida(pedido.texto)
    if (!texto) return [400, { erro: 'texto' }]
    const recentes = await banco.from('cla_mensagens').select('id', { count: 'exact', head: true }).eq('user_id', user_id).gte('criado_em', new Date(Date.now() - 60e3).toISOString())
    if (recentes.error) throw recentes.error
    if ((recentes.count ?? 0) >= 10) return [429, { erro: 'rapido' }]
    const { error } = await banco.from('cla_mensagens').insert({ cla_id, user_id, texto })
    if (error) throw error
    return [200, await estadoDoCla(user_id, cla_id)]
  }
  if (pedido.op === 'denunciar') { // a mensagem vai para a Moderação do painel com o número de denúncias
    if (!Number.isSafeInteger(pedido.id)) return [400, { erro: 'mensagem' }]
    const msg = await banco.from('cla_mensagens').select('id, user_id').eq('id', pedido.id).eq('cla_id', cla_id).maybeSingle()
    if (msg.error) throw msg.error
    if (!msg.data || msg.data.user_id === user_id) return [404, { erro: 'mensagem' }]
    const { error } = await banco.from('cla_denuncias').upsert({ mensagem_id: msg.data.id, por: user_id }, { onConflict: 'mensagem_id,por', ignoreDuplicates: true })
    if (error) throw error
    return [200, { denunciada: true }]
  }
  if (pedido.op === 'golpearChefe') {
    const s = await banco.from('saves').select('importada').eq('user_id', user_id).maybeSingle()
    if (s.error) throw s.error
    if (s.data?.importada) return [403, { erro: 'importada' }] // o poder de uma partida importada não foi conferido
    const { data, error } = await banco.rpc('golpear_chefe_cla', { eu: user_id })
    if (error) throw error
    return [200, { ...(await estadoDoCla(user_id, cla_id) as object), golpe: data }]
  }
  const meu = await banco.from('saves').select(LINHA).eq('user_id', user_id).maybeSingle()
  if (meu.error) throw meu.error
  const linha = lerLinha(meu.data)
  const gravar = (r: any) => ({ dono: user_id, rev_antes: meu.data!.rev, linha: { ...r.linha, marco_em: new Date(r.linha.marco_em).toISOString() } })
  if (pedido.op === 'premioCla') {
    const r: any = pegarPremioSemanal(pedido, linha, PREMIO_CHEFE_CLA)
    if (r.status !== 200) return [r.status, r.corpo]
    const { data, error } = await banco.rpc('pegar_premio_cla', gravar(r))
    if (error?.code === 'P0001') return [409, { erro: 'rev' }]
    if (error) throw error
    if (!data) return [409, { erro: 'premio' }]
    return [200, { ...r.corpo, ...(await estadoDoCla(user_id, cla_id) as object) }]
  }
  if (pedido.op === 'doar') {
    if (typeof pedido.para !== 'string' || pedido.para.length > 16) return [400, { erro: 'membro' }]
    const alvo = await banco.from('perfis').select('user_id').ilike('apelido', pedido.para.replace(/[\\%_]/g, '\\$&')).maybeSingle()
    if (alvo.error) throw alvo.error
    const dele = alvo.data ? await banco.from('cla_membros').select('cla_id').eq('user_id', alvo.data.user_id).maybeSingle() : { data: null, error: null }
    if (dele.error) throw dele.error
    const hoje = await banco.from('doacoes').select('id', { count: 'exact', head: true }).eq('de', user_id).gte('criado_em', new Date(Date.now() - DIA_MS).toISOString())
    if (hoje.error) throw hoje.error
    const mesmoCla = !!alvo.data && alvo.data.user_id !== user_id && dele.data?.cla_id === cla_id
    const r: any = doarNoCla(pedido, linha, { mesmoCla, hoje: hoje.count ?? 0, importada: !!meu.data?.importada, novata: !podeNegociar(criada, meu.data?.central ?? 0, Date.now()) })
    if (r.status !== 200) return [r.status, r.corpo]
    const { data, error } = await banco.rpc('doar_cla', { ...gravar(r), para_quem: alvo.data!.user_id, rec: r.corpo.resultado.r, qtd: r.corpo.resultado.q })
    if (error?.code === 'P0001') return [409, { erro: 'rev' }]
    if (error) throw error
    if (!data) return [404, { erro: 'membro' }]
    return [200, { ...r.corpo, ...(await estadoDoCla(user_id, cla_id) as object) }]
  }
  if (pedido.op === 'receberDoacoes') {
    const pend = await banco.from('doacoes').select('id, recurso, quantidade').eq('para', user_id).eq('estado', 'pendente').order('id').limit(50)
    if (pend.error) throw pend.error
    if (!pend.data.length) return [404, { erro: 'nada' }]
    const r: any = receberDoacoes(pedido, linha, pend.data)
    if (r.status !== 200) return [r.status, r.corpo]
    const { data, error } = await banco.rpc('receber_doacoes', { ...gravar(r), ids: r.ids })
    if (error?.code === 'P0001') return [409, { erro: 'rev' }]
    if (error) throw error
    if (!data) return [409, { erro: 'nada' }]
    return [200, { ...r.corpo, ...(await estadoDoCla(user_id, cla_id) as object) }]
  }
  return [400, { erro: 'op' }]
}

// Passe de temporada: o que já foi pego e o resgate do prêmio do dia. Devolve [status, corpo].
async function passe(pedido: { op: string, trilha?: unknown, rev?: unknown, versao?: unknown }, user_id: string): Promise<[number, unknown]> {
  const agora = Date.now()
  const { temporada, dia, fim } = momentoDoPasse(agora)
  const lido = await banco.from('passe').select('gratis, vip').eq('user_id', user_id).eq('temporada', temporada).maybeSingle()
  if (lido.error) throw lido.error
  const pegos = { gratis: lido.data?.gratis ?? 0, vip: lido.data?.vip ?? 0 }
  const vip_ate = await vipAte(user_id)
  if (pedido.op === 'passe') return [200, { temporada, dia, fim, pegos, vip_ate }]
  const meu = await banco.from('saves').select(LINHA).eq('user_id', user_id).maybeSingle()
  if (meu.error) throw meu.error
  const r = pegarPremio(pedido, lerLinha(meu.data), agora, vip_ate !== null, pegos)
  if (r.status !== 200) return [r.status, r.corpo]
  const { data: gravou, error } = await banco.rpc('pegar_premio', {
    dono: user_id, temp: r.temporada, trilha: pedido.trilha, marca: r.bit, rev_antes: meu.data!.rev,
    linha: { ...r.linha, marco_em: new Date(r.linha.marco_em).toISOString() },
  })
  if (error?.code === 'P0001') return [409, { erro: 'rev' }]
  if (error) throw error
  if (!gravou) return [409, { erro: 'pegou' }]
  return [200, r.corpo]
}

// Troca entre jogadores no Mercado: a lista, anunciar, comprar, retirar e receber as vendas. Devolve [status, corpo].
const RECURSOS = ['comida', 'agua', 'remedios', 'combustivel', 'energia', 'pecas']
async function troca(pedido: { op: string, r?: unknown, de?: unknown, id?: unknown, rev?: unknown, versao?: unknown }, user_id: string, criada: number): Promise<[number, unknown]> {
  const perfil = await banco.from('perfis').select('apelido').eq('user_id', user_id).maybeSingle()
  if (perfil.error) throw perfil.error
  const apelido = perfil.data?.apelido ?? null
  const meus = await banco.from('anuncios').select('id, recurso, item, pet, quantidade, preco, liquido, estado, criado_em').eq('vendedor', user_id).in('estado', ['aberto', 'vendido']).order('criado_em')
  if (meus.error) throw meus.error
  if (pedido.op === 'anuncios' && pedido.de !== undefined) { // o que um jogador está vendendo (aberto pelo abrigo dele no PVP)
    if (typeof pedido.de !== 'string' || pedido.de.length > 16) return [400, { erro: 'alvo' }]
    const dono = await banco.from('perfis').select('user_id, apelido').ilike('apelido', pedido.de.replace(/[\\%_]/g, '\\$&')).maybeSingle()
    if (dono.error) throw dono.error
    if (!dono.data || dono.data.user_id === user_id) return [200, { anuncios: [], apelido }]
    const { data, error } = await banco.from('anuncios').select('id, recurso, item, pet, quantidade, preco, criado_em').eq('vendedor', dono.data.user_id).eq('estado', 'aberto').order('criado_em', { ascending: false }).limit(40)
    if (error) throw error
    const nome = dono.data.apelido
    return [200, { anuncios: data.map((a) => ({ ...a, apelido: nome })), apelido }]
  }
  if (pedido.op === 'anuncios') {
    const rec = typeof pedido.r === 'string' && (RECURSOS.includes(pedido.r) || pedido.r === 'item' || pedido.r === 'pet') ? pedido.r : null // 'item' e 'pet': só itens ou só pets
    const { data, error } = await banco.rpc('anuncios_abertos', { eu: user_id, rec })
    if (error) throw error
    const hist = await banco.rpc('historico_mercado')
    if (hist.error) console.error(hist.error) // sem histórico, a lista ainda serve
    return [200, { anuncios: data, meus: meus.data, apelido, historico: hist.data ?? [] }]
  }
  const meu = await banco.from('saves').select(LINHA).eq('user_id', user_id).maybeSingle()
  if (meu.error) throw meu.error
  const linha = lerLinha(meu.data)
  const vendidos = meus.data.filter((a) => a.estado === 'vendido')
  let anuncio = null
  if (pedido.op === 'comprarAnuncio' || pedido.op === 'retirarAnuncio') {
    if (!Number.isSafeInteger(pedido.id)) return [400, { erro: 'anuncio' }]
    const lido = await banco.from('anuncios').select('id, vendedor, recurso, item, pet, quantidade, preco, estado').eq('id', pedido.id).maybeSingle()
    if (lido.error) throw lido.error
    anuncio = lido.data
  }
  const x = { apelido, abertos: meus.data.length - vendidos.length, anuncio, liquido: vendidos.reduce((s, a) => s + a.liquido, 0), importada: !!meu.data?.importada, novata: !podeNegociar(criada, meu.data?.central ?? 0, Date.now()) }
  const r: any = trocar(pedido, linha, x, user_id) // as regras são JS: o tipo não acompanha o status
  if (r.status !== 200) return [r.status, r.corpo]
  const base = { rev_antes: r.linha.rev - 1, linha: { ...r.linha, marco_em: new Date(r.linha.marco_em).toISOString() } }
  const { data: gravou, error } = pedido.op === 'anunciar'
    ? await banco.rpc('anunciar', { dono: user_id, ...base, rec: pedido.r, qtd: r.corpo.resultado.q, valor: r.corpo.resultado.preco, liq: r.liquido, limite: TROCA_ANUNCIOS })
    : pedido.op === 'anunciarItem'
      ? await banco.rpc('anunciar_item', { dono: user_id, ...base, coisa: r.corpo.resultado.item, valor: r.corpo.resultado.preco, liq: r.liquido, limite: TROCA_ANUNCIOS })
    : pedido.op === 'anunciarPet'
      ? await banco.rpc('anunciar_pet', { dono: user_id, ...base, bicho: r.corpo.resultado.pet, valor: r.corpo.resultado.preco, liq: r.liquido, limite: TROCA_ANUNCIOS })
    : pedido.op === 'receberVendas'
      ? await banco.rpc('receber_vendas', { dono: user_id, ...base, ids: vendidos.map((a) => a.id) })
      : await banco.rpc(pedido.op === 'comprarAnuncio' ? 'comprar_anuncio' : 'retirar_anuncio', { [pedido.op === 'comprarAnuncio' ? 'quem' : 'dono']: user_id, ...base, anuncio: pedido.id })
  if (error?.code === 'P0001') return [409, { erro: 'rev' }]
  if (error) throw error
  if (!gravou) return ['anunciar', 'anunciarItem', 'anunciarPet'].includes(pedido.op) ? [409, { erro: 'cheio' }] : [404, { erro: 'anuncio' }]
  return [200, r.corpo]
}
const OPS_TROCA = new Set(['anuncios', 'anunciar', 'anunciarItem', 'anunciarPet', 'comprarAnuncio', 'retirarAnuncio', 'receberVendas'])

// ---------- Configuração da administração: aviso, manutenção e evento global ----------
// O que os jogadores veem: o aviso (se não venceu), a manutenção e o evento (se não acabou).
function configPublica(config: any, agora = Date.now()) {
  const aviso = config?.aviso?.texto && config.aviso.ate > agora ? config.aviso : null
  const evento = config?.evento && config.evento.fim > agora && Object.hasOwn(EVENTOS, config.evento.k) ? config.evento : null
  return { aviso, manutencao: config?.manutencao?.ligada ? { texto: config.manutencao.texto ?? '' } : null, evento }
}
let configLida: { em: number, valor: any } | null = null // sem conta: a configuração lida há até 30 s
async function configSemConta() {
  if (configLida && Date.now() - configLida.em < 30e3) return configLida.valor
  const { data, error } = await banco.from('config').select('chave, valor')
  if (error) throw error
  configLida = { em: Date.now(), valor: Object.fromEntries(data.map((c: any) => [c.chave, c.valor])) }
  return configLida.valor
}

// Presentes da administração: os que a conta pode pegar e o resgate de um. Devolve [status, corpo].
async function presentes(pedido: { op: string, id?: unknown, rev?: unknown, versao?: unknown }, user_id: string): Promise<[number, unknown]> {
  const { data, error } = await banco.rpc('presentes_abertos', { eu: user_id })
  if (error) throw error
  if (pedido.op === 'presentes') return [200, { presentes: data }]
  const presente = (data ?? []).find((x: any) => x.id === pedido.id)
  if (!presente) return [404, { erro: 'presente' }]
  const meu = await banco.from('saves').select(LINHA).eq('user_id', user_id).maybeSingle()
  if (meu.error) throw meu.error
  const r: any = pegarPresente(pedido, lerLinha(meu.data), presente.premio, presente.n)
  if (r.status !== 200) return [r.status, r.corpo]
  const { data: gravou, error: e2 } = await banco.rpc('pegar_presente', { dono: user_id, presente: presente.id, rev_antes: meu.data!.rev, linha: { ...r.linha, marco_em: new Date(r.linha.marco_em).toISOString() } })
  if (e2?.code === 'P0001') return [409, { erro: 'rev' }]
  if (e2) throw e2
  if (!gravou) return [409, { erro: 'pegou' }]
  return [200, { ...r.corpo, motivo: presente.motivo }]
}

// ---------- Painel da administração (/admin) ----------
// Só contas da tabela admins chegam aqui. Toda mudança fica em admin_log.
const HORA_MS = 3600e3
const texto = (t: unknown, max: number) => (typeof t === 'string' && t.trim().length >= 1 && t.trim().length <= max ? t.trim() : null)
const inteiro = (n: unknown, min: number, max: number) => (Number.isInteger(n) && (n as number) >= min && (n as number) <= max ? n as number : null)
const ehId = (id: unknown) => typeof id === 'string' && /^[0-9a-f-]{36}$/.test(id)
async function registrar(admin: string, acao: string, alvo: string | null, dados: unknown) {
  const { error } = await banco.from('admin_log').insert({ admin, acao, alvo, dados })
  if (error) throw error
}
async function apelidos(ids: string[]): Promise<Map<string, string>> {
  const unicos = [...new Set(ids.filter(Boolean))]
  if (!unicos.length) return new Map()
  const { data, error } = await banco.from('perfis').select('user_id, apelido').in('user_id', unicos)
  if (error) throw error
  return new Map(data.map((p: any) => [p.user_id, p.apelido]))
}
async function mudarConfig(admin: string, chave: string, valor: unknown) {
  const { error } = await banco.from('config').upsert({ chave, valor, mudou_em: new Date().toISOString(), mudou_por: admin })
  if (error) throw error
  await registrar(admin, chave, null, valor)
}
async function painel(pedido: any, admin: string): Promise<[number, unknown]> {
  const agora = Date.now()
  const a = pedido.acao
  if (a === 'numeros') {
    const [n, cfg, log] = await Promise.all([banco.rpc('admin_numeros'), banco.from('config').select('chave, valor, mudou_em'), banco.from('admin_log').select('id, admin, acao, alvo, dados, criado_em').order('id', { ascending: false }).limit(15)])
    for (const r of [n, cfg, log]) if (r.error) throw r.error
    const nomes = await apelidos((log.data ?? []).flatMap((l: any) => [l.admin, l.alvo]))
    return [200, {
      numeros: n.data, agora, eventos: EVENTOS,
      config: Object.fromEntries((cfg.data ?? []).map((c: any) => [c.chave, { ...c.valor, mudou_em: c.mudou_em }])),
      log: (log.data ?? []).map((l: any) => ({ ...l, admin: nomes.get(l.admin) ?? 'Admin', alvo_nome: l.alvo ? nomes.get(l.alvo) ?? null : null })),
    }]
  }
  if (a === 'aviso') {
    if (pedido.texto === '') { await mudarConfig(admin, 'aviso', { texto: '', ate: 0 }); return [200, { ok: true }] }
    const t = texto(pedido.texto, 200), horas = inteiro(pedido.horas, 1, 720)
    if (!t || !horas) return [400, { erro: 'aviso' }]
    await mudarConfig(admin, 'aviso', { texto: t, ate: agora + horas * HORA_MS })
    return [200, { ok: true }]
  }
  if (a === 'manutencao') {
    if (typeof pedido.ligada !== 'boolean') return [400, { erro: 'manutencao' }]
    await mudarConfig(admin, 'manutencao', { ligada: pedido.ligada, texto: pedido.ligada ? texto(pedido.texto, 200) ?? '' : '' })
    return [200, { ok: true }]
  }
  if (a === 'evento') {
    if (pedido.k === null) { await mudarConfig(admin, 'evento', { k: null, inicio: 0, fim: 0 }); return [200, { ok: true }] }
    const horas = inteiro(pedido.horas, 1, 336)
    const inicio = pedido.inicio === undefined ? agora : inteiro(pedido.inicio, agora - 60e3, agora + 30 * 24 * HORA_MS)
    if (typeof pedido.k !== 'string' || !Object.hasOwn(EVENTOS, pedido.k) || !horas || inicio === null) return [400, { erro: 'evento' }]
    await mudarConfig(admin, 'evento', { k: pedido.k, inicio, fim: inicio + horas * HORA_MS })
    return [200, { ok: true }]
  }
  if (a === 'presente') {
    const n = inteiro(pedido.n, 1, 10), dias = inteiro(pedido.dias, 1, 30), motivo = texto(pedido.motivo, 120)
    if (!presenteValido(pedido.premio) || !n || !dias || !motivo) return [400, { erro: 'presente' }]
    let para: string | null = null
    if (pedido.para) {
      if (!ehId(pedido.para)) return [400, { erro: 'para' }]
      const s = await banco.from('saves').select('user_id').eq('user_id', pedido.para).maybeSingle()
      if (s.error) throw s.error
      if (!s.data) return [404, { erro: 'para' }]
      para = pedido.para
    }
    const { data, error } = await banco.from('presentes').insert({ para, premio: pedido.premio, n, motivo, ate: new Date(agora + dias * 24 * HORA_MS).toISOString(), criado_por: admin }).select('id').single()
    if (error) throw error
    await registrar(admin, 'presente', para, { id: data.id, premio: pedido.premio, n, motivo, dias })
    return [200, { id: data.id }]
  }
  if (a === 'presentes') {
    const { data, error } = await banco.from('presentes').select('id, para, premio, n, motivo, ate, criado_em').order('id', { ascending: false }).limit(30)
    if (error) throw error
    const ids = data.map((p: any) => p.id)
    const pegos = ids.length ? await banco.from('presentes_pegos').select('presente_id').in('presente_id', ids) : { data: [], error: null }
    if (pegos.error) throw pegos.error
    const conta = new Map<number, number>()
    for (const g of pegos.data ?? []) conta.set(g.presente_id, (conta.get(g.presente_id) ?? 0) + 1)
    const nomes = await apelidos(data.map((p: any) => p.para))
    return [200, { presentes: data.map((p: any) => ({ ...p, para_nome: p.para ? nomes.get(p.para) ?? apelidoNeutro(p.para) : null, pegos: conta.get(p.id) ?? 0 })) }]
  }
  if (a === 'encerrarPresente') {
    const id = inteiro(pedido.id, 1, Number.MAX_SAFE_INTEGER)
    if (!id) return [400, { erro: 'presente' }]
    const { error } = await banco.from('presentes').update({ ate: new Date(agora).toISOString() }).eq('id', id)
    if (error) throw error
    await registrar(admin, 'encerrarPresente', null, { id })
    return [200, { ok: true }]
  }
  if (a === 'buscar') {
    const q = typeof pedido.q === 'string' ? pedido.q.trim().slice(0, 36) : ''
    const { data, error } = await banco.rpc('admin_buscar', { q })
    if (error) throw error
    return [200, { contas: (data ?? []).map((c: any) => ({ ...c, apelido: c.apelido ?? apelidoNeutro(c.user_id) })) }]
  }
  if (!ehId(pedido.id) && ['jogador', 'renomear', 'suspender', 'liberar'].includes(a)) return [400, { erro: 'conta' }]
  if (a === 'jogador') {
    const id = pedido.id as string
    const [u, perfil, save, vip, susp, membro, anuncios, msgs, log, pegos] = await Promise.all([
      banco.auth.admin.getUserById(id),
      banco.from('perfis').select('apelido, mudou_em').eq('user_id', id).maybeSingle(),
      banco.from('saves').select('recorde, poder, central, importada, marco_em, passos, recorde_em').eq('user_id', id).maybeSingle(),
      banco.from('vips').select('ate').eq('user_id', id).maybeSingle(),
      banco.from('suspensoes').select('ate, motivo').eq('user_id', id).maybeSingle(),
      banco.from('cla_membros').select('cla_id, clas(nome)').eq('user_id', id).maybeSingle(),
      banco.from('anuncios').select('id, recurso, item, pet, quantidade, preco, criado_em').eq('vendedor', id).eq('estado', 'aberto').order('id', { ascending: false }).limit(20),
      banco.from('cla_mensagens').select('id, texto, criado_em').eq('user_id', id).order('id', { ascending: false }).limit(10),
      banco.from('admin_log').select('id, admin, acao, dados, criado_em').eq('alvo', id).order('id', { ascending: false }).limit(20),
      banco.from('presentes_pegos').select('presente_id', { count: 'exact', head: true }).eq('user_id', id),
    ])
    if (u.error) return [404, { erro: 'conta' }]
    for (const r of [perfil, save, vip, susp, membro, anuncios, msgs, log, pegos]) if (r.error) throw r.error
    const nomes = await apelidos((log.data ?? []).map((l: any) => l.admin))
    const s: any = save.data
    return [200, {
      id, apelido: perfil.data?.apelido ?? null, neutro: apelidoNeutro(id),
      criado_em: u.data.user.created_at, entrou_em: u.data.user.last_sign_in_at ?? null,
      partida: s && { recorde: s.recorde, poder: s.poder, central: s.central, importada: s.importada, recorde_em: s.recorde_em, ultima: Date.parse(s.marco_em) + s.passos * 50 },
      vip_ate: vip.data?.ate ?? null, suspensao: susp.data && Date.parse(susp.data.ate) > agora ? susp.data : null,
      cla: (membro.data as any)?.clas?.nome ?? null, anuncios: anuncios.data, mensagens: msgs.data, presentes: pegos.count ?? 0,
      admin: !!(await banco.from('admins').select('user_id').eq('user_id', id).maybeSingle()).data,
      log: (log.data ?? []).map((l: any) => ({ ...l, admin: nomes.get(l.admin) ?? 'Admin' })),
    }]
  }
  if (a === 'renomear') {
    const antes = await banco.from('perfis').select('apelido').eq('user_id', pedido.id).maybeSingle()
    if (antes.error) throw antes.error
    if (!antes.data) return [404, { erro: 'apelido' }]
    const { error } = await banco.from('perfis').update({ apelido: apelidoNeutro(pedido.id), mudou_em: '2000-01-01T00:00:00Z' }).eq('user_id', pedido.id) // pode escolher outro na hora
    if (error?.code === '23505') return [409, { erro: 'em_uso' }]
    if (error) throw error
    await registrar(admin, 'renomear', pedido.id, { antes: antes.data.apelido })
    return [200, { ok: true }]
  }
  if (a === 'suspender') {
    const dias = inteiro(pedido.dias, 1, 3650), motivo = texto(pedido.motivo, 200)
    if (!dias || !motivo) return [400, { erro: 'suspensao' }]
    if (pedido.id === admin) return [400, { erro: 'voce' }]
    const adm = await banco.from('admins').select('user_id').eq('user_id', pedido.id).maybeSingle()
    if (adm.error) throw adm.error
    if (adm.data) return [400, { erro: 'admin' }]
    const { error } = await banco.from('suspensoes').upsert({ user_id: pedido.id, ate: new Date(agora + dias * 24 * HORA_MS).toISOString(), motivo, criado_em: new Date(agora).toISOString() })
    if (error) throw error
    await registrar(admin, 'suspender', pedido.id, { dias, motivo })
    return [200, { ok: true }]
  }
  if (a === 'liberar') {
    const { error } = await banco.from('suspensoes').delete().eq('user_id', pedido.id)
    if (error) throw error
    await registrar(admin, 'liberar', pedido.id, {})
    return [200, { ok: true }]
  }
  if (a === 'mensagens') {
    const so = pedido.denunciadas === true // só as denunciadas, as mais denunciadas primeiro
    const { data, error } = so
      ? await banco.rpc('admin_denunciadas')
      : await banco.from('cla_mensagens').select('id, cla_id, user_id, texto, criado_em, clas(nome), cla_denuncias(count)').order('id', { ascending: false }).limit(60)
    if (error) throw error
    const nomes = await apelidos(data.map((m: any) => m.user_id))
    return [200, { mensagens: data.map((m: any) => ({ id: m.id, cla: m.cla ?? m.clas?.nome ?? '', user_id: m.user_id, apelido: m.user_id ? nomes.get(m.user_id) ?? apelidoNeutro(m.user_id) : 'Ex-membro', texto: m.texto, criado_em: m.criado_em, denuncias: Number(m.denuncias ?? m.cla_denuncias?.[0]?.count ?? 0) })) }]
  }
  if (a === 'apagarMensagem') {
    const id = inteiro(pedido.id, 1, Number.MAX_SAFE_INTEGER)
    if (!id) return [400, { erro: 'mensagem' }]
    const { data, error } = await banco.from('cla_mensagens').delete().eq('id', id).select('user_id, texto')
    if (error) throw error
    if (!data.length) return [404, { erro: 'mensagem' }]
    await registrar(admin, 'apagarMensagem', data[0].user_id, { texto: data[0].texto })
    return [200, { ok: true }]
  }
  if (a === 'pares') { // quem negocia ou doa sempre para a mesma pessoa: sinal de conta secundária
    const { data, error } = await banco.rpc('admin_pares', { dias: 7 })
    if (error) throw error
    const nomes = await apelidos(data.flatMap((p: any) => [p.de, p.para]))
    const nome = (id: string) => nomes.get(id) ?? apelidoNeutro(id)
    return [200, { pares: data.map((p: any) => ({ ...p, de_nome: nome(p.de), para_nome: nome(p.para) })) }]
  }
  if (a === 'anuncios') {
    const { data, error } = await banco.from('anuncios').select('id, vendedor, recurso, item, pet, quantidade, preco, criado_em').eq('estado', 'aberto').order('id', { ascending: false }).limit(60)
    if (error) throw error
    const nomes = await apelidos(data.map((x: any) => x.vendedor))
    return [200, { anuncios: data.map((x: any) => ({ ...x, apelido: nomes.get(x.vendedor) ?? apelidoNeutro(x.vendedor) })) }]
  }
  if (a === 'tirarAnuncio') { // devolve ao vendedor o que estava anunciado, como se ele retirasse
    const id = inteiro(pedido.id, 1, Number.MAX_SAFE_INTEGER)
    if (!id) return [400, { erro: 'anuncio' }]
    const lido = await banco.from('anuncios').select('id, vendedor, recurso, item, pet, quantidade, preco, estado').eq('id', id).maybeSingle()
    if (lido.error) throw lido.error
    if (!lido.data || lido.data.estado !== 'aberto') return [404, { erro: 'anuncio' }]
    const dono = lido.data.vendedor
    const dele = await banco.from('saves').select(LINHA).eq('user_id', dono).maybeSingle()
    if (dele.error) throw dele.error
    const linha: any = lerLinha(dele.data)
    const r: any = trocar({ op: 'retirarAnuncio', versao: pedido.versao, rev: linha?.rev, id }, linha, { anuncio: lido.data }, dono)
    if (r.status !== 200) return [r.status, r.corpo]
    const { data: gravou, error } = await banco.rpc('retirar_anuncio', { dono, rev_antes: linha.rev, linha: { ...r.linha, marco_em: new Date(r.linha.marco_em).toISOString() }, anuncio: id })
    if (error?.code === 'P0001') return [409, { erro: 'rev' }]
    if (error) throw error
    if (!gravou) return [404, { erro: 'anuncio' }]
    await registrar(admin, 'tirarAnuncio', dono, { id, recurso: lido.data.recurso, item: lido.data.item?.nome ?? null, pet: lido.data.pet?.nome ?? null, quantidade: lido.data.quantidade, preco: lido.data.preco })
    return [200, { ok: true }]
  }
  if (a === 'log') {
    const { data, error } = await banco.from('admin_log').select('id, admin, acao, alvo, dados, criado_em').order('id', { ascending: false }).limit(100)
    if (error) throw error
    const nomes = await apelidos(data.flatMap((l: any) => [l.admin, l.alvo]))
    return [200, { log: data.map((l: any) => ({ ...l, admin: nomes.get(l.admin) ?? 'Admin', alvo_nome: l.alvo ? nomes.get(l.alvo) ?? apelidoNeutro(l.alvo) : null })) }]
  }
  return [400, { erro: 'acao' }]
}

// Limite de pedidos. Por conta, no banco (vale em todas as cópias da função): o jogo manda uns 12 por minuto.
// Por endereço, na memória desta cópia: segura quem martela sem conta ou com login falso antes de chegar ao Auth.
const PEDIDOS_MINUTO = 120
const PEDIDOS_IP_MINUTO = 300
let ipMinuto = 0
const porIp = new Map<string, number>()
function ipDemais(req: Request) {
  const minuto = Math.floor(Date.now() / 60e3)
  if (minuto !== ipMinuto) { ipMinuto = minuto; porIp.clear() }
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || req.headers.get('cf-connecting-ip') || '?'
  const n = (porIp.get(ip) ?? 0) + 1
  porIp.set(ip, n)
  return n > PEDIDOS_IP_MINUTO
}
// Nível do login, lido do token que o Auth acabou de conferir: 'aal2' quando a pessoa também passou o código do aplicativo.
function nivelDoLogin(token: string): string {
  try { return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).aal ?? 'aal1' } catch { return 'aal1' }
}
const demais = () => Response.json({ erro: 'pedidos' }, { status: 429, headers: { ...cors, 'Retry-After': '60' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors })
  try {
    if (ipDemais(req)) return demais()
    if (new URL(req.url).searchParams.get('avisos') !== null) return responder(200, configPublica(await configSemConta())) // sem conta também
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '')
    const { data } = token ? await banco.auth.getUser(token) : { data: { user: null } }
    if (!data.user) return responder(401, { erro: 'login' })

    const texto = await req.text()
    if (texto.length > 400_000) return responder(413, { erro: 'tamanho' })
    let pedido
    try { pedido = JSON.parse(texto) } catch { return responder(400, { erro: 'pedido' }) }

    const user_id = data.user.id
    const [sit, conta] = await Promise.all([banco.rpc('situacao', { eu: user_id }), banco.rpc('contar_pedido', { eu: user_id })])
    if (sit.error) throw sit.error
    if (conta.error) throw conta.error
    const { admin, suspensao, config } = sit.data as any
    if ((conta.data as number) > PEDIDOS_MINUTO && !admin) return demais()
    const publica = configPublica(config)
    if (pedido?.op === 'admin') { // admin só age com a verificação em duas etapas: a senha sozinha não basta
      if (!admin) return responder(403, { erro: 'admin' })
      if (nivelDoLogin(token) !== 'aal2') return responder(403, { erro: 'mfa' })
      return responder(...await painel(pedido, user_id))
    }
    if (pedido?.op === 'perfil') { // junto do perfil vão o aviso, a manutenção, o evento, a suspensão e os presentes
      const [r, pres] = await Promise.all([social(pedido, user_id), banco.rpc('presentes_abertos', { eu: user_id })])
      if (pres.error) throw pres.error
      return responder(r[0], { ...(r[1] as object), ...publica, suspensao, presentes: (pres.data ?? []).length, admin })
    }
    if (suspensao && pedido?.op !== 'apagarConta') return responder(403, { erro: 'suspenso', ...suspensao })
    if (publica.manutencao && !admin && pedido?.op !== 'apagarConta') return responder(503, { erro: 'manutencao', texto: publica.manutencao.texto })
    if (pedido?.op === 'apagarConta') { // apaga a conta; partida, apelido, VIP e passe vão junto (on delete cascade)
      const { error } = await banco.auth.admin.deleteUser(user_id)
      if (error) throw error
      return responder(200, { apagada: true })
    }
    if (pedido?.op === 'presentes' || pedido?.op === 'pegarPresente') return responder(...await presentes(pedido, user_id))
    if (pedido?.op === 'apelido' || pedido?.op === 'ranking') return responder(...await social(pedido, user_id))
    if (pedido?.op === 'alvos' || pedido?.op === 'saquear') return responder(...await saques(pedido, user_id))
    if (pedido?.op === 'passe' || pedido?.op === 'premio') return responder(...await passe(pedido, user_id))
    if (pedido?.op === 'semanal' || pedido?.op === 'premioSemanal') return responder(...await semanal(pedido, user_id))
    const criada = Date.parse(data.user.created_at)
    if (OPS_CLA.has(pedido?.op)) return responder(...await clas(pedido, user_id, criada))
    if (OPS_TROCA.has(pedido?.op)) return responder(...await troca(pedido, user_id, criada))
    const lido = await banco.from('saves').select('rev, estado, acoes, passos, marco_em, recorde').eq('user_id', user_id).maybeSingle()
    if (lido.error) throw lido.error
    const antiga = lido.data && { ...lido.data, marco_em: Date.parse(lido.data.marco_em) }

    const vip = pedido?.op === 'abrir' && antiga ? (await vipAte(user_id)) !== null : false
    const global = pedido?.op === 'abrir' && publica.evento?.k ? publica.evento : null
    const { status, corpo, linha, pontos, importada } = atender(pedido, antiga, Date.now(), vip, global)
    if (linha) {
      const nova: Record<string, unknown> = { ...linha, marco_em: new Date(linha.marco_em).toISOString() }
      if (pontos) Object.assign(nova, pontos, !antiga || pontos.recorde > antiga.recorde ? { recorde_em: new Date().toISOString() } : {})
      if (importada !== undefined) nova.importada = importada
      // Só grava se ninguém gravou desde a leitura.
      const { data: gravou, error } = antiga
        ? await banco.from('saves').update(nova).eq('user_id', user_id).eq('rev', antiga.rev).select('rev')
        : await banco.from('saves').insert({ user_id, ...nova }).select('rev')
      if (error?.code === '23505' || (!error && !gravou.length)) return responder(409, { erro: 'rev' })
      if (error) throw error
    }
    return responder(status, corpo)
  } catch (erro) {
    console.error(erro)
    return responder(500, { erro: 'servidor' })
  }
})
