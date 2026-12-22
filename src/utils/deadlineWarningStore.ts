import { supabase } from './supabaseClient';

export interface DeadlineWarning {
  id: string;
  targetUserId: string;
  senderName: string;
  projectId: string;
  projectTitle: string;
  sectionName: string;
  accentColor: string;
  acknowledged: boolean;
  createdAt: string;
}

const LOCAL_WARNINGS_KEY = 'wf_deadline_warnings_v1';

interface DbDeadlineWarningRow {
  id: string;
  target_user_id: string;
  sender_name: string;
  project_id: string;
  project_title: string;
  section_name: string;
  accent_color: string | null;
  acknowledged: boolean | null;
  created_at: string;
}

function mapRow(row: DbDeadlineWarningRow): DeadlineWarning {
  return {
    id: row.id,
    targetUserId: row.target_user_id,
    senderName: row.sender_name,
    projectId: row.project_id,
    projectTitle: row.project_title,
    sectionName: row.section_name,
    accentColor: row.accent_color?.trim() || '#2563EB',
    acknowledged: Boolean(row.acknowledged),
    createdAt: row.created_at,
  };
}

function loadLocalWarnings(): DeadlineWarning[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_WARNINGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as DeadlineWarning[]) : [];
  } catch {
    return [];
  }
}

function saveLocalWarnings(items: DeadlineWarning[]): void {
  try {
    window.localStorage.setItem(LOCAL_WARNINGS_KEY, JSON.stringify(items.slice(0, 100)));
  } catch {
    // Ignore storage errors
  }
}

export async function sendDeadlineWarning(params: {
  supabaseMode: boolean;
  targetUserId: string;
  senderName: string;
  projectId: string;
  projectTitle: string;
  sectionName: string;
  accentColor: string;
}): Promise<{ ok: true; warning: DeadlineWarning } | { ok: false; error: string }> {
  const cleanSection = params.sectionName.trim() || 'Proyek';
  const cleanAccent = /^#[0-9a-fA-F]{6}$/.test(params.accentColor.trim())
    ? params.accentColor.trim()
    : '#2563EB';

  if (params.supabaseMode && supabase) {
    const { data, error } = await supabase
      .from('deadline_warnings')
      .insert({
        target_user_id: params.targetUserId,
        sender_name: params.senderName.trim() || 'Admin',
        project_id: params.projectId,
        project_title: params.projectTitle,
        section_name: cleanSection,
        accent_color: cleanAccent,
        acknowledged: false,
      })
      .select(
        'id, target_user_id, sender_name, project_id, project_title, section_name, accent_color, acknowledged, created_at'
      )
      .single();

    if (error || !data) {
      return {
        ok: false,
        error:
          error?.message ||
          'Gagal mengirim peringatan. Pastikan tabel deadline_warnings sudah dibuat di Supabase.',
      };
    }

    return { ok: true, warning: mapRow(data as DbDeadlineWarningRow) };
  }

  const warning: DeadlineWarning = {
    id: `warn-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
    targetUserId: params.targetUserId,
    senderName: params.senderName.trim() || 'Admin',
    projectId: params.projectId,
    projectTitle: params.projectTitle,
    sectionName: cleanSection,
    accentColor: cleanAccent,
    acknowledged: false,
    createdAt: new Date().toISOString(),
  };

  const existing = loadLocalWarnings();
  saveLocalWarnings([warning, ...existing]);
  return { ok: true, warning };
}

export async function fetchUnreadWarningsForUser(
  supabaseMode: boolean,
  userId: string
): Promise<DeadlineWarning[]> {
  if (!userId) return [];

  if (supabaseMode && supabase) {
    const { data, error } = await supabase
      .from('deadline_warnings')
      .select(
        'id, target_user_id, sender_name, project_id, project_title, section_name, accent_color, acknowledged, created_at'
      )
      .eq('target_user_id', userId)
      .eq('acknowledged', false)
      .order('created_at', { ascending: false })
      .limit(10);

    if (error || !data) return [];
    return (data as DbDeadlineWarningRow[]).map(mapRow);
  }

  return loadLocalWarnings().filter(
    (item) => item.targetUserId === userId && !item.acknowledged
  );
}

export async function acknowledgeDeadlineWarning(
  supabaseMode: boolean,
  warningId: string
): Promise<void> {
  if (!warningId) return;

  if (supabaseMode && supabase) {
    await supabase
      .from('deadline_warnings')
      .update({ acknowledged: true })
      .eq('id', warningId);
    return;
  }

  const existing = loadLocalWarnings();
  const next = existing.map((item) =>
    item.id === warningId ? { ...item, acknowledged: true } : item
  );
  saveLocalWarnings(next);
}
