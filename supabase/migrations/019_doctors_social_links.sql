-- Redes sociais do médico no rodapé do laudo (perfil → "Redes sociais no rodapé do laudo").
--
-- Objeto JSON com as redes preenchidas, ex.:
--   {"instagram": "@perfil", "tiktok": "@perfil", "website": "www.clinica.com.br"}
-- Chaves aceitas e normalização ficam no client (src/lib/socialLinks.ts). O banco só garante
-- objeto e um teto de tamanho (6 redes × 100 caracteres cabem com folga).
--
-- Sem backfill: médicos existentes ficam com NULL e o laudo sai sem a linha de redes.
-- A coluna segue as policies de doctors (o médico lê e altera só a própria linha).
--
-- Ordem de deploy: aplicar esta migration ANTES do deploy web/build. O app só envia
-- social_links quando o médico mexe nas redes, mas sem a coluna esse salvamento falha.

ALTER TABLE doctors
  ADD COLUMN social_links JSONB
    CHECK (social_links IS NULL OR (jsonb_typeof(social_links) = 'object' AND pg_column_size(social_links) <= 2048));
