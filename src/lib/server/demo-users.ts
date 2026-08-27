/**
 * Demo login users (in-memory, synced from Roles UI).
 * Used when DEMO_AUTH is on — alongside hardcoded admin `turkman`.
 */
export type DemoLoginUser = {
  id: number;
  username: string;
  email: string;
  password: string;
  fullName: string;
  role: string;
  companyAccess: 'arya' | 'turkmen' | 'both';
  active: boolean;
  roleName?: string;
  createdAt: string;
  updatedAt: string;
};

type DemoUsersStore = {
  users: DemoLoginUser[];
  nextId: number;
  updatedAt: string;
};

function bucket(): DemoUsersStore {
  const g = globalThis as typeof globalThis & { __turkmanDemoUsers?: DemoUsersStore };
  if (!g.__turkmanDemoUsers) {
    g.__turkmanDemoUsers = {
      users: [],
      nextId: 100,
      updatedAt: new Date().toISOString(),
    };
  }
  return g.__turkmanDemoUsers;
}

export function listDemoUsers(): DemoLoginUser[] {
  return bucket().users;
}

export function findDemoUser(loginId: string, password: string): DemoLoginUser | null {
  const id = loginId.trim().toLowerCase();
  return (
    bucket().users.find(
      (u) =>
        u.active &&
        u.password === password &&
        (u.username.toLowerCase() === id || u.email.toLowerCase() === id)
    ) ?? null
  );
}

export function upsertDemoUser(input: {
  id?: number;
  username: string;
  password: string;
  fullName: string;
  role: string;
  roleName?: string;
  companyAccess?: 'arya' | 'turkmen' | 'both';
  active?: boolean;
}): DemoLoginUser {
  const store = bucket();
  const username = input.username.trim().toLowerCase();
  const now = new Date().toISOString();
  const existing =
    (input.id != null ? store.users.find((u) => u.id === input.id) : undefined) ||
    store.users.find((u) => u.username === username || u.role === input.role);

  if (existing) {
    const updated: DemoLoginUser = {
      ...existing,
      username,
      email: username,
      password: input.password || existing.password,
      fullName: input.fullName.trim() || existing.fullName,
      role: input.role,
      roleName: input.roleName ?? existing.roleName,
      companyAccess: input.companyAccess ?? existing.companyAccess,
      active: input.active ?? true,
      updatedAt: now,
    };
    store.users = store.users.map((u) => (u.id === existing.id ? updated : u));
    store.updatedAt = now;
    return updated;
  }

  const user: DemoLoginUser = {
    id: store.nextId++,
    username,
    email: username,
    password: input.password,
    fullName: input.fullName.trim() || username,
    role: input.role,
    roleName: input.roleName,
    companyAccess: input.companyAccess ?? 'arya',
    active: input.active ?? true,
    createdAt: now,
    updatedAt: now,
  };
  store.users = [...store.users, user];
  store.updatedAt = now;
  return user;
}

export function removeDemoUsersForRole(roleId: string) {
  const store = bucket();
  store.users = store.users.filter((u) => u.role !== roleId);
  store.updatedAt = new Date().toISOString();
}

export function setDemoUsers(users: DemoLoginUser[]) {
  const store = bucket();
  store.users = users;
  store.nextId = Math.max(100, ...users.map((u) => u.id), 0) + 1;
  store.updatedAt = new Date().toISOString();
}
