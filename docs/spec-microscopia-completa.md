# Microscopia mais completa

Ficha completa do laudo de microscopia vaginal (backlog, "Microscopia mais completa"). Tudo é **opcional**: quem não preenche os campos novos gera o mesmo laudo de antes.

O MicroLaudo é ferramenta de apoio. Escores e textos são **sugestões editáveis**; o médico revisa e assina o laudo. Os textos descrevem achados ("compatíveis com") e não fecham diagnóstico.

## Fluxo (7 etapas)

| # | Etapa | O que mudou |
|---|---|---|
| 1 | Paciente | + **Contexto clínico** (recolhível): queixa, local da coleta, contexto hormonal (fase do ciclo só no menacme), uso de hormônio |
| 2 | Fotos | + coloração de cada campo (Gram ou a fresco), usada na legenda da foto no PDF |
| 3 | Nugent & Amsel | + "Ver referência" em cada escore |
| 4 | Achados | + **Achados detalhados** (recolhível) e botão que gera o texto da avaliação, em tópicos ou corrido |
| 5 | **Escores complementares** (nova) | Escore de vaginite aeróbia (Donders) e critérios de Cibley & Cibley, sugeridos pela ficha; "Incluir no laudo" em cada um |
| 6 | Conclusão | + atalhos de conclusão (os indicados pela ficha aparecem tracejados) e botão que insere as referências dos escores usados |
| 7 | Preview | + contexto clínico, Donders e Cibley; fotos maiores com legenda no PDF |

## Dados

- Campos novos em `reports.content` (JSONB), formato `MicroscopyContent` em `src/types/microscopy.ts`, com o discriminador `kind: 'microscopia'`.
- Migration `018_microscopia_content.sql`: a microscopia passa a aceitar `content` (ou NULL). Os outros tipos continuam exigindo `content`.
- Ficha vazia é gravada como `content = NULL` (`microscopyContentColumn`). As colunas tipadas (tabela de achados, Nugent, Amsel) não mudaram.
- Parse tolerante e validação: `src/lib/microscopyContent.ts`.

## Regras

### Escore de vaginite aeróbia — Donders (2002)
`src/lib/donders.ts`. Cinco itens, de 0 a 2 pontos, a fresco em 400x:

| Item | 0 | 1 | 2 |
|---|---|---|---|
| Grau lactobacilar | I ou IIa | IIb | III |
| Leucócitos | ≤ 10/campo | > 10/campo e ≤ 10 por célula epitelial | > 10 por célula epitelial |
| Leucócitos tóxicos | nenhum ou esporádicos | ≤ 50% | > 50% |
| Flora de fundo | inexpressiva ou citólise | pequenos bacilos (coliformes) | cocos ou cocos em cadeia |
| Células parabasais | nenhuma ou < 1% | ≤ 10% | > 10% |

Total: < 3 sem sinais de vaginite aeróbia; 3–4 leve; 5–6 moderada; ≥ 7 grave. Só calcula com os cinco itens.

O backlog chamava de "Score de Dong"; implementado como o escore de Donders, que é o escore de vaginite aeróbia da literatura. Os "itens clínicos" do backlog ficaram no contexto clínico, porque não fazem parte do escore de Donders.

Sugestões a partir da ficha: grau lactobacilar dos achados detalhados (ou, sem ele, da quantidade de lactobacilos da tabela e da flora acessória); leucócitos, leucócitos tóxicos, flora acessória e parabasais dos achados detalhados.

### Critérios de Cibley & Cibley (1991)
`src/lib/cibley.ts`. Seis critérios: pH 3,5–4,5; aumento de lactobacilos; citólise; escassez de leucócitos; ausência de Trichomonas, Gardnerella (clue cells) e Candida; corrimento. Os seis presentes = "achados compatíveis com vaginose citolítica".

Sugestões: pH do Amsel; grau lactobacilar ou lactobacilos "numerosos"; citólise moderada ou intensa; leucócitos até 10/campo ou "ausentes/raros"; Trichomonas, clue cells e fungos ausentes; "corrimento" na queixa.

### Texto da avaliação
`src/lib/microscopyText.ts`, a partir dos achados detalhados, na ordem de leitura da lâmina. O médico edita; o texto aprovado vai para `microscopic_description`. Trocar o formato (tópicos/corrido) só reescreve o texto se ele não foi editado.

### Atalhos de conclusão
`src/lib/conclusionShortcuts.ts`: Flora I, II e III, vaginose bacteriana, vaginite aeróbia (com o grau de Donders, se calculado), candidíase, vaginose citolítica, vaginite atrófica, tricomoníase e correlação clínica. Cada toque acrescenta uma frase; não repete frase.

### Referências
`src/constants/score-references.ts`: Nugent 1991, Amsel 1983, Donders 2002, Cibley 1991.

## Revisão clínica pendente
Os rótulos, as frases geradas e os atalhos precisam de revisão de uma médica antes do lançamento, como foi feito com os achados (F15).
