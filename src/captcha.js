// Verificação de que é uma pessoa (Cloudflare Turnstile) para criar conta, entrar e pedir troca de senha.
// O Supabase confere o token quando a proteção com captcha está ligada no painel dele (Authentication > Attack Protection).
// Sem a chave do site, nada aparece e os pedidos vão sem token, como antes.
export const CHAVE_CAPTCHA = import.meta.env.VITE_TURNSTILE_SITE_KEY ?? ''

let script = null
const carregar = () => (script ??= new Promise((ok, falha) => {
  const s = document.createElement('script')
  s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
  s.async = true
  s.onload = () => ok(window.turnstile)
  s.onerror = () => { script = null; s.remove(); falha(new Error('captcha')) }
  document.head.append(s)
}))

// Liga a verificação ao elemento el. preparar(): carrega o script e mostra a caixa (chame ao abrir o formulário,
// para o jogo não baixar nada de quem nunca abre a conta). token(): espera a verificação e devolve o token, que só vale
// uma vez; depois disso a caixa recomeça sozinha. Sem chave, token() devolve undefined.
export function criarCaptcha(el) {
  let pronto = null, id = null, token = null
  const esperando = []
  const preparar = () => (pronto ??= carregar().then((t) => {
    id = t.render(el, {
      sitekey: CHAVE_CAPTCHA, language: 'pt-br', appearance: 'interaction-only',
      callback: (x) => { token = x; for (const f of esperando.splice(0)) f(x) },
      'expired-callback': () => { token = null },
      'error-callback': () => { token = null },
    })
    return t
  }).catch((erro) => { pronto = null; throw erro }))
  return {
    preparar: () => { if (CHAVE_CAPTCHA) preparar().catch(() => {}) },
    async token() {
      if (!CHAVE_CAPTCHA) return undefined
      const t = await preparar()
      const x = token ?? await new Promise((ok, falha) => {
        esperando.push(ok)
        setTimeout(() => { const i = esperando.indexOf(ok); if (i >= 0) { esperando.splice(i, 1); falha(new Error('captcha')) } }, 60e3)
      })
      token = null
      t.reset(id)
      return x
    },
  }
}
export const ERRO_CAPTCHA = 'Não deu para confirmar que você é uma pessoa. Confira a internet, resolva a verificação, se ela aparecer, e tente de novo.'
