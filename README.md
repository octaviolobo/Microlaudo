<div align="center">

# 🔬 MicroLaudo

**Geração assistida de laudos de microscopia vaginal e USG transvaginal para ginecologistas**

Da lâmina ao PDF assinado em minutos — não em 15 minutos de Word.

[![Expo SDK](https://img.shields.io/badge/Expo-SDK%2057-000020?logo=expo&logoColor=white)](https://expo.dev)
[![React Native](https://img.shields.io/badge/React%20Native-0.86-61DAFB?logo=react&logoColor=black)](https://reactnative.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0%20strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth%20%2B%20Storage-3ECF8E?logo=supabase&logoColor=white)](https://supabase.com)
[![Platform](https://img.shields.io/badge/plataformas-iOS%20%7C%20Android%20%7C%20Web-informational)](#-plataformas)
[![Site](https://img.shields.io/badge/web-microlaudo.com-0A7EA4)](https://microlaudo.com)
[![License](https://img.shields.io/badge/uso-privado-lightgrey)](#-licença)

[Sobre](#-sobre-o-projeto) •
[Como funciona](#-como-funciona) •
[Stack](#-stack-tecnológica) •
[Arquitetura](#-arquitetura) •
[Instalação](#-instalação-e-uso) •
[Segurança](#-segurança-e-privacidade) •
[Status](#-status-do-projeto)

</div>

---

## 📖 Sobre o projeto

**MicroLaudo** é um aplicativo multiplataforma (iOS, Android e Web) que resolve um problema muito concreto do consultório de ginecologia: transformar o exame de microscopia de conteúdo vaginal (e, desde a Sprint USG, a ultrassonografia pélvica transvaginal) em um **laudo em PDF profissional e padronizado**, sem passar por celular → computador → Word → colar fotos → formatar à mão.

Está em produção: versão web em **[microlaudo.com](https://microlaudo.com)** e app iOS publicado na App Store (aprovado em 27/11/2026). O MicroLaudo é ferramenta de apoio: escores e textos gerados são sugestões editáveis, e o médico revisa e assina o laudo.

| | Antes | Com o MicroLaudo |
|---|---|---|
| ⏱️ Tempo por laudo | ~15 minutos | **~3 minutos** |
| 📱 Fluxo | Foto no celular → transferir → template Word → formatar | Direto do celular ou navegador, do início ao fim |
| 🧮 Cálculo de scores | Manual, sujeito a erro | **Nugent, Amsel, Donders (vaginite aeróbia) e Cibley calculados automaticamente** |
| 🩻 USG transvaginal | Texto digitado do zero | Campos estruturados → parágrafos gerados no padrão do laudo, com volume calculado |
| 🗂️ Histórico | Pastas soltas / e-mail | Busca por paciente/data, laudos versionados |

O produto foi desenhado com **linguagem ubíqua do domínio médico** (ver [`docs/modelo-dominio.md`](docs/modelo-dominio.md)), decisões arquiteturais documentadas ([`docs/DECISOES.md`](docs/DECISOES.md)) e uma auditoria de segurança própria ([`docs/analise-seguranca.md`](docs/analise-seguranca.md)) — não é só um CRUD com upload de imagem.

---

## 🩺 Como funciona

### Laudo de microscopia vaginal: wizard de 7 etapas

```
1. Paciente            →  2. Fotos da lâmina      →  3. Nugent & Amsel
   + contexto clínico       1 a 3 fotos (câmera ou     calculados ao vivo,
   (opcional)               galeria) + coloração       com "Ver referência"

4. Achados             →  5. Escores complementares →  6. Conclusão       →  7. Preview + PDF
   tabela + achados          Donders e Cibley,           atalhos + inserção    download/compartilhar,
   detalhados → texto        "Incluir no laudo"          das referências       finalização e revisões
```

- **Score de Nugent (1991)**: 3 morfotipos (*Lactobacillus*, *Gardnerella/Bacteroides*, *Mobiluncus*) na coloração de Gram; flora normal / intermediária / vaginose bacteriana. É uma coluna gerada pelo próprio Postgres.
- **Critérios de Amsel (1983)**: corrimento homogêneo, *whiff test*, clue cells > 20%, pH > 4,5; ≥ 3 positivos.
- **Escore de vaginite aeróbia de Donders (2002)** e **critérios de Cibley & Cibley (1991)**: sugeridos a partir da ficha, editáveis, entram no laudo só se o médico marcar.
- **Texto da avaliação gerado** a partir dos achados detalhados (em tópicos ou corrido) e **atalhos de conclusão** (Flora I/II/III, VB, vaginite aeróbia, candidíase, vaginose citolítica, atrófica, tricomoníase…). Tudo opcional: quem não preenche a ficha nova gera o mesmo laudo de antes. Regras em [`docs/spec-microscopia-completa.md`](docs/spec-microscopia-completa.md).

### Laudo de USG pélvica transvaginal: 4 etapas

`Paciente → Análise (campos estruturados) → Texto (gerado e editável) → Preview + PDF`. Útero, colo, endométrio, ovários e cavidade pélvica viram parágrafos no padrão do laudo (caixa alta), com volume pelo elipsoide (`C × AP × T × 0,52`). Spec em [`docs/spec-usg-transvaginal.md`](docs/spec-usg-transvaginal.md).

### Comum aos dois

- **PDF adaptativo**: com dados de clínica (nome, CNPJ, endereço, logo), sai com cabeçalho/rodapé institucional; sem eles, sai limpo, só com os dados do médico.
- **Edição pós-finalização**: laudo finalizado volta a rascunho, gera novo PDF e incrementa a revisão, sem consumir a cota grátis de novo.
- **Integração ProDoctor** (opcional, liberada por médico): autofill de paciente e médico solicitante.

---

## 🧱 Stack tecnológica

| Camada | Tecnologia | Por quê |
|---|---|---|
| App (iOS / Android / Web) | **Expo SDK 57** + **React Native 0.86** + **React Native Web** | Uma única codebase para as três plataformas |
| Navegação | **Expo Router** (file-based) | Roteamento tipado (`typedRoutes`), funciona igual em mobile e web |
| Estado global | **Zustand 4** | Stores enxutas (`authStore`, `reportStore`, `doctorStore`, `subscriptionStore`) sem boilerplate de Redux |
| Backend / BaaS | **Supabase** (Postgres + Auth + Storage + Edge Functions) | RLS resolve isolamento multi-tenant e LGPD nativamente, sem servidor próprio |
| Geração de PDF | **jsPDF** (client-side, desenho imperativo) + **expo-print** (USG no mobile) | Ver [decisão documentada](#-decisões-técnicas-de-destaque) — trocado de `@react-pdf/renderer` após quebra de bundling no Metro |
| Cobrança | **Asaas** (web, via Edge Functions) + **RevenueCat / App Store IAP** (iOS) | O status da assinatura é decidido no servidor (webhooks), nunca no client |
| Hospedagem web | **Cloudflare Pages** + Turnstile + Email Routing | Domínio `microlaudo.com`; landing estática em `site/`, Política e Termos gerados no build |
| Internacionalização | **react-i18next** | PT-BR como padrão, `common` / `report` / `clinical` como namespaces, pronto para novos idiomas |
| Tipagem | **TypeScript 6.0 (strict)** | Zero `any` implícito; tipos do banco gerados via `supabase gen types` |
| Linting / formatação | ESLint + Prettier + `eslint-config-expo` | |
| Testes | Jest + `jest-expo` | |

---

## 🏗️ Arquitetura

```
Cliente (Expo — iOS / Android / Web)
        │
        │  supabase-js (tipado com Database do schema)
        ▼
┌───────────────────────────────────────────────┐
│                    Supabase                    │
│  ┌───────────┐  ┌────────────┐  ┌────────────┐ │
│  │   Auth    │  │  Postgres  │  │  Storage   │ │
│  │ email/pwd │  │ RLS FORCE  │  │ 3 buckets  │ │
│  │ Google    │  │ 6 tabelas  │  │  privados  │ │
│  │ Apple     │  └────────────┘  └────────────┘ │
│  └───────────┘  ┌────────────────────────────┐ │
│                 │  Edge Functions (Deno)     │ │
│                 │  billing-* · apple-sync ·  │ │
│                 │  revenuecat-webhook ·      │ │
│                 │  delete-account ·          │ │
│                 │  prodoctor-patients        │ │
│                 └────────────────────────────┘ │
└───────────────────────────────────────────────┘
        ▲                          ▲
  Asaas (webhook)       RevenueCat / App Store (webhook)
```

Projeto na região São Paulo, plano Pro (backups diários). As Edge Functions **não** são publicadas pelo merge: o deploy é manual, a partir do `master`.

**Modelo de dados** (ver diagrama completo em [`arquitetura-microlaudo.mermaid`](arquitetura-microlaudo.mermaid) e domínio em [`docs/modelo-dominio.md`](docs/modelo-dominio.md)):

- `doctors` — perfil do médico (nome, CRM, RQE, dados opcionais de clínica), criado automaticamente no signup via trigger.
- `reports` — o laudo em si, com `report_type` (`microscopia` | `usg_transvaginal`) e `content` JSONB para os campos específicos de cada tipo; `nugent_score` é uma **coluna gerada** pelo próprio Postgres a partir dos morfotipos.
- `report_images` — fotos da lâmina, com constraint de máx. 3 por laudo.
- `audit_log` — trilha de auditoria *append-only*.
- `subscriptions` e `billing_events` — assinatura (Asaas ou Apple) e eventos de webhook idempotentes; o paywall (1 laudo grátis) é aplicado no banco.
- **3 buckets privados** no Storage (`report-images`, `report-pdfs`, `doctor-assets`), acessados exclusivamente via URLs assinadas.

Camadas no código (`src/`):

```
src/
├── lib/          # Lógica pura, sem I/O — nugent, amsel, donders, cibley, usgVolume, textos e PDFs
├── services/     # Efeitos colaterais — Supabase (auth, reports, images, pdf, profile, billing) e RevenueCat
├── stores/       # Estado global (Zustand)
├── components/   # UI reutilizável (ui/ = design system, report/ = wizard, billing/, legal/, auth/)
├── hooks/        # Hooks (useAuth, etc.)
├── constants/    # theme.ts (design tokens), tabelas clínicas, opções de USG, referências, planos
├── i18n/         # Traduções PT-BR / EN
└── types/         # Tipos de domínio + database.ts gerado do schema Supabase
```

A separação **`lib/` (puro) vs. `services/` (I/O)** foi uma decisão deliberada: os escores, os textos gerados e a montagem do PDF não dependem de rede nem de Supabase — podem ser testados isoladamente.

---

## 🔐 Segurança e privacidade

O projeto passou por uma auditoria de segurança própria orientada a OWASP (checklist completo em [`docs/analise-seguranca.md`](docs/analise-seguranca.md)). Alguns pontos:

- **Row Level Security com `FORCE`** em todas as tabelas — cada médico só enxerga seus próprios laudos, mesmo com `service_role` mal configurada.
- **Buckets de Storage 100% privados** — fotos de lâmina, assinaturas, logos e PDFs só são acessíveis via *signed URLs* de curta duração, nunca por URL pública.
- **Erros nunca vazam detalhes internos** — camada `AppError` mapeia toda falha para chaves de i18n; a causa técnica original nunca chega à UI.
- **Segredos fora do controle de versão** — `.env` e `.mcp.json` no `.gitignore`; um vazamento de token de API já foi identificado e corrigido durante o desenvolvimento (ver histórico em [`docs/PROGRESSO.md`](docs/PROGRESSO.md), Sessão 3).
- **Colunas administrativas protegidas** — status da assinatura, cota grátis e flag do ProDoctor só mudam pelo servidor (trigger + webhooks autenticados por token).
- **Borda na Cloudflare** — CSP restrita, Turnstile no login/cadastro da web e regra de WAF para tráfego de fora do Brasil.
- **LGPD por design** — exclusão de conta com remoção total de dados (Edge Function `delete-account`); Política de Privacidade e Termos publicados em [`/privacidade`](https://microlaudo.com/privacidade) e [`/termos`](https://microlaudo.com/termos).

---

## 🧠 Decisões técnicas de destaque

Todo o histórico de decisões e o *porquê* de cada uma está em [`docs/DECISOES.md`](docs/DECISOES.md) e no diário de sessões [`docs/PROGRESSO.md`](docs/PROGRESSO.md). Dois exemplos que mostram o processo de engenharia por trás do projeto:

- **Geração de PDF trocada de biblioteca em pleno desenvolvimento**: a primeira escolha (`@react-pdf/renderer`) quebrava o bundle inteiro do app na web por causa de *subpath exports* incompatíveis com o resolver do Metro. Em vez de forçar um workaround frágil, o projeto migrou para `jsPDF` com importação direta do build browser — decisão registrada para não ser repetida.
- **Coluna dinâmica no PDF**: um bug de sobreposição de texto em rótulos longos (ex.: "Elementos fúngicos (leveduras/hifas)") foi corrigido medindo a largura real do texto em tempo de renderização (`doc.getTextWidth()`) em vez de usar uma coluna de posição fixa — solução que se adapta a qualquer idioma ou tamanho de rótulo.

---

## 🚀 Instalação e uso

### Pré-requisitos

- Node.js 20 LTS
- Conta [Supabase](https://supabase.com) (ou [Supabase CLI](https://supabase.com/docs/guides/cli) para rodar local)
- Expo Go (mobile) ou navegador (web)

### Passo a passo

```bash
# 1. Clonar e instalar dependências
git clone https://github.com/octaviolobo/Microscopia.git microlaudo
cd microlaudo
npm install

# 2. Configurar variáveis de ambiente
cp .env.example .env
# preencher EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_ANON_KEY
# opcionais: EXPO_PUBLIC_TURNSTILE_SITE_KEY, EXPO_PUBLIC_BILLING_CHECKOUT=1

# 3. Aplicar as migrations no seu projeto Supabase
#    Projeto novo e vazio: npx supabase db push
#    Projeto existente (o de produção): rodar só a migration nova no SQL Editor
#    — `npm run db:migrate` bloqueia o push de propósito (ver tabela abaixo)

# 4. Subir o app
npm run dev        # abre o menu do Expo (escolher iOS / Android / Web)
npm run dev:web     # atalho direto para a web
```

### Scripts disponíveis

| Comando | Descrição |
|---|---|
| `npm run dev` / `npm run dev:web` | Sobe o servidor de desenvolvimento Expo |
| `npm run build:ios` / `npm run build:android` | Build de produção via EAS |
| `npm run build:web` | Export estático da web + Política/Termos + landing page (deploy no Cloudflare Pages) |
| `npm run build:legal` | Só gera o HTML da Política e dos Termos |
| `npm run lint` | ESLint em todo o projeto |
| `npm run types` | Checagem de tipos (`tsc --noEmit`) |
| `npm run verify` | `lint` + `types` juntos (gate de qualidade) |
| `npm run test` / `npm run test:watch` | Testes com Jest |
| `npm run db:migrate` | Bloqueado: o histórico de migrations de produção usa outra numeração e o `db push` reaplicaria tudo. Rodar a migration nova no SQL Editor |
| `npm run db:reset` / `db:seed` | Banco local (Docker) |
| `npm run db:types` | Regenera `src/types/database.generated.ts` a partir do projeto linkado (rodar depois de cada migration) |
| `npm run audit` | `npm audit` restrito a dependências de produção |

---

## 📱 Plataformas

| Plataforma | Status |
|---|---|
| 🌐 Web | Em produção em [microlaudo.com](https://microlaudo.com), com cobrança pelo Asaas |
| 🍎 iOS | Publicado na App Store (aprovado em 27/11/2026), assinatura pela App Store via RevenueCat |
| 🤖 Android | Suportado pelo Expo, build via EAS configurado; publicação na Google Play pendente |

---

## 📊 Status do projeto

O desenvolvimento é sessão a sessão, com progresso registrado de forma transparente em [`docs/PROGRESSO.md`](docs/PROGRESSO.md) — incluindo bugs encontrados, decisões revertidas e pendências reais, não só o que "deu certo".

**Concluído:**
- ✅ Autenticação (Supabase Auth): e-mail/senha, Google (OAuth PKCE) e Entrar com Apple, Turnstile na web e tela de completar perfil
- ✅ Schema no Postgres com RLS `FORCE`, 3 buckets privados e colunas administrativas travadas por trigger
- ✅ Design system próprio (WCAG AAA) com tokens em `src/constants/theme.ts`
- ✅ Laudo de microscopia completo (7 etapas): Nugent, Amsel, Donders, Cibley, achados detalhados, texto gerado, atalhos de conclusão e referências
- ✅ Laudo de USG pélvica transvaginal (web e mobile)
- ✅ Fotos pela câmera ou galeria; PDF com upload para o Storage e download/compartilhamento (web e mobile)
- ✅ Histórico: lista, visualização, edição, revisões e retomada de rascunhos
- ✅ Perfil do médico (dados pessoais, clínica, idioma, logo e assinatura)
- ✅ Monetização: 1 laudo grátis, planos de R$ 39,90/mês e R$ 399,90/ano, Asaas na web e App Store no iOS, paywall no banco
- ✅ Domínio `microlaudo.com`, landing page, Política de Privacidade e Termos de Uso publicados; e-mail transacional com domínio próprio
- ✅ App iOS aprovado e publicado na App Store
- ✅ Exclusão de conta (LGPD) e integração ProDoctor por flag
- ✅ Supabase em São Paulo, plano Pro com backups diários
- ✅ Testes unitários (escores, textos gerados, PDFs, USG, validação, cobrança, stores)

**Em aberto:**
- ⏳ Publicação na Google Play
- ⏳ Revisão clínica dos textos e atalhos da microscopia completa
- ⏳ NFS-e automática e revisão jurídica da Política e dos Termos
- ⏳ Monitoramento de erros (Sentry, sem dado de paciente) e atualizações OTA (EAS Update)
- ⏳ Features futuras: personalização do laudo, plano empresa, assinatura digital ICP-Brasil (ver [`docs/backlog.md`](docs/backlog.md))

O histórico sessão a sessão está em [`docs/PROGRESSO.md`](docs/PROGRESSO.md).

---

## 📂 Estrutura completa do repositório

```
microlaudo/
├── app/            # Telas (Expo Router) — (auth)/, (tabs)/, report/, report-usg/, plans
├── src/            # Código-fonte (lib, services, stores, components, hooks, i18n, types)
├── supabase/       # Migrations SQL (001–018), Edge Functions e config do Supabase CLI
├── site/           # Landing page estática (microlaudo.com)
├── design-system/  # Design system documentado (tokens, telas de referência)
├── docs/           # Arquitetura, modelo de domínio, decisões, backlog, auditoria de segurança
├── __tests__/      # Testes Jest
└── scripts/        # Build da web (Política/Termos, assets, landing), setup e seed
```

Documentação de apoio para quem quiser entender o projeto a fundo:

- [`docs/arquitetura.md`](docs/arquitetura.md) — visão geral de produto, requisitos funcionais e não-funcionais
- [`docs/modelo-dominio.md`](docs/modelo-dominio.md) — glossário e entidades do domínio médico
- [`docs/DECISOES.md`](docs/DECISOES.md) — ADRs (Architecture Decision Records)
- [`docs/analise-seguranca.md`](docs/analise-seguranca.md) — checklist OWASP e superfícies de ataque
- [`docs/estrutura-pastas.md`](docs/estrutura-pastas.md) — justificativa de cada pasta do projeto
- [`docs/spec-microscopia-completa.md`](docs/spec-microscopia-completa.md) e [`docs/spec-usg-transvaginal.md`](docs/spec-usg-transvaginal.md) — regras clínicas de cada laudo
- [`docs/pagamentos-asaas.md`](docs/pagamentos-asaas.md) e [`docs/pagamentos-apple.md`](docs/pagamentos-apple.md) — cobrança na web e no iOS
- [`docs/deploy-cloudflare.md`](docs/deploy-cloudflare.md) — deploy da web, domínio e e-mail
- [`CONVENTIONS.md`](CONVENTIONS.md) — convenções de nomenclatura, tipagem e banco de dados

---

## 📄 Licença

Projeto privado (`"private": true`). Todos os direitos reservados ao autor — código disponibilizado neste repositório apenas para fins de avaliação e portfólio.

---

<div align="center">

Feito por **Octavio Lobo**

</div>
