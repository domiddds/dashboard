import type { CustomHoliday } from '../utils/runningTextSchedule';

export interface ProfileConfig {
  companyName: string;
  name: string;
  role: string;
  avatarUrl: string;
  synologyUrl?: string;
  salesList?: string;
  themeColor?: string;
  loginLogoUrl?: string;
  ringtoneUrl?: string;
  ringtoneName?: string;
}

export interface OngoingWorkflowItem {
  title: string;
  projectCode: string;
  assignee: string;
  scheduleWindow: string;
  stage: string;
}

export interface StageRevisionItem {
  id: string;
  description: string;
  checked: boolean;
  checkedAt?: string;
  checkedByAdmin?: boolean;
  revisiClicked: boolean;
}

export interface WorkflowStageState {
  description: string;
  descriptionExpanded: boolean;
  checked: boolean;
  checkedAt?: string;
  checkedByAdmin?: boolean;
  revisiClicked: boolean;
  revisions: StageRevisionItem[];
  synologyUploaded: boolean;
  synologyCheckedAt?: string;
  synologyCheckedByAdmin?: boolean;
}

export function createEmptyWorkflowStage(): WorkflowStageState {
  return {
    description: '',
    descriptionExpanded: false,
    checked: false,
    revisiClicked: false,
    revisions: [],
    synologyUploaded: false,
  };
}

export interface ProjectItem {
  id: string;
  clientName: string;
  location: string;
  surveyDate: string; // dd-mm-yyyy
  sales?: string;
  notes: string;
  laporanSurveiDate: string; // dd-mm-yyyy or ''
  gambarKasar: WorkflowStageState;
  prosesEstimasi: WorkflowStageState;
  selesaiClicked?: boolean;
  selesaiCheckedAt?: string;
  selesaiCheckedByAdmin?: boolean;
  completedAt?: string;
  isDeal?: boolean;
  dealAt?: string;
  lastRevisedDateKey?: string; // YYYY-MM-DD (WIB) when latest REVISI button was clicked
}

export interface BroadcastMessage {
  text: string;
  expiresAt: string; // ISO timestamp (1 minute after airing)
  createdAt: string;
}

export function formatProjectTitle(project: Pick<ProjectItem, 'clientName' | 'location'>): string {
  const client = project.clientName.trim();
  const loc = project.location.trim();
  if (client && loc) return `${client}, ${loc}`;
  return client || loc || 'Proyek Tanpa Nama';
}

export function formatMemberShortLabel(profile: Pick<ProfileConfig, 'name' | 'role'>): string {
  const firstName = profile.name.trim().split(/\s+/)[0] || 'Anggota';
  const role = profile.role.trim() || 'Staff';
  return `${firstName}, ${role}`;
}

export function formatProjectTitleWithMember(
  project: Pick<ProjectItem, 'clientName' | 'location'>,
  memberLabel?: string
): string {
  const base = formatProjectTitle(project);
  const label = memberLabel?.trim();
  if (!label) return base;
  return `${base} — ${label}`;
}

export function parseSalesList(salesList?: string): string[] {
  if (!salesList) return [];
  return salesList
   .split(';')
   .map((name) => name.trim())
   .filter(Boolean);
}

const INDONESIAN_DAYS = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

const INDONESIAN_SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function formatSurveyDateParts(dateStr: string): {
  dayLine: string;
  dateLine: string;
  dayMonthLine: string;
  yearLine: string;
} {
  const trimmed = dateStr.trim();
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(trimmed);
  if (!match) {
    return { dayLine: '', dateLine: trimmed || '-', dayMonthLine: trimmed || '-', yearLine: '' };
  }

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const monthName = INDONESIAN_SHORT_MONTHS[month - 1];
  if (!monthName || day < 1 || day > 31) {
    return { dayLine: '', dateLine: trimmed || '-', dayMonthLine: trimmed || '-', yearLine: '' };
  }

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  const dayName = INDONESIAN_DAYS[utcDate.getUTCDay()] ?? '';

  return {
    dayLine: dayName ? `${dayName},` : '',
    dateLine: `${day} ${monthName} ${year}`,
    dayMonthLine: `${day} ${monthName}`,
    yearLine: `${year}.`,
  };
}

export interface ThemeColorPreset {
  id: string;
  label: string;
  hex: string;
}

export interface ReminderItem {
  id: string;
  date: string; // dd-mm-yyyy
  time: string; // HH:mm
  event: string;
  stopped?: boolean;
  snoozedCount?: number;
  isGlobal?: boolean;
  createdBy?: string;
  createdAt: string;
}

export interface DashboardReservedData {
  profile: ProfileConfig;
  ongoing: OngoingWorkflowItem;
  useAutoRunningText: boolean;
  runningTexts: string[];
  dailyMessages?: Record<string, string>;
  customHolidays: CustomHoliday[];
  incomingProjects: ProjectItem[];
  finishedProjects: ProjectItem[];
  reminders?: ReminderItem[];
}

export const THEME_COLOR_PRESETS: ThemeColorPreset[] = [
  { id: 'cobalt', label: 'Cobalt Blue', hex: '#2563EB' },
  { id: 'emerald', label: 'Emerald', hex: '#059669' },
  { id: 'amber', label: 'Amber Gold', hex: '#D97706' },
  { id: 'crimson', label: 'Crimson', hex: '#DC2626' },
  { id: 'teal', label: 'Deep Teal', hex: '#0D9488' },
  { id: 'slate', label: 'Graphite Slate', hex: '#475569' },
];

export const SYNOLOGY_DRIVE_URL =
  'https://cukizucloud.sg3.quickconnect.to/?launchApp=SYNO.SDS.Drive.Application#file_id=955688571461743822';

export const DEFAULT_RESERVED_DATA: DashboardReservedData = {
  profile: {
    companyName: 'Workflow Studio Indonesia',
    name: 'Dominikus Situngkir',
    role: 'Workflow Lead',
    avatarUrl: '/src/assets/images/profile_avatar_1797490297624.jpg',
    synologyUrl: SYNOLOGY_DRIVE_URL,
    salesList: '',
  },
  ongoing: {
    title: 'Sinkronisasi Template & Modul Formula',
    projectCode: 'WF-2026-014',
    assignee: 'Tim Arsitektur Data',
    scheduleWindow: '09:00 – 12:00 WIB',
    stage: 'Tahap Pengembangan',
  },
  useAutoRunningText: true,
  runningTexts: [],
  dailyMessages: {},
  customHolidays: [],
  reminders: [],
  incomingProjects: [
    {
      id: 'prj-101',
      clientName: 'PT Nusantara Jaya',
      location: 'Jakarta Selatan',
      surveyDate: '10-12-2026',
      notes: 'Integrasi reserved data JSON untuk deployment Vercel dan validasi struktur template.',
      laporanSurveiDate: '',
      gambarKasar: createEmptyWorkflowStage(),
      prosesEstimasi: createEmptyWorkflowStage(),
    },
    {
      id: 'prj-102',
      clientName: 'CV Artha Mandiri',
      location: 'Bandung',
      surveyDate: '12-12-2026',
      notes: 'Penyusunan formula kalkulasi durasi kerja dan estimasi penyelesaian proyek.',
      laporanSurveiDate: '',
      gambarKasar: createEmptyWorkflowStage(),
      prosesEstimasi: createEmptyWorkflowStage(),
    },
    {
      id: 'prj-103',
      clientName: 'Klinik Sehat Sentosa',
      location: 'Surabaya',
      surveyDate: '14-12-2026',
      notes: 'Pembaruan alur persetujuan dokumen operasional dan standar mutu kuartal pertama.',
      laporanSurveiDate: '',
      gambarKasar: createEmptyWorkflowStage(),
      prosesEstimasi: createEmptyWorkflowStage(),
    },
    {
      id: 'prj-104',
      clientName: 'Studio Ruang Karya',
      location: 'Yogyakarta',
      surveyDate: '15-12-2026',
      notes: 'Audit konsistensi antarmuka pada mode terang dan mode gelap beserta variasi warna tema.',
      laporanSurveiDate: '',
      gambarKasar: createEmptyWorkflowStage(),
      prosesEstimasi: createEmptyWorkflowStage(),
    },
  ],
  finishedProjects: [
    {
      id: 'prj-098',
      clientName: 'PT Sinar Abadi',
      location: 'Medan',
      surveyDate: '02-12-2026',
      notes: 'Inisialisasi struktur layout header 150px, running text, dan toolbar bawah.',
      laporanSurveiDate: '03-12-2026',
      gambarKasar: {
        ...createEmptyWorkflowStage(),
        checked: true,
        synologyUploaded: true,
      },
      prosesEstimasi: {
        ...createEmptyWorkflowStage(),
        checked: true,
        synologyUploaded: true,
      },
      completedAt: '10/12/2026 14:20 WIB',
    },
    {
      id: 'prj-099',
      clientName: 'PT Karya Logistik',
      location: 'Tangerang',
      surveyDate: '05-12-2026',
      notes: 'Kalibrasi zona waktu real-time GMT+7 (WIB) untuk penanggalan Indonesia.',
      laporanSurveiDate: '06-12-2026',
      gambarKasar: {
        ...createEmptyWorkflowStage(),
        checked: true,
        synologyUploaded: true,
      },
      prosesEstimasi: {
        ...createEmptyWorkflowStage(),
        checked: true,
        synologyUploaded: true,
      },
      completedAt: '12/12/2026 16:05 WIB',
    },
  ],
};
