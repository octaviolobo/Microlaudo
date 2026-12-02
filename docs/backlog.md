# Backlog Completo — MicroLaudo (Vibecoding Estruturado)

**Modelo de trabalho:** Você direciona, eu coido, você testa no celular/browser, me dá feedback, eu corrijo.

---

## Como ler este backlog

**Sessão** = uma conversa comigo onde eu implemento uma ou mais features. Cada sessão produz código funcional que você testa.

**Tempo por sessão:** ~30-60 min da sua parte (explicar o que quer + testar o resultado). Do meu lado, eu gero o código na hora.

**O que SÓ VOCÊ pode fazer** (marcado com 👤): criar contas, configurar dashboards, testar no celular físico, submeter nas lojas, decisões de negócio. Essas tarefas têm tempo real estimado.

**O que EU faço** (marcado com 🤖): escrever código, criar migrations, configurar arquivos, gerar templates, escrever testes.

---

## Fase 0 — Fundação

| # | Feature | Quem faz o quê | Sessões | 👤 Tempo seu |
|---|---------|----------------|---------|-------------|
| F00 | **Criar projeto Expo** | 🤖 Eu gero os comandos exatos e configs. 👤 Você roda no terminal. | 1 | 20 min |
| F01 | **Configurar projeto** | 🤖 Eu crio: tsconfig, ESLint, Prettier, aliases, .env.example, .gitignore, estrutura de pastas inteira. | 1 | 10 min (rodar comandos) |
| F02 | **Supabase setup** | 👤 Você cria conta em supabase.com e projeto. 🤖 Eu gero todas as migrations, config.toml, e comandos. 👤 Você roda. | 1 | 30 min |
| F03 | **Navegação base** | 🤖 Eu crio todos os layouts e telas placeholder do Expo Router. Você testa navegação no celular/browser. | 1 | 15 min (testar) |
| F04 | **i18n + Zustand setup** | 🤖 Eu crio tudo: config i18n, stores vazias, arquivos de tradução. | 1 | 5 min (verificar) |

**Fase 0: 5 sessões · ~1.5h do seu tempo · 1 semana**

---

## Fase 1 — Auth e Perfil

| # | Feature | Quem faz o quê | Sessões | 👤 Tempo seu |
|---|---------|----------------|---------|-------------|
| F05 | **Migrations: doctors + audit_log** | 🤖 Eu escrevo todo o SQL (tabelas, RLS, policies, FORCE). 👤 Você roda `db:migrate`. | 1 | 10 min |
| F06 | **Auth service + Login + Cadastro + Esqueci senha** | 🤖 Eu crio tudo junto: services/auth.ts, tela de login, cadastro, recuperação de senha, guarda de rota. | 1 | 20 min (testar fluxo) |
| F07 | **Supabase Auth config** | 👤 Você configura no Supabase Dashboard: habilitar e-mail/senha, ativar confirmação de e-mail, rate limiting. 🤖 Eu te dou o passo-a-passo exato com screenshots. | 1 | 20 min |
| F08 | **Componentes UI base** | 🤖 Eu crio: Button, Input, Checkbox, Select, todos estilizados e consistentes. | 1 | 10 min (olhar visual) |
| F09 | **Tela de Perfil** | 🤖 Eu crio: formulário completo (CRM, RQE, clínica opcional), services/profile.ts, validação. | 1 | 15 min (testar) |

**Fase 1: 5 sessões · ~1.5h do seu tempo · 1 semana**

---

## Fase 2 — Fluxo do Laudo (core)

| # | Feature | Quem faz o quê | Sessões | 👤 Tempo seu |
|---|---------|----------------|---------|-------------|
| F10 | **Migrations: reports + report_images** | 🤖 Eu escrevo todo o SQL. | 1 | 10 min |
| F11 | **Service + Store de laudos + tipos** | 🤖 Eu crio: services/reports.ts, reportStore, types/report.ts. | 1 | 5 min |
| F12 | **Step 1: Dados do Paciente** | 🤖 Eu crio tela completa: formulário, date picker, validação, integração com store. | 1 | 15 min (testar) |
| F13 | **Step 2: Fotos (câmera + galeria + crop + grid)** | 🤖 Eu crio: PhotoPicker, ImageCropper, PhotoGrid, tela completa. | 2 | 30 min (testar câmera no celular) |
| F14 | **Upload de fotos para Storage** | 🤖 Eu crio: services/images.ts, bucket, policies. | 1 | 10 min |
| F15 | **Step 3: Achados Microscópicos** | 🤖 Eu crio: Select qualitativo, FindingsForm (11 achados), descrição livre, tela completa. | 1 | 15 min (validar campos com a médica) |
| F16 | **Step 4: Nugent + Amsel** | 🤖 Eu crio: NugentCalculator, AmselCriteria, lib/nugent.ts, lib/amsel.ts + testes. Tela completa. | 1 | 15 min (testar cálculos) |
| F17 | **Step 5: Conclusão + referência** | 🤖 Eu crio tela com conclusão e referência bibliográfica. | 1 | 10 min |
| F18 | **Lógicas puras + testes** | 🤖 Eu crio: validators, description-generator, format + todos os testes unitários. | 1 | 5 min (rodar npm test) |
| F19 | **StepIndicator + navegação entre steps** | 🤖 Eu crio: progress bar, lógica próximo/voltar, validação por step. | 1 | 10 min |

**Fase 2: 11 sessões · ~2h do seu tempo · 2-3 semanas**

---

## Fase 3 — PDF

| # | Feature | Quem faz o quê | Sessões | 👤 Tempo seu |
|---|---------|----------------|---------|-------------|
| F20 | **Setup @react-pdf/renderer** | 🤖 Eu instalo, configuro, gero PDF de teste. | 1 | 10 min |
| F21 | **Template do PDF completo** | 🤖 Eu replico o template: cabeçalho condicional, dados, fotos, achados, scores, conclusão, referência, assinatura, rodapé condicional. 3 variações. | 2 | 30 min (comparar com template, pedir ajustes) |
| F22 | **Step 6: Preview + Download + Finalizar** | 🤖 Eu crio: preview, download (mobile+web), upload Storage, audit_log. | 1 | 20 min (testar gerar e baixar) |

**Fase 3: 4 sessões · ~1h do seu tempo · 1 semana**

---

### ✅ MARCO: MVP validável (Semana ~7)
App funcionando: login → criar laudo → fotos → achados → Nugent/Amsel → conclusão → PDF.
Pronto para a médica parceira testar.

---

## Fase 4 — Histórico e Edição

| # | Feature | Quem faz o quê | Sessões | 👤 Tempo seu |
|---|---------|----------------|---------|-------------|
| F23 | **Tela de Histórico + busca** | 🤖 Eu crio: lista, ReportCard, busca, filtros. | 1 | 15 min |
| F24 | **Visualizar + Reimprimir** | 🤖 Eu crio: preview do PDF do histórico, botão reimprimir. | 1 | 10 min |
| F25 | **Editar laudo finalizado** | 🤖 Eu crio: fluxo completo de edição com revisão + audit_log. | 1 | 15 min |
| F26 | **Continuar rascunho** | 🤖 Eu crio: carregar rascunho no store, ir para step correto. | 1 | 10 min |

**Fase 4: 4 sessões · ~50min do seu tempo · 1 semana**

---

## Fase 5 — Perfil Completo

| # | Feature | Quem faz o quê | Sessões | 👤 Tempo seu |
|---|---------|----------------|---------|-------------|
| F27 | **Upload logo + assinatura + referência padrão** | 🤖 Eu crio tudo junto: uploads, buckets, policies, campos no perfil. | 1 | 15 min |

**Fase 5: 1 sessão · ~15min · 1 dia**

---

## Fase 6 — Auth Social

| # | Feature | Quem faz o quê | Sessões | 👤 Tempo seu |
|---|---------|----------------|---------|-------------|
| F28 | **Google Sign-In** | 👤 Cria projeto Google Cloud + configura OAuth (eu te guio). 🤖 Eu implemento no app. | 1 | 45 min |
| F29 | **Apple Sign-In** | 👤 Cria Apple Developer Account + configura (eu te guio). 🤖 Eu implemento. | 1 | 1h |

**Fase 6: 2 sessões · ~2h do seu tempo · 1 semana**

---

## Fase 7 — Monetização

| # | Feature | Quem faz o quê | Sessões | 👤 Tempo seu |
|---|---------|----------------|---------|-------------|
| F30 | **RevenueCat setup** | 👤 Cria contas (RevenueCat, App Store Connect, Google Play Console), configura produtos. 🤖 Eu integro SDK. | 2 | 2h |
| F31 | **Stripe setup (web)** | 👤 Cria conta Stripe, configura produtos. 🤖 Eu integro checkout. | 1 | 30 min |
| F32 | **Tela de Planos + Paywall** | 🤖 Eu crio tudo: tela de planos, paywall, subscriptionStore. | 1 | 15 min |
| F33 | **Edge Functions (trial + webhook)** | 🤖 Eu crio: check-trial, payment-webhook, validação HMAC. | 1 | 10 min |
| F34 | **Testar fluxo de pagamento** | 👤 Você testa todos os cenários em sandbox. | 1 | 1h |

**Fase 7: 6 sessões · ~4h do seu tempo · 2 semanas**

---

## Fase 8 — i18n

| # | Feature | Quem faz o quê | Sessões | 👤 Tempo seu |
|---|---------|----------------|---------|-------------|
| F35 | **Extrair strings + tradução EN + seletor idioma** | 🤖 Eu faço tudo. | 1 | 15 min |

**Fase 8: 1 sessão · ~15min · 1 dia**

---

## Fase 9 — Polimento

| # | Feature | Quem faz o quê | Sessões | 👤 Tempo seu |
|---|---------|----------------|---------|-------------|
| F36 | **Testes unitários completos** | 🤖 Eu escrevo todos. | 1 | 5 min |
| F37 | **Teste RLS cruzado** | 🤖 Eu escrevo testes de isolamento. | 1 | 5 min |
| F38 | **Loading states + erros + empty states** | 🤖 Eu adiciono em todas as telas. | 1 | 15 min |
| F39 | **Responsividade web** | 🤖 Eu ajusto layouts. | 1 | 15 min |
| F40 | **Ícone + Splash + Onboarding** | 🤖 Eu crio tudo. 👤 Você me manda logo se tiver, senão eu gero placeholder. | 1 | 15 min |

**Fase 9: 5 sessões · ~1h do seu tempo · 1 semana**

---

## Fase 10 — Legal e Lançamento

| # | Feature | Quem faz o quê | Sessões | 👤 Tempo seu |
|---|---------|----------------|---------|-------------|
| F41 | **Política de Privacidade + Termos** | 🤖 Eu gero drafts completos. 👤 Você revisa. | 1 | 30 min |
| F42 | **Exclusão de conta** | 🤖 Eu implemento cascade delete completo. | 1 | 15 min |
| F43 | **Contas de desenvolvedor** | 👤 Você cria Apple Dev ($99/ano) + Google Play ($25). | 0 | 1-2h + espera 1-7 dias |
| F44 | **Build iOS + TestFlight** | 🤖 Eu configuro EAS Build. 👤 Você roda + configura certificados (eu te guio). | 1 | 1h |
| F45 | **Build Android + Deploy web** | 🤖 Eu configuro tudo. 👤 Você roda builds + conecta repo ao Vercel. | 1 | 30 min |
| F46 | **Beta com médica parceira** | 👤 Ela testa. 👤 Você coleta feedback. 🤖 Eu corrijo. | 3 | 2-3h (ao longo de 1-2 semanas) |
| F47 | **Migrar para produção** | 🤖 Eu gero checklist. 👤 Você executa + verifica segurança. | 1 | 30 min |
| F48 | **Submit App Store** | 🤖 Eu gero textos de listing. 👤 Você faz screenshots + submete. | 1 | 1-2h + espera review |
| F49 | **Submit Play Store** | 🤖 Eu gero textos. 👤 Você submete. | 1 | 30 min |

**Fase 10: 10 sessões · ~8h do seu tempo · 3-4 semanas (inclui esperas)**

---

## Sprint USG-Web — Laudo de USG só na versão web (antes do lançamento oficial)

**Objetivo:** colocar no ar, rápido, um segundo tipo de laudo (USG) **apenas na web**, sem mexer no fluxo de microscopia nem no mobile. No lançamento oficial, o mobile ganha a feature trocando uma flag.

**Estratégia:** mesma codebase, tudo mergeado no `master`, com **trava por plataforma** (`Platform.OS === 'web'`) — sem branch longo separado. Padrão já usado em `services/pdf.ts`, `images.ts`, `AssetUploader.tsx`.

**Hospedagem web:** Cloudflare Pages (substitui o Vercel previsto no F45).

### Pré-requisitos (👤)

- [x] **Definir qual USG entra primeiro** → **USG pélvica transvaginal**.
- [x] **Modelo de laudo real** → recebido; estrutura documentada em [`spec-usg-transvaginal.md`](spec-usg-transvaginal.md).
- [x] **Decisões da spec**: CPF e cartão SUS opcionais, sem endereço; **sem imagens**; referências de volume com padrão editável. SIGTAP mantido no PDF.
- [ ] **Assinar Supabase Pro** (~US$ 25/mês) antes de uso com paciente real: o Free pausa após ~7 dias sem requisições, **não tem backup** e só tem 1 GB de Storage. Dados de saúde (LGPD) não podem ficar sem backup.

| # | Feature | Quem faz o quê | Sessões | 👤 Tempo seu |
|---|---------|----------------|---------|-------------|
| U01 | ✅ **Migration `014_report_types.sql`** | 🤖 `reports.report_type` (default `'microscopia'`, CHECK com os tipos) + `reports.content JSONB` para campos específicos do USG + `patient_cpf` / `patient_sus_card` (nullable). Insert do USG envia `material`/`method` explicitamente (defaults são de microscopia). RLS atual já cobre. Atualizar `src/types/database.ts`. | 1 | 10 min |
| U02 | ✅ **Tipos + store + service** | 🤖 `types/report.ts` com `ReportType` e schema do conteúdo USG; `reportStore` ganha `reportType` + `setContent()` e `hydrate()` respeita o tipo; `createReport` aceita `report_type`. `finalizeReport`/revisão/audit_log reaproveitados. | (junto com U01) | — |
| U03 | ✅ **Trava de plataforma** | 🤖 `src/constants/features.ts` com `REPORT_TYPES_ENABLED` (`usg: Platform.OS === 'web'`). Home: na web, "Novo laudo" abre escolha de tipo; no mobile segue direto para `/report/patient`. Guard no layout das rotas USG (redireciona para home se desabilitado). Histórico: badge de tipo; no mobile, USG aparece como "disponível na versão web". | 1 | 15 min |
| U04 | ✅ **Telas do laudo USG transvaginal (`app/report-usg/`)** | 🤖 Paciente (formulário atual extraído para componente + CPF/SUS) → Análise (útero, colo, endométrio, ovários, pelve; volume calculado ao vivo) → Texto gerado editável + Opinião → Preview/PDF. Sem imagens. Fluxo de microscopia intocado. Detalhes em `spec-usg-transvaginal.md`. | 1-2 | 30 min (validar campos com a médica) |
| U05 | ✅ **PDF do USG** | 🤖 Extrair partes comuns de `lib/reportPdf.ts` (cabeçalho/logo, dados do paciente, fotos, assinatura, rodapé) para `reportPdfShared.ts`; criar `reportPdfUsg.ts`. Microscopia deve gerar PDF idêntico ao atual. | 1-2 | 20 min (comparar com modelo) |
| U06 | ✅ **Testes** | 🤖 Validação do conteúdo USG, geração de PDF, trava (USG bloqueado no mobile), regressão do PDF de microscopia. | (junto com U05) | 5 min |
| U07 | 🟡 **Deploy web no Cloudflare Pages** | 🤖 Trocar `public/vercel.json` pelos equivalentes do Pages (`public/_redirects` / `_headers`; clean URLs o Pages já faz por padrão), conferir 404 e reload em rotas internas. Build: `npm run build:web`, saída `dist`. 👤 Conectar repo no Pages, configurar `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY` (entram no build), domínio, e adicionar a URL do Pages nos Redirect URLs do Supabase Auth / OAuth do Google. | 1 | 45 min |
| U08 | 🟡 **Keep-alive do projeto Supabase de dev** | 🤖 Cloudflare Worker com Cron Trigger fazendo uma consulta leve a cada ~3 dias para evitar a pausa do plano Free. **Só para dev** — produção fica no Pro. 👤 Deploy do Worker (`wrangler deploy`) e secret da anon key. | (junto com U07) | 15 min |

**Status (06/11/2026):** ✅ código pronto (U01–U06) · 🟡 U07/U08: arquivos prontos no repo, faltam os passos 👤 em [`deploy-cloudflare.md`](deploy-cloudflare.md).
Decisões de implementação: PDF do USG reaproveita o estilo do PDF de microscopia, mas em arquivo próprio (`src/lib/usgReportPdf.ts`) — a extração das partes comuns de `reportPdf.ts` ficou para depois, para não arriscar o PDF de microscopia agora. PDF do USG na web via jsPDF; no mobile, versão HTML/expo-print (`buildUsgReportPdfHtml`) — **USG liberado no app em 19/11/2026**.

**Sprint USG-Web: ~5-7 sessões · ~2h20 do seu tempo · ~1-2 semanas**

### No lançamento oficial ("juntar tudo")

- [ ] Trocar `REPORT_TYPES_ENABLED.usg` para `true`.
- [ ] Criar a versão HTML (expo-print) do PDF do USG — hoje `services/pdf.ts` recusa USG fora da web.
- [ ] Testar telas USG no celular (layout das seções em tela estreita, geração de PDF no nativo).
- [ ] Novo build EAS (entra no F44/F45).

---

## Ideias futuras (ainda sem fase definida)

Lista atualizada em 30/11/2026. Sem ordem de prioridade nem prazo; o escopo de cada item é confirmado antes de começar.

### Novos tipos de laudo

- [ ] **Colposcopia** — novo `report_type`, reaproveitando a base do USG (`report_type` + `content JSONB`).
- [ ] **Outros tipos de laudo** — lista e prioridade ainda a definir.

### Microscopia mais completa

Implementada na branch `feat/microscopia-completa` (PR aguardando revisão; especificação em `docs/spec-microscopia-completa.md`). O "Score de Dong" foi implementado como o escore de vaginite aeróbia de Donders (2002).

- [ ] **Score de Dong (vaginite aeróbia)** — lactobacilos (graus I, IIa, IIb, III), leucócitos, flora acessória, células parabasais e itens clínicos; sugerir os itens a partir do que já foi preenchido na ficha.
- [ ] **Critérios de Cibley e Cibley (vaginose citolítica)** — critérios lidos da própria ficha (pH, lactobacilos, citólise, ausência de fungos e de outros patógenos, leucócitos, corrimento).
- [ ] **Achados detalhados** — adequação da amostra; tipos celulares (superficiais, intermediárias, parabasais); citólise; flora acessória (tipo e quantidade); leucócitos; elementos fúngicos (blastoconídeos, hifas, pseudo-hifas); tricomonas, hemácias, espermatozoides, leptothrix. Texto da avaliação gerado automaticamente, em tópicos ou corrido.
- [ ] **Contexto clínico** — queixa, local da coleta (consultório ou autocoleta) e contexto hormonal (fase do ciclo, gestação, lactação, menopausa, uso de hormônio).
- [ ] **Atalhos de conclusão** — flora I–III, vaginose bacteriana, vaginite aeróbia, candidíase, vaginose citolítica, vaginite atrófica, tricomoníase.
- [ ] **Fotos dos campos (Gram) no laudo.**
- [ ] **Referências bibliográficas dos escores dentro do app** (Nugent, Amsel, Dong, Cibley).

### Personalização do laudo

- [ ] **Aba de personalização** — papel timbrado configurável: arte, paleta de cores, logo, layout do cabeçalho e do rodapé.
- [ ] **Redes sociais no laudo** — Instagram, WhatsApp, site e endereço no rodapé do PDF.
- [ ] **Frases prontas** — condutas, sugestões e notas salvas no perfil do médico para reaproveitar (sem dado de paciente).

### Assinatura digital ICP-Brasil

- [ ] **Assinar o laudo com o certificado do próprio médico.**
  - Base legal: a Resolução CFM 2.299/2021 exige assinatura ICP-Brasil (NGS2) em documento médico emitido eletronicamente, verificável no validador do ITI. Laudo impresso e assinado à mão continua válido; a assinatura digital resolve o caso do PDF enviado direto à paciente.
  - Certificado: em nuvem (BirdID, VIDaaS, SafeID, NeoID, RemoteID), pela API padrão do ITI para prestadores de serviço de confiança (OAuth2 + PKCE). A1 e A3 ficam de fora (chave do médico no servidor / exige programa instalado).
  - Formato: PDF assinado em PAdES. Só o hash do documento vai para o provedor.
  - Implementação: Edge Function de assinatura (credenciais dos provedores ficam no servidor); PDF final gerado uma vez e salvo no Storage; laudo assinado fica travado (editar = nova versão + nova assinatura, com `audit_log`); selo e QR/link de verificação no PDF.
  - Antes de começar: credenciamento como integrador nos provedores (ambiente de homologação) e confirmação jurídica do enquadramento dos laudos de microscopia e USG.

### Negócio

- [ ] **Plano para empresas** — clínica contrata e libera acesso aos médicos dela: conta da organização, convite e remoção de médicos, cobrança por assento, laudos continuam de cada médico (RLS).
- [ ] **Aba educacional MicroLaudo** — conteúdo de apoio (escores, critérios, imagens de referência) dentro do app.
- [ ] **Preparar o MicroLaudo para uma possível venda** — documentação técnica e de arquitetura em dia, contas, domínios, marca e contratos em nome da IGARATECH, métricas de uso e receita organizadas.

### Infraestrutura

- [ ] **E-mails com CSS** — e-mails transacionais (confirmação, recuperação de senha, cobrança) com layout estilizado, não só HTML simples.
- [ ] **Deploy automático das Edge Functions** — hoje o merge no `master` não publica as funções; o deploy é manual (`npx supabase functions deploy`). Avaliar um GitHub Action que publica as funções alteradas depois do merge.

---

## Resumo Geral

| Fase | Sessões comigo | 👤 Seu tempo | Semanas |
|------|---------------|-------------|---------|
| 0 — Fundação | 5 | 1.5h | 1 |
| 1 — Auth e Perfil | 5 | 1.5h | 1 |
| 2 — Fluxo do Laudo | 11 | 2h | 2-3 |
| 3 — PDF | 4 | 1h | 1 |
| 4 — Histórico e Edição | 4 | 50min | 1 |
| 5 — Perfil Completo | 1 | 15min | 1 dia |
| 6 — Auth Social | 2 | 2h | 1 |
| 7 — Monetização | 6 | 4h | 2 |
| 8 — i18n | 1 | 15min | 1 dia |
| 9 — Polimento | 5 | 1h | 1 |
| 10 — Legal e Lançamento | 10 | 8h | 3-4 |
| | | | |
| **TOTAL** | **54 sessões** | **~23h suas** | **~14-16 semanas** |

---

## Cenários de timeline

| Ritmo | Sessões/semana | Tempo total |
|-------|---------------|-------------|
| Intenso | 5-6 | ~10 semanas (~2.5 meses) |
| Regular | 3-4 | ~14-16 semanas (~4 meses) |
| Tranquilo | 1-2 | ~30 semanas (~7 meses) |

### MVP para validar com a médica (Fases 0-3):

| | Sessões | Seu tempo | Semanas |
|---|---------|----------|---------|
| **MVP** | 25 | ~6h | 6-7 |

---

## Ordem sessão a sessão

```
SEMANA 1:  F00 → F01 → F02 → F03 → F04
SEMANA 2:  F05 → F06 → F07 → F08
SEMANA 3:  F09 → F10 → F11 → F12
SEMANA 4:  F13 → F14 → F15
SEMANA 5:  F16 → F17 → F18 → F19
SEMANA 6:  F20 → F21
SEMANA 7:  F21 (cont.) → F22
           ──── MVP VALIDÁVEL ────
SEMANA 8:  F23 → F24 → F25 → F26
SEMANA 9:  F27 → F28
SEMANA 10: F29 → F30
SEMANA 11: F31 → F32 → F33 → F34
SEMANA 12: F35 → F36 → F37 → F38
SEMANA 13: F39 → F40 → F41 → F42
SEMANA 14: F43 → F44 → F45 → F46
SEMANA 15: F47 (beta com médica)
SEMANA 16: F47 (correções) → F48 → F49
```

---

*Cada sessão pode render 1 a 3 features. Sessões da Fase 2 são mais longas (mais código). Sessões da Fase 10 são mais curtas mas têm espera externa (reviews das lojas).*
