// Senha vazada: confere no Have I Been Pwned (Pwned Passwords) se a senha já apareceu em vazamentos de outros sites.
// A senha não sai do aparelho: vão só os 5 primeiros caracteres do SHA-1 dela, e a comparação é feita aqui.
// Add-Padding faz a resposta ter sempre o mesmo tamanho, para quem olha a rede não adivinhar nada.
// Sem conexão com o serviço, deixa passar: a checagem ajuda, mas não pode impedir ninguém de criar conta.
export async function senhaVazada(senha) {
  try {
    const bytes = new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(senha)))
    const hash = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase()
    const r = await fetch(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`, { headers: { 'Add-Padding': 'true' } })
    if (!r.ok) return false
    const resto = hash.slice(5)
    return (await r.text()).split('\n').some((l) => { const [h, n] = l.trim().split(':'); return h === resto && Number(n) > 0 })
  } catch {
    return false
  }
}
export const ERRO_VAZADA = 'Essa senha já apareceu em vazamentos de outros sites e pode ser adivinhada. Escolha outra.'
