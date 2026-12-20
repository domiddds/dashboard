import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  Menu,
  PieChart,
  Printer,
  Save,
  Search,
  Shield,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatProjectTitle,
  formatSurveyDateParts,
  type ProfileConfig,
  type ProjectItem,
} from '../data/reservedData';
import type { SafeUserAccount } from '../utils/authStore';
import {
  COMPANY_NAME_TOO_LONG_WARNING,
  isCompanyNameTooLong,
} from '../utils/profileFormat';
import {
  computeProjectWorkflowSummary,
  getToneTextClass,
  parseSurveyDateToUtcMs,
} from '../utils/workflowStatus';
import { getWibTimeParts } from '../utils/runningTextSchedule';
import { isSupabaseConfigured } from '../utils/supabaseClient';
import { supabaseSendPasswordReset } from '../utils/supabaseService';
import { ReportGraphicsView } from './ReportGraphicsView';

type AdminUpdateResult =
  | { ok: true; message?: string }
  | { ok: false; error: string };

interface FullReportViewProps {
  currentAccount: SafeUserAccount;
  allAccounts: SafeUserAccount[];
  onBack: () => void;
  onOpenMenu: () => void;
  onDeleteAccount: (accountId: string) => void | Promise<void>;
  onAdminUpdateAccount: (params: {
    accountId: string;
    profile?: Partial<ProfileConfig>;
    newEmail?: string;
    newPassword?: string;
  }) => AdminUpdateResult | Promise<AdminUpdateResult>;
}

interface ReportProjectRow {
  accountId: string;
  ownerEmail: string;
  ownerName: string;
  companyName: string;
  category: 'incoming' | 'finished';
  project: ProjectItem;
}

function escapeCsvCell(value: string): string {
  const trimmed = /^[=+\-@]/.test(value) ? `'${value}` : value;
  const safe = trimmed.replace(/"/g, '""');
  return `"${safe}"`;
}

function triggerCsvDownload(lines: string[], filename: string) {
  const blob = new Blob([`\uFEFF${lines.join('\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function exportAccountDataAsCsv(acc: SafeUserAccount, todayWibDateKey: string) {
  const headers = [
    'Akun',
    'Email',
    'Jabatan',
    'Perusahaan',
    'Peran',
    'Kategori',
    'Tanggal Survei',
    'Nama Proyek',
    'Sales',
    'Status / Progress',
    'Laporan Survei',
    'Gambar Kasar',
    'Revisi GK',
    'Proses Estimasi',
    'Revisi PE',
    'Selesai',
    'Deal',
    'Catatan',
  ];

  const lines = [headers.map(escapeCsvCell).join(',')];
  const entries: Array<{ category: 'incoming' | 'finished'; project: ProjectItem }> = [
    ...acc.data.incomingProjects.map((project) => ({ category: 'incoming' as const, project })),
    ...acc.data.finishedProjects.map((project) => ({ category: 'finished' as const, project })),
  ];

  if (entries.length === 0) {
    lines.push(
      [
        acc.data.profile.name,
        acc.email,
        acc.data.profile.role,
        acc.data.profile.companyName,
        acc.role === 'admin' ? 'Admin' : 'Anggota',
        'Tidak ada proyek',
        '-',
        '-',
        '-',
        '-',
        '-',
        '-',
        '0',
        '-',
        '0',
        '-',
        '-',
        '-',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  } else {
    for (const { category, project } of entries) {
      const summary = computeProjectWorkflowSummary(
        project,
        todayWibDateKey,
        acc.data.customHolidays ?? []
      );
      const cols = [
        acc.data.profile.name,
        acc.email,
        acc.data.profile.role,
        acc.data.profile.companyName,
        acc.role === 'admin' ? 'Admin' : 'Anggota',
        category === 'finished' ? 'Proyek Selesai' : 'Proyek Masuk',
        project.surveyDate,
        formatProjectTitle(project),
        project.sales ?? '',
        category === 'finished' ? 'Selesai' : summary.statusText,
        project.laporanSurveiDate || '-',
        project.gambarKasar.checkedAt || '-',
        String(project.gambarKasar.revisions.length),
        project.prosesEstimasi.checkedAt || '-',
        String(project.prosesEstimasi.revisions.length),
        project.completedAt || '-',
        project.isDeal ? project.dealAt || 'DEAL' : '-',
        project.notes,
      ];
      lines.push(cols.map(escapeCsvCell).join(','));
    }
  }

  const safeSlug = acc.email.replace(/[^a-z0-9]/gi, '-').toLowerCase();
  triggerCsvDownload(lines, `backup-akun-${safeSlug}-${todayWibDateKey}.csv`);
}

export function FullReportView({
  currentAccount,
  allAccounts,
  onBack,
  onOpenMenu,
  onDeleteAccount,
  onAdminUpdateAccount,
}: FullReportViewProps) {
  const isAdmin = currentAccount.role === 'admin';
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'incoming' | 'finished' | 'deal'>('all');
  const [accountFilter, setAccountFilter] = useState<string>('all');
  const [showGraphic, setShowGraphic] = useState(false);

  // Delete modal
  const [deleteTarget, setDeleteTarget] = useState<SafeUserAccount | null>(null);

  // Admin View / Edit User Modal state
  const [viewAccount, setViewAccount] = useState<SafeUserAccount | null>(null);
  const [revealMemberPassword, setRevealMemberPassword] = useState(false);
  const [editCompanyName, setEditCompanyName] = useState('');
  const [editFullName, setEditFullName] = useState('');
  const [editJobTitle, setEditJobTitle] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editNewPassword, setEditNewPassword] = useState('');
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [editFeedback, setEditFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const todayWibDateKey = getWibTimeParts().dateKey;

  const openViewAccountModal = (acc: SafeUserAccount) => {
    setViewAccount(acc);
    setRevealMemberPassword(false);
    setEditCompanyName(acc.data.profile.companyName);
    setEditFullName(acc.data.profile.name);
    setEditJobTitle(acc.data.profile.role);
    setEditEmail(acc.email);
    setEditNewPassword('');
    setShowEditPassword(false);
    setEditFeedback(null);
  };

  const closeViewAccountModal = () => {
    setViewAccount(null);
    setRevealMemberPassword(false);
    setEditNewPassword('');
    setEditFeedback(null);
  };

  const handleAdminSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewAccount) return;
    setEditFeedback(null);

    if (isCompanyNameTooLong(editCompanyName)) {
      setEditFeedback({ type: 'error', message: COMPANY_NAME_TOO_LONG_WARNING });
      return;
    }

    const res = await onAdminUpdateAccount({
      accountId: viewAccount.id,
      profile: {
        companyName: editCompanyName.trim(),
        name: editFullName.trim(),
        role: editJobTitle.trim(),
      },
      newEmail: isSupabaseConfigured ? undefined : editEmail.trim().toLowerCase(),
      ...(!isSupabaseConfigured && editNewPassword.length > 0
        ? { newPassword: editNewPassword }
        : {}),
    });

    if (!res.ok) {
      setEditFeedback({ type: 'error', message: res.error });
      return;
    }

    const updatedPassword =
      !isSupabaseConfigured && editNewPassword.length > 0
        ? editNewPassword
        : viewAccount.memberPassword;
    setEditNewPassword('');
    setViewAccount((prev) =>
      prev
        ? {
            ...prev,
            email: isSupabaseConfigured
              ? prev.email
              : editEmail.trim().toLowerCase(),
            memberPassword: updatedPassword,
            data: {
              ...prev.data,
              profile: {
                ...prev.data.profile,
                companyName: editCompanyName.trim(),
                name: editFullName.trim(),
                role: editJobTitle.trim(),
              },
            },
          }
        : null
    );
    setEditFeedback({
      type: 'success',
      message: res.message ?? 'Data akun berhasil diperbarui.',
    });
  };

  const handleSendMemberResetEmail = async (email: string) => {
    setEditFeedback(null);
    const res = await supabaseSendPasswordReset(email);
    if (!res.ok) {
      setEditFeedback({ type: 'error', message: res.error });
      return;
    }
    setEditFeedback({
      type: 'success',
      message: `Link reset kata sandi telah dikirim ke ${email}.`,
    });
  };

  const visibleAccounts = useMemo(
    () => (isAdmin ? allAccounts : [currentAccount]),
    [isAdmin, allAccounts, currentAccount]
  );

  const allRows = useMemo<ReportProjectRow[]>(() => {
    const rows: ReportProjectRow[] = [];
    for (const acc of visibleAccounts) {
      if (isAdmin && accountFilter !== 'all' && acc.id !== accountFilter) continue;
      for (const project of acc.data.incomingProjects) {
        rows.push({
          accountId: acc.id,
          ownerEmail: acc.email,
          ownerName: acc.data.profile.name,
          companyName: acc.data.profile.companyName,
          category: 'incoming',
          project,
        });
      }
      for (const project of acc.data.finishedProjects) {
        rows.push({
          accountId: acc.id,
          ownerEmail: acc.email,
          ownerName: acc.data.profile.name,
          companyName: acc.data.profile.companyName,
          category: 'finished',
          project,
        });
      }
    }

    const getIdTimestamp = (id: string): number => {
      const m = /^prj-(\d+)$/.exec(id.trim());
      return m ? Number(m[1]) : 0;
    };

    rows.sort((a, b) => {
      const tsDiff = getIdTimestamp(b.project.id) - getIdTimestamp(a.project.id);
      if (tsDiff !== 0) return tsDiff;
      const dateA = parseSurveyDateToUtcMs(a.project.surveyDate) ?? 0;
      const dateB = parseSurveyDateToUtcMs(b.project.surveyDate) ?? 0;
      return dateB - dateA;
    });

    return rows;
  }, [visibleAccounts, isAdmin, accountFilter]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allRows.filter((row) => {
      if (statusFilter === 'incoming' && row.category !== 'incoming') return false;
      if (statusFilter === 'finished' && row.category !== 'finished') return false;
      if (statusFilter === 'deal' && !row.project.isDeal) return false;
      if (!q) return true;
      const title = formatProjectTitle(row.project).toLowerCase();
      return (
        title.includes(q) ||
        row.project.clientName.toLowerCase().includes(q) ||
        row.project.location.toLowerCase().includes(q) ||
        (row.project.sales ?? '').toLowerCase().includes(q) ||
        row.project.notes.toLowerCase().includes(q) ||
        row.ownerName.toLowerCase().includes(q) ||
        row.ownerEmail.toLowerCase().includes(q)
      );
    });
  }, [allRows, statusFilter, searchQuery]);

  const stats = useMemo(() => {
    const total = allRows.length;
    const incoming = allRows.filter((r) => r.category === 'incoming').length;
    const finished = allRows.filter((r) => r.category === 'finished').length;
    const deal = allRows.filter((r) => Boolean(r.project.isDeal)).length;
    return { total, incoming, finished, deal };
  }, [allRows]);

  const handleExportCsv = () => {
    const headers = [
      ...(isAdmin ? ['Akun', 'Email'] : []),
      'Kategori',
      'Tanggal Survei',
      'Nama Proyek',
      'Sales',
      'Status / Progress',
      'Laporan Survei',
      'Gambar Kasar',
      'Revisi GK',
      'Proses Estimasi',
      'Revisi PE',
      'Selesai',
      'Deal',
      'Catatan',
    ];

    const lines = [headers.map(escapeCsvCell).join(',')];
    for (const row of filteredRows) {
      const acc = visibleAccounts.find((a) => a.id === row.accountId);
      const summary = computeProjectWorkflowSummary(
        row.project,
        todayWibDateKey,
        acc?.data.customHolidays ?? []
      );
      const cols = [
        ...(isAdmin ? [row.ownerName, row.ownerEmail] : []),
        row.category === 'finished' ? 'Proyek Selesai' : 'Proyek Masuk',
        row.project.surveyDate,
        formatProjectTitle(row.project),
        row.project.sales ?? '',
        row.category === 'finished' ? 'Selesai' : summary.statusText,
        row.project.laporanSurveiDate || '-',
        row.project.gambarKasar.checkedAt || '-',
        String(row.project.gambarKasar.revisions.length),
        row.project.prosesEstimasi.checkedAt || '-',
        String(row.project.prosesEstimasi.revisions.length),
        row.project.completedAt || '-',
        row.project.isDeal ? row.project.dealAt || 'DEAL' : '-',
        row.project.notes,
      ];
      lines.push(cols.map(escapeCsvCell).join(','));
    }

    triggerCsvDownload(lines, `laporan-lengkap-${todayWibDateKey}.csv`);
  };

  return (
    <div
      className="flex-1 min-h-0 flex flex-col bg-slate-50 dark:bg-slate-950 overflow-hidden"
      style={{ borderTop: '3px solid var(--theme-accent)' }}
    >
      {/* Top Header */}
      <header className="px-3 md:px-6 py-2.5 md:py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-2.5 shrink-0 print:hidden">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali ke Dashboard"
            className="h-8 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Kembali</span>
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-sm md:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
              LAPORAN LENGKAP
            </h1>
            <p className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
              {isAdmin
                ? 'Mode Admin'
                : `${currentAccount.data.profile.name} | ${currentAccount.data.profile.role}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowGraphic((prev) => !prev)}
            title={showGraphic ? 'Tampilkan Tabel' : 'Show in graphic'}
            className={`h-8 px-2.5 rounded-md border inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors ${
              showGraphic
                ? ''
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
            }`}
            style={
              showGraphic
                ? {
                    backgroundColor: 'var(--theme-accent)',
                    color: 'var(--theme-accent-contrast)',
                    borderColor: 'var(--theme-accent)',
                  }
                : undefined
            }
          >
            {showGraphic ? (
              <>
                <Table2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Show table</span>
              </>
            ) : (
              <>
                <PieChart className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Show in graphic</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            title="Unduh CSV"
            className="h-8 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            title="Cetak Laporan"
            className="h-8 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Cetak</span>
          </button>
          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Buka menu"
            title="Menu"
            className="h-8 w-8 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Menu className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Content */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 md:p-6 space-y-4">
        {/* Account Filter for Admin even in Graphic Mode */}
        {showGraphic && isAdmin && (
          <div className="flex items-center justify-end print:hidden">
            <select
              value={accountFilter}
              onChange={(e) => setAccountFilter(e.target.value)}
              aria-label="Filter akun"
              className="h-8 px-2.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            >
              <option value="all">Semua Akun</option>
              {allAccounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.data.profile.name} ({acc.email})
                </option>
              ))}
            </select>
          </div>
        )}

        {showGraphic ? (
          <ReportGraphicsView rows={allRows} todayWibDateKey={todayWibDateKey} />
        ) : (
          <>
            {/* KPI Summary Cards */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 md:gap-3">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Total Proyek
                </div>
                <div
                  className="font-mono-tabular text-2xl font-bold mt-0.5"
                  style={{ color: 'var(--theme-accent-text)' }}
                >
                  {stats.total}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Proyek Masuk
                </div>
                <div className="font-mono-tabular text-2xl font-bold mt-0.5 text-slate-900 dark:text-slate-100">
                  {stats.incoming}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Proyek Selesai
                </div>
                <div className="font-mono-tabular text-2xl font-bold mt-0.5 text-slate-900 dark:text-slate-100">
                  {stats.finished}
                </div>
              </div>
              <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  Proyek Deal
                </div>
                <div className="font-mono-tabular text-2xl font-bold mt-0.5 text-emerald-700 dark:text-emerald-300">
                  {stats.deal}
                </div>
              </div>
            </section>

            {/* Admin: Registered Accounts Overview */}
            {isAdmin && (
              <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
                  <Shield className="w-3.5 h-3.5" style={{ color: 'var(--theme-accent-text)' }} />
                  <h2 className="font-display text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                    Daftar Akun Terdaftar ({allAccounts.length})
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-50 dark:bg-slate-950/60 text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-2 px-3">Nama</th>
                        <th className="py-2 px-3">Jabatan</th>
                        <th className="py-2 px-3">Email</th>
                        <th className="py-2 px-3">Perusahaan</th>
                        <th className="py-2 px-3 text-center">Peran</th>
                        <th className="py-2 px-3 text-right">Masuk</th>
                        <th className="py-2 px-3 text-right">Selesai</th>
                        <th className="py-2 px-3 text-right print:hidden">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {allAccounts.map((acc) => (
                        <tr
                          key={acc.id}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                        >
                          <td className="py-2 px-3 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            {acc.data.profile.name}
                          </td>
                          <td className="py-2 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {acc.data.profile.role || '-'}
                          </td>
                          <td className="py-2 px-3 font-mono-tabular text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {acc.email}
                          </td>
                          <td className="py-2 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {acc.data.profile.companyName}
                          </td>
                          <td className="py-2 px-3 text-center whitespace-nowrap">
                            <span
                              className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold uppercase"
                              style={
                                acc.role === 'admin'
                                  ? {
                                      backgroundColor: 'var(--theme-accent-soft)',
                                      color: 'var(--theme-accent-text)',
                                    }
                                  : undefined
                              }
                            >
                              {acc.role === 'admin' ? 'Admin' : 'Anggota'}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right font-mono-tabular">
                            {acc.data.incomingProjects.length}
                          </td>
                          <td className="py-2 px-3 text-right font-mono-tabular">
                            {acc.data.finishedProjects.length}
                          </td>
                          <td className="py-2 px-3 text-right whitespace-nowrap print:hidden">
                            {acc.role === 'admin' ? (
                              <span className="text-[10px] text-slate-400">Dilindungi</span>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openViewAccountModal(acc)}
                                  title={`Lihat & ubah profil ${acc.email}`}
                                  aria-label={`Lihat profil ${acc.email}`}
                                  className="h-6 w-6 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center cursor-pointer"
                                >
                                  <Eye className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(acc)}
                                  title={`Hapus akun ${acc.email}`}
                                  aria-label={`Hapus akun ${acc.email}`}
                                  className="h-6 w-6 rounded border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-800 inline-flex items-center justify-center cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* Filters */}
            <section className="flex flex-wrap items-center gap-2 print:hidden">
              <div className="relative flex-1 min-w-[180px] max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari proyek, sales, klien..."
                  className="h-8 pl-8 pr-7 w-full text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Hapus pencarian"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 inline-flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1 flex-wrap">
                {(
                  [
                    ['all', 'Semua'],
                    ['incoming', 'Masuk'],
                    ['finished', 'Selesai'],
                    ['deal', 'Deal'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStatusFilter(key)}
                    className={`h-8 px-2.5 rounded-md border text-xs font-medium cursor-pointer transition-colors ${
                      statusFilter === key
                        ? ''
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                    style={
                      statusFilter === key
                        ? {
                            backgroundColor: 'var(--theme-accent)',
                            color: 'var(--theme-accent-contrast)',
                            borderColor: 'var(--theme-accent)',
                          }
                        : undefined
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>

              {isAdmin && (
                <select
                  value={accountFilter}
                  onChange={(e) => setAccountFilter(e.target.value)}
                  aria-label="Filter akun"
                  className="h-8 px-2.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  <option value="all">Semua Akun</option>
                  {allAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.data.profile.name} ({acc.email})
                    </option>
                  ))}
                </select>
              )}
            </section>

            {/* Full Projects Table */}
            <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              {filteredRows.length === 0 ? (
                <div className="py-12 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
                  Tidak ada data proyek yang cocok dengan filter saat ini.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-50 dark:bg-slate-950/60 text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        {isAdmin && <th className="py-2 px-3 whitespace-nowrap">Akun</th>}
                        <th className="py-2 px-3 whitespace-nowrap">Survei</th>
                        <th className="py-2 px-3">Nama Proyek</th>
                        <th className="py-2 px-3 whitespace-nowrap">Status</th>
                        <th className="py-2 px-3 whitespace-nowrap">Laporan Survei</th>
                        <th className="py-2 px-3 whitespace-nowrap">Gambar Kasar</th>
                        <th className="py-2 px-3 whitespace-nowrap">Proses Estimasi</th>
                        <th className="py-2 px-3 whitespace-nowrap">Selesai</th>
                        <th className="py-2 px-3 whitespace-nowrap">Deal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredRows.map((row) => {
                        const acc = visibleAccounts.find((a) => a.id === row.accountId);
                        const summary = computeProjectWorkflowSummary(
                          row.project,
                          todayWibDateKey,
                          acc?.data.customHolidays ?? []
                        );
                        const surveyParts = formatSurveyDateParts(row.project.surveyDate);
                        const isDeal = Boolean(row.project.isDeal);
                        return (
                          <tr
                            key={`${row.accountId}-${row.category}-${row.project.id}`}
                            className={
                              isDeal
                                ? 'bg-emerald-50/70 dark:bg-emerald-950/35'
                                : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/30'
                            }
                          >
                            {isAdmin && (
                              <td className="py-2 px-3 align-top whitespace-nowrap">
                                <div className="font-medium text-slate-900 dark:text-slate-100">
                                  {row.ownerName}
                                </div>
                                <div className="text-[10px] font-mono-tabular text-slate-400">
                                  {row.ownerEmail}
                                </div>
                              </td>
                            )}
                            <td className="py-2 px-3 align-top font-mono-tabular text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              {surveyParts.dateLine}
                            </td>
                            <td className="py-2 px-3 align-top min-w-[180px]">
                              <div
                                className="font-semibold leading-tight"
                                style={{ color: isDeal ? undefined : 'var(--theme-accent-text)' }}
                              >
                                {formatProjectTitle(row.project)}
                              </div>
                              {row.project.sales && (
                                <div className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400">
                                  ({row.project.sales})
                                </div>
                              )}
                              {row.project.notes && (
                                <div className="text-[10.5px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                                  {row.project.notes}
                                </div>
                              )}
                            </td>
                            <td className="py-2 px-3 align-top whitespace-nowrap">
                              {row.category === 'finished' ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                  <CheckCircle2 className="w-3 h-3" />
                                  Selesai
                                </span>
                              ) : (
                                <div>
                                  <div
                                    className={`text-[11px] font-semibold ${getToneTextClass(
                                      summary.deadlineTone
                                    )}`}
                                  >
                                    {summary.statusText}
                                  </div>
                                  <div
                                    className={`text-[10px] font-mono-tabular ${getToneTextClass(
                                      summary.deadlineTone
                                    )}`}
                                  >
                                    {summary.deadlineText}
                                  </div>
                                </div>
                              )}
                            </td>
                            <td className="py-2 px-3 align-top font-mono-tabular text-[10.5px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              {row.project.laporanSurveiDate || '-'}
                            </td>
                            <td className="py-2 px-3 align-top text-[10.5px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              <div>{row.project.gambarKasar.checkedAt || '-'}</div>
                              {row.project.gambarKasar.revisions.length > 0 && (
                                <div className="text-[10px] text-amber-600 dark:text-amber-400">
                                  {row.project.gambarKasar.revisions.length} revisi
                                </div>
                              )}
                            </td>
                            <td className="py-2 px-3 align-top text-[10.5px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              <div>{row.project.prosesEstimasi.checkedAt || '-'}</div>
                              {row.project.prosesEstimasi.revisions.length > 0 && (
                                <div className="text-[10px] text-amber-600 dark:text-amber-400">
                                  {row.project.prosesEstimasi.revisions.length} revisi
                                </div>
                              )}
                            </td>
                            <td className="py-2 px-3 align-top font-mono-tabular text-[10.5px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              {row.project.completedAt || '-'}
                            </td>
                            <td className="py-2 px-3 align-top whitespace-nowrap">
                              {isDeal ? (
                                <div className="space-y-0.5">
                                  <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9.5px] font-bold">
                                    DEAL
                                  </span>
                                  {row.project.dealAt && (
                                    <div className="font-mono-tabular text-[10px] text-emerald-700 dark:text-emerald-300">
                                      {row.project.dealAt}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <span className="text-slate-400">-</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {/* Admin View / Edit Member Account Modal */}
      {viewAccount && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Detail Akun ${viewAccount.data.profile.name}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3"
        >
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-4 space-y-4">
            <div className="flex items-start justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
              <div className="min-w-0">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 break-words">
                  Detail Akun {viewAccount.data.profile.name} -{' '}
                  {viewAccount.data.profile.role || '-'}
                </h3>
                <p className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 truncate">
                  {viewAccount.email}
                </p>
              </div>
              <button
                type="button"
                onClick={closeViewAccountModal}
                aria-label="Tutup"
                className="h-7 w-7 rounded-md border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Project Summary */}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-2">
                <div className="text-[9.5px] uppercase text-slate-500">Masuk</div>
                <div className="font-orbitron text-sm font-bold">
                  {viewAccount.data.incomingProjects.length}
                </div>
              </div>
              <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-2">
                <div className="text-[9.5px] uppercase text-slate-500">Selesai</div>
                <div className="font-orbitron text-sm font-bold">
                  {viewAccount.data.finishedProjects.length}
                </div>
              </div>
              <div className="rounded-md border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-2">
                <div className="text-[9.5px] uppercase text-emerald-700 dark:text-emerald-300">
                  Deal
                </div>
                <div className="font-orbitron text-sm font-bold text-emerald-600 dark:text-emerald-400">
                  {viewAccount.data.finishedProjects.filter((p) => p.isDeal).length}
                </div>
              </div>
            </div>

            {/* Member Password View */}
            {isSupabaseConfigured ? (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-3 py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Kata Sandi
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">
                    Dilindungi oleh Supabase Auth (terenkripsi).
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleSendMemberResetEmail(viewAccount.email)}
                  className="h-7 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[10.5px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  Kirim Reset
                </button>
              </div>
            ) : (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-3 py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Kata Sandi
                  </div>
                  <div className="font-mono-tabular text-xs font-semibold text-slate-900 dark:text-slate-100 mt-0.5 break-all">
                    {revealMemberPassword
                      ? viewAccount.memberPassword ??
                        '(Tidak tersedia untuk akun lama — atur ulang di bawah)'
                      : '******'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setRevealMemberPassword((v) => !v)}
                  aria-label={
                    revealMemberPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'
                  }
                  title={revealMemberPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                  className="h-7 w-7 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center cursor-pointer shrink-0"
                >
                  {revealMemberPassword ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            )}

            {/* Edit Account Form */}
            <form
              onSubmit={handleAdminSaveUser}
              className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-3"
            >
              <h4 className="font-display text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                Edit Akun
              </h4>

              <div>
                <label className="block text-[10.5px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                  Nama Perusahaan (Maks. 4 kata)
                </label>
                <input
                  type="text"
                  value={editCompanyName}
                  onChange={(e) => setEditCompanyName(e.target.value)}
                  className="h-8 w-full px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                />
                {isCompanyNameTooLong(editCompanyName) && (
                  <p className="text-[10.5px] font-medium text-red-600 dark:text-red-400 mt-0.5">
                    {COMPANY_NAME_TOO_LONG_WARNING}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10.5px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    required
                    value={editFullName}
                    onChange={(e) => setEditFullName(e.target.value)}
                    className="h-8 w-full px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                    Jabatan
                  </label>
                  <input
                    type="text"
                    value={editJobTitle}
                    onChange={(e) => setEditJobTitle(e.target.value)}
                    className="h-8 w-full px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10.5px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                  Email
                </label>
                <input
                  type="email"
                  required
                  disabled={isSupabaseConfigured}
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="h-8 w-full px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 disabled:opacity-60"
                />
              </div>

              {!isSupabaseConfigured && (
                <div>
                  <label className="block text-[10.5px] font-semibold text-slate-600 dark:text-slate-300 mb-0.5">
                    Kata Sandi Baru (Opsional)
                  </label>
                  <div className="relative">
                    <input
                      type={showEditPassword ? 'text' : 'password'}
                      value={editNewPassword}
                      onChange={(e) => setEditNewPassword(e.target.value)}
                      placeholder="Kosongkan jika tidak ingin mengubah"
                      className="h-8 w-full px-2.5 pr-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={() => setShowEditPassword((v) => !v)}
                      aria-label="Tampilkan kata sandi baru"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showEditPassword ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* Member Reminders List below Kata Sandi Baru */}
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  <Bell className="w-3 h-3" style={{ color: 'var(--theme-accent-text)' }} />
                  <span>
                    Daftar Pengingat ({viewAccount.data.reminders?.length ?? 0})
                  </span>
                </div>
                {!viewAccount.data.reminders || viewAccount.data.reminders.length === 0 ? (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Belum ada pengingat.
                  </p>
                ) : (
                  <ul className="space-y-1.5 max-h-36 overflow-y-auto pr-0.5">
                    {viewAccount.data.reminders.map((rem) => (
                      <li
                        key={rem.id}
                        className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-2.5 py-1.5 text-[11px]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-orbitron font-bold text-[10px] text-slate-700 dark:text-slate-200">
                            {rem.date} · {rem.time} WIB
                          </span>
                          <span
                            className={`text-[9.5px] font-semibold uppercase ${
                              rem.stopped
                                ? 'text-slate-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {rem.stopped ? 'Selesai' : 'Aktif'}
                          </span>
                        </div>
                        <div className="text-slate-800 dark:text-slate-100 mt-0.5 break-words">
                          {rem.event}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {editFeedback && (
                <div
                  className={`rounded-md px-2.5 py-1.5 text-[11px] font-medium ${
                    editFeedback.type === 'success'
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/60'
                      : 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/60'
                  }`}
                >
                  {editFeedback.message}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={closeViewAccountModal}
                  className="h-8 px-3 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  disabled={isCompanyNameTooLong(editCompanyName)}
                  className="h-8 px-3.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{
                    backgroundColor: 'var(--theme-accent)',
                    color: 'var(--theme-accent-contrast)',
                  }}
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Simpan Perubahan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Delete Non-Admin Account Modal (auto-exports CSV before delete) */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Hapus akun"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-4 space-y-3">
            <h3 className="font-display text-sm font-bold text-red-600 dark:text-red-400 text-center">
              HAPUS AKUN?
            </h3>
            <p className="text-xs text-slate-700 dark:text-slate-200 text-center">
              Akun <strong>{deleteTarget.email}</strong> dan seluruh proyeknya akan dihapus permanen. Data akun akan otomatis diunduh sebagai file <strong>CSV</strong> sebelum dihapus.
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="h-8 px-3 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  exportAccountDataAsCsv(deleteTarget, todayWibDateKey);
                  onDeleteAccount(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="h-8 px-4 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
