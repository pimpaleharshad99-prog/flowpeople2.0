import { supabase } from './supabase';

export interface VaultAdminUser {
  id: string;
  email: string;
  fullName: string;
  role: 'superadmin' | 'admin' | 'editor';
}

export const vaultAuth = {
  async login(
    email: string,
    password: string
  ): Promise<{ success: boolean; user?: VaultAdminUser; error?: string }> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      return { success: false, error: 'Email and password are required.' };
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (error || !data.user) {
      return { success: false, error: error?.message || 'Invalid credentials.' };
    }

    const { data: profile, error: profileError } = await supabase
      .from('vault_profiles')
      .select('id, email, full_name, role, is_active')
      .eq('id', data.user.id)
      .single();

    if (
      profileError ||
      !profile ||
      !profile.is_active ||
      !['superadmin', 'admin', 'editor'].includes(profile.role)
    ) {
      await supabase.auth.signOut();
      return {
        success: false,
        error: 'Access denied: this account is not authorized for Fluxora Vault Admin.',
      };
    }

    return {
      success: true,
      user: {
        id: profile.id,
        email: profile.email,
        fullName: profile.full_name || 'Vault Admin',
        role: profile.role,
      },
    };
  },

  async checkAuth(): Promise<{ authenticated: boolean; user: VaultAdminUser | null }> {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const session = sessionData?.session;
      if (!session?.user) {
        return { authenticated: false, user: null };
      }

      const { data: profile, error } = await supabase
        .from('vault_profiles')
        .select('id, email, full_name, role, is_active')
        .eq('id', session.user.id)
        .single();

      if (
        error ||
        !profile ||
        !profile.is_active ||
        !['superadmin', 'admin', 'editor'].includes(profile.role)
      ) {
        return { authenticated: false, user: null };
      }

      return {
        authenticated: true,
        user: {
          id: profile.id,
          email: profile.email,
          fullName: profile.full_name || 'Vault Admin',
          role: profile.role,
        },
      };
    } catch {
      return { authenticated: false, user: null };
    }
  },

  async logout(): Promise<void> {
    try {
      await supabase.auth.signOut();
    } catch {}
  },
};
