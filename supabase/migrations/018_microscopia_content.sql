-- Microscopia mais completa (docs/backlog.md, "Microscopia mais completa").
--
-- Os campos novos da microscopia (contexto clínico, achados detalhados, escore de
-- vaginite aeróbia de Donders, critérios de Cibley e legenda das fotos) ficam em
-- reports.content (JSONB), no mesmo padrão do USG (migration 014). As colunas tipadas
-- da microscopia (achados, Nugent, Amsel) continuam como estão.
--
-- Até aqui a constraint reports_content_matches_type exigia content NULL na microscopia.
-- Agora a microscopia pode ter content (laudos novos) ou NULL (laudos antigos e versões
-- antigas do app). Os demais tipos continuam exigindo content.
--
-- Sem backfill: nenhuma linha existente muda. O formato é validado no client
-- (src/lib/microscopyContent.ts); o banco mantém o teto de tamanho e o tipo objeto da 014.
--
-- Ordem de deploy: aplicar esta migration ANTES do deploy web/build com a ficha nova,
-- senão salvar a ficha da microscopia falha na constraint antiga.

ALTER TABLE reports DROP CONSTRAINT reports_content_matches_type;

ALTER TABLE reports
  ADD CONSTRAINT reports_content_matches_type CHECK (
    report_type = 'microscopia'
    OR content IS NOT NULL
  );
