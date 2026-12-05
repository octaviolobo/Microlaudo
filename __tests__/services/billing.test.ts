import { describe, expect, it, jest } from '@jest/globals';

import { annualDiscountPercent, annualFreeMonths, annualMonthlyEquivalentCents, TRIAL_REPORT_LIMIT } from '@/constants/plans';
import { formatCentsBRL } from '@/lib/format';
import { isValidCnpj, isValidCpfCnpj } from '@/lib/validation';
import { isPaywallError, mapBillingStatus } from '@/services/billing';
import { canFinalizeNew, trialRemaining } from '@/stores/subscriptionStore';

import type { BillingStatus } from '@/types/subscription';

// babel-jest sobe o jest.mock para antes dos imports.
jest.mock('@/services/supabase', () => ({ supabase: {} }));

const trial = (used: number, limit = 1): BillingStatus =>
  mapBillingStatus({
    has_active_subscription: false,
    plan: null,
    status: null,
    provider: null,
    current_period_end: null,
    trial_reports_used: used,
    trial_report_limit: limit,
  });

describe('mapBillingStatus', () => {
  it('mapeia a linha do RPC', () => {
    const b = mapBillingStatus({
      has_active_subscription: true,
      plan: 'annual',
      status: 'active',
      provider: 'asaas',
      current_period_end: '2027-11-12T00:00:00Z',
      trial_reports_used: 1,
      trial_report_limit: 1,
    });
    expect(b).toEqual({
      hasActiveSubscription: true,
      plan: 'annual',
      status: 'active',
      provider: 'asaas',
      currentPeriodEnd: '2027-11-12T00:00:00Z',
      trialReportsUsed: 1,
      trialReportLimit: 1,
    });
  });

  it('linha ausente vira teste sem uso com o limite padrão', () => {
    const b = mapBillingStatus(undefined);
    expect(b.hasActiveSubscription).toBe(false);
    expect(b.trialReportsUsed).toBe(0);
    expect(b.trialReportLimit).toBe(TRIAL_REPORT_LIMIT);
  });

  it('descarta valores fora do esperado', () => {
    const b = mapBillingStatus({
      has_active_subscription: null,
      plan: 'vitalicio',
      status: 'whatever',
      provider: 'paypal',
      current_period_end: null,
      trial_reports_used: null,
      trial_report_limit: null,
    });
    expect(b.plan).toBeNull();
    expect(b.status).toBeNull();
    expect(b.provider).toBeNull();
  });
});

describe('canFinalizeNew', () => {
  it('libera enquanto há teste', () => {
    expect(trialRemaining(trial(0))).toBe(1);
    expect(canFinalizeNew(trial(0))).toBe(true);
  });

  it('bloqueia com teste usado e sem assinatura', () => {
    expect(canFinalizeNew(trial(1))).toBe(false);
    expect(trialRemaining(trial(5))).toBe(0);
  });

  it('assinante finaliza sempre', () => {
    expect(canFinalizeNew({ ...trial(1), hasActiveSubscription: true })).toBe(true);
  });

  it('status desconhecido não trava a UI (o servidor decide)', () => {
    expect(canFinalizeNew(null)).toBe(true);
  });
});

describe('isPaywallError', () => {
  it('reconhece o erro do trigger', () => {
    expect(isPaywallError({ code: 'PT402', message: 'PAYWALL_REQUIRED' })).toBe(true);
    expect(isPaywallError({ message: 'PAYWALL_REQUIRED' })).toBe(true);
  });

  it('ignora outros erros', () => {
    expect(isPaywallError({ code: '42501', message: 'x' })).toBe(false);
    expect(isPaywallError(null)).toBe(false);
    expect(isPaywallError('PAYWALL_REQUIRED')).toBe(false);
  });
});

describe('preços', () => {
  it('formata em reais', () => {
    expect(formatCentsBRL(4900)).toBe('R$ 49');
    expect(formatCentsBRL(39900)).toBe('R$ 399');
    expect(formatCentsBRL(39990)).toBe('R$ 399,90');
    expect(formatCentsBRL(3990)).toBe('R$ 39,90');
    expect(formatCentsBRL(3325)).toBe('R$ 33,25');
    expect(formatCentsBRL(123405)).toBe('R$ 1.234,05');
  });

  it('anual: 16% de desconto e R$33,33/mês', () => {
    expect(annualDiscountPercent()).toBe(16);
    expect(annualMonthlyEquivalentCents()).toBe(3333);
  });

  it('selo do anual: 2 meses grátis (R$478,80 − R$399,90 = R$78,90 ≈ 1,98 mensalidade)', () => {
    expect(annualFreeMonths()).toBe(2);
    expect(annualFreeMonths(3990, 3990 * 10)).toBe(2); // exatamente 10 mensalidades
    expect(annualFreeMonths(3990, 3990 * 11)).toBe(1); // a tela volta ao selo de %
    expect(annualFreeMonths(0, 39990)).toBe(0);
  });
});

describe('documento do pagador', () => {
  it('CNPJ', () => {
    expect(isValidCnpj('66.173.331/0001-31')).toBe(true);
    expect(isValidCnpj('66.173.331/0001-32')).toBe(false);
    expect(isValidCnpj('11111111111111')).toBe(false);
  });

  it('CPF ou CNPJ', () => {
    expect(isValidCpfCnpj('529.982.247-25')).toBe(true);
    expect(isValidCpfCnpj('66173331000131')).toBe(true);
    expect(isValidCpfCnpj('5299822472')).toBe(false);
  });
});
