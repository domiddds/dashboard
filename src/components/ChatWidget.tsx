import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownAZ,
  ArrowLeft,
  CalendarClock,
  MessageCircle,
  Search,
  Send,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  formatChatPreviewTime,
  formatChatTime,
  type ChatMessage,
  type ChatUserEntry,
} from '../utils/chatStore';
import { isTimestampOnline } from '../utils/presenceStore';

interface ChatWidgetProps {
  currentUserId: string;
  users: ChatUserEntry[];
  messages: ChatMessage[];
  onlineUserIds: Set<string>;
  typingUserIds: Set<string>;
  onTypingChange: (recipientId: string, isTyping: boolean) => void;
  onSendMessage: (
    recipientId: string,
    body: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  onDeleteMessage: (
    msg: ChatMessage
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  onMarkRead: (otherUserId: string) => void;
  onClose: () => void;
}

type SortMode = 'date' | 'alpha';

function UserAvatar({
  user,
  isOnline,
  sizeClass = 'w-10 h-10',
}: {
  user: ChatUserEntry;
  isOnline: boolean;
  sizeClass?: string;
}) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [user.avatarUrl]);

  const initials = user.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div className={`relative ${sizeClass} shrink-0`}>
      <div className="w-full h-full rounded-full overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs font-bold text-slate-600 dark:text-slate-300">
        {user.avatarUrl && !imgError ? (
          <img
            src={user.avatarUrl}
            alt={user.name}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <span>{initials || <User className="w-4 h-4" />}</span>
        )}
      </div>
      <span
        aria-label={isOnline ? 'Aktif' : 'Tidak aktif'}
        className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-slate-900 ${
          isOnline ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
        }`}
      />
    </div>
  );
}

export function ChatWidget({
  currentUserId,
  users,
  messages,
  onlineUserIds,
  typingUserIds,
  onTypingChange,
  onSendMessage,
  onDeleteMessage,
  onMarkRead,
  onClose,
}: ChatWidgetProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('date');
  const [activeUserId, setActiveUserId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [sendError, setSendError] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [selectedMsgId, setSelectedMsgId] = useState<string | null>(null);
  const [deletingMsgId, setDeletingMsgId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const lastTypingEmitRef = useRef<number>(0);
  const typingStopTimerRef = useRef<number | null>(null);
  const typingTargetRef = useRef<string | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const holdStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const holdTriggeredRef = useRef(false);
  const pointerMovedRef = useRef(false);
  const lastTapRef = useRef<{ id: string; time: number } | null>(null);

  const clearHoldTimer = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  const stopTypingForCurrent = () => {
    if (typingStopTimerRef.current !== null) {
      window.clearTimeout(typingStopTimerRef.current);
      typingStopTimerRef.current = null;
    }
    if (typingTargetRef.current) {
      onTypingChange(typingTargetRef.current, false);
      typingTargetRef.current = null;
      lastTypingEmitRef.current = 0;
    }
  };

  const handleTypingActivity = (recipientId: string, nextValue: string) => {
    if (!nextValue.trim()) {
      stopTypingForCurrent();
      return;
    }

    if (typingTargetRef.current && typingTargetRef.current !== recipientId) {
      onTypingChange(typingTargetRef.current, false);
      lastTypingEmitRef.current = 0;
    }

    typingTargetRef.current = recipientId;
    const now = Date.now();
    if (now - lastTypingEmitRef.current >= 1200) {
      onTypingChange(recipientId, true);
      lastTypingEmitRef.current = now;
    }

    if (typingStopTimerRef.current !== null) {
      window.clearTimeout(typingStopTimerRef.current);
    }
    typingStopTimerRef.current = window.setTimeout(() => {
      if (typingTargetRef.current === recipientId) {
        onTypingChange(recipientId, false);
        typingTargetRef.current = null;
        lastTypingEmitRef.current = 0;
      }
      typingStopTimerRef.current = null;
    }, 2500);
  };

  useEffect(() => {
    return () => {
      clearHoldTimer();
      stopTypingForCurrent();
    };
  }, []);

  const switchConversation = (nextUserId: string | null) => {
    if (nextUserId !== activeUserId) {
      stopTypingForCurrent();
      setSelectedMsgId(null);
      setSendError('');
    }
    setActiveUserId(nextUserId);
  };

  const isUserOnline = (user: ChatUserEntry): boolean =>
    onlineUserIds.has(user.id) || isTimestampOnline(user.lastSeenAt);

  const isHiddenForMe = (m: ChatMessage): boolean =>
    (m.senderId === currentUserId && Boolean(m.deletedBySenderAt)) ||
    (m.recipientId === currentUserId && Boolean(m.deletedByRecipientAt));

  const isDeletedNoticeForMe = (m: ChatMessage): boolean =>
    m.recipientId === currentUserId &&
    Boolean(m.deletedBySenderAt) &&
    !m.deletedByRecipientAt;

  const getDeletedNoticeText = (m: ChatMessage): string =>
    `one message was deleted at ${formatChatTime(m.deletedBySenderAt || m.createdAt)}`;

  const visibleMessages = useMemo(
    () => messages.filter((m) => !isHiddenForMe(m)),
    [messages, currentUserId]
  );

  // Build last-message & unread summary per conversation partner
  const conversationMeta = useMemo(() => {
    const map = new Map<
      string,
      { lastMessage: ChatMessage | null; lastTimestamp: number; unreadCount: number }
    >();

    for (const msg of visibleMessages) {
      const otherId = msg.senderId === currentUserId ? msg.recipientId : msg.senderId;
      if (!otherId || otherId === currentUserId) continue;
      const existing = map.get(otherId) ?? {
        lastMessage: null,
        lastTimestamp: 0,
        unreadCount: 0,
      };
      const ts = Date.parse(msg.createdAt) || 0;
      if (ts >= existing.lastTimestamp) {
        existing.lastMessage = msg;
        existing.lastTimestamp = ts;
      }
      if (
        msg.recipientId === currentUserId &&
        !msg.readAt &&
        !isDeletedNoticeForMe(msg)
      ) {
        existing.unreadCount += 1;
      }
      map.set(otherId, existing);
    }

    return map;
  }, [visibleMessages, currentUserId]);

  const sortedFilteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = !q
      ? users
      : users.filter((u) => {
          const meta = conversationMeta.get(u.id);
          const lastMsg = meta?.lastMessage ?? null;
          const searchableBody =
            lastMsg && !isDeletedNoticeForMe(lastMsg) ? lastMsg.body.toLowerCase() : '';
          return (
            u.name.toLowerCase().includes(q) ||
            u.role.toLowerCase().includes(q) ||
            searchableBody.includes(q)
          );
        });

    return [...filtered].sort((a, b) => {
      const aOnline = isUserOnline(a);
      const bOnline = isUserOnline(b);
      if (aOnline !== bOnline) return aOnline ? -1 : 1;

      if (sortMode === 'alpha') {
        return a.name.localeCompare(b.name, 'id', { sensitivity: 'base' });
      }

      const tsA = conversationMeta.get(a.id)?.lastTimestamp ?? 0;
      const tsB = conversationMeta.get(b.id)?.lastTimestamp ?? 0;
      if (tsB !== tsA) return tsB - tsA;
      return a.name.localeCompare(b.name, 'id', { sensitivity: 'base' });
    });
  }, [users, searchQuery, sortMode, conversationMeta, onlineUserIds, currentUserId]);

  const activeUser = useMemo(
    () => (activeUserId ? users.find((u) => u.id === activeUserId) ?? null : null),
    [activeUserId, users]
  );

  const isActiveUserTyping = activeUserId ? typingUserIds.has(activeUserId) : false;

  const activeMessages = useMemo(() => {
    if (!activeUserId) return [];
    return visibleMessages.filter(
      (m) =>
        (m.senderId === currentUserId && m.recipientId === activeUserId) ||
        (m.senderId === activeUserId && m.recipientId === currentUserId)
    );
  }, [visibleMessages, currentUserId, activeUserId]);

  const otherUsersForRail = useMemo(
    () =>
      users
        .filter((u) => u.id !== activeUserId)
        .sort((a, b) => {
          const aOn = isUserOnline(a);
          const bOn = isUserOnline(b);
          if (aOn !== bOn) return aOn ? -1 : 1;
          const tsA = conversationMeta.get(a.id)?.lastTimestamp ?? 0;
          const tsB = conversationMeta.get(b.id)?.lastTimestamp ?? 0;
          if (tsB !== tsA) return tsB - tsA;
          return a.name.localeCompare(b.name, 'id', { sensitivity: 'base' });
        }),
    [users, activeUserId, conversationMeta, onlineUserIds]
  );

  useEffect(() => {
    if (!activeUserId) return;
    const hasUnread = visibleMessages.some(
      (m) =>
        m.senderId === activeUserId &&
        m.recipientId === currentUserId &&
        !m.readAt &&
        !isDeletedNoticeForMe(m)
    );
    if (hasUnread) {
      onMarkRead(activeUserId);
    }
  }, [activeUserId, visibleMessages, currentUserId, onMarkRead]);

  useEffect(() => {
    if (activeUserId) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeUserId, activeMessages.length, isActiveUserTyping]);

  useEffect(() => {
    if (selectedMsgId && !activeMessages.some((m) => m.id === selectedMsgId)) {
      setSelectedMsgId(null);
    }
  }, [activeMessages, selectedMsgId]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedMsgId) {
          setSelectedMsgId(null);
        } else if (activeUserId) {
          switchConversation(null);
        } else {
          stopTypingForCurrent();
          onClose();
        }
      }
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [selectedMsgId, activeUserId, onClose]);

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!activeUserId || isSending) return;
    const cleaned = draft.trim();
    if (!cleaned) return;
    stopTypingForCurrent();
    setSendError('');
    setIsSending(true);
    const res = await onSendMessage(activeUserId, cleaned);
    setIsSending(false);
    if (!res.ok) {
      setSendError(res.error);
      return;
    }
    setDraft('');
  };

  const handleDeleteSelected = async (msg: ChatMessage) => {
    if (deletingMsgId) return;
    setSendError('');
    setDeletingMsgId(msg.id);
    const res = await onDeleteMessage(msg);
    setDeletingMsgId(null);
    if (!res.ok) {
      setSendError(res.error);
      return;
    }
    setSelectedMsgId(null);
  };

  const handleBubblePointerDown = (
    msgId: string,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    clearHoldTimer();
    holdTriggeredRef.current = false;
    pointerMovedRef.current = false;
    holdStartPosRef.current = { x: e.clientX, y: e.clientY };

    holdTimerRef.current = window.setTimeout(() => {
      holdTriggeredRef.current = true;
      setSelectedMsgId(msgId);
      holdTimerRef.current = null;
    }, 450);
  };

  const handleBubblePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!holdStartPosRef.current) return;
    const dx = e.clientX - holdStartPosRef.current.x;
    const dy = e.clientY - holdStartPosRef.current.y;
    if (Math.hypot(dx, dy) > 10) {
      pointerMovedRef.current = true;
      clearHoldTimer();
    }
  };

  const handleBubblePointerUp = (
    msgId: string,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    clearHoldTimer();
    holdStartPosRef.current = null;
    if (holdTriggeredRef.current || pointerMovedRef.current) {
      holdTriggeredRef.current = false;
      pointerMovedRef.current = false;
      return;
    }
    // Touch/pen double-tap detection (mouse uses onDoubleClick)
    if (e.pointerType !== 'mouse') {
      const now = Date.now();
      const last = lastTapRef.current;
      if (last && last.id === msgId && now - last.time <= 320) {
        setSelectedMsgId(msgId);
        lastTapRef.current = null;
      } else {
        lastTapRef.current = { id: msgId, time: now };
      }
    }
  };

  const handleBubblePointerCancel = () => {
    clearHoldTimer();
    holdStartPosRef.current = null;
    pointerMovedRef.current = false;
    holdTriggeredRef.current = false;
  };

  return (
    <div
      role="dialog"
      aria-label="Pesan Tim"
      className="fixed inset-0 z-[75] lg:inset-auto lg:bottom-[40px] lg:left-2 lg:right-auto lg:z-30 lg:w-[430px] lg:h-[550px] lg:max-h-[calc(100dvh-70px)] lg:rounded-t-2xl lg:border lg:border-b-0 lg:border-slate-200 dark:lg:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden animate-chat-slide-up"
    >
      {/* Header */}
      <header
        className="h-12 px-3 flex items-center justify-between gap-2 shrink-0 border-b border-black/10"
        style={{
          backgroundColor: 'var(--theme-accent)',
          color: 'var(--theme-accent-contrast)',
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          {activeUser ? (
            <>
              <button
                type="button"
                onClick={() => switchConversation(null)}
                aria-label="Kembali ke daftar pesan"
                title="Kembali (Esc)"
                className="h-8 w-8 px-0 lg:w-auto lg:px-2 rounded-lg hover:bg-black/15 inline-flex items-center justify-center gap-1 text-xs font-semibold cursor-pointer shrink-0"
                style={{ color: 'var(--theme-accent-contrast)' }}
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="hidden lg:inline">Kembali</span>
              </button>
              <div className="flex items-center gap-2 min-w-0">
                <UserAvatar
                  user={activeUser}
                  isOnline={isUserOnline(activeUser)}
                  sizeClass="w-7 h-7"
                />
                <div className="min-w-0 leading-tight">
                  <div className="text-xs font-bold truncate">{activeUser.name}</div>
                  <div className="text-[10px] opacity-90 truncate">
                    {isActiveUserTyping ? (
                      <span className="italic font-medium">sedang mengetik...</span>
                    ) : (
                      activeUser.role
                    )}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Phone & Tablet top-left icon-only back button to close full-screen chat page */}
              <button
                type="button"
                onClick={onClose}
                aria-label="Kembali ke halaman sebelumnya"
                title="Kembali (Esc)"
                className="lg:hidden h-8 w-8 rounded-lg hover:bg-black/15 inline-flex items-center justify-center text-xs font-semibold cursor-pointer shrink-0"
                style={{ color: 'var(--theme-accent-contrast)' }}
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <MessageCircle className="hidden lg:block w-4 h-4 shrink-0" />
              <h2 className="font-display text-sm font-bold tracking-wide truncate">
                Pesan Tim
              </h2>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup pesan"
          title="Tutup"
          className="hidden lg:inline-flex w-8 h-8 rounded-lg hover:bg-black/15 items-center justify-center cursor-pointer shrink-0"
          style={{ color: 'var(--theme-accent-contrast)' }}
        >
          <X className="w-4 h-4" />
        </button>
      </header>

      {/* VIEW 1: CONVERSATION / USER LIST */}
      {!activeUser ? (
        <div className="flex-1 min-h-0 flex flex-col">
          {/* Search + Sort Bar */}
          <div className="p-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 space-y-2 shrink-0">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama, jabatan, atau pesan..."
                aria-label="Cari pengguna atau pesan"
                className="w-full h-8 pl-8 pr-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
                Aktif ditampilkan paling atas
              </span>
              <div className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5 gap-0.5">
                <button
                  type="button"
                  onClick={() => setSortMode('date')}
                  aria-pressed={sortMode === 'date'}
                  className={`h-6 px-2 rounded text-[10.5px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                    sortMode === 'date'
                      ? ''
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                  style={
                    sortMode === 'date'
                      ? {
                          backgroundColor: 'var(--theme-accent)',
                          color: 'var(--theme-accent-contrast)',
                        }
                      : undefined
                  }
                >
                  <CalendarClock className="w-3 h-3" />
                  <span>Tanggal</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSortMode('alpha')}
                  aria-pressed={sortMode === 'alpha'}
                  className={`h-6 px-2 rounded text-[10.5px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                    sortMode === 'alpha'
                      ? ''
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                  style={
                    sortMode === 'alpha'
                      ? {
                          backgroundColor: 'var(--theme-accent)',
                          color: 'var(--theme-accent-contrast)',
                        }
                      : undefined
                  }
                >
                  <ArrowDownAZ className="w-3 h-3" />
                  <span>Abjad</span>
                </button>
              </div>
            </div>
          </div>

          {/* User List */}
          <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
            {sortedFilteredUsers.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                <MessageCircle className="w-8 h-8 mb-2 opacity-40" />
                <p>Belum ada pengguna lain yang cocok.</p>
              </div>
            ) : (
              sortedFilteredUsers.map((user) => {
                const online = isUserOnline(user);
                const isTyping = typingUserIds.has(user.id);
                const meta = conversationMeta.get(user.id);
                const lastMsg = meta?.lastMessage ?? null;
                const unreadCount = meta?.unreadCount ?? 0;
                const hasUnread = unreadCount > 0;
                const previewText = lastMsg
                  ? isDeletedNoticeForMe(lastMsg)
                    ? getDeletedNoticeText(lastMsg)
                    : lastMsg.senderId === currentUserId
                      ? `Anda: ${lastMsg.body}`
                      : lastMsg.body
                  : 'Belum ada pesan';

                return (
                  <button
                    key={user.id}
                    type="button"
                    onClick={() => switchConversation(user.id)}
                    className="w-full px-3 py-2.5 flex items-center gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                  >
                    <UserAvatar user={user} isOnline={online} />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                          {user.name}, {user.role}
                        </span>
                        {lastMsg && (
                          <span
                            className={`text-[10px] font-mono-tabular shrink-0 ${
                              hasUnread
                                ? 'font-bold text-[var(--theme-accent-text)]'
                                : 'text-slate-400'
                            }`}
                          >
                            {formatChatPreviewTime(lastMsg.createdAt)}
                          </span>
                        )}
                      </div>

                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p
                          className={`text-[11px] italic truncate ${
                            isTyping
                              ? 'font-medium text-[var(--theme-accent-text)]'
                              : hasUnread
                                ? 'font-bold text-slate-900 dark:text-slate-100'
                                : 'font-normal text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {isTyping ? 'sedang mengetik...' : previewText}
                        </p>
                        {hasUnread && (
                          <span
                            className="min-w-[18px] h-[18px] px-1 rounded-full text-[9.5px] font-bold font-mono-tabular flex items-center justify-center shrink-0"
                            style={{
                              backgroundColor: 'var(--theme-accent)',
                              color: 'var(--theme-accent-contrast)',
                            }}
                          >
                            {unreadCount > 99 ? '99+' : unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      ) : (
        /* VIEW 2: ACTIVE CHAT CONVERSATION + RIGHT AVATAR RAIL */
        <div className="flex-1 min-h-0 flex">
          {/* Chat Thread & Composer */}
          <div className="flex-1 min-w-0 flex flex-col bg-slate-100 dark:bg-slate-950">
            <div
              className="flex-1 min-h-0 overflow-y-auto px-3 py-3 space-y-2"
              onClick={(e) => {
                if (e.target === e.currentTarget && selectedMsgId) {
                  setSelectedMsgId(null);
                }
              }}
            >
              {activeMessages.length === 0 ? (
                <div className="h-full flex items-center justify-center text-center text-xs text-slate-500 dark:text-slate-400 px-4">
                  <p>
                    Mulai percakapan dengan{' '}
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {activeUser.name}
                    </span>
                    .
                  </p>
                </div>
              ) : (
                activeMessages.map((msg) => {
                  const isMe = msg.senderId === currentUserId;
                  const isDeletedNotice = isDeletedNoticeForMe(msg);
                  const isSelected = selectedMsgId === msg.id;
                  const isDeleting = deletingMsgId === msg.id;

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                    >
                      {isSelected && (
                        <div
                          className={`mb-1 inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 py-0.5 shadow-sm ${
                            isMe ? 'self-end' : 'self-start'
                          }`}
                        >
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => void handleDeleteSelected(msg)}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10.5px] font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 disabled:opacity-50 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>{isDeleting ? 'Menghapus...' : 'Hapus'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedMsgId(null)}
                            aria-label="Batal"
                            title="Batal"
                            className="p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      )}

                      <div
                        onPointerDown={(e) => handleBubblePointerDown(msg.id, e)}
                        onPointerMove={handleBubblePointerMove}
                        onPointerUp={(e) => handleBubblePointerUp(msg.id, e)}
                        onPointerLeave={handleBubblePointerCancel}
                        onPointerCancel={handleBubblePointerCancel}
                        onDoubleClick={() => setSelectedMsgId(msg.id)}
                        title="Tahan atau ketuk dua kali untuk menghapus"
                        className={`max-w-[82%] rounded-2xl px-3 py-2 text-xs leading-relaxed shadow-2xs break-words whitespace-pre-wrap select-none touch-manipulation transition-opacity ${
                          isSelected ? 'ring-2 ring-red-400/70' : ''
                        } ${
                          isDeleting ? 'opacity-60' : ''
                        } ${
                          isDeletedNotice
                            ? 'rounded-bl-sm bg-white/80 dark:bg-slate-900/70 text-slate-500 dark:text-slate-400 border border-dashed border-slate-300 dark:border-slate-700 italic'
                            : isMe
                              ? 'rounded-br-sm'
                              : 'rounded-bl-sm bg-white text-slate-900 border border-slate-200 dark:border-slate-700'
                        }`}
                        style={
                          isMe && !isDeletedNotice
                            ? {
                                backgroundColor: 'var(--theme-accent)',
                                color: 'var(--theme-accent-contrast)',
                              }
                            : undefined
                        }
                      >
                        {isDeletedNotice ? (
                          <div>{getDeletedNoticeText(msg)}</div>
                        ) : (
                          <>
                            <div>{msg.body}</div>
                            <div
                              className={`mt-1 text-[9.5px] font-mono-tabular text-right ${
                                isMe ? 'opacity-80' : 'text-slate-400'
                              }`}
                            >
                              {formatChatTime(msg.createdAt)}
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              {isActiveUserTyping && (
                <div className="flex justify-start" aria-live="polite">
                  <div className="inline-flex items-center gap-1 rounded-2xl rounded-bl-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2.5 shadow-2xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500 animate-bounce [animation-delay:0ms]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500 animate-bounce [animation-delay:150ms]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500 animate-bounce [animation-delay:300ms]" />
                  </div>
                </div>
              )}

              <div ref={bottomRef} />
            </div>

            {sendError && (
              <div className="px-3 py-1 bg-red-50 dark:bg-red-950/60 border-t border-red-200 dark:border-red-900/60 text-[10.5px] text-red-700 dark:text-red-300">
                {sendError}
              </div>
            )}

            <form
              onSubmit={(e) => void handleSend(e)}
              className="p-2 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-end gap-1.5 shrink-0"
            >
              <textarea
                rows={1}
                value={draft}
                onChange={(e) => {
                  const next = e.target.value;
                  setDraft(next);
                  if (sendError) setSendError('');
                  if (activeUserId) {
                    handleTypingActivity(activeUserId, next);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder="Tulis pesan..."
                aria-label="Tulis pesan"
                className="flex-1 min-h-[36px] max-h-24 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 resize-none focus:outline-none focus:ring-1"
              />
              <button
                type="submit"
                disabled={isSending || !draft.trim()}
                aria-label="Kirim pesan"
                title="Kirim pesan"
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-opacity hover:opacity-90 disabled:opacity-45 cursor-pointer"
                style={{
                  backgroundColor: 'var(--theme-accent)',
                  color: 'var(--theme-accent-contrast)',
                }}
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>

          {/* Right Rail: Profile photos of other users for instant switching */}
          {otherUsersForRail.length > 0 && (
            <aside
              aria-label="Pengguna lain"
              className="w-[54px] shrink-0 border-l border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 overflow-y-auto py-2 flex flex-col items-center gap-2"
            >
              {otherUsersForRail.map((other) => {
                const online = isUserOnline(other);
                const unread = conversationMeta.get(other.id)?.unreadCount ?? 0;
                return (
                  <button
                    key={other.id}
                    type="button"
                    onClick={() => switchConversation(other.id)}
                    title={`${other.name}, ${other.role}${online ? ' • Online' : ''}`}
                    aria-label={`Pindah chat ke ${other.name}`}
                    className="relative rounded-full p-0.5 transition-transform hover:scale-105 cursor-pointer"
                  >
                    <UserAvatar user={other} isOnline={online} sizeClass="w-9 h-9" />
                    {unread > 0 && (
                      <span
                        className="absolute -top-0.5 -right-0.5 min-w-[14px] h-[14px] px-0.5 rounded-full text-[8.5px] font-bold font-mono-tabular flex items-center justify-center leading-none border border-white dark:border-slate-900"
                        style={{
                          backgroundColor: 'var(--theme-accent)',
                          color: 'var(--theme-accent-contrast)',
                        }}
                      >
                        {unread > 9 ? '9+' : unread}
                      </span>
                    )}
                  </button>
                );
              })}
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
