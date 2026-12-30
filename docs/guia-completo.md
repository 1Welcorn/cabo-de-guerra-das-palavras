# Jogo do Cabo de Guerra

Jogo educacional em **tela dividida** para a sala de aula: o professor informa o **tema da atividade** (o cenário da aula) e o **conteúdo principal** (o que os alunos devem aprender), a IA busca fontes e monta as perguntas, e os alunos aprendem brincando de cabo de guerra — Time Azul contra Time Vermelho, na mesma tela/lousa.

Não precisa instalar nada para os alunos: é só abrir o link público do deploy na Vercel no computador ligado à lousa/projetor. E, depois de abrir uma vez com internet, o jogo também funciona **offline**, com bancos de perguntas prontos ou baixados do seu Google Sheets (veja “Jogar sem internet” abaixo).

## Como jogar

1. Na tela inicial, o professor escreve o **tema da atividade** e o **conteúdo principal** (veja a diferença logo abaixo), escolhe turma/faixa etária, **dificuldade (pode mesclar os níveis — veja abaixo)**, número de perguntas, tempo por rodada e os nomes dos times. As ideias rápidas preenchem o tema sem apagar o conteúdo.
2. Ao clicar em **“Gerar partida com IA”**, o servidor busca fontes sobre o tema e o conteúdo (se houver chave de busca configurada — veja abaixo) e gera as perguntas no nível da turma. **A partida não começa sozinha:** abre a tela de **mediação do professor** (veja logo abaixo).
3. Na mediação, aprove as questões boas e clique em **“Aprovar e iniciar o jogo”** — só então a partida começa, com exatamente as questões aprovadas/editadas, na ordem revisada.

### Perfis pessoais de professor (sem login ou com login)

A atividade é **personal**: cada professor tem seu espaço próprio. No topo da tela aparece o perfil ativo (“Olá, Prof. … · Trocar”); tocando nele abre a tela **“Quem está usando?”**, onde dá para criar, editar, excluir e trocar de perfil.

- **Perfil local, sem login (funciona já):** nome, cor/avatar e PIN opcional de 4 dígitos. **Tudo o que é pessoal fica isolado por perfil neste aparelho/navegador**: questões mediadas e bancos (IA, arquivo enviado e Sheets), planilhas conectadas + planilha padrão + sincronização, rascunho de tema/conteúdo/escolhas, mediação em andamento e preferência de som. Os bancos prontos/demo são comuns a todos. Trocar de perfil recarrega a experiência daquele professor sem misturar nada; durante partida/mediação a troca fica bloqueada, e a sincronização automática só roda para o perfil ativo.
- **Migração sem perda:** quem já usava o jogo sem perfis não perde nada — na primeira abertura desta versão, os dados existentes viram o primeiro perfil (“Meu perfil”), e o jogo convida a dar o nome do professor sem bloquear o uso.
- **PIN:** trava de conveniência neste aparelho (para a turma ou outro professor não abrir seu espaço sem querer), **não é segurança forte** contra quem tem acesso ao navegador. O PIN nunca é guardado em texto puro (só hash com sal) e **não há recuperação** se esquecer — por isso é opcional. Com o perfil travado, nada do espaço pessoal é lido, exibido ou sincronizado até abrir com o PIN ou trocar de perfil.
- **Excluir perfil** pede confirmação forte (confirmar + digitar o nome) e apaga **só** os dados daquele perfil; os outros perfis e os bancos prontos ficam intactos.
- **Com login (porta preparada, ainda não ativa):** o desenho é híbrido — o perfil local funciona sem conta, e quando o dono do site conectar um serviço de contas, o professor poderá **entrar com Google ou e-mail** para o mesmo espaço pessoal acompanhar entre computadores, mantendo a cópia offline. Cada perfil já tem id estável, campo de vínculo de conta (`accountId`, nulo por enquanto) e dados serializáveis por perfil, prontos para essa sincronização. **Hoje não há login simulado nem pedido de senha**: ativar contas exige o dono do deploy configurar um serviço de autenticação + banco de dados na nuvem (ex.: Firebase/Supabase) com as chaves correspondentes na Vercel — é uma etapa de infraestrutura, não só de interface. Até lá, o espaço pessoal de cada professor vive no aparelho em que ele usa o jogo (e a planilha do Google Sheets continua sendo o caminho para levar questões entre computadores).

### Mediação do professor (revisar antes de jogar)

Depois de gerar, o jogo mostra **todas as questões na ordem progressiva**, com enunciado, alternativas (a correta marcada), explicação e o tipo de prática de cada uma. A partida ainda não começou — os alunos não veem nada. O professor pode:

- **Editar** enunciado, textos das alternativas e explicação; **trocar qual alternativa é a correta**; **trocar o nível (Fácil/Média/Difícil) de cada questão** — cada cartão mostra o selo do nível e o resumo da mistura aprovada; adicionar/remover alternativa (2 a 4); **excluir** uma questão (com restaurar).
- **Aprovar questão a questão** ou **“Aprovar todas as válidas”**. Aprovar exige enunciado preenchido, alternativas preenchidas e distintas e correta marcada; editar uma questão já aprovada desaprova ela até aprovar de novo. É preciso **pelo menos 4 aprovadas** para jogar/salvar — questões não aprovadas ou excluídas ficam de fora.
- **“Aprovar e iniciar o jogo”** começa a partida com as aprovadas; **“Salvar aprovadas sem jogar”** guarda no banco offline para depois (o rodapé da revisão mostra quantas aprovadas há/quantas faltam para o mínimo de 4, confirma “Salvo ✓” junto aos botões e avisa se a seleção mudar depois de salvar); **“Descartar e voltar”** apaga a revisão (com confirmação). As aprovadas salvas aparecem no banco offline com origem “Gerado com IA”, na ordem revisada, para rejogar sem chamar a IA.
- A revisão em andamento fica **guardada neste aparelho**: recarregar a página ou fechar a aba reabre a mediação de onde parou, sem gerar de novo nem gastar cota.

**Levar as aprovadas para a planilha vigente:** na própria tela de mediação, o painel “Levar as aprovadas para a planilha vigente” oferece:

- **“Copiar linhas para a planilha”** — copia as questões aprovadas como linhas nas colunas do modelo (Banco/Tema/Turma/Dificuldade/Pergunta/Tipo/Alternativas/Resposta/Explicação) para **colar na primeira linha vazia da aba Perguntas** da sua planilha (Ctrl+V). Se houver planilha padrão conectada, a coluna Banco já usa o nome do banco dela, para as linhas entrarem no banco vigente; na próxima sincronização automática, elas voltam para o jogo como parte desse banco.
- **“Baixar aprovadas (.xlsx)”** — o mesmo conteúdo em planilha formatada, para importar ou colar a partir do arquivo.
- **“Abrir planilha padrão”** (quando há planilha conectada) para colar sem caçar o link.
- **“Adicionar ao banco atual”** — mescla as aprovadas num banco local editável deste aparelho (arquivo enviado ou planilha não conectada), sem duplicar enunciados idênticos e respeitando o limite de 200 perguntas por banco. Isso muda só a cópia local.

**Limite honesto de escrita no Google Sheets:** o jogo lê a planilha pelo link compartilhado (“qualquer pessoa com o link”, Leitor), **sem login no Google** — por isso ele **não escreve direto** na planilha. Escrever direto exigiria o professor autorizar o acesso à conta Google (OAuth) num projeto Google Cloud próprio; o caminho entregue é colar as linhas copiadas (um Ctrl+V), sem pedir senha de ninguém.

### Dificuldade mesclável (Fácil + Média + Difícil)

Na configuração da partida, a dificuldade são **três chips marcáveis — Fácil, Média e Difícil** — em qualquer combinação: só fáceis, **fáceis e médias**, os **três níveis ao mesmo tempo**, ou qualquer outra mistura (pelo menos um nível sempre marcado; tentar desmarcar o último mantém a marcação e avisa no local). A linha abaixo dos chips mostra na hora a mistura resultante para a quantidade escolhida — ex.: 12 perguntas com Fácil+Média = **6 fáceis + 6 médias**; 10 perguntas nos três níveis = **4 fáceis + 3 médias + 3 difíceis** (quantidades equilibradas, resto para os níveis mais fáceis). A escolha fica salva no perfil do professor.

- **Com IA:** a geração pede as quantidades exatas de cada nível marcado. O nível muda a **demanda cognitiva, os distratores e a autonomia** exigida para a turma — não é só texto mais longo: fácil é reconhecimento/compreensão direta com pistas generosas; média pede relacionar pistas e comparar alternativas plausíveis; difícil pede inferência/transferência com distratores fortes, mas justa. A partida **começa mais leve e endurece aos poucos**, sem blocos rígidos, convivendo com a arquitetura pedagógica (35/25/15/15/10). Cada questão carrega seu nível; o controle de qualidade confere a mistura e o reparo único corrige se ela fugir muito do pedido. Na mediação, cada questão mostra o selo do nível e o professor pode trocar o nível dela (volta a precisar aprovar, como editar).
- **Banco offline/demo/planilha:** ao jogar, a partida é montada respeitando os níveis marcados, usando o nível de cada pergunta (na planilha, a coluna **Dificuldade** de cada linha; bancos antigos sem nível por pergunta herdam o nível do banco), com distribuição equilibrada e progressão leve→difícil. Se o banco não tiver perguntas suficientes nos níveis marcados, o jogo **avisa na tela quantas há** e só completa com os demais níveis deixando isso explícito — nunca em silêncio. Os bancos prontos já têm níveis por pergunta, então a mistura funciona na demonstração. A lista de bancos mostra quantas perguntas há de cada nível.
- **Justiça entre times:** no modo perguntas diferentes, o pareamento prefere **o mesmo nível** nos dois lados. O cabeçalho da partida e a revisão final mostram a mistura (ex.: “Dificuldade: Fácil + Média”), e a revanche mantém a mesma mistura.

### Tema x conteúdo principal

- **Tema da atividade** = o universo/contexto significativo da lição. Ex.: **Sistema Solar**.
- **Conteúdo principal** = o conhecimento ou habilidade a desenvolver. Ex.: **Present Perfect**.

Com **Sistema Solar + Present Perfect**, planetas, astronautas e missões espaciais são o cenário por meio do qual o estudante tem contato com o Present Perfect. Não vira um quiz de fatos sobre o Sistema Solar com o conteúdo só enfeitando, nem uma lista de lacunas gramaticais idênticas (“has discovered” x “have discovered”).

Dá para preencher de três jeitos:

- **Os dois** (tema + conteúdo): o conteúdo é o alvo; o tema é o cenário.
- **Só o tema**: a compreensão do tema vira o alvo, com a mesma diversidade metodológica.
- **Só o conteúdo**: o conteúdo é praticado em contextos variados e adequados à turma, sem um cenário fixo.

O título da partida e do banco salvo combina os dois (ex.: **“Sistema Solar — Present Perfect”**), e o tema e o conteúdo digitados ficam guardados como rascunho neste aparelho.

### Arquitetura pedagógica da geração com IA

**Princípio norteador: o estudante não deve precisar saber tudo para jogar; ele também deve ter a oportunidade de aprender jogando.** A partida é um ambiente gamificado de aprendizagem, prática, assimilação, consolidação e avaliação formativa — não apenas uma avaliação gamificada.

Internamente, a geração é orientada por assimilação contextualizada: Focus on Form (foco na forma em contextos significativos), Input Flood (exposição recorrente ao conteúdo), Structured Input (associação forma-significado), aprendizagem implícita e indutiva, abordagem comunicativa, aprendizagem contextualizada e avaliação formativa. Essa terminologia orienta a IA; ela não aparece como conteúdo para os estudantes durante a partida.

**Distribuição metodológica intencional** (referência flexível, adaptável à disciplina, ao conteúdo, ao nível e à quantidade de perguntas):

| Categoria interna | Proporção | Em 10 perguntas | Em 20 perguntas |
| --- | ---: | ---: | ---: |
| Compreensão contextualizada | 35% | 4 | 7 |
| Associação forma-significado-função | 25% | 3 | 5 |
| Aplicação em situações comunicativas | 15% | 1 | 3 |
| Identificação, inferência e descoberta de padrões | 15% | 1 | 3 |
| Verificação explícita do conteúdo/regras | 10% | 1 | 2 |

Em outras quantidades, o servidor converte as proporções em contagens concretas (por exemplo, 4 perguntas viram 1/1/1/1/0 e 12 viram 4/3/2/2/1). A verificação explícita é sempre a menor parte e, mesmo com adaptação, não deve passar de cerca de 20% da partida.

Exemplos de diversidade para **Sistema Solar + Present Perfect** (referências metodológicas, não modelos repetidos mecanicamente):

- **Compreensão contextualizada:** “*Scientists have discovered many exoplanets, but they haven't found evidence of life on these planets yet.* What haven't scientists found yet?” — o aluno compreende o texto enquanto é exposto naturalmente ao Present Perfect.
- **Forma-significado-função:** “An astronaut says: *‘I have visited the Moon, but I haven't visited Mars yet.’* Which statement correctly describes the astronaut's experiences?” — as alternativas também usam a estrutura trabalhada.
- **Descoberta de padrões:** comparar frases contextualizadas no Present Perfect e identificar semelhanças, funções ou relações de significado.
- **Verificação explícita:** “*Scientists _____ a new planet.*” — identificar a estrutura adequada, como consolidação minoritária.

A aprendizagem é planejada para acontecer **em toda a questão**: enunciados, mini-textos, diálogos, situações-problema, alternativas, explicações e exemplos complementares carregam o conteúdo intencionalmente. Os distratores partem de erros frequentes e interpretações equivocadas reais, evitando ambiguidade, respostas previsíveis e opções evidentemente absurdas. Questões de compreensão não usam o conteúdo apenas como decoração.

**Progressão cognitiva:** as perguntas são organizadas em complexidade crescente — familiarização/exposição, reconhecimento, compreensão, associação/interpretação, inferência e descoberta de padrões, aplicação, consolidação e transferência para novos contextos. Quem sabe pouco aprende durante a experiência, e cada questão tem suporte contextual para funcionar sozinha. A ordem progressiva é respeitada na partida gerada e ao rejogar o banco salvo de IA (as alternativas continuam embaralhadas por lado); bancos prontos, de planilha ou de arquivo continuam embaralhando as perguntas como antes.

**Feedback como intervenção pedagógica:** a explicação de cada questão é breve e acessível — por padrão ela aparece na **revisão final** (e na mediação), para não travar o ritmo dinâmico da partida; o professor pode ligá-la entre rodadas na configuração. Ela diz por que a resposta está certa, esclarece o equívoco mais provável, reforça o conteúdo ligando forma, significado e contexto e pode acrescentar um pequeno conhecimento — sem travar o ritmo do jogo.

**Generalização entre disciplinas:** a mesma arquitetura vale para Matemática, Ciências, História, Geografia, Língua Portuguesa, Educação Digital, Robótica e demais componentes. A IA deve adaptar as estratégias à natureza do conhecimento (relações e resolução de problemas; observação e evidências; fontes, tempo e espaço; leitura e sentido; lógica e depuração etc.) e distinguir memorização, compreensão, interpretação, raciocínio, aplicação e resolução de problemas, em vez de só trocar palavras em modelos fixos.

**Controle de qualidade antes da partida:** cada questão gerada recebe uma categoria pedagógica interna, e o servidor confere o conjunto: quantidade entregue, perguntas repetidas ou quase idênticas, alternativas duplicadas/problemáticas, explicações ausentes ou fracas, posição previsível da resposta certa e diversidade metodológica perto do alvo (compreensão presente, verificação explícita sem dominar). Se houver problema objetivo importante, o servidor pede **uma única rodada de reparo** ao mesmo provedor, enviando as perguntas e os problemas detectados; o conjunto reparado só substitui o original se melhorar, e se o reparo falhar a partida original válida é entregue. Isso significa custo potencial de uma segunda chamada ao modelo apenas quando a primeira versão reprova — partidas bem geradas custam uma chamada só. Na revisão final, o professor vê discretamente o “tipo de prática” de cada pergunta gerada por IA; durante a partida, nada disso aparece para os estudantes.

**Limitações honestas:** esse controle é estrutural/pedagógico, somado à autorrevisão pedida ao modelo no prompt — não é uma verificação factual perfeita. Correção conceitual, factual e linguística continua podendo escapar, por isso a **mediação do professor** antes da partida é o momento de conferir cada questão (editar, excluir ou desaprovar o que escapar) — e, durante o jogo, pular/encerrar se algo sair estranho. Com chave de busca configurada, as fontes exibidas são as reais da busca; sem ela, nenhuma fonte é inventada. Partidas salvas antigas e bancos de planilha/upload, que não têm categoria pedagógica, continuam abrindo e jogando normalmente.

3. Divida a turma em dois times, em filas dos dois lados da lousa. Um aluno de cada time vem à frente por rodada.
4. Na configuração, o professor escolhe **como as perguntas aparecem** (a escolha fica salva no perfil dele e vale para IA mediada, banco offline, demonstração e revanche):
   - **Perguntas diferentes por time** (padrão): cada lado responde à **sua própria questão** ao mesmo tempo, em dois cards — ninguém cola e a turma vê o dobro de perguntas por partida. As questões são **pareadas por equivalência**: mesma categoria pedagógica e mesmo tipo (múltipla escolha/verdadeiro-falso) quando possível, tamanho de enunciado parecido e vizinhança na ordem aprovada, para a progressão cognitiva continuar valendo. Cada rodada consome **2 perguntas** (ex.: 10 perguntas = 5 rodadas; 13 aprovadas = 6 pares + 1 rodada final com comando unificado, sem inventar nem repetir questão). A tela de configuração e o rodapé da mediação dizem quantas rodadas o conjunto rende. Com a explicação entre rodadas ligada (ver abaixo), a faixa mostra **as duas perguntas, as duas respostas certas e as duas explicações**, indicando qual time acertou — a turma toda aprende com o par.
   - **Mesma pergunta para os dois times**: **um comando único, grande e central**, sem duplicar o enunciado; abaixo, cada painel mostra só as alternativas do seu time (2×2, ou verdadeiro/falso lado a lado), **embaralhadas em ordem diferente** por lado. Cada rodada consome 1 pergunta. Bom para revisão coletiva e enunciados longos (diálogos, mini-textos).
5. Quem acertar primeiro **puxa a corda** para o seu lado, pontua e encerra a rodada. Quem errar fica **travado por 3 segundos** só naquele lado — o outro time continua jogando. Se o tempo acabar sem acerto, ninguém puxa. **Pular** consome a rodada inteira (o par, no modo diferentes).
6. Dinâmicas extras:
   - **Pergunta dourada** a cada 5 rodadas, valendo puxada dupla (e pontos em dobro);
   - **Sequência de 3 acertos** do mesmo time dá uma puxada extra;
   - mistura de **múltipla escolha** e **verdadeiro ou falso**;
   - **explicação entre rodadas desligada por padrão** (jogo dinâmico): ao fim da rodada aparece só quem acertou/puxou, com ✓/✕ nas alternativas e a animação da arena, e a **próxima rodada entra sozinha em ~2 segundos** (pausar congela essa contagem). Na configuração, o professor pode **ligar** a explicação entre rodadas — aí a faixa aparece a cada rodada e o jogo só continua no clique em “Próxima rodada”, com a arena encolhendo para as alternativas continuarem legíveis. A escolha fica salva no perfil. As explicações **nunca são apagadas**: continuam na mediação, na revisão final e no banco/planilha.
### Arena do cabo de guerra (visual cartoon 2.5D)

A faixa da arena entre o placar e os painéis é uma cena esportiva em camadas — céu, arquibancada com torcida estilizada, gramado listrado com marcações, linha central tracejada, referências de progresso e bandeirinhas nas metas — com **seis personagens originais articulados** (três por time, com cabelos, tons de pele, alturas e expressões próprios; uniformes azul/vermelho com número e tênis) segurando uma **corda trançada com lenço amarelo no centro**. A arena ocupa cerca de **24% da altura da tela** no projetor/desktop (personagens legíveis do fundo da sala), ~18% em notebook baixo e encolhe quando a explicação abre, quando o texto é longo ou no celular, para a leitura da pergunta continuar mandando.

Os estados de animação seguem os eventos que o jogo já tinha, **sem mudar regra, placar ou pontuação**: espera com respiração suave e quase parada durante a leitura; ao acertar, o time puxa com antecipação e esforço (poeira nos pés) enquanto o adversário escorrega e perde terreno; empate mostra tensão equilibrada; perto da vitória aparecem expressões intensas, gotas de suor e a torcida reage; errar faz o time tropeçar um instante. A posição real da corda manda em corda, lenço e equipes ao mesmo tempo — as mãos nunca descolam, e o lenço viajando entre as marcas do gramado mostra quem está vencendo e quanto falta para a meta. Tudo é SVG/CSS em texto, sem biblioteca nova e sem arquivo de imagem, funciona offline, pausa junto com o jogo e respeita `prefers-reduced-motion`.

**Bonecos vivos (v29):** os seis personagens ganharam definição de projetor — contornos firmes, sombreamento cel-shading (luz/sombra em rosto, braços, uniforme e pernas), sobrancelhas, olhos com brilho, bochechas, mechas de cabelo, gola/manga/faixa do uniforme, número com contorno, shorts, meias, tênis com sola e cadarço e dedos segurando a corda. O movimento tem peso: antecipação, puxada com overshoot e assentamento, cabeça atrasada em relação ao tronco, braços e pernas em fases diferentes, pés plantados com microdeslizamento e poeira variada, respiração dessincronizada, piscadas, olhar acompanhando o lenço e cabelo/boné com movimento secundário; a vibração da corda acompanha a tensão do momento. E nada é igual duas vezes: a cada rodada cada boneco recebe atraso e amplitude de puxada, ritmo de respiração/piscada e poeira sorteados; a expressão de esforço alterna entre dentes cerrados e bochecha inflada, quem puxou às vezes mostra alívio, um boneco do time que perdeu terreno pode escorregar de verdade, e durante a espera aparecem gestos ociosos raros e discretos (olhar para o lado, ajeitar o boné/cabelo, sacudir as mãos na corda, respirar fundo, incentivar o colega), com onda ocasional da torcida — sem distrair da leitura da pergunta. No **fim da partida** a arena comemora junto (etapa C): os vencedores pulam de braços para cima, os perdedores sentam/caem de forma leve e engraçada, a corda afrouxa e cai confete discreto na arena, além do troféu e do confete da tela final, que continuam como estavam.

**Pacotes temáticos de personagens (v31):** na configuração da partida, o professor escolhe quem puxa a corda — **Clássico** (padrão, os bonecos de sempre), **Piratas × Ninjas** (azul de pirata com chapéu, tapa-olho, lenço, papagaio e sabre; vermelho de ninja com faixa, placa e katana), **Robôs × Dinossauros** (antena, visor de luzes, painel no peito e mochila de energia × crista, focinho com dentinho, barriga clara, placas nas costas e cauda), **Astronautas × Alienígenas** (capacete-bolha, unidade de controle e mochila de suporte × anteninhas brilhantes, terceiro olho, emblema e disco voador) e **Animais** (gatos azuis de orelha pontuda, bigodes e rabo × cachorros vermelhos de orelha caída, focinho, língua e rabo abanando). Tudo **original** — nenhum personagem famoso/protegido. Cada pacote transforma os seis bonecos com variação entre os três de cada time, mantendo corpos articulados, mãos na corda, expressões/piscadas/olhar, gestos ociosos, escorregão, comemoração e o **uniforme azul/vermelho identificando o lado**; os nomes dos times do professor não são sobrescritos. A escolha fica salva no perfil, vale para IA mediada, banco offline, demonstração e revanche, e rascunho antigo abre no Clássico.

**Personalizados (minhas imagens):** o professor envia uma imagem para o time azul e outra para o vermelho (PNG/JPG/WebP, arrastando ou selecionando, com prévia imediata e botões de trocar/remover). A imagem vira a **cabeça-adesivo** dos três bonecos do time — disco com anel da cor do lado, tamanhos levemente diferentes, corpo articulado e mãos na corda intactos; PNG com fundo transparente é respeitado. A imagem é redimensionada/comprimida no próprio navegador (máx. ~512px) e guardada **somente neste aparelho, no perfil do professor** (`localStorage`): nunca é enviada para servidor, repositório ou planilha, fica fora da futura sincronização com login, é isolada entre perfis, some ao apagar o perfil e funciona offline depois de enviada. Escolher Personalizados sem enviar imagem não quebra nada: o lado sem imagem joga com os bonecos clássicos e a tela avisa o que falta; remover as duas volta ao Clássico. Arquivo grande demais ou formato errado recebe mensagem no local.

Para **adicionar um pacote novo** depois: some uma entrada na lista `CHARACTER_PACKS` (um lugar só, em `app.js`), desenhe os acessórios `.acc-<tema>` dentro de cada boneco no `index.html` (grupos `pack-body` atrás do tronco, `pack-chest` sobre o tronco e `pack-head` na cabeça, nas coordenadas do boneco de 170×210) e as regras de exibição/recoloração na seção v31 do `styles.css` — seletor, rascunho, perfil, partida e revanche acompanham sozinhos. A lista e a escolha salva não dependem da renderização atual, então um futuro protótipo 3D da arena não conflita com os pacotes.

7. Durante a partida, a tela do jogo ocupa a altura toda (o cabeçalho do app sai de cena) para a pergunta e as alternativas caberem na lousa sem rolagem. Controles do professor e de sala de aula:
   - **Teclado dividido (para salas com projetor comum, sem lousa touch):** o Time Azul responde pelas teclas **A, S, D, F** (ou **1 a 4**) e o Time Vermelho responde por **J, K, L, Ç** (ou **7 a 0** / **teclado numérico 1 a 4**); dois **controles USB** (`Gamepad API`) também funcionam direto;
   - **Tela cheia (`T`) + Wake Lock:** ocupa o projetor inteiro e impede a tela de apagar sozinha durante explicações;
   - **Ler pergunta (`V`):** síntese de voz offline do navegador (`speechSynthesis`);
   - **Pausar/continuar** (botão, **Esc** ou **P**; pausado, a pergunta fica escondida atrás de um desfoque forte), **pular pergunta**, **encerrar partida** e ligar/desligar o som (**M**).
8. No fim: troféu, confete, **medalhas de destaque da partida** (*Resposta relâmpago*, *Maior sequência*, *Aproveitamento e viradas*), **gráfico SVG do histórico da corda rodada a rodada**, botão **Imprimir / Salvar PDF da aula**, **revisão de todas as perguntas jogadas** (no modo diferentes, as duas de cada par, indicando o time de cada uma; no modo mesma pergunta, sem duplicar) com resposta certa e **a explicação de cada uma, para revisar com a turma se quiser** (e as fontes consultadas, quando houver), **revanche com troca de lados** e botão para um novo tema.
9. As questões **aprovadas na mediação** ficam **salvas no navegador** (`localStorage`) e aparecem no **banco de perguntas (offline)**, para rejogar sem chamar a IA de novo — útil para outra turma com o mesmo tema/conteúdo, inclusive sem internet.

> **Sem chave de IA ainda?** O jogo avisa no cartão da IA que ela ainda não está configurada neste site. Se mesmo assim clicar em **“Gerar partida com IA”**, aparece uma caixa destacada explicando que a lição não foi criada porque falta a chave na Vercel (não é erro do tema/conteúdo nem da internet), com o passo a passo para o dono do site e botões para jogar a **demonstração** (perguntas prontas de animais em inglês, **não** geradas por IA) ou usar um **banco offline**. O tema, o conteúdo e as escolhas digitados ficam **guardados neste aparelho** (rascunho no navegador): erro, recarregamento ou atualização do app não apagam o formulário.

## Jogar sem internet (Google Sheets + offline)

Além da IA, o jogo tem um **banco de perguntas offline**: bancos prontos de inglês (animais/demonstração, frutas e comidas, cores e números, objetos da escola, família), bancos **enviados de um arquivo direto no app**, bancos baixados do seu **Google Sheets** e as partidas que a IA já gerou e ficaram salvas no aparelho. Tudo isso joga **sem IA e sem internet**, com as mesmas dinâmicas (tela dividida, pergunta dourada, sequência, trava de 3 segundos, revisão).

### Preparar o aparelho (uma vez, com internet)

1. Abra o link do jogo na Vercel **uma vez com internet** no notebook/celular que vai para a sala. O jogo fica salvo no aparelho (é um PWA: dá para **instalar** pelo botão “Instalar o jogo”, quando o navegador oferecer, ou pelo menu do navegador).
2. Traga os bancos que você quiser usar: envie a planilha preenchida direto no app (funciona até offline) ou baixe os bancos do Google Sheets ainda com internet (passo a passo abaixo).
3. Na escola, mesmo sem internet, abra o jogo instalado (ou o link, que abre da cópia salva) e escolha o banco no cartão **“Banco de perguntas (offline)”**. O selo no topo mostra **Online/Offline**; offline, o botão da IA fica desabilitado e o banco local continua funcionando.

> O primeiro acesso em cada aparelho precisa de internet (ou de transferir os arquivos). Um banco de dados só na nuvem não abriria o jogo sem rede — por isso a cópia local no aparelho é a parte que garante a aula offline.

### Enviar a planilha direto no app (sem Drive, sem internet)

O caminho mais simples para quem baixou o modelo e preencheu no computador/celular:

1. No jogo, no cartão **“Enviar planilha do aparelho”** (logo abaixo do cartão da IA; há atalhos no topo da tela inicial para cada seção), arraste o arquivo preenchido para a área indicada ou toque em **“Selecionar arquivo”**.
2. O jogo lê o arquivo **só neste aparelho** — ele **não é enviado para servidor nenhum** — e salva os bancos para jogar offline. Funciona **sem internet** (depois do primeiro acesso que guarda o jogo no aparelho).
3. Formatos aceitos: **`.xlsx`** (recomendado, é o modelo formatado) e **`.csv`**, até **5 MB** por arquivo. Se a planilha tiver a aba **Perguntas**, é ela que o jogo lê; senão, ele usa a primeira aba que não seja a “Como usar”. As colunas são as mesmas do modelo (veja a tabela abaixo), e linhas inválidas/duplicadas são puladas com aviso de quantas entraram e quantas foram ignoradas.
4. Na lista de bancos, esses bancos aparecem como **“Arquivo enviado”**, com o nome do arquivo e a data do envio, e podem ser apagados como os outros bancos importados.

**Cópia estática, não sincronização:** o envio guarda uma cópia do momento. Editar o arquivo depois **não** atualiza o jogo sozinho. Para editar um banco já salvo, use **“Baixar para editar”** na lista de bancos: o jogo gera a planilha formatada já preenchida com as perguntas daquele banco (vale também para banco gerado com IA e, como cópia, para banco do Google Sheets). Edite e **envie de volta com o mesmo nome de arquivo**: os bancos daquele arquivo são substituídos pela versão nova (banco renomeado/removido sai da lista), sem mexer nos bancos do Google Sheets, da IA, prontos ou de outros arquivos. Se o arquivo não mudou, o jogo avisa que já estava atualizado. Baixar o mesmo arquivo de novo pelo navegador gera nomes como `modelo-banco-perguntas (1).xlsx` — o jogo reconhece esse sufixo “(1)”, “(2)” etc. como o mesmo arquivo, então reenviar a cópia atualiza os bancos em vez de duplicar. Para atualização automática, use a planilha conectada do Google Sheets (abaixo).

Formatos antigos (`.xls`, `.ods`, `.numbers` etc.) não são lidos direto: abra a planilha no Excel, LibreOffice ou Google Sheets e salve/exporte como **`.xlsx`** ou **`.csv`** antes de enviar. Limites locais: até 40 bancos importados no total, 200 perguntas por banco e cerca de 2 MB de bancos salvos no navegador.

### Preparar a planilha no Google Sheets

1. No jogo, em **Configurações da planilha**, clique em **“Criar uma planilha nova”**. O **mesmo modelo formatado** abre no visualizador do Google, já com o nome padrão **“Banco de Perguntas — Cabo de Guerra das Palavras”** e a estrutura pronta para popular: aba **Perguntas** com exemplos, colunas largas, cabeçalho colorido, primeira linha congelada, listinhas de escolha (dificuldade, tipo e resposta) e uma aba **“Como usar”** explicando cada coluna. Na tela do Google, clique em **“Abrir com Planilhas Google”** (ou equivalente) — a cópia fica salva no **Drive da sua conta**, sem login no jogo e sem Google Cloud.
   - Alternativa: **“Baixar modelo de planilha”** baixa o mesmo modelo formatado (`modelo-banco-perguntas.xlsx`, gerado pelo próprio jogo, sem internet) para abrir no Excel/LibreOffice ou enviar ao Drive manualmente. Quem preferir CSV tem o link discreto **“Baixar modelo em CSV”** logo abaixo ([`../modelo-banco-perguntas.csv`](../modelo-banco-perguntas.csv), com BOM UTF-8 e separador ponto e vírgula, para o Excel em português abrir com acentos e colunas certos). O formatado é o recomendado, porque CSV não guarda largura de coluna nem formatação.
2. Preencha as perguntas na aba **Perguntas**. Se baixou o arquivo em vez de criar pelo visualizador, você tem duas opções: **enviar o arquivo direto no app** (cartão “Enviar planilha do aparelho”, sem Drive — veja acima) ou enviá-lo para o Google Sheets: faça upload no Google Drive (e abra com o Planilhas Google) ou, numa planilha nova, use **Arquivo → Importar → Fazer upload**. Mantenha a aba **Perguntas** em primeiro lugar — é a que o jogo lê por padrão.
3. Edite e acrescente perguntas, uma por linha. As colunas são:

   | Coluna | Para quê |
   | --- | --- |
   | Banco | Nome do banco. Linhas com nomes diferentes viram **bancos separados** na importação. |
   | Tema | Tema/subject do banco (aparece como título da partida). |
   | Turma | Turma/faixa etária (texto livre, opcional). |
   | Dificuldade | `facil`, `medio` ou `dificil` (opcional; tem listinha no modelo). |
   | Pergunta | O enunciado da pergunta. **Obrigatório.** |
   | Tipo | `multipla_escolha` ou `verdadeiro_falso` (tem listinha no modelo). |
   | Alternativa A … Alternativa D | As alternativas (pelo menos 2 na múltipla escolha; deixe em branco no verdadeiro/falso). |
   | Resposta correta | A **letra** da alternativa certa (`A`–`D`) **ou o texto exato** dela. No verdadeiro/falso: `Verdadeiro`/`Falso` (aceita também `V`/`F` e `True`/`False`). **Obrigatório.** |
   | Explicação | Explicação curta mostrada depois da rodada. |

   Linhas inválidas ou duplicadas são puladas na importação, e o jogo avisa quantas entraram e quantas foram ignoradas — uma linha errada não derruba o banco inteiro. Os cabeçalhos antigos (`alternativa_a`, `resposta_correta`, `explicacao`...), sem acento e em inglês (ex.: `question`, `option a`, `correct answer`) continuam aceitos — **planilhas já criadas a partir do modelo antigo seguem funcionando**, sem precisar refazer nada.

4. Compartilhe a planilha: botão **Compartilhar** → acesso geral **“Qualquer pessoa com o link”** → função **Leitor**. Não precisa de chave de API nem de login no jogo.
5. No jogo, no cartão **“Trazer perguntas do Google Sheets”**, cole o link da planilha (nome da aba e nome do banco são opcionais) e clique em **“Baixar e salvar para jogar offline”**. O banco fica salvo neste aparelho, com a data da sincronização.
6. Mudou a planilha depois? Com internet, clique em **“Atualizar do Sheets”** ao lado do banco para baixar a versão nova — ou deixe a sincronização automática cuidar disso (veja abaixo). Bancos importados e partidas da IA salvas podem ser apagados da lista; os bancos prontos, não.

### Sincronização automática e planilha padrão

No cartão **“Configurações da planilha”**, a opção **“Manter planilha conectada e sincronizar automaticamente quando houver internet”** já vem marcada ao importar. Com ela ligada:

- O link da planilha fica guardado **só neste aparelho** (no `localStorage` do navegador), junto com a data da última sincronização/verificação.
- O jogo confere a planilha **ao abrir** (com um pequeno atraso para não travar a tela inicial), **quando a internet volta**, **ao voltar para a aba** se a última tentativa foi há mais de 15 minutos e **a cada 15 minutos** com a página aberta.
- Se a planilha mudou, os bancos dela são substituídos pela versão nova — banco renomeado ou removido na planilha sai da lista, e bancos de outras planilhas ou da IA ficam intactos. Se nada mudou, o jogo só registra a verificação, sem reescrever os bancos nem ficar avisando a cada abertura.
- **Durante uma partida a sincronização não roda**: ela fica adiada e acontece ao voltar à tela inicial, para nunca mudar as perguntas no meio do jogo.
- **Offline**, nenhuma tentativa é feita: o jogo usa a última cópia baixada e sincroniza sozinho quando a conexão voltar.
- **Se der erro** (rede caiu no meio, planilha deixou de ser pública, formato inválido), os bancos offline anteriores ficam intactos, o erro aparece no painel **“Planilhas conectadas”** e você pode tentar de novo com **“Sincronizar agora”**.

No painel **“Planilhas conectadas”** dá para, em cada planilha: **Sincronizar agora**, **Pausar/Retomar automática**, **Abrir planilha**, **Definir como padrão** e **Desconectar**. Desconectar remove o registro e o link deste aparelho, mas **mantém os bancos já baixados jogáveis offline** até você apagá-los. Se você desmarcar a opção ao importar, a importação é única, sem sincronização automática — e, se aquela planilha já estava conectada, a automática dela fica pausada.

**Planilha padrão:** a primeira planilha conectada vira a padrão automaticamente. O botão **“Abrir planilha padrão”**, nas configurações, abre o link dela em nova aba; com mais de uma planilha conectada, use **“Definir como padrão”** no painel para trocar. Se você desconectar a padrão, outra planilha conectada restante vira a padrão. Sem nenhuma planilha conectada, o botão fica desabilitado, com a explicação visível logo abaixo: ele só abre planilha do Google Sheets conectada pelo link. Banco de **“Arquivo enviado”** não tem planilha online para abrir — ele se edita com **“Baixar para editar”** na lista de bancos e reenviando o arquivo.

**Criar uma planilha nova:** o botão **“Criar uma planilha nova”** abre o modelo formatado — hospedado no próprio site em `/api/modelo`, gerado em memória pela função `api/modelo.js` a partir da mesma fonte do botão de baixar (`modelo-planilha.js`), com o nome padrão **“Banco de Perguntas — Cabo de Guerra das Palavras”** — no visualizador do Google (`docs.google.com/viewer`). Ao clicar em **“Abrir com Planilhas Google”** lá, a cópia fica salva no Drive da conta logada, já com a estrutura pronta para popular. Depois é compartilhar como **“Qualquer pessoa com o link” (Leitor)**, voltar ao jogo e colar o link para conectar e sincronizar. Não precisa de login no jogo nem de Google Cloud/OAuth.

Limitações honestas desse botão: ele depende do visualizador do Google, um caminho que o Google pode mudar — se não abrir como esperado, use **“Baixar modelo de planilha”** e envie o arquivo ao Drive manualmente (ou **Arquivo → Importar** numa planilha nova; há também um link discreto para abrir uma planilha em branco via [sheets.new](https://sheets.new)). E ele só funciona no **link público do site** (Vercel): em `localhost` ou abrindo o arquivo direto (`file://`), o Google não alcança o modelo hospedado, então o jogo avisa e oferece o download do modelo.

### Limitações honestas do modo offline

- **Primeiro acesso precisa de internet** em cada aparelho, para o jogo e os bancos ficarem salvos nele.
- **Limpar os dados do navegador apaga os bancos locais** daquele aparelho (os prontos continuam, pois fazem parte do jogo). A planilha no Google Sheets — ou o arquivo que você enviou direto no app — continua sendo seu backup: é só baixar/enviar de novo.
- **Quem tiver o link da planilha vê as perguntas e as respostas**, porque ela fica compartilhada como “qualquer pessoa com o link”. Não coloque dados pessoais de alunos na planilha e compartilhe o link só com quem deve ver o conteúdo.
- **Cada aparelho tem sua cópia**: baixar um banco no notebook não o coloca automaticamente no celular, e a planilha conectada/padrão também é por aparelho. Conecte a planilha em cada aparelho que for usar; depois disso, a sincronização automática mantém cada um atualizado quando houver internet.
- A geração com IA e a sincronização com o Sheets **sempre precisam de internet**; offline, só os bancos já salvos funcionam, e a sincronização aguarda a conexão voltar.
- O selo **Online/Offline** usa o sinal do navegador, que é uma aproximação: numa rede sem saída real para a internet ele pode mostrar “Online”. Nesse caso, a sincronização falha com mensagem no painel e os bancos locais seguem funcionando.

## Passo a passo: GitHub + Vercel

### 1. Criar o repositório no GitHub

1. Entre em [github.com](https://github.com) e clique em **New repository**.
2. Dê um nome, por exemplo `jogo-cabo-de-guerra`. Pode ser público ou privado — a Vercel funciona com os dois.
3. Crie o repositório (sem README inicial, para facilitar o primeiro envio, ou com — tanto faz).

### 2. Subir estes arquivos

**Opção A — pelo site do GitHub (sem terminal):**

1. Extraia o zip do projeto numa pasta.
2. No repositório, clique em **Add file → Upload files**.
3. Arraste **todo o conteúdo** da pasta (não a pasta em si): `index.html`, `styles.css`, `app.js`, `modelo-planilha.js`, `sw.js`, `manifest.webmanifest`, `icon.svg`, `modelo-banco-perguntas.csv`, a pasta `api`, `package.json`, `vercel.json`, `.gitignore`, `.env.example` e este `README.md`.
   - Atenção: arquivos que começam com ponto (`.gitignore`, `.env.example`) às vezes ficam ocultos no gerenciador de arquivos. Se não conseguir arrastá-los, crie-os pelo botão **Add file → Create new file** colando o conteúdo. O `.gitignore` é importante para nunca subir chaves por acidente.
4. Clique em **Commit changes**.

**Opção B — pelo terminal (Git):**

```bash
cd jogo-cabo-de-guerra   # pasta com os arquivos extraídos
git init
git add .
git commit -m "Jogo do Cabo de Guerra"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/jogo-cabo-de-guerra.git
git push -u origin main
```

### 3. Importar na Vercel

1. Entre em [vercel.com](https://vercel.com) (dá para entrar com a conta do GitHub).
2. Clique em **Add New → Project** e importe o repositório que você criou.
3. Nas configurações do projeto:
   - **Framework Preset:** `Other`
   - **Root Directory:** `./` (a raiz do repositório)
   - **Build Command:** deixe vazio (não há etapa de build)
   - **Output Directory:** deixe vazio/padrão
4. Clique em **Deploy** e aguarde. Ao terminar, a Vercel mostra a **URL pública** do jogo (algo como `https://jogo-cabo-de-guerra.vercel.app`). É esse link que você abre na lousa.
5. Nesse primeiro deploy, sem chave de IA, o jogo já abre e oferece o **modo demonstração**. Configure a chave no passo seguinte para liberar a geração por IA.

### 4. Configurar as variáveis de ambiente (a chave da IA)

1. No projeto da Vercel, vá em **Settings → Environment Variables**.
2. Cadastre **pelo menos uma** chave de IA (veja a tabela abaixo), marcando os ambientes **Production** (e Preview, se quiser testar):
   - `MODEL_API_KEY` — **Meta Model API (modelos Muse)**: entre em [dev.meta.ai](https://dev.meta.ai) com sua conta, abra a aba **API keys**, clique em **Create API key**, copie a chave criada e cadastre na Vercel com o nome `MODEL_API_KEY` (o alias `META_API_KEY` também é aceito), **ou**
   - `OPENAI_API_KEY` — chave criada em [platform.openai.com](https://platform.openai.com) (API keys), **ou**
   - `GEMINI_API_KEY` — chave criada no [Google AI Studio](https://aistudio.google.com) (Get API key).

   Com mais de uma chave cadastrada, a ordem padrão é **OpenAI → Gemini → Meta** (para não mudar o comportamento de quem já tinha chave antiga). Se o primeiro provedor recusar por chave inválida, cota, modelo inexistente ou instabilidade, o jogo tenta os próximos configurados automaticamente — e avisa na partida qual recusou, para você corrigir a chave/cota. Para escolher explicitamente um único provedor (sem essa troca automática), cadastre também `AI_PROVIDER` com `meta`, `openai` ou `gemini`.

   **Se a geração falhar**, o aviso diz a causa classificada — chave recusada, cota/faturamento, limite temporário, modelo não encontrado, instabilidade ou demora — com o próximo passo concreto e uma linha de diagnóstico (provedor, modelo tentado, código e status HTTP) para mandar captura a quem cuida do site. A chave e o corpo bruto do erro do provedor nunca são mostrados.

   **Modelo do Gemini:** o padrão é `gemini-3.5-flash-lite`. Modelos antigos podem sair do ar ou ficar sem acesso para chaves novas (aconteceu com o `gemini-2.5-flash`: erro 404 mesmo com chave válida). Por isso, sem `GEMINI_MODEL` cadastrado, se o modelo padrão não for encontrado para a sua chave, o jogo tenta automaticamente os próximos modelos estáveis — `gemini-3.8-flash`, `gemini-3.6-flash` e `gemini-3.1-flash-lite` — e avisa na partida qual modelo gerou. Se você cadastrar `GEMINI_MODEL`, só aquele modelo é tentado, sem troca automática.
3. Opcional: cadastre também uma chave de busca (`TAVILY_API_KEY` ou `BRAVE_SEARCH_API_KEY`) para a IA consultar fontes reais sobre o tema e o conteúdo principal antes de gerar — as fontes aparecem na revisão final da partida.
4. **Faça redeploy** para as variáveis valerem: aba **Deployments → ⋯ no último deploy → Redeploy** (ou faça um novo commit no GitHub). Variável cadastrada depois do deploy **não** entra sozinha no site já publicado.
5. Abra a URL pública, gere uma partida com um tema qualquer e confirme que as perguntas vêm da IA.

Enquanto a chave não estiver cadastrada (ou antes do redeploy), o site continua abrindo normalmente: o cartão da IA mostra o aviso de que ela ainda não está configurada, e clicar em gerar mostra a explicação completa com este passo a passo — sem apagar o tema/conteúdo digitado, que fica salvo como rascunho neste aparelho. Bancos offline, envio de planilha e planilha conectada funcionam sem a chave. A chave fica **só** nas variáveis da Vercel: nunca cole a chave no chat, no GitHub nem dentro do jogo.

A partir daí, cada `git push` (ou commit pelo site) gera um novo deploy automaticamente na Vercel.

**Compartilhando o link com outro professor:** quem abrir o link do seu site e gerar com IA usa a **chave do dono do deploy** (a sua), consumindo a sua cota/custo — o outro professor não precisa de chave própria para usar o seu link. Se ele quiser o site dele, com a chave dele, o caminho é ele fazer o próprio deploy a partir do repositório e cadastrar a chave dele na Vercel dele. A planilha compartilhada é outra coisa: ela continua sendo a planilha de quem a criou/compartilhou. Se outro professor conectar **o mesmo link** no aparelho dele, os dois aparelhos passam a sincronizar a partir da **mesma planilha online** (cada um com sua cópia local para jogar offline); editar a planilha no Google Sheets atualiza todos os aparelhos conectados àquele link quando houver internet. Já o arquivo enviado direto no app é cópia local daquele aparelho e não fica ligado à planilha do seu PC.

## Variáveis de ambiente

| Variável | Obrigatória? | Para quê |
| --- | --- | --- |
| `MODEL_API_KEY` | Uma das chaves de IA | Gerar as perguntas com a Meta Model API (Muse). Crie a chave em [dev.meta.ai](https://dev.meta.ai) → **API keys** → **Create API key**. Alias aceito: `META_API_KEY`. |
| `MUSE_MODEL` | Não | Modelo Muse. Padrão: `muse-spark-1.3` (Standard: o conteúdo enviado **não** é usado para treino). O `muse-spark-1.3-contributor` é mais barato, mas o conteúdo **pode** ser usado para treino — pense na privacidade da turma antes de usar. |
| `OPENAI_API_KEY` | Uma das chaves de IA | Gerar as perguntas com a OpenAI. Na ordem padrão, tem preferência sobre Gemini e Meta. |
| `OPENAI_MODEL` | Não | Modelo da OpenAI. Padrão: `gpt-4o-mini` (rápido e barato). Troque se quiser outro modelo da sua conta. |
| `GEMINI_API_KEY` | Uma das chaves de IA | Gerar as perguntas com o Gemini. |
| `GEMINI_MODEL` | Não | Modelo do Gemini. Padrão: `gemini-3.5-flash-lite`, com troca automática para `gemini-3.8-flash`, `gemini-3.6-flash` e `gemini-3.1-flash-lite` se o padrão não existir para a chave. Se você cadastrar esta variável, só o modelo dela é tentado. |
| `AI_PROVIDER` | Não | Força o provedor entre as chaves cadastradas: `meta`, `openai` ou `gemini`. Sem ele, a ordem é OpenAI → Gemini → Meta, com troca automática para o próximo configurado se o primeiro recusar por chave/cota/modelo/instabilidade; valor inválido ou provedor sem chave cai nessa ordem. Com ele válido, só aquele provedor é tentado. |
| `TAVILY_API_KEY` | Não | Busca fontes sobre o tema e o conteúdo principal antes de gerar e mostra as fontes na revisão. |
| `BRAVE_SEARCH_API_KEY` | Não | Alternativa à Tavily para a busca de fontes (use no máximo uma das duas). |

**Como a “busca de conteúdo” funciona, com honestidade:**

- **Com** chave de busca (Tavily ou Brave): o servidor pesquisa o conteúdo principal e o tema na web, passa trechos e URLs das fontes para o modelo gerar as perguntas a partir delas, e devolve as fontes para aparecerem na revisão final.
- **Sem** chave de busca: o modelo gera as perguntas a partir do próprio conhecimento e **nenhuma fonte é exibida** — o jogo nunca inventa URLs. Para temas e conteúdos escolares comuns isso costuma funcionar bem, mas vale o professor conferir as perguntas na revisão (e encerrar/pular se algo sair estranho).

> ⚠️ **Nunca commite chaves.** Não coloque chaves reais no código, no `.env.example` nem em arquivo `.env` versionado. O `.gitignore` deste projeto já ignora `.env`, mas confira antes de cada commit. Chave vazada deve ser revogada e recriada no provedor.

### Custo da API

A chave é sua e o uso é **pago por consumo** no provedor (Meta/OpenAI/Gemini e, se usar, Tavily/Brave): cada partida gerada consome uma chamada ao modelo — e uma busca, se configurada. Se a primeira versão reprovar no controle de qualidade pedagógico, pode haver uma segunda chamada de reparo (no máximo uma, só nesse caso). A Meta Model API cobra por uso (sem faixa gratuita prometida aqui); o Gemini pode ter faixa gratuita conforme a conta e a região, e a OpenAI também cobra por uso — confira preços, créditos e limites atuais no painel do provedor antes de decidir, considere definir um limite de gasto mensal na conta e lembre que **rejogar partidas salvas não chama a IA** (custo zero). Quem tiver o link público pode gerar partidas e consumir sua chave — compartilhe o link só com quem deve usar, ou proteja o deploy nas configurações da Vercel se isso for uma preocupação.

## Rodar localmente

Pré-requisito: [Node.js](https://nodejs.org) 18 ou mais novo.

```bash
# na pasta do projeto
cp .env.example .env   # e preencha sua chave de IA no .env (só local!)
npx vercel dev
```

Isso sobe o site e as funções `api/generate.js` e `api/modelo.js` juntos (a Vercel CLI pode pedir login na primeira vez). Abra o endereço local que o comando mostrar. Atenção: o botão **“Criar uma planilha nova”** não funciona em `localhost`, porque o visualizador do Google não alcança o modelo hospedado num endereço local — nesse caso o jogo avisa e oferece o download do modelo. Teste esse botão no link público da Vercel.

> Abrir o `index.html` direto no navegador (duplo clique) mostra a tela e permite os **bancos prontos offline**, mas não a IA nem o modo offline completo: sem servidor não há como chamar a IA com segurança (a chave nunca pode ficar no navegador dos alunos), e o service worker que guarda o jogo no aparelho só funciona em `https://` ou `localhost`. Para testar o offline de verdade, use o link da Vercel ou `npx vercel dev`, abra uma vez com internet e depois desligue a rede e recarregue.

## Estrutura de arquivos

```text
.
├── index.html        # telas do professor, do jogo e do fim de partida
├── styles.css        # visual (azul x vermelho, arena, responsivo p/ lousa e celular)
├── app.js            # lógica do jogo, bancos offline, upload de planilha, importação do Sheets e sons
├── modelo-planilha.js # fonte única do modelo .xlsx formatado (usada pelo app.js e por api/modelo.js)
├── sw.js             # service worker: guarda o jogo no aparelho p/ abrir offline
├── manifest.webmanifest # manifesto do PWA (nome, cores, ícone, tela cheia)
├── icon.svg          # ícone do jogo (SVG)
├── modelo-banco-perguntas.csv # modelo em CSV (alternativa ao .xlsx formatado)
├── api/
│   ├── generate.js   # função serverless da Vercel: busca fontes + gera perguntas
│   └── modelo.js     # função serverless da Vercel: hospeda o modelo .xlsx em /api/modelo p/ o botão criar planilha
├── package.json      # mínimo, sem dependências (só o script "dev")
├── vercel.json       # dá até 60s para a geração das perguntas
├── .env.example      # modelo das variáveis (sem chaves reais)
├── .gitignore        # impede commitar .env e arquivos temporários
└── README.md         # este arquivo
```

Não há etapa de build nem dependências para instalar: a Vercel publica os arquivos estáticos e transforma `api/generate.js` e `api/modelo.js` em funções serverless automaticamente.

## Ideias de personalização

- **Temas rápidos:** edite a lista `IDEAS` no início de `app.js`.
- **Bancos prontos offline:** edite `BUILTIN_BANKS` (e `DEMO_QUESTIONS`) em `app.js`, mantendo o formato `{ question, type, options, correctIndex, explanation }`. Para os seus próprios bancos, prefira enviar a planilha direto no app ou usar o Google Sheets — não precisa mexer no código.
- **Atualizar o app nos aparelhos:** ao mudar arquivos do jogo, incremente `CACHE_VERSION` no topo de `sw.js` **e** a versão `?v=...` dos assets no `index.html` (e o `--cabo-asset-version` no `styles.css`/`app.js` e o `data-asset-version` na tag `<html>`), sempre juntas e com o mesmo valor, para HTML, CSS e JS nunca se misturarem entre versões nos aparelhos.
- **Texto longo nos cards:** pergunta e alternativas têm ajuste automático de fonte (auto-fit) — o texto encolhe só o necessário para caber inteiro no card, sem rolagem, com o mesmo tamanho nos dois painéis. Textos curtos continuam grandes.
- **Cores e tamanhos:** as cores principais estão nas variáveis `--blue` e `--red` no topo de `styles.css`. Para lousas muito grandes, aumente os `clamp(...)` de `.panel-question` e `.option-btn`.
- **Regras:** em `app.js`, `LOCK_MS` é o tempo de trava de quem erra, `ROPE_LIMIT` é quantas puxadas levam à meta e a pergunta dourada cai a cada 5 rodadas (`isGoldenRound`). A pontuação fica na função `answer`.
- **Prompt da IA:** o texto que pede as perguntas ao modelo está em `buildPrompt`, em `api/generate.js` — dá para ajustar tom, formato das explicações e mistura de tipos de pergunta.
- **Modelo mais forte/barato:** troque `OPENAI_MODEL` ou `GEMINI_MODEL` nas variáveis da Vercel, sem mexer no código (e faça redeploy). Atenção: com `GEMINI_MODEL` cadastrado, o jogo usa só aquele modelo e não faz a troca automática entre modelos estáveis do Gemini.
