// Cenários das cinco zonas, desenhados uma vez em LARG x ALT pixels. A chuva, o fogo e as luzes ficam em cena.js.
import { tela, pincel, tom } from './pixel.js'

export const LARG = 400, ALT = 160, CHAO = 132
const RUA = 118 // onde as construções encostam na calçada

const LETRAS = { A: '757755', B: '', C: '744447', D: '655556', E: '747447', F: '747444', H: '557755', I: '722227', L: '444447', M: '577555', N: '', O: '755557', P: '757444', R: '757655', S: '747117', T: '722222', U: '555557', '+': '027200' }
export function letreiro(r, s, x, y, cor) {
  for (const l of s) { const m = LETRAS[l]; if (m) for (let j = 0; j < 6; j++) for (let i = 0; i < 3; i++) if ((+m[j] >> (2 - i)) & 1) r(cor, x + i, y + j); x += 4 }
}

const ZONAS = [
  { ceu: ['#1f2a33', '#33434a', '#54625c', '#7b7f68', '#a08f68'], longe: '#39474a', perto: '#2a3638', luz: '#8b93a0' },
  { ceu: ['#241f2c', '#3c3340', '#5e4a4c', '#866053', '#ad7c55'], longe: '#463c44', perto: '#322c34', luz: '#968e98' },
  { ceu: ['#17262a', '#26403f', '#3b5a52', '#587466', '#7d8c74'], longe: '#2d4645', perto: '#213433', luz: '#86999a' },
  { ceu: ['#161f30', '#243248', '#3a4b61', '#5a6a78', '#848a86'], longe: '#2e3d4e', perto: '#222d3b', luz: '#8791a6' },
  { ceu: ['#26221b', '#40392a', '#63563a', '#8a744a', '#b0935a'], longe: '#494233', perto: '#353126', luz: '#9a927f' },
]
export const luzDaZona = (z) => ZONAS[z].luz

const prontos = []
export function cenario(z) {
  if (prontos[z]) return prontos[z]
  const [cv, c] = tela(LARG, ALT)
  const p = pincel(c)
  const { r, b, lin } = p
  let s = 401 + z * 7919
  const a = () => (s = (s * 16807) % 2147483647) / 2147483647
  const n = (i, f) => i + Math.floor(a() * (f - i + 1))
  const Z = ZONAS[z]

  // céu em faixas pontilhadas
  const faixa = 24
  Z.ceu.forEach((cor, i) => {
    r(cor, 0, i * faixa, LARG, ALT)
    if (i) for (let y = 0; y < 8; y++) for (let x = (y % 2) * (y < 4 ? 2 : 1); x < LARG; x += y < 4 ? 4 : 2) r(cor, x, i * faixa - 8 + y)
  })
  for (let i = 0; i < 9; i++) { const x = n(-20, 390), y = n(4, 52), l = n(30, 80); const cor = tom(Z.ceu[Math.min(4, Math.floor(y / faixa) + 1)], -8); for (let k = 0; k < 4; k++) r(cor, x + k * n(2, 8), y + k * 2, l - k * 12, 2) }

  // cidade ao longe
  for (const [cor, base, jan] of [[Z.longe, 66, null], [Z.perto, 46, '#c98f3f']]) for (let x = -6; x < LARG;) {
    const l = n(16, 40), h = Math.round(base * (0.5 + a() * 0.6))
    r(cor, x, RUA - h, l, h); if (a() < 0.5) r(cor, x + 3, RUA - h - 5, 5, 5); if (a() < 0.4) r(cor, x + l - 5, RUA - h - 9, 1, 9)
    for (let jx = x + 3; jx < x + l - 3; jx += 5) for (let jy = RUA - h + 4; jy < RUA - 4; jy += 6) r(jan && a() < 0.05 ? jan : tom(cor, -9), jx, jy, 2, 3)
    x += l + n(-3, 8)
  }

  // ---------- peças ----------
  const tabuas = (x, y, l, h) => { for (let i = 0; i < 3; i++) { const t = y + 1 + i * Math.round(h / 3); lin('#7c6240', x - 2, t + n(0, 1), x + l + 1, t + n(-1, 1), 2); r('#3a2f22', x - 1, t) } }
  function janela(x, y, l, h) {
    r('#cfc6ab', x - 1, y - 1, l + 2, h + 2); r('#1a2224', x, y, l, h)
    const k = a()
    if (k < 0.35) tabuas(x, y, l, h)
    else if (k < 0.5) { r('#d9a04a', x, y, l, h); r('#efc877', x + 1, y + 1, l - 3, h >> 1); r('#5a3b22', x + (l >> 1), y, 1, h) }
    else { r('#33474b', x, y, l >> 1, h - 2); lin('#5d777a', x + 1, y + h - 3, x + l - 2, y + 1); r('#cfc6ab', x + (l >> 1), y, 1, h); if (k > 0.8) r('#6e211c', x + 1, y + h - 4, 3, 5) }
  }
  function porta(x, h, cor, l = 11) { r('#1a1c1a', x - 1, RUA - h - 1, l + 2, h + 1); b(cor, x, RUA - h, l, h); r(tom(cor, -30), x + 2, RUA - h + 3, l - 4, 7); r('#c9a84a', x + l - 3, RUA - (h >> 1), 1, 2) }
  function parede(x, l, h, cor, tijolo = true) {
    r(cor, x, RUA - h, l, h)
    if (tijolo) for (let i = 0; i < (l * h) / 34; i++) r(tom(cor, a() < 0.6 ? -14 : 10), x + n(0, l - 4), RUA - n(1, h), n(2, 4), 1)
    for (let i = 0; i < l / 9; i++) { const k = x + n(1, l - 2), o = n(3, 16); r(tom(cor, -18), k, RUA - h, 1, o) } // escorridos
    r(tom(cor, -34), x, RUA - 7, l, 7); r(tom(cor, -22), x + l - 4, RUA - h, 4, h); r(tom(cor, 16), x, RUA - h, 1, h)
    for (let i = 0; i < l / 7; i++) r(['#3f5733', '#2f4228'][n(0, 1)], x + n(0, l - 2), RUA - n(2, 8), n(1, 3), n(2, 6))
  }
  function casa(x, l, h, cor, telha) {
    parede(x, l, h, cor)
    for (let i = 0; i < 16; i++) { r(i % 3 === 2 ? tom(telha, -26) : telha, x - 5 + i, RUA - h - i, l + 10 - i * 2, 1); for (let k = x - 5 + i; k < x + l + 4 - i; k += 4) r(tom(telha, -18), k + (i % 2) * 2, RUA - h - i) }
    r(tom(telha, -40), x - 5, RUA - h + 1, l + 10, 2)
    janela(x + 7, RUA - h + 12, 13, 13); porta(x + (l >> 1) - 4, 25, '#6b4a34'); janela(x + l - 21, RUA - h + 12, 13, 13)
    if (a() < 0.6) { b('#3d6f8c', x + l - 22, RUA - h - 26, 12, 9); r('#5a8fa8', x + l - 22, RUA - h - 26, 12, 1) } // caixa d'água
  }
  function muro(x, l, cor, frase) { r(cor, x, RUA - 20, l, 20); r(tom(cor, 14), x, RUA - 21, l, 2); r(tom(cor, -26), x, RUA - 5, l, 5); for (let i = 0; i < l / 3; i++) r(tom(cor, -12), x + n(0, l - 4), RUA - n(4, 18), 3, 1); if (frase) letreiro(r, frase, x + 8, RUA - 16, '#8a2a24') }
  function poste(x, aceso) { b('#4a4238', x, 34, 3, RUA - 30); r('#3a342c', x - 8, 40, 19, 2); r('#8fa39a', x - 7, 38, 1, 2); r('#8fa39a', x + 9, 38, 1, 2); if (aceso) { r('#4a4238', x + 3, 50, 12, 1); b('#59605b', x + 12, 50, 7, 3); r('#ffe2a0', x + 13, 53, 5, 1) } }
  function fios(x0, x1) { for (const d of [0, 16]) for (let x = x0; x < x1; x++) { const t = (x - x0) / (x1 - x0); r('#1a1f1f', x, 39 + (d ? 1 : 0) + Math.round(9 * 4 * t * (1 - t))) } }
  function carro(x, cor, y = RUA + 5) {
    r('#12161580', x - 1, y, 52, 3); b(cor, x, y - 11, 50, 9); b(tom(cor, 6), x + 10, y - 20, 27, 10); r('#1d2a2d', x + 13, y - 18, 10, 7); r('#1d2a2d', x + 25, y - 18, 9, 7); lin('#71898a', x + 15, y - 12, x + 20, y - 18)
    r(tom(cor, -40), x + 24, y - 11, 1, 8); r('#8a4a28', x + 4, y - 7, 8, 4); r('#6a3a22', x + 33, y - 5, 10, 3); r('#d9cfae', x + 48, y - 9, 2, 2); r('#7a2420', x, y - 9, 2, 2)
    for (const k of [7, 36]) { b('#171a1a', x + k, y - 5, 9, 7); r('#59605b', x + k + 3, y - 3, 3, 3) }
    r('#3f5733', x + 14, y - 2, 4, 3)
  }
  function arvore(x, h) { lin('#352c24', x, RUA, x + 1, RUA - h, 3); for (let i = 0; i < 7; i++) { const y = RUA - h + i * 4 - 4; const d = i % 2 ? 1 : -1; const t = n(8, 17); lin('#352c24', x + 1, y + 8, x + 1 + d * t, y - 4, 1); lin('#352c24', x + d * (t - 5), y, x + d * (t - 3), y - 8, 1) } }
  function loja(x, l, h, cor, toldo, nome) {
    parede(x, l, h, cor); r(tom(cor, -30), x, RUA - h, l, 3)
    for (let k = x + 6; k < x + l - 10; k += 18) janela(k, RUA - h + 9, 10, 12)
    r('#202625', x + 4, RUA - 27, l - 8, 27); r('#3b5054', x + 6, RUA - 25, (l >> 1) - 8, 20); lin('#627c7e', x + 8, RUA - 8, x + 20, RUA - 24); tabuas(x + (l >> 1) + 2, RUA - 25, (l >> 1) - 9, 22)
    b('#262b2a', x + 3, RUA - 44, l - 6, 10); letreiro(r, nome, x + Math.max(4, (l - nome.length * 4) >> 1), RUA - 42, '#d6a53a')
    for (let i = 0; i < l; i++) { const t = Math.floor(i / 5) % 2 ? toldo : '#c9bf9e'; const rasgo = a() < 0.1 ? 3 : 0; r(tom(t, -12), x + i, RUA - 34, 1, 3); r(t, x + i, RUA - 31, 1, 5 - rasgo + (i % 5 === 2 ? 1 : 0)) }
  }
  function container(x, y, cor, l = 52) { b(cor, x, y - 22, l, 22); for (let i = 2; i < l - 2; i += 3) r(tom(cor, -16), x + i, y - 20, 1, 18); for (let i = 0; i < 7; i++) r('#7a4226', x + n(1, l - 6), y - n(2, 20), n(2, 5), n(1, 3)); r(tom(cor, 26), x, y - 22, l, 1) }
  function sacos(x, l, filas = 3) { for (let f = 0; f < filas; f++) for (let k = x + (f % 2) * 4; k < x + l - f * 3; k += 8) { b('#8c7f5a', k, RUA + 4 - f * 4, 8, 4); r('#a89a70', k + 2, RUA + 4 - f * 4, 4, 1) } }
  function cerca(x, l, h = 30) { for (let k = 0; k < l; k++) for (let y = 0; y < h; y++) if ((k + y) % 5 === 0 || (k - y + 100) % 5 === 0) r('#5b6560', x + k, RUA - h + y); for (let k = 0; k <= l; k += 22) b('#6d7771', x + k, RUA - h - 4, 2, h + 4); for (let k = 0; k < l; k += 3) r('#7b8687', x + k, RUA - h - 3 + (k % 2), 2, 1) }

  // ---------- zonas ----------
  if (z === 0) {
    casa(6, 74, 44, '#a0926f', '#8a4a32'); muro(84, 58, '#8c8770', 'SOCORRO'); arvore(100, 62)
    casa(146, 82, 48, '#7f8f82', '#6b3f32'); muro(232, 40, '#94806a'); casa(276, 70, 42, '#a38464', '#7a4632'); muro(350, 60, '#807c6c'); arvore(368, 70)
    fios(-60, 92); fios(92, 252); fios(252, 420); poste(92, false); poste(252, true); carro(298, '#5c7f86')
  }
  if (z === 1) {
    loja(-6, 78, 74, '#8f6a52', '#8a3a30', 'PADARIA'); loja(74, 92, 88, '#7d7a6c', '#3f6f73', 'MERCADO'); loja(168, 70, 70, '#966f4e', '#64803a', 'CAFE'); loja(240, 88, 92, '#766a72', '#a4532a', 'FARMACIA'); loja(330, 80, 76, '#8a7a58', '#8a3a30', 'SAPATOS')
    poste(163, true); poste(326, false); fios(-40, 163); fios(163, 326); fios(326, 420); carro(250, '#8f7a3a')
    b('#7b8687', 190, RUA - 7, 14, 8); for (let i = 0; i < 5; i++) r('#39413f', 191 + i * 3, RUA - 6, 1, 6); r('#7b8687', 203, RUA - 11, 3, 1); r('#1a1c1a', 192, RUA + 1, 2, 2); r('#1a1c1a', 201, RUA + 1, 2, 2)
  }
  if (z === 2) {
    parede(40, 280, 92, '#a3aa9c', false); r('#7f887d', 40, RUA - 92, 280, 3); r('#8f988b', 40, RUA - 62, 280, 2); r('#8f988b', 40, RUA - 34, 280, 2)
    for (let y = 0; y < 2; y++) for (let x = 50; x < 310; x += 20) if (x < 150 || x > 200) janela(x, RUA - 84 + y * 29, 12, 14)
    b('#c7ccbd', 146, RUA - 102, 62, 102); r('#a8322a', 172, RUA - 96, 8, 22); r('#a8322a', 165, RUA - 89, 22, 8); letreiro(r, 'HOSPITAL', 161, RUA - 66, '#3d5552')
    r('#1a2224', 156, RUA - 30, 42, 30); r('#3d5a5c', 158, RUA - 28, 18, 28); r('#3d5a5c', 179, RUA - 28, 17, 28); tabuas(158, RUA - 26, 38, 20); b('#8f988b', 150, RUA - 36, 54, 5)
    for (const x of [52, 226]) for (let k = x; k < x + 84; k += 14) if (a() < 0.8) janela(k, RUA - 26, 10, 13)
    muro(-4, 42, '#8b9084'); arvore(20, 66); cerca(322, 80, 34); arvore(380, 58); poste(318, true)
    const x = 236, y = RUA + 6 // ambulância
    b('#cfcab8', x, y - 25, 38, 22); b('#cfcab8', x + 38, y - 17, 15, 14); r('#1d2a2d', x + 41, y - 15, 9, 6); r('#a8322a', x, y - 12, 53, 3); r('#a8322a', x + 15, y - 22, 3, 9); r('#a8322a', x + 12, y - 19, 9, 3); r('#8a2a24', x + 30, y - 28, 6, 3); for (const k of [7, 38]) { b('#171a1a', x + k, y - 5, 9, 7); r('#59605b', x + k + 3, y - 3, 3, 3) }
  }
  if (z === 3) {
    r('#2f4654', 0, RUA - 26, LARG, 26); for (let i = 0; i < 90; i++) r(a() < 0.5 ? '#4a6675' : '#243642', n(0, 396), RUA - n(1, 25), n(3, 9), 1)
    b('#4b5a63', 226, RUA - 44, 130, 22); r('#7a3a2c', 226, RUA - 27, 130, 5); b('#b9b7a4', 316, RUA - 66, 28, 23); for (let k = 320; k < 340; k += 6) r('#1d2a2d', k, RUA - 60, 4, 4); b('#8a3a30', 326, RUA - 78, 8, 13); for (const [x, cor] of [[232, '#8a5a2c'], [258, '#3f6f73'], [284, '#74403a']]) b(cor, x, RUA - 56, 24, 12)
    lin('#8a6a2c', 60, RUA, 76, 18, 3); lin('#8a6a2c', 100, RUA, 84, 18, 3); lin('#a8843a', 30, 26, 170, 22, 3); for (let i = 0; i < 9; i++) lin('#6d5424', 66 + i * 2, RUA - i * 11 - 4, 94 - i, RUA - i * 11 - 12); lin('#1a1f1f', 150, 24, 150, 62); b('#59605b', 146, 62, 9, 5)
    container(-8, RUA, '#8a4a32'); container(6, RUA - 22, '#4a6a58'); container(48, RUA, '#3f6272'); container(168, RUA, '#8a7a3a', 56); container(176, RUA - 22, '#74403a', 46); container(352, RUA, '#4a6a58'); container(356, RUA - 22, '#8a5a2c')
    cerca(102, 64, 20); poste(246, true); for (const x of [270, 279, 274]) { b('#7a4226', x, RUA - 8 - (x === 274 ? 9 : 0), 8, 10); r('#a4532a', x, RUA - 5 - (x === 274 ? 9 : 0), 8, 1) }
  }
  if (z === 4) {
    for (let i = 0; i < LARG; i++) r('#5a5138', i, RUA - 34 - Math.round(12 * Math.sin(i / 47) + 6 * Math.sin(i / 17)), 1, 60)
    for (const [x, l] of [[10, 78], [196, 70]]) { for (let i = 0; i < 34; i++) { const k = Math.round(Math.sqrt(1 - ((i - 33) / 34) ** 2) * (l / 2)); r(i % 8 === 0 ? '#4d553a' : '#66704b', x + l / 2 - k, RUA - 34 + i, k * 2, 1) } r('#1f2419', x + l / 2 - 8, RUA - 20, 16, 20); r('#a8322a', x + 13, RUA - 18, 6, 2); r('#a8322a', x + 15, RUA - 20, 2, 6) }
    for (const x of [112, 132]) lin('#6b4f34', x, RUA, x + (x < 120 ? 4 : -4), 52, 3); lin('#54402b', 113, 104, 131, 80, 2); lin('#54402b', 133, 104, 117, 80, 2); b('#7a5c3c', 104, 42, 38, 12); r('#1f2419', 108, 32, 30, 10); b('#59605b', 102, 26, 42, 6); r('#ffe2a0', 138, 44, 4, 4)
    cerca(0, 110, 30); cerca(140, 150, 30); poste(288, true); b('#7b8687', 176, 46, 2, RUA - 46); for (let i = 0; i < 16; i++) r(i < 8 ? '#64803a' : '#4f6a30', 178 + i, 48 + Math.round(Math.sin(i / 3)), 1, 10 - (i > 12 ? 4 : 0))
    const x = 306, y = RUA + 6 // jipe
    b('#5c6643', x, y - 17, 58, 13); b('#66704b', x + 16, y - 29, 30, 12); r('#1d2a2d', x + 19, y - 27, 10, 8); r('#1d2a2d', x + 32, y - 27, 11, 8); r('#454d33', x + 30, y - 17, 1, 12); for (const k of [6, 41]) { b('#171a1a', x + k, y - 8, 12, 10); r('#59605b', x + k + 4, y - 4, 4, 3) }
    sacos(54, 44); sacos(226, 60)
  }

  // ---------- chão ----------
  const terra = z === 4
  r(terra ? '#6b6044' : '#6f7268', 0, RUA, LARG, 6); r(terra ? '#82754f' : '#8b8d7f', 0, RUA, LARG, 1); r('#31352f', 0, RUA + 6, LARG, 2)
  if (!terra) for (let x = 0; x < LARG; x += 14) r('#595c53', x, RUA + 1, 1, 5)
  const asf = terra ? '#574d37' : '#3d423f'
  r(asf, 0, RUA + 8, LARG, ALT)
  for (let i = 0; i < 900; i++) r(tom(asf, a() < 0.5 ? -9 : 9), n(0, LARG), n(RUA + 8, ALT), n(1, 3), 1)
  if (!terra) for (let x = -6; x < LARG; x += 46) { r('#a8935a', x, 151, 24, 2); for (let i = 0; i < 9; i++) r(asf, x + n(0, 23), 151 + n(0, 1), 2, 1) }
  for (let i = 0; i < 7; i++) { let x = n(0, LARG), y = n(RUA + 10, 148); for (let k = 0; k < 22; k++) { r(tom(asf, -26), x, y); x += n(0, 2); y += n(-1, 1) } } // rachaduras
  for (const [x, y, l] of [[60, 144, 40], [214, 140, 52], [330, 148, 44]]) for (let i = 0; i < 5; i++) r(i === 1 ? tom(Z.ceu[3], -18) : tom(Z.ceu[2], -6), x + Math.abs(i - 2) * 4, y + i, l - Math.abs(i - 2) * 8, 1) // poças
  for (let i = 0; i < 46; i++) { const x = n(0, LARG), y = a() < 0.7 ? RUA + 7 : n(RUA + 12, 156), h = n(2, 6); for (let k = 0; k < 3; k++) lin(['#58733f', '#3f5733', '#6f8a4a'][k], x + k * 2, y, x + k * 3 - 1, y - h + k, 1) } // mato
  for (let i = 0; i < 26; i++) r(['#b9b09a', '#7a6c48', '#8a3a30', '#59605b'][n(0, 3)], n(0, LARG), n(RUA + 2, 156), n(1, 4), n(1, 2)) // lixo
  return (prontos[z] = cv)
}

// Pátio do abrigo: céu, cidade ao longe, cerca de chapas e chão de terra. As construções entram por cima, em cena.js.
export const FUNDO_ABRIGO = 84 // linha das construções do fundo
let patio = null
export function quintal() {
  if (patio) return patio
  const [cv, c] = tela(LARG, ALT)
  const { r, lin } = pincel(c)
  let s = 977
  const a = () => (s = (s * 16807) % 2147483647) / 2147483647
  const n = (i, f) => i + Math.floor(a() * (f - i + 1))
  const Z = ZONAS[0]
  Z.ceu.forEach((cor, i) => r(cor, 0, i * 14, LARG, ALT))
  for (let x = -4; x < LARG;) { const l = n(14, 34), h = n(10, 30); r(Z.longe, x, 62 - h, l, h); for (let jx = x + 3; jx < x + l - 3; jx += 5) for (let jy = 66 - h; jy < 58; jy += 6) if (a() < 0.06) r('#c98f3f', jx, jy, 2, 2); x += l + n(0, 6) }
  // cerca de chapas, com remendos e arame em cima
  const CHAPAS = ['#5a5f58', '#62564a', '#4e5852', '#6a5a48', '#585e60']
  for (let x = 0; x < LARG; x += 12) {
    const cor = CHAPAS[n(0, 4)], topo = 52 + n(0, 5)
    r(cor, x, topo, 12, FUNDO_ABRIGO - topo)
    for (let k = x + 2; k < x + 12; k += 3) r(tom(cor, -12), k, topo + 1, 1, FUNDO_ABRIGO - topo - 1)
    r(tom(cor, 18), x, topo, 12, 1)
    if (a() < 0.3) { const y = n(topo + 4, 74); r('#7a4a2a', x + n(1, 5), y, 5, 4); r('#9a6238', x + 2, y, 2, 1) }
  }
  for (let x = 0; x < LARG; x += 2) r('#8a8f86', x, 49 + ((x >> 2) % 2), 1, 1)
  for (let x = 6; x < LARG; x += 24) r('#3e3a32', x, 46, 2, 40)
  // chão de terra batida, mais claro perto da fogueira
  r('#3a3428', 0, FUNDO_ABRIGO, LARG, ALT - FUNDO_ABRIGO)
  for (let y = FUNDO_ABRIGO; y < ALT; y++) for (let i = 0; i < 26; i++) r(a() < 0.5 ? '#433c2e' : '#2f2a20', n(0, LARG), y, n(1, 4), 1)
  for (let i = 0; i < 40; i++) r('#575040', n(0, LARG), n(FUNDO_ABRIGO + 2, ALT), 2, 1)
  lin('#4a4334', 0, 146, LARG, 140, 3) // trilha
  return (patio = cv)
}
