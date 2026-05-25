import { useEffect, useMemo, useRef, useState } from 'react';
import type { AppState, Bill, ChatMessage, HelpToken, Notice, Payment, TicketPriority, TicketStatus, User } from './types';
import { getNeonDbUrl } from './store';
import { Avatar, Badge, BarChart, Button, Card, CardHeader, DonutChart, Dropdown, EmptyState, Field, Input, MetricCard, Modal, Select, StatusBadge, Tabs, Textarea, useDebounced } from './ui';
import { Icon } from './icons';
import { buildInvoiceHTML, downloadCSV, formatDate, formatDateTime, formatMoney, printInvoice, statusTone, timeAgo, priorityTone, mockNidCardUrl, mockProfileAvatarUrl } from './utils';

interface PageProps {
  state: AppState;
  user: User;
  actions: ReturnType<typeof import('./actions').createActions>;
  push: (msg: string, kind?: 'success' | 'error' | 'info' | 'warning') => void;
}

/* ============================================
   DASHBOARD OVERVIEW
   ============================================ */
export function OverviewPage({ state }: PageProps) {
  const stats = useMemo(() => {
    const paidRevenue = state.bills.filter((b) => b.status === 'paid').reduce((s, b) => s + b.total_amount, 0);
    const pendingRevenue = state.bills.filter((b) => b.status === 'pending' || b.status === 'unpaid').reduce((s, b) => s + b.total_amount, 0);
    const occupied = state.rooms.filter((r) => r.current_tenant_id).length;
    const occupancyRate = state.rooms.length ? Math.round((occupied / state.rooms.length) * 100) : 0;
    const pendingPayments = state.payments.filter((p) => p.status === 'pending').length;
    const openTickets = state.helpTokens.filter((t) => t.status !== 'resolved' && t.status !== 'closed').length;
    const totalTenants = state.users.filter((u) => u.role === 'user').length;

    // Monthly revenue (last 6 months)
    const monthlyRevenue: Record<string, number> = {};
    state.bills.filter((b) => b.status === 'paid').forEach((b) => {
      monthlyRevenue[b.billing_month] = (monthlyRevenue[b.billing_month] || 0) + b.total_amount;
    });
    const chartData = Object.entries(monthlyRevenue).slice(-6).map(([label, value]) => ({
      label: label.split(' ')[0].slice(0, 3),
      value,
      tone: 'from-indigo-500 to-violet-400',
    }));

    // Payment methods distribution
    const methodCounts: Record<string, number> = {};
    state.payments.filter((p) => p.status === 'approved').forEach((p) => {
      methodCounts[p.payment_method] = (methodCounts[p.payment_method] || 0) + 1;
    });
    const colors = ['#818cf8', '#34d399', '#fb923c', '#f472b6', '#60a5fa'];
    const donutData = Object.entries(methodCounts).map(([label, value], i) => ({ label, value, color: colors[i % colors.length] }));

    return { paidRevenue, pendingRevenue, occupancyRate, occupied, pendingPayments, openTickets, totalTenants, chartData, donutData };
  }, [state]);

  const recentActivities = state.activities.slice(0, 8);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard icon="money" tone="indigo" label="Total Revenue" value={formatMoney(stats.paidRevenue)} change={`${formatMoney(stats.pendingRevenue)} pending`} />
        <MetricCard icon="building" tone="emerald" label="Occupancy" value={`${stats.occupancyRate}%`} change={`${stats.occupied} of ${state.rooms.length} rooms occupied`} />
        <MetricCard icon="card" tone="amber" label="Pending Payments" value={String(stats.pendingPayments)} change="Awaiting verification" />
        <MetricCard icon="ticket" tone="rose" label="Active Tickets" value={String(stats.openTickets)} change="Requires attention" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Revenue Trend" subtitle="Last 6 months collection" action={<Badge tone="success"><Icon name="trending" className="h-3 w-3" /> +12.5%</Badge>} />
          <div className="p-5">
            {stats.chartData.length > 0 ? <BarChart data={stats.chartData} height={220} /> : <EmptyState title="No data yet" message="Revenue chart will appear here" />}
          </div>
        </Card>

        <Card>
          <CardHeader title="Payment Methods" subtitle="Approved payments" />
          <div className="p-5">
            {stats.donutData.length > 0 ? <DonutChart data={stats.donutData} /> : <EmptyState title="No data" message="Distribution will appear here" />}
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Recent Activity" subtitle="What's happening across your buildings" />
          <div className="divide-y divide-white/[0.04]">
            {recentActivities.map((act) => {
              const actor = state.users.find((u) => u.id === act.actor_id);
              return (
                <div key={act.id} className="flex items-center gap-3 px-5 py-3">
                  {actor && <Avatar user={actor} size="sm" />}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-slate-200"><span className="font-semibold text-white">{actor?.name}</span> {act.description}</p>
                    <p className="text-xs text-slate-500">{timeAgo(act.created_at)}</p>
                  </div>
                  <Badge tone="default">{act.kind.replace(/_/g, ' ')}</Badge>
                </div>
              );
            })}
          </div>
        </Card>

        <Card>
          <CardHeader title="Quick Actions" />
          <div className="space-y-2 p-5">
            <QuickAction icon="bill" label="Generate Bills" desc="Create monthly bills" />
            <QuickAction icon="card" label="Verify Payments" desc={`${stats.pendingPayments} waiting`} />
            <QuickAction icon="users" label="Add Tenant" desc="Onboard new tenant" />
            <QuickAction icon="ticket" label="Support Tickets" desc={`${stats.openTickets} open`} />
          </div>
        </Card>
      </div>
    </div>
  );
}

function QuickAction({ icon, label, desc }: { icon: string; label: string; desc: string }) {
  return (
    <button className="flex w-full items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-left transition hover:border-indigo-400/30 hover:bg-indigo-500/5">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-300">
        <Icon name={icon} className="h-4 w-4" />
      </div>
      <div>
        <p className="text-sm font-semibold text-white">{label}</p>
        <p className="text-xs text-slate-500">{desc}</p>
      </div>
      <Icon name="chevronRight" className="ml-auto h-4 w-4 text-slate-500" />
    </button>
  );
}

function TenantAssignmentDropdown({
  roomId,
  selectedTenant,
  tenants,
  onAssign,
}: {
  roomId: number;
  selectedTenant: User | null;
  tenants: User[];
  onAssign: (roomId: number, tenantId: number | null) => void;
}) {
  return (
    <Dropdown
      align="left"
      trigger={
        <button
          type="button"
          className="flex w-full items-center justify-between rounded-lg border border-white/[0.08] bg-slate-950/45 px-3 py-2 text-left text-xs text-slate-200 transition hover:border-indigo-400/40 hover:bg-indigo-500/10"
        >
          <span className="flex min-w-0 items-center gap-2">
            {selectedTenant ? (
              <>
                <Avatar user={selectedTenant} size="sm" />
                <span className="truncate font-medium text-white">{selectedTenant.name}</span>
              </>
            ) : (
              <>
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-700/60 text-slate-300">
                  <Icon name="home" className="h-3.5 w-3.5" />
                </span>
                <span className="font-medium text-slate-300">Vacant</span>
              </>
            )}
          </span>
          <Icon name="chevronDown" className="h-3.5 w-3.5 text-slate-500" />
        </button>
      }
    >
      {(close) => (
        <div className="w-64 max-h-72 overflow-y-auto p-1">
          <button
            type="button"
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-slate-200 transition hover:bg-white/[0.06]"
            onClick={() => {
              onAssign(roomId, null);
              close();
            }}
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-700/70 text-slate-300">
              <Icon name="home" className="h-4 w-4" />
            </span>
            <span>
              <span className="block font-medium text-white">Vacant</span>
              <span className="block text-xs text-slate-500">Clear room assignment</span>
            </span>
          </button>
          <div className="my-1 h-px bg-white/[0.06]" />
          {tenants.map((tenant) => (
            <button
              key={tenant.id}
              type="button"
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition hover:bg-indigo-500/10"
              onClick={() => {
                onAssign(roomId, tenant.id);
                close();
              }}
            >
              <Avatar user={tenant} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-white">{tenant.name}</span>
                <span className="block truncate text-xs text-slate-500">{tenant.email}</span>
              </span>
              {selectedTenant?.id === tenant.id && <Icon name="check" className="h-4 w-4 text-emerald-300" />}
            </button>
          ))}
        </div>
      )}
    </Dropdown>
  );
}

/* ============================================
   PROPERTIES PAGE
   ============================================ */
export function PropertiesPage({ state, actions }: PageProps) {
  const [showAddBuilding, setShowAddBuilding] = useState(false);
  const [showAddRoom, setShowAddRoom] = useState<number | null>(null);
  const [selectedBuilding, setSelectedBuilding] = useState<number | 'all'>('all');

  const tenants = state.users.filter((u) => u.role === 'user');
  const filteredRooms = selectedBuilding === 'all' ? state.rooms : state.rooms.filter((r) => r.building_id === selectedBuilding);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs<number | 'all'>
          tabs={[{ id: 'all', label: 'All Buildings', count: state.rooms.length }, ...state.buildings.map((b) => ({ id: b.id, label: b.name, count: state.rooms.filter((r) => r.building_id === b.id).length }))]}
          active={selectedBuilding}
          onChange={setSelectedBuilding}
        />
        <Button onClick={() => setShowAddBuilding(true)}><Icon name="plus" className="h-4 w-4" /> Add Building</Button>
      </div>

      <div className="grid gap-6">
        {state.buildings
          .filter((b) => selectedBuilding === 'all' || b.id === selectedBuilding)
          .map((building) => {
            const buildingRooms = state.rooms.filter((r) => r.building_id === building.id);
            const occupied = buildingRooms.filter((r) => r.current_tenant_id).length;
            return (
              <Card key={building.id}>
                <CardHeader
                  title={building.name}
                  subtitle={building.address}
                  action={
                    <div className="flex items-center gap-3">
                      <Badge tone="info">{building.floors} floors</Badge>
                      <Badge tone="success">{occupied}/{buildingRooms.length} occupied</Badge>
                      <Button size="sm" variant="secondary" onClick={() => setShowAddRoom(building.id)}>
                        <Icon name="plus" className="h-3.5 w-3.5" /> Room
                      </Button>
                    </div>
                  }
                />
                <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {buildingRooms.map((room) => {
                    const tenant = state.users.find((u) => u.id === room.current_tenant_id);
                    const latestBill = state.bills.find((b) => b.room_id === room.id);
                    return (
                      <Card key={room.id} className="relative bg-white/[0.03] p-4">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="text-lg font-bold text-white">{room.room_number}</p>
                            <p className="text-xs text-slate-500">Floor {room.floor_number} · {room.size_sqft} sqft</p>
                          </div>
                          {tenant ? <Badge tone="success">Occupied</Badge> : <Badge tone="default">Vacant</Badge>}
                        </div>
                        <div className="my-3 flex items-baseline gap-1">
                          <span className="text-lg font-bold text-white">{formatMoney(room.base_rent)}</span>
                          <span className="text-xs text-slate-500">/month</span>
                        </div>
                        {tenant ? (
                          <div className="mb-3 flex items-center gap-2 rounded-lg bg-white/[0.03] p-2">
                            <Avatar user={tenant} size="sm" />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-medium text-white">{tenant.name}</p>
                              <p className="text-[10px] text-slate-500">Since {tenant.joined_at && formatDate(tenant.joined_at)}</p>
                            </div>
                          </div>
                        ) : (
                          <div className="mb-3 rounded-lg border border-dashed border-white/[0.08] p-2 text-center text-xs text-slate-500">No tenant assigned</div>
                        )}
                        <TenantAssignmentDropdown
                          roomId={room.id}
                          selectedTenant={tenant ?? null}
                          tenants={tenants}
                          onAssign={actions.assignTenant}
                        />
                        {latestBill && <div className="mt-2 flex items-center justify-between text-xs"><span className="text-slate-500">Latest bill</span><StatusBadge status={latestBill.status} /></div>}
                      </Card>
                    );
                  })}
                  {buildingRooms.length === 0 && (
                    <div className="col-span-full">
                      <EmptyState icon="building" title="No rooms yet" message="Add the first room to this building" action={<Button size="sm" onClick={() => setShowAddRoom(building.id)}>Add Room</Button>} />
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        {filteredRooms.length === 0 && state.buildings.length > 0 && (
          <EmptyState icon="building" title="No rooms found" message="Try selecting a different building" />
        )}
      </div>

      <Modal open={showAddBuilding} onClose={() => setShowAddBuilding(false)} title="Add new building">
        <form onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          actions.addBuilding(String(fd.get('name')), String(fd.get('address')), Number(fd.get('floors')));
          setShowAddBuilding(false);
        }} className="space-y-4">
          <Field label="Building name"><Input name="name" required placeholder="e.g. Rahman Tower" /></Field>
          <Field label="Address"><Textarea name="address" required rows={3} placeholder="Full address" /></Field>
          <Field label="Number of floors"><Input name="floors" type="number" min="1" defaultValue="5" required /></Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowAddBuilding(false)}>Cancel</Button>
            <Button type="submit">Create Building</Button>
          </div>
        </form>
      </Modal>

      <Modal open={showAddRoom !== null} onClose={() => setShowAddRoom(null)} title="Add new room">
        <form onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          actions.addRoom(showAddRoom!, String(fd.get('room_number')), Number(fd.get('floor_number')), Number(fd.get('size_sqft')), Number(fd.get('base_rent')));
          setShowAddRoom(null);
        }} className="space-y-4">
          <Field label="Room number"><Input name="room_number" required placeholder="e.g. A-103" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Floor"><Input name="floor_number" type="number" min="0" required /></Field>
            <Field label="Size (sqft)"><Input name="size_sqft" type="number" min="100" defaultValue="1000" required /></Field>
          </div>
          <Field label="Base rent (BDT)"><Input name="base_rent" type="number" min="0" defaultValue="15000" required /></Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowAddRoom(null)}>Cancel</Button>
            <Button type="submit">Create Room</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

/* ============================================
   BILLING PAGE
   ============================================ */
export function BillingPage({ state, actions, push }: PageProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [showBulk, setShowBulk] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unpaid' | 'pending' | 'paid'>('all');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounced(search, 200);
  const [selectedBill, setSelectedBill] = useState<Bill | null>(null);

  const filteredBills = useMemo(() => {
    let bills = state.bills;
    if (filter !== 'all') bills = bills.filter((b) => b.status === filter);
    if (debouncedSearch) {
      const q = debouncedSearch.toLowerCase();
      bills = bills.filter((b) => {
        const tenant = state.users.find((u) => u.id === b.user_id);
        const room = state.rooms.find((r) => r.id === b.room_id);
        return (
          tenant?.name.toLowerCase().includes(q) ||
          room?.room_number.toLowerCase().includes(q) ||
          b.billing_month.toLowerCase().includes(q)
        );
      });
    }
    return bills;
  }, [state.bills, state.users, state.rooms, filter, debouncedSearch]);

  const exportCSV = () => {
    const rows = filteredBills.map((b) => {
      const tenant = state.users.find((u) => u.id === b.user_id);
      const room = state.rooms.find((r) => r.id === b.room_id);
      return {
        invoice: `INV-${b.id.toString().padStart(5, '0')}`,
        tenant: tenant?.name ?? '',
        room: room?.room_number ?? '',
        month: b.billing_month,
        rent: b.base_rent,
        gas: b.gas_bill,
        water: b.water_bill,
        electricity: b.electricity_bill,
        service: b.service_charge,
        extra: b.extra_charges,
        late_fee: b.late_fee,
        discount: b.discount,
        total: b.total_amount,
        status: b.status,
      };
    });
    downloadCSV(`bills-${new Date().toISOString().slice(0, 10)}.csv`, rows);
    push('CSV exported');
  };

  const printBill = (bill: Bill) => {
    const tenant = state.users.find((u) => u.id === bill.user_id);
    const room = state.rooms.find((r) => r.id === bill.room_id);
    const building = state.buildings.find((b) => b.id === room?.building_id);
    if (!tenant || !room || !building) return;
    const html = buildInvoiceHTML({
      invoiceNo: `INV-${bill.id.toString().padStart(5, '0')}`,
      date: formatDate(bill.created_at),
      tenant: { name: tenant.name, email: tenant.email, phone: tenant.phone },
      room: { number: room.room_number, building: building.name },
      bill,
      org: state.settings.organization_name,
    });
    printInvoice(html);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          tabs={[
            { id: 'all', label: 'All', count: state.bills.length },
            { id: 'unpaid', label: 'Unpaid', count: state.bills.filter((b) => b.status === 'unpaid').length },
            { id: 'pending', label: 'Pending', count: state.bills.filter((b) => b.status === 'pending').length },
            { id: 'paid', label: 'Paid', count: state.bills.filter((b) => b.status === 'paid').length },
          ]}
          active={filter}
          onChange={setFilter}
        />
        <div className="flex items-center gap-2">
          <div className="relative">
            <Icon name="search" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search bills…" className="pl-9 w-56" />
          </div>
          <Button variant="secondary" onClick={exportCSV}><Icon name="download" className="h-4 w-4" /> Export</Button>
          <Button variant="secondary" onClick={() => setShowBulk(true)}><Icon name="sparkles" className="h-4 w-4" /> Bulk</Button>
          <Button onClick={() => setShowCreate(true)}><Icon name="plus" className="h-4 w-4" /> New Bill</Button>
        </div>
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px]">
            <thead>
              <tr className="border-b border-white/[0.06] bg-white/[0.02] text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Invoice</th>
                <th className="px-5 py-3">Tenant</th>
                <th className="px-5 py-3">Room</th>
                <th className="px-5 py-3">Month</th>
                <th className="px-5 py-3">Due Date</th>
                <th className="px-5 py-3 text-right">Amount</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {filteredBills.map((bill) => {
                const tenant = state.users.find((u) => u.id === bill.user_id);
                const room = state.rooms.find((r) => r.id === bill.room_id);
                return (
                  <tr key={bill.id} className="hover:bg-white/[0.02]">
                    <td className="px-5 py-3 font-mono text-xs text-slate-400">INV-{bill.id.toString().padStart(5, '0')}</td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        {tenant && <Avatar user={tenant} size="sm" />}
                        <div>
                          <p className="text-sm font-semibold text-white">{tenant?.name}</p>
                          <p className="text-xs text-slate-500">{tenant?.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-sm text-slate-300">{room?.room_number}</td>
                    <td className="px-5 py-3 text-sm text-slate-300">{bill.billing_month}</td>
                    <td className="px-5 py-3 text-sm text-slate-400">{formatDate(bill.due_date)}</td>
                    <td className="px-5 py-3 text-right text-sm font-bold text-white">{formatMoney(bill.total_amount)}</td>
                    <td className="px-5 py-3"><StatusBadge status={bill.status} /></td>
                    <td className="px-5 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => setSelectedBill(bill)} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.05] hover:text-white" title="View"><Icon name="eye" className="h-4 w-4" /></button>
                        <button onClick={() => printBill(bill)} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.05] hover:text-white" title="Print"><Icon name="print" className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredBills.length === 0 && (
                <tr><td colSpan={8}><EmptyState icon="bill" title="No bills found" message="Try adjusting your filters or create a new bill" /></td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <CreateBillModal open={showCreate} onClose={() => setShowCreate(false)} state={state} actions={actions} />
      <BulkBillModal open={showBulk} onClose={() => setShowBulk(false)} state={state} actions={actions} push={push} />
      <BillDetailModal bill={selectedBill} onClose={() => setSelectedBill(null)} state={state} onPrint={printBill} />
    </div>
  );
}

function CreateBillModal({ open, onClose, state, actions }: { open: boolean; onClose: () => void; state: AppState; actions: PageProps['actions'] }) {
  const [roomId, setRoomId] = useState<number | ''>('');
  const occupiedRooms = state.rooms.filter((r) => r.current_tenant_id);
  const selectedRoom = state.rooms.find((r) => r.id === roomId);

  return (
    <Modal open={open} onClose={onClose} title="Generate Bill" size="lg">
      <form onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        actions.generateBill({
          roomId: Number(fd.get('roomId')),
          month: String(fd.get('month')),
          dueDate: String(fd.get('dueDate')),
          base_rent: Number(fd.get('base_rent')),
          gas_bill: Number(fd.get('gas_bill')),
          water_bill: Number(fd.get('water_bill')),
          electricity_bill: Number(fd.get('electricity_bill')),
          service_charge: Number(fd.get('service_charge')),
          extra_charges: Number(fd.get('extra_charges')),
          discount: Number(fd.get('discount')),
          notes: String(fd.get('notes') || ''),
        });
        onClose();
      }} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Room (occupied)">
            <Select name="roomId" value={roomId} onChange={(e) => setRoomId(e.target.value ? Number(e.target.value) : '')} required className="h-10 text-sm">
              <option value="">Select room</option>
              {occupiedRooms.map((r) => {
                const t = state.users.find((u) => u.id === r.current_tenant_id);
                const b = state.buildings.find((b) => b.id === r.building_id);
                return <option key={r.id} value={r.id}>{b?.name} · {r.room_number} · {t?.name}</option>;
              })}
            </Select>
          </Field>
          <Field label="Billing Month"><Input name="month" defaultValue="June 2026" required className="h-10" /></Field>
        </div>
        
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Due Date"><Input name="dueDate" type="date" defaultValue={new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10)} required className="h-10" /></Field>
          <Field label="Discount (BDT)"><Input name="discount" type="number" defaultValue="0" min="0" className="h-10" /></Field>
        </div>

        <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 bg-white/[0.02] p-3 rounded-xl border border-white/5">
          <Field label="Base Rent"><Input name="base_rent" type="number" defaultValue={selectedRoom?.base_rent ?? 15000} min="0" required className="h-9 text-xs" /></Field>
          <Field label="Gas"><Input name="gas_bill" type="number" defaultValue="1080" min="0" className="h-9 text-xs" /></Field>
          <Field label="Water"><Input name="water_bill" type="number" defaultValue="500" min="0" className="h-9 text-xs" /></Field>
          <Field label="Electricity"><Input name="electricity_bill" type="number" defaultValue="1200" min="0" className="h-9 text-xs" /></Field>
          <Field label="Service Charge"><Input name="service_charge" type="number" defaultValue="300" min="0" className="h-9 text-xs" /></Field>
          <Field label="Extra"><Input name="extra_charges" type="number" defaultValue="0" min="0" className="h-9 text-xs" /></Field>
        </div>

        <Field label="Notes (Optional)"><Input name="notes" placeholder="Add notes here" className="h-10" /></Field>

        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="ghost" className="px-6" onClick={onClose}>Cancel</Button>
          <Button type="submit" className="px-8">Generate Bill</Button>
        </div>
      </form>
    </Modal>
  );
}

function BulkBillModal({ open, onClose, state, actions, push }: { open: boolean; onClose: () => void; state: AppState; actions: PageProps['actions']; push: PageProps['push'] }) {
  const [month, setMonth] = useState('June 2026');
  const [gas, setGas] = useState(1080);
  const [water, setWater] = useState(500);
  const [elec, setElec] = useState(1200);
  const [service, setService] = useState(300);
  const occupiedRooms = state.rooms.filter((r) => r.current_tenant_id);

  const handleBulk = () => {
    let created = 0;
    occupiedRooms.forEach((room) => {
      const result = actions.generateBill({
        roomId: room.id,
        month,
        dueDate: new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10),
        base_rent: room.base_rent,
        gas_bill: gas,
        water_bill: water,
        electricity_bill: elec,
        service_charge: service,
        extra_charges: 0,
        discount: 0,
        silent: true,
      });
      if (result) created++;
    });
    push(`Generated ${created} bills for ${month}`);
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Bulk Generate Bills" size="lg">
      <div className="space-y-3">
        <div className="rounded-xl border border-indigo-400/20 bg-indigo-500/10 p-3 text-xs text-indigo-100 flex items-start gap-2">
          <Icon name="sparkles" className="h-4 w-4 mt-0.5 shrink-0 text-indigo-400" /> 
          <p>Generating bills for <strong>{occupiedRooms.length}</strong> occupied rooms using base rent + shared utilities.</p>
        </div>
        
        <Field label="Billing Month"><Input value={month} onChange={(e) => setMonth(e.target.value)} required className="h-10" /></Field>
        
        <div className="grid gap-2 grid-cols-2 sm:grid-cols-4">
          <Field label="Gas"><Input type="number" value={gas} onChange={(e) => setGas(Number(e.target.value))} className="h-9 text-xs" /></Field>
          <Field label="Water"><Input type="number" value={water} onChange={(e) => setWater(Number(e.target.value))} className="h-9 text-xs" /></Field>
          <Field label="Elec (avg)"><Input type="number" value={elec} onChange={(e) => setElec(Number(e.target.value))} className="h-9 text-xs" /></Field>
          <Field label="Service"><Input type="number" value={service} onChange={(e) => setService(Number(e.target.value))} className="h-9 text-xs" /></Field>
        </div>

        <div className="rounded-xl border border-white/5 bg-black/20 p-3">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Preview</p>
          <div className="max-h-32 space-y-1 overflow-y-auto pr-1">
            {occupiedRooms.map((r) => {
              const t = state.users.find((u) => u.id === r.current_tenant_id);
              const total = r.base_rent + gas + water + elec + service;
              return (
                <div key={r.id} className="flex items-center justify-between text-xs border-b border-white/5 py-1">
                  <span className="text-slate-400">{r.room_number} · {t?.name}</span>
                  <span className="font-mono font-bold text-white">{formatMoney(total)}</span>
                </div>
              );
            })}
          </div>
        </div>
        
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="ghost" className="px-6" onClick={onClose}>Cancel</Button>
          <Button variant="success" className="px-8" onClick={handleBulk}>Generate {occupiedRooms.length} Bills</Button>
        </div>
      </div>
    </Modal>
  );
}

function BillDetailModal({ bill, onClose, state, onPrint }: { bill: Bill | null; onClose: () => void; state: AppState; onPrint: (b: Bill) => void }) {
  if (!bill) return null;
  const tenant = state.users.find((u) => u.id === bill.user_id);
  const room = state.rooms.find((r) => r.id === bill.room_id);
  const building = state.buildings.find((b) => b.id === room?.building_id);
  const payments = state.payments.filter((p) => p.bill_id === bill.id);

  const lineItems = [
    { label: 'Base Rent', value: bill.base_rent },
    { label: 'Gas Bill', value: bill.gas_bill },
    { label: 'Water Bill', value: bill.water_bill },
    { label: 'Electricity', value: bill.electricity_bill },
    { label: 'Service Charge', value: bill.service_charge },
    { label: 'Extra Charges', value: bill.extra_charges },
    { label: 'Late Fee', value: bill.late_fee },
  ].filter((i) => i.value > 0);

  return (
    <Modal open={!!bill} onClose={onClose} title={`Invoice INV-${bill.id.toString().padStart(5, '0')}`} size="lg">
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-500">Billed to</p>
            <p className="mt-1 font-semibold text-white">{tenant?.name}</p>
            <p className="text-sm text-slate-400">{tenant?.email}</p>
          </div>
          <div className="text-right">
            <p className="text-xs uppercase tracking-wider text-slate-500">Property</p>
            <p className="mt-1 font-semibold text-white">{room?.room_number}</p>
            <p className="text-sm text-slate-400">{building?.name}</p>
          </div>
        </div>

        <Card className="bg-white/[0.03] p-4">
          <table className="w-full text-sm">
            <tbody className="divide-y divide-white/[0.06]">
              {lineItems.map((item) => (
                <tr key={item.label}>
                  <td className="py-2 text-slate-300">{item.label}</td>
                  <td className="py-2 text-right font-medium text-white">{formatMoney(item.value)}</td>
                </tr>
              ))}
              {bill.discount > 0 && (
                <tr><td className="py-2 text-emerald-300">Discount</td><td className="py-2 text-right font-medium text-emerald-300">- {formatMoney(bill.discount)}</td></tr>
              )}
            </tbody>
            <tfoot>
              <tr><td className="border-t border-white/[0.1] pt-3 font-bold text-white">Total</td><td className="border-t border-white/[0.1] pt-3 text-right text-lg font-bold text-white">{formatMoney(bill.total_amount)}</td></tr>
            </tfoot>
          </table>
        </Card>

        {payments.length > 0 && (
          <Card className="p-4">
            <p className="mb-3 text-xs font-medium uppercase tracking-wider text-slate-500">Payment History</p>
            <div className="space-y-2">
              {payments.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-lg bg-white/[0.02] p-3 text-sm">
                  <div>
                    <p className="font-medium text-white">{p.payment_method} · <span className="font-mono text-xs text-indigo-300">{p.transaction_id}</span></p>
                    <p className="text-xs text-slate-500">{formatDateTime(p.submitted_at)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-white">{formatMoney(p.amount_paid)}</span>
                    <StatusBadge status={p.status} />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}

        <div className="flex justify-between gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>Close</Button>
          <Button variant="secondary" onClick={() => onPrint(bill)}><Icon name="print" className="h-4 w-4" /> Print Invoice</Button>
        </div>
      </div>
    </Modal>
  );
}

/* ============================================
   PAYMENTS PAGE (Admin/Manager/Collector view)
   ============================================ */
export function PaymentsPage({ state, actions, push }: PageProps) {
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);
  const [rejectModal, setRejectModal] = useState<Payment | null>(null);

  const filteredPayments = useMemo(() => {
    if (filter === 'all') return state.payments;
    return state.payments.filter((p) => p.status === filter);
  }, [state.payments, filter]);

  const exportCSV = () => {
    const rows = filteredPayments.map((p) => {
      const tenant = state.users.find((u) => u.id === p.user_id);
      return {
        id: p.id,
        tenant: tenant?.name ?? '',
        method: p.payment_method,
        transaction_id: p.transaction_id,
        amount: p.amount_paid,
        status: p.status,
        submitted: formatDateTime(p.submitted_at),
      };
    });
    downloadCSV(`payments-${new Date().toISOString().slice(0, 10)}.csv`, rows);
    push('Payments exported');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          tabs={[
            { id: 'pending', label: 'Pending', count: state.payments.filter((p) => p.status === 'pending').length },
            { id: 'approved', label: 'Approved', count: state.payments.filter((p) => p.status === 'approved').length },
            { id: 'rejected', label: 'Rejected', count: state.payments.filter((p) => p.status === 'rejected').length },
            { id: 'all', label: 'All', count: state.payments.length },
          ]}
          active={filter}
          onChange={setFilter}
        />
        <Button variant="secondary" onClick={exportCSV}><Icon name="download" className="h-4 w-4" /> Export</Button>
      </div>

      {filter === 'pending' && filteredPayments.length > 0 ? (
        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {filteredPayments.map((p) => {
            const tenant = state.users.find((u) => u.id === p.user_id);
            const bill = state.bills.find((b) => b.id === p.bill_id);
            const room = state.rooms.find((r) => r.id === bill?.room_id);
            return (
              <Card key={p.id} className="overflow-hidden">
                <div className="flex items-center justify-between border-b border-white/[0.06] bg-amber-500/5 px-4 py-2">
                  <div className="flex items-center gap-2">
                    {tenant && <Avatar user={tenant} size="sm" />}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-white">{tenant?.name}</p>
                      <p className="text-[10px] text-slate-500">{room?.room_number} · {bill?.billing_month}</p>
                    </div>
                  </div>
                  <Badge tone="warning" className="px-1.5 py-0.5 text-[9px]">Pending</Badge>
                </div>
                <div className="p-3">
                  <div className="mb-2 flex items-baseline justify-between">
                    <span className="text-[10px] text-slate-500 uppercase tracking-wider">Amount</span>
                    <span className="text-xl font-black text-emerald-400">{formatMoney(p.amount_paid)}</span>
                  </div>
                  <div className="mb-3 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
                    <div className="flex justify-between border-b border-white/5 pb-1"><span className="text-slate-500">Method</span><span className="text-white font-medium">{p.payment_method}</span></div>
                    <div className="flex justify-between border-b border-white/5 pb-1"><span className="text-slate-500">TrxID</span><span className="text-indigo-300 font-mono">{p.transaction_id.slice(0, 8)}..</span></div>
                    <div className="col-span-2 flex justify-between pt-1"><span className="text-slate-500">Submitted</span><span className="text-slate-400">{timeAgo(p.submitted_at)}</span></div>
                  </div>
                  <div className="mb-3 overflow-hidden rounded-lg border border-white/10 bg-slate-950">
                    <img src={p.screenshot_url} alt="Receipt" className="h-32 w-full cursor-pointer object-contain transition-opacity hover:opacity-80" onClick={() => setSelectedPayment(p)} />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="success" size="sm" className="py-2" onClick={() => actions.verifyPayment(p.id, 'approved')}><Icon name="check" className="h-3.5 w-3.5" /> Approve</Button>
                    <Button variant="danger" size="sm" className="py-2" onClick={() => setRejectModal(p)}><Icon name="x" className="h-3.5 w-3.5" /> Reject</Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px]">
              <thead>
                <tr className="border-b border-white/[0.06] bg-white/[0.02] text-left text-xs font-medium uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Tenant</th>
                  <th className="px-5 py-3">Method</th>
                  <th className="px-5 py-3">Transaction</th>
                  <th className="px-5 py-3">Submitted</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {filteredPayments.map((p) => {
                  const tenant = state.users.find((u) => u.id === p.user_id);
                  return (
                    <tr key={p.id} className="hover:bg-white/[0.02]">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          {tenant && <Avatar user={tenant} size="sm" />}
                          <span className="text-sm font-medium text-white">{tenant?.name}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-sm text-slate-300">{p.payment_method}</td>
                      <td className="px-5 py-3 font-mono text-xs text-indigo-300">{p.transaction_id}</td>
                      <td className="px-5 py-3 text-sm text-slate-400">{timeAgo(p.submitted_at)}</td>
                      <td className="px-5 py-3 text-right text-sm font-bold text-white">{formatMoney(p.amount_paid)}</td>
                      <td className="px-5 py-3"><StatusBadge status={p.status} /></td>
                      <td className="px-5 py-3 text-right">
                        <button onClick={() => setSelectedPayment(p)} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.05] hover:text-white">
                          <Icon name="eye" className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filteredPayments.length === 0 && (
                  <tr><td colSpan={7}><EmptyState icon="card" title="No payments" message="No payments match your filter" /></td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={!!selectedPayment} onClose={() => setSelectedPayment(null)} title="Payment details" size="md">
        {selectedPayment && <PaymentDetail payment={selectedPayment} state={state} />}
      </Modal>

      <Modal open={!!rejectModal} onClose={() => setRejectModal(null)} title="Reject payment">
        {rejectModal && (
          <form onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            actions.verifyPayment(rejectModal.id, 'rejected', String(fd.get('reason')));
            setRejectModal(null);
          }} className="space-y-4">
            <Field label="Rejection reason"><Textarea name="reason" rows={3} placeholder="Tell the tenant why this payment is being rejected" required /></Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setRejectModal(null)}>Cancel</Button>
              <Button type="submit" variant="danger">Reject Payment</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

function PaymentDetail({ payment, state }: { payment: Payment; state: AppState }) {
  const tenant = state.users.find((u) => u.id === payment.user_id);
  const bill = state.bills.find((b) => b.id === payment.bill_id);
  const verifier = state.users.find((u) => u.id === payment.verified_by);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-6 bg-[#0a0f1c] p-4 rounded-xl border border-white/5">
        <div>
          <p className="text-[10px] uppercase tracking-widest text-slate-500 mb-1">Payer Details</p>
          <div className="flex items-center gap-2">
            {tenant && <Avatar user={tenant} size="sm" />}
            <span className="font-bold text-white">{tenant?.name}</span>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[10px] uppercase tracking-widest text-slate-500 mb-1">Amount Verified</p>
          <p className="text-2xl font-black text-emerald-400">{formatMoney(payment.amount_paid)}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-widest text-slate-500 mb-1">Method</p>
          <Badge tone="info">{payment.payment_method}</Badge>
        </div>
        <div className="text-right">
          <p className="text-[10px] uppercase tracking-widest text-slate-500 mb-1">Transaction ID</p>
          <code className="text-indigo-300 font-mono text-xs">{payment.transaction_id}</code>
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-[10px] uppercase tracking-widest text-slate-500 ml-1">Receipt Screenshot</p>
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-black/40 shadow-inner group">
          <img 
            src={payment.screenshot_url} 
            alt="Receipt" 
            className="w-full max-h-[500px] object-contain transition-transform duration-500 group-hover:scale-[1.02]" 
          />
        </div>
      </div>

      <div className="divide-y divide-white/5 border-t border-white/5 pt-2">
        <div className="py-3 flex justify-between text-sm">
          <span className="text-slate-500">Billing Month</span>
          <span className="text-white font-medium">{bill?.billing_month}</span>
        </div>
        {verifier && (
          <div className="py-3 flex justify-between text-sm">
            <span className="text-slate-500">Verified By</span>
            <span className="text-white font-medium">{verifier.name} ({timeAgo(payment.verified_at!)})</span>
          </div>
        )}
        {payment.rejection_reason && (
          <div className="py-3">
            <p className="text-xs text-rose-400 mb-1">Rejection Reason</p>
            <p className="text-sm text-slate-300 bg-rose-500/5 p-3 rounded-lg border border-rose-500/10">{payment.rejection_reason}</p>
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================
   PEOPLE PAGE
   ============================================ */
export function PeoplePage({ state, user, actions, push }: PageProps) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'manager' | 'collector' | 'user'>('all');
  const [showAdd, setShowAdd] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [profileImage, setProfileImage] = useState('');
  const [nidImage, setNidImage] = useState('');
  const debouncedSearch = useDebounced(search, 200);

  const filtered = useMemo(() => {
    let users = state.users;
    if (roleFilter !== 'all') users = users.filter((u) => u.role === roleFilter);
    if (debouncedSearch) {
      const q = debouncedSearch.toLowerCase();
      users = users.filter((u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
    }
    return users;
  }, [state.users, roleFilter, debouncedSearch]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          tabs={[
            { id: 'all', label: 'Everyone', count: state.users.length },
            { id: 'user', label: 'Tenants', count: state.users.filter((u) => u.role === 'user').length },
            { id: 'manager', label: 'Managers', count: state.users.filter((u) => u.role === 'manager').length },
            { id: 'collector', label: 'Collectors', count: state.users.filter((u) => u.role === 'collector').length },
            { id: 'admin', label: 'Admins', count: state.users.filter((u) => u.role === 'admin').length },
          ]}
          active={roleFilter}
          onChange={setRoleFilter}
        />
        <div className="flex items-center gap-2">
          <div className="relative">
            <Icon name="search" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search users…" className="pl-9 w-56" />
          </div>
          <Button onClick={() => setShowAdd(true)}><Icon name="plus" className="h-4 w-4" /> Add User</Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((u) => {
          const room = state.rooms.find((r) => r.current_tenant_id === u.id);
          const unpaidBills = state.bills.filter((b) => b.user_id === u.id && b.status !== 'paid').length;
          return (
            <div key={u.id} onClick={() => setSelectedUser(u)}>
              <Card className="group cursor-pointer transition-all hover:border-indigo-400/30 hover:bg-white/[0.02] p-5">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <Avatar user={u} size="lg" />
                    <div>
                      <p className="font-semibold text-white">{u.name}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </div>
                  </div>
                  <Badge tone={u.role === 'admin' ? 'danger' : u.role === 'manager' ? 'info' : u.role === 'collector' ? 'warning' : 'violet'}>{u.role}</Badge>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                  {u.phone && <div><p className="text-slate-500">Phone</p><p className="font-medium text-slate-300">{u.phone}</p></div>}
                  {u.nid_number && <div><p className="text-slate-500">NID</p><p className="font-medium text-slate-300">{u.nid_number}</p></div>}
                  {room && <div><p className="text-slate-500">Room</p><p className="font-medium text-slate-300">{room.room_number}</p></div>}
                  {u.role === 'user' && unpaidBills > 0 && <div><p className="text-slate-500">Unpaid</p><p className="font-medium text-rose-300">{unpaidBills} bills</p></div>}
                </div>
              </Card>
            </div>
          );
        })}
      </div>

      <Modal open={showAdd} onClose={() => { setShowAdd(false); setProfileImage(''); setNidImage(''); }} title="Add new user" size="lg">
        <form onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          actions.addUser({
            name: String(fd.get('name')),
            email: String(fd.get('email')),
            phone: String(fd.get('phone')),
            nid: String(fd.get('nid')),
            role: fd.get('role') as User['role'],
            password: String(fd.get('password') || ''),
            profile_image_url: profileImage || undefined,
            nid_image_url: nidImage || undefined,
          });
          setShowAdd(false);
          setProfileImage('');
          setNidImage('');
        }} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="md:col-span-2 space-y-4">
              <Field label="Full name"><Input name="name" required /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Email"><Input name="email" type="email" required /></Field>
                <Field label="Phone (Used as User ID)"><Input name="phone" type="tel" placeholder="+880…" required /></Field>
              </div>
              <Field label="Password"><Input name="password" type="text" placeholder="Set temporary password" /></Field>
              <Field label="NID number"><Input name="nid" /></Field>
              <Field label="Role">
                <Select name="role" defaultValue="user">
                  <option value="user">Tenant</option>
                  <option value="collector">Collector</option>
                  <option value="manager">Manager</option>
                  <option value="admin">Admin</option>
                </Select>
              </Field>
            </div>

            <div className="flex flex-col gap-4">
              <Field label="Profile Image">
                <label className="flex h-28 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-white/[0.02] p-2 text-center transition hover:border-indigo-400/30 hover:bg-indigo-500/5">
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const r = new FileReader();
                    r.onload = () => setProfileImage(String(r.result));
                    r.readAsDataURL(f);
                  }} />
                  {profileImage ? (
                    <div className="relative group w-full h-full">
                      <img src={profileImage} alt="Profile preview" className="w-full h-full object-cover rounded-lg" />
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition rounded-lg">
                        <p className="text-[10px] text-white font-medium">Change Photo</p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center p-2">
                      <Icon name="user" className="mb-1 h-5 w-5 text-slate-500" />
                      <p className="text-[10px] text-slate-400">Click to upload</p>
                    </div>
                  )}
                </label>
              </Field>

              <Field label="NID Card Image">
                <label className="flex h-36 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-white/[0.02] p-2 text-center transition hover:border-indigo-400/30 hover:bg-indigo-500/5">
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const r = new FileReader();
                    r.onload = () => setNidImage(String(r.result));
                    r.readAsDataURL(f);
                  }} />
                  {nidImage ? (
                    <div className="relative group w-full h-full">
                      <img src={nidImage} alt="NID preview" className="w-full h-full object-contain rounded-lg" />
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition rounded-lg">
                        <p className="text-[10px] text-white font-medium">Change Photo</p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center p-2">
                      <Icon name="card" className="mb-1 h-5 w-5 text-slate-500" />
                      <p className="text-[10px] text-slate-400">Click to upload NID</p>
                    </div>
                  )}
                </label>
              </Field>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-white/5">
            <Button type="button" variant="ghost" onClick={() => { setShowAdd(false); setProfileImage(''); setNidImage(''); }}>Cancel</Button>
            <Button type="submit">Create User</Button>
          </div>
        </form>
      </Modal>

      {/* User Detail Modal */}
      <Modal open={!!selectedUser} onClose={() => setSelectedUser(null)} title="User Details" size="lg">
        {selectedUser && (
          <div className="space-y-6">
            <div className="flex items-center gap-4 border-b border-white/5 pb-4">
              <Avatar user={selectedUser} size="lg" />
              <div>
                <h2 className="text-xl font-bold text-white">{selectedUser.name}</h2>
                <p className="text-sm text-slate-400">{selectedUser.email}</p>
                <div className="mt-1 flex items-center gap-2">
                  <Badge tone={selectedUser.role === 'admin' ? 'danger' : selectedUser.role === 'manager' ? 'info' : selectedUser.role === 'collector' ? 'warning' : 'violet'}>
                    {selectedUser.role}
                  </Badge>
                  <Badge tone={selectedUser.status === 'active' ? 'success' : 'default'}>{selectedUser.status}</Badge>
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                <p className="text-xs uppercase tracking-wider text-slate-500">Phone</p>
                <p className="mt-1 text-sm font-medium text-white">{selectedUser.phone ?? 'N/A'}</p>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                <p className="text-xs uppercase tracking-wider text-slate-500">NID Number</p>
                <p className="mt-1 text-sm font-medium text-white">{selectedUser.nid_number ?? 'N/A'}</p>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                <p className="text-xs uppercase tracking-wider text-slate-500">Joined Date</p>
                <p className="mt-1 text-sm font-medium text-white">{formatDate(selectedUser.joined_at)}</p>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 flex items-center justify-between">
                <div>
                  <p className="text-xs uppercase tracking-wider text-slate-500">Login Password (Temp)</p>
                  <p className="mt-1 text-sm font-mono font-bold text-indigo-300">{selectedUser.password}</p>
                </div>
                <Button variant="secondary" size="sm" onClick={() => {
                  navigator.clipboard.writeText(selectedUser.password);
                  push('Password copied to clipboard', 'success');
                }} className="flex items-center gap-1.5 px-3">
                  <Icon name="copy" className="h-3.5 w-3.5" />
                  Copy
                </Button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 border-t border-white/5 pt-4">
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Profile Photo</p>
                <div className="rounded-xl border border-white/10 bg-white/[0.02] p-2 flex items-center justify-center h-48">
                  <img
                    src={selectedUser.profile_image_url || mockProfileAvatarUrl(selectedUser.name, selectedUser.profile_initials, selectedUser.color)}
                    alt="Profile"
                    className="max-h-full max-w-full rounded-lg object-contain"
                  />
                </div>
              </div>
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">NID Card Image</p>
                <div className="rounded-xl border border-white/10 bg-white/[0.02] p-2 flex items-center justify-center h-48">
                  <img
                    src={selectedUser.nid_image_url || mockNidCardUrl(selectedUser.name, selectedUser.nid_number || 'NID-PENDING')}
                    alt="NID Card"
                    className="max-h-full max-w-full rounded-lg object-contain"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-white/5">
              {selectedUser.id !== user.id ? (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Are you sure you want to delete ${selectedUser.name}?`)) {
                      actions.deleteUser(selectedUser.id);
                      setSelectedUser(null);
                    }
                  }}
                  className="rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 border border-rose-500/20 px-4 py-2 text-xs font-semibold transition"
                >
                  Delete User
                </button>
              ) : (
                <div />
              )}
              <Button onClick={() => setSelectedUser(null)}>Close</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

/* ============================================
   SUPPORT PAGE
   ============================================ */
export function SupportPage({ state, user, actions }: PageProps) {
  const [filter, setFilter] = useState<'all' | TicketStatus>('all');
  const [selectedTicket, setSelectedTicket] = useState<HelpToken | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const visibleTickets = useMemo(() => {
    let tickets = user.role === 'user' ? state.helpTokens.filter((t) => t.user_id === user.id) : state.helpTokens;
    if (filter !== 'all') tickets = tickets.filter((t) => t.status === filter);
    return tickets;
  }, [state.helpTokens, user, filter]);

  const isStaff = user.role !== 'user';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          tabs={[
            { id: 'all', label: 'All', count: state.helpTokens.length },
            { id: 'open', label: 'Open', count: state.helpTokens.filter((t) => t.status === 'open').length },
            { id: 'in_progress', label: 'In Progress', count: state.helpTokens.filter((t) => t.status === 'in_progress').length },
            { id: 'resolved', label: 'Resolved', count: state.helpTokens.filter((t) => t.status === 'resolved').length },
          ]}
          active={filter}
          onChange={setFilter}
        />
        <Button onClick={() => setShowCreate(true)}><Icon name="plus" className="h-4 w-4" /> New Ticket</Button>
      </div>

      <div className="grid gap-3">
        {visibleTickets.map((ticket) => {
          const owner = state.users.find((u) => u.id === ticket.user_id);
          return (
            <Card key={ticket.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="mb-2 flex items-center gap-2">
                    <Badge tone={ticket.priority === 'urgent' ? 'danger' : ticket.priority === 'high' ? 'warning' : 'info'}>{ticket.priority}</Badge>
                    <Badge tone="default">{ticket.category}</Badge>
                    <StatusBadge status={ticket.status} />
                  </div>
                  <h3 className="font-semibold text-white">{ticket.title}</h3>
                  <p className="mt-1 text-sm text-slate-400">{ticket.description}</p>
                  <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                    {owner && <><Avatar user={owner} size="sm" /><span>{owner.name}</span></>}
                    <span>·</span>
                    <span>{timeAgo(ticket.created_at)}</span>
                    {ticket.responses.length > 0 && <><span>·</span><span>{ticket.responses.length} {ticket.responses.length === 1 ? 'reply' : 'replies'}</span></>}
                  </div>
                </div>
                <Button variant="secondary" size="sm" onClick={() => setSelectedTicket(ticket)}>View Details</Button>
              </div>
            </Card>
          );
        })}
        {visibleTickets.length === 0 && (
          <EmptyState icon="ticket" title="No tickets found" message="Create one to get started" action={<Button onClick={() => setShowCreate(true)}>New Ticket</Button>} />
        )}
      </div>

      <Modal open={!!selectedTicket} onClose={() => setSelectedTicket(null)} title={selectedTicket?.title ?? ''} size="lg">
        {selectedTicket && <TicketDetail ticket={selectedTicket} state={state} user={user} actions={actions} isStaff={isStaff} onClose={() => setSelectedTicket(null)} />}
      </Modal>

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Create support ticket">
        <form onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          actions.createTicket({
            user_id: user.id,
            title: String(fd.get('title')),
            description: String(fd.get('description')),
            category: fd.get('category') as HelpToken['category'],
            priority: fd.get('priority') as TicketPriority,
          });
          setShowCreate(false);
        }} className="space-y-4">
          <Field label="Title"><Input name="title" required placeholder="Brief summary" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category">
              <Select name="category" defaultValue="other">
                <option value="plumbing">Plumbing</option>
                <option value="electrical">Electrical</option>
                <option value="cleaning">Cleaning</option>
                <option value="security">Security</option>
                <option value="other">Other</option>
              </Select>
            </Field>
            <Field label="Priority">
              <Select name="priority" defaultValue="medium">
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </Select>
            </Field>
          </div>
          <Field label="Description"><Textarea name="description" rows={4} required placeholder="Describe the issue in detail" /></Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setShowCreate(false)}>Cancel</Button>
            <Button type="submit">Create Ticket</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function TicketDetail({ ticket, state, user, actions, isStaff, onClose }: { ticket: HelpToken; state: AppState; user: User; actions: PageProps['actions']; isStaff: boolean; onClose: () => void }) {
  const [reply, setReply] = useState('');

  // Combined messages: original description + responses
  const messages = [
    {
      id: 0,
      user_id: ticket.user_id,
      message: ticket.description,
      created_at: ticket.created_at,
      isOriginal: true,
    },
    ...ticket.responses,
  ];

  return (
    <div className="flex flex-col h-[600px] max-h-[80vh]">
      {/* Header Info */}
      <div className="flex items-center gap-2 mb-4 shrink-0">
        <Badge tone={ticket.priority === 'urgent' ? 'danger' : ticket.priority === 'high' ? 'warning' : 'info'}>{ticket.priority}</Badge>
        <Badge tone="default">{ticket.category}</Badge>
        <StatusBadge status={ticket.status} />
        {isStaff && (
          <div className="ml-auto flex gap-1">
            {(['open', 'in_progress', 'resolved', 'closed'] as TicketStatus[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  actions.updateTicketStatus(ticket.id, s);
                  if (s === 'resolved' || s === 'closed') onClose();
                }}
                className={`rounded-lg border border-white/[0.06] px-2 py-1 text-[10px] uppercase font-bold tracking-wider transition ${
                  ticket.status === s ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30' : 'text-slate-500 hover:bg-white/[0.05]'
                }`}
              >
                {s.replace('_', ' ')}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Chat Area */}
      <div className="flex-1 overflow-y-auto space-y-4 pr-2 mb-4 scroll-smooth">
        {messages.map((m, idx) => {
          const isMe = m.user_id === user.id;
          const author = state.users.find((u) => u.id === m.user_id);
          const showAvatar = idx === 0 || messages[idx - 1].user_id !== m.user_id;

          return (
            <div key={m.id} className={`flex gap-3 ${isMe ? 'flex-row-reverse' : 'flex-row'}`}>
              <div className={`shrink-0 w-8 h-8 ${showAvatar ? 'opacity-100' : 'opacity-0 invisible'}`}>
                {author && <Avatar user={author} size="sm" />}
              </div>
              <div className={`max-w-[80%] space-y-1 ${isMe ? 'items-end' : 'items-start'}`}>
                {showAvatar && (
                  <div className={`flex items-center gap-2 px-1 ${isMe ? 'flex-row-reverse' : 'flex-row'}`}>
                    <span className="text-[11px] font-bold text-slate-300">{author?.name}</span>
                    <span className="text-[10px] text-slate-500">{timeAgo(m.created_at)}</span>
                  </div>
                )}
                <div
                  className={`rounded-2xl px-4 py-2 text-sm shadow-sm ${
                    isMe
                      ? 'bg-indigo-600 text-white rounded-tr-none'
                      : 'bg-white/[0.06] text-slate-200 border border-white/5 rounded-tl-none'
                  }`}
                >
                  {m.message}
                  {'isOriginal' in m && m.isOriginal && (
                    <div className="mt-2 pt-2 border-t border-white/10 italic text-[11px] text-slate-400">
                      Original issue report
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Input Area */}
      {ticket.status !== 'resolved' && ticket.status !== 'closed' ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!reply.trim()) return;
            actions.addTicketResponse(ticket.id, user.id, reply);
            setReply('');
          }}
          className="shrink-0 pt-4 border-t border-white/5"
        >
          <div className="relative flex items-end gap-2 bg-[#020617] rounded-2xl border border-white/10 p-2 focus-within:border-indigo-500/50 transition-all">
            <textarea
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              placeholder="Type your message..."
              rows={1}
              className="flex-1 bg-transparent border-none focus:ring-0 text-sm py-2 px-2 text-white placeholder-slate-500 resize-none max-h-32"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  if (reply.trim()) {
                    actions.addTicketResponse(ticket.id, user.id, reply);
                    setReply('');
                  }
                }
              }}
            />
            <button
              type="submit"
              disabled={!reply.trim()}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500 text-white hover:bg-indigo-400 disabled:opacity-30 disabled:cursor-not-allowed transition-all shrink-0"
            >
              <Icon name="check" className="h-5 w-5" />
            </button>
          </div>
          <p className="mt-2 text-[10px] text-center text-slate-500">
            Press Enter to send, Shift + Enter for new line
          </p>
        </form>
      ) : (
        <div className="shrink-0 py-4 text-center bg-white/[0.03] rounded-xl border border-dashed border-white/10">
          <p className="text-xs text-slate-500">This ticket has been marked as {ticket.status}</p>
        </div>
      )}
    </div>
  );
}

/* ============================================
   TENANT HOME
   ============================================ */
export function TenantHomePage({ state, user, actions, push }: PageProps) {
  const room = state.rooms.find((r) => r.current_tenant_id === user.id);
  const building = state.buildings.find((b) => b.id === room?.building_id);
  const myBills = state.bills.filter((b) => b.user_id === user.id).sort((a, b) => b.id - a.id);
  const currentBill = myBills.find((b) => b.status !== 'paid') ?? myBills[0];
  const paidThisYear = myBills.filter((b) => b.status === 'paid').reduce((s, b) => s + b.total_amount, 0);
  const myTickets = state.helpTokens.filter((t) => t.user_id === user.id);
  const openTickets = myTickets.filter((t) => t.status !== 'resolved' && t.status !== 'closed').length;

  return (
    <div className="space-y-6">
      {/* Welcome Hero */}
      <Card className="relative overflow-hidden p-5 sm:p-6">
        <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="absolute -bottom-16 -left-12 h-40 w-40 rounded-full bg-violet-500/20 blur-3xl" />
        <div className="relative grid gap-4 lg:grid-cols-[1.5fr_1fr] lg:items-center">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-indigo-300">Tenant Dashboard</p>
            <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">{user.name}</h1>
            {room && building ? (
              <p className="mt-1 text-sm text-slate-400">Unit <span className="font-semibold text-white">{room.room_number}</span> · {building.name}</p>
            ) : (
              <p className="mt-1 text-xs text-amber-300">No room assigned. Contact your manager.</p>
            )}
            <div className="mt-4 grid max-w-sm grid-cols-3 gap-2">
              <div className="rounded-lg border border-white/5 bg-white/[0.03] p-2">
                <p className="text-[10px] text-slate-500">Bills Paid</p>
                <p className="text-base font-bold text-white">{myBills.filter((b) => b.status === 'paid').length}</p>
              </div>
              <div className="rounded-lg border border-white/5 bg-white/[0.03] p-2">
                <p className="text-[10px] text-slate-500">Total Paid</p>
                <p className="text-base font-bold text-emerald-400">{formatMoney(paidThisYear)}</p>
              </div>
              <div className="rounded-lg border border-white/5 bg-white/[0.03] p-2">
                <p className="text-[10px] text-slate-500">Tickets</p>
                <p className="text-base font-bold text-amber-400">{openTickets}</p>
              </div>
            </div>
          </div>
          {currentBill && (
            <div className="bg-[#0a0f1c] p-4 rounded-xl border border-white/10 shadow-lg">
              <div className="flex items-center justify-between mb-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{currentBill.billing_month}</p>
                <StatusBadge status={currentBill.status} />
              </div>
              <p className="text-2xl font-black text-white">{formatMoney(currentBill.total_amount)}</p>
              <p className="mt-1 text-[10px] text-slate-500">Payment Due: {formatDate(currentBill.due_date)}</p>
            </div>
          )}
        </div>
      </Card>

      {/* Bill Details + Quick Pay */}
      {currentBill && <TenantPaymentSection bill={currentBill} state={state} user={user} actions={actions} push={push} />}

      {/* Notices */}
      <TenantNoticesSection state={state} user={user} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="My Recent Bills" />
          <div className="divide-y divide-white/[0.04]">
            {myBills.slice(0, 5).map((b) => (
              <div key={b.id} className="flex items-center justify-between px-5 py-3">
                <div>
                  <p className="text-sm font-medium text-white">{b.billing_month}</p>
                  <p className="text-xs text-slate-500">INV-{b.id.toString().padStart(5, '0')}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-bold text-white">{formatMoney(b.total_amount)}</span>
                  <StatusBadge status={b.status} />
                </div>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader title="My Tickets" />
          <div className="divide-y divide-white/[0.04]">
            {myTickets.slice(0, 5).map((t) => (
              <div key={t.id} className="px-5 py-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-white">{t.title}</p>
                  <StatusBadge status={t.status} />
                </div>
                <p className="mt-0.5 text-xs text-slate-500">{timeAgo(t.created_at)}</p>
              </div>
            ))}
            {myTickets.length === 0 && <EmptyState icon="ticket" title="No tickets" message="You haven't created any tickets" />}
          </div>
        </Card>
      </div>
    </div>
  );
}

function TenantPaymentSection({ bill, state, actions }: { bill: Bill; state: AppState; user: User; actions: PageProps['actions']; push: PageProps['push'] }) {
  const [showPay, setShowPay] = useState(false);
  const [screenshot, setScreenshot] = useState('');
  const [method, setMethod] = useState<Payment['payment_method']>('bKash');

  if (bill.status === 'paid') return null;

  return (
    <Card>
      <CardHeader title="Bill Payment" subtitle={`${bill.billing_month} · Due ${formatDate(bill.due_date)}`} action={<StatusBadge status={bill.status} />} />
      <div className="p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 mb-4">
          {[
            { label: 'Base Rent', value: bill.base_rent },
            { label: 'Gas', value: bill.gas_bill },
            { label: 'Water', value: bill.water_bill },
            { label: 'Electricity', value: bill.electricity_bill },
            { label: 'Service', value: bill.service_charge },
            { label: 'Extra', value: bill.extra_charges },
          ].filter((i) => i.value > 0).map((item) => (
            <div key={item.label} className="rounded-xl border border-white/10 bg-slate-900/40 p-3">
              <p className="text-xs text-slate-500">{item.label}</p>
              <p className="mt-1 text-sm font-bold text-white">{formatMoney(item.value)}</p>
            </div>
          ))}
        </div>
        {bill.discount > 0 && <div className="mt-3 mb-4 rounded-xl border border-emerald-400/20 bg-emerald-500/5 p-3 text-sm text-emerald-200">🎉 Discount applied: <strong>-{formatMoney(bill.discount)}</strong></div>}

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#0a0f1c] p-5 border border-white/10 shadow-lg">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">Current Balance Due</p>
            <p className="text-4xl font-black text-white">{formatMoney(bill.total_amount)}</p>
          </div>
          <div className="flex flex-col gap-3">
            {bill.status === 'unpaid' && (
              <Button size="lg" className="h-14 px-8 text-base" onClick={() => setShowPay(true)}>
                <Icon name="card" className="h-5 w-5" /> 
                Proceed to Payment
              </Button>
            )}
            {bill.status === 'pending' && (
              <div className="flex flex-col items-end">
                <Badge tone="warning" className="py-2 px-4 text-sm">
                  <Icon name="info" className="h-4 w-4 mr-1" /> 
                  Awaiting Verification
                </Badge>
                <p className="mt-2 text-xs text-slate-500 max-w-[200px] text-right">
                  Payment submitted. Collector will verify your TrxID and screenshot soon.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      <Modal open={showPay} onClose={() => setShowPay(false)} title="Submit Payment" size="lg">
        <form onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          actions.submitPayment(bill.id, method, String(fd.get('trxId')), screenshot);
          setShowPay(false);
          setScreenshot('');
        }} className="space-y-3">
          <div className="flex items-center justify-between bg-indigo-500/10 p-3 rounded-xl border border-indigo-500/20">
            <p className="text-sm font-semibold text-indigo-100">Payable Amount</p>
            <p className="text-xl font-black text-white">{formatMoney(bill.total_amount)}</p>
          </div>

          <Field label="Payment Method">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['bKash', 'Rocket', 'Nagad', 'Bank'] as const).map((m) => (
                <button key={m} type="button" onClick={() => setMethod(m)} className={`rounded-xl border p-2 text-center transition ${method === m ? 'border-indigo-400/50 bg-indigo-500/15 text-white shadow-sm' : 'border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.05] text-slate-400'}`}>
                  <p className="text-xs font-bold">{m}</p>
                  <p className="mt-0.5 text-[9px] opacity-70">{(state.settings.payment_methods as Record<string, string>)[m] ?? '—'}</p>
                </button>
              ))}
            </div>
          </Field>

          <Field label="Transaction ID" hint={`Send ${formatMoney(bill.total_amount)} to ${(state.settings.payment_methods as Record<string, string>)[method] ?? method}`}>
            <Input name="trxId" required placeholder="Enter TrxID" className="font-mono text-sm h-10" />
          </Field>

          <Field label="Receipt Screenshot">
            <label className="flex h-24 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-white/[0.1] bg-white/[0.02] px-4 text-center transition hover:border-indigo-400/30 hover:bg-indigo-500/5">
              <input type="file" accept="image/*" className="hidden" onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const reader = new FileReader();
                reader.onload = () => setScreenshot(String(reader.result));
                reader.readAsDataURL(f);
              }} />
              {screenshot ? <img src={screenshot} alt="Receipt" className="max-h-20 rounded-lg object-contain" /> : <div className="flex flex-col items-center"><Icon name="download" className="mb-1 h-5 w-5 text-slate-500" /><p className="text-xs text-slate-400">Click to upload screenshot</p></div>}
            </label>
          </Field>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="ghost" className="px-6" onClick={() => setShowPay(false)}>Cancel</Button>
            <Button type="submit" className="px-8"><Icon name="check" className="h-4 w-4" /> Submit Payment</Button>
          </div>
        </form>
      </Modal>
    </Card>
  );
}

/* ============================================
   ACTIVITY / AUDIT LOG
   ============================================ */
export function ActivityPage({ state }: PageProps) {
  return (
    <Card>
      <CardHeader title="Activity Log" subtitle="Audit trail of all system events" />
      <div className="divide-y divide-white/[0.04]">
        {state.activities.map((act) => {
          const actor = state.users.find((u) => u.id === act.actor_id);
          return (
            <div key={act.id} className="flex items-center gap-3 px-5 py-3">
              {actor && <Avatar user={actor} size="sm" />}
              <div className="min-w-0 flex-1">
                <p className="text-sm text-slate-200">
                  <span className="font-semibold text-white">{actor?.name}</span>{' '}
                  <span className="text-slate-400">{act.description}</span>
                </p>
                <p className="text-xs text-slate-500">{formatDateTime(act.created_at)}</p>
              </div>
              <Badge tone="default">{act.kind.replace(/_/g, ' ')}</Badge>
            </div>
          );
        })}
        {state.activities.length === 0 && <EmptyState icon="activity" title="No activity yet" message="Actions you take will appear here" />}
      </div>
    </Card>
  );
}

/* ============================================
   SETTINGS PAGE
   ============================================ */
export function SettingsPage({
  state,
  actions,
  push,
  dbConnected,
  dbLoading,
  onDbUrlChange,
}: PageProps & {
  dbConnected: boolean | null;
  dbLoading: boolean;
  onDbUrlChange: (url: string | null) => Promise<void>;
}) {
  const [settings, setSettings] = useState(state.settings);
  const [dbUrl, setDbUrl] = useState(() => getNeonDbUrl() || '');
  const [showDbUrl, setShowDbUrl] = useState(false);

  const save = () => {
    actions.updateSettings(settings);
  };

  const handleConnectDb = async () => {
    if (!dbUrl.trim()) {
      push('Please enter a valid connection string', 'warning');
      return;
    }
    await onDbUrlChange(dbUrl.trim());
  };

  const handleDisconnectDb = async () => {
    setDbUrl('');
    await onDbUrlChange(null);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader title="Organization Settings" />
        <div className="space-y-4 p-5">
          <Field label="Organization name"><Input value={settings.organization_name} onChange={(e) => setSettings({ ...settings, organization_name: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Currency"><Input value={settings.currency} onChange={(e) => setSettings({ ...settings, currency: e.target.value })} /></Field>
            <Field label="Bill due day"><Input type="number" min="1" max="28" value={settings.bill_due_day} onChange={(e) => setSettings({ ...settings, bill_due_day: Number(e.target.value) })} /></Field>
          </div>
          <Field label="Late fee per day (BDT)"><Input type="number" min="0" value={settings.late_fee_per_day} onChange={(e) => setSettings({ ...settings, late_fee_per_day: Number(e.target.value) })} /></Field>
        </div>
      </Card>

      <Card>
        <CardHeader title="Payment Methods" />
        <div className="space-y-3 p-5">
          {(['bKash', 'Rocket', 'Nagad', 'Bank'] as const).map((method) => (
            <Field key={method} label={method}>
              <Input
                value={settings.payment_methods[method] ?? ''}
                onChange={(e) => setSettings({ ...settings, payment_methods: { ...settings.payment_methods, [method]: e.target.value } })}
                placeholder={`Enter ${method} number`}
              />
            </Field>
          ))}
        </div>
      </Card>

      {/* Database Sync Settings Card */}
      <Card className="lg:col-span-3">
        <CardHeader title="Database Sync (Neon Postgres)" />
        <div className="space-y-4 p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-white">Connection Status</p>
              <p className="text-xs text-slate-400 font-medium">
                {dbConnected === true 
                  ? 'Your data is securely synchronized with your online Neon Database.' 
                  : dbConnected === false 
                  ? 'Failed to connect to the database. Reverting to offline local storage mode.' 
                  : 'Currently storing all data locally in this browser.'}
              </p>
            </div>
            
            <div className="flex items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium border ${
                dbLoading 
                  ? 'bg-amber-500/10 text-amber-300 border-amber-500/20' 
                  : dbConnected === true 
                  ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20' 
                  : dbConnected === false 
                  ? 'bg-rose-500/10 text-rose-300 border-rose-500/20' 
                  : 'bg-slate-500/10 text-slate-300 border-slate-500/20'
              }`}>
                <span className={`h-1.5 w-1.5 rounded-full ${
                  dbLoading ? 'bg-amber-400 animate-pulse' :
                  dbConnected === true ? 'bg-emerald-400' :
                  dbConnected === false ? 'bg-rose-400' : 'bg-slate-400'
                }`} />
                {dbLoading ? 'Syncing...' :
                 dbConnected === true ? 'Connected' :
                 dbConnected === false ? 'Connection Failed' : 'Using Local Storage'}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-300">Neon Postgres Connection String</label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Input
                  type={showDbUrl ? 'text' : 'password'}
                  value={dbUrl}
                  onChange={(e) => setDbUrl(e.target.value)}
                  placeholder="postgres://user:password@host/dbname?sslmode=require"
                  className="pr-10"
                  disabled={dbLoading}
                />
                <button
                  type="button"
                  onClick={() => setShowDbUrl(!showDbUrl)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                >
                  <Icon name={showDbUrl ? 'eyeOff' : 'eye'} className="h-4 w-4" />
                </button>
              </div>
              
              {dbConnected === true ? (
                <Button variant="danger" onClick={handleDisconnectDb} disabled={dbLoading}>
                  Disconnect
                </Button>
              ) : (
                <Button onClick={handleConnectDb} disabled={dbLoading || !dbUrl.trim()}>
                  {dbLoading ? 'Connecting...' : 'Connect'}
                </Button>
              )}
            </div>
            <p className="text-[10px] text-slate-500 leading-normal">
              Enter your connection string from neon.tech. Example: <code className="text-slate-400">postgres://alex:pwd@ep-cool-darkness-1234.us-east-2.aws.neon.tech/neondb?sslmode=require</code>
            </p>
          </div>
        </div>
      </Card>

      <div className="flex justify-end lg:col-span-3">
        <Button onClick={save}><Icon name="check" className="h-4 w-4" /> Save Settings</Button>
      </div>
    </div>
  );
}

/* ============================================
   PROFILE PAGE
   ============================================ */
export function ProfilePage({ state, user, actions, push }: PageProps) {
  const room = state.rooms.find((r) => r.current_tenant_id === user.id);
  const building = state.buildings.find((b) => b.id === room?.building_id);
  const [pwd, setPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader title="Profile" />
        <div className="p-5">
          <div className="mb-6 flex items-center gap-4">
            <Avatar user={user} size="lg" />
            <div>
              <h2 className="text-xl font-bold text-white">{user.name}</h2>
              <p className="text-sm text-slate-400">{user.email}</p>
              <Badge tone="violet">{user.role}</Badge>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <ProfileField label="Email" value={user.email} />
            <ProfileField label="Phone" value={user.phone ?? 'Not added'} />
            <ProfileField label="NID Number" value={user.nid_number ?? 'Not added'} />
            <ProfileField label="Joined" value={formatDate(user.joined_at)} />
            {room && <ProfileField label="Room" value={room.room_number} />}
            {building && <ProfileField label="Building" value={building.name} />}
          </div>

          {/* Profile & NID upload/display section */}
          <div className="mt-6 border-t border-white/5 pt-6">
            <h3 className="mb-4 text-sm font-semibold text-white">Identity Photo & Documents</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-400">Profile Photo</p>
                <label className="flex h-36 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-white/[0.02] p-2 text-center transition hover:border-indigo-400/30 hover:bg-indigo-500/5">
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const r = new FileReader();
                    r.onload = () => actions.updateProfileImages(user.id, String(r.result), undefined);
                    r.readAsDataURL(f);
                  }} />
                  {user.profile_image_url ? (
                    <div className="relative group w-full h-full">
                      <img src={user.profile_image_url} alt="Profile" className="w-full h-full object-cover rounded-lg" />
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition rounded-lg">
                        <p className="text-xs text-white font-medium">Update Photo</p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center p-4">
                      <Icon name="user" className="mb-1 h-6 w-6 text-slate-500" />
                      <p className="text-xs text-slate-400">Click to upload photo</p>
                    </div>
                  )}
                </label>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-400">NID Card Image</p>
                <label className="flex h-36 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-white/[0.02] p-2 text-center transition hover:border-indigo-400/30 hover:bg-indigo-500/5">
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const r = new FileReader();
                    r.onload = () => actions.updateProfileImages(user.id, undefined, String(r.result));
                    r.readAsDataURL(f);
                  }} />
                  {user.nid_image_url ? (
                    <div className="relative group w-full h-full">
                      <img src={user.nid_image_url} alt="NID Card" className="w-full h-full object-contain rounded-lg" />
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition rounded-lg">
                        <p className="text-xs text-white font-medium">Update NID Image</p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center p-4">
                      <Icon name="card" className="mb-1 h-6 w-6 text-slate-500" />
                      <p className="text-xs text-slate-400">Click to upload NID</p>
                    </div>
                  )}
                </label>
              </div>
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Change Password" />
        <form onSubmit={(e) => {
          e.preventDefault();
          if (pwd.length < 6) return push('Password must be at least 6 characters', 'error');
          if (pwd !== confirmPwd) return push('Passwords do not match', 'error');
          actions.updatePassword(user.id, pwd);
          setPwd('');
          setConfirmPwd('');
        }} className="space-y-4 p-5">
          <Field label="New password" hint="Minimum 6 characters">
            <Input type="password" value={pwd} onChange={(e) => setPwd(e.target.value)} required />
          </Field>
          <Field label="Confirm password">
            <Input type="password" value={confirmPwd} onChange={(e) => setConfirmPwd(e.target.value)} required />
          </Field>
          <Button type="submit" className="w-full">Update Password</Button>
        </form>
      </Card>
    </div>
  );
}

function ProfileField({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
      <p className="text-xs uppercase tracking-wider text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-medium text-white">{value}</p>
    </div>
  );
}

// Unused helper imports stripped
export const _ = { formatDate, statusTone, priorityTone };

/* ============================================
   TENANT NOTICES SECTION
   ============================================ */
function TenantNoticesSection({ state, user }: { state: AppState; user: User }) {
  const myNotices = state.notices.filter(
    (n) => n.target_user_ids.length === 0 || n.target_user_ids.includes(user.id),
  );

  if (myNotices.length === 0) return null;

  return (
    <Card>
      <CardHeader title="📢 Notices" subtitle="From your building management" />
      <div className="divide-y divide-white/[0.04]">
        {myNotices.map((n) => {
          const sender = state.users.find((u) => u.id === n.sender_id);
          return (
            <div key={n.id} className="px-5 py-4">
              <div className="flex items-start gap-3">
                <div className={`mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                  n.priority === 'urgent' ? 'bg-rose-500/15 text-rose-300' : n.priority === 'important' ? 'bg-amber-500/15 text-amber-300' : 'bg-indigo-500/15 text-indigo-300'
                }`}>
                  <Icon name="megaphone" className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-white">{n.title}</p>
                    <Badge tone={n.priority === 'urgent' ? 'danger' : n.priority === 'important' ? 'warning' : 'default'}>{n.priority}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-slate-400">{n.message}</p>
                  <p className="mt-2 text-xs text-slate-500">
                    {sender?.name} · {timeAgo(n.created_at)}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

/* ============================================
   COLLECTOR TENANTS PAGE
   ============================================ */
export function CollectorTenantsPage({ state }: PageProps) {
  const [search, setSearch] = useState('');
  const [selectedTenant, setSelectedTenant] = useState<User | null>(null);
  const debouncedSearch = useDebounced(search, 200);

  const tenants = useMemo(() => {
    let users = state.users.filter((u) => u.role === 'user');
    if (debouncedSearch) {
      const q = debouncedSearch.toLowerCase();
      users = users.filter((u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || u.phone?.includes(q));
    }
    return users;
  }, [state.users, debouncedSearch]);

  const totalDue = tenants.reduce((sum, t) => {
    return sum + state.bills.filter((b) => b.user_id === t.id && b.status !== 'paid').reduce((s, b) => s + b.total_amount, 0);
  }, 0);

  return (
    <div className="space-y-5">
      {/* Stats row */}
      <div className="grid gap-3 sm:grid-cols-3">
        <MetricCard label="Total Tenants" value={String(tenants.length)} icon="users" />
        <MetricCard label="Total Due" value={formatMoney(totalDue)} icon="money" tone="amber" />
        <MetricCard label="Pending Payments" value={String(state.payments.filter((p) => p.status === 'pending').length)} icon="card" tone="rose" />
      </div>

      {/* Search */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Icon name="search" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tenants by name, email, phone…" className="pl-9" />
        </div>
        <Badge tone="default" className="px-3 py-1.5">{tenants.length} tenants</Badge>
      </div>

      {/* Tenants grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tenants.map((tenant) => {
          const room = state.rooms.find((r) => r.current_tenant_id === tenant.id);
          const building = room ? state.buildings.find((b) => b.id === room.building_id) : null;
          const unpaidBills = state.bills.filter((b) => b.user_id === tenant.id && b.status !== 'paid');
          const totalUnpaid = unpaidBills.reduce((s, b) => s + b.total_amount, 0);
          const lastPayment = state.payments.filter((p) => p.user_id === tenant.id).sort((a, b) => new Date(b.submitted_at).getTime() - new Date(a.submitted_at).getTime())[0];

          return (
            <div key={tenant.id} onClick={() => setSelectedTenant(tenant)}>
            <Card className="group cursor-pointer transition-all hover:border-indigo-400/30 hover:bg-white/[0.02]">
              <div className="p-5">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <Avatar user={tenant} size="lg" />
                    <div>
                      <p className="font-semibold text-white">{tenant.name}</p>
                      <p className="text-xs text-slate-500">{tenant.email}</p>
                      {tenant.phone && <p className="text-xs text-slate-500">{tenant.phone}</p>}
                    </div>
                  </div>
                  <Badge tone={tenant.status === 'active' ? 'success' : 'default'}>{tenant.status}</Badge>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg border border-white/5 bg-white/[0.03] p-2">
                    <p className="text-slate-500">Room</p>
                    <p className="font-medium text-white">{room?.room_number ?? 'Unassigned'}</p>
                  </div>
                  <div className="rounded-lg border border-white/5 bg-white/[0.03] p-2">
                    <p className="text-slate-500">Building</p>
                    <p className="font-medium text-white">{building?.name ?? '—'}</p>
                  </div>
                  <div className="rounded-lg border border-white/5 bg-white/[0.03] p-2">
                    <p className="text-slate-500">Unpaid Bills</p>
                    <p className={`font-bold ${unpaidBills.length > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>{unpaidBills.length}</p>
                  </div>
                  <div className="rounded-lg border border-white/5 bg-white/[0.03] p-2">
                    <p className="text-slate-500">Due Amount</p>
                    <p className={`font-bold ${totalUnpaid > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>{formatMoney(totalUnpaid)}</p>
                  </div>
                </div>

                {lastPayment && (
                  <div className="mt-3 flex items-center justify-between rounded-lg bg-white/[0.02] px-3 py-2 text-[11px]">
                    <span className="text-slate-500">Last payment</span>
                    <span className="text-slate-300">{lastPayment.payment_method} · <StatusBadge status={lastPayment.status} /> · {timeAgo(lastPayment.submitted_at)}</span>
                  </div>
                )}
              </div>
            </Card>
            </div>
          );
        })}
      </div>
      {tenants.length === 0 && <EmptyState icon="users" title="No tenants found" message="Try adjusting your search" />}

      {/* Tenant Detail Modal */}
      <Modal open={!!selectedTenant} onClose={() => setSelectedTenant(null)} title={selectedTenant?.name ?? ''} size="lg">
        {selectedTenant && <TenantDetailView tenant={selectedTenant} state={state} />}
      </Modal>
    </div>
  );
}

function TenantDetailView({ tenant, state }: { tenant: User; state: AppState }) {
  const room = state.rooms.find((r) => r.current_tenant_id === tenant.id);
  const building = room ? state.buildings.find((b) => b.id === room.building_id) : null;
  const bills = state.bills.filter((b) => b.user_id === tenant.id).sort((a, b) => b.id - a.id);
  const payments = state.payments.filter((p) => p.user_id === tenant.id).sort((a, b) => new Date(b.submitted_at).getTime() - new Date(a.submitted_at).getTime());

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4">
        <Avatar user={tenant} size="lg" />
        <div>
          <p className="text-lg font-bold text-white">{tenant.name}</p>
          <p className="text-sm text-slate-400">{tenant.email} · {tenant.phone}</p>
          <div className="mt-1 flex items-center gap-2">
            <Badge tone="violet">tenant</Badge>
            <Badge tone={tenant.status === 'active' ? 'success' : 'default'}>{tenant.status}</Badge>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-white/5 bg-white/[0.03] p-3 text-center">
          <p className="text-[10px] uppercase tracking-wider text-slate-500">Room</p>
          <p className="mt-1 text-sm font-bold text-white">{room?.room_number ?? 'N/A'}</p>
        </div>
        <div className="rounded-xl border border-white/5 bg-white/[0.03] p-3 text-center">
          <p className="text-[10px] uppercase tracking-wider text-slate-500">Building</p>
          <p className="mt-1 text-sm font-bold text-white">{building?.name ?? 'N/A'}</p>
        </div>
        <div className="rounded-xl border border-white/5 bg-white/[0.03] p-3 text-center">
          <p className="text-[10px] uppercase tracking-wider text-slate-500">Total Paid</p>
          <p className="mt-1 text-sm font-bold text-emerald-400">{formatMoney(bills.filter((b) => b.status === 'paid').reduce((s, b) => s + b.total_amount, 0))}</p>
        </div>
        <div className="rounded-xl border border-white/5 bg-white/[0.03] p-3 text-center">
          <p className="text-[10px] uppercase tracking-wider text-slate-500">Due</p>
          <p className="mt-1 text-sm font-bold text-rose-400">{formatMoney(bills.filter((b) => b.status !== 'paid').reduce((s, b) => s + b.total_amount, 0))}</p>
        </div>
      </div>

      {/* Bills table */}
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Bills</p>
        <div className="max-h-48 overflow-y-auto rounded-xl border border-white/5">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-white/[0.02] text-left text-[10px] uppercase tracking-wider text-slate-500">
                <th className="px-3 py-2">Month</th>
                <th className="px-3 py-2 text-right">Amount</th>
                <th className="px-3 py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {bills.map((b) => (
                <tr key={b.id}>
                  <td className="px-3 py-2 text-white">{b.billing_month}</td>
                  <td className="px-3 py-2 text-right font-bold text-white">{formatMoney(b.total_amount)}</td>
                  <td className="px-3 py-2"><StatusBadge status={b.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payment history */}
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Payments</p>
        <div className="max-h-48 space-y-2 overflow-y-auto">
          {payments.map((p) => (
            <div key={p.id} className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2 text-sm">
              <div>
                <p className="font-medium text-white">{p.payment_method} · <span className="font-mono text-xs text-indigo-300">{p.transaction_id}</span></p>
                <p className="text-xs text-slate-500">{timeAgo(p.submitted_at)}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-bold text-white">{formatMoney(p.amount_paid)}</span>
                <StatusBadge status={p.status} />
              </div>
            </div>
          ))}
          {payments.length === 0 && <p className="py-4 text-center text-xs text-slate-500">No payments found</p>}
        </div>
      </div>
      {/* NID & Profile Images display */}
      <div className="grid gap-4 sm:grid-cols-2 border-t border-white/5 pt-4">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Profile Photo</p>
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-2 flex items-center justify-center h-48">
            <img
              src={tenant.profile_image_url || mockProfileAvatarUrl(tenant.name, tenant.profile_initials, tenant.color)}
              alt="Profile"
              className="max-h-full max-w-full rounded-lg object-contain"
            />
          </div>
        </div>
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">NID Card Image</p>
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-2 flex items-center justify-center h-48">
            <img
              src={tenant.nid_image_url || mockNidCardUrl(tenant.name, tenant.nid_number || 'NID-PENDING')}
              alt="NID Card"
              className="max-h-full max-w-full rounded-lg object-contain"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================
   NOTICES PAGE
   ============================================ */
export function NoticesPage({ state, user, actions }: PageProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [filter, setFilter] = useState<'all' | 'normal' | 'important' | 'urgent'>('all');

  const isStaff = user.role !== 'user';
  const visibleNotices = useMemo(() => {
    let notices = isStaff ? state.notices : state.notices.filter((n) => n.target_user_ids.length === 0 || n.target_user_ids.includes(user.id));
    if (filter !== 'all') notices = notices.filter((n) => n.priority === filter);
    return notices;
  }, [state.notices, user, isStaff, filter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          tabs={[
            { id: 'all', label: 'All', count: state.notices.length },
            { id: 'urgent', label: 'Urgent', count: state.notices.filter((n) => n.priority === 'urgent').length },
            { id: 'important', label: 'Important', count: state.notices.filter((n) => n.priority === 'important').length },
            { id: 'normal', label: 'Normal', count: state.notices.filter((n) => n.priority === 'normal').length },
          ]}
          active={filter}
          onChange={setFilter}
        />
        {isStaff && <Button onClick={() => setShowCreate(true)}><Icon name="plus" className="h-4 w-4" /> New Notice</Button>}
      </div>

      <div className="grid gap-3">
        {visibleNotices.map((n) => {
          const sender = state.users.find((u) => u.id === n.sender_id);
          const targetCount = n.target_user_ids.length === 0
            ? state.users.filter((u) => u.role === 'user').length
            : n.target_user_ids.length;

          return (
            <Card key={n.id} className="p-5">
              <div className="flex items-start gap-4">
                <div className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  n.priority === 'urgent' ? 'bg-rose-500/15 text-rose-300' : n.priority === 'important' ? 'bg-amber-500/15 text-amber-300' : 'bg-indigo-500/15 text-indigo-300'
                }`}>
                  <Icon name="megaphone" className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-white">{n.title}</h3>
                    <Badge tone={n.priority === 'urgent' ? 'danger' : n.priority === 'important' ? 'warning' : 'default'}>{n.priority}</Badge>
                  </div>
                  <p className="mt-2 text-sm text-slate-400 leading-relaxed">{n.message}</p>
                  <div className="mt-3 flex items-center gap-3 text-xs text-slate-500">
                    {sender && <><Avatar user={sender} size="sm" /><span>{sender.name}</span></>}
                    <span>·</span>
                    <span>{timeAgo(n.created_at)}</span>
                    {isStaff && (
                      <>
                        <span>·</span>
                        <Badge tone="default">{n.target_user_ids.length === 0 ? 'All tenants' : `${targetCount} tenant(s)`}</Badge>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
        {visibleNotices.length === 0 && <EmptyState icon="megaphone" title="No notices" message="Create one to broadcast to tenants" action={isStaff ? <Button onClick={() => setShowCreate(true)}>Create Notice</Button> : undefined} />}
      </div>

      {/* Create Notice Modal */}
      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Send Notice" size="lg">
        <CreateNoticeForm state={state} actions={actions} onClose={() => setShowCreate(false)} />
      </Modal>
    </div>
  );
}

function CreateNoticeForm({ state, actions, onClose }: { state: AppState; actions: PageProps['actions']; onClose: () => void }) {
  const [targetMode, setTargetMode] = useState<'all' | 'specific'>('all');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const tenants = state.users.filter((u) => u.role === 'user');

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        actions.sendNotice({
          title: String(fd.get('title')),
          message: String(fd.get('message')),
          priority: fd.get('priority') as Notice['priority'],
          targetUserIds: targetMode === 'all' ? [] : selectedIds,
        });
        onClose();
      }}
      className="space-y-4"
    >
      <Field label="Title">
        <Input name="title" required placeholder="Notice title" />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Priority">
          <Select name="priority" defaultValue="normal">
            <option value="normal">Normal</option>
            <option value="important">Important</option>
            <option value="urgent">Urgent</option>
          </Select>
        </Field>
        <Field label="Target">
          <Select value={targetMode} onChange={(e) => setTargetMode(e.target.value as 'all' | 'specific')}>
            <option value="all">All Tenants ({tenants.length})</option>
            <option value="specific">Specific Tenants</option>
          </Select>
        </Field>
      </div>

      {targetMode === 'specific' && (
        <div className="max-h-32 overflow-y-auto rounded-xl border border-white/5 bg-black/20 p-2">
          {tenants.map((t) => (
            <label key={t.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-white/[0.05]">
              <input
                type="checkbox"
                checked={selectedIds.includes(t.id)}
                onChange={(e) => setSelectedIds(e.target.checked ? [...selectedIds, t.id] : selectedIds.filter((id) => id !== t.id))}
                className="accent-indigo-500"
              />
              <Avatar user={t} size="sm" />
              <span className="text-white">{t.name}</span>
              <span className="text-xs text-slate-500">{t.email}</span>
            </label>
          ))}
        </div>
      )}

      <Field label="Message">
        <Textarea name="message" rows={4} required placeholder="Write your notice message here…" />
      </Field>

      <div className="flex justify-end gap-3 pt-2">
        <Button type="button" variant="ghost" className="px-6" onClick={onClose}>Cancel</Button>
        <Button type="submit" className="px-8"><Icon name="send" className="h-4 w-4" /> Send Notice</Button>
      </div>
    </form>
  );
}

/* ============================================
   CHAT / MESSAGES PAGE
   ============================================ */
export function ChatPage({ state, user, actions }: PageProps) {
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [mobileShowChat, setMobileShowChat] = useState(false);

  // Build conversation list
  const conversations = useMemo(() => {
    const convMap = new Map<number, { user: User; lastMessage: ChatMessage; unread: number }>();

    // Determine which users this person can chat with
    const isStaff = user.role === 'collector' || user.role === 'manager' || user.role === 'admin';
    const chattableUsers = isStaff
      ? state.users.filter((u) => u.role === 'user')
      : state.users.filter((u) => u.role === 'collector' || u.role === 'manager' || u.role === 'admin');

    // Initialize all chattable users
    chattableUsers.forEach((u) => {
      convMap.set(u.id, { user: u, lastMessage: null as unknown as ChatMessage, unread: 0 });
    });

    // Process messages
    state.chatMessages.forEach((m) => {
      const otherUserId = m.sender_id === user.id ? m.receiver_id : m.sender_id;
      if (m.sender_id !== user.id && m.receiver_id !== user.id) return;

      const existing = convMap.get(otherUserId);
      if (!existing) return;

      if (!existing.lastMessage || new Date(m.created_at) > new Date(existing.lastMessage.created_at)) {
        existing.lastMessage = m;
      }
      if (m.sender_id === otherUserId && m.receiver_id === user.id && !m.read) {
        existing.unread++;
      }
    });

    // Sort: conversations with messages first, then by last message time
    return Array.from(convMap.values()).sort((a, b) => {
      if (a.lastMessage && !b.lastMessage) return -1;
      if (!a.lastMessage && b.lastMessage) return 1;
      if (a.lastMessage && b.lastMessage) return new Date(b.lastMessage.created_at).getTime() - new Date(a.lastMessage.created_at).getTime();
      return a.user.name.localeCompare(b.user.name);
    });
  }, [state.chatMessages, state.users, user]);

  const selectedConv = conversations.find((c) => c.user.id === selectedUserId);

  // Auto-select first conversation
  useEffect(() => {
    if (!selectedUserId && conversations.length > 0) {
      setSelectedUserId(conversations[0].user.id);
    }
  }, [conversations, selectedUserId]);

  // Mark messages as read when conversation selected
  useEffect(() => {
    if (selectedUserId) {
      actions.markChatRead(selectedUserId);
    }
  }, [selectedUserId, state.chatMessages]);

  return (
    <Card className="flex h-[calc(100vh-10rem)] overflow-hidden">
      {/* Conversation list */}
      <div className={`w-80 shrink-0 border-r border-white/[0.06] flex flex-col ${mobileShowChat ? 'hidden lg:flex' : 'flex'}`}>
        <div className="border-b border-white/[0.06] px-4 py-3">
          <p className="text-sm font-bold text-white">Messages</p>
          <p className="text-[10px] text-slate-500">{conversations.length} conversations</p>
        </div>
        <div className="flex-1 overflow-y-auto">
          {conversations.map((conv) => (
            <button
              key={conv.user.id}
              onClick={() => { setSelectedUserId(conv.user.id); setMobileShowChat(true); }}
              className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors ${
                selectedUserId === conv.user.id
                  ? 'bg-indigo-500/10 border-r-2 border-indigo-400'
                  : 'hover:bg-white/[0.03]'
              }`}
            >
              <div className="relative">
                <Avatar user={conv.user} size="md" />
                {conv.unread > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-indigo-500 text-[9px] font-bold text-white">
                    {conv.unread}
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between">
                  <p className={`truncate text-sm font-semibold ${conv.unread > 0 ? 'text-white' : 'text-slate-300'}`}>{conv.user.name}</p>
                  {conv.lastMessage && <span className="shrink-0 text-[10px] text-slate-500">{timeAgo(conv.lastMessage.created_at)}</span>}
                </div>
                <p className={`truncate text-xs ${conv.unread > 0 ? 'text-slate-300 font-medium' : 'text-slate-500'}`}>
                  {conv.lastMessage
                    ? `${conv.lastMessage.sender_id === user.id ? 'You: ' : ''}${conv.lastMessage.message.slice(0, 40)}${conv.lastMessage.message.length > 40 ? '…' : ''}`
                    : 'Start a conversation'
                  }
                </p>
              </div>
            </button>
          ))}
          {conversations.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Icon name="chat" className="h-8 w-8 text-slate-600 mb-2" />
              <p className="text-sm text-slate-500">No conversations yet</p>
            </div>
          )}
        </div>
      </div>

      {/* Chat area */}
      <div className={`flex-1 flex flex-col ${!mobileShowChat ? 'hidden lg:flex' : 'flex'}`}>
        {selectedConv ? (
          <ChatThread
            state={state}
            user={user}
            otherUser={selectedConv.user}
            actions={actions}
            onBack={() => setMobileShowChat(false)}
          />
        ) : (
          <div className="flex flex-1 items-center justify-center">
            <div className="text-center">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-500/10">
                <Icon name="chat" className="h-8 w-8 text-indigo-300" />
              </div>
              <p className="font-semibold text-white">Select a conversation</p>
              <p className="mt-1 text-sm text-slate-500">Choose a tenant to start messaging</p>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}

function ChatThread({ state, user, otherUser, actions, onBack }: { state: AppState; user: User; otherUser: User; actions: PageProps['actions']; onBack: () => void }) {
  const [message, setMessage] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const messages = useMemo(() => {
    return state.chatMessages
      .filter((m) => (m.sender_id === user.id && m.receiver_id === otherUser.id) || (m.sender_id === otherUser.id && m.receiver_id === user.id))
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  }, [state.chatMessages, user.id, otherUser.id]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = () => {
    if (!message.trim()) return;
    actions.sendChatMessage(otherUser.id, message.trim());
    setMessage('');
  };

  const room = state.rooms.find((r) => r.current_tenant_id === otherUser.id);
  const building = room ? state.buildings.find((b) => b.id === room.building_id) : null;

  return (
    <>
      {/* Chat header */}
      <div className="flex items-center gap-3 border-b border-white/[0.06] px-4 py-3 shrink-0">
        <button onClick={onBack} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.05] lg:hidden">
          <Icon name="chevronRight" className="h-4 w-4 rotate-180" />
        </button>
        <Avatar user={otherUser} size="md" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-white">{otherUser.name}</p>
          <p className="text-xs text-slate-500">
            {otherUser.role === 'user' ? (
              room ? `${room.room_number} · ${building?.name ?? ''}` : 'No room assigned'
            ) : (
              otherUser.role
            )}
          </p>
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/10">
              <Icon name="chat" className="h-6 w-6 text-indigo-300" />
            </div>
            <p className="text-sm text-slate-400">No messages yet</p>
            <p className="text-xs text-slate-500 mt-1">Send a message to start the conversation</p>
          </div>
        )}
        {messages.map((m, idx) => {
          const isMe = m.sender_id === user.id;
          const showAvatar = idx === 0 || messages[idx - 1].sender_id !== m.sender_id;
          const author = isMe ? user : otherUser;

          return (
            <div key={m.id} className={`flex gap-2.5 ${isMe ? 'flex-row-reverse' : 'flex-row'}`}>
              <div className={`shrink-0 w-8 ${showAvatar ? '' : 'invisible'}`}>
                <Avatar user={author} size="sm" />
              </div>
              <div className={`max-w-[75%] space-y-0.5 ${isMe ? 'items-end' : 'items-start'}`}>
                {showAvatar && (
                  <div className={`flex items-center gap-2 px-1 ${isMe ? 'flex-row-reverse' : ''}`}>
                    <span className="text-[10px] font-bold text-slate-400">{author.name}</span>
                    <span className="text-[9px] text-slate-600">{timeAgo(m.created_at)}</span>
                  </div>
                )}
                <div className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  isMe
                    ? 'bg-indigo-600 text-white rounded-tr-sm'
                    : 'bg-white/[0.06] text-slate-200 border border-white/5 rounded-tl-sm'
                }`}>
                  {m.message}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="shrink-0 border-t border-white/[0.06] p-3">
        <div className="flex items-end gap-2 rounded-2xl border border-white/10 bg-[#020617] p-2 focus-within:border-indigo-500/50 transition-all">
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Type a message…"
            rows={1}
            className="flex-1 bg-transparent border-none focus:ring-0 text-sm py-2 px-2 text-white placeholder-slate-500 resize-none max-h-24"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
          />
          <button
            onClick={handleSend}
            disabled={!message.trim()}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500 text-white hover:bg-indigo-400 disabled:opacity-30 disabled:cursor-not-allowed transition-all shrink-0"
          >
            <Icon name="send" className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-1.5 text-center text-[10px] text-slate-600">Press Enter to send · Shift+Enter for new line</p>
      </div>
    </>
  );
}

