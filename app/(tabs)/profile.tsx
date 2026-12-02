import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { getProfile, updateProfile } from '@/services/profile';
import { signOut } from '@/services/auth';
import { deleteAccount } from '@/services/account';
import { cancelSubscription } from '@/services/billing';
import { APPLE_IAP_ENABLED, openManageSubscriptions } from '@/services/purchases';
import { clearUserScopedState } from '@/stores/userScopedState';
import { AppError } from '@/lib/errors';
import {
  SOCIAL_NETWORKS,
  parseSocialLinks,
  socialLinksToJson,
  type SocialLinks,
  type SocialNetwork,
} from '@/lib/socialLinks';
import { Button, Input, MessageBox, Select } from '@/components/ui';
import { LegalNotice } from '@/components/legal/LegalNotice';
import { AssetUploader } from '@/components/profile/AssetUploader';
import { BillingStatusBanner } from '@/components/billing/BillingStatusBanner';
import { useAuthStore } from '@/stores/authStore';
import { useDoctorStore } from '@/stores/doctorStore';
import { useSubscriptionStore } from '@/stores/subscriptionStore';
import { Colors, Typography, Spacing, Radius } from '@/constants/theme';

import type { SelectOption } from '@/components/ui';

const LANGUAGE_OPTIONS: SelectOption[] = [
  { label: 'Português (BR)', value: 'pt-BR' },
  { label: 'English', value: 'en' },
];

export function ProfileScreen() {
  const { t } = useTranslation('common');
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const doctor = useDoctorStore((s) => s.doctor);
  const setDoctor = useDoctorStore((s) => s.setDoctor);
  const isLoading = useDoctorStore((s) => s.isLoading);
  const setLoading = useDoctorStore((s) => s.setLoading);
  const billing = useSubscriptionStore((s) => s.billing);

  // Campos do formulário
  const [fullName, setFullName] = useState('');
  const [crm, setCrm] = useState('');
  const [rqe, setRqe] = useState('');
  const [language, setLanguage] = useState('pt-BR');
  const [clinicName, setClinicName] = useState('');
  const [clinicCnpj, setClinicCnpj] = useState('');
  const [clinicAddress, setClinicAddress] = useState('');
  const [clinicPhone, setClinicPhone] = useState('');
  const [defaultReference, setDefaultReference] = useState('');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [signatureUrl, setSignatureUrl] = useState<string | null>(null);
  const [socialLinks, setSocialLinks] = useState<SocialLinks>({});
  // Só envia social_links quando o médico mexeu nas redes: assim o resto do perfil
  // continua salvando mesmo antes da migration 019 chegar a um ambiente.
  const [socialDirty, setSocialDirty] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Danger zone
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Cancelamento da assinatura (Asaas)
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [isCanceling, setIsCanceling] = useState(false);
  const [cancelMessage, setCancelMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const canCancel =
    billing?.provider === 'asaas' && (billing.status === 'active' || billing.status === 'past_due');
  // Assinatura da App Store: só a Apple cancela (Ajustes do iPhone).
  const isAppleSubscription = billing?.provider === 'apple' && billing.hasActiveSubscription;

  async function handleCancelSubscription() {
    try {
      setIsCanceling(true);
      setCancelMessage(null);
      await cancelSubscription();
      await useSubscriptionStore.getState().refresh();
      setShowCancelConfirm(false);
      setCancelMessage({ text: t('billing.cancelDone'), type: 'success' });
    } catch {
      setCancelMessage({ text: t('billing.cancelError'), type: 'error' });
    } finally {
      setIsCanceling(false);
    }
  }

  // Carrega perfil ao montar
  useEffect(() => {
    async function loadProfile() {
      setLoading(true);
      try {
        const data = await getProfile();
        setDoctor(data);
        setFullName(data.full_name ?? '');
        setCrm(data.crm ?? '');
        setRqe(data.rqe ?? '');
        setLanguage(data.preferred_language ?? 'pt-BR');
        setClinicName(data.clinic_name ?? '');
        setClinicCnpj(data.clinic_cnpj ?? '');
        setClinicAddress(data.clinic_address ?? '');
        setClinicPhone(data.clinic_phone ?? '');
        setDefaultReference(data.default_reference ?? '');
        setLogoUrl(data.logo_url ?? null);
        setSignatureUrl(data.signature_url ?? null);
        setSocialLinks(parseSocialLinks(data.social_links));
        setSocialDirty(false);
      } catch {
        // Perfil ainda não existe ou erro de rede — manter campos em branco
      } finally {
        setLoading(false);
      }
    }
    loadProfile();
    void useSubscriptionStore.getState().refresh();
  }, []);

  function handleSocialChange(network: SocialNetwork, value: string) {
    setSocialLinks((prev) => ({ ...prev, [network]: value }));
    setSocialDirty(true);
  }

  async function handleSave() {
    if (!fullName.trim() || !crm.trim()) {
      setSaveError(t('auth.fillRequired'));
      return;
    }
    try {
      setIsSaving(true);
      setSaveError(null);
      setSaveSuccess(false);
      const updated = await updateProfile({
        full_name: fullName.trim(),
        crm: crm.trim(),
        rqe: rqe.trim() || null,
        preferred_language: language,
        clinic_name: clinicName.trim() || null,
        clinic_cnpj: clinicCnpj.trim() || null,
        clinic_address: clinicAddress.trim() || null,
        clinic_phone: clinicPhone.trim() || null,
        default_reference: defaultReference.trim() || undefined,
        ...(socialDirty ? { social_links: socialLinksToJson(socialLinks) } : {}),
      });
      setDoctor(updated);
      setSocialLinks(parseSocialLinks(updated.social_links));
      setSocialDirty(false);
      setSaveSuccess(true);
    } catch (err) {
      setSaveError(err instanceof AppError ? err.message : t('genericError'));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleLogout() {
    try {
      await signOut();
    } finally {
      clearUserScopedState();
      clearAuth();
      router.replace('/(auth)/login');
    }
  }

  async function handleLogoUploaded(path: string) {
    try {
      const updated = await updateProfile({
        full_name: fullName.trim() || (doctor?.full_name ?? ''),
        crm: crm.trim() || (doctor?.crm ?? ''),
        logo_url: path,
      });
      setDoctor(updated);
      setLogoUrl(path);
    } catch (err) {
      setSaveError(err instanceof AppError ? err.message : t('genericError'));
    }
  }

  async function handleLogoRemoved() {
    try {
      const updated = await updateProfile({
        full_name: fullName.trim() || (doctor?.full_name ?? ''),
        crm: crm.trim() || (doctor?.crm ?? ''),
        logo_url: null,
      });
      setDoctor(updated);
      setLogoUrl(null);
    } catch (err) {
      setSaveError(err instanceof AppError ? err.message : t('genericError'));
    }
  }

  async function handleSignatureUploaded(path: string) {
    try {
      const updated = await updateProfile({
        full_name: fullName.trim() || (doctor?.full_name ?? ''),
        crm: crm.trim() || (doctor?.crm ?? ''),
        signature_url: path,
      });
      setDoctor(updated);
      setSignatureUrl(path);
    } catch (err) {
      setSaveError(err instanceof AppError ? err.message : t('genericError'));
    }
  }

  async function handleSignatureRemoved() {
    try {
      const updated = await updateProfile({
        full_name: fullName.trim() || (doctor?.full_name ?? ''),
        crm: crm.trim() || (doctor?.crm ?? ''),
        signature_url: null,
      });
      setDoctor(updated);
      setSignatureUrl(null);
    } catch (err) {
      setSaveError(err instanceof AppError ? err.message : t('genericError'));
    }
  }

  async function handleConfirmDelete() {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await deleteAccount();
      // Após deletar no backend, encerra sessão local e volta pro login
      try {
        await signOut();
      } catch {
        // sessão já pode estar inválida no servidor — segue o fluxo
      }
      clearUserScopedState();
      clearAuth();
      router.replace('/(auth)/login');
    } catch (err) {
      setDeleteError(err instanceof AppError ? err.message : t('profile.deleteAccountError'));
      setIsDeleting(false);
    }
  }

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>{t('loading')}</Text>
      </View>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.pageTitle}>{t('profile.title')}</Text>

      {/* ── Assinatura ─────────────────────────────────── */}
      <Text style={styles.sectionTitle}>{t('billing.section')}</Text>
      {billing && <BillingStatusBanner billing={billing} showPlansLink={false} />}
      <Button
        label={t('billing.viewPlans')}
        onPress={() => router.push('/plans')}
        variant="secondary"
        fullWidth
        icon="card-outline"
      />
      {canCancel && !showCancelConfirm && (
        <View style={styles.cancelRow}>
          <Button label={t('billing.cancel')} onPress={() => setShowCancelConfirm(true)} variant="secondary" fullWidth />
        </View>
      )}
      {canCancel && showCancelConfirm && (
        <View style={styles.cancelRow}>
          <MessageBox message={t('billing.cancelConfirm')} type="warning" />
          <Button
            label={t('billing.cancelConfirmButton')}
            onPress={handleCancelSubscription}
            variant="danger"
            loading={isCanceling}
            disabled={isCanceling}
            fullWidth
          />
          <Button
            label={t('billing.cancelKeep')}
            onPress={() => setShowCancelConfirm(false)}
            variant="secondary"
            disabled={isCanceling}
            fullWidth
          />
        </View>
      )}
      {cancelMessage && <MessageBox message={cancelMessage.text} type={cancelMessage.type} />}
      {isAppleSubscription &&
        (APPLE_IAP_ENABLED ? (
          <View style={styles.cancelRow}>
            <Button
              label={t('billing.manageApple')}
              onPress={() => void openManageSubscriptions()}
              variant="secondary"
              fullWidth
              icon="settings-outline"
            />
          </View>
        ) : (
          <MessageBox message={t('billing.appleManagedOnIphone')} type="info" />
        ))}

      {/* ── Dados Pessoais ─────────────────────────────── */}
      <Text style={styles.sectionTitle}>{t('profile.personalData')}</Text>

      <Input
        label={t('profile.fullName')}
        required
        value={fullName}
        onChangeText={setFullName}
        autoCapitalize="words"
        disabled={isSaving}
        accessibilityLabel={t('profile.fullName')}
      />
      <Input
        label={t('profile.crm')}
        required
        value={crm}
        onChangeText={setCrm}
        autoCapitalize="characters"
        disabled={isSaving}
        accessibilityLabel={t('profile.crm')}
      />
      <Input
        label={t('profile.rqe')}
        value={rqe}
        onChangeText={setRqe}
        disabled={isSaving}
        accessibilityLabel={t('profile.rqe')}
      />
      <Select
        label={t('profile.language')}
        value={language}
        onValueChange={setLanguage}
        options={LANGUAGE_OPTIONS}
        disabled={isSaving}
      />

      <View style={styles.divider} />

      {/* ── Clínica ────────────────────────────────────── */}
      <Text style={styles.sectionTitle}>{t('profile.clinicData')}</Text>
      <MessageBox message={t('profile.clinicInfo')} type="info" />

      <Input
        label={t('profile.clinicName')}
        value={clinicName}
        onChangeText={setClinicName}
        autoCapitalize="words"
        disabled={isSaving}
        accessibilityLabel={t('profile.clinicName')}
      />
      <Input
        label={t('profile.clinicCnpj')}
        value={clinicCnpj}
        onChangeText={setClinicCnpj}
        type="numeric"
        disabled={isSaving}
        accessibilityLabel={t('profile.clinicCnpj')}
      />
      <Input
        label={t('profile.clinicAddress')}
        value={clinicAddress}
        onChangeText={setClinicAddress}
        autoCapitalize="sentences"
        disabled={isSaving}
        accessibilityLabel={t('profile.clinicAddress')}
      />
      <Input
        label={t('profile.clinicPhone')}
        value={clinicPhone}
        onChangeText={setClinicPhone}
        type="phone"
        disabled={isSaving}
        accessibilityLabel={t('profile.clinicPhone')}
      />

      <View style={styles.divider} />

      {/* ── Logo + Assinatura ──────────────────────────── */}
      <Text style={styles.sectionTitle}>{t('profile.brandAssets')}</Text>
      <MessageBox message={t('profile.brandAssetsInfo')} type="info" />

      <AssetUploader
        label={t('profile.logo')}
        kind="logo"
        currentPath={logoUrl}
        onUploaded={handleLogoUploaded}
        onRemoved={handleLogoRemoved}
      />
      <AssetUploader
        label={t('profile.signature')}
        kind="signature"
        currentPath={signatureUrl}
        onUploaded={handleSignatureUploaded}
        onRemoved={handleSignatureRemoved}
      />

      <View style={styles.divider} />

      {/* ── Redes sociais (rodapé do laudo) ─────────────── */}
      <Text style={styles.sectionTitle}>{t('profile.socialLinks')}</Text>
      <MessageBox message={t('profile.socialLinksInfo')} type="info" />

      {SOCIAL_NETWORKS.map(({ key, label, placeholder }) => (
        <Input
          key={key}
          label={label}
          value={socialLinks[key] ?? ''}
          onChangeText={(value: string) => handleSocialChange(key, value)}
          placeholder={placeholder}
          autoCapitalize="none"
          accessibilityLabel={label}
        />
      ))}

      <View style={styles.divider} />

      {/* ── Referência Bibliográfica ────────────────────── */}
      <Text style={styles.sectionTitle}>{t('profile.bibliographicRef')}</Text>

      <Input
        label={t('profile.defaultReference')}
        value={defaultReference}
        onChangeText={setDefaultReference}
        multiline
        numberOfLines={4}
        disabled={isSaving}
        accessibilityLabel={t('profile.defaultReference')}
      />

      <View style={styles.divider} />

      {/* ── Feedback + Ações ───────────────────────────── */}
      {saveError && <MessageBox message={saveError} type="error" />}
      {saveSuccess && <MessageBox message={t('profile.saveSuccess')} type="success" />}

      <Button
        label={t('save')}
        onPress={handleSave}
        loading={isSaving}
        fullWidth
      />

      <View style={styles.divider} />

      <LegalNotice context="standalone" />

      <Button
        label={t('profile.logout')}
        onPress={handleLogout}
        variant="danger"
        fullWidth
        icon="log-out-outline"
      />

      <View style={styles.divider} />

      {/* ── Zona de Perigo (LGPD) ──────────────────────── */}
      <View style={styles.dangerZone}>
        <Text style={styles.dangerTitle}>{t('profile.dangerZone')}</Text>
        <Text style={styles.dangerBody}>{t('profile.deleteAccountDescription')}</Text>

        {!showDeleteConfirm ? (
          <Button
            label={t('profile.deleteAccount')}
            onPress={() => {
              setDeleteError(null);
              setShowDeleteConfirm(true);
            }}
            variant="danger"
            fullWidth
            icon="trash-outline"
          />
        ) : (
          <View style={styles.confirmBox}>
            <Text style={styles.confirmTitle}>{t('profile.deleteAccountConfirmTitle')}</Text>
            <Text style={styles.confirmBody}>{t('profile.deleteAccountConfirmBody')}</Text>
            {isAppleSubscription && <MessageBox message={t('profile.deleteAccountAppleNote')} type="warning" />}

            {deleteError && <MessageBox message={deleteError} type="error" />}

            <Button
              label={
                isDeleting ? t('profile.deletingAccount') : t('profile.deleteAccountConfirmButton')
              }
              onPress={handleConfirmDelete}
              variant="danger"
              loading={isDeleting}
              fullWidth
              icon="alert-circle-outline"
            />
            <Button
              label={t('profile.deleteAccountCancel')}
              onPress={() => {
                setShowDeleteConfirm(false);
                setDeleteError(null);
              }}
              variant="secondary"
              disabled={isDeleting}
              fullWidth
            />
          </View>
        )}
      </View>
    </ScrollView>
  );
}

export default ProfileScreen;

const styles = StyleSheet.create({
  cancelRow: {
    marginTop: Spacing.sm,
    gap: Spacing.sm,
  },
  container: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
    alignSelf: 'center',
    width: '100%',
    maxWidth: 600,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background,
  },
  loadingText: {
    fontSize: 15,
    fontFamily: Typography.body,
    color: Colors.textMuted,
  },
  pageTitle: {
    fontSize: 26,
    fontFamily: Typography.heading,
    color: Colors.foreground,
    marginTop: Spacing.xxl,
    marginBottom: Spacing.lg,
  },
  sectionTitle: {
    fontSize: 14,
    fontFamily: Typography.bodyMedium,
    color: Colors.textSubtle,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: Spacing.sm,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: Spacing.lg,
    borderRadius: Radius.full,
  },
  dangerZone: {
    borderWidth: 1,
    borderColor: Colors.error,
    borderRadius: Radius.md,
    padding: Spacing.md,
    backgroundColor: Colors.errorBg,
  },
  dangerTitle: {
    fontSize: 14,
    fontFamily: Typography.bodyBold,
    color: Colors.error,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: Spacing.xs,
  },
  dangerBody: {
    fontSize: 13,
    fontFamily: Typography.body,
    color: Colors.text,
    marginBottom: Spacing.md,
    lineHeight: 18,
  },
  confirmBox: {
    marginTop: Spacing.sm,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.error,
  },
  confirmTitle: {
    fontSize: 15,
    fontFamily: Typography.bodyBold,
    color: Colors.error,
    marginBottom: Spacing.xs,
  },
  confirmBody: {
    fontSize: 13,
    fontFamily: Typography.body,
    color: Colors.text,
    marginBottom: Spacing.md,
    lineHeight: 18,
  },
});
