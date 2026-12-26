import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppSidebar, type ActivePageView } from './components/AppSidebar';
import { AuthScreen } from './components/AuthScreen';
import { BottomToolbar } from './components/BottomToolbar';
import { BroadcastMessageModal } from './components/BroadcastMessageModal';
import { ChatWidget } from './components/ChatWidget';
import { CustomizerModal, type CustomizerTab } from './components/CustomizerModal';
import { DashboardHeader } from './components/DashboardHeader';
import { DeadlineWarningModal } from './components/DeadlineWarningModal';
import { FullReportView } from './components/FullReportView';
import { MemberVerificationModal } from './components/MemberVerificationModal';
import { MyAccountPage } from './components/MyAccountPage';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProjectWorkspace, type ProjectOwnerMeta } from './components/ProjectWorkspace';
import { ReminderAlarmModal } from './components/ReminderAlarmModal';
import { RemindersPage } from './components/RemindersPage';
import { RunningTextBar } from './components/RunningTextBar';
import {
  DEFAULT_RESERVED_DATA,
  formatMemberShortLabel,
  formatProjectTitle,
  SYNOLOGY_DRIVE_URL,
  THEME_COLOR_PRESETS,
  type BroadcastMessage,
  type DashboardReservedData,
  type ProfileConfig,
  type ProjectItem,
  type ReminderItem,
} from './data/reservedData';
import {
  deleteUserAccount,
  getGlobalWorkspaceSettings,
  loadAccounts,
  loadSessionAccountId,
  saveSessionAccountId,
  toSafeAccount,
  updateAccountData,
  updateAccountDetails,
  type SafeUserAccount,
  type UserAccount,
} from './utils/authStore';
import {
  isBroadcastActive,
  loadLocalBroadcast,
  publishBroadcastMessage,
  subscribeBroadcastChannel,
} from './utils/broadcastStore';
import {
  createChatTypingChannel,
  deleteChatMessageForSelf,
  fetchAllChatMessagesForUser,
  fetchChatDirectory,
  markConversationRead,
  mergeChatMessagesIdempotent,
  sendChatMessage,
  subscribeChatMessages,
  type ChatMessage,
  type ChatUserEntry,
} from './utils/chatStore';
import {
  acknowledgeDeadlineWarning,
  fetchUnreadWarningsForUser,
  sendDeadlineWarning,
  type DeadlineWarning,
} from './utils/deadlineWarningStore';
import { subscribeWorkspacePresence } from './utils/presenceStore';
import {
  formatCurrentWibTimestamp,
  getWibTimeParts,
  mergeCustomHolidays,
  type CustomHoliday,
} from './utils/runningTextSchedule';
import {
  ensureSupabaseInitialized,
  isSupabaseConfigured,
  supabase,
} from './utils/supabaseClient';
import {
  fetchGlobalWorkspaceSettings,
  loadSupabaseAccountsForUser,
  saveSupabaseDashboardData,
  supabaseDeleteMemberProfile,
  supabaseSignOut,
  supabaseUpdateAccountDetails,
  updateGlobalWorkspaceSettings,
  updateUserThemeColor,
  type GlobalWorkspaceSettings,
} from './utils/supabaseService';
import { applyTemplateAccent } from './utils/theme';

const STORAGE_KEYS = {
  accentColor: 'wf_dashboard_accent_color_v1',
  darkMode: 'wf_dashboard_dark_mode_v1',
} as const;

function parseReminderToWibEpochKey(dateStr: string, timeStr: string): number | null {
  const dm = /^(\d{2})-(\d{2})-(\d{4})$/.exec(dateStr.trim());
  const tm = /^(\d{2}):(\d{2})$/.exec(timeStr.trim());
  if (!dm || !tm) return null;
  const day = Number(dm[1]);
  const month = Number(dm[2]);
  const year = Number(dm[3]);
  const hour = Number(tm[1]);
  const minute = Number(tm[2]);
  // Represent WIB wall-clock time as UTC epoch minutes for deterministic comparison
  return Date.UTC(year, month - 1, day, hour, minute);
}

function addFiveMinutesToReminder(
  dateStr: string,
  timeStr: string
): { date: string; time: string } {
  const epoch = parseReminderToWibEpochKey(dateStr, timeStr);
  if (epoch === null) return { date: dateStr, time: timeStr };
  const next = new Date(epoch + 5 * 60 * 1000);
  const dd = String(next.getUTCDate()).padStart(2, '0');
  const mm = String(next.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = String(next.getUTCFullYear());
  const hh = String(next.getUTCHours()).padStart(2, '0');
  const min = String(next.getUTCMinutes()).padStart(2, '0');
  return {
    date: `${dd}-${mm}-${yyyy}`,
    time: `${hh}:${min}`,
  };
}

function getCurrentWibEpochKey(): number {
  const wib = getWibTimeParts(new Date());
  const [y, m, d] = wib.dateKey.split('-').map(Number);
  return Date.UTC(y, m - 1, d, wib.hour, wib.minute);
}

export default function App() {
  const [supabaseMode, setSupabaseMode] = useState<boolean>(isSupabaseConfigured);
  const [accounts, setAccounts] = useState<UserAccount[]>(() =>
    isSupabaseConfigured ? [] : loadAccounts()
  );
  const [remoteAccounts, setRemoteAccounts] = useState<SafeUserAccount[]>([]);
  const [remoteGlobalSettings, setRemoteGlobalSettings] =
    useState<GlobalWorkspaceSettings>({
      companyName: DEFAULT_RESERVED_DATA.profile.companyName,
      salesList: DEFAULT_RESERVED_DATA.profile.salesList ?? '',
      synologyUrl: SYNOLOGY_DRIVE_URL,
      loginLogoUrl: '',
      globalReminders: [],
      globalHolidays: [],
    });
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [sessionAccountId, setSessionAccountId] = useState<string | null>(() => {
    if (isSupabaseConfigured) return null;
    const savedId = loadSessionAccountId();
    if (!savedId) return null;
    const exists = loadAccounts().some((a) => a.id === savedId);
    return exists ? savedId : null;
  });
  const [activeView, setActiveView] = useState<ActivePageView>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isVerificationModalOpen, setIsVerificationModalOpen] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [activeWarningPreview, setActiveWarningPreview] = useState<{
    sectionName: string;
    projectTitle: string;
    accentColor: string;
    recipientLabel: string;
  } | null>(null);
  const [incomingWarning, setIncomingWarning] = useState<DeadlineWarning | null>(null);
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(() => new Set());
  const [broadcastMessage, setBroadcastMessage] = useState<BroadcastMessage | null>(() =>
    isSupabaseConfigured ? null : loadLocalBroadcast()
  );
  const [isBroadcastModalOpen, setIsBroadcastModalOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatUsers, setChatUsers] = useState<ChatUserEntry[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [typingUserIds, setTypingUserIds] = useState<Set<string>>(() => new Set());
  const [globalReminderOverrides, setGlobalReminderOverrides] = useState<
    Record<string, { stopped?: boolean; date?: string; time?: string; snoozedCount?: number }>
  >({});
  const [nowWibKey, setNowWibKey] = useState<number>(() => getCurrentWibEpochKey());

  const saveTimerRef = useRef<number | null>(null);
  const pendingSaveRef = useRef<{ userId: string; data: DashboardReservedData } | null>(
    null
  );
  const typingChannelRef = useRef<{
    emitTyping: (recipientId: string, isTyping: boolean) => void;
    unsubscribe: () => void;
  } | null>(null);
  const typingExpiryTimersRef = useRef<Map<string, number>>(new Map());

  const [accentColor, setAccentColor] = useState<string>(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEYS.accentColor) || THEME_COLOR_PRESETS[0].hex;
    } catch {
      return THEME_COLOR_PRESETS[0].hex;
    }
  });

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEYS.darkMode);
      if (saved !== null) return saved === 'true';
    } catch {
      // Ignore storage access errors
    }
    return false;
  });

  const [customizerTab, setCustomizerTab] = useState<CustomizerTab | null>(null);

  const refreshSupabaseSession = useCallback(
    async (user: {
      id: string;
      email?: string | null;
      user_metadata?: Record<string, unknown>;
    }) => {
      setSyncError(null);
      const res = await loadSupabaseAccountsForUser(user);
      if (!res.ok) {
        setSyncError(res.error);
        setRemoteAccounts([]);
        setSessionAccountId(null);
        return;
      }
      setRemoteAccounts(res.accounts);
      setRemoteGlobalSettings(res.globalSettings);
      setSessionAccountId(user.id);
    },
    []
  );

  useEffect(() => {
    let isMounted = true;
    let unsubscribe: (() => void) | null = null;

    const bootstrap = async () => {
      const ready = await ensureSupabaseInitialized();
      if (!isMounted) return;

      if (!ready || !supabase) {
        setSupabaseMode(false);
        const localAccounts = loadAccounts();
        setAccounts(localAccounts);
        const savedId = loadSessionAccountId();
        if (savedId && localAccounts.some((a) => a.id === savedId)) {
          setSessionAccountId(savedId);
        }
        setIsAuthLoading(false);
        return;
      }

      const client = supabase;
      setSupabaseMode(true);
      setSessionAccountId(null);

      const settings = await fetchGlobalWorkspaceSettings();
      if (isMounted) setRemoteGlobalSettings(settings);

      const {
        data: { session },
      } = await client.auth.getSession();

      if (session?.user && isMounted) {
        await refreshSupabaseSession(session.user);
      }
      if (isMounted) setIsAuthLoading(false);

      const {
        data: { subscription },
      } = client.auth.onAuthStateChange((_event, nextSession) => {
        if (!isMounted) return;
        if (nextSession?.user) {
          void refreshSupabaseSession(nextSession.user);
        } else {
          setRemoteAccounts([]);
          setSessionAccountId(null);
          setSyncError(null);
        }
      });
      unsubscribe = () => subscription.unsubscribe();
    };

    void bootstrap();

    return () => {
      isMounted = false;
      if (unsubscribe) unsubscribe();
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [refreshSupabaseSession]);

  const safeAccounts = useMemo<SafeUserAccount[]>(
    () => (supabaseMode ? remoteAccounts : accounts.map(toSafeAccount)),
    [supabaseMode, remoteAccounts, accounts]
  );

  const currentAccount = useMemo<SafeUserAccount | null>(
    () => safeAccounts.find((a) => a.id === sessionAccountId) ?? null,
    [safeAccounts, sessionAccountId]
  );

  // Global settings (company name, sales, synology URL, login logo, shared Admin reminders & holidays)
  const globalSettings = useMemo<GlobalWorkspaceSettings>(() => {
    if (supabaseMode) return remoteGlobalSettings;
    const localGlobal = getGlobalWorkspaceSettings(accounts);
    return {
      companyName: localGlobal.companyName,
      salesList: localGlobal.salesList,
      synologyUrl: localGlobal.synologyUrl,
      loginLogoUrl: localGlobal.loginLogoUrl,
      globalReminders: localGlobal.globalReminders ?? [],
      globalHolidays: localGlobal.globalHolidays ?? [],
    };
  }, [supabaseMode, remoteGlobalSettings, accounts]);

  const isAdmin = currentAccount?.role === 'admin';

  // Load per-user local overrides for shared global reminders
  useEffect(() => {
    if (!currentAccount) {
      setGlobalReminderOverrides({});
      return;
    }
    try {
      const raw = window.localStorage.getItem(
        `wf_global_reminder_states_v1_${currentAccount.id}`
      );
      if (raw) {
        const parsed = JSON.parse(raw) as Record<
          string,
          { stopped?: boolean; date?: string; time?: string; snoozedCount?: number }
        >;
        setGlobalReminderOverrides(parsed && typeof parsed === 'object' ? parsed : {});
      } else {
        setGlobalReminderOverrides({});
      }
    } catch {
      setGlobalReminderOverrides({});
    }
  }, [currentAccount?.id]);

  // Sync active accent color with the logged-in user's saved profile themeColor
  useEffect(() => {
    const savedTheme = currentAccount?.data.profile.themeColor;
    if (savedTheme && /^#[0-9a-fA-F]{6}$/.test(savedTheme.trim())) {
      setAccentColor(savedTheme.trim());
    }
  }, [currentAccount?.id]);

  // Poll unread deadline warnings for current user (real-time Admin -> Anggota alerts)
  useEffect(() => {
    if (!currentAccount) {
      setIncomingWarning(null);
      return;
    }
    let cancelled = false;
    const checkWarnings = async () => {
      const items = await fetchUnreadWarningsForUser(supabaseMode, currentAccount.id);
      if (!cancelled) {
        setIncomingWarning(items[0] ?? null);
      }
    };
    void checkWarnings();
    const timer = window.setInterval(() => {
      void checkWarnings();
    }, 5000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [currentAccount?.id, supabaseMode]);

  // Periodically refresh shared Admin settings & (for Admin) live member dashboards/colors in Supabase mode
  useEffect(() => {
    if (!supabaseMode || !currentAccount || !supabase) return;
    let cancelled = false;
    const syncRemote = async () => {
      if (pendingSaveRef.current || saveTimerRef.current !== null) return;
      const latestGlobal = await fetchGlobalWorkspaceSettings();
      if (!cancelled) setRemoteGlobalSettings(latestGlobal);
      if (currentAccount.role === 'admin' && supabase) {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session?.user && !cancelled && !pendingSaveRef.current) {
          const res = await loadSupabaseAccountsForUser(session.user);
          if (res.ok && !cancelled && !pendingSaveRef.current) {
            setRemoteAccounts(res.accounts);
            setRemoteGlobalSettings(res.globalSettings);
          }
        }
      }
    };
    const timer = window.setInterval(() => {
      void syncRemote();
    }, 8000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [supabaseMode, currentAccount?.id, currentAccount?.role]);

  // Ensure selectedMemberId remains valid if an account is deleted
  useEffect(() => {
    if (
      selectedMemberId &&
      !safeAccounts.some((a) => a.id === selectedMemberId && a.role !== 'admin')
    ) {
      setSelectedMemberId(null);
    }
  }, [safeAccounts, selectedMemberId]);

  // Real-time presence tracking (online green dots for Admin switcher & team chat)
  useEffect(() => {
    if (!currentAccount) {
      setOnlineUserIds(new Set());
      return;
    }
    return subscribeWorkspacePresence(supabaseMode, currentAccount.id, (ids) => {
      setOnlineUserIds(ids);
    });
  }, [currentAccount?.id, supabaseMode]);

  // Sync active 1-minute broadcast message from global settings + live channel
  useEffect(() => {
    if (supabaseMode) {
      const remote = remoteGlobalSettings.broadcastMessage ?? null;
      if (isBroadcastActive(remote)) {
        setBroadcastMessage(remote);
      } else {
        setBroadcastMessage((prev) => (isBroadcastActive(prev) ? prev : null));
      }
    } else {
      const local = loadLocalBroadcast();
      if (local) setBroadcastMessage(local);
    }
  }, [supabaseMode, remoteGlobalSettings.broadcastMessage]);

  useEffect(() => {
    if (!currentAccount) return;
    return subscribeBroadcastChannel(supabaseMode, (msg) => {
      setBroadcastMessage(msg);
    });
  }, [currentAccount?.id, supabaseMode]);

  // Load chat directory & history and subscribe to real-time messages & typing indicators
  useEffect(() => {
    if (!currentAccount) {
      setChatUsers([]);
      setChatMessages([]);
      setTypingUserIds(new Set());
      for (const timer of typingExpiryTimersRef.current.values()) {
        window.clearTimeout(timer);
      }
      typingExpiryTimersRef.current.clear();
      typingChannelRef.current = null;
      return;
    }
    let cancelled = false;
    const loadChat = async () => {
      const [dir, msgs] = await Promise.all([
        fetchChatDirectory(supabaseMode, currentAccount.id, safeAccounts),
        fetchAllChatMessagesForUser(supabaseMode, currentAccount.id),
      ]);
      if (!cancelled) {
        setChatUsers(dir);
        setChatMessages((prev) => mergeChatMessagesIdempotent(prev, msgs));
      }
    };
    void loadChat();
    const unsub = subscribeChatMessages(supabaseMode, currentAccount.id, (msg) => {
      setChatMessages((prev) => mergeChatMessagesIdempotent(prev, [msg]));
    });
    const typingChannel = createChatTypingChannel(
      supabaseMode,
      currentAccount.id,
      (senderId, isTyping) => {
        const existingTimer = typingExpiryTimersRef.current.get(senderId);
        if (existingTimer !== undefined) {
          window.clearTimeout(existingTimer);
          typingExpiryTimersRef.current.delete(senderId);
        }

        if (isTyping) {
          setTypingUserIds((prev) => {
            if (prev.has(senderId)) return prev;
            const next = new Set(prev);
            next.add(senderId);
            return next;
          });
          const expiry = window.setTimeout(() => {
            typingExpiryTimersRef.current.delete(senderId);
            setTypingUserIds((prev) => {
              if (!prev.has(senderId)) return prev;
              const next = new Set(prev);
              next.delete(senderId);
              return next;
            });
          }, 4000);
          typingExpiryTimersRef.current.set(senderId, expiry);
        } else {
          setTypingUserIds((prev) => {
            if (!prev.has(senderId)) return prev;
            const next = new Set(prev);
            next.delete(senderId);
            return next;
          });
        }
      }
    );
    typingChannelRef.current = typingChannel;
    return () => {
      cancelled = true;
      unsub();
      typingChannel.unsubscribe();
      typingChannelRef.current = null;
      for (const timer of typingExpiryTimersRef.current.values()) {
        window.clearTimeout(timer);
      }
      typingExpiryTimersRef.current.clear();
    };
  }, [currentAccount?.id, supabaseMode, safeAccounts.length]);

  const unreadChatCount = useMemo(() => {
    if (!currentAccount) return 0;
    return chatMessages.filter(
      (m) =>
        m.recipientId === currentAccount.id &&
        !m.readAt &&
        !m.deletedByRecipientAt &&
        !m.deletedBySenderAt
    ).length;
  }, [chatMessages, currentAccount]);

  const footerMembers = useMemo(
    () =>
      safeAccounts
        .filter((acc) => acc.role !== 'admin')
        .map((acc) => ({
          id: acc.id,
          label: formatMemberShortLabel(acc.data.profile),
          themeColor: acc.data.profile.themeColor?.trim() || THEME_COLOR_PRESETS[0].hex,
          isOnline: onlineUserIds.has(acc.id),
        })),
    [safeAccounts, onlineUserIds]
  );

  const selectedMemberAccount = useMemo(
    () =>
      isAdmin && selectedMemberId
        ? safeAccounts.find((a) => a.id === selectedMemberId) ?? null
        : null,
    [isAdmin, selectedMemberId, safeAccounts]
  );

  const isWholeView = Boolean(isAdmin && !selectedMemberAccount);

  // Build project owner metadata map for Admin whole-view & member-view
  const {
    displayIncomingProjects,
    displayFinishedProjects,
    projectMetaById,
    projectOwnerIdByKey,
  } = useMemo(() => {
    const metaMap = new Map<string, ProjectOwnerMeta>();
    const ownerMap = new Map<string, string>();

    const makeMeta = (acc: SafeUserAccount): ProjectOwnerMeta => ({
      ownerAccountId: acc.id,
      ownerLabel: formatMemberShortLabel(acc.data.profile),
      ownerThemeColor: acc.data.profile.themeColor?.trim() || THEME_COLOR_PRESETS[0].hex,
      isOwnerAdmin: acc.role === 'admin',
    });

    if (isWholeView) {
      const allIncoming: ProjectItem[] = [];
      const allFinished: ProjectItem[] = [];
      for (const acc of safeAccounts) {
        const meta = makeMeta(acc);
        for (const p of acc.data.incomingProjects) {
          allIncoming.push(p);
          metaMap.set(p.id, meta);
          ownerMap.set(`incoming:${p.id}`, acc.id);
        }
        for (const p of acc.data.finishedProjects) {
          allFinished.push(p);
          metaMap.set(p.id, meta);
          ownerMap.set(`finished:${p.id}`, acc.id);
        }
      }
      return {
        displayIncomingProjects: allIncoming,
        displayFinishedProjects: allFinished,
        projectMetaById: metaMap,
        projectOwnerIdByKey: ownerMap,
      };
    }

    const targetAcc = selectedMemberAccount ?? currentAccount;
    if (!targetAcc) {
      return {
        displayIncomingProjects: [] as ProjectItem[],
        displayFinishedProjects: [] as ProjectItem[],
        projectMetaById: metaMap,
        projectOwnerIdByKey: ownerMap,
      };
    }

    const meta = makeMeta(targetAcc);
    for (const p of targetAcc.data.incomingProjects) {
      metaMap.set(p.id, meta);
      ownerMap.set(`incoming:${p.id}`, targetAcc.id);
    }
    for (const p of targetAcc.data.finishedProjects) {
      metaMap.set(p.id, meta);
      ownerMap.set(`finished:${p.id}`, targetAcc.id);
    }

    return {
      displayIncomingProjects: targetAcc.data.incomingProjects,
      displayFinishedProjects: targetAcc.data.finishedProjects,
      projectMetaById: metaMap,
      projectOwnerIdByKey: ownerMap,
    };
  }, [isWholeView, selectedMemberAccount, currentAccount, safeAccounts]);

  const effectiveReminders = useMemo<ReminderItem[]>(() => {
    if (!currentAccount) return [];
    const shared = (globalSettings.globalReminders ?? []).map((r) => {
      const ov = globalReminderOverrides[r.id];
      return {
        ...r,
        isGlobal: true,
        date: ov?.date ?? r.date,
        time: ov?.time ?? r.time,
        stopped: ov?.stopped ?? false,
        snoozedCount: ov?.snoozedCount ?? 0,
      };
    });
    const sharedIds = new Set(shared.map((r) => r.id));
    const personal = (currentAccount.data.reminders ?? []).filter(
      (r) => !r.isGlobal && !sharedIds.has(r.id)
    );
    return [...shared, ...personal];
  }, [currentAccount, globalSettings.globalReminders, globalReminderOverrides]);

  const effectiveCustomHolidays = useMemo<CustomHoliday[]>(() => {
    const targetHolidays = (selectedMemberAccount ?? currentAccount)?.data.customHolidays ?? [];
    return mergeCustomHolidays(globalSettings.globalHolidays, targetHolidays);
  }, [globalSettings.globalHolidays, selectedMemberAccount, currentAccount]);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    applyTemplateAccent(accentColor, isDark);
    try {
      window.localStorage.setItem(STORAGE_KEYS.darkMode, String(isDark));
    } catch {
      // Ignore storage access errors
    }
  }, [isDark, accentColor]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.accentColor, accentColor);
    } catch {
      // Ignore storage access errors
    }
  }, [accentColor]);

  // Keep browser tab title and mobile web app title synced to Nama Perusahaan
  useEffect(() => {
    const companyTitle = globalSettings.companyName?.trim();
    if (!companyTitle) return;
    document.title = companyTitle;
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', companyTitle);
    const appleTitle = document.querySelector('meta[name="apple-mobile-web-app-title"]');
    if (appleTitle) appleTitle.setAttribute('content', companyTitle.slice(0, 16));
  }, [globalSettings.companyName]);

  // Poll WIB wall-clock minute every second so Pengingat alarm triggers promptly at exact scheduled time
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowWibKey(getCurrentWibEpochKey());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const activeAlarmReminder = useMemo<ReminderItem | null>(() => {
    if (!currentAccount) return null;
    for (const rem of effectiveReminders) {
      if (rem.stopped) continue;
      const targetKey = parseReminderToWibEpochKey(rem.date, rem.time);
      if (targetKey !== null && nowWibKey >= targetKey) {
        return rem;
      }
    }
    return null;
  }, [currentAccount, effectiveReminders, nowWibKey]);

  // Global keyboard shortcuts: Tab toggles sidebar, Escape executes "Kembali" on sub-pages
  useEffect(() => {
    if (!currentAccount) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toUpperCase() ?? '';
      const isTypingTarget =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        Boolean(target?.isContentEditable);

      const hasBlockingOverlay = Boolean(
        customizerTab ||
          isVerificationModalOpen ||
          isBroadcastModalOpen ||
          activeAlarmReminder ||
          activeWarningPreview ||
          incomingWarning ||
          isChatOpen
      );

      if (e.key === 'Tab' && !e.shiftKey) {
        if (isTypingTarget || hasBlockingOverlay) return;
        e.preventDefault();
        setIsSidebarOpen((prev) => !prev);
        return;
      }

      if (e.key === 'Escape') {
        if (e.defaultPrevented || isSidebarOpen || hasBlockingOverlay) return;
        if (activeView === 'dashboard') return;

        // Avoid navigating back if an in-page modal or open picker is currently active
        const openDialog = document.querySelector('[role="dialog"], [role="alertdialog"]');
        const openPicker = document.querySelector('button[aria-expanded="true"]');
        if (openDialog || openPicker) return;

        e.preventDefault();
        setActiveView('dashboard');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    currentAccount,
    activeView,
    isSidebarOpen,
    customizerTab,
    isVerificationModalOpen,
    isBroadcastModalOpen,
    activeAlarmReminder,
    activeWarningPreview,
    incomingWarning,
    isChatOpen,
  ]);

  const flushSupabaseSave = useCallback(async () => {
    const pending = pendingSaveRef.current;
    pendingSaveRef.current = null;
    if (!pending) return;
    const res = await saveSupabaseDashboardData(pending.userId, pending.data);
    if (!res.ok) {
      setSyncError(`Gagal menyinkronkan data: ${res.error}`);
    } else {
      setSyncError(null);
    }
  }, []);

  const mutateAccountDataById = (
    targetAccountId: string,
    updater: (prev: DashboardReservedData) => DashboardReservedData
  ) => {
    if (!targetAccountId) return;

    if (supabaseMode) {
      setRemoteAccounts((prevAccounts) => {
        const target = prevAccounts.find((a) => a.id === targetAccountId);
        if (!target) return prevAccounts;
        const nextData = updater(target.data);
        pendingSaveRef.current = { userId: targetAccountId, data: nextData };
        if (saveTimerRef.current !== null) {
          window.clearTimeout(saveTimerRef.current);
        }
        saveTimerRef.current = window.setTimeout(() => {
          saveTimerRef.current = null;
          void flushSupabaseSave();
        }, 350);
        return prevAccounts.map((acc) =>
          acc.id === targetAccountId ? { ...acc, data: nextData } : acc
        );
      });
      return;
    }

    setAccounts((prevAccounts) => {
      const target = prevAccounts.find((a) => a.id === targetAccountId);
      if (!target) return prevAccounts;
      const nextData = updater(target.data);
      return updateAccountData(targetAccountId, nextData);
    });
  };

  const mutateCurrentData = (
    updater: (prev: DashboardReservedData) => DashboardReservedData
  ) => {
    if (!sessionAccountId) return;
    mutateAccountDataById(sessionAccountId, updater);
  };

  const persistGlobalReminderOverrides = (
    next: Record<string, { stopped?: boolean; date?: string; time?: string; snoozedCount?: number }>
  ) => {
    setGlobalReminderOverrides(next);
    if (!currentAccount) return;
    try {
      window.localStorage.setItem(
        `wf_global_reminder_states_v1_${currentAccount.id}`,
        JSON.stringify(next)
      );
    } catch {
      // Ignore storage errors
    }
  };

  const themeSaveTimerRef = useRef<number | null>(null);
  const handleChangeAccentColor = (hex: string) => {
    setAccentColor(hex);
    if (!currentAccount) return;
    if (supabaseMode) {
      setRemoteAccounts((prev) =>
        prev.map((acc) =>
          acc.id === currentAccount.id
            ? { ...acc, data: { ...acc.data, profile: { ...acc.data.profile, themeColor: hex } } }
            : acc
        )
      );
      if (themeSaveTimerRef.current !== null) {
        window.clearTimeout(themeSaveTimerRef.current);
      }
      themeSaveTimerRef.current = window.setTimeout(() => {
        themeSaveTimerRef.current = null;
        void updateUserThemeColor(currentAccount.id, hex);
      }, 250);
    } else {
      const res = updateAccountDetails({
        accountId: currentAccount.id,
        actorRole: currentAccount.role,
        profile: { themeColor: hex },
      });
      if (res.ok) {
        setAccounts(res.accounts);
      }
    }
  };

  const handleAuthenticated = (account?: UserAccount) => {
    if (supabaseMode) {
      // onAuthStateChange will automatically populate remoteAccounts & sessionAccountId
      setActiveView('dashboard');
      setIsSidebarOpen(false);
      return;
    }
    if (!account) return;
    setAccounts(loadAccounts());
    setSessionAccountId(account.id);
    saveSessionAccountId(account.id);
    setActiveView('dashboard');
    setIsSidebarOpen(false);
  };

  const handleLogout = async () => {
    if (supabaseMode) {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      await flushSupabaseSave();
      await supabaseSignOut();
      setRemoteAccounts([]);
    }
    setSessionAccountId(null);
    saveSessionAccountId(null);
    setActiveView('dashboard');
    setIsSidebarOpen(false);
    setIsVerificationModalOpen(false);
    setSelectedMemberId(null);
    setActiveWarningPreview(null);
    setIncomingWarning(null);
    setIsBroadcastModalOpen(false);
    setIsChatOpen(false);
    setChatUsers([]);
    setChatMessages([]);
    setTypingUserIds(new Set());
    for (const timer of typingExpiryTimersRef.current.values()) {
      window.clearTimeout(timer);
    }
    typingExpiryTimersRef.current.clear();
    setOnlineUserIds(new Set());
    setCustomizerTab(null);
    setSyncError(null);
  };

  const handleDeleteAccount = async (accountId: string) => {
    if (supabaseMode) {
      const res = await supabaseDeleteMemberProfile(accountId);
      if (!res.ok) {
        setSyncError(`Gagal menghapus akun: ${res.error}`);
        return;
      }
      setRemoteAccounts((prev) => prev.filter((a) => a.id !== accountId));
      return;
    }
    const result = deleteUserAccount(accountId);
    if (result.ok) {
      setAccounts(result.accounts);
    }
  };

  const handleUpdateSelfAccount = async (params: {
    profile?: Partial<ProfileConfig>;
    newEmail?: string;
    newPassword?: string;
  }): Promise<{ ok: true; message?: string } | { ok: false; error: string }> => {
    if (!currentAccount) {
      return { ok: false, error: 'Sesi tidak ditemukan.' };
    }

    if (supabaseMode && supabase) {
      const res = await supabaseUpdateAccountDetails({
        accountId: currentAccount.id,
        actorRole: currentAccount.role,
        isSelf: true,
        profile: params.profile,
        newEmail: params.newEmail,
        newPassword: params.newPassword,
      });
      if (!res.ok) return res;
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session?.user) {
        await refreshSupabaseSession(session.user);
      }
      return res;
    }

    const result = updateAccountDetails({
      accountId: currentAccount.id,
      actorRole: currentAccount.role,
      profile: params.profile,
      newEmail: params.newEmail,
      newPassword: params.newPassword,
    });
    if (!result.ok) return { ok: false, error: result.error };
    setAccounts(result.accounts);
    return { ok: true };
  };

  const handleAdminUpdateAccount = async (params: {
    accountId: string;
    profile?: Partial<ProfileConfig>;
    newEmail?: string;
    newPassword?: string;
  }): Promise<{ ok: true; message?: string } | { ok: false; error: string }> => {
    if (!currentAccount || currentAccount.role !== 'admin') {
      return { ok: false, error: 'Aksi ini hanya tersedia untuk Admin.' };
    }

    if (supabaseMode && supabase) {
      const res = await supabaseUpdateAccountDetails({
        accountId: params.accountId,
        actorRole: 'admin',
        isSelf: params.accountId === currentAccount.id,
        profile: params.profile,
        newEmail: params.newEmail,
        newPassword: params.newPassword,
      });
      if (!res.ok) return res;
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session?.user) {
        await refreshSupabaseSession(session.user);
      }
      return res;
    }

    const result = updateAccountDetails({
      accountId: params.accountId,
      actorRole: 'admin',
      profile: params.profile,
      newEmail: params.newEmail,
      newPassword: params.newPassword,
    });
    if (!result.ok) return { ok: false, error: result.error };
    setAccounts(result.accounts);
    return { ok: true };
  };

  const handleAddReminder = (reminder: Omit<ReminderItem, 'id' | 'createdAt'>) => {
    const newReminder: ReminderItem = {
      ...reminder,
      id: `rem-${Date.now()}`,
      isGlobal: isAdmin,
      createdBy: currentAccount?.data.profile.name || 'Admin',
      createdAt: new Date().toISOString(),
    };

    if (isAdmin) {
      if (supabaseMode) {
        const nextGlobal = [newReminder, ...(globalSettings.globalReminders ?? [])];
        setRemoteGlobalSettings((prev) => ({ ...prev, globalReminders: nextGlobal }));
        void updateGlobalWorkspaceSettings({ globalReminders: nextGlobal }).then((res) => {
          if (!res.ok) setSyncError(`Gagal menyiarkan pengingat: ${res.error}`);
        });
      } else {
        mutateCurrentData((prev) => ({
          ...prev,
          reminders: [newReminder, ...(prev.reminders ?? [])],
        }));
      }
      return;
    }

    mutateCurrentData((prev) => ({
      ...prev,
      reminders: [newReminder, ...(prev.reminders ?? [])],
    }));
  };

  const handleDeleteReminder = (id: string) => {
    const isGlobalItem = (globalSettings.globalReminders ?? []).some((r) => r.id === id);
    if (isGlobalItem) {
      if (!isAdmin) return;
      if (supabaseMode) {
        const nextGlobal = (globalSettings.globalReminders ?? []).filter((r) => r.id !== id);
        setRemoteGlobalSettings((prev) => ({ ...prev, globalReminders: nextGlobal }));
        void updateGlobalWorkspaceSettings({ globalReminders: nextGlobal });
      } else {
        mutateCurrentData((prev) => ({
          ...prev,
          reminders: (prev.reminders ?? []).filter((r) => r.id !== id),
        }));
      }
      return;
    }
    mutateCurrentData((prev) => ({
      ...prev,
      reminders: (prev.reminders ?? []).filter((r) => r.id !== id),
    }));
  };

  const handleReactivateReminder = (id: string) => {
    const isGlobalItem = (globalSettings.globalReminders ?? []).some((r) => r.id === id);
    if (isGlobalItem) {
      persistGlobalReminderOverrides({
        ...globalReminderOverrides,
        [id]: {
          ...globalReminderOverrides[id],
          stopped: false,
        },
      });
      return;
    }
    mutateCurrentData((prev) => ({
      ...prev,
      reminders: (prev.reminders ?? []).map((r) =>
        r.id === id ? { ...r, stopped: false } : r
      ),
    }));
  };

  const handleStopAlarm = (id: string) => {
    const isGlobalItem = (globalSettings.globalReminders ?? []).some((r) => r.id === id);
    if (isGlobalItem) {
      persistGlobalReminderOverrides({
        ...globalReminderOverrides,
        [id]: {
          ...globalReminderOverrides[id],
          stopped: true,
        },
      });
      return;
    }
    mutateCurrentData((prev) => ({
      ...prev,
      reminders: (prev.reminders ?? []).map((r) =>
        r.id === id ? { ...r, stopped: true } : r
      ),
    }));
  };

  const handleSnoozeAlarm = (id: string) => {
    const targetRem = effectiveReminders.find((r) => r.id === id);
    if (!targetRem) return;
    const shifted = addFiveMinutesToReminder(targetRem.date, targetRem.time);
    const isGlobalItem = (globalSettings.globalReminders ?? []).some((r) => r.id === id);
    if (isGlobalItem) {
      persistGlobalReminderOverrides({
        ...globalReminderOverrides,
        [id]: {
          date: shifted.date,
          time: shifted.time,
          snoozedCount: (targetRem.snoozedCount ?? 0) + 1,
          stopped: false,
        },
      });
      return;
    }
    mutateCurrentData((prev) => ({
      ...prev,
      reminders: (prev.reminders ?? []).map((r) => {
        if (r.id !== id) return r;
        return {
          ...r,
          date: shifted.date,
          time: shifted.time,
          snoozedCount: (r.snoozedCount ?? 0) + 1,
          stopped: false,
        };
      }),
    }));
  };

  const handleSaveGlobalHolidays = (holidays: CustomHoliday[]) => {
    if (!isAdmin) return;
    if (supabaseMode) {
      setRemoteGlobalSettings((prev) => ({ ...prev, globalHolidays: holidays }));
      void updateGlobalWorkspaceSettings({ globalHolidays: holidays }).then((res) => {
        if (!res.ok) setSyncError(`Gagal menyiarkan hari libur: ${res.error}`);
      });
    }
  };

  const resolveProjectOwnerAccountId = (
    id: string,
    list: 'incoming' | 'finished'
  ): string | null => {
    const mapped = projectOwnerIdByKey.get(`${list}:${id}`);
    if (mapped) return mapped;
    return selectedMemberAccount?.id ?? sessionAccountId;
  };

  const handleAddIncomingProject = (project: Omit<ProjectItem, 'id'>) => {
    const targetOwnerId = selectedMemberAccount?.id ?? sessionAccountId;
    if (!targetOwnerId) return;
    const newItem: ProjectItem = {
      ...project,
      id: `prj-${Date.now()}`,
    };
    mutateAccountDataById(targetOwnerId, (prev) => ({
      ...prev,
      incomingProjects: [newItem, ...prev.incomingProjects],
    }));
  };

  const handleUpdateIncomingProject = (
    id: string,
    updates: Partial<ProjectItem>
  ) => {
    const targetOwnerId = resolveProjectOwnerAccountId(id, 'incoming');
    if (!targetOwnerId) return;
    mutateAccountDataById(targetOwnerId, (prev) => ({
      ...prev,
      incomingProjects: prev.incomingProjects.map((item) =>
        item.id === id ? { ...item, ...updates } : item
      ),
    }));
  };

  const handleCompleteProject = (id: string) => {
    const targetOwnerId = resolveProjectOwnerAccountId(id, 'incoming');
    if (!targetOwnerId) return;
    mutateAccountDataById(targetOwnerId, (prev) => {
      const target = prev.incomingProjects.find((p) => p.id === id);
      if (!target) return prev;
      const completedItem: ProjectItem = {
        ...target,
        completedAt: target.selesaiCheckedAt || formatCurrentWibTimestamp(new Date()),
        isDeal: false,
        dealAt: undefined,
      };
      return {
        ...prev,
        incomingProjects: prev.incomingProjects.filter((p) => p.id !== id),
        finishedProjects: [completedItem, ...prev.finishedProjects],
      };
    });
  };

  const handleRestoreProject = (id: string) => {
    const targetOwnerId = resolveProjectOwnerAccountId(id, 'finished');
    if (!targetOwnerId) return;
    mutateAccountDataById(targetOwnerId, (prev) => {
      const target = prev.finishedProjects.find((p) => p.id === id);
      if (!target) return prev;
      const {
        completedAt: _removedCompleted,
        isDeal: _removedDeal,
        dealAt: _removedDealAt,
        selesaiClicked: _removedSelesai,
        selesaiCheckedAt: _removedSelesaiAt,
        ...restored
      } = target;
      return {
        ...prev,
        finishedProjects: prev.finishedProjects.filter((p) => p.id !== id),
        incomingProjects: [restored, ...prev.incomingProjects],
      };
    });
  };

  const handleToggleFinishedDeal = (id: string) => {
    const targetOwnerId = resolveProjectOwnerAccountId(id, 'finished');
    if (!targetOwnerId) return;
    mutateAccountDataById(targetOwnerId, (prev) => ({
      ...prev,
      finishedProjects: prev.finishedProjects.map((item) => {
        if (item.id !== id) return item;
        const nextIsDeal = !item.isDeal;
        return {
          ...item,
          isDeal: nextIsDeal,
          dealAt: nextIsDeal ? formatCurrentWibTimestamp(new Date()) : undefined,
        };
      }),
    }));
  };

  const handleDeleteProject = (id: string, list: 'incoming' | 'finished') => {
    const targetOwnerId = resolveProjectOwnerAccountId(id, list);
    if (!targetOwnerId) return;
    mutateAccountDataById(targetOwnerId, (prev) => ({
      ...prev,
      incomingProjects:
        list === 'incoming'
          ? prev.incomingProjects.filter((p) => p.id !== id)
          : prev.incomingProjects,
      finishedProjects:
        list === 'finished'
          ? prev.finishedProjects.filter((p) => p.id !== id)
          : prev.finishedProjects,
    }));
  };

  const handleNotifyMember = async (params: {
    project: ProjectItem;
    sectionName: string;
  }) => {
    if (!currentAccount || !isAdmin) return;
    const meta = projectMetaById.get(params.project.id);
    const targetUserId = meta?.ownerAccountId ?? currentAccount.id;
    const targetColor = meta?.ownerThemeColor ?? accentColor;
    const recipientLabel = meta?.ownerLabel ?? formatMemberShortLabel(currentAccount.data.profile);
    const baseTitle = formatProjectTitle(params.project);

    setActiveWarningPreview({
      sectionName: params.sectionName,
      projectTitle: baseTitle,
      accentColor: targetColor,
      recipientLabel,
    });

    if (targetUserId !== currentAccount.id) {
      const res = await sendDeadlineWarning({
        supabaseMode,
        targetUserId,
        senderName: formatMemberShortLabel(currentAccount.data.profile),
        projectId: params.project.id,
        projectTitle: baseTitle,
        sectionName: params.sectionName,
        accentColor: targetColor,
      });
      if (!res.ok) {
        setSyncError(`Gagal mengirim peringatan: ${res.error}`);
      }
    }
  };

  const handleAcknowledgeIncomingWarning = async () => {
    if (!incomingWarning) return;
    const id = incomingWarning.id;
    setIncomingWarning(null);
    await acknowledgeDeadlineWarning(supabaseMode, id);
  };

  const handlePublishBroadcast = async (
    text: string
  ): Promise<{ ok: true } | { ok: false; error: string }> => {
    if (!isAdmin) return { ok: false, error: 'Hanya Admin yang dapat menyiarkan pesan.' };
    const res = await publishBroadcastMessage({ supabaseMode, text });
    if (!res.ok) return res;
    setBroadcastMessage(res.message);
    return { ok: true };
  };

  const handleSendChatMessage = async (
    recipientId: string,
    body: string
  ): Promise<{ ok: true } | { ok: false; error: string }> => {
    if (!currentAccount) return { ok: false, error: 'Sesi tidak ditemukan.' };
    const res = await sendChatMessage({
      supabaseMode,
      senderId: currentAccount.id,
      recipientId,
      body,
    });
    if (!res.ok) return res;
    setChatMessages((prev) => mergeChatMessagesIdempotent(prev, [res.message]));
    return { ok: true };
  };

  const handleTypingChange = useCallback((recipientId: string, isTyping: boolean) => {
    typingChannelRef.current?.emitTyping(recipientId, isTyping);
  }, []);

  const handleDeleteChatMessage = useCallback(
    async (
      msg: ChatMessage
    ): Promise<{ ok: true } | { ok: false; error: string }> => {
      if (!currentAccount) return { ok: false, error: 'Sesi tidak ditemukan.' };
      const isSender = msg.senderId === currentAccount.id;
      const deletedAtIso = new Date().toISOString();
      const prevDeletedAt = isSender
        ? (msg.deletedBySenderAt ?? null)
        : (msg.deletedByRecipientAt ?? null);

      setChatMessages((prev) =>
        prev.map((m) =>
          m.id === msg.id
            ? isSender
              ? { ...m, deletedBySenderAt: deletedAtIso }
              : { ...m, deletedByRecipientAt: deletedAtIso }
            : m
        )
      );

      const res = await deleteChatMessageForSelf({
        supabaseMode,
        messageId: msg.id,
        currentUserId: currentAccount.id,
        isSender,
        deletedAtIso,
      });

      if (!res.ok) {
        setChatMessages((prev) =>
          prev.map((m) =>
            m.id === msg.id
              ? isSender
                ? { ...m, deletedBySenderAt: prevDeletedAt }
                : { ...m, deletedByRecipientAt: prevDeletedAt }
              : m
          )
        );
        return res;
      }

      return { ok: true };
    },
    [currentAccount?.id, supabaseMode]
  );

  const handleMarkChatRead = useCallback(
    (otherUserId: string) => {
      if (!currentAccount) return;
      const readIso = new Date().toISOString();
      setChatMessages((prev) =>
        prev.map((m) =>
          m.senderId === otherUserId &&
          m.recipientId === currentAccount.id &&
          !m.readAt
            ? { ...m, readAt: readIso }
            : m
        )
      );
      void markConversationRead(supabaseMode, currentAccount.id, otherUserId);
    },
    [currentAccount?.id, supabaseMode]
  );

  if (isAuthLoading) {
    return (
      <div
        className="h-[100dvh] w-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200"
        style={{ borderTop: '3px solid var(--theme-accent)' }}
      >
        <div className="text-center space-y-2">
          <div
            className="w-7 h-7 mx-auto rounded-full border-2 border-slate-200 dark:border-slate-800 animate-spin"
            style={{ borderTopColor: 'var(--theme-accent)' }}
          />
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Menghubungkan ke server...
          </p>
        </div>
      </div>
    );
  }

  if (!currentAccount) {
    return (
      <div className="relative">
        {syncError && (
          <div
            role="alert"
            className="fixed top-3 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,420px)] rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/90 px-3 py-2 text-xs text-red-700 dark:text-red-200 shadow-lg flex items-start justify-between gap-2"
          >
            <span className="leading-snug">{syncError}</span>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="text-[11px] font-semibold underline shrink-0 cursor-pointer"
            >
              Keluar
            </button>
          </div>
        )}
        <AuthScreen
          companyName={globalSettings.companyName}
          loginLogoUrl={globalSettings.loginLogoUrl}
          onAuthenticated={handleAuthenticated}
          isDark={isDark}
          onToggleDark={() => setIsDark((prev) => !prev)}
        />
        <OfflineIndicator />
      </div>
    );
  }

  const data = currentAccount.data;
  const effectiveProfile: ProfileConfig = {
    ...data.profile,
    companyName: globalSettings.companyName,
    salesList: globalSettings.salesList,
    synologyUrl: globalSettings.synologyUrl,
    loginLogoUrl: globalSettings.loginLogoUrl,
  };

  return (
    <div className="h-[100dvh] w-screen flex flex-col overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {syncError && (
        <div
          role="alert"
          className="px-3 py-1.5 bg-red-600 text-white text-[11px] font-medium flex items-center justify-between gap-2 shrink-0"
        >
          <span className="truncate">{syncError}</span>
          <button
            type="button"
            onClick={() => setSyncError(null)}
            className="underline font-semibold shrink-0 cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}
      {activeView === 'report' ? (
        <FullReportView
          currentAccount={currentAccount}
          allAccounts={safeAccounts}
          onBack={() => setActiveView('dashboard')}
          onOpenMenu={() => setIsSidebarOpen(true)}
          onDeleteAccount={handleDeleteAccount}
          onAdminUpdateAccount={handleAdminUpdateAccount}
        />
      ) : activeView === 'account' ? (
        <MyAccountPage
          currentAccount={{
            ...currentAccount,
            data: { ...data, profile: effectiveProfile },
          }}
          onBack={() => setActiveView('dashboard')}
          onOpenMenu={() => setIsSidebarOpen(true)}
          onUpdateAccount={handleUpdateSelfAccount}
        />
      ) : activeView === 'reminders' ? (
        <RemindersPage
          reminders={effectiveReminders}
          isAdmin={Boolean(isAdmin)}
          onBack={() => setActiveView('dashboard')}
          onOpenMenu={() => setIsSidebarOpen(true)}
          onAddReminder={handleAddReminder}
          onDeleteReminder={handleDeleteReminder}
          onReactivateReminder={handleReactivateReminder}
        />
      ) : (
        <>
          {/* 1. HEADER */}
          <DashboardHeader
            profile={effectiveProfile}
            incomingProjects={displayIncomingProjects}
            customHolidays={effectiveCustomHolidays}
            isMenuOpen={isSidebarOpen}
            onToggleMenu={() => setIsSidebarOpen((prev) => !prev)}
          />

          {/* 2. RUNNING TEXT: Moving text from right to left */}
          <RunningTextBar
            useAutoSchedule={data.useAutoRunningText}
            customMessages={data.runningTexts}
            dailyMessages={data.dailyMessages}
            customHolidays={effectiveCustomHolidays}
            isAdmin={Boolean(isAdmin)}
            broadcastMessage={broadcastMessage}
            onOpenBroadcast={isAdmin ? () => setIsBroadcastModalOpen(true) : undefined}
            onEditRunningText={() => setCustomizerTab('marquee')}
          />

          {/* 3. PROJECT SECTIONS */}
          <ProjectWorkspace
            incomingProjects={displayIncomingProjects}
            finishedProjects={displayFinishedProjects}
            customHolidays={effectiveCustomHolidays}
            synologyUrl={globalSettings.synologyUrl}
            salesList={globalSettings.salesList}
            profileFirstName={data.profile.name.trim().split(/\s+/)[0] || 'Anda'}
            isAdmin={Boolean(isAdmin)}
            isWholeView={isWholeView}
            viewingMemberLabel={
              selectedMemberAccount
                ? formatMemberShortLabel(selectedMemberAccount.data.profile)
                : undefined
            }
            viewingMemberColor={selectedMemberAccount?.data.profile.themeColor}
            onClearViewingMember={() => setSelectedMemberId(null)}
            getProjectMeta={(proj) => projectMetaById.get(proj.id)}
            onNotifyMember={isAdmin ? handleNotifyMember : undefined}
            onAddIncomingProject={handleAddIncomingProject}
            onUpdateIncomingProject={handleUpdateIncomingProject}
            onCompleteProject={handleCompleteProject}
            onRestoreProject={handleRestoreProject}
            onToggleFinishedDeal={handleToggleFinishedDeal}
            onDeleteProject={handleDeleteProject}
          />
        </>
      )}

      {/* 4. BOTTOM TOOLBAR (40px height) */}
      <BottomToolbar
        isAdmin={Boolean(isAdmin)}
        members={footerMembers}
        selectedMemberId={selectedMemberId}
        onSelectMember={(memberId) => {
          setSelectedMemberId(memberId);
          setActiveView('dashboard');
        }}
        unreadChatCount={unreadChatCount}
        isChatOpen={isChatOpen}
        onToggleChat={() => setIsChatOpen((prev) => !prev)}
      />

      {/* Responsive Right Side Bar */}
      <AppSidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        profile={effectiveProfile}
        companyName={globalSettings.companyName}
        email={currentAccount.email}
        role={currentAccount.role}
        activeView={activeView}
        onNavigate={(view) => setActiveView(view)}
        onOpenVerification={
          currentAccount.role === 'admin'
            ? () => setIsVerificationModalOpen(true)
            : undefined
        }
        onLogout={handleLogout}
        accentColor={accentColor}
        onChangeAccentColor={handleChangeAccentColor}
        isDark={isDark}
        onToggleDark={() => setIsDark((prev) => !prev)}
      />

      {/* Admin-only Member OTP Verification Pop-up */}
      {isVerificationModalOpen && currentAccount.role === 'admin' && (
        <MemberVerificationModal
          onClose={() => setIsVerificationModalOpen(false)}
        />
      )}

      {/* Admin-only 1-Minute Broadcast Running Text Modal */}
      {isBroadcastModalOpen && currentAccount.role === 'admin' && (
        <BroadcastMessageModal
          onPublish={handlePublishBroadcast}
          onClose={() => setIsBroadcastModalOpen(false)}
        />
      )}

      {/* Real-Time Team Chat (PC bottom-right popup / Mobile & Tablet full-screen page) */}
      {isChatOpen && (
        <ChatWidget
          currentUserId={currentAccount.id}
          users={chatUsers}
          messages={chatMessages}
          onlineUserIds={onlineUserIds}
          typingUserIds={typingUserIds}
          onTypingChange={handleTypingChange}
          onSendMessage={handleSendChatMessage}
          onDeleteMessage={handleDeleteChatMessage}
          onMarkRead={handleMarkChatRead}
          onClose={() => setIsChatOpen(false)}
        />
      )}

      {/* Admin Immediate Preview / Confirmation PERINGATAN! Pop-up */}
      {activeWarningPreview && (
        <DeadlineWarningModal
          sectionName={activeWarningPreview.sectionName}
          projectTitle={activeWarningPreview.projectTitle}
          accentColor={activeWarningPreview.accentColor}
          recipientLabel={activeWarningPreview.recipientLabel}
          isPreview={true}
          onDismiss={() => setActiveWarningPreview(null)}
        />
      )}

      {/* Anggota Real-Time PERINGATAN! Deadline Warning Pop-up */}
      {!activeWarningPreview && incomingWarning && (
        <DeadlineWarningModal
          sectionName={incomingWarning.sectionName}
          projectTitle={incomingWarning.projectTitle}
          accentColor={incomingWarning.accentColor}
          onDismiss={() => void handleAcknowledgeIncomingWarning()}
        />
      )}

      {/* Blinking Reminder Alarm Pop-up */}
      {activeAlarmReminder && (
        <ReminderAlarmModal
          reminder={activeAlarmReminder}
          ringtoneUrl={currentAccount.data.profile.ringtoneUrl}
          onStop={handleStopAlarm}
          onSnooze={handleSnoozeAlarm}
        />
      )}

      {/* Section Customizer Modal */}
      {customizerTab && (
        <CustomizerModal
          initialTab={customizerTab}
          data={data}
          isAdmin={Boolean(isAdmin)}
          globalHolidays={globalSettings.globalHolidays}
          onSaveGlobalHolidays={handleSaveGlobalHolidays}
          onSave={(updated) => mutateCurrentData(() => updated)}
          onClose={() => setCustomizerTab(null)}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
