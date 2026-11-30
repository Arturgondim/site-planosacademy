# Site Planos Academy — Design

Data: 2026-11-30 · Status: **aprovado pelo usuário** em 2026-11-30

## 1. Intenção e porquê

O site atual (https://www.planos.academy, feito no Wix) está feio e desatualizado. Ele não representa
uma empresa de educação corporativa com atuação desde 2005. O objetivo é refazê-lo com **todo o
conteúdo existente**, mas com visual moderno, tecnológico e cinematográfico, com animações que prendam
a atenção. O site também ganha um **assistente de IA** para dúvidas e um **atalho para o WhatsApp**.

- **Público principal:** empresas (RH e diretoria) que contratam a "Academia na sua Empresa". É a maior
  fonte de faturamento e de contatos.
- **Público secundário:** profissionais que compram a "Jornada do Líder" por conta própria.
- **Conversão principal:** o visitante B2B chega ao WhatsApp do consultor pedindo proposta.
- **Conversão secundária:** a compra da Jornada do Líder no checkout da HeroSpark.

## 2. Objetivos, não-objetivos e anti-objetivos

**Objetivos**
- Passar autoridade e modernidade logo na primeira tela.
- Reaproveitar todo o conteúdo real do site atual: soluções, metodologia 70/20/10 e THOR, números,
  depoimentos, Jornada do Líder, FAQ e contatos.
- Assistente de IA que tira dúvidas **só** com base em informações verdadeiras da Planos e leva o
  interessado ao WhatsApp com uma mensagem já preenchida.
- Publicar primeiro num endereço provisório da Vercel (`*.vercel.app`), para aprovação interna.

**Não-objetivos (nesta fase)**
- Trocar o domínio planos.academy. Isso só acontece após a aprovação dos superiores e fica fora deste
  escopo, exceto pelos redirecionamentos já previstos (seção 6).
- Área do aluno e login. Ela continua em https://cursos.planos.academy (Toolzz), e o site só aponta
  para lá.
- Checkout próprio. A compra continua na HeroSpark.
- Blog, CMS, painel administrativo, formulários com banco de dados, CRM.
- Guardar as conversas do assistente.

**Anti-objetivos (seria fracasso mesmo funcionando)**
- O assistente inventar preço, prazo, promessa ou informação que não está no texto de referência.
- Um site bonito, mas lento: vídeos pesados travando o celular ou nota ruim no PageSpeed.
- Animação que atrapalha a leitura ou o caminho até o WhatsApp.
- Publicar dados não confirmados como se fossem reais: números, CNPJ, depoimentos inventados.

## 3. Restrições

- **Tecnologia:** **Astro**, com hospedagem na **Vercel** e o adaptador `@astrojs/vercel` para a
  rota de servidor do assistente. Decisão do usuário.
- **IA:** **Google Gemini**, escolhido pelo custo. A chave fica só no servidor, em variável de
  ambiente da Vercel, nunca no navegador. O usuário cria a chave.
  - **Na demonstração**, a chave pode ser do **plano gratuito**, decisão do usuário. Nessa fase só os
    superiores acessam o link. A página de privacidade da demonstração avisa que, no plano gratuito,
    o Google pode usar as mensagens para melhorar os modelos dele.
  - **Antes de o site ir ao ar no domínio oficial**, a chave **precisa** passar para o plano pago, e
    o aviso sai da política. O site deve ler o modelo e a chave de variáveis de ambiente, para que a
    troca não exija mudar código.
- **Contas:** no início, tudo fica nas contas pessoais do usuário que já estão cadastradas (Vercel e
  GitHub). Depois, o projeto será **transferido** para contas da empresa. Por isso, nada pode ficar
  preso à conta pessoal: configuração em arquivos do repositório, variáveis de ambiente
  documentadas num `.env.example` e nenhum recurso pago exclusivo da conta pessoal.
- **Medição:** **Vercel Web Analytics**, que é gratuito, não usa cookies e por isso dispensa o aviso
  de cookies da LGPD. Ele mede visitas por página, origem e dispositivo. A contagem de cliques no
  WhatsApp como evento personalizado exige o plano Pro da Vercel. O código já deve disparar esses
  eventos ("whatsapp_click" com a origem: topo, assistente, botão flutuante, chamada final), para que
  passem a contar automaticamente se a conta for para o Pro. Google Analytics ou Meta Pixel ficam
  para depois, junto com um aviso de cookies.
- **WhatsApp oficial:** +55 71 99963-3980 (`5571999633980`).
- **LGPD:** é obrigatório ter uma página de política de privacidade e o link para ela em todas as
  páginas.
- **Idioma:** apenas português do Brasil.
- **Sem repositório nem stack anterior.** O app Next.js em `IP\planos-academy` foi só um teste e não
  deve ser reaproveitado.

## 4. Abordagens consideradas

| Abordagem | Prós | Contras |
|---|---|---|
| **Astro (escolhida)** | Gera HTML estático rápido e bom para SEO. O HTML do modelo aprovado entra quase direto. Menu, assistente e botões flutuantes viram componentes reaproveitados. Tem rota de servidor na Vercel para esconder a chave do Gemini. | Exige aprender uma ferramenta nova, embora simples. |
| HTML puro + 1 função serverless | Zero ferramentas. O modelo v10 já é quase o site. | Menu, assistente e rodapé repetidos em cada página. A manutenção piora a cada página nova. |
| Next.js | Robusto e nativo da Vercel. | Pesado para um site de apresentação. A Planos não usa Next.js, então o argumento do "mesmo padrão" não vale. |

**Escolhida: Astro.** Une a simplicidade do HTML já aprovado à reutilização de componentes entre as
páginas, e tem suporte de primeira na Vercel. O usuário escolheu esta opção.

## 5. Direção visual (aprovada)

**Referência obrigatória:** o modelo aprovado
`.superpowers/brainstorm/527-1796025967/content/home-v10.html`, servido pelo companheiro visual. Ele é
a especificação visual da página inicial: reproduzir layout, tipografia, cores, animações e textos,
salvo onde este documento disser outra coisa.

- **Inspiração:** Deloitte (principal), Finscale, Strattum.
- **Clima:** cinematográfico e escuro.
- **Paleta "grafite + verde":** fundo `#0b0e0d` e `#101412`, texto `#f1f4ef`, secundário `#c3cbc0`,
  apagado `#7f897f`, linhas `#1f2623`. Destaque no verde da marca `#8dc63f`, com variante escura
  `#5e8f22`. Azul-marinho da marca `#13284d` em pontos como o anel e os detalhes da logo.
- **Tipografia:** *Fraunces* (serifada, peso 300, itálico verde nas palavras de destaque) para títulos
  e números. *Inter* para texto corrido e interface. As duas vêm do Google Fonts, carregadas pelo
  próprio site.
- **Logo:** é a original da Planos Academy. Há duas versões com fundo transparente, já geradas a partir
  do arquivo em alta (2560 px) da área do aluno: `logo-hd-hero.png` (branco e verde, para o vídeo) e
  `logo-hd-cor.png` (marinho e verde, para o menu branco). Ambas estão em
  `.superpowers/brainstorm/527-1796025967/content/`. Se surgir um SVG oficial, ele substitui as duas.
- **Grão de filme** sutil sobre a página inteira.
- **Não há rodapé tradicional.** Fica só uma linha legal no fim: copyright, Instituto Planos, CNPJ,
  política de privacidade e termos.

## 6. Estrutura do site

### Páginas
| Rota | Conteúdo | Observação |
|---|---|---|
| `/` | Página inicial B2B (seção 7) | Substitui a home e a "Corporate" atuais |
| `/jornada-do-lider` | Página de vendas da Jornada do Líder | Substitui a `/jl` atual |
| `/privacidade` | Política de privacidade | Exigência da LGPD |
| `/termos` | Termos de uso (curto) | Linkado na linha legal |

### Redirecionamentos permanentes (301), para quando o domínio for trocado
`/paraempresas` → `/`, `/jl` → `/jornada-do-lider`, `/sobre` → `/#sobre` (ou `/`).

### Páginas do Wix que ficam de fora desta versão
O mapa do site do Wix lista também: `/semanadalideranca`, `/semanda-da-lideranca-parabens`,
`/escola-de-negocios`, `/online`, `/copia-desenvolvimento-humano`, `/cópia-jornada-do-líder`,
`/jl-gravadas`, `/transmissões`, `/podcast`, `/blog` (com posts de 2020), `/book-online` e
`/pdlasdab`.

Elas **ainda estão em uso**, mas o usuário decidiu fazer esta versão sem elas, porque devem ser
trocadas. A estrutura em Astro precisa facilitar a criação de novas páginas no mesmo visual
(layout e componentes reutilizáveis).

**Bloqueio antes de trocar o domínio:** cada uma dessas rotas precisa ter uma página nova ou um
redirecionamento decidido com o usuário, para ninguém cair numa página de erro.

### Menu
Para empresas (`/#solucoes`) · Jornada do Líder (`/jornada-do-lider`) · Metodologia (`/#metodo`) ·
Cases (`/#cases`) · Área do aluno (https://cursos.planos.academy) · botão "Fale com um consultor"
(WhatsApp).

- O menu fica **transparente sobre o vídeo**, sem logo, com links brancos.
- Ao rolar além do topo, ele fica **branco**, mostra a logo colorida e os links ficam marinho.

## 7. Página inicial: seções (na ordem do modelo v10)

1. **Topo cinematográfico:** vídeo de fundo em loop, sem som, escurecido. Por cima, a logo grande
   centralizada e o título *"Líderes não nascem prontos. Eles são desenvolvidos."*, que entra palavra
   por palavra, com a segunda frase em itálico verde. Depois vêm o subtítulo e dois botões: "Quero uma
   Academia na minha empresa" (WhatsApp) e "Conhecer a Jornada do Líder". Abaixo deles fica a
   **caixa de pergunta à IA**, que digita exemplos sozinha e tem sugestões clicáveis. Ao clicar ou
   digitar, ela abre o assistente com a pergunta. Por último, um indicador de rolagem.
2. **Clientes:** faixa rolando com os nomes Hospital Aristides Maltez, CCR, ERB Brasil, MDC Energia,
   Laboratório Multimagem e N&A Consultants.
3. **Impacto:** a frase-manifesto, cujas palavras acendem conforme a rolagem. Abaixo, quatro números
   com contador animado e uma linha verde se desenhando sobre cada um.
4. **Soluções:** título fixo à esquerda e três cartões com vídeo à direita, numerados 01, 02 e 03:
   Academia na sua Empresa, Jornada do Líder, Seminários e programas. No hover, o vídeo dá zoom.
5. **Metodologia:** um anel 70/20/10 que se desenha, com legenda e o selo THOR (Tecnologia Humanista
   Orientada a Resultados). Incorpora o conteúdo resumido da página "Sobre" atual (desde 2005, Brasil
   e exterior), com âncora `#sobre`.
6. **Cases:** um depoimento grande rotativo a cada 6 s, com abas por empresa e barra de progresso.
7. **Jornada do Líder:** faixa com vídeo de fundo e cartão de vidro com preço, botão de compra e
   garantia. Leva a `/jornada-do-lider`.
8. **Chamada final:** frase grande, brilho pulsante e botões "Solicitar proposta pelo WhatsApp" e
   "Perguntar ao assistente".
9. **Linha legal.**

**Elementos flutuantes, em todas as páginas:** o botão do assistente (ícone de balão com faísca verde
e borda verde girando), o botão do WhatsApp e um cartão de boas-vindas. O cartão aparece depois de
cerca de 2 s, mostra "digitando…" e então a mensagem *"Quer desenvolver os líderes da sua empresa? Me
conte o desafio do seu time e eu explico como a Academia pode ajudar."*. Ele tem respostas rápidas e
botão de fechar. Depois de fechado, não reaparece na mesma visita.

## 8. Página `/jornada-do-lider`

Ela segue a mesma linguagem visual da home. Usa o conteúdo da página `/jl` atual:
- promessa ("Sua jornada completa para revelar o melhor líder que você pode ser");
- para quem é: quem quer iniciar carreira de liderança ou aperfeiçoá-la;
- cerca de 20 h de jornada;
- módulos;
- mentores ("Líderes especializados em treinar líderes", "consultores com experiência executiva
  pregressa");
- os 7 depoimentos ("Cases de Sucesso");
- números (+100 organizações, +600 seminários e programas, +20.000 participantes, 100% nos
  indicariam);
- FAQ: suporte por WhatsApp em horário comercial, acesso a treinadores com resposta em até 48 h,
  reembolso em até 7 dias pedido pelo WhatsApp;
- preço, com o botão "Iniciar minha jornada" levando a https://pay.herospark.com/jornada-do-lider-63707.

Hoje os módulos e os nomes dos mentores só existem como imagem no site atual, e é preciso obtê-los
(seção 12).

## 9. Assistente de IA

**Funções:** (1) tirar dúvidas; (2) levar o cliente ao WhatsApp.

- **Fonte de verdade:** um texto de referência em Markdown no repositório, por exemplo
  `src/content/assistente.md`, escrito a partir do conteúdo real e **revisado pelo usuário antes de
  ir ao ar**. Ele cobre soluções, metodologia, Jornada (preço, duração, garantia, suporte), formatos,
  público, contatos e área do aluno.
- **Regras do assistente**, em instruções de sistema:
  - responder só com base no texto de referência e em português;
  - ser curto e cordial;
  - se não souber, dizer que não sabe e oferecer o consultor;
  - nunca inventar preço, prazo, desconto ou garantia;
  - não falar de assuntos fora da Planos.
- **Ida ao WhatsApp:** quando o visitante demonstrar interesse em proposta, preço para empresa ou
  falar com alguém, o assistente pede **nome, empresa e tamanho do time (nº de líderes)**. Em seguida
  mostra um botão que abre `https://wa.me/5571999633980?text=…` com a mensagem preenchida, por
  exemplo: "Olá! Sou {nome}, da {empresa}. Temos cerca de {n} líderes e gostaria de saber sobre a
  Academia." O visitante pode pular esses dados e ir direto ao WhatsApp.
- **Arquitetura:** a interface do chat roda no navegador. Uma rota de servidor do Astro na Vercel,
  por exemplo `/api/chat`, chama o Gemini com a chave em variável de ambiente e devolve a resposta
  em streaming. O histórico da conversa fica só no navegador, durante a visita.
- **Privacidade:** o site não grava as conversas em lugar nenhum. A política de privacidade explica
  que as mensagens são processadas pelo Google Gemini para gerar as respostas e que os dados enviados
  ao WhatsApp seguem para a Planos.
- **Proteção contra abuso:** limite de tamanho da mensagem e de mensagens por conversa, e limite
  simples de requisições por IP na rota, para o custo não disparar.

## 10. Desempenho, acessibilidade e SEO

- **Vídeos:** comprimidos (MP4/H.264 e, de preferência, WebM), com imagem de capa (`poster`) e
  `preload` baixo. No celular, use versões menores ou só a imagem de capa. Respeite
  `prefers-reduced-motion`: sem vídeo e sem animações fortes nesse caso.
- **Animações:** CSS e JavaScript leves, como no modelo, sem bibliotecas pesadas, salvo necessidade.
- **SEO:**
  - título e descrição por página;
  - Open Graph com imagem;
  - textos reais em HTML (nada de texto dentro de imagem, como no site atual);
  - `alt` descritivo nas imagens;
  - sitemap.
- **Contraste e foco visível**, e navegação por teclado no chat.
- **Responsivo:** o modelo foi pensado para desktop, e a versão de celular precisa ser cuidada.

## 11. O que o usuário decidiu (como decidiu)

- Refazer o site com todo o conteúdo atual, foco B2B, mais assistente de IA e WhatsApp.
- Visual: o modelo v10 aprovado (fundo grafite + verde, topo cinematográfico com vídeo, fonte
  serifada, logo no topo, sem rodapé, ícone de balão para a IA).
- O assistente tira dúvidas e leva ao WhatsApp. Usa Gemini.
- Astro na Vercel, primeiro em endereço provisório. O domínio só muda após aprovação dos superiores.
- Contas pessoais (Vercel e GitHub) no início, com transferência para a empresa depois. O usuário
  cria a chave do Gemini, gratuita na demonstração.
- A demonstração vai com conteúdo provisório, fora do Google. CNPJ: 52.100.659/0001-13.
- As páginas extras do Wix ficam para depois.
- Medir resultados: sim (Vercel Web Analytics).

## 12. Pendências de conteúdo (o usuário precisa fornecer)

**Demonstração com conteúdo provisório:** decisão do usuário. A primeira versão na Vercel pode ir ao
ar com os itens abaixo ainda provisórios, desde que:
- fique **fora do Google**, com `noindex` em todas as páginas e `robots.txt` bloqueando tudo
  enquanto não estiver no domínio oficial;
- o link seja compartilhado só com os superiores;
- cada conteúdo provisório fique centralizado em um arquivo de dados ou de conteúdo, fácil de
  trocar, e marcado com `TODO-CONTEUDO` no código.

Antes da troca de domínio, nenhum item provisório pode continuar no site.

0. **CNPJ: 52.100.659/0001-13**, informado pelo usuário. Entra na linha legal, ainda sem razão social.
2. **Preço à vista da Jornada:** o site diz R$ 1.497 e o checkout cobra R$ 1.500. Qual vale?
3. **Números a confirmar.** O site atual se contradiz: "4 anos de atuação" vs. "desde 2005" e
   "+20 empresas" vs. "+100 organizações". O modelo usa +20.000, +600, +100 e 100%.
4. **Textos reais dos depoimentos.** Só o de Washington Couto é conhecido. Os demais do modelo são
   ilustrativos e **não podem ir ao ar**. Se não houver texto, entram só nome, cargo e empresa, ou o
   depoimento sai.
5. **Módulos da Jornada e nomes e fotos dos mentores** (hoje só em imagem no Wix).
6. **Vídeos.** Os do modelo são do Mixkit, cuja versão gratuita parece ser só para uso pessoal.
   Opções: vídeo real de um treinamento da Planos (preferível) ou vídeo com licença comercial
   comprado (Envato, Pexels/Shutterstock etc.).
7. **Logo em SVG**, se existir (opcional).

## 13. Deixado para quem for construir

Decisões já tomadas no lugar do usuário, que ele pode revisar:
- **A página `/jornada-do-lider`, a versão de celular e a janela aberta do chat** não têm modelo.
  Elas são desenhadas pelo construtor na mesma linguagem do modelo v10, e o usuário revisa na versão
  de demonstração, sem uma rodada separada de modelos.
- **Limite de abuso do assistente:** um limite simples na rota (tamanho e quantidade de mensagens,
  mais um limite por IP em memória, aceitável na demonstração) e um **teto de gasto** na conta do
  Gemini. Um armazenamento compartilhado, como Upstash, só entra se o uso real exigir.

- A estrutura de pastas do projeto Astro, a organização dos componentes e o nome das rotas internas.
- A biblioteca de chat. O plano é usar algo leve ou feito à mão e o SDK oficial do Gemini ou o AI SDK.
- O modelo exato do Gemini: a opção "Flash" mais barata que responda bem.
- Como fazer a limitação de requisições.
- A compressão e os formatos dos vídeos.
- O texto da política de privacidade e dos termos, baseado em modelo padrão para a LGPD, com revisão
  do usuário.
- Como evitar o "flash" do menu e da logo ao carregar.
