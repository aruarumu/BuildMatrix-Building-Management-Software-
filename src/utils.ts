import type { BillStatus, PaymentStatus, TicketPriority, TicketStatus } from './types';

export function formatMoney(value: number, currency = 'BDT') {
  return `${currency} ${value.toLocaleString('en-US')}`;
}

export function formatDate(value: string, opts: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short', year: 'numeric' }) {
  return new Intl.DateTimeFormat('en-GB', opts).format(new Date(value));
}

export function formatDateTime(value: string) {
  return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(value));
}

export function timeAgo(value: string) {
  const seconds = Math.floor((Date.now() - new Date(value).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(value);
}

export const statusTone: Record<BillStatus | PaymentStatus | TicketStatus, string> = {
  unpaid: 'bg-rose-500/10 text-rose-300 ring-1 ring-rose-400/20',
  pending: 'bg-amber-500/10 text-amber-300 ring-1 ring-amber-400/20',
  paid: 'bg-emerald-500/10 text-emerald-300 ring-1 ring-emerald-400/20',
  overdue: 'bg-red-500/15 text-red-300 ring-1 ring-red-400/30',
  approved: 'bg-emerald-500/10 text-emerald-300 ring-1 ring-emerald-400/20',
  rejected: 'bg-rose-500/10 text-rose-300 ring-1 ring-rose-400/20',
  open: 'bg-blue-500/10 text-blue-300 ring-1 ring-blue-400/20',
  in_progress: 'bg-violet-500/10 text-violet-300 ring-1 ring-violet-400/20',
  resolved: 'bg-emerald-500/10 text-emerald-300 ring-1 ring-emerald-400/20',
  closed: 'bg-slate-500/10 text-slate-300 ring-1 ring-slate-400/20',
};

export const priorityTone: Record<TicketPriority, string> = {
  low: 'bg-slate-500/10 text-slate-300 ring-1 ring-slate-400/20',
  medium: 'bg-blue-500/10 text-blue-300 ring-1 ring-blue-400/20',
  high: 'bg-amber-500/10 text-amber-300 ring-1 ring-amber-400/20',
  urgent: 'bg-rose-500/10 text-rose-300 ring-1 ring-rose-400/20',
};

export function downloadCSV(filename: string, rows: Array<Record<string, string | number>>) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const csv = [
    headers.join(','),
    ...rows.map((row) =>
      headers.map((h) => {
        const value = String(row[h] ?? '');
        return value.includes(',') || value.includes('"') ? `"${value.replace(/"/g, '""')}"` : value;
      }).join(','),
    ),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function printInvoice(html: string) {
  const w = window.open('', '_blank', 'width=800,height=900');
  if (!w) return;
  w.document.write(`<!doctype html><html><head><title>Invoice</title><style>
    body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;padding:40px;color:#0f172a;background:#fff;}
    .invoice{max-width:680px;margin:0 auto;}
    .header{display:flex;justify-content:space-between;border-bottom:3px solid #6366f1;padding-bottom:20px;margin-bottom:30px;}
    .brand{font-size:28px;font-weight:800;color:#6366f1;}
    .tag{font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#64748b;}
    .row{display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid #e2e8f0;}
    .label{color:#64748b;font-size:13px;}
    .value{font-weight:600;color:#0f172a;}
    .total{background:#f1f5f9;padding:20px;border-radius:12px;margin-top:20px;font-size:20px;font-weight:800;display:flex;justify-content:space-between;}
    h1{font-size:22px;margin:0 0 4px;}
    h2{font-size:14px;margin:0;color:#64748b;font-weight:500;}
    table{width:100%;border-collapse:collapse;margin:20px 0;}
    th,td{padding:12px;text-align:left;border-bottom:1px solid #e2e8f0;}
    th{background:#f8fafc;font-size:12px;text-transform:uppercase;color:#64748b;letter-spacing:0.5px;}
    td{font-size:14px;}
    .right{text-align:right;}
    .badge{display:inline-block;padding:4px 12px;border-radius:9999px;font-size:11px;font-weight:600;text-transform:uppercase;}
    .badge-paid{background:#dcfce7;color:#166534;}
    .badge-unpaid{background:#fee2e2;color:#991b1b;}
    .badge-pending{background:#fef3c7;color:#92400e;}
    .footer{margin-top:40px;padding-top:20px;border-top:1px solid #e2e8f0;text-align:center;color:#94a3b8;font-size:11px;}
    @media print { body { padding: 20px; } }
  </style></head><body>${html}<script>setTimeout(()=>{window.print();},250);</script></body></html>`);
  w.document.close();
}

export function buildInvoiceHTML(opts: {
  invoiceNo: string;
  date: string;
  tenant: { name: string; email: string; phone?: string };
  room: { number: string; building: string };
  bill: {
    billing_month: string;
    base_rent: number;
    gas_bill: number;
    water_bill: number;
    electricity_bill: number;
    service_charge: number;
    extra_charges: number;
    late_fee: number;
    discount: number;
    total_amount: number;
    status: string;
  };
  org: string;
}) {
  const badgeClass = opts.bill.status === 'paid' ? 'badge-paid' : opts.bill.status === 'pending' ? 'badge-pending' : 'badge-unpaid';
  const lineItems = [
    { label: 'Base Rent', value: opts.bill.base_rent },
    { label: 'Gas Bill', value: opts.bill.gas_bill },
    { label: 'Water Bill', value: opts.bill.water_bill },
    { label: 'Electricity Bill', value: opts.bill.electricity_bill },
    { label: 'Service Charge', value: opts.bill.service_charge },
    { label: 'Extra Charges', value: opts.bill.extra_charges },
    { label: 'Late Fee', value: opts.bill.late_fee },
  ].filter((i) => i.value > 0);
  if (opts.bill.discount > 0) lineItems.push({ label: 'Discount', value: -opts.bill.discount });

  return `
    <div class="invoice">
      <div class="header">
        <div>
          <div class="brand">${opts.org}</div>
          <div class="tag">Building Management Software</div>
        </div>
        <div style="text-align:right">
          <h1>Invoice ${opts.invoiceNo}</h1>
          <div class="tag">${opts.date}</div>
          <div style="margin-top:8px"><span class="badge ${badgeClass}">${opts.bill.status}</span></div>
        </div>
      </div>
      <div style="display:flex;gap:40px;margin-bottom:30px;">
        <div style="flex:1">
          <h2>Billed To</h2>
          <div style="font-weight:600;font-size:16px;margin-top:6px">${opts.tenant.name}</div>
          <div style="color:#64748b;font-size:13px">${opts.tenant.email}</div>
          ${opts.tenant.phone ? `<div style="color:#64748b;font-size:13px">${opts.tenant.phone}</div>` : ''}
        </div>
        <div style="flex:1">
          <h2>Property</h2>
          <div style="font-weight:600;font-size:16px;margin-top:6px">${opts.room.number}</div>
          <div style="color:#64748b;font-size:13px">${opts.room.building}</div>
          <div style="color:#64748b;font-size:13px">Billing month: ${opts.bill.billing_month}</div>
        </div>
      </div>
      <table>
        <thead><tr><th>Description</th><th class="right">Amount (BDT)</th></tr></thead>
        <tbody>
          ${lineItems.map((i) => `<tr><td>${i.label}</td><td class="right">${i.value.toLocaleString('en-US')}</td></tr>`).join('')}
        </tbody>
      </table>
      <div class="total">
        <span>Total Due</span>
        <span>BDT ${opts.bill.total_amount.toLocaleString('en-US')}</span>
      </div>
      <div class="footer">Thank you for your prompt payment. For queries please contact your building manager.</div>
    </div>
  `;
}
