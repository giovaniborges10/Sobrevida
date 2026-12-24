// Cópia do banco do jogo: estrutura e dados das tabelas do jogo (sem o schema auth, onde ficam e-mails e senhas).
// Uso: npm run copia. Vai para copias/AAAA-MM-DD-HHMM/, que fica fora do git.
// Precisa do Supabase CLI com login e o projeto ligado (npx supabase login; npx supabase link).
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'

const agora = new Date()
const nome = agora.toISOString().slice(0, 16).replace('T', '-').replace(':', '')
const pasta = `copias/${nome}`
mkdirSync(pasta, { recursive: true })
const dump = (...args) => execFileSync('npx', ['supabase', 'db', 'dump', '--linked', ...args], { stdio: 'inherit', shell: process.platform === 'win32' })
dump('-f', `${pasta}/estrutura.sql`)
dump('--data-only', '-f', `${pasta}/dados.sql`)
console.log(`Cópia salva em ${pasta}. Guarde num lugar seguro: ela tem as partidas e os apelidos de todos.`)
