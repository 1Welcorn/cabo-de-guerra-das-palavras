# Jogo do Cabo de Guerra

Jogo educacional em **tela dividida** para a sala de aula: o professor informa o **tema da aula (subject)**, a IA busca o conteúdo e monta as perguntas, e os alunos aprendem brincando de cabo de guerra — Time Azul contra Time Vermelho, na mesma tela/lousa.

Não precisa instalar nada para os alunos: é só abrir o link público do deploy na Vercel no computador ligado à lousa/projetor.

## Como jogar

1. Na tela inicial, o professor escreve o tema (ou toca numa ideia rápida), escolhe turma/faixa etária, dificuldade, número de perguntas, tempo por rodada e os nomes dos times.
2. Ao clicar em **“Gerar partida com IA”**, o servidor busca fontes sobre o tema (se houver chave de busca configurada — veja abaixo) e gera as perguntas no nível da turma.
3. Divida a turma em dois times, em filas dos dois lados da lousa. Um aluno de cada time vem à frente por rodada.
4. A **mesma pergunta** aparece dos dois lados, com as alternativas **embaralhadas em ordem diferente** para ninguém só copiar o colega.
5. Quem acertar primeiro **puxa a corda** para o seu lado e pontua. Quem errar fica **travado por 3 segundos** naquele lado — o outro time continua jogando.
6. Dinâmicas extras:
   - **Pergunta dourada** a cada 5 rodadas, valendo puxada dupla (e pontos em dobro);
   - **Sequência de 3 acertos** do mesmo time dá uma puxada extra;
   - mistura de **múltipla escolha** e **verdadeiro ou falso**;
   - **explicação curta** depois de cada rodada — o professor lê com a turma e clica em “Próxima rodada” quando quiser.
7. Controles do professor durante a partida: **pausar/continuar**, **pular pergunta**, **encerrar partida** e ligar/desligar o som.
8. No fim: troféu, confete, **revisão de todas as perguntas** com resposta certa e explicação (e as fontes consultadas, quando houver), **revanche com troca de lados** e botão para um novo tema.
9. As partidas geradas ficam **salvas no navegador** (`localStorage`) e podem ser rejogadas sem chamar a IA de novo — útil para outra turma com o mesmo tema.

> **Modo demonstração:** se a chave de IA ainda não estiver configurada, o jogo oferece uma partida de demonstração com perguntas prontas (animais em inglês). Ela serve para testar o deploy e **não** é gerada por IA.

## Passo a passo: GitHub + Vercel

### 1. Criar o repositório no GitHub

1. Entre em [github.com](https://github.com) e clique em **New repository**.
2. Dê um nome, por exemplo `jogo-cabo-de-guerra`. Pode ser público ou privado — a Vercel funciona com os dois.
3. Crie o repositório (sem README inicial, para facilitar o primeiro envio, ou com — tanto faz).

### 2. Subir estes arquivos

**Opção A — pelo site do GitHub (sem terminal):**

1. Extraia o zip do projeto numa pasta.
2. No repositório, clique em **Add file → Upload files**.
3. Arraste **todo o conteúdo** da pasta (não a pasta em si): `index.html`, `styles.css`, `app.js`, a pasta `api`, `package.json`, `vercel.json`, `.gitignore`, `.env.example` e este `README.md`.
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
   - `OPENAI_API_KEY` — chave criada em [platform.openai.com](https://platform.openai.com) (API keys), **ou**
   - `GEMINI_API_KEY` — chave criada no [Google AI Studio](https://aistudio.google.com) (Get API key).
3. Opcional: cadastre também uma chave de busca (`TAVILY_API_KEY` ou `BRAVE_SEARCH_API_KEY`) para a IA consultar fontes reais sobre o tema antes de gerar — as fontes aparecem na revisão final da partida.
4. **Faça redeploy** para as variáveis valerem: aba **Deployments → ⋯ no último deploy → Redeploy** (ou faça um novo commit no GitHub). Variável cadastrada depois do deploy **não** entra sozinha no site já publicado.
5. Abra a URL pública, gere uma partida com um tema qualquer e confirme que as perguntas vêm da IA.

A partir daí, cada `git push` (ou commit pelo site) gera um novo deploy automaticamente na Vercel.

## Variáveis de ambiente

| Variável | Obrigatória? | Para quê |
| --- | --- | --- |
| `OPENAI_API_KEY` | Uma das duas de IA | Gerar as perguntas com a OpenAI. Tem preferência se as duas chaves de IA existirem. |
| `OPENAI_MODEL` | Não | Modelo da OpenAI. Padrão: `gpt-4o-mini` (rápido e barato). Troque se quiser outro modelo da sua conta. |
| `GEMINI_API_KEY` | Uma das duas de IA | Gerar as perguntas com o Gemini (usado se não houver `OPENAI_API_KEY`). |
| `GEMINI_MODEL` | Não | Modelo do Gemini. Padrão: `gemini-2.5-flash`. |
| `TAVILY_API_KEY` | Não | Busca fontes sobre o tema antes de gerar e mostra as fontes na revisão. |
| `BRAVE_SEARCH_API_KEY` | Não | Alternativa à Tavily para a busca de fontes (use no máximo uma das duas). |

**Como a “busca de conteúdo” funciona, com honestidade:**

- **Com** chave de busca (Tavily ou Brave): o servidor pesquisa o tema na web, passa trechos e URLs das fontes para o modelo gerar as perguntas a partir delas, e devolve as fontes para aparecerem na revisão final.
- **Sem** chave de busca: o modelo gera as perguntas a partir do próprio conhecimento e **nenhuma fonte é exibida** — o jogo nunca inventa URLs. Para temas escolares comuns isso costuma funcionar bem, mas vale o professor conferir as perguntas na revisão (e encerrar/pular se algo sair estranho).

> ⚠️ **Nunca commite chaves.** Não coloque chaves reais no código, no `.env.example` nem em arquivo `.env` versionado. O `.gitignore` deste projeto já ignora `.env`, mas confira antes de cada commit. Chave vazada deve ser revogada e recriada no provedor.

### Custo da API

A chave é sua e o uso é **pago por consumo** no provedor (OpenAI/Gemini e, se usar, Tavily/Brave): cada partida gerada consome uma chamada ao modelo — e uma busca, se configurada. Os modelos padrão foram escolhidos por serem dos mais baratos, então uma aula típica custa pouco, mas **não há gratuidade garantida**: confira os preços e limites atuais no painel do provedor, considere definir um limite de gasto mensal na conta e lembre que **rejogar partidas salvas não chama a IA** (custo zero). Quem tiver o link público pode gerar partidas e consumir sua chave — compartilhe o link só com quem deve usar, ou proteja o deploy nas configurações da Vercel se isso for uma preocupação.

## Rodar localmente

Pré-requisito: [Node.js](https://nodejs.org) 18 ou mais novo.

```bash
# na pasta do projeto
cp .env.example .env   # e preencha sua chave de IA no .env (só local!)
npx vercel dev
```

Isso sobe o site e a função `api/generate.js` juntos (a Vercel CLI pode pedir login na primeira vez). Abra o endereço local que o comando mostrar.

> Abrir o `index.html` direto no navegador (duplo clique) mostra a tela e permite **só o modo demonstração**: sem servidor, não há como chamar a IA com segurança — a chave nunca pode ficar no navegador dos alunos.

## Estrutura de arquivos

```text
.
├── index.html        # telas do professor, do jogo e do fim de partida
├── styles.css        # visual (azul x vermelho, arena, responsivo p/ lousa e celular)
├── app.js            # lógica do jogo, sons, confete, partidas salvas, banco demo
├── api/
│   └── generate.js   # função serverless da Vercel: busca fontes + gera perguntas
├── package.json      # mínimo, sem dependências (só o script "dev")
├── vercel.json       # dá até 60s para a geração das perguntas
├── .env.example      # modelo das variáveis (sem chaves reais)
├── .gitignore        # impede commitar .env e arquivos temporários
└── README.md         # este arquivo
```

Não há etapa de build nem dependências para instalar: a Vercel publica os arquivos estáticos e transforma `api/generate.js` numa função serverless automaticamente.

## Ideias de personalização

- **Temas rápidos:** edite a lista `IDEAS` no início de `app.js`.
- **Banco de demonstração:** edite `DEMO_QUESTIONS` em `app.js` (mantenha o formato `{ question, type, options, correctIndex, explanation }`).
- **Cores e tamanhos:** as cores principais estão nas variáveis `--blue` e `--red` no topo de `styles.css`. Para lousas muito grandes, aumente os `clamp(...)` de `.panel-question` e `.option-btn`.
- **Regras:** em `app.js`, `LOCK_MS` é o tempo de trava de quem erra, `ROPE_LIMIT` é quantas puxadas levam à meta e a pergunta dourada cai a cada 5 rodadas (`isGoldenRound`). A pontuação fica na função `answer`.
- **Prompt da IA:** o texto que pede as perguntas ao modelo está em `buildPrompt`, em `api/generate.js` — dá para ajustar tom, formato das explicações e mistura de tipos de pergunta.
- **Modelo mais forte/barato:** troque `OPENAI_MODEL` ou `GEMINI_MODEL` nas variáveis da Vercel, sem mexer no código (e faça redeploy).
