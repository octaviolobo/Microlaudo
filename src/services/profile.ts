import { AppError, ErrorCodes } from '@/lib/errors';
import { validateCrm } from '@/lib/validation';

import { supabase } from './supabase';

import type { SocialLinks } from '@/lib/socialLinks';
import type { DoctorRow } from '@/types/database';

export type ProfileUpdateInput = {
  full_name: string;
  crm: string;
  rqe?: string | null;
  preferred_language?: string;
  clinic_name?: string | null;
  clinic_cnpj?: string | null;
  clinic_address?: string | null;
  clinic_phone?: string | null;
  default_reference?: string;
  logo_url?: string | null;
  signature_url?: string | null;
  social_links?: SocialLinks | null;
};

// RLS filtra automaticamente pelo auth.uid() — não precisa passar doctor_id
export async function getProfile(): Promise<DoctorRow> {
  const { data, error } = await supabase
    .from('doctors')
    .select('*')
    .maybeSingle();

  if (error) throw new AppError(ErrorCodes.PROFILE_NOT_FOUND, error.message, error);
  if (!data) throw new AppError(ErrorCodes.PROFILE_NOT_FOUND, 'Perfil não encontrado');
  return data;
}

export async function updateProfile(input: ProfileUpdateInput): Promise<DoctorRow> {
  validateCrm(input.crm);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new AppError(ErrorCodes.PROFILE_UPDATE_FAILED, 'Usuário não autenticado');

  const { data, error } = await supabase
    .from('doctors')
    .update(input)
    .eq('user_id', user.id)
    .select()
    .single();

  if (error) throw new AppError(ErrorCodes.PROFILE_UPDATE_FAILED, error.message, error);
  return data;
}
