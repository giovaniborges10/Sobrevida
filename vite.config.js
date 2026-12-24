import { defineConfig } from 'vite'

// Duas páginas: o jogo e o painel da administração (/admin).
export default defineConfig({
  build: { rolldownOptions: { input: { main: 'index.html', admin: 'admin.html' } } },
})
