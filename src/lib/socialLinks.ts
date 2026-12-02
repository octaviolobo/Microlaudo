// Redes sociais do médico, mostradas no rodapé do laudo (doctors.social_links, JSONB).
// Todas opcionais: só as preenchidas aparecem. Guardamos o que o médico digitou, já
// normalizado (sem "https://", sem "@" duplicado), para o rodapé sair limpo.

export type SocialNetwork = 'instagram' | 'tiktok' | 'facebook' | 'linkedin' | 'youtube' | 'website';

export type SocialLinks = Partial<Record<SocialNetwork, string>>;

export const SOCIAL_NETWORKS: { key: SocialNetwork; label: string; placeholder: string }[] = [
  { key: 'instagram', label: 'Instagram', placeholder: '@seuperfil' },
  { key: 'tiktok', label: 'TikTok', placeholder: '@seuperfil' },
  { key: 'facebook', label: 'Facebook', placeholder: 'facebook.com/suapagina' },
  { key: 'linkedin', label: 'LinkedIn', placeholder: 'linkedin.com/in/seuperfil' },
  { key: 'youtube', label: 'YouTube', placeholder: '@seucanal' },
  { key: 'website', label: 'Site', placeholder: 'www.suaclinica.com.br' },
];

export const SOCIAL_LINK_MAX_LENGTH = 100;

// Redes em que o perfil é um @: o rodapé mostra "@perfil" mesmo se o médico colar o link.
const HANDLE_NETWORKS: SocialNetwork[] = ['instagram', 'tiktok', 'youtube'];

const HANDLE_HOSTS: Record<string, RegExp> = {
  instagram: /^(www\.)?instagram\.com\//i,
  tiktok: /^(www\.)?tiktok\.com\//i,
  youtube: /^(www\.)?youtube\.com\//i,
};

function stripProtocol(value: string): string {
  return value.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
}

// Valor limpo para salvar e mostrar. Vazio = rede não preenchida.
export function normalizeSocialLink(network: SocialNetwork, raw: string): string {
  let value = stripProtocol(raw.trim());
  if (!value) return '';
  if (HANDLE_NETWORKS.includes(network)) {
    value = value.replace(HANDLE_HOSTS[network], '').split(/[/?#]/)[0];
    value = value.replace(/^@+/, '');
    return value ? `@${value}` : '';
  }
  return value;
}

// Lê o JSONB do banco com tolerância: ignora chaves desconhecidas e valores não-string.
export function parseSocialLinks(json: unknown): SocialLinks {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return {};
  const out: SocialLinks = {};
  for (const { key } of SOCIAL_NETWORKS) {
    const value = (json as Record<string, unknown>)[key];
    if (typeof value === 'string' && value.trim()) out[key] = value.trim();
  }
  return out;
}

// Objeto para gravar: só as redes preenchidas, normalizadas; nenhuma = null.
export function socialLinksToJson(links: SocialLinks): SocialLinks | null {
  const out: SocialLinks = {};
  for (const { key } of SOCIAL_NETWORKS) {
    const value = normalizeSocialLink(key, links[key] ?? '');
    if (value) out[key] = value.slice(0, SOCIAL_LINK_MAX_LENGTH);
  }
  return Object.keys(out).length ? out : null;
}

// Linha do rodapé do laudo: "Instagram @perfil · Site www.clinica.com.br". null = nenhuma.
export function socialFooterText(links: SocialLinks): string | null {
  const parts = SOCIAL_NETWORKS.filter(({ key }) => links[key]).map(({ key, label }) => `${label} ${links[key]}`);
  return parts.length ? parts.join('  ·  ') : null;
}
