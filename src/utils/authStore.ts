import {
  createEmptyWorkflowStage,
  DEFAULT_RESERVED_DATA,
  SYNOLOGY_DRIVE_URL,
  type DashboardReservedData,
  type ProjectItem,
} from '../data/reservedData';

export type AccountRole = 'admin' | 'user';

export interface UserAccount {
  id: string;
  email: string;
  passwordSalt: string;
  passwordHash: string;
  memberPassword?: string; // Stored only for non-admin accounts so local Admin can toggle Eye icon
  role: AccountRole;
  createdAt: string;
  data: DashboardReservedData;
}

export interface SafeUserAccount {
  id: string;
  email: string;
  role: AccountRole;
  memberPassword?: string;
  createdAt: string;
  data: DashboardReservedData;
}

const AUTH_STORAGE_KEY = 'wf_dashboard_accounts_v1';
const SESSION_STORAGE_KEY = 'wf_dashboard_session_v1';
const LEGACY_RESERVED_KEY = 'wf_dashboard_reserved_data_v1';

const LEGACY_ADMIN_EMAIL = 'd4stkr@d4s.com';
export const ADMIN_EMAIL = 'd4swork@gmail.com';
const ADMIN_SALT = 'wf-admin-v2-f8ebe5b779cb';
const ADMIN_SEEDED_HASH = 'd1dd640f3c88a737405290b626f36e8e6aa47539ed65fc200b3b5199bef0547f';

/**
 * Pure-JS SHA-256 (returns hex) so password hashing works synchronously in all browser contexts.
 */
function sha256Hex(message: string): string {
  const bytes = new TextEncoder().encode(message);
  const k = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  const bitLen = bytes.length * 8;
  const padLen = ((bytes.length + 9 + 63) & ~63);
  const padded = new Uint8Array(padLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(padLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + k[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((val) => val.toString(16).padStart(8, '0'))
    .join('');
}

function hashPassword(password: string, salt: string): string {
  return sha256Hex(`${salt}:${password}`);
}

function generateSalt(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint8Array(12);
    crypto.getRandomValues(arr);
    return Array.from(arr)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`;
}

// Precomputed salted SHA-256 hash for the seeded early-version admin account
const COMPUTED_ADMIN_HASH = ADMIN_SEEDED_HASH;

type LegacyProjectItem = Partial<ProjectItem> & {
  name?: string;
  clientOrUnit?: string;
};

export function normalizeProject(raw: LegacyProjectItem, index: number): ProjectItem {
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
    dealAt: raw.dealAt,
    lastRevisedDateKey: raw.lastRevisedDateKey,
  };
}

export function normalizeReservedData(raw: unknown): DashboardReservedData {
  if (!raw || typeof raw !== 'object') return DEFAULT_RESERVED_DATA;
  const parsed = raw as Partial<DashboardReservedData> & {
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
      themeColor:
        typeof parsed.profile?.themeColor === 'string' && parsed.profile.themeColor.trim()
          ? parsed.profile.themeColor.trim()
          : undefined,
      loginLogoUrl:
        typeof parsed.profile?.loginLogoUrl === 'string'
          ? parsed.profile.loginLogoUrl
          : undefined,
      ringtoneUrl:
        typeof parsed.profile?.ringtoneUrl === 'string'
          ? parsed.profile.ringtoneUrl
          : undefined,
      ringtoneName:
        typeof parsed.profile?.ringtoneName === 'string'
          ? parsed.profile.ringtoneName
          : undefined,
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
    dailyMessages:
      parsed.dailyMessages && typeof parsed.dailyMessages === 'object'
        ? parsed.dailyMessages
        : DEFAULT_RESERVED_DATA.dailyMessages,
    customHolidays: Array.isArray(parsed.customHolidays)
      ? parsed.customHolidays
      : DEFAULT_RESERVED_DATA.customHolidays,
    incomingProjects: Array.isArray(parsed.incomingProjects)
      ? parsed.incomingProjects.map(normalizeProject)
      : DEFAULT_RESERVED_DATA.incomingProjects,
    finishedProjects: Array.isArray(parsed.finishedProjects)
      ? parsed.finishedProjects.map(normalizeProject)
      : DEFAULT_RESERVED_DATA.finishedProjects,
    reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
  };
}

function loadLegacyReservedData(): DashboardReservedData {
  try {
    const raw = window.localStorage.getItem(LEGACY_RESERVED_KEY);
    if (!raw) return DEFAULT_RESERVED_DATA;
    return normalizeReservedData(JSON.parse(raw));
  } catch {
    return DEFAULT_RESERVED_DATA;
  }
}

function createAdminSeed(): UserAccount {
  return {
    id: 'acc-admin',
    email: ADMIN_EMAIL,
    passwordSalt: ADMIN_SALT,
    passwordHash: COMPUTED_ADMIN_HASH,
    role: 'admin',
    createdAt: new Date().toISOString(),
    data: loadLegacyReservedData(),
  };
}

export function createDefaultUserData(email: string, fullName?: string): DashboardReservedData {
  const fallbackName = fullName?.trim() || email.split('@')[0] || 'Pengguna';
  return {
    profile: {
      companyName: 'Workflow Studio Indonesia',
      name: fallbackName,
      role: 'Staff',
      avatarUrl: '',
      synologyUrl: SYNOLOGY_DRIVE_URL,
      salesList: '',
    },
    ongoing: DEFAULT_RESERVED_DATA.ongoing,
    useAutoRunningText: true,
    runningTexts: [],
    dailyMessages: {},
    customHolidays: [],
    incomingProjects: [],
    finishedProjects: [],
    reminders: [],
  };
}

export function loadAccounts(): UserAccount[] {
  let accounts: UserAccount[] = [];
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        accounts = parsed
          .filter(
            (item): item is UserAccount =>
              Boolean(item) &&
              typeof item === 'object' &&
              typeof (item as UserAccount).email === 'string' &&
              typeof (item as UserAccount).passwordHash === 'string'
          )
          .map((acc) => ({
            ...acc,
            email: acc.email.trim().toLowerCase(),
            data: normalizeReservedData(acc.data),
          }));
      }
    }
  } catch {
    accounts = [];
  }

  // Migrate legacy Admin email (d4stkr@d4s.com) to d4swork@gmail.com in place, preserving all data
  let didChange = false;
  const legacyAdminIdx = accounts.findIndex((a) => a.email === LEGACY_ADMIN_EMAIL);
  const newAdminIdx = accounts.findIndex((a) => a.email === ADMIN_EMAIL);

  if (legacyAdminIdx !== -1 && newAdminIdx === -1) {
    accounts[legacyAdminIdx] = {
      ...accounts[legacyAdminIdx],
      email: ADMIN_EMAIL,
      passwordSalt: ADMIN_SALT,
      passwordHash: COMPUTED_ADMIN_HASH,
      role: 'admin',
    };
    didChange = true;
  } else if (legacyAdminIdx !== -1 && newAdminIdx !== -1) {
    // Both exist: ensure new Admin has full admin control and demote legacy account to anggota
    if (accounts[legacyAdminIdx].role === 'admin') {
      accounts[legacyAdminIdx] = { ...accounts[legacyAdminIdx], role: 'user' };
      didChange = true;
    }
    if (accounts[newAdminIdx].role !== 'admin') {
      accounts[newAdminIdx] = { ...accounts[newAdminIdx], role: 'admin' };
      didChange = true;
    }
  } else if (newAdminIdx === -1) {
    accounts.unshift(createAdminSeed());
    didChange = true;
  } else if (accounts[newAdminIdx].role !== 'admin') {
    accounts[newAdminIdx] = { ...accounts[newAdminIdx], role: 'admin' };
    didChange = true;
  }

  if (didChange) {
    saveAccounts(accounts);
  }

  return accounts;
}

export function saveAccounts(accounts: UserAccount[]): void {
  try {
    window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage quota / access errors
  }
}

export function loadSessionAccountId(): string | null {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    return raw && raw.trim() ? raw.trim() : null;
  } catch {
    return null;
  }
}

export function saveSessionAccountId(accountId: string | null): void {
  try {
    if (accountId) {
      window.localStorage.setItem(SESSION_STORAGE_KEY, accountId);
    } else {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function getGlobalWorkspaceSettings(accounts?: UserAccount[]): {
  companyName: string;
  salesList: string;
  synologyUrl: string;
  loginLogoUrl: string;
  globalReminders: DashboardReservedData['reminders'];
  globalHolidays: DashboardReservedData['customHolidays'];
} {
  const list = accounts ?? loadAccounts();
  const adminAcc = list.find((a) => a.role === 'admin' || a.email === ADMIN_EMAIL);
  return {
    companyName:
      adminAcc?.data.profile.companyName?.trim() ||
      DEFAULT_RESERVED_DATA.profile.companyName,
    salesList: adminAcc?.data.profile.salesList ?? '',
    synologyUrl: adminAcc?.data.profile.synologyUrl?.trim() || SYNOLOGY_DRIVE_URL,
    loginLogoUrl: adminAcc?.data.profile.loginLogoUrl ?? '',
    globalReminders: (adminAcc?.data.reminders ?? []).filter((r) => r.isGlobal !== false).map((r) => ({
      ...r,
      isGlobal: true,
    })),
    globalHolidays: adminAcc?.data.customHolidays ?? [],
  };
}

export function toSafeAccount(acc: UserAccount): SafeUserAccount {
  return {
    id: acc.id,
    email: acc.email,
    role: acc.role,
    memberPassword: acc.role === 'admin' ? undefined : acc.memberPassword,
    createdAt: acc.createdAt,
    data: acc.data,
  };
}

export function authenticateUser(
  emailInput: string,
  password: string
): { ok: true; account: UserAccount } | { ok: false; error: string; needsRegister?: boolean } {
  const email = emailInput.trim().toLowerCase();
  if (!email || !password) {
    return { ok: false, error: 'Email dan kata sandi wajib diisi.' };
  }

  const accounts = loadAccounts();
  const target = accounts.find((a) => a.email === email);
  if (!target) {
    return {
      ok: false,
      error: 'Akun belum terdaftar. Silakan buat akun terlebih dahulu.',
      needsRegister: true,
    };
  }

  const candidateHash = hashPassword(password, target.passwordSalt);
  if (candidateHash !== target.passwordHash) {
    return { ok: false, error: 'Kata sandi salah. Silakan coba lagi.' };
  }

  return { ok: true, account: target };
}

export function registerUser(params: {
  email: string;
  password: string;
  name?: string;
  companyName?: string;
}): { ok: true; account: UserAccount } | { ok: false; error: string } {
  const email = params.email.trim().toLowerCase();
  const password = params.password;
  if (!email || !email.includes('@')) {
    return { ok: false, error: 'Masukkan alamat email yang valid.' };
  }
  if (password.length < 6) {
    return { ok: false, error: 'Kata sandi minimal 6 karakter.' };
  }

  const accounts = loadAccounts();
  if (accounts.some((a) => a.email === email)) {
    return { ok: false, error: 'Email sudah terdaftar. Silakan login.' };
  }

  const adminAcc = accounts.find((a) => a.role === 'admin');
  const salt = generateSalt();
  const userData = createDefaultUserData(email, params.name);
  if (adminAcc) {
    userData.profile.companyName =
      adminAcc.data.profile.companyName?.trim() || userData.profile.companyName;
    userData.profile.salesList = adminAcc.data.profile.salesList ?? '';
    userData.profile.synologyUrl =
      adminAcc.data.profile.synologyUrl?.trim() || SYNOLOGY_DRIVE_URL;
  } else if (params.companyName && params.companyName.trim()) {
    userData.profile.companyName = params.companyName.trim();
  }

  const newAccount: UserAccount = {
    id: `acc-${Date.now()}`,
    email,
    passwordSalt: salt,
    passwordHash: hashPassword(password, salt),
    memberPassword: password,
    role: 'user',
    createdAt: new Date().toISOString(),
    data: userData,
  };

  const next = [...accounts, newAccount];
  saveAccounts(next);
  return { ok: true, account: newAccount };
}

export function generateVerificationCode(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return String(arr[0] % 1_000_000).padStart(6, '0');
  }
  return String(Math.floor(Math.random() * 1_000_000)).padStart(6, '0');
}

export function verifyAdminPassword(password: string): boolean {
  const accounts = loadAccounts();
  const adminAcc = accounts.find((a) => a.role === 'admin' || a.email === ADMIN_EMAIL);
  if (!adminAcc) return false;
  return hashPassword(password, adminAcc.passwordSalt) === adminAcc.passwordHash;
}

export function verifyAccountPassword(accountId: string, password: string): boolean {
  const accounts = loadAccounts();
  const target = accounts.find((a) => a.id === accountId);
  if (!target) return false;
  return hashPassword(password, target.passwordSalt) === target.passwordHash;
}

export function updateAccountDetails(params: {
  accountId: string;
  actorRole: AccountRole;
  profile?: Partial<DashboardReservedData['profile']>;
  newEmail?: string;
  newPassword?: string;
}): { ok: true; accounts: UserAccount[]; account: UserAccount } | { ok: false; error: string } {
  const accounts = loadAccounts();
  const target = accounts.find((a) => a.id === params.accountId);
  if (!target) {
    return { ok: false, error: 'Akun tidak ditemukan.' };
  }

  let nextEmail = target.email;
  if (params.newEmail !== undefined) {
    const cleaned = params.newEmail.trim().toLowerCase();
    if (!cleaned || !cleaned.includes('@')) {
      return { ok: false, error: 'Masukkan alamat email yang valid.' };
    }
    if (cleaned !== target.email && accounts.some((a) => a.id !== target.id && a.email === cleaned)) {
      return { ok: false, error: 'Email sudah digunakan oleh akun lain.' };
    }
    nextEmail = cleaned;
  }

  let nextSalt = target.passwordSalt;
  let nextHash = target.passwordHash;
  let nextMemberPassword = target.memberPassword;
  if (params.newPassword !== undefined && params.newPassword.length > 0) {
    if (params.newPassword.length < 6) {
      return { ok: false, error: 'Kata sandi baru minimal 6 karakter.' };
    }
    nextSalt = generateSalt();
    nextHash = hashPassword(params.newPassword, nextSalt);
    if (target.role !== 'admin') {
      nextMemberPassword = params.newPassword;
    }
  }

  const nextProfile = { ...target.data.profile };
  let broadcastGlobal = false;
  if (params.profile) {
    // Only admin can modify companyName, synologyUrl, and salesList
    if (params.actorRole === 'admin') {
      if (params.profile.companyName !== undefined) {
        nextProfile.companyName = params.profile.companyName;
        if (target.role === 'admin') broadcastGlobal = true;
      }
      if (params.profile.synologyUrl !== undefined) {
        nextProfile.synologyUrl = params.profile.synologyUrl;
        if (target.role === 'admin') broadcastGlobal = true;
      }
      if (params.profile.salesList !== undefined) {
        nextProfile.salesList = params.profile.salesList;
        if (target.role === 'admin') broadcastGlobal = true;
      }
      if (params.profile.loginLogoUrl !== undefined) {
        nextProfile.loginLogoUrl = params.profile.loginLogoUrl;
        if (target.role === 'admin') broadcastGlobal = true;
      }
    }
    if (params.profile.name !== undefined) nextProfile.name = params.profile.name;
    if (params.profile.role !== undefined) nextProfile.role = params.profile.role;
    if (params.profile.avatarUrl !== undefined) nextProfile.avatarUrl = params.profile.avatarUrl;
    if (params.profile.themeColor !== undefined) nextProfile.themeColor = params.profile.themeColor;
    if (params.profile.ringtoneUrl !== undefined) nextProfile.ringtoneUrl = params.profile.ringtoneUrl;
    if (params.profile.ringtoneName !== undefined) nextProfile.ringtoneName = params.profile.ringtoneName;
  }

  const updatedAccount: UserAccount = {
    ...target,
    email: nextEmail,
    passwordSalt: nextSalt,
    passwordHash: nextHash,
    memberPassword: nextMemberPassword,
    data: {
      ...target.data,
      profile: nextProfile,
    },
  };

  const next = accounts.map((acc) => {
    if (acc.id === target.id) return updatedAccount;
    if (broadcastGlobal) {
      return {
        ...acc,
        data: {
          ...acc.data,
          profile: {
            ...acc.data.profile,
            companyName: nextProfile.companyName,
            salesList: nextProfile.salesList,
            synologyUrl: nextProfile.synologyUrl,
            loginLogoUrl: nextProfile.loginLogoUrl,
          },
        },
      };
    }
    return acc;
  });
  saveAccounts(next);
  return { ok: true, accounts: next, account: updatedAccount };
}

export function updateAccountData(
  accountId: string,
  data: DashboardReservedData
): UserAccount[] {
  const accounts = loadAccounts();
  const next = accounts.map((acc) =>
    acc.id === accountId ? { ...acc, data } : acc
  );
  saveAccounts(next);
  return next;
}

export function deleteUserAccount(accountId: string): {
  ok: boolean;
  accounts: UserAccount[];
  error?: string;
} {
  const accounts = loadAccounts();
  const target = accounts.find((a) => a.id === accountId);
  if (!target) return { ok: false, accounts, error: 'Akun tidak ditemukan.' };
  if (target.role === 'admin' || target.email === ADMIN_EMAIL) {
    return { ok: false, accounts, error: 'Akun Admin tidak dapat dihapus.' };
  }
  const next = accounts.filter((a) => a.id !== accountId);
  saveAccounts(next);
  return { ok: true, accounts: next };
}
