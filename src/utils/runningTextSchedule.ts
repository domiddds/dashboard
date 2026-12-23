export interface CustomHoliday {
  date: string; // YYYY-MM-DD
  name: string;
}

export interface DailyMessageSlot {
  key: string;
  label: string;
  defaultMessage: string;
  highlightToken?: 'sejam' | '2 jam' | 'menit';
  hasCountdown?: boolean;
}

export const DAILY_MESSAGE_SLOTS: DailyMessageSlot[] = [
  {
    key: 'mon-sat-off',
    label: 'Senin – Sabtu | 17.30 – 07.50 WIB',
    defaultMessage: 'Di luar jam kerja.',
  },
  {
    key: 'mon-sat-prep',
    label: 'Senin – Sabtu | 07.50 – 08.00 WIB',
    defaultMessage: 'Persiapan kerja. Cek pesan WhatsApp dan file di Synology!',
  },
  {
    key: 'mon-sat-0800',
    label: 'Senin – Sabtu | 08.00 – 09.00 WIB',
    defaultMessage: 'Yok, yok, Semangat, yok. Kerja belum <sejam>!',
    highlightToken: 'sejam',
  },
  {
    key: 'mon-sat-0900',
    label: 'Senin – Sabtu | 09.00 – 10.00 WIB',
    defaultMessage: 'Yok, yok, Semangat, yok. Kerja baru <sejam>!',
    highlightToken: 'sejam',
  },
  {
    key: 'mon-sat-1000',
    label: 'Senin – Kamis, Sabtu | 10.00 – 10.30 WIB',
    defaultMessage: 'Yok, yok, Semangat, yok. Kerja baru <2 jam>! Ngantuk ngopi!',
    highlightToken: '2 jam',
  },
  {
    key: 'mon-sat-1030',
    label: 'Senin – Kamis, Sabtu | 10.30 – 12.00 WIB',
    defaultMessage: 'Yok, yok, Semangat, yok. Sisa <{menit} menit> menuju jam makan siang!',
    highlightToken: 'menit',
    hasCountdown: true,
  },
  {
    key: 'mon-sat-1200',
    label: 'Senin – Kamis, Sabtu | 12.00 – 12.45 WIB',
    defaultMessage: 'Istirahat dulu. Sekarang jam makan siang!',
  },
  {
    key: 'fri-1000',
    label: 'Jumat | 10.00 – 11.30 WIB',
    defaultMessage: 'Yok, yok, Semangat, yok. Sisa <{menit} menit> menuju jam makan siang!',
    highlightToken: 'menit',
    hasCountdown: true,
  },
  {
    key: 'fri-1130',
    label: 'Jumat | 11.30 – 12.45 WIB',
    defaultMessage: 'Istirahat dulu. Sekarang jam makan siang!',
  },
  {
    key: 'mon-sat-1245',
    label: 'Senin – Sabtu | 12.45 – 13.00 WIB',
    defaultMessage: 'Jam istirahat sisa <{menit} menit>.',
    highlightToken: 'menit',
    hasCountdown: true,
  },
  {
    key: 'mon-fri-1300',
    label: 'Senin – Jumat | 13.00 – 14.00 WIB',
    defaultMessage: 'Yok, semangat, yok! Baru juga istirahat!',
  },
  {
    key: 'sat-1300',
    label: 'Sabtu | 13.00 – 13.30 WIB',
    defaultMessage: 'Yok, semangat, yok! Baru juga istirahat! <{menit} menit> lagi pulang',
    highlightToken: 'menit',
    hasCountdown: true,
  },
  {
    key: 'sat-1330',
    label: 'Sabtu | 13.30 – 14.00 WIB',
    defaultMessage: 'Cek synology dan update sebelum pulang!',
  },
  {
    key: 'mon-fri-1400',
    label: 'Senin – Jumat | 14.00 – 15.00 WIB',
    defaultMessage: 'Yok, semangat, yok! Belum ada <sejam> habis makan!',
    highlightToken: 'sejam',
  },
  {
    key: 'mon-fri-1500',
    label: 'Senin – Jumat | 15.00 – 15.30 WIB',
    defaultMessage: 'Yok, semangat, yok! Baru juga kerja <sejam> habis makan!',
    highlightToken: 'sejam',
  },
  {
    key: 'mon-fri-1530',
    label: 'Senin – Jumat | 15.30 – 17.00 WIB',
    defaultMessage: 'Yok, yok, Semangat, yok. <{menit} menit> lagi pulang!',
    highlightToken: 'menit',
    hasCountdown: true,
  },
  {
    key: 'mon-fri-1700',
    label: 'Senin – Jumat | 17.00 – 17.30 WIB',
    defaultMessage: 'Cek synology dan update sebelum pulang!',
  },
  {
    key: 'sunday',
    label: 'Minggu',
    defaultMessage: 'Hari ini libur. Selamat hari Minggu.',
  },
];

const SLOT_BY_KEY: Record<string, DailyMessageSlot> = Object.fromEntries(
  DAILY_MESSAGE_SLOTS.map((slot) => [slot.key, slot])
);

// Indonesian National Holidays (Hari Libur Nasional)
const FIXED_NATIONAL_HOLIDAYS: Record<string, string> = {
  '2026-01-01': 'Tahun Baru Masehi',
  '2026-01-16': 'Isra Mikraj Nabi Muhammad SAW',
  '2026-02-17': 'Tahun Baru Imlek',
  '2026-03-19': 'Raya Nyepi',
  '2026-03-21': 'Raya Idul Fitri',
  '2026-03-22': 'Raya Idul Fitri',
  '2026-04-03': 'Wafat Yesus Kristus',
  '2026-04-05': 'Paskah',
  '2026-05-01': 'Buruh Internasional',
  '2026-05-14': 'Kenaikan Yesus Kristus',
  '2026-05-27': 'Raya Idul Adha',
  '2026-05-31': 'Raya Waisak',
  '2026-06-01': 'Lahir Pancasila',
  '2026-06-16': 'Tahun Baru Islam',
  '2026-08-17': 'Kemerdekaan Republik Indonesia',
  '2026-08-25': 'Maulid Nabi Muhammad SAW',
  '2026-12-25': 'Natal',
  '2027-01-01': 'Tahun Baru Masehi',
  '2027-02-06': 'Tahun Baru Imlek',
  '2027-03-09': 'Raya Nyepi',
  '2027-03-10': 'Raya Idul Fitri',
  '2027-03-11': 'Raya Idul Fitri',
  '2027-03-26': 'Wafat Yesus Kristus',
  '2027-03-28': 'Paskah',
  '2027-05-01': 'Buruh Internasional',
  '2027-05-06': 'Kenaikan Yesus Kristus',
  '2027-05-17': 'Raya Idul Adha',
  '2027-05-20': 'Raya Waisak',
  '2027-06-01': 'Lahir Pancasila',
  '2027-08-17': 'Kemerdekaan Republik Indonesia',
  '2027-12-25': 'Natal',
};

const RECURRING_MONTH_DAY_HOLIDAYS: Record<string, string> = {
  '01-01': 'Tahun Baru Masehi',
  '05-01': 'Buruh Internasional',
  '06-01': 'Lahir Pancasila',
  '08-17': 'Kemerdekaan Republik Indonesia',
  '12-25': 'Natal',
};

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export interface WibTimeParts {
  year: string;
  month: string;
  day: string;
  dateKey: string; // YYYY-MM-DD
  monthDayKey: string; // MM-DD
  weekday: number; // 0 = Minggu, 1 = Senin, ..., 5 = Jumat, 6 = Sabtu
  hour: number;
  minute: number;
  totalMinutes: number;
}

export function getWibTimeParts(now: Date = new Date()): WibTimeParts {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const lookup: Record<string, string> = {};
  for (const part of parts) {
    lookup[part.type] = part.value;
  }

  const year = lookup.year ?? '2026';
  const month = lookup.month ?? '01';
  const day = lookup.day ?? '01';
  const rawHour = Number(lookup.hour ?? '0');
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(lookup.minute ?? '0');
  const weekday = WEEKDAY_MAP[lookup.weekday ?? 'Mon'] ?? 1;

  return {
    year,
    month,
    day,
    dateKey: `${year}-${month}-${day}`,
    monthDayKey: `${month}-${day}`,
    weekday,
    hour,
    minute,
    totalMinutes: hour * 60 + minute,
  };
}

export function formatCurrentWibTimestamp(now: Date = new Date()): string {
  const wib = getWibTimeParts(now);
  const hh = String(wib.hour).padStart(2, '0');
  const mm = String(wib.minute).padStart(2, '0');
  return `${wib.day}/${wib.month}/${wib.year} ${hh}:${mm} WIB`;
}

export function mergeCustomHolidays(
  primary: CustomHoliday[] = [],
  secondary: CustomHoliday[] = []
): CustomHoliday[] {
  const seen = new Set<string>();
  const result: CustomHoliday[] = [];
  for (const h of [...primary, ...secondary]) {
    const date = (h?.date ?? '').trim();
    const name = (h?.name ?? '').trim();
    if (!date || !name) continue;
    const key = `${date}|${name.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ date, name });
  }
  return result;
}

export function isIndonesianHoliday(
  dateKey: string,
  customHolidays: CustomHoliday[] = []
): boolean {
  const monthDayKey = dateKey.slice(5); // MM-DD from YYYY-MM-DD
  return Boolean(
    customHolidays.some((h) => h.date === dateKey) ||
      FIXED_NATIONAL_HOLIDAYS[dateKey] ||
      RECURRING_MONTH_DAY_HOLIDAYS[monthDayKey]
  );
}

export interface RunningTextSegment {
  text: string;
  highlight?: boolean;
}

function buildSegmentsWithHighlight(
  template: string,
  highlightPhrase?: string
): RunningTextSegment[] {
  if (!highlightPhrase) {
    return [{ text: template }];
  }
  const lowerTemplate = template.toLowerCase();
  const lowerPhrase = highlightPhrase.toLowerCase();
  const idx = lowerTemplate.indexOf(lowerPhrase);
  if (idx === -1) {
    return [{ text: template }];
  }

  const before = template.slice(0, idx);
  const match = template.slice(idx, idx + highlightPhrase.length);
  const after = template.slice(idx + highlightPhrase.length);
  const segments: RunningTextSegment[] = [];
  if (before) segments.push({ text: before });
  segments.push({ text: match, highlight: true });
  if (after) segments.push({ text: after });
  return segments;
}

/**
 * Splits any text containing <...> tokens into plain and theme-highlighted segments.
 * Strips the < and > delimiters from rendered output.
 */
export function parseAngleBracketHighlights(text: string): RunningTextSegment[] {
  if (!text) return [];
  const regex = /<([^<>]+)>/g;
  const segments: RunningTextSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ text: text.slice(lastIndex, match.index) });
    }
    const inner = match[1];
    if (inner) {
      segments.push({ text: inner, highlight: true });
    }
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex) });
  }

  return segments.length > 0 ? segments : [{ text }];
}

function resolveSlotSegments(
  slotKey: string,
  dailyMessages?: Record<string, string>,
  minsLeft?: number
): RunningTextSegment[] {
  const slot = SLOT_BY_KEY[slotKey];
  const rawCustom = dailyMessages?.[slotKey]?.trim();
  const template = rawCustom || slot?.defaultMessage || '';

  const rendered =
    slot?.hasCountdown && typeof minsLeft === 'number'
      ? template.replace(/\{menit\}/gi, String(Math.max(0, minsLeft)))
      : template;

  // Prefer custom <...> angle-bracket tags whenever present in the message
  if (/<[^<>]+>/.test(rendered)) {
    return parseAngleBracketHighlights(rendered);
  }

  // Fallback for legacy saved messages without angle-bracket tags
  if (slot?.hasCountdown && typeof minsLeft === 'number') {
    return buildSegmentsWithHighlight(rendered, `${Math.max(0, minsLeft)} menit`);
  }
  if (slot?.highlightToken === 'sejam') {
    return buildSegmentsWithHighlight(rendered, 'sejam');
  }
  if (slot?.highlightToken === '2 jam') {
    return buildSegmentsWithHighlight(rendered, '2 jam');
  }

  return [{ text: rendered }];
}

export function getScheduledRunningTextSegments(
  now: Date = new Date(),
  customHolidays: CustomHoliday[] = [],
  dailyMessages?: Record<string, string>
): RunningTextSegment[] {
  const wib = getWibTimeParts(now);

  // Listed custom holidays (Admin + member) and national holiday all display together
  const customMatches = customHolidays
    .filter((h) => h.date === wib.dateKey && h.name.trim())
    .map((h) => h.name.trim());
  const uniqueCustomNames = Array.from(
    new Map(customMatches.map((n) => [n.toLowerCase(), n])).values()
  );

  const nationalName =
    FIXED_NATIONAL_HOLIDAYS[wib.dateKey] ||
    RECURRING_MONTH_DAY_HOLIDAYS[wib.monthDayKey];

  const allHolidayNames = [...uniqueCustomNames];
  if (
    nationalName &&
    !allHolidayNames.some((n) => n.toLowerCase() === nationalName.toLowerCase())
  ) {
    allHolidayNames.push(nationalName);
  }

  if (allHolidayNames.length > 0) {
    const joined =
      allHolidayNames.length === 1
        ? allHolidayNames[0]
        : `${allHolidayNames.slice(0, -1).join(', ')} & ${
            allHolidayNames[allHolidayNames.length - 1]
          }`;
    const hasHariPrefix = /^hari\s+/i.test(allHolidayNames[0]);
    return [
      { text: hasHariPrefix ? 'Hari ini libur. Selamat ' : 'Hari ini libur. Selamat Hari ' },
      { text: joined, highlight: true },
      { text: '.' },
    ];
  }

  // Sunday
  if (wib.weekday === 0) {
    return resolveSlotSegments('sunday', dailyMessages);
  }

  const t = wib.totalMinutes;
  const isFriday = wib.weekday === 5;
  const isSaturday = wib.weekday === 6;

  // Outside working hours: 17:30 - 07:50 (Mon-Sat)
  if (t >= 17 * 60 + 30 || t < 7 * 60 + 50) {
    return resolveSlotSegments('mon-sat-off', dailyMessages);
  }

  // 07:50 - 08:00 (Mon-Sat)
  if (t < 8 * 60) {
    return resolveSlotSegments('mon-sat-prep', dailyMessages);
  }

  // 08:00 - 09:00 (Mon-Sat)
  if (t < 9 * 60) {
    return resolveSlotSegments('mon-sat-0800', dailyMessages);
  }

  // 09:00 - 10:00 (Mon-Sat)
  if (t < 10 * 60) {
    return resolveSlotSegments('mon-sat-0900', dailyMessages);
  }

  // Morning 10:00 - 12:45
  if (isFriday) {
    if (t < 11 * 60 + 30) {
      return resolveSlotSegments('fri-1000', dailyMessages, 11 * 60 + 30 - t);
    }
    if (t < 12 * 60 + 45) {
      return resolveSlotSegments('fri-1130', dailyMessages);
    }
  } else {
    if (t < 10 * 60 + 30) {
      return resolveSlotSegments('mon-sat-1000', dailyMessages);
    }
    if (t < 12 * 60) {
      return resolveSlotSegments('mon-sat-1030', dailyMessages, 12 * 60 - t);
    }
    if (t < 12 * 60 + 45) {
      return resolveSlotSegments('mon-sat-1200', dailyMessages);
    }
  }

  // 12:45 - 13:00 (Mon-Sat)
  if (t < 13 * 60) {
    return resolveSlotSegments('mon-sat-1245', dailyMessages, 13 * 60 - t);
  }

  // Saturday afternoon
  if (isSaturday) {
    if (t < 13 * 60 + 30) {
      return resolveSlotSegments('sat-1300', dailyMessages, 13 * 60 + 30 - t);
    }
    if (t < 14 * 60) {
      return resolveSlotSegments('sat-1330', dailyMessages);
    }
    return resolveSlotSegments('mon-sat-off', dailyMessages);
  }

  // Mon - Fri afternoon
  if (t < 14 * 60) {
    return resolveSlotSegments('mon-fri-1300', dailyMessages);
  }
  if (t < 15 * 60) {
    return resolveSlotSegments('mon-fri-1400', dailyMessages);
  }
  if (t < 15 * 60 + 30) {
    return resolveSlotSegments('mon-fri-1500', dailyMessages);
  }
  if (t < 17 * 60) {
    return resolveSlotSegments('mon-fri-1530', dailyMessages, 17 * 60 - t);
  }
  return resolveSlotSegments('mon-fri-1700', dailyMessages);
}

export function getScheduledRunningText(
  now: Date = new Date(),
  customHolidays: CustomHoliday[] = [],
  dailyMessages?: Record<string, string>
): string {
  return getScheduledRunningTextSegments(now, customHolidays, dailyMessages)
    .map((segment) => segment.text)
    .join('');
}
