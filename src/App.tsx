import { useEffect, useMemo, useState } from 'react';
import { AppSidebar, type ActivePageView } from './components/AppSidebar';
import { AuthScreen } from './components/AuthScreen';
import { BottomToolbar } from './components/BottomToolbar';
import { CustomizerModal, type CustomizerTab } from './components/CustomizerModal';
import { DashboardHeader } from './components/DashboardHeader';
import { FullReportView } from './components/FullReportView';
import { MyAccountPage } from './components/MyAccountPage';
import { ProjectWorkspace } from './components/ProjectWorkspace';
import { ReminderAlarmModal } from './components/ReminderAlarmModal';
import { RemindersPage } from './components/RemindersPage';
import { RunningTextBar } from './components/RunningTextBar';
import {
  THEME_COLOR_PRESETS,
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
  type UserAccount,
} from './utils/authStore';
import { formatCurrentWibTimestamp, getWibTimeParts } from './utils/runningTextSchedule';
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
  const [accounts, setAccounts] = useState<UserAccount[]>(() => loadAccounts());
  const [sessionAccountId, setSessionAccountId] = useState<string | null>(() => {
    const savedId = loadSessionAccountId();
    if (!savedId) return null;
    const exists = loadAccounts().some((a) => a.id === savedId);
    return exists ? savedId : null;
  });
  const [activeView, setActiveView] = useState<ActivePageView>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [nowWibKey, setNowWibKey] = useState<number>(() => getCurrentWibEpochKey());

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

  const currentAccount = useMemo(
    () => accounts.find((a) => a.id === sessionAccountId) ?? null,
    [accounts, sessionAccountId]
  );

  const safeAccounts = useMemo(() => accounts.map(toSafeAccount), [accounts]);

  // Global company name, sales list, and synology URL always come from Admin
  const globalSettings = useMemo(() => getGlobalWorkspaceSettings(accounts), [accounts]);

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

  // Poll WIB wall-clock minute every second so Pengingat alarm triggers promptly at exact scheduled time
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowWibKey(getCurrentWibEpochKey());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const activeAlarmReminder = useMemo<ReminderItem | null>(() => {
    if (!currentAccount) return null;
    const list = currentAccount.data.reminders ?? [];
    for (const rem of list) {
      if (rem.stopped) continue;
      const targetKey = parseReminderToWibEpochKey(rem.date, rem.time);
      if (targetKey !== null && nowWibKey >= targetKey) {
        return rem;
      }
    }
    return null;
  }, [currentAccount, nowWibKey]);

  const mutateCurrentData = (
    updater: (prev: DashboardReservedData) => DashboardReservedData
  ) => {
    if (!sessionAccountId) return;
    setAccounts((prevAccounts) => {
      const target = prevAccounts.find((a) => a.id === sessionAccountId);
      if (!target) return prevAccounts;
      const nextData = updater(target.data);
      return updateAccountData(sessionAccountId, nextData);
    });
  };

  const handleAuthenticated = (account: UserAccount) => {
    setAccounts(loadAccounts());
    setSessionAccountId(account.id);
    saveSessionAccountId(account.id);
    setActiveView('dashboard');
    setIsSidebarOpen(false);
  };

  const handleLogout = () => {
    setSessionAccountId(null);
    saveSessionAccountId(null);
    setActiveView('dashboard');
    setIsSidebarOpen(false);
    setCustomizerTab(null);
  };

  const handleDeleteAccount = (accountId: string) => {
    const result = deleteUserAccount(accountId);
    if (result.ok) {
      setAccounts(result.accounts);
    }
  };

  const handleUpdateSelfAccount = (params: {
    profile?: Partial<ProfileConfig>;
    newEmail?: string;
    newPassword?: string;
  }): { ok: true } | { ok: false; error: string } => {
    if (!currentAccount) {
      return { ok: false, error: 'Sesi tidak ditemukan.' };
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

  const handleAdminUpdateAccount = (params: {
    accountId: string;
    profile?: Partial<ProfileConfig>;
    newEmail?: string;
    newPassword?: string;
  }): { ok: true } | { ok: false; error: string } => {
    if (!currentAccount || currentAccount.role !== 'admin') {
      return { ok: false, error: 'Aksi ini hanya tersedia untuk Admin.' };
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
      createdAt: new Date().toISOString(),
    };
    mutateCurrentData((prev) => ({
      ...prev,
      reminders: [newReminder, ...(prev.reminders ?? [])],
    }));
  };

  const handleDeleteReminder = (id: string) => {
    mutateCurrentData((prev) => ({
      ...prev,
      reminders: (prev.reminders ?? []).filter((r) => r.id !== id),
    }));
  };

  const handleReactivateReminder = (id: string) => {
    mutateCurrentData((prev) => ({
      ...prev,
      reminders: (prev.reminders ?? []).map((r) =>
        r.id === id ? { ...r, stopped: false } : r
      ),
    }));
  };

  const handleStopAlarm = (id: string) => {
    mutateCurrentData((prev) => ({
      ...prev,
      reminders: (prev.reminders ?? []).map((r) =>
        r.id === id ? { ...r, stopped: true } : r
      ),
    }));
  };

  const handleSnoozeAlarm = (id: string) => {
    mutateCurrentData((prev) => ({
      ...prev,
      reminders: (prev.reminders ?? []).map((r) => {
        if (r.id !== id) return r;
        const shifted = addFiveMinutesToReminder(r.date, r.time);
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

  const handleAddIncomingProject = (project: Omit<ProjectItem, 'id'>) => {
    const newItem: ProjectItem = {
      ...project,
      id: `prj-${Date.now()}`,
    };
    mutateCurrentData((prev) => ({
      ...prev,
      incomingProjects: [newItem, ...prev.incomingProjects],
    }));
  };

  const handleUpdateIncomingProject = (
    id: string,
    updates: Partial<ProjectItem>
  ) => {
    mutateCurrentData((prev) => ({
      ...prev,
      incomingProjects: prev.incomingProjects.map((item) =>
        item.id === id ? { ...item, ...updates } : item
      ),
    }));
  };

  const handleCompleteProject = (id: string) => {
    mutateCurrentData((prev) => {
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
    mutateCurrentData((prev) => {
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
    mutateCurrentData((prev) => ({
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
    mutateCurrentData((prev) => ({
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

  if (!currentAccount) {
    return (
      <AuthScreen
        companyName={globalSettings.companyName}
        onAuthenticated={handleAuthenticated}
        isDark={isDark}
        onToggleDark={() => setIsDark((prev) => !prev)}
      />
    );
  }

  const data = currentAccount.data;
  const effectiveProfile: ProfileConfig = {
    ...data.profile,
    companyName: globalSettings.companyName,
    salesList: globalSettings.salesList,
    synologyUrl: globalSettings.synologyUrl,
  };

  return (
    <div className="h-[100dvh] w-screen flex flex-col overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {activeView === 'report' ? (
        <FullReportView
          currentAccount={toSafeAccount(currentAccount)}
          allAccounts={safeAccounts}
          onBack={() => setActiveView('dashboard')}
          onOpenMenu={() => setIsSidebarOpen(true)}
          onDeleteAccount={handleDeleteAccount}
          onAdminUpdateAccount={handleAdminUpdateAccount}
        />
      ) : activeView === 'account' ? (
        <MyAccountPage
          currentAccount={{
            ...toSafeAccount(currentAccount),
            data: { ...data, profile: effectiveProfile },
          }}
          onBack={() => setActiveView('dashboard')}
          onOpenMenu={() => setIsSidebarOpen(true)}
          onUpdateAccount={handleUpdateSelfAccount}
        />
      ) : activeView === 'reminders' ? (
        <RemindersPage
          reminders={data.reminders ?? []}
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
            incomingProjects={data.incomingProjects}
            customHolidays={data.customHolidays}
            isMenuOpen={isSidebarOpen}
            onToggleMenu={() => setIsSidebarOpen((prev) => !prev)}
          />

          {/* 2. RUNNING TEXT: Moving text from right to left */}
          <RunningTextBar
            useAutoSchedule={data.useAutoRunningText}
            customMessages={data.runningTexts}
            dailyMessages={data.dailyMessages}
            customHolidays={data.customHolidays}
            onEditRunningText={() => setCustomizerTab('marquee')}
          />

          {/* 3. PROJECT SECTIONS */}
          <ProjectWorkspace
            incomingProjects={data.incomingProjects}
            finishedProjects={data.finishedProjects}
            customHolidays={data.customHolidays}
            synologyUrl={globalSettings.synologyUrl}
            salesList={globalSettings.salesList}
            profileFirstName={data.profile.name.trim().split(/\s+/)[0] || 'Anda'}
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
      <BottomToolbar />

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
        onLogout={handleLogout}
        accentColor={accentColor}
        onChangeAccentColor={setAccentColor}
        isDark={isDark}
        onToggleDark={() => setIsDark((prev) => !prev)}
      />

      {/* Blinking Reminder Alarm Pop-up */}
      {activeAlarmReminder && (
        <ReminderAlarmModal
          reminder={activeAlarmReminder}
          onStop={handleStopAlarm}
          onSnooze={handleSnoozeAlarm}
        />
      )}

      {/* Section Customizer Modal */}
      {customizerTab && (
        <CustomizerModal
          initialTab={customizerTab}
          data={data}
          onSave={(updated) => mutateCurrentData(() => updated)}
          onClose={() => setCustomizerTab(null)}
        />
      )}
    </div>
  );
}
