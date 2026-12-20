import { createClient } from 'npm:@supabase/supabase-js@2'
import { atender } from './regras.gen.js' // gerado por "npm run servidor" a partir de src/servidor.js

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Max-Age': '86400' }
const responder = (status: number, corpo: unknown) => Response.json(corpo, { status, headers: cors })

const chaves = Deno.env.get('SUPABASE_SECRET_KEYS')
const banco = createClient(Deno.env.get('SUPABASE_URL')!, chaves ? JSON.parse(chaves).default : Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors })
  try {
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '')
    const { data } = token ? await banco.auth.getUser(token) : { data: { user: null } }
    if (!data.user) return responder(401, { erro: 'login' })

    const texto = await req.text()
    if (texto.length > 400_000) return responder(413, { erro: 'tamanho' })
    let pedido
    try { pedido = JSON.parse(texto) } catch { return responder(400, { erro: 'pedido' }) }

    const user_id = data.user.id
    if (pedido?.op === 'apagarConta') { // apaga a conta; a partida vai junto (on delete cascade)
      const { error } = await banco.auth.admin.deleteUser(user_id)
      if (error) throw error
      return responder(200, { apagada: true })
    }
    const lido = await banco.from('saves').select('rev, estado, acoes, passos, marco_em').eq('user_id', user_id).maybeSingle()
    if (lido.error) throw lido.error
    const antiga = lido.data && { ...lido.data, marco_em: Date.parse(lido.data.marco_em) }

    const { status, corpo, linha } = atender(pedido, antiga, Date.now())
    if (linha) {
      const nova = { ...linha, marco_em: new Date(linha.marco_em).toISOString() }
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
