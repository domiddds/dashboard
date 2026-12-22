import { supabase } from './supabaseClient';

const LOCAL_PRESENCE_KEY = 'wf_presence_v1';
const ONLINE_THRESHOLD_MS = 2 * 60 * 1000; // 2 minutes

function loadLocalPresence(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(LOCAL_PRESENCE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function writeLocalPresenceHeartbeat(userId: string): void {
  if (!userId) return;
  try {
    const current = loadLocalPresence();
    current[userId] = new Date().toISOString();
    window.localStorage.setItem(LOCAL_PRESENCE_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage errors
  }
}

export function getLocalOnlineUserIds(): Set<string> {
  const map = loadLocalPresence();
  const now = Date.now();
  const result = new Set<string>();
  for (const [uid, iso] of Object.entries(map)) {
    const ts = Date.parse(iso);
    if (Number.isFinite(ts) && now - ts < ONLINE_THRESHOLD_MS) {
      result.add(uid);
    }
  }
  return result;
}

export function isTimestampOnline(lastSeenIso?: string | null): boolean {
  if (!lastSeenIso) return false;
  const ts = Date.parse(lastSeenIso);
  if (!Number.isFinite(ts)) return false;
  return Date.now() - ts < ONLINE_THRESHOLD_MS;
}

export async function updateSupabaseLastSeen(userId: string): Promise<void> {
  if (!supabase || !userId) return;
  await supabase
    .from('user_profiles')
    .update({ last_seen_at: new Date().toISOString() })
    .eq('id', userId);
}

export function subscribeWorkspacePresence(
  supabaseMode: boolean,
  currentUserId: string,
  onOnlineIdsChange: (onlineIds: Set<string>) => void
): () => void {
  if (!currentUserId) return () => undefined;

  if (!supabaseMode || !supabase) {
    const emit = () => {
      writeLocalPresenceHeartbeat(currentUserId);
      onOnlineIdsChange(getLocalOnlineUserIds());
    };
    emit();
    const timer = window.setInterval(emit, 15_000);
    const onStorage = (e: StorageEvent) => {
      if (e.key === LOCAL_PRESENCE_KEY) {
        onOnlineIdsChange(getLocalOnlineUserIds());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('storage', onStorage);
    };
  }

  const client = supabase;
  const channel = client.channel('workspace-presence', {
    config: { presence: { key: currentUserId } },
  });

  const emitPresence = () => {
    const state = channel.presenceState();
    const ids = new Set<string>([currentUserId]);
    for (const key of Object.keys(state)) {
      if (key) ids.add(key);
    }
    onOnlineIdsChange(ids);
  };

  channel
    .on('presence', { event: 'sync' }, emitPresence)
    .on('presence', { event: 'join' }, emitPresence)
    .on('presence', { event: 'leave' }, emitPresence)
    .subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await channel.track({
          userId: currentUserId,
          onlineAt: new Date().toISOString(),
        });
      }
    });

  // Also persist last_seen_at heartbeat for fallback accuracy
  void updateSupabaseLastSeen(currentUserId);
  const heartbeat = window.setInterval(() => {
    void updateSupabaseLastSeen(currentUserId);
  }, 30_000);

  return () => {
    window.clearInterval(heartbeat);
    void client.removeChannel(channel);
  };
}
