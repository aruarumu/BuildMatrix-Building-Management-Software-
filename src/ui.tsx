import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Icon } from './icons';
import type { User } from './types';

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-white/[0.1] bg-[#0d1421] shadow-[0_8px_32px_-12px_rgba(0,0,0,.7)] ${className}`}>{children}</div>;
}

export function CardHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-white/[0.06] px-5 py-4">
      <div>
        <h3 className="text-base font-semibold text-white">{title}</h3>
        {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}: {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
  size?: 'sm' | 'md' | 'lg';
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const sizes = {
    sm: 'px-2.5 py-1.5 text-xs gap-1.5',
    md: 'px-3.5 py-2 text-sm gap-2',
    lg: 'px-4 py-2.5 text-sm gap-2',
  };
  const variants = {
    primary: 'bg-indigo-500 hover:bg-indigo-400 text-white shadow-lg shadow-indigo-500/25',
    secondary: 'bg-white/[0.06] hover:bg-white/[0.1] text-slate-100 border border-white/[0.08]',
    ghost: 'hover:bg-white/[0.05] text-slate-300',
    danger: 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20',
    success: 'bg-emerald-500 hover:bg-emerald-400 text-white shadow-lg shadow-emerald-500/25',
  };
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center rounded-lg font-medium transition-all duration-150 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed ${sizes[size]} ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`w-full rounded-lg border border-white/20 bg-[#020617] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 transition-all focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/20 focus:outline-none ${props.className ?? ''}`}
    />
  );
}

export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={`w-full resize-none rounded-lg border border-white/20 bg-[#020617] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 transition-all focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/20 focus:outline-none ${props.className ?? ''}`}
    />
  );
}

export function Select({ children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode }) {
  return (
    <select
      {...props}
      className={`w-full appearance-none rounded-lg border border-white/10 bg-[#020617] bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%2212%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%2394a3b8%22 stroke-width=%222%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22><polyline points=%226 9 12 15 18 9%22></polyline></svg>')] bg-[length:12px_12px] bg-[position:right_14px_center] bg-no-repeat px-3.5 py-2.5 pr-9 text-sm text-white transition-all focus:border-indigo-400/60 focus:ring-4 focus:ring-indigo-500/10 focus:outline-none ${props.className ?? ''}`}
    >
      {children}
    </select>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-slate-300">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export function Badge({ children, tone = 'default', className = '' }: { children: ReactNode; tone?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'violet'; className?: string }) {
  const tones = {
    default: 'bg-slate-500/10 text-slate-300 ring-1 ring-slate-400/20',
    success: 'bg-emerald-500/10 text-emerald-300 ring-1 ring-emerald-400/20',
    warning: 'bg-amber-500/10 text-amber-300 ring-1 ring-amber-400/20',
    danger: 'bg-rose-500/10 text-rose-300 ring-1 ring-rose-400/20',
    info: 'bg-blue-500/10 text-blue-300 ring-1 ring-blue-400/20',
    violet: 'bg-violet-500/10 text-violet-300 ring-1 ring-violet-400/20',
  };
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone]} ${className}`}>{children}</span>;
}

export function StatusBadge({ status }: { status: string }) {
  const tones: Record<string, 'success' | 'warning' | 'danger' | 'info' | 'violet' | 'default'> = {
    paid: 'success',
    approved: 'success',
    resolved: 'success',
    pending: 'warning',
    in_progress: 'violet',
    open: 'info',
    unpaid: 'danger',
    overdue: 'danger',
    rejected: 'danger',
    closed: 'default',
  };
  return <Badge tone={tones[status] ?? 'default'}>{status.replace('_', ' ')}</Badge>;
}

export function Avatar({ user, size = 'md' }: { user: User; size?: 'sm' | 'md' | 'lg' }) {
  const sizes = {
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-14 w-14 text-base',
  };
  if (user.profile_image_url) {
    return (
      <img
        src={user.profile_image_url}
        alt={user.name}
        className={`shrink-0 rounded-full object-cover shadow-sm ${sizes[size]}`}
      />
    );
  }
  return (
    <div className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${user.color} font-bold text-white shadow-sm ${sizes[size]}`}>
      {user.profile_initials}
    </div>
  );
}

export function EmptyState({ icon = 'list', title, message, action }: { icon?: string; title: string; message: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-white/[0.04] text-slate-400">
        <Icon name={icon} />
      </div>
      <h3 className="text-sm font-semibold text-white">{title}</h3>
      <p className="mt-1 max-w-xs text-xs text-slate-500">{message}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, size = 'md' }: { open: boolean; onClose: () => void; title: string; children: ReactNode; size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  useEffect(() => {
    if (!open) return;
    const handle = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', handle);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handle);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;
  const sizes = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-2xl', xl: 'max-w-4xl' };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-6">
      <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-sm modal-overlay" onClick={onClose} />
      <div className={`relative w-full ${sizes[size]} modal-content flex flex-col max-h-[95vh]`}>
        <div className="flex flex-col rounded-2xl border border-white/10 bg-[#070b14] shadow-[0_20px_100px_rgba(0,0,0,0.9)] overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4 bg-[#0a0f1c] shrink-0">
            <h2 className="text-base font-semibold text-white">{title}</h2>
            <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/[0.06] hover:text-white">
              <Icon name="x" className="h-4 w-4" />
            </button>
          </div>
          <div className="overflow-y-auto p-4 sm:p-6">{children}</div>
        </div>
      </div>
    </div>
  );
}

export function Toast({ kind, message, onClose }: { kind: 'success' | 'error' | 'info' | 'warning'; message: string; onClose: () => void }) {
  useEffect(() => {
    const t = setTimeout(onClose, 4000);
    return () => clearTimeout(t);
  }, [onClose]);
  const tones = {
    success: { bg: 'bg-emerald-500/10 border-emerald-400/30 text-emerald-100', icon: 'check', iconBg: 'bg-emerald-500/20 text-emerald-300' },
    error: { bg: 'bg-rose-500/10 border-rose-400/30 text-rose-100', icon: 'x', iconBg: 'bg-rose-500/20 text-rose-300' },
    info: { bg: 'bg-blue-500/10 border-blue-400/30 text-blue-100', icon: 'info', iconBg: 'bg-blue-500/20 text-blue-300' },
    warning: { bg: 'bg-amber-500/10 border-amber-400/30 text-amber-100', icon: 'warning', iconBg: 'bg-amber-500/20 text-amber-300' },
  };
  const t = tones[kind];
  return (
    <div className={`flex items-start gap-3 rounded-xl border ${t.bg} px-4 py-3 shadow-2xl backdrop-blur-2xl toast-in`}>
      <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${t.iconBg}`}>
        <Icon name={t.icon} className="h-4 w-4" />
      </div>
      <p className="flex-1 text-sm font-medium">{message}</p>
      <button onClick={onClose} className="opacity-60 hover:opacity-100">
        <Icon name="x" className="h-4 w-4" />
      </button>
    </div>
  );
}

export function Tabs<T extends string | number>({ tabs, active, onChange }: { tabs: Array<{ id: T; label: string; count?: number }>; active: T; onChange: (id: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1 rounded-xl bg-white/[0.03] p-1">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onChange(tab.id)}
          className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-all ${
            active === tab.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400 hover:text-white'
          }`}
        >
          {tab.label}
          {tab.count !== undefined && (
            <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${active === tab.id ? 'bg-slate-200 text-slate-700' : 'bg-white/[0.06] text-slate-300'}`}>
              {tab.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

export function Dropdown({ trigger, children, align = 'right' }: { trigger: ReactNode; children: (close: () => void) => ReactNode; align?: 'left' | 'right' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <div onClick={() => setOpen((o) => !o)}>{trigger}</div>
      {open && (
        <div className={`absolute z-40 mt-2 min-w-[220px] rounded-xl border border-white/[0.08] bg-slate-900/95 p-1.5 shadow-2xl backdrop-blur-xl dropdown-in ${align === 'right' ? 'right-0' : 'left-0'}`}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export function DropdownItem({ icon, label, onClick, danger = false }: { icon?: string; label: string; onClick?: () => void; danger?: boolean }) {
  return (
    <button onClick={onClick} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${danger ? 'text-rose-300 hover:bg-rose-500/10' : 'text-slate-200 hover:bg-white/[0.06]'}`}>
      {icon && <Icon name={icon} className="h-4 w-4" />}
      {label}
    </button>
  );
}

export function MetricCard({ icon, label, value, change, tone = 'indigo' }: { icon: string; label: string; value: string; change?: string; tone?: 'indigo' | 'emerald' | 'amber' | 'rose' | 'violet' }) {
  const tones = {
    indigo: 'from-indigo-500/20 to-indigo-500/0 text-indigo-300',
    emerald: 'from-emerald-500/20 to-emerald-500/0 text-emerald-300',
    amber: 'from-amber-500/20 to-amber-500/0 text-amber-300',
    rose: 'from-rose-500/20 to-rose-500/0 text-rose-300',
    violet: 'from-violet-500/20 to-violet-500/0 text-violet-300',
  };
  return (
    <Card className="relative overflow-hidden p-5">
      <div className={`absolute -right-4 -top-4 h-24 w-24 rounded-full bg-gradient-to-br ${tones[tone]} opacity-50 blur-xl`} />
      <div className="relative">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wider text-slate-500">{label}</span>
          <div className={`flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br ${tones[tone]}`}>
            <Icon name={icon} className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3 text-2xl font-bold text-white">{value}</div>
        {change && <div className="mt-1 text-xs text-slate-400">{change}</div>}
      </div>
    </Card>
  );
}

// SVG Bar Chart
export function BarChart({ data, height = 180 }: { data: Array<{ label: string; value: number; tone?: string }>; height?: number }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="flex items-end gap-3" style={{ height }}>
      {data.map((d, i) => {
        const h = (d.value / max) * (height - 30);
        return (
          <div key={i} className="flex flex-1 flex-col items-center gap-2">
            <div className="text-[10px] font-medium text-slate-400">{d.value > 0 ? d.value.toLocaleString() : ''}</div>
            <div className="flex w-full flex-col justify-end" style={{ height: height - 30 }}>
              <div
                className={`w-full rounded-t-md bg-gradient-to-t ${d.tone ?? 'from-indigo-500 to-indigo-400'} bar-grow`}
                style={{ height: `${h}px`, animationDelay: `${i * 50}ms` }}
              />
            </div>
            <div className="text-[10px] font-medium text-slate-500">{d.label}</div>
          </div>
        );
      })}
    </div>
  );
}

// SVG Line Chart
export function LineChart({ data, height = 180 }: { data: number[]; height?: number }) {
  const width = 400;
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const range = max - min || 1;
  const padding = 20;
  const stepX = (width - padding * 2) / Math.max(data.length - 1, 1);

  const points = data.map((v, i) => {
    const x = padding + i * stepX;
    const y = padding + ((max - v) / range) * (height - padding * 2);
    return { x, y };
  });

  const path = points.map((p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `L ${p.x} ${p.y}`)).join(' ');
  const areaPath = `${path} L ${points[points.length - 1].x} ${height - padding} L ${padding} ${height - padding} Z`;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full">
      <defs>
        <linearGradient id="lineGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6366f1" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill="url(#lineGrad)" />
      <path d={path} stroke="#818cf8" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {points.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="3" fill="#0b1220" stroke="#818cf8" strokeWidth="2" />
      ))}
    </svg>
  );
}

// Donut Chart
export function DonutChart({ data, size = 160 }: { data: Array<{ label: string; value: number; color: string }>; size?: number }) {
  const total = data.reduce((sum, d) => sum + d.value, 0) || 1;
  const radius = size / 2 - 15;
  const circ = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex items-center gap-6">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="14" />
        {data.map((d, i) => {
          const length = (d.value / total) * circ;
          const dash = `${length} ${circ - length}`;
          const el = (
            <circle
              key={i}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={d.color}
              strokeWidth="14"
              strokeDasharray={dash}
              strokeDashoffset={-offset}
              strokeLinecap="round"
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          );
          offset += length;
          return el;
        })}
        <text x={size / 2} y={size / 2 - 4} textAnchor="middle" className="fill-white text-[18px] font-bold">{total}</text>
        <text x={size / 2} y={size / 2 + 14} textAnchor="middle" className="fill-slate-500 text-[10px]">Total</text>
      </svg>
      <div className="flex-1 space-y-2">
        {data.map((d) => (
          <div key={d.label} className="flex items-center justify-between gap-3 text-sm">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: d.color }} />
              <span className="text-slate-400">{d.label}</span>
            </div>
            <span className="font-semibold text-white">{d.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function useToasts() {
  const [toasts, setToasts] = useState<Array<{ id: number; kind: 'success' | 'error' | 'info' | 'warning'; message: string }>>([]);
  const counter = useRef(0);
  const push = (message: string, kind: 'success' | 'error' | 'info' | 'warning' = 'success') => {
    const id = ++counter.current;
    setToasts((prev) => [...prev, { id, kind, message }]);
  };
  const remove = (id: number) => setToasts((prev) => prev.filter((t) => t.id !== id));
  return { toasts, push, remove };
}

export function useDebounced<T>(value: T, delay = 200): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

export function useLocalSort<T extends Record<string, unknown>>(rows: T[]) {
  const [sortKey, setSortKey] = useState<keyof T | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const sorted = useMemo(() => {
    if (!sortKey) return rows;
    return [...rows].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (av == null) return 1;
      if (bv == null) return -1;
      if (typeof av === 'number' && typeof bv === 'number') return sortDir === 'asc' ? av - bv : bv - av;
      return sortDir === 'asc' ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
    });
  }, [rows, sortKey, sortDir]);
  const toggle = (key: keyof T) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir('asc');
    }
  };
  return { sorted, sortKey, sortDir, toggle };
}
