import { useEffect, useState } from 'react';
import { BottomToolbar } from './components/BottomToolbar';
import { CustomizerModal, type CustomizerTab } from './components/CustomizerModal';
import { DashboardHeader } from './components/DashboardHeader';
import { ProjectWorkspace } from './components/ProjectWorkspace';
import { RunningTextBar } from './components/RunningTextBar';
import {
  createEmptyWorkflowStage,
  DEFAULT_RESERVED_DATA,
  SYNOLOGY_DRIVE_URL,
  THEME_COLOR_PRESETS,
  type DashboardReservedData,
  type ProjectItem,
} from './data/reservedData';
import { formatCurrentWibTimestamp } from './utils/runningTextSchedule';
import { applyTemplateAccent } from './utils/theme';

const STORAGE_KEYS = {
  reservedData: 'wf_dashboard_reserved_data_v1',
  accentColor: 'wf_dashboard_accent_color_v1',
  darkMode: 'wf_dashboard_dark_mode_v1',
} as const;

type LegacyProjectItem = Partial<ProjectItem> & {
  name?: string;
  clientOrUnit?: string;
};

function normalizeProject(raw: LegacyProjectItem, index: number): ProjectItem {
  const emptyStage = createEmptyWorkflowStage();
  const normalizedCompletedAt =
    raw.completedAt === '10 Des 2026'
      ? '10/12/2026 14:20 WIB'
      : raw.completedAt === '12 Des 2026'
      ? '12/12/2026 16:05 WIB'
      : raw.completedAt;
  return {
    id: raw.id ?? `prj-${Date.now()}-${index}`,
    clientName: raw.clientName ?? raw.clientOrUnit ?? raw.name ?? 'Klien',
    location: raw.location ?? '-',
    surveyDate: raw.surveyDate ?? '17-12-2026',
    sales: raw.sales ?? '',
    notes: raw.notes ?? '',
    laporanSurveiDate: raw.laporanSurveiDate ?? '',
    gambarKasar: raw.gambarKasar
      ? { ...emptyStage, ...raw.gambarKasar }
      : createEmptyWorkflowStage(),
    prosesEstimasi: raw.prosesEstimasi
      ? { ...emptyStage, ...raw.prosesEstimasi }
      : createEmptyWorkflowStage(),
    selesaiClicked: raw.selesaiClicked,
    selesaiCheckedAt: raw.selesaiCheckedAt,
    completedAt: normalizedCompletedAt,
    isDeal: raw.isDeal,
  };
}

function loadInitialData(): DashboardReservedData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.reservedData);
    if (!raw) return DEFAULT_RESERVED_DATA;
    const parsed = JSON.parse(raw) as Partial<DashboardReservedData> & {
      profile?: Partial<DashboardReservedData['profile']> & { workspaceTag?: string };
      incomingProjects?: LegacyProjectItem[];
      finishedProjects?: LegacyProjectItem[];
    };
    return {
      profile: {
        companyName:
          parsed.profile?.companyName ??
          parsed.profile?.workspaceTag ??
          DEFAULT_RESERVED_DATA.profile.companyName,
        name: parsed.profile?.name ?? DEFAULT_RESERVED_DATA.profile.name,
        role: parsed.profile?.role ?? DEFAULT_RESERVED_DATA.profile.role,
        avatarUrl: parsed.profile?.avatarUrl ?? DEFAULT_RESERVED_DATA.profile.avatarUrl,
        synologyUrl:
          parsed.profile?.synologyUrl ?? DEFAULT_RESERVED_DATA.profile.synologyUrl,
        salesList: parsed.profile?.salesList ?? DEFAULT_RESERVED_DATA.profile.salesList,
      },
      ongoing: parsed.ongoing ?? DEFAULT_RESERVED_DATA.ongoing,
      useAutoRunningText: parsed.useAutoRunningText ?? true,
      runningTexts: Array.isArray(parsed.runningTexts)
        ? parsed.runningTexts.filter(
            (text) =>
              text !== 'Sekarang Jam Istirahat' &&
              text !== 'Mohon perbarui progres proyek masuk sebelum pukul 16:00 WIB' &&
              text !== 'Template Workflow siap dikustomisasi dengan reserved data Vercel'
          )
        : DEFAULT_RESERVED_DATA.runningTexts,
      customHolidays: Array.isArray(parsed.customHolidays)
        ? parsed.customHolidays
        : DEFAULT_RESERVED_DATA.customHolidays,
      incomingProjects: Array.isArray(parsed.incomingProjects)
        ? parsed.incomingProjects.map(normalizeProject)
        : DEFAULT_RESERVED_DATA.incomingProjects,
      finishedProjects: Array.isArray(parsed.finishedProjects)
        ? parsed.finishedProjects.map(normalizeProject)
        : DEFAULT_RESERVED_DATA.finishedProjects,
    };
  } catch {
    return DEFAULT_RESERVED_DATA;
  }
}

export default function App() {
  const [data, setData] = useState<DashboardReservedData>(loadInitialData);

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

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.reservedData, JSON.stringify(data));
    } catch {
      // Ignore storage access errors
    }
  }, [data]);

  const handleAddIncomingProject = (project: Omit<ProjectItem, 'id'>) => {
    const newItem: ProjectItem = {
      ...project,
      id: `prj-${Date.now()}`,
    };
    setData((prev) => ({
      ...prev,
      incomingProjects: [newItem, ...prev.incomingProjects],
    }));
  };

  const handleUpdateIncomingProject = (
    id: string,
    updates: Partial<ProjectItem>
  ) => {
    setData((prev) => ({
      ...prev,
      incomingProjects: prev.incomingProjects.map((item) =>
        item.id === id ? { ...item, ...updates } : item
      ),
    }));
  };

  const handleCompleteProject = (id: string) => {
    setData((prev) => {
      const target = prev.incomingProjects.find((p) => p.id === id);
      if (!target) return prev;
      const completedItem: ProjectItem = {
        ...target,
        completedAt: target.selesaiCheckedAt || formatCurrentWibTimestamp(new Date()),
        isDeal: false,
      };
      return {
        ...prev,
        incomingProjects: prev.incomingProjects.filter((p) => p.id !== id),
        finishedProjects: [completedItem, ...prev.finishedProjects],
      };
    });
  };

  const handleRestoreProject = (id: string) => {
    setData((prev) => {
      const target = prev.finishedProjects.find((p) => p.id === id);
      if (!target) return prev;
      const {
        completedAt: _removedCompleted,
        isDeal: _removedDeal,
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
    setData((prev) => ({
      ...prev,
      finishedProjects: prev.finishedProjects.map((item) =>
        item.id === id ? { ...item, isDeal: !item.isDeal } : item
      ),
    }));
  };

  const handleDeleteProject = (id: string, list: 'incoming' | 'finished') => {
    setData((prev) => ({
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

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* 1. HEADER (150px height): Left Profile, Center GMT+7 Real-Time, Right Sedang Berlangsung */}
      <DashboardHeader
        profile={data.profile}
        ongoing={data.ongoing}
        onEditReservedData={(tab) => setCustomizerTab(tab)}
      />

      {/* 2. RUNNING TEXT: Moving text from right to left */}
      <RunningTextBar
        useAutoSchedule={data.useAutoRunningText}
        customMessages={data.runningTexts}
        customHolidays={data.customHolidays}
        onEditRunningText={() => setCustomizerTab('marquee')}
      />

      {/* 3. PROJECT SECTIONS: PROYEK MASUK (full default) & PROYEK SELESAI (40px collapsed right, 50/50 when opened) */}
      <ProjectWorkspace
        incomingProjects={data.incomingProjects}
        finishedProjects={data.finishedProjects}
        customHolidays={data.customHolidays}
        synologyUrl={data.profile.synologyUrl?.trim() || SYNOLOGY_DRIVE_URL}
        salesList={data.profile.salesList ?? ''}
        profileFirstName={data.profile.name.trim().split(/\s+/)[0] || 'Anda'}
        onAddIncomingProject={handleAddIncomingProject}
        onUpdateIncomingProject={handleUpdateIncomingProject}
        onCompleteProject={handleCompleteProject}
        onRestoreProject={handleRestoreProject}
        onToggleFinishedDeal={handleToggleFinishedDeal}
        onDeleteProject={handleDeleteProject}
      />

      {/* 4. BOTTOM TOOLBAR (40px height): Color Box left, Copyright center, Dark/Light switch right */}
      <BottomToolbar
        accentColor={accentColor}
        onChangeAccentColor={setAccentColor}
        isDark={isDark}
        onToggleDark={() => setIsDark((prev) => !prev)}
      />

      {/* Section Customizer Modal */}
      {customizerTab && (
        <CustomizerModal
          initialTab={customizerTab}
          data={data}
          onSave={setData}
          onClose={() => setCustomizerTab(null)}
        />
      )}
    </div>
  );
}
