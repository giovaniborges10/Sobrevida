Vamos conversar, estou querendo criar um jogo idle de navegador com a temática de um time de sobrevivente ou um sobrevivente x zombies x outros platers x NPCs. Como poderiamos criar?

Inspiração no print anexado

Dá pra fazer, e o Valor Idle é uma boa referência de estrutura. O tema de sobrevivência com zumbis também ajuda, porque já dá motivo pra base, coleta, saques e conflito entre jogadores.

Conceito (sugestão): você comanda um grupo de sobreviventes numa cidade tomada. O grupo explora setores sozinho (a parte idle), junta sucata, comida e remédios, melhora o abrigo e enfrenta hordas, saqueadores (NPCs) e outros jogadores.

Loop principal

O esquadrão de 5 sobreviventes avança sozinho por zonas (Setor 1-1, 1-2…) e luta contra zumbis.
Ganha XP, recursos e itens, inclusive enquanto você está offline.
Você usa isso pra subir de nível, equipar e montar o abrigo.
Com mais poder, abre zonas mais difíceis.
Equivalências com o print

Heróis → Sobreviventes com classes: médico (cura), atirador, tanque com escudo de porta de carro, batedor, engenheiro (armadilhas).
Forja → Oficina: armas improvisadas com sucata (taco com prego, besta, lança-chamas).
Masmorras → Incursões: hospital, shopping, base militar.
World Boss → Mutante gigante: todo mundo do servidor bate no mesmo chefe.
Torre → Arranha-céu infestado: subir andar por andar.
PvP → Saques entre abrigos: atacar a base de outro jogador e defender a sua.
Pets → Cães de sobrevivência.
Guild → Facção/Comunidade.
Novidade sua: um Abrigo que funciona como base, com horta, enfermaria e muros, e que gera recursos passivos. Isso diferencia seu jogo do Valor Idle.
Tecnologia (caminho simples)

Frontend: Phaser 3 ou PixiJS pra cena de batalha em pixel art, e React pros menus.
Backend: Supabase (login, banco de dados, ranking), que você já tem conectado aqui, ou Node.js com Postgres.
Regra de ouro dos idle online: quem calcula o progresso, principalmente o offline, é o servidor. Senão o pessoal trapaceia no PvP.
Arte: pacotes de pixel art gratuitos ou pagos (itch.io) pra começar. Não use nada do Valor Idle, só a ideia da estrutura.
Ordem de construção (MVP)

Batalha automática com 1 sobrevivente contra zumbis, mais XP e níveis.
Equipe de 5, classes e equipamentos.
Progresso offline e salvamento na nuvem.
Abrigo e oficina.
Só depois: PvP, guildas, world boss e loja.
O maior erro em jogo idle é começar pelo PvP e pela loja. Se o loop básico de “ver os números subindo” não for gostoso, o resto não segura ninguém.

Quer que eu monte agora um protótipo jogável no navegador (equipe de sobreviventes lutando sozinha contra ondas de zumbis, com XP e upgrades) pra você testar a sensação? Ou prefere definir primeiro o nome, as classes e a história?

Vamos continuar a montar o jogo, vai salvando como um portifólio em PDF e fazendo uma Wiki do jogo.

Heróis categorizados em tanka, algo criativo ou como comum, incomum, raro.. como se fosse os ramos de itens do world of Warcraft..

Pets: cachorros, gatos, pássaros, robôs...

Vou montar a base do jogo (raridades, funções, sobreviventes e pets) num único arquivo de dados. A partir dele gero o portfólio em PDF e a Wiki, assim cada atualização sai igual nos dois.

Agora vou conferir a Wiki antes de publicar.

Fiz a Wiki do SOBREVIDA, com filtros de sobreviventes por função e raridade, e o portfólio em PDF (8 páginas). Os dois saem do mesmo arquivo de dados, então a cada mudança atualizo a Wiki e gero uma versão nova do PDF (v0.2, v0.3…), registrada no changelog.

O que foi definido:

Nome provisório: SOBREVIDA. Dá pra trocar quando quiser.
Raridades no estilo dos itens do WoW, cada uma com um título do mundo do jogo: Sucata (cinza, só para itens), Comum “Andarilho”, Incomum “Calejado”, Raro “Veterano”, Épico “Elite”, Lendário “Mito do Apocalipse” e Relíquia “Paciente Zero” (dourado). As Relíquias são os imunes ao vírus.
Funções: Muralha (tanque), Médico de Campo, Atirador, Retalhador (corpo a corpo), Engenheiro (torretas) e Batedor (loot e crítico).
20 sobreviventes. Alguns exemplos: Dona Cida, a merendeira que usa a panela de pressão como escudo; o Tatu, de armadura de pneus; e a Aurora, imune.
21 pets em 5 famílias:
Cães: combate, como o Caramelo.
Gatos: sorte e crítico, como o Lázaro, que revive um sobrevivente uma vez por fase.
Pássaros: XP e loot, como a arara-azul Celeste.
Robôs: abrigo e ganhos offline, como a IA ÍRIS.
Exóticos: acrescentei esta família. O destaque é a Cobaia 47, um rato de laboratório imune.
Bônus de família: três pets da mesma família equipados juntos ativam um bônus extra.
Todos os nomes e números são uma primeira proposta. Quer começar ajustando os personagens (trocar, adicionar ou mudar habilidades) ou partir para o próximo sistema, como o Abrigo ou os itens da Oficina?

Wiki SOBREVIDA

data.json
Código
build.py
Código
SOBREVIDA Portfolio v0.1.pdf
Documento
Os status dos heróis e pets, todos aleatórios e com nível de qualidade do personagem, algo como de 0 a 100, além da raridade.

Os itens que os personagens vão utilizar não são padrões, todos os personagens podem utilizar diversas armas diferentes. Mas cada classe só pode equipar determinadas armas.

Vou adicionar atributos aleatórios com uma Qualidade de 0 a 100, separada da raridade, e um sistema de armas por tipo com restrição por função. Depois atualizo a Wiki e gero o portfólio v0.2.

Atualizei a Wiki para a v0.2 e gerei o portfólio “SOBREVIDA Portfolio v0.2.pdf”, agora com 10 páginas. Na Wiki entrou um simulador de recrutamento que já sorteia personagens com essas regras, pra você sentir como fica na prática.

Qualidade, de 0 a 100, separada da raridade

Todo sobrevivente, pet e item nasce com uma Qualidade sorteada. Ela cai em faixas: Ferido, Cansado, Firme, Forte, Excepcional e Perfeito (95 a 100, com 1% de chance).
6 atributos: Vida, Ataque, Defesa, Velocidade, Crítico e Resistência à infecção. Cada um é sorteado perto da Qualidade, até 15 pontos para cima ou para baixo, então dois Bentos nunca saem iguais.
Efeito no poder: a nota faz o atributo valer de 70% a 130% do valor base. Por isso um Comum Perfeito pode render mais que um Raro Ferido.
Pets: a Qualidade aumenta o bônus principal, e cada um sorteia também 1 bônus secundário aleatório.
Armas por tipo, com restrição por função

11 tipos de arma, entre eles Escudos, Impacto, Lâminas, Motorizadas, Pistolas, Rifles, Arcos e Ferramentas. Uma tabela mostra quais funções usam cada tipo: Pistolas servem a quatro funções, e Escudos só à Muralha.
4 slots: arma principal, secundária, proteção (leve, média ou pesada, conforme a função) e acessório.
Toda arma também é sorteada: raridade, Qualidade e afixos, de 0 no Comum até 4 mais um efeito único no Lendário. As armas também gastam com o uso e a Oficina conserta.
Arma inicial: a arma que aparecia em cada herói agora é só aquela com que ele chega ao abrigo.
Um ponto pra você decidir: hoje a raridade e a Qualidade são independentes. Quer que heróis de raridade mais alta tenham uma Qualidade mínima garantida (por exemplo, Lendário nunca abaixo de 30)? Isso evita a frustração de tirar um Lendário Ferido.

SOBREVIDA Portfolio v0.2.pdf
Documento
Sim, uma qualidade mínima de acordo com a raridade dele.

Os nomes dos itens, busque inspiração em nomes reais e fictícios.

Os nomes dos personagens busque tbm inspiração em nomes de personagens de filmes de sobrevivência e de jogos de sobrevivência zumbie.

Qualifique os itens como: arma, armaduras para o peito, botas, armaduras para cabeça, acessorios. Além de munições, bombas earmas de arremesso .

Aumente a quantidade de tipos de armas,

Vou aplicar a Qualidade mínima por raridade e renomear os sobreviventes como homenagens a personagens de filmes e jogos de zumbi. Também vou ampliar as armas e montar um catálogo de itens por categoria. Depois atualizo a Wiki e gero o portfólio v0.3.

Atualizei a Wiki para a v0.3 e gerei o “SOBREVIDA Portfolio v0.3.pdf”, agora com 15 páginas.

Qualidade mínima por raridade: Comum 0, Incomum 10, Raro 20, Épico 35, Lendário 50 e Relíquia 65. O sorteio fica entre o mínimo e 100, então nota alta continua rara, mas um Lendário nunca sai Ferido. A regra vale para heróis, pets e itens, e o simulador da Wiki já sorteia assim.

25 sobreviventes, com nomes que homenageiam personagens sem copiá-los:

Dario Dias (Daryl), Micaela (Michonne) e Glênio (Glenn), de The Walking Dead
Elis, a imune (Ellie, de The Last of Us)
Tocantins (Tallahassee, de Zumbilândia), Cinza com a motosserra (Ash, de Evil Dead) e Erre, o zumbi que voltou a sentir (R, de Meu Namorado é um Zumbi)
Chico, Zoé, Luís, Treinador e Elinho, inspirados nos personagens de Left 4 Dead
Cada card mostra em quem o personagem foi inspirado.

Itens:

23 tipos de arma. Entre os novos estão Machados, Hastes, Submetralhadoras, Fuzis, Lança-chamas, Elétricas e Improvisadas (qualquer função usa, como guitarra e frigideira).
Slots: Arma, Cabeça, Peito, Botas, 2 Acessórios, Munição, Bomba e Arremesso. Cabeça, peito e botas têm peso leve, médio ou pesado, liberado conforme a função.
Catálogo com 133 itens, misturando nomes reais e homenagens: Taco Lurdinha (com arame farpado), Pump Boomstick, Pé de Cabra Física Teórica, Bomba Bip, Chinelo de Dedo, Pedra Portuguesa…
Por que homenagens e não os nomes originais: usar nomes de personagens, marcas de armas ou nomes registrados num jogo publicado pode dar problema legal. Por isso tudo é homenagem ou versão alterada, como Kalash 47 e Águia do Deserto. Se algum nome ficou próximo demais do original, me avise que eu troco.

O que fazemos agora: o Abrigo (construções e produção passiva) ou a Oficina (fabricação, conserto e desmontagem dos itens)?

SOBREVIDA Portfolio v0.3.pdf
Documento
Podemos seguir com abrigo.

Só um adendo, nos nomes dos gatos, altere para: Fumaça (imagem de gato cinza), Faísca (imagem de gato laranja), Pipoca( imagem de gato branco), Milo ( imagem de gato laranja clarinho) e Luna ( img de gato meu o branco e meio cinza).

Nós dog: Niko ( cão branco e preto macho Shitzu), Julie ( cão branco e preta fêmea Shitzu), Neguinho ( cão preto vira lata), Mila ( pastor alemão amarela e preta) e timão ( cão branco Fox paulistinha)

Vou trocar os nomes de gatos e cães pelos seus e depois desenhar o Abrigo completo: recursos, construções, trabalhadores, eventos e uma calculadora de evolução na Wiki.

Atualizei a Wiki para a v0.4 e gerei o “SOBREVIDA Portfolio v0.4.pdf”, agora com 17 páginas.

Cães e gatos com os novos nomes

A cor e a raça que você descreveu ficaram registradas em cada pet, para servir de guia quando formos desenhar os sprites. As raridades fui eu que escolhi, então dá pra trocar qualquer uma:

Cães: Neguinho (Comum), Julie (Incomum), Mila (Raro, fareja emboscadas), Niko (Épico, “Cão-Leão”) e Timão (Lendário, o Fox Paulistinha que deixa a equipe sempre em alerta).
Bônus de casal: Niko e Julie juntos na equipe dão +5% de ataque.
Gatos: Fumaça (Comum), Faísca (Incomum), Pipoca (Raro), Milo (Épico) e Luna (Lendária, com a habilidade Sete Vidas).
Abrigo

6 recursos: Comida, Água, Sucata, Combustível, Energia e Remédios. Cada sobrevivente consome comida e água.
18 construções, liberadas conforme o nível da Central de Comando: Horta, Cisterna, Ferro-velho, Enfermaria, Gerador, Muros, Torre de Vigia, Canil e Gatil, Laboratório e outras.
Trabalhadores: sobreviventes fora da equipe de combate trabalham nas construções e aumentam a produção conforme a Qualidade. Se a função combina com a construção, o bônus dobra. Assim os heróis repetidos ou fracos continuam úteis.
Moral: com comida e água em dia, a produção ganha +10%. Na falta delas, a produção cai e os sobreviventes ficam mais fracos.
Eventos: Horda Noturna a cada 6 h, saques de outros jogadores (com escudo de 8 h depois), pedágio dos Corvos, caravanas de refugiados e visitas do Seu Jorge.
Calculadora na Wiki: você escolhe a construção, o nível e o trabalhador e vê o custo, o tempo e a produção.
Próximo passo: a Oficina, que fabrica, conserta e desmonta itens e se liga direto ao catálogo e ao Abrigo? Ou prefere ajustar os números do Abrigo antes?

SOBREVIDA Portfolio v0.4.pdf
Documento
Conversa movida para este projeto
/desktop

O comando /desktop só funciona no Claude Code do terminal, então aqui ele não faz nada. Esta conversa já está salva neste projeto, e você pode abrir o projeto direto no app Claude para desktop, que ele aparece igual, com a Wiki e os PDFs v0.1 a v0.4 na Biblioteca.

Quando quiser continuar, é só dizer se seguimos para a Oficina (fabricar, consertar e desmontar itens) ou se prefere ajustar os números do Abrigo antes.
