import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { AppState, Role, User } from './types';
import { loadSession, loadState, resetState, saveSession, saveState, seedState, getNeonDbUrl, saveNeonDbUrl, fetchStateFromNeon, saveStateToNeon } from './store';
import { createActions } from './actions';
import { Avatar, Button, Card, Dropdown, DropdownItem, Input, Toast, useToasts } from './ui';
import { Icon } from './icons';
import { timeAgo } from './utils';
import { ActivityPage, BillingPage, ChatPage, CollectorTenantsPage, NoticesPage, OverviewPage, PaymentsPage, PeoplePage, ProfilePage, PropertiesPage, SettingsPage, SupportPage, TenantHomePage } from './pages';

type NavId = 'overview' | 'properties' | 'billing' | 'payments' | 'people' | 'support' | 'home' | 'history' | 'profile' | 'settings' | 'activity' | 'tenants' | 'notices' | 'chat';

const navByRole: Record<Role, Array<{ id: NavId; label: string; icon: string; group?: string }>> = {
  admin: [
    { id: 'overview', label: 'Dashboard', icon: 'dashboard', group: 'Main' },
    { id: 'properties', label: 'Properties', icon: 'building', group: 'Main' },
    { id: 'billing', label: 'Billing', icon: 'bill', group: 'Finance' },
    { id: 'payments', label: 'Payments', icon: 'card', group: 'Finance' },
    { id: 'people', label: 'People', icon: 'users', group: 'Management' },
    { id: 'support', label: 'Support', icon: 'ticket', group: 'Management' },
    { id: 'activity', label: 'Activity Log', icon: 'activity', group: 'Management' },
    { id: 'settings', label: 'Settings', icon: 'settings', group: 'System' },
  ],
    manager: [
      { id: 'overview', label: 'Dashboard', icon: 'dashboard', group: 'Main' },
      { id: 'properties', label: 'Properties', icon: 'building', group: 'Main' },
      { id: 'billing', label: 'Billing', icon: 'bill', group: 'Finance' },
      { id: 'payments', label: 'Payments', icon: 'card', group: 'Finance' },
      { id: 'people', label: 'People', icon: 'users', group: 'Management' },
      { id: 'support', label: 'Support', icon: 'ticket', group: 'Management' },
    ],
    collector: [
      { id: 'overview', label: 'Dashboard', icon: 'dashboard', group: 'Main' },
      { id: 'tenants', label: 'Tenants', icon: 'users', group: 'Main' },
      { id: 'payments', label: 'Verify Payments', icon: 'card', group: 'Finance' },
      { id: 'people', label: 'People', icon: 'users', group: 'Management' },
      { id: 'notices', label: 'Notices', icon: 'megaphone', group: 'Communication' },
      { id: 'chat', label: 'Messages', icon: 'chat', group: 'Communication' },
      { id: 'support', label: 'Support', icon: 'ticket', group: 'Management' },
    ],
    user: [
      { id: 'home', label: 'My Home', icon: 'home', group: 'Main' },
      { id: 'history', label: 'My Bills', icon: 'bill', group: 'Main' },
      { id: 'chat', label: 'Messages', icon: 'chat', group: 'Main' },
      { id: 'support', label: 'Support', icon: 'ticket', group: 'Main' },
      { id: 'profile', label: 'Profile', icon: 'user', group: 'Account' },
    ],
  };

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [sessionId, setSessionId] = useState<number | null>(() => loadSession());
  const { toasts, push, remove } = useToasts();
  
  const [dbLoading, setDbLoading] = useState(false);
  const [dbConnected, setDbConnected] = useState<boolean | null>(null);
  const hasSynced = useRef(false);

  const currentUser = useMemo(() => state.users.find((u) => u.id === sessionId) ?? null, [state.users, sessionId]);

  // Sync state with Neon DB on mount if URL exists
  useEffect(() => {
    const syncDb = async () => {
      const url = getNeonDbUrl();
      if (!url) {
        setDbConnected(null);
        return;
      }
      setDbLoading(true);
      const dbState = await fetchStateFromNeon(url);
      if (dbState) {
        setState(dbState);
        setDbConnected(true);
        if (!hasSynced.current) {
          push('Synchronized with Neon Database', 'success');
          hasSynced.current = true;
        }
      } else {
        setDbConnected(false);
        if (!hasSynced.current) {
          push('Failed to connect to Neon Database. Using local copy.', 'error');
          hasSynced.current = true;
        }
      }
      setDbLoading(false);
    };
    syncDb();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Save changes locally and to Neon DB if connected
  useEffect(() => {
    saveState(state);
    const url = getNeonDbUrl();
    if (url && dbConnected) {
      saveStateToNeon(url, state).then((success) => {
        if (!success) {
          setDbConnected(false);
        }
      });
    }
  }, [state, dbConnected]);

  useEffect(() => saveSession(sessionId), [sessionId]);

  const actions = useMemo(() => createActions(setState, currentUser, push), [currentUser, push]);

  const handleDbUrlChange = async (url: string | null) => {
    saveNeonDbUrl(url);
    if (!url) {
      setDbConnected(null);
      setState(loadState());
      push('Disconnected from database. Switched to local storage.', 'info');
      return;
    }
    setDbLoading(true);
    const dbState = await fetchStateFromNeon(url);
    if (dbState) {
      setState(dbState);
      setDbConnected(true);
      push('Successfully connected and synced with Neon Database', 'success');
    } else {
      setDbConnected(false);
      push('Failed to connect to the provided Neon Database URL', 'error');
    }
    setDbLoading(false);
  };

  const handleLogin = (identifier: string, password: string) => {
    const q = identifier.trim().toLowerCase();
    const user = state.users.find((u) => 
      (u.email.toLowerCase() === q || u.phone === identifier.trim()) && u.password === password
    );
    if (!user) return false;
    setSessionId(user.id);
    push(`Welcome back, ${user.name}`);
    return true;
  };

  const handleLogout = () => {
    setSessionId(null);
    push('Signed out', 'info');
  };

  const handleResetDemo = () => {
    const fresh = seedState();
    setState(fresh);
    setSessionId(null);
    resetState();
    saveState(fresh);
    push('Demo data reset', 'info');
  };

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 antialiased selection:bg-indigo-400/30">
      <BackgroundEffects />
      <div className="relative z-10 min-h-screen">
        {currentUser ? (
          <Workspace
            state={state}
            user={currentUser}
            actions={actions}
            onLogout={handleLogout}
            onReset={handleResetDemo}
            push={push}
            dbConnected={dbConnected}
            dbLoading={dbLoading}
            onDbUrlChange={handleDbUrlChange}
          />
        ) : (
          <LoginScreen onLogin={handleLogin} onReset={handleResetDemo} />
        )}
      </div>
      <div className="fixed bottom-5 right-5 z-[100] flex w-80 flex-col gap-2">
        {toasts.map((t) => <Toast key={t.id} kind={t.kind} message={t.message} onClose={() => remove(t.id)} />)}
      </div>
    </div>
  );
}

function BackgroundEffects() {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div className="absolute -left-32 top-0 h-[500px] w-[500px] rounded-full bg-indigo-500/[0.08] blur-[120px]" />
      <div className="absolute bottom-0 right-0 h-[500px] w-[500px] rounded-full bg-violet-500/[0.08] blur-[120px]" />
      <div className="absolute left-1/2 top-1/2 h-[400px] w-[400px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-500/[0.04] blur-[140px]" />
      <div className="absolute inset-0 opacity-[0.02]" style={{ backgroundImage: 'linear-gradient(white 1px, transparent 1px), linear-gradient(90deg, white 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
    </div>
  );
}

function Workspace({
  state,
  user,
  actions,
  onLogout,
  onReset,
  push,
  dbConnected,
  dbLoading,
  onDbUrlChange,
}: {
  state: AppState;
  user: User;
  actions: ReturnType<typeof createActions>;
  onLogout: () => void;
  onReset: () => void;
  push: (m: string, k?: 'success' | 'error' | 'info' | 'warning') => void;
  dbConnected: boolean | null;
  dbLoading: boolean;
  onDbUrlChange: (url: string | null) => Promise<void>;
}) {
  const nav = navByRole[user.role];
  const [active, setActive] = useState<NavId>(nav[0].id);
  const [search, setSearch] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    setActive(navByRole[user.role][0].id);
  }, [user.role]);

  const unreadNotifications = state.notifications.filter((n) => n.user_id === user.id && !n.read);

  const renderPage = () => {
    const props = { state, user, actions, push };
    switch (active) {
      case 'overview': return <OverviewPage {...props} />;
      case 'properties': return <PropertiesPage {...props} />;
      case 'billing': return <BillingPage {...props} />;
      case 'payments': return <PaymentsPage {...props} />;
      case 'people': return <PeoplePage {...props} />;
      case 'support': return <SupportPage {...props} />;
      case 'home': return <TenantHomePage {...props} />;
      case 'history':
        return user.role === 'user' ? <TenantBillsHistory {...props} /> : <BillingPage {...props} />;
      case 'profile': return <ProfilePage {...props} />;
      case 'settings':
        return (
          <SettingsPage
            {...props}
            dbConnected={dbConnected}
            dbLoading={dbLoading}
            onDbUrlChange={onDbUrlChange}
          />
        );
      case 'activity': return <ActivityPage {...props} />;
      case 'tenants': return <CollectorTenantsPage {...props} />;
      case 'notices': return <NoticesPage {...props} />;
      case 'chat': return <ChatPage {...props} />;
      default: return <OverviewPage {...props} />;
    }
  };

  // Group nav items
  const groupedNav = nav.reduce((acc, item) => {
    const group = item.group ?? 'Other';
    if (!acc[group]) acc[group] = [];
    acc[group].push(item);
    return acc;
  }, {} as Record<string, typeof nav>);

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 transform border-r border-white/[0.06] bg-[#0a0f1c]/95 backdrop-blur-2xl transition-transform lg:relative lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4">
            <BrandLogo />
            <button className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.05] lg:hidden" onClick={() => setSidebarOpen(false)}><Icon name="x" className="h-4 w-4" /></button>
          </div>

          <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
            {Object.entries(groupedNav).map(([group, items]) => (
              <div key={group}>
                <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-widest text-slate-500">{group}</p>
                <div className="space-y-0.5">
                  {items.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => { setActive(item.id); setSidebarOpen(false); }}
                      className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all ${
                        active === item.id ? 'bg-indigo-500/15 text-white shadow-[inset_0_0_0_1px] shadow-indigo-400/20' : 'text-slate-400 hover:bg-white/[0.04] hover:text-white'
                      }`}
                    >
                      <span className={active === item.id ? 'text-indigo-300' : 'text-slate-500 group-hover:text-slate-300'}>
                        <Icon name={item.icon} className="h-4 w-4" />
                      </span>
                      <span className="flex-1 text-left">{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </nav>

          <div className="border-t border-white/[0.06] p-3">
            <Card className="bg-white/[0.02] p-3">
              <div className="flex items-center gap-3">
                <Avatar user={user} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white">{user.name}</p>
                  <p className="truncate text-xs text-slate-500 capitalize">{user.role}</p>
                </div>
                <button onClick={onLogout} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.05] hover:text-rose-300" title="Logout">
                  <Icon name="logout" className="h-4 w-4" />
                </button>
              </div>
            </Card>
          </div>
        </div>
      </aside>

      {sidebarOpen && <div className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setSidebarOpen(false)} />}

      {/* Main content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-20 border-b border-white/[0.06] bg-[#070b14]/85 backdrop-blur-xl">
          <div className="flex items-center gap-3 px-4 py-3 sm:px-6">
            <button className="rounded-lg p-2 text-slate-400 hover:bg-white/[0.05] lg:hidden" onClick={() => setSidebarOpen(true)}>
              <Icon name="menu" className="h-5 w-5" />
            </button>

            <div className="relative max-w-md flex-1">
              <Icon name="search" className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tenants, bills, rooms…" className="pl-10" />
              {search && <GlobalSearch query={search} state={state} onNavigate={(target) => { setActive(target); setSearch(''); }} />}
            </div>

            <div className="flex items-center gap-2 ml-auto">
              {/* Neon Database Status Badge */}
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full border border-white/[0.06] bg-white/[0.02] text-xs">
                <span className={`h-1.5 w-1.5 rounded-full ${
                  dbLoading ? 'bg-amber-400 animate-pulse' :
                  dbConnected === true ? 'bg-emerald-400' :
                  dbConnected === false ? 'bg-rose-400' : 'bg-slate-400'
                }`} />
                <span className="text-[11px] font-medium text-slate-300">
                  {dbLoading ? 'Syncing...' :
                   dbConnected === true ? 'Neon Connected' :
                   dbConnected === false ? 'Sync Failed' : 'Local Storage'}
                </span>
              </div>

              <Dropdown
                trigger={
                  <button className="relative rounded-lg p-2 text-slate-400 hover:bg-white/[0.05] hover:text-white">
                    <Icon name="bell" className="h-5 w-5" />
                    {unreadNotifications.length > 0 && (
                      <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white">
                        {unreadNotifications.length > 9 ? '9+' : unreadNotifications.length}
                      </span>
                    )}
                  </button>
                }
              >
                {(close) => (
                  <div className="w-80">
                    <div className="mb-1 flex items-center justify-between px-2 py-1.5">
                      <span className="text-sm font-semibold text-white">Notifications</span>
                      {unreadNotifications.length > 0 && <button onClick={() => { actions.markNotificationsRead(user.id); close(); }} className="text-xs text-indigo-300 hover:text-indigo-200">Mark all read</button>}
                    </div>
                    <div className="max-h-96 overflow-y-auto">
                      {state.notifications.filter((n) => n.user_id === user.id).slice(0, 10).map((n) => (
                        <button
                          key={n.id}
                          onClick={() => {
                            actions.markNotificationRead(n.id);
                            if (n.link) {
                              setActive(n.link as NavId);
                            }
                            close();
                          }}
                          className={`w-full text-left block rounded-lg px-2 py-2 transition-colors hover:bg-white/[0.04] ${n.read ? 'opacity-60' : ''}`}
                        >
                          <div className="flex items-start gap-2">
                            <div className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.kind === 'error' ? 'bg-rose-400' : n.kind === 'warning' ? 'bg-amber-400' : n.kind === 'success' ? 'bg-emerald-400' : 'bg-blue-400'}`} />
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-white">{n.title}</p>
                              <p className="text-xs text-slate-400">{n.message}</p>
                              <p className="mt-0.5 text-xs text-slate-600">{timeAgo(n.created_at)}</p>
                            </div>
                          </div>
                        </button>
                      ))}
                      {state.notifications.filter((n) => n.user_id === user.id).length === 0 && (
                        <p className="px-3 py-6 text-center text-sm text-slate-500">No notifications</p>
                      )}
                    </div>
                  </div>
                )}
              </Dropdown>

              <Dropdown
                trigger={
                  <button className="flex items-center gap-2 rounded-lg p-1 transition hover:bg-white/[0.05]">
                    <Avatar user={user} size="sm" />
                    <Icon name="chevronDown" className="h-3 w-3 text-slate-400" />
                  </button>
                }
              >
                {(close) => (
                  <>
                    <div className="border-b border-white/[0.06] px-3 py-2">
                      <p className="text-sm font-semibold text-white">{user.name}</p>
                      <p className="text-xs text-slate-500">{user.email}</p>
                    </div>
                    {(user.role === 'user' || user.role === 'admin') && <DropdownItem icon="user" label="Profile" onClick={() => { setActive('profile'); close(); }} />}
                    {user.role === 'admin' && <DropdownItem icon="settings" label="Settings" onClick={() => { setActive('settings'); close(); }} />}
                    <DropdownItem icon="trash" label="Reset Demo Data" onClick={() => { onReset(); close(); }} />
                    <div className="my-1 border-t border-white/[0.06]" />
                    <DropdownItem icon="logout" label="Sign Out" danger onClick={() => { onLogout(); close(); }} />
                  </>
                )}
              </Dropdown>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-x-hidden p-4 sm:p-6 page-in">
          {user.is_first_login && active !== 'profile' && <FirstLoginBanner onAct={() => setActive('profile')} />}
          {renderPage()}
        </main>
      </div>
    </div>
  );
}

function GlobalSearch({ query, state, onNavigate }: { query: string; state: AppState; onNavigate: (target: NavId) => void }) {
  const q = query.toLowerCase();
  const users = state.users.filter((u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)).slice(0, 3);
  const rooms = state.rooms.filter((r) => r.room_number.toLowerCase().includes(q)).slice(0, 3);
  const bills = state.bills.filter((b) => b.billing_month.toLowerCase().includes(q)).slice(0, 3);

  if (!users.length && !rooms.length && !bills.length) return null;

  return (
    <Card className="absolute left-0 right-0 top-full mt-2 max-h-96 overflow-y-auto p-2 dropdown-in">
      {users.length > 0 && (
        <div>
          <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Users</p>
          {users.map((u) => (
            <button key={u.id} onClick={() => onNavigate('people')} className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-white/[0.05]">
              <Avatar user={u} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-white">{u.name}</p>
                <p className="truncate text-xs text-slate-500">{u.email}</p>
              </div>
            </button>
          ))}
        </div>
      )}
      {rooms.length > 0 && (
        <div>
          <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Rooms</p>
          {rooms.map((r) => (
            <button key={r.id} onClick={() => onNavigate('properties')} className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-white/[0.05]">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-300"><Icon name="building" className="h-4 w-4" /></div>
              <p className="text-sm text-white">{r.room_number} · Floor {r.floor_number}</p>
            </button>
          ))}
        </div>
      )}
      {bills.length > 0 && (
        <div>
          <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Bills</p>
          {bills.map((b) => (
            <button key={b.id} onClick={() => onNavigate('billing')} className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-white/[0.05]">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300"><Icon name="bill" className="h-4 w-4" /></div>
              <p className="text-sm text-white">{b.billing_month} · BDT {b.total_amount}</p>
            </button>
          ))}
        </div>
      )}
    </Card>
  );
}

function FirstLoginBanner({ onAct }: { onAct: () => void }) {
  return (
    <Card className="mb-5 border-amber-400/20 bg-amber-500/5 p-4">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500/20 text-amber-300">
          <Icon name="shield" className="h-4 w-4" />
        </div>
        <div className="flex-1">
          <p className="text-sm font-semibold text-white">Welcome to BuildMatrix!</p>
          <p className="text-xs text-amber-100/70">For security, please change your password from your profile.</p>
        </div>
        <Button size="sm" variant="secondary" onClick={onAct}>Change Password</Button>
      </div>
    </Card>
  );
}

function TenantBillsHistory({ state, user, actions, push }: { state: AppState; user: User; actions: ReturnType<typeof createActions>; push: (m: string, k?: 'success' | 'error' | 'info' | 'warning') => void }) {
  return <BillingPage state={{ ...state, bills: state.bills.filter((b) => b.user_id === user.id) }} user={user} actions={actions} push={push} />;
}

function BrandLogo() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/30">
        <Icon name="building" className="h-4 w-4 text-white" />
      </div>
      <div>
        <p className="text-base font-bold text-white">BuildMatrix</p>
        <p className="text-[10px] uppercase tracking-widest text-slate-500">Building OS</p>
      </div>
    </div>
  );
}

function LoginScreen({ onLogin, onReset }: { onLogin: (email: string, password: string) => boolean; onReset: () => void }) {
  const [identifier, setIdentifier] = useState('admin@bms.local');
  const [password, setPassword] = useState('admin123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    setTimeout(() => {
      if (!onLogin(identifier, password)) {
        setError('Invalid credentials');
        setLoading(false);
      }
    }, 300);
  };

  const demoAccounts = [
    { role: 'Admin', id: 'admin@bms.local', pass: 'admin123', desc: 'Full system control', icon: 'shield' },
    { role: 'Manager', id: 'manager@bms.local', pass: 'manager123', desc: 'Building & billing ops', icon: 'building' },
    { role: 'Collector', id: 'collector@bms.local', pass: 'collector123', desc: 'Verify payments only', icon: 'card' },
    { role: 'Tenant', id: 'tenant.a101@bms.local', pass: 'tenant123', desc: 'Pay bills & support', icon: 'home' },
  ];

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-7xl items-center px-4 py-10 sm:px-6">
      <section className="grid w-full gap-10 lg:grid-cols-[1.1fr_1fr] lg:items-center">
        {/* Hero */}
        <div className="page-in hidden lg:block lg:space-y-8">
          <BrandLogo />
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.06] bg-white/[0.03] px-3 py-1 text-xs font-medium text-slate-300">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              Live SaaS demo · Production grade
            </div>
            <h1 className="text-4xl font-bold leading-[1.05] tracking-tight text-white sm:text-6xl">
              Building management,
              <br />
              <span className="bg-gradient-to-r from-indigo-300 via-violet-300 to-fuchsia-300 bg-clip-text text-transparent">finally beautiful.</span>
            </h1>
            <p className="max-w-xl text-base text-slate-400 sm:text-lg">
              Track properties, generate dynamic bills, verify mobile payments, manage tenants and resolve support tickets — all in one polished workspace.
            </p>
          </div>

          {/* Feature highlights */}
          <div className="grid max-w-2xl gap-3 sm:grid-cols-3">
            {[
              { icon: 'building', label: 'Multi-building', desc: 'Manage properties' },
              { icon: 'bill', label: 'Smart billing', desc: 'Auto invoices + print' },
              { icon: 'shield', label: 'Role-based', desc: '4 user roles' },
            ].map((f) => (
              <Card key={f.label} className="p-4">
                <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-300">
                  <Icon name={f.icon} className="h-4 w-4" />
                </div>
                <p className="text-sm font-semibold text-white">{f.label}</p>
                <p className="text-xs text-slate-500">{f.desc}</p>
              </Card>
            ))}
          </div>
        </div>

        {/* Login form */}
        <div className="page-in mx-auto w-full max-w-md" style={{ animationDelay: '120ms' }}>
          <div className="lg:hidden flex justify-center mb-8">
            <BrandLogo />
          </div>
          <Card className="p-6 sm:p-8">
            <div className="mb-6">
              <h2 className="text-xl font-bold text-white">Sign in to BuildMatrix</h2>
              <p className="mt-1 text-sm text-slate-500">Use a demo account or your own credentials</p>
            </div>

            <form onSubmit={submit} className="space-y-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">Email or Phone Number</label>
                <Input type="text" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required autoComplete="username" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">Password</label>
                <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
              </div>
              {error && <div className="rounded-lg border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">{error}</div>}
              <Button type="submit" className="w-full" size="lg" disabled={loading}>
                {loading ? 'Signing in…' : 'Sign In'}
              </Button>
            </form>

            <div className="my-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-white/[0.06]" />
              <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">Quick Login</span>
              <div className="h-px flex-1 bg-white/[0.06]" />
            </div>

            <div className="space-y-1.5">
              {demoAccounts.map((acc) => (
                <button
                  key={acc.role}
                  type="button"
                  onClick={() => { setIdentifier(acc.id); setPassword(acc.pass); setError(''); onLogin(acc.id, acc.pass); }}
                  className="flex w-full items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-2.5 text-left transition hover:border-indigo-400/30 hover:bg-indigo-500/5"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-300">
                    <Icon name={acc.icon} className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white">{acc.role}</p>
                    <p className="truncate text-xs text-slate-500">{acc.desc}</p>
                  </div>
                  <Icon name="chevronRight" className="h-4 w-4 text-slate-500" />
                </button>
              ))}
            </div>

            <button onClick={onReset} className="mt-6 w-full text-xs text-slate-500 hover:text-slate-300">
              Reset demo data
            </button>
          </Card>
        </div>
      </section>
    </main>
  );
}
