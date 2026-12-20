import type { ProjectItem } from '../data/reservedData';
import { isIndonesianHoliday, type CustomHoliday } from './runningTextSchedule';

export type DeadlineTone = 'green' | 'yellow' | 'red' | 'done' | 'neutral';

export interface ProjectWorkflowSummary {
  statusText: string;
  deadlineText: string;
  deadlineTone: DeadlineTone;
  warningText: string;
  isLaporanValid: boolean;
  isLaporanSameAsSurvey: boolean;
  isGambarKasarDone: boolean;
  isProsesEstimasiDone: boolean;
  showProsesEstimasi: boolean;
  projectRemaining: number | null;
  effectiveRemaining: number | null;
  isRevisedOutsideDeadline: boolean;
  gambarKasarDeadlineText: string;
  gambarKasarTone: DeadlineTone;
  prosesEstimasiDeadlineText: string;
  prosesEstimasiTone: DeadlineTone;
}

const MS_PER_DAY = 86_400_000;

export function parseSurveyDateToUtcMs(dateStr: string): number | null {
  return parseDdMmYyyyToUtcMs(dateStr);
}

export function getDaysSinceSurvey(
  surveyDate: string,
  todayWibDateKey: string
): number | null {
  const startMs = parseDdMmYyyyToUtcMs(surveyDate);
  const endMs = parseDateKeyToUtcMs(todayWibDateKey);
  if (startMs === null || endMs === null) return null;
  return Math.max(0, Math.round((endMs - startMs) / MS_PER_DAY));
}

function parseDdMmYyyyToUtcMs(dateStr: string): number | null {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(dateStr.trim());
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return Date.UTC(year, month - 1, day);
}

function parseDateKeyToUtcMs(dateKey: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return Date.UTC(year, month - 1, day);
}

function utcMsToDateKey(utcMs: number): string {
  const d = new Date(utcMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Counts working days strictly after `startDdMmYyyy` up to `endDateKey` (inclusive),
 * excluding Sundays (weekday 0) and Indonesian National/Custom Holidays.
 * Example: if start is Saturday and end is Tuesday (no holiday on Mon/Tue),
 * Sunday is skipped -> Monday (1), Tuesday (2) -> returns 2.
 */
export function countWorkingDaysAfter(
  startDdMmYyyy: string,
  endDateKey: string,
  customHolidays: CustomHoliday[] = []
): number | null {
  const startMs = parseDdMmYyyyToUtcMs(startDdMmYyyy);
  const endMs = parseDateKeyToUtcMs(endDateKey);
  if (startMs === null || endMs === null) return null;
  if (endMs <= startMs) return 0;

  let workingDays = 0;
  for (let cursor = startMs + MS_PER_DAY; cursor <= endMs; cursor += MS_PER_DAY) {
    const weekday = new Date(cursor).getUTCDay();
    if (weekday === 0) continue; // Skip Sunday
    const key = utcMsToDateKey(cursor);
    if (isIndonesianHoliday(key, customHolidays)) continue; // Skip Holiday
    workingDays += 1;
  }

  return workingDays;
}

export function countWorkingDaysAfterDateKey(
  startDateKey: string,
  endDateKey: string,
  customHolidays: CustomHoliday[] = []
): number | null {
  const startMs = parseDateKeyToUtcMs(startDateKey);
  const endMs = parseDateKeyToUtcMs(endDateKey);
  if (startMs === null || endMs === null) return null;
  if (endMs <= startMs) return 0;

  let workingDays = 0;
  for (let cursor = startMs + MS_PER_DAY; cursor <= endMs; cursor += MS_PER_DAY) {
    const weekday = new Date(cursor).getUTCDay();
    if (weekday === 0) continue; // Skip Sunday
    const key = utcMsToDateKey(cursor);
    if (isIndonesianHoliday(key, customHolidays)) continue; // Skip Holiday
    workingDays += 1;
  }

  return workingDays;
}

function formatRemainingDays(remaining: number): string {
  if (remaining < 0) {
    return `Telat ${Math.abs(remaining)} hari`;
  }
  return `${remaining} hari lagi`;
}

export function getToneTextClass(tone: DeadlineTone): string {
  switch (tone) {
    case 'green':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'yellow':
      return 'text-yellow-700 dark:text-yellow-400';
    case 'red':
      return 'text-red-600 dark:text-red-400';
    case 'done':
      return 'text-emerald-700 dark:text-emerald-400';
    default:
      return 'text-slate-600 dark:text-slate-300';
  }
}

export function computeProjectWorkflowSummary(
  project: ProjectItem,
  todayWibDateKey: string,
  customHolidays: CustomHoliday[] = []
): ProjectWorkflowSummary {
  const isLaporanValid = Boolean(project.laporanSurveiDate);
  const isLaporanSameAsSurvey = false;

  const gkRevs = project.gambarKasar.revisions;
  const gkLatestChecked =
    gkRevs.length > 0
      ? Boolean(gkRevs[gkRevs.length - 1]?.checked)
      : project.gambarKasar.checked;
  const isGambarKasarDone =
    isLaporanValid && gkLatestChecked && project.gambarKasar.synologyUploaded;

  const peRevs = project.prosesEstimasi.revisions;
  const peLatestChecked =
    peRevs.length > 0
      ? Boolean(peRevs[peRevs.length - 1]?.checked)
      : project.prosesEstimasi.checked;
  const isProsesEstimasiDone =
    isGambarKasarDone && peLatestChecked && project.prosesEstimasi.synologyUploaded;
  const hasPeProgress =
    project.prosesEstimasi.checked ||
    peRevs.length > 0 ||
    project.prosesEstimasi.synologyUploaded;
  const showProsesEstimasi = isGambarKasarDone || hasPeProgress;

  // Parent project deadline: 5 working days after Tanggal Survei
  const surveyElapsed = countWorkingDaysAfter(
    project.surveyDate,
    todayWibDateKey,
    customHolidays
  );
  const projectRemaining = surveyElapsed !== null ? 5 - surveyElapsed : null;

  // Revised deadline: 1 working day after the last REVISI button clicked
  const hasAnyRevisions = gkRevs.length > 0 || peRevs.length > 0;
  const revElapsed =
    hasAnyRevisions && project.lastRevisedDateKey
      ? countWorkingDaysAfterDateKey(
          project.lastRevisedDateKey,
          todayWibDateKey,
          customHolidays
        )
      : null;
  const revisedRemaining = revElapsed !== null ? 1 - revElapsed : null;
  const isRevisedOutsideDeadline =
    revisedRemaining !== null &&
    (projectRemaining === null || revisedRemaining > projectRemaining);
  const effectiveRemaining = isRevisedOutsideDeadline
    ? revisedRemaining
    : projectRemaining;

  const baseDeadlineText =
    projectRemaining !== null ? formatRemainingDays(projectRemaining) : '-';

  // Gambar Kasar deadline: 2 working days after Laporan Survei (minus Sunday or Holiday)
  const gkElapsed = isLaporanValid
    ? countWorkingDaysAfter(project.laporanSurveiDate, todayWibDateKey, customHolidays)
    : null;
  const gkRemaining = gkElapsed !== null ? 2 - gkElapsed : null;
  const gambarKasarDeadlineText =
    gkRemaining !== null ? formatRemainingDays(gkRemaining) : '-';

  let gambarKasarTone: DeadlineTone = 'neutral';
  if (project.gambarKasar.synologyUploaded && gkLatestChecked) {
    gambarKasarTone = 'done';
  } else if (gkElapsed !== null) {
    if (gkElapsed >= 3) {
      gambarKasarTone = 'red';
    } else if (gkElapsed === 2) {
      gambarKasarTone = 'yellow';
    } else {
      gambarKasarTone = 'green';
    }
  }

  // Proses Estimasi deadline: 5 working days after Laporan Survei (minus Sunday or Holiday)
  const peElapsed = gkElapsed;
  const peRemaining = peElapsed !== null ? 5 - peElapsed : null;
  const prosesEstimasiDeadlineText =
    peRemaining !== null ? formatRemainingDays(peRemaining) : '-';

  let prosesEstimasiTone: DeadlineTone = 'neutral';
  if (project.prosesEstimasi.synologyUploaded && peLatestChecked) {
    prosesEstimasiTone = 'done';
  } else if (peElapsed !== null) {
    if (peElapsed >= 6) {
      prosesEstimasiTone = 'red';
    } else if (peElapsed === 5) {
      prosesEstimasiTone = 'yellow';
    } else {
      prosesEstimasiTone = 'green';
    }
  }

  // Status & Warning computation for parent row
  if (!isLaporanValid) {
    const tone: DeadlineTone =
      projectRemaining === null
        ? 'neutral'
        : projectRemaining < 0
        ? 'red'
        : projectRemaining === 0
        ? 'yellow'
        : 'green';
    return {
      statusText: 'Survey',
      deadlineText: baseDeadlineText,
      deadlineTone: tone,
      warningText: '',
      isLaporanValid,
      isLaporanSameAsSurvey,
      isGambarKasarDone,
      isProsesEstimasiDone,
      showProsesEstimasi,
      projectRemaining,
      effectiveRemaining,
      isRevisedOutsideDeadline,
      gambarKasarDeadlineText,
      gambarKasarTone,
      prosesEstimasiDeadlineText,
      prosesEstimasiTone,
    };
  }

  if (!isGambarKasarDone) {
    // If PROSES ESTIMASI has already been checked once and GAMBAR KASAR was revised,
    // keep status as "Revisi RAB" while keeping PROSES ESTIMASI visible.
    if (hasPeProgress) {
      let tone: DeadlineTone = 'green';
      let warningText = '';
      if (!project.prosesEstimasi.synologyUploaded && peElapsed !== null) {
        if (peElapsed >= 6) {
          tone = 'red';
          warningText = 'Telat! Kerjakan sekarang!';
        } else if (peElapsed === 5) {
          tone = 'yellow';
          warningText = 'Estimasi ditunggu hari ini';
        }
      }
      return {
        statusText: 'Revisi RAB',
        deadlineText: baseDeadlineText,
        deadlineTone: tone,
        warningText,
        isLaporanValid,
        isLaporanSameAsSurvey,
        isGambarKasarDone,
        isProsesEstimasiDone,
        showProsesEstimasi,
        projectRemaining,
        effectiveRemaining,
        isRevisedOutsideDeadline,
        gambarKasarDeadlineText,
        gambarKasarTone,
        prosesEstimasiDeadlineText,
        prosesEstimasiTone,
      };
    }

    if (!project.gambarKasar.synologyUploaded && gkElapsed !== null) {
      if (gkElapsed >= 3) {
        return {
          statusText: 'Drafting Telat',
          deadlineText: baseDeadlineText,
          deadlineTone: 'red',
          warningText: 'Telat! Kerjakan sekarang!',
          isLaporanValid,
          isLaporanSameAsSurvey,
          isGambarKasarDone,
          isProsesEstimasiDone,
          showProsesEstimasi,
          projectRemaining,
          effectiveRemaining,
          isRevisedOutsideDeadline,
          gambarKasarDeadlineText,
          gambarKasarTone,
          prosesEstimasiDeadlineText,
          prosesEstimasiTone,
        };
      }
      if (gkElapsed === 2) {
        return {
          statusText: 'Drafting',
          deadlineText: baseDeadlineText,
          deadlineTone: 'yellow',
          warningText: 'Gambar ditunggu hari ini',
          isLaporanValid,
          isLaporanSameAsSurvey,
          isGambarKasarDone,
          isProsesEstimasiDone,
          showProsesEstimasi,
          projectRemaining,
          effectiveRemaining,
          isRevisedOutsideDeadline,
          gambarKasarDeadlineText,
          gambarKasarTone,
          prosesEstimasiDeadlineText,
          prosesEstimasiTone,
        };
      }
    }

    return {
      statusText: gkRevs.length > 0 ? 'Revisi Drafting' : 'Drafting',
      deadlineText: baseDeadlineText,
      deadlineTone: 'green',
      warningText: '',
      isLaporanValid,
      isLaporanSameAsSurvey,
      isGambarKasarDone,
      isProsesEstimasiDone,
      showProsesEstimasi,
      projectRemaining,
      effectiveRemaining,
      isRevisedOutsideDeadline,
      gambarKasarDeadlineText,
      gambarKasarTone,
      prosesEstimasiDeadlineText,
      prosesEstimasiTone,
    };
  }

  if (!isProsesEstimasiDone) {
    if (!project.prosesEstimasi.synologyUploaded && peElapsed !== null) {
      if (peElapsed >= 6) {
        return {
          statusText: 'Estimasi Telat',
          deadlineText: baseDeadlineText,
          deadlineTone: 'red',
          warningText: 'Telat! Kerjakan sekarang!',
          isLaporanValid,
          isLaporanSameAsSurvey,
          isGambarKasarDone,
          isProsesEstimasiDone,
          showProsesEstimasi,
          projectRemaining,
          effectiveRemaining,
          isRevisedOutsideDeadline,
          gambarKasarDeadlineText,
          gambarKasarTone,
          prosesEstimasiDeadlineText,
          prosesEstimasiTone,
        };
      }
      if (peElapsed === 5) {
        return {
          statusText: 'Estimasi',
          deadlineText: baseDeadlineText,
          deadlineTone: 'yellow',
          warningText: 'Estimasi ditunggu hari ini',
          isLaporanValid,
          isLaporanSameAsSurvey,
          isGambarKasarDone,
          isProsesEstimasiDone,
          showProsesEstimasi,
          projectRemaining,
          effectiveRemaining,
          isRevisedOutsideDeadline,
          gambarKasarDeadlineText,
          gambarKasarTone,
          prosesEstimasiDeadlineText,
          prosesEstimasiTone,
        };
      }
    }

    return {
      statusText: peRevs.length > 0 ? 'Revisi RAB' : 'Estimasi',
      deadlineText: baseDeadlineText,
      deadlineTone: 'green',
      warningText: '',
      isLaporanValid,
      isLaporanSameAsSurvey,
      isGambarKasarDone,
      isProsesEstimasiDone,
      showProsesEstimasi,
      projectRemaining,
      effectiveRemaining,
      isRevisedOutsideDeadline,
      gambarKasarDeadlineText,
      gambarKasarTone,
      prosesEstimasiDeadlineText,
      prosesEstimasiTone,
    };
  }

  return {
    statusText: 'Selesai',
    deadlineText: baseDeadlineText,
    deadlineTone: 'done',
    warningText: '',
    isLaporanValid,
    isLaporanSameAsSurvey,
    isGambarKasarDone,
    isProsesEstimasiDone,
    showProsesEstimasi,
    projectRemaining,
    effectiveRemaining,
    isRevisedOutsideDeadline,
    gambarKasarDeadlineText,
    gambarKasarTone,
    prosesEstimasiDeadlineText,
    prosesEstimasiTone,
  };
}
