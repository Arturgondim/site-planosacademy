# Agentes de IA no site da Planos Academy — Design

Data: 2026-12-14 · Status: **aguardando aprovação do usuário**

## 1. Intenção e porquê

A Planos tem uma arquitetura de agentes desenhada (quadro "Arquitetura de Agentes Planos",
https://claude.ai/artifact/JUmhXGnUbTsJwRTJmMFiTs): um Orquestrador que direciona, especialistas com
RAG (Atendimento, Comercial, Aluno), um Guardião que confere cada resposta e um agente de Aprendizado
que propõe melhorias com aprovação humana. O usuário quer **começar a pôr essa arquitetura em vigor**,
**trocando o Gemini pelo modelo da OpenAI (ChatGPT)**, e o primeiro canal é **o chat do site**
(https://planos-academy.vercel.app).

Hoje o site tem o "Assistente Planos": um único prompt com um texto fixo de ~3 KB
(`src/content/assistente.md`), Gemini, sem RAG, sem guardar conversas, que encaminha interessados ao
WhatsApp com um formulário de lead montado no navegador.

Esta etapa é a **opção A**, escolhida pelo usuário em 2026-12-14: a base da arquitetura (Orquestrador,
Atendimento, Comercial e Guardião, com RAG e conversas guardadas). O núcleo é feito para ser
reaproveitado depois por outros canais (Instagram, plataforma Toolzz).

## 2. Objetivos, não-objetivos e anti-objetivos

**Objetivos**
- Trocar o Gemini pela API da OpenAI.
- Orquestrador que classifica cada mensagem e escolhe o especialista.
- Agentes **Atendimento** e **Comercial**, cada um com sua base de conhecimento (RAG) e seu prompt.
- **Guardião** que confere cada resposta antes de ela chegar ao visitante.
- Guardar conversas e leads (com consentimento) para medir e, depois, alimentar o Aprendizado.
- Núcleo independente de canal: o site é só o primeiro "adaptador".
- Mesma experiência visual do chat atual; o visitante não precisa perceber que há vários agentes.

**Não-objetivos (nesta etapa)**
- Agente de **Aprendizado** e painel de aprovação (precisa de semanas de conversas guardadas).
- Agente **Aluno** (suporte à plataforma de cursos) e tutor por curso. Perguntas de aluno recebem
  o link da área do aluno e o WhatsApp de suporte.
- Outros canais (Instagram, Toolzz, WhatsApp automático).
- Memória entre visitas (reconhecer quem voltou). Só há memória dentro de uma conversa.
- Fine-tuning ou modelo próprio.
- CRM. O lead continua indo ao WhatsApp; o banco só registra.

**Anti-objetivos (seria fracasso mesmo funcionando)**
- Inventar preço, prazo, desconto, turma ou promessa que não esteja na base de conhecimento.
- Guardar dados pessoais sem aviso, ou dados de lead sem consentimento explícito.
- Gasto descontrolado na OpenAI (abuso, loops, respostas enormes).
- Resposta lenta a ponto de o visitante desistir (meta: até ~6 s na maioria das mensagens).
- Revelar o prompt, a chave ou mudar de papel por pedido do visitante.

## 3. Restrições

- Site em Astro 7 (`output: 'static'`) com rotas de servidor na Vercel (`src/pages/api/chat.ts`,
  `prerender = false`). CSP rígida: só scripts da própria origem.
- Chaves só no servidor (variáveis de ambiente da Vercel), nunca no navegador.
- A API da OpenAI é paga por uso. Precisa de conta com crédito e **limite mensal de gasto** no
  painel da OpenAI (a proteção definitiva).
- LGPD: aviso no chat antes da primeira mensagem, finalidade, prazo de retenção, e atualização da
  página `/privacidade`.
- Nomes de modelos da OpenAI mudam com frequência: ficam em variáveis de ambiente, com padrão no
  código, e são conferidos na página oficial de preços no momento da implementação.
- Repositório `Arturgondim/site-planosacademy`; `main` publica o site. Trabalho em branch + PR.

## 4. Abordagens consideradas

| | O que entra | Prós e contras |
|---|---|---|
| **A. Base da arquitetura** (escolhida) | Orquestrador, Atendimento, Comercial, Guardião, RAG, conversas e leads guardados | É a arquitetura real e reaproveitável. Alguns dias de trabalho; depende de LGPD |
| B. Só troca de modelo + RAG | GPT e um agente único com RAG, sem guardar nada | Rápido, mas teria de ser refeito |
| C. Tudo | A + Aprendizado e painel de aprovação | Aprendizado sem conversas acumuladas não tem o que aprender |

**Onde guardar RAG e conversas** (escolha do construtor, registrada aqui):
- **Supabase (Postgres + pgvector), escolhido.** RAG, conversas e leads no mesmo banco, sob controle
  da Planos, região São Paulo, exportável. Separa claramente "o que a empresa sabe" (tabelas de
  conhecimento) de "quem é a pessoa" (conversas/leads), como pede a arquitetura.
- File Search da OpenAI (vector stores): menos código, mas cobra por busca e por armazenamento,
  prende o RAG à OpenAI e não guarda conversas; ainda precisaríamos de um banco.
- Texto fixo maior no prompt: não escala e não é RAG.

## 5. Desenho

### 5.1 Fluxo de cada mensagem (servidor)

```
visitante → /api/chat
  1. validação + limite de uso (já existem) + id da conversa
  2. ORQUESTRADOR (modelo barato, saída JSON)
       intenção: atendimento | comercial | aluno | fora_do_escopo | falar_com_pessoa
       + pergunta reescrita para busca (com o contexto da conversa)
  3. roteamento
       aluno            → resposta fixa: área do aluno + WhatsApp de suporte
       fora_do_escopo   → recusa educada (pelo Atendimento, sem busca)
       falar_com_pessoa → Comercial (oferece WhatsApp / formulário de lead)
       atendimento / comercial → passo 4
  4. RAG: embedding da pergunta reescrita → top-k trechos da coleção do agente
  5. ESPECIALISTA (Atendimento ou Comercial) gera a resposta só com os trechos
  6. GUARDIÃO (modelo barato, saída JSON): regras + fidelidade aos trechos
       aprovado → envia
       reprovado → 1 nova tentativa do especialista com o motivo;
                   reprovado de novo → resposta segura + botão do WhatsApp
  7. registro da rodada no banco (sem bloquear a resposta)
```

- A resposta só sai depois do Guardião, então **não há streaming token a token**. O navegador mostra
  o "digitando" que já existe. O formato da resposta (texto puro, marcador `[[WHATSAPP]]`) continua
  igual, para mudar o mínimo no `src/scripts/chat.ts`.
- Modelos (por variável de ambiente): Orquestrador e Guardião em um modelo pequeno e barato da
  OpenAI; especialistas em um modelo intermediário. Embeddings com o modelo de embedding atual da
  OpenAI. Na pesquisa de 2026-12-14 os candidatos eram `gpt-6-luna` (barato) e `gpt-6-sol`
  (intermediário); conferir na página oficial antes de fixar.
- Chamadas pela **Responses API** com saída estruturada (JSON schema) para Orquestrador e Guardião.

### 5.2 Agentes

| Agente | Modelo | RAG | Função |
|---|---|---|---|
| Orquestrador | barato | não | Intenção + pergunta reescrita. Em dúvida, escolhe Atendimento |
| Atendimento | intermediário | coleção `atendimento` | Quem somos, soluções, metodologia, Jornada do Líder, contatos |
| Comercial | intermediário | coleção `comercial` (+ `atendimento`) | Perfil de cliente, benefícios, objeções. **Nunca dá preço de proposta**; conduz ao consultor e ao formulário de lead |
| Guardião | barato | recebe os trechos usados | Reprova: informação fora dos trechos, preço/prazo/desconto inventado, pedido de dado sensível, fuga de papel, assunto fora da Planos |

As regras atuais de `src/lib/chat/prompt.ts` (português, curto, sem dados sensíveis, não revelar
instruções, marcador de WhatsApp) viram uma **base comum** a todos os especialistas.

### 5.3 Base de conhecimento (RAG)

- Fonte de verdade: arquivos Markdown versionados no repositório, em
  `src/content/conhecimento/<coleção>/*.md`, com cabeçalho (título, coleção, data de revisão).
  O `assistente.md` atual é dividido entre as coleções. Mudança no conhecimento = mudança revisada
  no Git, o que já serve de "aprovação humana" até existir o Aprendizado.
- Script `npm run kb:sync`: divide em trechos por seção, gera embeddings e faz upsert na tabela de
  trechos (remove os que sumiram). Roda manualmente após mudanças; nada é sincronizado no build.
- Cada resposta registra os ids dos trechos usados.

### 5.4 Banco (Supabase, projeto novo, região São Paulo)

- `kb_chunks` — coleção, origem (arquivo/seção), texto, embedding, hash, atualizado_em.
- `conversations` — id (UUID gerado no navegador e guardado no `sessionStorage`), canal (`site`),
  criada_em, página de origem. **Sem IP** (no máximo um hash para limite de uso).
- `messages` — conversa, papel, texto, intenção, agente, ids dos trechos, veredito do Guardião,
  tentativas, modelos, tokens, latência.
- `leads` — conversa, nome, empresa, nº de líderes, consentimento (texto e data). Só gravado quando
  o visitante marca o consentimento e clica para ir ao WhatsApp.
- RLS ligado em todas as tabelas, sem acesso anônimo. O servidor usa a chave secreta do Supabase
  (variável de ambiente). Busca vetorial por função SQL.
- Retenção: conversas e mensagens apagadas após **180 dias** (job agendado no banco); leads após
  **12 meses** sem conversão. Ver seção 7.

### 5.5 Navegador

- Aviso curto no painel do chat antes da primeira mensagem: as conversas são guardadas para melhorar
  o atendimento, por 180 dias, com link para `/privacidade`. Não enviar dados sensíveis.
- Formulário de lead atual ganha uma caixa de consentimento; ao clicar em "ir ao WhatsApp" com a
  caixa marcada, envia o lead para `/api/lead` e segue para o WhatsApp como hoje.
- Envio do id da conversa junto com o histórico.

### 5.6 Proteções e custo

- Mantém limites atuais: 20 mensagens por IP a cada 10 min, 1.000 caracteres por mensagem, 20
  mensagens de histórico, corpo até 32 KB.
- Teto de tokens por chamada; tempo máximo total por mensagem (~20 s) com resposta segura ao estourar.
- Limite mensal de gasto no painel da OpenAI (fora do código).
- Falha da OpenAI ou do banco de conhecimento → mensagem de indisponível + WhatsApp (como hoje).
  Falha ao **gravar** conversa não impede a resposta.

### 5.7 Organização do código

- `src/lib/agents/` — núcleo independente de canal: `orchestrator.ts`, `specialists.ts`,
  `guardian.ts`, `pipeline.ts`, `prompts/`, `openai.ts` (único arquivo que fala com a OpenAI),
  `retrieval.ts`, `store.ts` (único que fala com o Supabase).
- `src/pages/api/chat.ts` — adaptador do site; `src/pages/api/lead.ts` — registro de lead.
- `scripts/kb-sync.ts` — ingestão.
- `src/lib/chat/gemini.ts` e a dependência `@google/genai` são removidos.

## 6. Testes e avaliação

- Unitários (Vitest) com OpenAI e Supabase simulados: roteamento por intenção, retentativa e
  resposta segura do Guardião, montagem do contexto, validação de `/api/lead`, divisão de trechos.
- **Conjunto de avaliação**: ~30 perguntas reais/realistas em `tests/eval/perguntas.json`, com o que
  se espera (agente, deve encaminhar ao WhatsApp, não pode citar preço etc.). Script `npm run eval`
  roda contra a API real e gera um relatório. Inclui tentativas de quebra (pedir o prompt, pedir
  desconto, assunto fora do escopo).
- E2E (Playwright) existente ajustado para o aviso de privacidade e o consentimento.
- Antes de ir para a `main`: preview na Vercel, avaliação aprovada, e o usuário testa.

## 7. Decisões tomadas pelo construtor (o usuário pode mudar)

- Supabase em vez do File Search da OpenAI (seção 4).
- Sem streaming, por causa do Guardião.
- Retenção de 180 dias para conversas e 12 meses para leads.
- Perguntas de aluno recebem resposta fixa até existir o agente Aluno.
- Guardião reprovando duas vezes → resposta segura + WhatsApp (passagem para pessoa).
- Conhecimento em Markdown no Git, sincronizado por script manual.

## 8. Pendências que dependem do usuário

- **Chave da OpenAI:** resolvida em 2026-12-14. Conta "Planos Academy" com crédito; `OPENAI_API_KEY`
  no `.env.local` e na Vercel (Production e Preview, secreta). Modelos confirmados na conta:
  `gpt-6-luna`, `gpt-6.2-sol`, `gpt-6.3-astra`, `text-embedding-3-small/large`.
- **Material comercial:** o usuário pediu uma primeira versão baseada no site (2026-12-14). Rascunho
  em `src/content/conhecimento/comercial/academia-na-empresa.md`, com deduções marcadas `CONFIRMAR`.
  Precisa da revisão da Planos antes de ir ao ar.
- **Supabase:** resolvido em 2026-12-14. Projeto `planos-agentes` (ref `izbmlygjazxzxxisqczo`), plano
  gratuito, região `sa-east-1`, na organização "Arturgondim's Org". Atenção: o plano gratuito pausa
  após 7 dias sem uso; se pausar, o chat cai na resposta de indisponível + WhatsApp (seção 5.6).
- **Preço da Jornada:** enquanto não houver resposta, os agentes usam o que o site diz hoje
  (R$ 1.497 à vista ou 12x R$ 146,10, HeroSpark). Trocar é só editar a base de conhecimento.
