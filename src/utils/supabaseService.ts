import {
  DEFAULT_RESERVED_DATA,
  SYNOLOGY_DRIVE_URL,
  THEME_COLOR_PRESETS,
  type BroadcastMessage,
  type DashboardReservedData,
  type ProfileConfig,
  type ReminderItem,
} from '../data/reservedData';
import type { CustomHoliday } from './runningTextSchedule';
import {
  normalizeProject,
  type AccountRole,
  type SafeUserAccount,
} from './authStore';
import { supabase } from './supabaseClient';

export interface GlobalWorkspaceSettings {
  companyName: string;
  salesList: string;
  synologyUrl: string;
  loginLogoUrl?: string;
  globalReminders: ReminderItem[];
  globalHolidays: CustomHoliday[];
  broadcastMessage?: BroadcastMessage | null;
}

interface DbWorkspaceSettingsRow {
  id: string;
  company_name: string | null;
  sales_list: string | null;
  synology_url: string | null;
  login_logo_url?: string | null;
  global_reminders?: unknown;
  global_holidays?: unknown;
  broadcast_message?: unknown;
}

interface DbUserProfileRow {
  id: string;
  email: string;
  role: string;
  full_name: string | null;
  job_title: string | null;
  avatar_url: string | null;
  theme_color?: string | null;
  ringtone_url?: string | null;
  ringtone_name?: string | null;
  last_seen_at?: string | null;
  created_at: string;
}

interface DbDashboardDataRow {
  user_id: string;
  incoming_projects: unknown;
  finished_projects: unknown;
  reminders: unknown;
  running_texts: unknown;
  daily_messages: unknown;
  custom_holidays: unknown;
  use_auto_running_text: boolean | null;
  ongoing: unknown;
}

function normalizeBroadcastMessage(raw: unknown): BroadcastMessage | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<BroadcastMessage>;
  if (
    typeof candidate.text === 'string' &&
    candidate.text.trim() &&
    typeof candidate.expiresAt === 'string' &&
    candidate.expiresAt.trim()
  ) {
    return {
      text: candidate.text.trim(),
      expiresAt: candidate.expiresAt,
      createdAt:
        typeof candidate.createdAt === 'string' && candidate.createdAt
          ? candidate.createdAt
          : new Date().toISOString(),
    };
  }
  return null;
}

function getDefaultGlobalSettings(): GlobalWorkspaceSettings {
  return {
    companyName: DEFAULT_RESERVED_DATA.profile.companyName,
    salesList: DEFAULT_RESERVED_DATA.profile.salesList ?? '',
    synologyUrl: SYNOLOGY_DRIVE_URL,
    loginLogoUrl: '',
    globalReminders: [],
    globalHolidays: [],
    broadcastMessage: null,
  };
}

function normalizeGlobalReminders(raw: unknown): ReminderItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is ReminderItem => Boolean(item) && typeof item === 'object' && typeof (item as ReminderItem).id === 'string')
    .map((r) => ({ ...r, isGlobal: true }));
}

function normalizeGlobalHolidays(raw: unknown): CustomHoliday[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is CustomHoliday => Boolean(item) && typeof item === 'object' && typeof (item as CustomHoliday).date === 'string' && typeof (item as CustomHoliday).name === 'string')
    .map((h) => ({ date: h.date.trim(), name: h.name.trim() }))
    .filter((h) => h.date && h.name);
}

function mapGlobalSettingsRow(row: DbWorkspaceSettingsRow | null): GlobalWorkspaceSettings {
  if (!row) return getDefaultGlobalSettings();
  return {
    companyName: row.company_name?.trim() || DEFAULT_RESERVED_DATA.profile.companyName,
    salesList: row.sales_list ?? '',
    synologyUrl: row.synology_url?.trim() || SYNOLOGY_DRIVE_URL,
    loginLogoUrl: typeof row.login_logo_url === 'string' ? row.login_logo_url : '',
    globalReminders: normalizeGlobalReminders(row.global_reminders),
    globalHolidays: normalizeGlobalHolidays(row.global_holidays),
    broadcastMessage: normalizeBroadcastMessage(row.broadcast_message),
  };
}

function mapRowToDashboardData(
  profileRow: DbUserProfileRow,
  dataRow: DbDashboardDataRow | undefined,
  globalSettings: GlobalWorkspaceSettings
): DashboardReservedData {
  const incomingRaw = Array.isArray(dataRow?.incoming_projects) ? dataRow.incoming_projects : [];
  const finishedRaw = Array.isArray(dataRow?.finished_projects) ? dataRow.finished_projects : [];
  const remindersRaw = Array.isArray(dataRow?.reminders) ? dataRow.reminders : [];
  const runningTextsRaw = Array.isArray(dataRow?.running_texts) ? dataRow.running_texts : [];
  const customHolidaysRaw = Array.isArray(dataRow?.custom_holidays) ? dataRow.custom_holidays : [];
  const dailyMessagesRaw =
    dataRow?.daily_messages && typeof dataRow.daily_messages === 'object'
      ? (dataRow.daily_messages as Record<string, string>)
      : {};
  const ongoingRaw =
    dataRow?.ongoing && typeof dataRow.ongoing === 'object' && Object.keys(dataRow.ongoing).length > 0
      ? (dataRow.ongoing as DashboardReservedData['ongoing'])
      : DEFAULT_RESERVED_DATA.ongoing;

  return {
    profile: {
      companyName: globalSettings.companyName,
      name: profileRow.full_name?.trim() || profileRow.email.split('@')[0] || 'Pengguna',
      role: profileRow.job_title?.trim() || (profileRow.role === 'admin' ? 'Admin' : 'Staff'),
      avatarUrl: profileRow.avatar_url ?? '',
      synologyUrl: globalSettings.synologyUrl,
      salesList: globalSettings.salesList,
      loginLogoUrl: globalSettings.loginLogoUrl ?? '',
      ringtoneUrl: typeof profileRow.ringtone_url === 'string' ? profileRow.ringtone_url : '',
      ringtoneName: typeof profileRow.ringtone_name === 'string' ? profileRow.ringtone_name : '',
      themeColor:
        typeof profileRow.theme_color === 'string' &&
        /^#[0-9a-fA-F]{6}$/.test(profileRow.theme_color.trim())
          ? profileRow.theme_color.trim()
          : THEME_COLOR_PRESETS[0].hex,
    },
    ongoing: ongoingRaw,
    useAutoRunningText: dataRow?.use_auto_running_text ?? true,
    runningTexts: runningTextsRaw.filter((item): item is string => typeof item === 'string'),
    dailyMessages: dailyMessagesRaw,
    customHolidays: customHolidaysRaw,
    incomingProjects: incomingRaw.map((item, idx) => normalizeProject(item as Record<string, unknown>, idx)),
    finishedProjects: finishedRaw.map((item, idx) => normalizeProject(item as Record<string, unknown>, idx)),
    reminders: remindersRaw,
  } as DashboardReservedData;
}

export async function fetchGlobalWorkspaceSettings(): Promise<GlobalWorkspaceSettings> {
  if (!supabase) return getDefaultGlobalSettings();
  const withLogo = await supabase
    .from('workspace_settings')
    .select('id, company_name, sales_list, synology_url, login_logo_url, global_reminders, global_holidays, broadcast_message')
    .eq('id', 'global')
    .maybeSingle();

  if (!withLogo.error) {
    return mapGlobalSettingsRow(withLogo.data as DbWorkspaceSettingsRow | null);
  }

  const full = await supabase
    .from('workspace_settings')
    .select('id, company_name, sales_list, synology_url, global_reminders, global_holidays, broadcast_message')
    .eq('id', 'global')
    .maybeSingle();

  if (!full.error) {
    return mapGlobalSettingsRow(full.data as DbWorkspaceSettingsRow | null);
  }

  const extended = await supabase
    .from('workspace_settings')
    .select('id, company_name, sales_list, synology_url, global_reminders, global_holidays')
    .eq('id', 'global')
    .maybeSingle();

  if (!extended.error) {
    return mapGlobalSettingsRow(extended.data as DbWorkspaceSettingsRow | null);
  }

  // Fallback for projects that haven't run the global_reminders/global_holidays column migration yet
  const fallback = await supabase
    .from('workspace_settings')
    .select('id, company_name, sales_list, synology_url')
    .eq('id', 'global')
    .maybeSingle();

  if (fallback.error || !fallback.data) return getDefaultGlobalSettings();
  return mapGlobalSettingsRow(fallback.data as DbWorkspaceSettingsRow);
}

export async function updateGlobalWorkspaceSettings(
  updates: Partial<GlobalWorkspaceSettings>
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!supabase) return { ok: false, error: 'Supabase belum dikonfigurasi.' };

  const payload: Record<string, unknown> = {
    id: 'global',
    updated_at: new Date().toISOString(),
  };
  if (updates.companyName !== undefined) payload.company_name = updates.companyName.trim();
  if (updates.salesList !== undefined) payload.sales_list = updates.salesList;
  if (updates.synologyUrl !== undefined) payload.synology_url = updates.synologyUrl.trim();
  if (updates.loginLogoUrl !== undefined) payload.login_logo_url = updates.loginLogoUrl;
  if (updates.globalReminders !== undefined) payload.global_reminders = updates.globalReminders;
  if (updates.globalHolidays !== undefined) payload.global_holidays = updates.globalHolidays;
  if (updates.broadcastMessage !== undefined) payload.broadcast_message = updates.broadcastMessage;

  const { error } = await supabase
    .from('workspace_settings')
    .upsert(payload, { onConflict: 'id' });

  if (error) {
    if (/login_logo_url/i.test(error.message)) {
      return {
        ok: false,
        error: 'Kolom login_logo_url belum ada di database. Jalankan SQL migrasi terbaru di Supabase SQL Editor.',
      };
    }
    return { ok: false, error: error.message || 'Gagal menyimpan pengaturan perusahaan.' };
  }
  return { ok: true };
}

export async function updateUserThemeColor(
  userId: string,
  hexColor: string
): Promise<void> {
  if (!supabase || !userId) return;
  const cleaned = hexColor.trim();
  if (!/^#[0-9a-fA-F]{6}$/.test(cleaned)) return;
  await supabase
    .from('user_profiles')
    .update({ theme_color: cleaned, updated_at: new Date().toISOString() })
    .eq('id', userId);
}

export async function loadSupabaseAccountsForUser(authUser: {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown>;
}): Promise<
  | {
      ok: true;
      accounts: SafeUserAccount[];
      globalSettings: GlobalWorkspaceSettings;
    }
  | { ok: false; error: string }
> {
  if (!supabase) return { ok: false, error: 'Supabase belum dikonfigurasi.' };

  const globalSettings = await fetchGlobalWorkspaceSettings();

  // Read accessible profiles (own row for Anggota, all rows for Admin via RLS)
  let { data: profileRows, error: profileErr } = await supabase
    .from('user_profiles')
    .select('id, email, role, full_name, job_title, avatar_url, theme_color, ringtone_url, ringtone_name, created_at')
    .order('created_at', { ascending: true });

  if (profileErr && /ringtone_url|ringtone_name/i.test(profileErr.message)) {
    const midRes = await supabase
      .from('user_profiles')
      .select('id, email, role, full_name, job_title, avatar_url, theme_color, created_at')
      .order('created_at', { ascending: true });
    profileRows = midRes.data as typeof profileRows;
    profileErr = midRes.error;
  }

  if (profileErr && /theme_color/i.test(profileErr.message)) {
    const legacyRes = await supabase
      .from('user_profiles')
      .select('id, email, role, full_name, job_title, avatar_url, created_at')
      .order('created_at', { ascending: true });
    profileRows = legacyRes.data as typeof profileRows;
    profileErr = legacyRes.error;
  }

  if (profileErr) {
    return { ok: false, error: `Gagal memuat profil akun: ${profileErr.message}` };
  }

  // Ensure current user row exists in case trigger hadn't run yet
  const rows = (profileRows ?? []) as DbUserProfileRow[];
  const hasSelf = rows.some((r) => r.id === authUser.id);
  if (!hasSelf) {
    const fallbackEmail = (authUser.email ?? '').trim().toLowerCase();
    const rawMetaName = authUser.user_metadata?.full_name;
    const fallbackName =
      typeof rawMetaName === 'string' && rawMetaName.trim()
        ? rawMetaName.trim()
        : fallbackEmail.split('@')[0] || 'Pengguna';

    const { error: insertProfileErr } = await supabase.from('user_profiles').insert({
      id: authUser.id,
      email: fallbackEmail,
      role: 'user',
      full_name: fallbackName,
      job_title: 'Staff',
      avatar_url: '',
    });
    if (insertProfileErr) {
      return {
        ok: false,
        error: `Profil akun belum tersedia di database (${insertProfileErr.message}). Pastikan supabase/schema.sql sudah dijalankan.`,
      };
    }

    await supabase.from('account_dashboard_data').upsert(
      { user_id: authUser.id },
      { onConflict: 'user_id' }
    );

    let retry = await supabase
      .from('user_profiles')
      .select('id, email, role, full_name, job_title, avatar_url, theme_color, ringtone_url, ringtone_name, created_at')
      .order('created_at', { ascending: true });

    if (retry.error && /ringtone_url|ringtone_name/i.test(retry.error.message)) {
      const midRetry = await supabase
        .from('user_profiles')
        .select('id, email, role, full_name, job_title, avatar_url, theme_color, created_at')
        .order('created_at', { ascending: true });
      retry = midRetry as typeof retry;
    }

    if (retry.error && /theme_color/i.test(retry.error.message)) {
      const legacyRetry = await supabase
        .from('user_profiles')
        .select('id, email, role, full_name, job_title, avatar_url, created_at')
        .order('created_at', { ascending: true });
      retry = legacyRetry as typeof retry;
    }

    if (retry.error) {
      return { ok: false, error: `Gagal memuat profil akun: ${retry.error.message}` };
    }
    profileRows = retry.data;
  }

  // Read accessible dashboard rows (own row for Anggota, all rows for Admin via RLS)
  const { data: dashboardRows, error: dataErr } = await supabase
    .from('account_dashboard_data')
    .select(
      'user_id, incoming_projects, finished_projects, reminders, running_texts, daily_messages, custom_holidays, use_auto_running_text, ongoing'
    );

  if (dataErr) {
    return { ok: false, error: `Gagal memuat data proyek: ${dataErr.message}` };
  }

  const dataByUserId = new Map<string, DbDashboardDataRow>();
  for (const row of (dashboardRows ?? []) as DbDashboardDataRow[]) {
    dataByUserId.set(row.user_id, row);
  }

  // Ensure current user has a dashboard row
  if (!dataByUserId.has(authUser.id)) {
    await supabase.from('account_dashboard_data').upsert(
      { user_id: authUser.id },
      { onConflict: 'user_id' }
    );
  }

  const finalProfiles = (profileRows ?? []) as DbUserProfileRow[];
  const accounts: SafeUserAccount[] = finalProfiles.map((prof) => {
    const role: AccountRole = prof.role === 'admin' ? 'admin' : 'user';
    return {
      id: prof.id,
      email: prof.email,
      role,
      createdAt: prof.created_at,
      data: mapRowToDashboardData(prof, dataByUserId.get(prof.id), globalSettings),
    };
  });

  return { ok: true, accounts, globalSettings };
}

export async function saveSupabaseDashboardData(
  userId: string,
  data: DashboardReservedData
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!supabase) return { ok: false, error: 'Supabase belum dikonfigurasi.' };

  const fields = {
    incoming_projects: data.incomingProjects,
    finished_projects: data.finishedProjects,
    reminders: data.reminders ?? [],
    running_texts: data.runningTexts,
    daily_messages: data.dailyMessages,
    custom_holidays: data.customHolidays,
    use_auto_running_text: data.useAutoRunningText,
    ongoing: data.ongoing,
    updated_at: new Date().toISOString(),
  };

  // Update first so Admin modifying a member's existing row only hits the UPDATE RLS policy
  // (Postgres upsert always evaluates the INSERT WITH CHECK policy even on conflict updates).
  const { data: updatedRows, error: updateErr } = await supabase
    .from('account_dashboard_data')
    .update(fields)
    .eq('user_id', userId)
    .select('user_id');

  if (updateErr) {
    return { ok: false, error: updateErr.message || 'Gagal menyimpan data ke database.' };
  }

  if (Array.isArray(updatedRows) && updatedRows.length > 0) {
    return { ok: true };
  }

  // Row doesn't exist yet for this user — insert it once
  const { error: insertErr } = await supabase
    .from('account_dashboard_data')
    .insert({ user_id: userId, ...fields });

  if (insertErr) {
    return { ok: false, error: insertErr.message || 'Gagal menyimpan data ke database.' };
  }
  return { ok: true };
}

export async function supabaseSignIn(
  emailInput: string,
  password: string
): Promise<{ ok: true; userId: string } | { ok: false; error: string }> {
  if (!supabase) return { ok: false, error: 'Supabase belum dikonfigurasi.' };
  const email = emailInput.trim().toLowerCase();
  if (!email || !password) {
    return { ok: false, error: 'Email dan kata sandi wajib diisi.' };
  }

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    const msg = error?.message ?? '';
    if (/invalid login credentials/i.test(msg)) {
      return { ok: false, error: 'Email atau kata sandi salah.' };
    }
    if (/email not confirmed/i.test(msg)) {
      return {
        ok: false,
        error: 'Email belum dikonfirmasi. Cek kotak masuk email Anda terlebih dahulu.',
      };
    }
    return { ok: false, error: msg || 'Gagal masuk ke akun.' };
  }

  return { ok: true, userId: data.user.id };
}

export async function supabaseSignUp(params: {
  email: string;
  password: string;
  fullName: string;
}): Promise<
  | { ok: true; needsEmailConfirmation: boolean; userId?: string }
  | { ok: false; error: string }
> {
  if (!supabase) return { ok: false, error: 'Supabase belum dikonfigurasi.' };
  const email = params.email.trim().toLowerCase();
  const fullName = params.fullName.trim();
  if (!email || !email.includes('@')) {
    return { ok: false, error: 'Masukkan alamat email yang valid.' };
  }
  if (params.password.length < 6) {
    return { ok: false, error: 'Kata sandi minimal 6 karakter.' };
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password: params.password,
    options: {
      emailRedirectTo: window.location.origin,
      data: {
        full_name: fullName || email.split('@')[0] || 'Pengguna',
      },
    },
  });

  if (error) {
    return { ok: false, error: error.message || 'Gagal membuat akun.' };
  }

  if (!data.session) {
    return { ok: true, needsEmailConfirmation: true, userId: data.user?.id };
  }
  return { ok: true, needsEmailConfirmation: false, userId: data.user?.id };
}

export async function supabaseSignOut(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function supabaseVerifyPassword(
  email: string,
  password: string
): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  return !error;
}

export async function supabaseSendPasswordReset(
  email: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!supabase) return { ok: false, error: 'Supabase belum dikonfigurasi.' };
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: window.location.origin,
  });
  if (error) {
    return { ok: false, error: error.message || 'Gagal mengirim email reset kata sandi.' };
  }
  return { ok: true };
}

export async function supabaseUpdateAccountDetails(params: {
  accountId: string;
  actorRole: AccountRole;
  isSelf: boolean;
  profile?: Partial<ProfileConfig>;
  newEmail?: string;
  newPassword?: string;
}): Promise<{ ok: true; message?: string } | { ok: false; error: string }> {
  if (!supabase) return { ok: false, error: 'Supabase belum dikonfigurasi.' };

  const messages: string[] = [];

  // 1. Update global workspace settings when Admin updates them
  if (params.actorRole === 'admin' && params.profile) {
    const globalUpdates: Partial<GlobalWorkspaceSettings> = {};
    if (params.profile.companyName !== undefined) {
      globalUpdates.companyName = params.profile.companyName;
    }
    if (params.profile.salesList !== undefined) {
      globalUpdates.salesList = params.profile.salesList;
    }
    if (params.profile.synologyUrl !== undefined) {
      globalUpdates.synologyUrl = params.profile.synologyUrl;
    }
    if (params.profile.loginLogoUrl !== undefined) {
      globalUpdates.loginLogoUrl = params.profile.loginLogoUrl;
    }
    if (Object.keys(globalUpdates).length > 0) {
      const globalRes = await updateGlobalWorkspaceSettings(globalUpdates);
      if (!globalRes.ok) return globalRes;
    }
  }

  // 2. Credential + profile updates for another user via @supabase/server API
  if (!params.isSelf && params.actorRole === 'admin') {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    const accessToken = session?.access_token;
    if (accessToken && (params.newEmail || params.newPassword)) {
      try {
        const resp = await fetch('/api/admin/update-user', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            userId: params.accountId,
            fullName: params.profile?.name,
            jobTitle: params.profile?.role,
            email: params.newEmail,
            password: params.newPassword,
          }),
        });
        if (resp.ok) {
          const payload = (await resp.json().catch(() => null)) as {
            message?: string;
          } | null;
          return {
            ok: true,
            message:
              payload?.message ??
              'Data akun berhasil diperbarui di Supabase Auth & database.',
          };
        }
        const errPayload = (await resp.json().catch(() => null)) as {
          error?: string;
        } | null;
        if (resp.status !== 404) {
          return {
            ok: false,
            error:
              errPayload?.error ||
              'Gagal memperbarui kredensial melalui server API.',
          };
        }
      } catch {
        // Fall through to profile-only update if /api/* is unavailable locally
      }
    }
  }

  // 3. Update user_profiles metadata
  if (params.profile) {
    const profilePayload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (params.profile.name !== undefined) profilePayload.full_name = params.profile.name.trim();
    if (params.profile.role !== undefined) profilePayload.job_title = params.profile.role.trim();
    if (params.profile.avatarUrl !== undefined) profilePayload.avatar_url = params.profile.avatarUrl;
    if (params.profile.ringtoneUrl !== undefined) profilePayload.ringtone_url = params.profile.ringtoneUrl;
    if (params.profile.ringtoneName !== undefined) profilePayload.ringtone_name = params.profile.ringtoneName;

    if (Object.keys(profilePayload).length > 1) {
      const { error } = await supabase
        .from('user_profiles')
        .update(profilePayload)
        .eq('id', params.accountId);
      if (error) {
        if (/ringtone_url|ringtone_name/i.test(error.message)) {
          return {
            ok: false,
            error: 'Kolom ringtone belum ada di database. Jalankan SQL migrasi terbaru di Supabase SQL Editor.',
          };
        }
        return { ok: false, error: error.message || 'Gagal memperbarui profil.' };
      }
    }
  }

  // 4. Self credential updates
  if (params.isSelf) {
    if (params.newEmail) {
      const cleanedEmail = params.newEmail.trim().toLowerCase();
      let updatedViaServer = false;

      if (params.actorRole === 'admin') {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        const accessToken = session?.access_token;
        if (accessToken) {
          try {
            const resp = await fetch('/api/admin/update-user', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${accessToken}`,
              },
              body: JSON.stringify({
                userId: params.accountId,
                fullName: params.profile?.name,
                jobTitle: params.profile?.role,
                email: cleanedEmail,
              }),
            });
            if (resp.ok) {
              updatedViaServer = true;
              messages.push('Email berhasil diperbarui langsung.');
            }
          } catch {
            // Fall through to standard Supabase email confirmation flow
          }
        }
      }

      if (!updatedViaServer) {
        const { error } = await supabase.auth.updateUser(
          { email: cleanedEmail },
          { emailRedirectTo: window.location.origin }
        );
        if (error) {
          return { ok: false, error: error.message || 'Gagal memperbarui email.' };
        }
        messages.push('Link konfirmasi email baru telah dikirim ke kotak masuk Anda (cek juga folder Spam).');
      }
    }
    if (params.newPassword) {
      const { error } = await supabase.auth.updateUser({
        password: params.newPassword,
      });
      if (error) {
        return { ok: false, error: error.message || 'Gagal memperbarui kata sandi.' };
      }
    }
  } else if (params.newPassword || params.newEmail) {
    messages.push(
      'Profil diperbarui. Endpoint /api/admin/update-user belum aktif di environment ini untuk mengubah email/kata sandi.'
    );
  }

  return {
    ok: true,
    message: messages.length > 0 ? messages.join(' ') : undefined,
  };
}

export async function supabaseDeleteMemberProfile(
  accountId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!supabase) return { ok: false, error: 'Supabase belum dikonfigurasi.' };

  const {
    data: { session },
  } = await supabase.auth.getSession();

  const accessToken = session?.access_token;
  if (accessToken) {
    try {
      const resp = await fetch('/api/admin/delete-user', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ userId: accountId }),
      });
      if (resp.ok) {
        return { ok: true };
      }
      if (resp.status !== 404) {
        const errPayload = (await resp.json().catch(() => null)) as {
          error?: string;
        } | null;
        return {
          ok: false,
          error:
            errPayload?.error ||
            'Gagal menghapus akun melalui server API.',
        };
      }
    } catch {
      // Fall through to profile-row deletion if /api/* is unavailable locally
    }
  }

  const { error } = await supabase
    .from('user_profiles')
    .delete()
    .eq('id', accountId);

  if (error) {
    return { ok: false, error: error.message || 'Gagal menghapus data anggota.' };
  }
  return { ok: true };
}
