import { THEME_COLOR_PRESETS } from '../data/reservedData';
import type { SafeUserAccount } from './authStore';
import { supabase } from './supabaseClient';

export interface ChatUserEntry {
  id: string;
  name: string;
  role: string; // Jabatan
  avatarUrl: string;
  themeColor: string;
  isAdmin: boolean;
  lastSeenAt?: string | null;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  recipientId: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

const LOCAL_CHAT_KEY = 'wf_chat_messages_v1';

interface DbChatMessageRow {
  id: string;
  sender_id: string;
  recipient_id: string;
  body: string;
  read_at: string | null;
  created_at: string;
}

interface DbProfileRow {
  id: string;
  email: string;
  role: string;
  full_name: string | null;
  job_title: string | null;
  avatar_url: string | null;
  theme_color?: string | null;
  last_seen_at?: string | null;
}

function mapMessageRow(row: DbChatMessageRow): ChatMessage {
  return {
    id: row.id,
    senderId: row.sender_id,
    recipientId: row.recipient_id,
    body: row.body,
    readAt: row.read_at,
    createdAt: row.created_at,
  };
}

function loadLocalMessages(): ChatMessage[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_CHAT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as ChatMessage[]) : [];
  } catch {
    return [];
  }
}

function saveLocalMessages(items: ChatMessage[]): void {
  try {
    window.localStorage.setItem(LOCAL_CHAT_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage errors
  }
}

export function formatChatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

export function formatChatPreviewTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const sameDay =
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(d) ===
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(now);
  if (sameDay) return formatChatTime(iso);
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
  }).format(d);
}

export function mergeChatMessagesIdempotent(
  existing: ChatMessage[],
  incoming: ChatMessage[]
): ChatMessage[] {
  const byId = new Map<string, ChatMessage>();
  for (const m of existing) byId.set(m.id, m);
  for (const m of incoming) byId.set(m.id, m);
  return Array.from(byId.values()).sort(
    (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)
  );
}

export async function fetchChatDirectory(
  supabaseMode: boolean,
  currentUserId: string,
  localAccounts: SafeUserAccount[]
): Promise<ChatUserEntry[]> {
  if (supabaseMode && supabase) {
    let { data, error } = await supabase
      .from('user_profiles')
      .select('id, email, role, full_name, job_title, avatar_url, theme_color, last_seen_at')
      .neq('id', currentUserId)
      .order('full_name', { ascending: true });

    if (error && /(theme_color|last_seen_at)/i.test(error.message)) {
      const legacy = await supabase
        .from('user_profiles')
        .select('id, email, role, full_name, job_title, avatar_url')
        .neq('id', currentUserId)
        .order('full_name', { ascending: true });
      data = legacy.data as typeof data;
      error = legacy.error;
    }

    if (!error && Array.isArray(data)) {
      return (data as DbProfileRow[]).map((row) => ({
        id: row.id,
        name: row.full_name?.trim() || row.email.split('@')[0] || 'Pengguna',
        role: row.job_title?.trim() || (row.role === 'admin' ? 'Admin' : 'Staff'),
        avatarUrl: row.avatar_url ?? '',
        themeColor:
          row.theme_color && /^#[0-9a-fA-F]{6}$/.test(row.theme_color.trim())
            ? row.theme_color.trim()
            : THEME_COLOR_PRESETS[0].hex,
        isAdmin: row.role === 'admin',
        lastSeenAt: row.last_seen_at ?? null,
      }));
    }
  }

  return localAccounts
    .filter((acc) => acc.id !== currentUserId)
    .map((acc) => ({
      id: acc.id,
      name: acc.data.profile.name.trim() || acc.email.split('@')[0] || 'Pengguna',
      role: acc.data.profile.role.trim() || (acc.role === 'admin' ? 'Admin' : 'Staff'),
      avatarUrl: acc.data.profile.avatarUrl ?? '',
      themeColor: acc.data.profile.themeColor?.trim() || THEME_COLOR_PRESETS[0].hex,
      isAdmin: acc.role === 'admin',
      lastSeenAt: null,
    }));
}

export async function fetchAllChatMessagesForUser(
  supabaseMode: boolean,
  currentUserId: string
): Promise<ChatMessage[]> {
  if (!currentUserId) return [];

  if (supabaseMode && supabase) {
    const { data, error } = await supabase
      .from('chat_messages')
      .select('id, sender_id, recipient_id, body, read_at, created_at')
      .or(`sender_id.eq.${currentUserId},recipient_id.eq.${currentUserId}`)
      .order('created_at', { ascending: true });

    if (error || !data) return [];
    return (data as DbChatMessageRow[]).map(mapMessageRow);
  }

  return loadLocalMessages().filter(
    (m) => m.senderId === currentUserId || m.recipientId === currentUserId
  );
}

export async function sendChatMessage(params: {
  supabaseMode: boolean;
  senderId: string;
  recipientId: string;
  body: string;
}): Promise<{ ok: true; message: ChatMessage } | { ok: false; error: string }> {
  const cleaned = params.body.trim();
  if (!cleaned) return { ok: false, error: 'Pesan tidak boleh kosong.' };

  if (params.supabaseMode && supabase) {
    const { data, error } = await supabase
      .from('chat_messages')
      .insert({
        sender_id: params.senderId,
        recipient_id: params.recipientId,
        body: cleaned,
      })
      .select('id, sender_id, recipient_id, body, read_at, created_at')
      .single();

    if (error || !data) {
      return {
        ok: false,
        error:
          error?.message ||
          'Gagal mengirim pesan. Pastikan tabel chat_messages sudah dibuat di Supabase.',
      };
    }

    return { ok: true, message: mapMessageRow(data as DbChatMessageRow) };
  }

  const msg: ChatMessage = {
    id: `msg-${Date.now()}-${Math.random().toString(16).slice(2, 7)}`,
    senderId: params.senderId,
    recipientId: params.recipientId,
    body: cleaned,
    readAt: null,
    createdAt: new Date().toISOString(),
  };
  const all = loadLocalMessages();
  saveLocalMessages([...all, msg]);
  return { ok: true, message: msg };
}

export async function markConversationRead(
  supabaseMode: boolean,
  currentUserId: string,
  otherUserId: string
): Promise<string> {
  const readIso = new Date().toISOString();

  if (supabaseMode && supabase) {
    await supabase
      .from('chat_messages')
      .update({ read_at: readIso })
      .eq('sender_id', otherUserId)
      .eq('recipient_id', currentUserId)
      .is('read_at', null);
    return readIso;
  }

  const all = loadLocalMessages();
  let changed = false;
  const next = all.map((m) => {
    if (m.senderId === otherUserId && m.recipientId === currentUserId && !m.readAt) {
      changed = true;
      return { ...m, readAt: readIso };
    }
    return m;
  });
  if (changed) saveLocalMessages(next);
  return readIso;
}

export function subscribeChatMessages(
  supabaseMode: boolean,
  currentUserId: string,
  onUpsert: (msg: ChatMessage) => void
): () => void {
  if (!currentUserId) return () => undefined;

  if (!supabaseMode || !supabase) {
    const onStorage = (e: StorageEvent) => {
      if (e.key === LOCAL_CHAT_KEY) {
        const mine = loadLocalMessages().filter(
          (m) => m.senderId === currentUserId || m.recipientId === currentUserId
        );
        for (const m of mine) onUpsert(m);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }

  const client = supabase;
  const channel = client
    .channel(`chat-messages-${currentUserId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'chat_messages',
        filter: `recipient_id=eq.${currentUserId}`,
      },
      (payload) => {
        if (payload.new) onUpsert(mapMessageRow(payload.new as DbChatMessageRow));
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'chat_messages',
        filter: `sender_id=eq.${currentUserId}`,
      },
      (payload) => {
        if (payload.new) onUpsert(mapMessageRow(payload.new as DbChatMessageRow));
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'chat_messages',
        filter: `sender_id=eq.${currentUserId}`,
      },
      (payload) => {
        if (payload.new) onUpsert(mapMessageRow(payload.new as DbChatMessageRow));
      }
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}
