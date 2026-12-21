// Paisagem de fundo da página, em pixel art: céu roxo, lua, cidade em ruínas em camadas, névoa e corvos.
// Pintada uma vez em 480x270 e ampliada sem suavizar; fica atrás dos painéis.
const L = 480
const A = 270

function sorteio(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647 }

// prédio em ruínas: topo quebrado, às vezes uma janela acesa
function predio(c, a, x, base, l, h, cor, luz) {
  c.fillStyle = cor
  c.fillRect(x, base - h, l, h)
  for (let i = 0; i < l; i += 2) if (a() < 0.35) c.fillRect(x + i, base - h - 1 - Math.floor(a() * 3), 2, 3) // entulho no topo
  if (a() < 0.25) { c.clearRect(x + l - 4, base - h, 4, 3); c.fillStyle = cor; c.fillRect(x + l - 3, base - h + 2, 3, 1) } // canto quebrado
  if (!luz) return
  for (let jy = base - h + 3; jy < base - 3; jy += 4) for (let jx = x + 2; jx < x + l - 2; jx += 3) {
    const v = a()
    if (v < 0.06) { c.fillStyle = luz; c.fillRect(jx, jy, 1, 2) }
    else if (v < 0.5) { c.fillStyle = '#00000033'; c.fillRect(jx, jy, 1, 2) }
  }
}

function camada(c, a, base, alto, larg, cor, luz) {
  for (let x = -4; x < L;) {
    const l = Math.round(larg * (0.6 + a() * 0.8))
    const h = Math.round(alto * (0.35 + a() * 0.75))
    predio(c, a, x, base, l, h, cor, luz)
    x += l + Math.floor(a() * 3)
  }
  c.fillStyle = cor
  c.fillRect(0, base, L, A - base)
}

export function pintarFundo() {
  const cv = Object.assign(document.createElement('canvas'), { width: L, height: A })
  const c = cv.getContext('2d')
  const a = sorteio(1979)
  // céu: roxo vivo no alto, rosa perto do horizonte
  const ceu = c.createLinearGradient(0, 0, 0, A)
  ceu.addColorStop(0, '#2a0646'); ceu.addColorStop(0.45, '#5a0c8a'); ceu.addColorStop(0.75, '#980ed1'); ceu.addColorStop(1, '#c0408a')
  c.fillStyle = ceu; c.fillRect(0, 0, L, A)
  // faixas de cor em degraus, como pixel art
  for (let y = 0; y < A; y += 6) { c.fillStyle = y % 12 ? '#ffffff05' : '#00000008'; c.fillRect(0, y, L, 3) }
  // estrelas
  for (let i = 0; i < 140; i++) {
    const x = Math.floor(a() * L), y = Math.floor(a() * A * 0.55)
    c.fillStyle = a() < 0.15 ? '#fff4d0' : '#e8d0ff99'
    c.fillRect(x, y, 1, 1)
    if (a() < 0.06) { c.fillStyle = '#fff4d066'; c.fillRect(x - 1, y, 3, 1); c.fillRect(x, y - 1, 1, 3) }
  }
  // lua grande com halo
  const [lx, ly, lr] = [372, 62, 22]
  const halo = c.createRadialGradient(lx, ly, lr, lx, ly, lr * 3.2)
  halo.addColorStop(0, '#ffd8f055'); halo.addColorStop(1, '#ffd8f000')
  c.fillStyle = halo; c.fillRect(lx - lr * 4, ly - lr * 4, lr * 8, lr * 8)
  for (let y = -lr; y <= lr; y++) {
    const w = Math.round(Math.sqrt(lr * lr - y * y))
    c.fillStyle = y < -lr * 0.4 ? '#fff6e8' : '#f6e2f0'
    c.fillRect(lx - w, ly + y, w * 2, 1)
  }
  c.fillStyle = '#e2c4e0'
  for (const [x, y, r] of [[-8, -6, 4], [6, 4, 5], [-4, 10, 3], [10, -10, 2]]) c.fillRect(lx + x - r, ly + y - r / 2, r * 2, r)
  // nuvens em faixas na frente da lua
  c.fillStyle = '#7a1ab0aa'
  for (const [x, y, w] of [[300, 70, 90], [330, 76, 70], [60, 40, 110], [90, 46, 70], [180, 96, 80]]) { c.fillRect(x, y, w, 3); c.fillRect(x + 6, y + 3, w - 14, 2) }
  // cidade ao longe, mais clara; depois as ruínas mais perto, mais escuras
  camada(c, a, 206, 50, 14, '#6a1a9a', null)
  // torre de rádio com luz vermelha
  c.fillStyle = '#4a0e70'
  c.fillRect(120, 110, 2, 96); for (let y = 120; y < 206; y += 8) { c.fillRect(116, y, 10, 1) }
  c.fillStyle = '#ff5a5a'; c.fillRect(120, 107, 2, 2)
  camada(c, a, 228, 62, 22, '#3e0a5e', '#ffc860')
  camada(c, a, 252, 40, 30, '#240438', '#ffb050')
  // névoa entre as camadas
  for (const [y, cor] of [[196, '#c060c022'], [214, '#a040b01c'], [240, '#80309018']]) { c.fillStyle = cor; c.fillRect(0, y, L, 10) }
  // corvos
  c.fillStyle = '#1a0228'
  for (const [x, y] of [[220, 50], [232, 44], [244, 52], [90, 80], [410, 120]]) { c.fillRect(x, y, 1, 1); c.fillRect(x - 2, y - 1, 2, 1); c.fillRect(x + 1, y - 1, 2, 1) }
  return cv
}

// Põe a paisagem atrás da página.
export function vestirFundo() {
  document.documentElement.style.setProperty('--cenario', `url(${pintarFundo().toDataURL()})`)
}
