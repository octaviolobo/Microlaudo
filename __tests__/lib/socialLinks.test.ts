import { describe, expect, it } from '@jest/globals';

import { normalizeSocialLink, parseSocialLinks, socialFooterText, socialLinksToJson } from '@/lib/socialLinks';

describe('normalizeSocialLink', () => {
  it('redes de @: aceita @, sem @ ou o link colado', () => {
    expect(normalizeSocialLink('instagram', 'dra.teste')).toBe('@dra.teste');
    expect(normalizeSocialLink('instagram', '@@dra.teste')).toBe('@dra.teste');
    expect(normalizeSocialLink('instagram', 'https://www.instagram.com/dra.teste/?hl=pt')).toBe('@dra.teste');
    expect(normalizeSocialLink('tiktok', 'tiktok.com/@dra.teste')).toBe('@dra.teste');
    expect(normalizeSocialLink('youtube', 'https://youtube.com/@canalteste')).toBe('@canalteste');
  });

  it('site e demais redes: só tira o protocolo e a barra final', () => {
    expect(normalizeSocialLink('website', 'https://www.clinica.com.br/')).toBe('www.clinica.com.br');
    expect(normalizeSocialLink('linkedin', 'linkedin.com/in/teste')).toBe('linkedin.com/in/teste');
  });

  it('vazio continua vazio', () => {
    expect(normalizeSocialLink('instagram', '   ')).toBe('');
    expect(normalizeSocialLink('instagram', '@')).toBe('');
  });
});

describe('socialLinksToJson / parseSocialLinks', () => {
  it('grava só o preenchido, normalizado; nada preenchido = null', () => {
    expect(socialLinksToJson({ instagram: 'dra.teste', website: '', tiktok: '  ' })).toEqual({ instagram: '@dra.teste' });
    expect(socialLinksToJson({})).toBeNull();
  });

  it('corta no limite de tamanho', () => {
    const r = socialLinksToJson({ website: 'a'.repeat(300) });
    expect(r?.website).toHaveLength(100);
  });

  it('lê o JSON do banco ignorando lixo', () => {
    expect(parseSocialLinks({ instagram: '@x', foo: 'bar', tiktok: 3 })).toEqual({ instagram: '@x' });
    expect(parseSocialLinks(null)).toEqual({});
    expect(parseSocialLinks(['@x'])).toEqual({});
  });
});

describe('socialFooterText', () => {
  it('na ordem da lista, com o nome da rede', () => {
    expect(socialFooterText({ website: 'www.clinica.com.br', instagram: '@dra.teste' })).toBe(
      'Instagram @dra.teste  ·  Site www.clinica.com.br',
    );
  });

  it('sem redes: null (o rodapé não muda)', () => {
    expect(socialFooterText({})).toBeNull();
  });
});
