import type { BroadcastMessage } from '../data/reservedData';
import { supabase } from './supabaseClient';

const LOCAL_BROADCAST_KEY = 'wf_broadcast_message_v1';
const BROADCAST_DURATION_MS = 60_000;

export function isBroadcastActive(
  msg: BroadcastMessage | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!msg || !msg.text?.trim() || !msg.expiresAt) return false;
  const exp = Date.parse(msg.expiresAt);
  return Number.isFinite(exp) && exp > nowMs;
}

export function loadLocalBroadcast(): BroadcastMessage | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_BROADCAST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BroadcastMessage;
    return isBroadcastActive(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveLocalBroadcast(msg: BroadcastMessage | null): void {
  try {
    if (msg) {
      window.localStorage.setItem(LOCAL_BROADCAST_KEY, JSON.stringify(msg));
    } else {
      window.localStorage.removeItem(LOCAL_BROADCAST_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export async function publishBroadcastMessage(params: {
  supabaseMode: boolean;
  text: string;
}): Promise<{ ok: true; message: BroadcastMessage } | { ok: false; error: string }> {
  const cleaned = params.text.trim();
  if (!cleaned) {
    return { ok: false, error: 'Pesan pengumuman tidak boleh kosong.' };
  }

  const now = new Date();
  const msg: BroadcastMessage = {
    text: cleaned,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + BROADCAST_DURATION_MS).toISOString(),
  };

  if (params.supabaseMode && supabase) {
    const { error } = await supabase
      .from('workspace_settings')
      .upsert(
        {
          id: 'global',
          broadcast_message: msg,
          updated_at: now.toISOString(),
        },
        { onConflict: 'id' }
      );

    if (error) {
      return {
        ok: false,
        error:
          error.message ||
          'Gagal menyiarkan pesan. Pastikan kolom broadcast_message sudah dibuat di Supabase.',
      };
    }

    // Best-effort instant push over Realtime broadcast channel
    const channel = supabase.channel('workspace-broadcast');
    await channel.send({
      type: 'broadcast',
      event: 'running-text-broadcast',
      payload: msg,
    });
    void supabase.removeChannel(channel);
    return { ok: true, message: msg };
  }

  saveLocalBroadcast(msg);
  return { ok: true, message: msg };
}

export function subscribeBroadcastChannel(
  supabaseMode: boolean,
  onReceive: (msg: BroadcastMessage) => void
): () => void {
  if (!supabaseMode || !supabase) {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === LOCAL_BROADCAST_KEY) {
        const local = loadLocalBroadcast();
        if (local) onReceive(local);
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }

  const client = supabase;
  const channel = client
    .channel('workspace-broadcast-listener')
    .on('broadcast', { event: 'running-text-broadcast' }, (payload) => {
      const msg = payload.payload as BroadcastMessage | undefined;
      if (msg && isBroadcastActive(msg)) {
        onReceive(msg);
      }
    })
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}
