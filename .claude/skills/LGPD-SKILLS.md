# LGPD Skills (terceiros)

Skills do Claude Code para LGPD, normas da ANPD e ECA Digital, copiadas de
[goul4rt/lgpd-skills](https://github.com/goul4rt/lgpd-skills) (licença MIT, ver
`LGPD-SKILLS-LICENSE`).

- Versão: 1.3.0, commit `a6ba081` (30/11/2026).
- Copiadas só as pastas `skills/lgpd-*`. Ficaram de fora o plugin, os scripts de build, os
  exemplos e os testes do repositório original.
- Ponto de entrada: `lgpd-audit` (maestro), que chama as outras 18 sub-skills e grava os
  artefatos em `.lgpd/`.

Uso no MicroLaudo:
- É material de apoio para engenharia de privacidade. Não substitui revisão jurídica.
- Nunca use dados reais de pacientes nos artefatos gerados em `.lgpd/`.
- Para atualizar, copie de novo as pastas `skills/` de uma versão revisada e troque o commit
  acima no mesmo PR.
