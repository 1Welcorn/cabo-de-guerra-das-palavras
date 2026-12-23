# Cabo de Guerra das Palavras

[![CI](https://github.com/1Welcorn/cabo-de-guerra-das-palavras/actions/workflows/ci.yml/badge.svg)](https://github.com/1Welcorn/cabo-de-guerra-das-palavras/actions/workflows/ci.yml)
[![Node >= 18](https://img.shields.io/badge/node-%3E%3D18-2ea043)](package.json)
[![PWA Offline-First](https://img.shields.io/badge/PWA-Offline--First-2f7bff)](sw.js)
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-f5b301)](LICENSE)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2F1Welcorn%2Fcabo-de-guerra-das-palavras)

Jogo educacional competitivo e colaborativo em **tela dividida** para a sala de aula — **Time Azul × Time Vermelho** disputando na mesma tela, projetor ou lousa interativa, **sem instalar nada nos celulares dos alunos**.

O professor informa o **tema da atividade** (ex.: *Sistema Solar*) e o **conteúdo principal** (ex.: *Present Perfect*), a IA monta uma sequência pedagógica progressiva, o professor **medeia e aprova** cada questão antes de iniciar e a turma aprende jogando — online ou **100% offline** com bancos locais e sincronização via **Google Sheets**.

---

## Por que este projeto vai além de um quiz comum?

| Pilar | O que entrega na prática |
| :--- | :--- |
| **Arquitetura Pedagógica Real** | Separa *cenário* de *alvo de aprendizagem* com distribuição intencional (**35%** compreensão em contexto, **25%** forma-significado-função, **15%** aplicação, **15%** padrões/inferência e **10%** verificação explícita), progressão cognitiva e auto-reparo automático de qualidade. |
| **Mediação Docente Obrigatória** | Nenhuma pergunta de IA entra direto na lousa: o professor revisa, edita enunciados/alternativas, ajusta níveis (*Fácil + Média + Difícil*), aprova e exporta para `.xlsx` ou Google Sheets. |
| **Funciona em Projetor Comum ou Lousa Touch** | Além de toque na lousa, possui **Teclado Dividido** (2 alunos disputando simultaneamente no mesmo notebook), suporte a **2 controles USB (Gamepad API)**, **Tela Cheia + Wake Lock** e leitura da questão por **voz (TTS offline)**. |
| **Arena 2.5D Viva & Emoção de Jogo** | 6 personagens SVG *cel-shaded* articulados com 5 pacotes temáticos (*Clássico*, *Piratas × Ninjas*, *Robôs × Dinossauros*, *Astronautas × Alienígenas*, *Animais*) + cabeças personalizadas locais, *Pergunta Dourada*, *Combo 3x*, *Ponto de Vitória*, *Defesa Heroica*, paisagem sonora WebAudio e gráfico pós-jogo. |
| **Offline-First & Zero Dependências no Cliente** | PWA instalável com leitor/gerador `.xlsx` puro em memória (sem bibliotecas externas), sincronização com Google Sheets sem exigir OAuth e perfis locais isolados por professor com PIN opcional. |
| **API Blindada para Links Públicos** | Fallback automático entre **OpenAI, Gemini e Meta (Muse)**, busca opcional de fontes reais (**Tavily / Brave**), proteção cross-site (`Origin`), rate-limit por IP e código opcional do professor (`TEACHER_ACCESS_CODE`). |

---

## Controles de Sala de Aula (Projetor, Teclado e Controles USB)

Mesmo em salas **sem lousa digital**, dois estudantes podem jogar frente a frente usando o teclado do computador ou dois controles USB:

| Jogador / Função | Teclas de Atalho | Controle USB (`Gamepad API`) |
| :--- | :--- | :--- |
| **Time Azul (Esquerda)** | `A` `S` `D` `F` *(ou `1` `2` `3` `4`)* | Controle 1 — Botões `A / B / X / Y` |
| **Time Vermelho (Direita)** | `J` `K` `L` `Ç` *(ou `7` `8` `9` `0` / Numpad `1–4`)* | Controle 2 — Botões `A / B / X / Y` |
| **Professor — Pausar / Continuar** | `Esc` ou `P` *(esconde a pergunta com desfoque)* | — |
| **Professor — Tela Cheia / Voz / Som** | `T` (Tela cheia) · `V` (Ler pergunta) · `M` (Som) | — |
| **Professor — Próxima Rodada** | `Espaço` ou `Enter` *(quando a explicação está aberta)* | — |

---

## Arquitetura do Sistema

```mermaid
flowchart LR
  Prof["Professor (Perfil Local + PIN opcional)"] --> Setup["Configuração / Bancos Offline"]
  Setup -->|Online| API["Vercel Serverless (/api/generate)"]
  API --> Search["Busca Web Opcional (Tavily / Brave)"]
  API --> LLM["Fallback IA (OpenAI -> Gemini -> Meta) + Auto-Reparo"]
  LLM --> Med["Mediação Docente (Editar / Aprovar / Exportar .xlsx)"]
  Setup <-->|Sync CSV / Modelo /api/modelo| Sheets["Google Sheets / Upload .xlsx Local"]
  Med --> Arena["Partida Tela Dividida (Arena 2.5D + WebAudio + TTS)"]
  Setup -->|Offline PWA| Arena
  Arena --> Podio["Pódio: Medalhas + Gráfico da Corda + Resumo PDF"]
```

---

## Deploy Rápido na Vercel

1. Importe este repositório na [Vercel](https://vercel.com) (**Framework Preset:** `Other`, sem comando de build).
2. Em **Settings → Environment Variables**, configure **pelo menos uma** chave de IA:

| Variável | Finalidade | Obrigatória? |
| :--- | :--- | :---: |
| `OPENAI_API_KEY` | Geração via OpenAI (`gpt-4o-mini` ou `OPENAI_MODEL`) | Uma das 3 chaves de IA |
| `GEMINI_API_KEY` | Geração via Google Gemini (`gemini-3.5-flash-lite` com fallback automático) | Uma das 3 chaves de IA |
| `MODEL_API_KEY` | Geração via Meta Model API / Muse (`muse-spark-1.3`, alias `META_API_KEY`) | Uma das 3 chaves de IA |
| `TAVILY_API_KEY` / `BRAVE_SEARCH_API_KEY` | Busca fontes reais na web antes de gerar e lista referências na revisão | Opcional |
| `TEACHER_ACCESS_CODE` | Exige código do professor para usar a IA, protegendo seus créditos em links públicos | Recomendado |
| `AI_RATE_LIMIT_PER_MIN` | Limite de gerações por minuto por IP (padrão: `12`) | Opcional |

> Sem nenhuma chave configurada, o deploy já abre funcionando com o **modo demonstração**, os **5 bancos prontos**, **upload local de `.xlsx`/`.csv`** e **planilhas conectadas do Google Sheets**.

---

## Rodando e Testando Localmente

Pré-requisito: **Node.js 18+**.

```bash
# Copiar variáveis de ambiente de exemplo (opcional para testar IA local)
cp .env.example .env

# Executar a suíte de testes automatizados (versão PWA, segurança, pedagogia, XLSX e controles)
npm test

# Subir ambiente local com as funções serverless da Vercel
npm run dev
```

---

## Documentação Completa

Para detalhes profundos sobre a metodologia pedagógica, perfis de professor, funcionamento offline, estrutura das colunas da planilha e passo a passo ilustrado de configuração, consulte o **[Guia Completo do Professor e Arquitetura](docs/guia-completo.md)**.

---

## Licença

Distribuído sob a licença [MIT](LICENSE).
