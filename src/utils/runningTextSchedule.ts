export interface CustomHoliday {
  date: string; // YYYY-MM-DD
  name: string;
}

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

function formatHolidayEventName(rawName: string): string {
  const trimmed = rawName.trim();
  return trimmed.replace(/^hari\s+/i, '');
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

export function getScheduledRunningTextSegments(
  now: Date = new Date(),
  customHolidays: CustomHoliday[] = []
): RunningTextSegment[] {
  const wib = getWibTimeParts(now);

  // 6) Sunday or National Red Day (holiday)
  const customMatch = customHolidays.find((h) => h.date === wib.dateKey);
  const nationalMatch =
    customMatch?.name ||
    FIXED_NATIONAL_HOLIDAYS[wib.dateKey] ||
    RECURRING_MONTH_DAY_HOLIDAYS[wib.monthDayKey];

  if (nationalMatch) {
    const eventName = formatHolidayEventName(nationalMatch);
    return [{ text: `Hari ini libur. Silakan beristirahat. Selamat Hari ${eventName}.` }];
  }

  if (wib.weekday === 0) {
    return [{ text: 'Hari ini libur. Silakan beristirahat. Selamat Hari Minggu.' }];
  }

  const isFriday = wib.weekday === 5;
  const t = wib.totalMinutes;

  // Lunch break start in minutes: 11:30 for Jumat (690), 12:00 for Mon-Thu & Sat (720)
  const lunchStart = isFriday ? 11 * 60 + 30 : 12 * 60;
  const lunchEnd = 13 * 60; // 13:00

  // 1) Mon, Tue, Wed, Thu, Sat before 12:00 WIB
  // 2) Fri before 11:30 WIB
  if (t < lunchStart) {
    const minsLeft = lunchStart - t;

    if (minsLeft <= 90) {
      return [
        { text: 'Semangat, sekarang sudah ' },
        { text: `${minsLeft} menit`, highlight: true },
        { text: ' menuju jam makan siang! Cek lagi kerjaanmu!' },
      ];
    }

    if (minsLeft <= 120) {
      const h = Math.floor(minsLeft / 60);
      const m = minsLeft % 60;
      return [
        { text: 'Semangat! Masih ada ' },
        { text: `${h} jam ${m} menit`, highlight: true },
        { text: ' menuju jam makan siang! Tidak usah terburu-buru!' },
      ];
    }

    if (isFriday ? minsLeft <= 150 : minsLeft <= 180) {
      return [{ text: 'Wah, baru kerja sejam lebih jangan ngantuk dulu!' }];
    }

    return [{ text: 'Yok! Jangan ngantuk! Masih jam 8 pagi!' }];
  }

  // 3) & 4) Lunch break: 12:00–13:00 (Mon-Thu, Sat) or 11:30–13:00 (Jumat)
  if (t >= lunchStart && t < lunchEnd) {
    return [{ text: 'JAM MAKAN SIANG. Istirahat dulu!' }];
  }

  // 5) Afternoon schedule (Mon-Sat):
  // 13:00 to 14:00
  if (t >= 13 * 60 && t < 14 * 60) {
    return [{ text: 'Yok, semangat! Baru pun makan!' }];
  }

  // 14:00 to 15:30
  if (t >= 14 * 60 && t < 15 * 60 + 30) {
    return [{ text: 'Yok, yok, baru sejaman habis makan siang! Ngopi kalau ngantuk!' }];
  }

  // 15:30 to 17:00
  if (t >= 15 * 60 + 30 && t < 17 * 60) {
    const minsToHome = 17 * 60 - t;
    return [
      { text: 'Semangat! ' },
      { text: `${minsToHome} menit`, highlight: true },
      { text: ' lagi pulang! Cek lagi kerjaannya. Upload ke Synology!' },
    ];
  }

  // After 17:00 WIB
  return [
    {
      text: 'Jam kerja hari ini sudah selesai. Jangan lupa cek kerjaan dan upload ke Synology sebelum pulang!',
    },
  ];
}

export function getScheduledRunningText(
  now: Date = new Date(),
  customHolidays: CustomHoliday[] = []
): string {
  return getScheduledRunningTextSegments(now, customHolidays)
    .map((segment) => segment.text)
    .join('');
}
