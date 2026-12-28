# SOBREVIDA

Jogo idle de navegador: um esquadrão de sobreviventes contra zumbis, saqueadores e outros jogadores. A equipe luta sozinha, fase por fase, mesmo com o jogo fechado. O jogador monta o time, equipa, constrói o abrigo e negocia com os outros.

**Jogar:** https://sobrevida.pages.dev

![Luta ao vivo no setor 7](docs/prints/luta.png)

## O jogo

| | |
|---|---|
| ![Escolha do primeiro sobrevivente](docs/prints/escolha.png) | ![Mapa dos setores](docs/prints/mapa.png) |
| **Começo:** escolha quem sai primeiro. A Qualidade de cada um é sorteada na hora | **Mapa:** 20 setores com 10 fases cada e um Blindado no fim |
| ![Lista de sobreviventes](docs/prints/grupo.png) | ![Mochila com itens](docs/prints/mochila.png) |
| **Equipe:** 25 sobreviventes de 6 funções, cada um com uma habilidade e talentos pela raridade | **Mochila:** armas, armaduras e acessórios com raridade, Qualidade, afixos e conjuntos |
| ![Pets da equipe e canil](docs/prints/pets.png) | ![Abrigo e construções](docs/prints/abrigo.png) |
| **Pets:** um por sobrevivente, com famílias que dão bônus extra | **Abrigo:** recursos, construções, trabalhadores e hordas que atacam o muro |
| ![Mapa de saque do estado](docs/prints/saquear.png) | ![Mercado do comerciante](docs/prints/mercado.png) |
| **Saquear:** expedições pelo mapa do estado, contra acampamentos e outros jogadores | **Mercado:** comerciante NPC e troca de recursos, itens e pets entre jogadores |
| ![Missões e presença](docs/prints/missoes.png) | ![Loja com ofertas do dia](docs/prints/loja.png) |
| **Missões:** diárias, semanais, presença e eventos com prazo | **Loja:** pacotes comprados com sucata. Não há pagamento com dinheiro de verdade |

### O que tem

- **Luta automática** com luz, chuva, zumbis especiais e chefões. A luta pode ficar num vídeo flutuante (PiP) enquanto o jogador usa outra aba
- **Sobreviventes** até o nível 99, com 7 raridades, Qualidade de 0 a 100, habilidades e talentos
- **Itens:** 23 tipos de arma, armaduras e acessórios, afixos e conjuntos de equipamento
- **Forja:** combinar 4 itens para subir de raridade e refinar até +10 com peças da Fábrica
- **Baús e pets:** pets até o nível 90, com canil e troca no Mercado
- **Abrigo:** 6 recursos, Central de Comando, produção, Enfermaria, Laboratório, Muros e Armadilhas. Moradores, pets e zumbis andam pela cena
- **Saque e PVP:** expedições num mapa do estado, contra acampamentos e abrigos de outros jogadores
- **Clãs:** chat com filtro e denúncia, doações e chefão semanal
- **Ranking** geral e semanal, com prêmio
- **Conta e nuvem:** quem joga sem conta guarda o progresso no navegador e pode levar a partida para a conta depois
- **Painel de administração** em `/admin`: números, avisos, manutenção, eventos, presentes, suspensão e moderação do chat

## Ferramentas e tecnologias

| Parte | O que usa |
|---|---|
| Jogo | JavaScript puro (módulos ES), HTML e CSS, sem framework |
| Gráficos | Canvas 2D: cenas, sprites e efeitos desenhados por código, mais a arte pintada em `public/` |
| Luta flutuante | Picture-in-Picture com `captureStream` do canvas |
| Fontes | Silkscreen (títulos em pixel) e Nunito, servidas pelo próprio site |
| Build | [Vite](https://vite.dev) 8 |
| Conta, banco e tempo real | [Supabase](https://supabase.com): Auth, Postgres com RLS e Realtime (chat do clã e contador de online), via `@supabase/supabase-js` |
| Regras no servidor | Supabase Edge Function `jogo` em [Deno](https://deno.com) e TypeScript, que repete a partida com o mesmo motor do navegador |
| Hospedagem | [Cloudflare Pages](https://pages.cloudflare.com), publicada a cada merge na `main` |
| Proteção | Cloudflare Turnstile (captcha), [Have I Been Pwned](https://haveibeenpwned.com/Passwords) (senhas vazadas), CSP e cabeçalhos de segurança, duas etapas (TOTP) no admin, limite de pedidos por minuto |
| Testes | `node --test` para as regras do motor, da partida e do servidor |
| Código | Git e GitHub, uma branch e um pull request por mudança, [Dependabot](https://docs.github.com/code-security/dependabot) para atualizar dependências |
| Desenvolvimento | Feito com [Claude Code](https://claude.com/claude-code). Os prints e os testes no navegador usam Playwright |

## Rodar no computador

Requer [Node.js](https://nodejs.org). Na pasta do projeto:

```bash
npm install       # só na primeira vez
npm start         # abre o jogo no navegador
npm test          # testa as regras do jogo e do servidor
npm run build     # gera o site em dist/
npm run servidor  # gera as regras da função jogo a partir de src/servidor.js
npm run copia     # copia o banco para copias/ (precisa do npx supabase login)
```

Para testar a nuvem neste computador, com o Docker aberto: `npx supabase start` e depois `npx vite --mode teste`. Nada disso toca o projeto da internet.

## Como a nuvem funciona

O navegador joga e envia ao servidor o que o jogador fez e quando. O servidor repete a partida com o mesmo motor e a mesma sequência de sorteios, e guarda o resultado dele. O tempo jogado nunca passa do tempo do relógio do servidor, com limite de 8 horas fora.

- O servidor impede adiantar o relógio, inventar sucata, itens ou níveis, acelerar o jogo e repetir prêmios
- Uma partida sem conta levada para a conta passa por uma conferência. Mesmo aprovada, ela fica fora do Mercado, das doações, dos saques, do chefão e do ranking semanal
- Contas com menos de 3 dias ou com a Central abaixo do nível 3 não negociam nem doam
- As tabelas não aceitam acesso direto do navegador. Tudo passa pela função `jogo`
- Sem internet, a partida da conta não abre. Se a internet cair no meio do jogo, ele continua e salva quando ela voltar

**Ao mudar qualquer regra do jogo:** suba `VERSAO` em [src/partida.js](src/partida.js), rode `npm run servidor` e publique a função `jogo` (`npx supabase functions deploy jogo --project-ref aezjinrckimxhsljztzl --no-verify-jwt`). Sem isso, o servidor e o navegador discordam.

## Arquivos

- [src/motor.js](src/motor.js): combate, grupo, equipe, XP e save, sem nada de tela. Os números de equilíbrio estão no topo
- [src/itens.js](src/itens.js): tipos de arma, sorteio de itens, afixos e quem pode usar o quê
- [src/habilidades.js](src/habilidades.js): a habilidade de cada sobrevivente
- [src/abrigo.js](src/abrigo.js), [src/pets.js](src/pets.js), [src/saque.js](src/saque.js), [src/pvp.js](src/pvp.js), [src/passe.js](src/passe.js): abrigo, pets, saque, PVP e passe
- [src/partida.js](src/partida.js): registro das ações e repetição da partida
- [src/servidor.js](src/servidor.js): regras do servidor, sem banco nem rede
- [src/nuvem.js](src/nuvem.js): login, envio da partida e tempo real
- [src/cena.js](src/cena.js), [src/cenario.js](src/cenario.js), [src/patio.js](src/patio.js), [src/pixel.js](src/pixel.js): luta, cenários, cena do abrigo e desenhos por código
- [src/main.js](src/main.js): menus e ciclo do jogo
- [src/admin.js](src/admin.js) e [admin.html](admin.html): painel de administração
- [supabase/migrations/](supabase/migrations/): tabelas e funções do banco
- [supabase/functions/jogo/](supabase/functions/jogo/): a função que guarda as partidas
- [public/](public/): arte, ícones, fontes, cabeçalhos do site e política de privacidade
- [dados/jogo.json](dados/jogo.json): sobreviventes, pets, armas, itens, raridades e construções, extraídos da Wiki v0.4
- [docs/](docs/): conversa original em que o jogo foi criado, cópia da Wiki v0.4 e os prints deste README

## Ainda não está no jogo

- Slots de munição, bomba e arremesso
- Desgaste e conserto de armas e armaduras
- Efeito próprio de cada item do catálogo e efeito único de Lendários e Relíquias
- Pagamento com dinheiro de verdade na Loja

## Branches

`main` é a principal. Cada mudança é feita em uma branch própria e entra por pull request.
