# SOBREVIDA

Jogo idle de navegador: um esquadrão de sobreviventes contra zumbis, saqueadores (NPCs) e outros jogadores.

**Versão do design:** v0.4 · **Código do jogo:** Fase 3, conta e save na nuvem (v0.3.0)

## Jogar

Requer [Node.js](https://nodejs.org). Na pasta do projeto:

```bash
npm install   # só na primeira vez
npm start     # abre o jogo no navegador
npm test      # testa as regras do jogo e do servidor
```

Sem conta, o progresso fica só no navegador. Com conta, fica na nuvem, e quem já jogava leva a partida junto.

## Como a nuvem funciona

O navegador joga e envia ao servidor o que o jogador fez e quando. O servidor repete a partida com o mesmo motor e a mesma sequência de sorteios, e guarda o resultado dele. O tempo jogado nunca passa do tempo do relógio do servidor, com limite de 8 horas fora.

- O que o servidor impede: adiantar o relógio, inventar sucata, itens ou níveis e acelerar o jogo
- O que ele não impede: uma partida sem conta alterada no navegador antes de ser levada para a conta. Ele só recusa valores impossíveis. Um ranking precisa marcar essas partidas
- Sem internet, a partida da conta não abre. Se a internet cair no meio do jogo, ele continua e salva quando ela voltar

**Ao mudar qualquer regra do jogo:** suba `VERSAO` em [src/partida.js](src/partida.js), rode `npm run servidor` e publique a função `jogo` (`npx supabase functions deploy jogo --project-ref aezjinrckimxhsljztzl --no-verify-jwt`). Sem isso, o servidor e o navegador discordam.

Para testar a nuvem neste computador, com o Docker aberto: `npx supabase start` e depois `npx vite --mode teste`. Nada disso toca o projeto da internet.

## Antes de divulgar

- [public/privacidade.html](public/privacidade.html) ainda tem `CONTATO_A_DEFINIR`: troque pelo contato do responsável
- Recuperar senha só funciona para membros da organização no Supabase até configurar um serviço de e-mail (SMTP próprio)
- Apagar conta é feito pela função `jogo` (`op: 'apagarConta'`); a partida sai junto com a conta

## Arquivos

- [src/motor.js](src/motor.js): combate, grupo, equipe, XP e save, sem nada de tela. Os números de equilíbrio estão no topo
- [src/itens.js](src/itens.js): tipos de arma, sorteio de itens, afixos e quem pode usar o quê
- [src/habilidades.js](src/habilidades.js): a habilidade de cada sobrevivente
- [src/partida.js](src/partida.js): registro das ações e repetição da partida
- [src/servidor.js](src/servidor.js): regras do servidor, sem banco nem rede
- [src/nuvem.js](src/nuvem.js): login e envio da partida
- [supabase/](supabase/): tabela `saves` e função `jogo`
- [src/pixel.js](src/pixel.js): sobreviventes, retratos, zumbis, ícones e molduras, tudo desenhado por código
- [src/cenario.js](src/cenario.js): cenário de cada zona
- [src/cena.js](src/cena.js): batalha, luz, chuva e efeitos
- [src/main.js](src/main.js): menus e ciclo do jogo
- [docs/conversa.md](docs/conversa.md): conversa original em que o jogo foi criado
- [docs/wiki-v0.4.html](docs/wiki-v0.4.html): cópia da Wiki v0.4
- [dados/jogo.json](dados/jogo.json): sobreviventes, pets, armas, itens, raridades e construções, extraídos da Wiki v0.4

Zonas, inimigos, NPCs, afixos, eventos do abrigo e roadmap ainda estão só na Wiki.

## Já definido

- 7 raridades e Qualidade de 0 a 100, com mínimo por raridade
- 6 funções, 25 sobreviventes e 22 pets
- 23 tipos de arma com restrição por função e 133 itens
- Abrigo com 6 recursos e 18 construções

## Ainda não está no jogo

- Slots de munição, bomba e arremesso, que dependem da Oficina
- Desgaste e conserto de armas e armaduras
- Efeito próprio de cada item do catálogo e efeito único de Lendários e Relíquias. Hoje contam o tipo, a raridade, a Qualidade, o nível e os afixos
- Afixo Silencioso, Soro de Potencial e pets

## Próximos passos

1. Configurar um serviço de e-mail para recuperar senhas
2. Fase 4: Abrigo, Oficina e pets

## Branches

`main` é a principal. Cada mudança é feita em uma branch própria.
