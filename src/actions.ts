import type { AppSettings, AppState, Bill, ChatMessage, HelpToken, Notice, Payment, PaymentStatus, TicketPriority, TicketStatus, User } from './types';
import { createActivity, createNotification, nextId, receiptDataUrl } from './store';

type Setter = React.Dispatch<React.SetStateAction<AppState>>;
type Push = (msg: string, kind?: 'success' | 'error' | 'info' | 'warning') => void;

const TENANT_COLORS = ['from-violet-400 to-fuchsia-400', 'from-cyan-400 to-sky-400', 'from-emerald-400 to-teal-400', 'from-amber-400 to-orange-400', 'from-rose-400 to-pink-400', 'from-indigo-400 to-blue-400'];

export function createActions(setStore: Setter, currentUser: User | null, push: Push) {
  return {
    addBuilding(name: string, address: string, floors: number) {
      setStore((prev) => {
        const activity = createActivity(prev, currentUser?.id ?? 0, 'building_added', `added building "${name}"`);
        return {
          ...prev,
          buildings: [...prev.buildings, { id: nextId(prev.buildings), name, address, floors, manager_id: null, created_at: new Date().toISOString() }],
          activities: [activity, ...prev.activities],
        };
      });
      push(`Building "${name}" created`);
    },

    addRoom(buildingId: number, roomNumber: string, floorNumber: number, sizeSqft: number, baseRent: number) {
      setStore((prev) => {
        if (prev.rooms.some((r) => r.building_id === buildingId && r.room_number.toLowerCase() === roomNumber.toLowerCase())) {
          push('Room with this number already exists in this building', 'error');
          return prev;
        }
        const activity = createActivity(prev, currentUser?.id ?? 0, 'room_added', `added room ${roomNumber}`);
        return {
          ...prev,
          rooms: [...prev.rooms, { id: nextId(prev.rooms), building_id: buildingId, room_number: roomNumber, floor_number: floorNumber, size_sqft: sizeSqft, base_rent: baseRent, current_tenant_id: null }],
          activities: [activity, ...prev.activities],
        };
      });
      push(`Room ${roomNumber} added`);
    },

    assignTenant(roomId: number, tenantId: number | null) {
      setStore((prev) => {
        // Remove tenant from any other room first
        const updatedRooms = prev.rooms.map((r) => {
          if (r.id === roomId) return { ...r, current_tenant_id: tenantId, tenant_since: tenantId ? new Date().toISOString() : null };
          if (tenantId && r.current_tenant_id === tenantId) return { ...r, current_tenant_id: null, tenant_since: null };
          return r;
        });
        const tenant = prev.users.find((u) => u.id === tenantId);
        const room = prev.rooms.find((r) => r.id === roomId);
        const activity = createActivity(prev, currentUser?.id ?? 0, 'tenant_assigned', tenant ? `assigned ${tenant.name} to room ${room?.room_number}` : `cleared room ${room?.room_number}`);
        return { ...prev, rooms: updatedRooms, activities: [activity, ...prev.activities] };
      });
      push('Room assignment updated');
    },

    addUser({ name, email, phone, nid, role, password, profile_image_url, nid_image_url }: { name: string; email: string; phone?: string; nid?: string; role: User['role']; password?: string; profile_image_url?: string; nid_image_url?: string }) {
      setStore((prev) => {
        if (prev.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
          push('Email already exists', 'error');
          return prev;
        }
        if (phone && prev.users.some((u) => u.phone === phone)) {
          push('Phone number already exists', 'error');
          return prev;
        }
        const initials = name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase() || 'NU';
        const finalPassword = password || (role === 'user' ? 'tenant123' : role === 'manager' ? 'manager123' : role === 'collector' ? 'collector123' : 'admin123');
        const newUser: User = {
          id: nextId(prev.users),
          name,
          email,
          phone,
          nid_number: nid,
          password: finalPassword,
          role,
          profile_initials: initials,
          color: TENANT_COLORS[Math.floor(Math.random() * TENANT_COLORS.length)],
          is_first_login: true,
          joined_at: new Date().toISOString(),
          status: 'active',
          profile_image_url,
          nid_image_url,
        };
        const activity = createActivity(prev, currentUser?.id ?? 0, 'tenant_added', `added ${role} "${name}"`);
        return { ...prev, users: [...prev.users, newUser], activities: [activity, ...prev.activities] };
      });
      push(`User "${name}" created successfully`);
    },

    deleteUser(userId: number) {
      setStore((prev) => {
        const userToDelete = prev.users.find((u) => u.id === userId);
        if (!userToDelete) return prev;
        const updatedUsers = prev.users.filter((u) => u.id !== userId);
        const updatedRooms = prev.rooms.map((r) => r.current_tenant_id === userId ? { ...r, current_tenant_id: null, tenant_since: null } : r);
        const activity = createActivity(prev, currentUser?.id ?? 0, 'tenant_added', `deleted ${userToDelete.role} "${userToDelete.name}"`);
        return {
          ...prev,
          users: updatedUsers,
          rooms: updatedRooms,
          activities: [activity, ...prev.activities],
        };
      });
      push('User deleted successfully');
    },

    generateBill(opts: {
      roomId: number;
      month: string;
      dueDate: string;
      base_rent: number;
      gas_bill: number;
      water_bill: number;
      electricity_bill: number;
      service_charge: number;
      extra_charges: number;
      discount: number;
      notes?: string;
      silent?: boolean;
    }): Bill | null {
      let created: Bill | null = null;
      setStore((prev) => {
        const room = prev.rooms.find((r) => r.id === opts.roomId);
        if (!room?.current_tenant_id) {
          if (!opts.silent) push('Room must have a tenant', 'error');
          return prev;
        }
        if (prev.bills.some((b) => b.room_id === opts.roomId && b.billing_month.toLowerCase() === opts.month.toLowerCase())) {
          if (!opts.silent) push('Bill for this room and month already exists', 'error');
          return prev;
        }
        const total = opts.base_rent + opts.gas_bill + opts.water_bill + opts.electricity_bill + opts.service_charge + opts.extra_charges - opts.discount;
        const newBill: Bill = {
          id: nextId(prev.bills),
          room_id: opts.roomId,
          user_id: room.current_tenant_id,
          billing_month: opts.month,
          due_date: new Date(opts.dueDate).toISOString(),
          base_rent: opts.base_rent,
          gas_bill: opts.gas_bill,
          water_bill: opts.water_bill,
          electricity_bill: opts.electricity_bill,
          service_charge: opts.service_charge,
          extra_charges: opts.extra_charges,
          late_fee: 0,
          discount: opts.discount,
          total_amount: total,
          notes: opts.notes,
          status: 'unpaid',
          created_at: new Date().toISOString(),
        };
        created = newBill;
        const tenant = prev.users.find((u) => u.id === room.current_tenant_id);
        const activity = createActivity(prev, currentUser?.id ?? 0, 'bill_created', `created bill for ${tenant?.name} (${opts.month})`);
        const notif = createNotification(prev, room.current_tenant_id, 'New bill generated', `Your bill for ${opts.month} is ready: BDT ${total.toLocaleString()}`, 'info', 'history');
        return {
          ...prev,
          bills: [newBill, ...prev.bills],
          activities: [activity, ...prev.activities],
          notifications: [notif, ...prev.notifications],
        };
      });
      if (!opts.silent && created) push(`Bill generated for ${opts.month}`);
      return created;
    },

    submitPayment(billId: number, method: Payment['payment_method'], trxId: string, screenshot: string) {
      if (!currentUser) return;
      setStore((prev) => {
        const bill = prev.bills.find((b) => b.id === billId && b.user_id === currentUser.id);
        if (!bill) {
          push('Bill not found', 'error');
          return prev;
        }
        if (prev.payments.some((p) => p.transaction_id.toLowerCase() === trxId.trim().toLowerCase())) {
          push('This Transaction ID already exists', 'error');
          return prev;
        }
        const newPayment: Payment = {
          id: nextId(prev.payments),
          bill_id: bill.id,
          user_id: currentUser.id,
          amount_paid: bill.total_amount,
          payment_method: method,
          transaction_id: trxId.trim(),
          screenshot_url: screenshot || receiptDataUrl(method, trxId.trim(), bill.total_amount),
          status: 'pending',
          submitted_at: new Date().toISOString(),
          verified_at: null,
          verified_by: null,
        };
        const activity = createActivity(prev, currentUser.id, 'payment_submitted', `submitted ${method} payment for ${bill.billing_month}`);
        // Notify all admins/managers
        const notifs = prev.users
          .filter((u) => u.role === 'admin' || u.role === 'manager')
          .map((u) => createNotification(prev, u.id, 'New payment submitted', `${currentUser.name} submitted BDT ${bill.total_amount.toLocaleString()} for ${bill.billing_month}`, 'info', 'payments'));
        return {
          ...prev,
          payments: [newPayment, ...prev.payments],
          bills: prev.bills.map((b) => (b.id === bill.id ? { ...b, status: 'pending' as const } : b)),
          activities: [activity, ...prev.activities],
          notifications: [...notifs, ...prev.notifications],
        };
      });
      push('Payment submitted for verification');
    },

    verifyPayment(paymentId: number, status: Exclude<PaymentStatus, 'pending'>, reason?: string) {
      if (!currentUser) return;
      setStore((prev) => {
        const payment = prev.payments.find((p) => p.id === paymentId);
        if (!payment) return prev;
        const tenant = prev.users.find((u) => u.id === payment.user_id);
        const activity = createActivity(prev, currentUser.id, status === 'approved' ? 'payment_approved' : 'payment_rejected', `${status === 'approved' ? 'approved' : 'rejected'} payment from ${tenant?.name}`);
        const notif = createNotification(
          prev,
          payment.user_id,
          status === 'approved' ? 'Payment approved ✓' : 'Payment rejected',
          status === 'approved' ? `Your payment of BDT ${payment.amount_paid.toLocaleString()} has been verified` : `Your payment was rejected: ${reason ?? 'Please contact your manager'}`,
          status === 'approved' ? 'success' : 'error',
          'history',
        );
        return {
          ...prev,
          payments: prev.payments.map((p) => (p.id === paymentId ? { ...p, status, verified_by: currentUser.id, verified_at: new Date().toISOString(), rejection_reason: reason } : p)),
          bills: prev.bills.map((b) => (b.id === payment.bill_id ? { ...b, status: status === 'approved' ? 'paid' : 'unpaid' } : b)),
          activities: [activity, ...prev.activities],
          notifications: [notif, ...prev.notifications],
        };
      });
      push(`Payment ${status}`);
    },

    createTicket(opts: { user_id: number; title: string; description: string; category: HelpToken['category']; priority: TicketPriority }) {
      setStore((prev) => {
        const newTicket: HelpToken = {
          id: nextId(prev.helpTokens),
          ...opts,
          status: 'open',
          created_at: new Date().toISOString(),
          responses: [],
        };
        const tenant = prev.users.find((u) => u.id === opts.user_id);
        const activity = createActivity(prev, opts.user_id, 'ticket_created', `created ticket "${opts.title}"`);
        const notifs = prev.users
          .filter((u) => u.role === 'admin' || u.role === 'manager')
          .map((u) => createNotification(prev, u.id, `New ${opts.priority} ticket`, `${tenant?.name}: ${opts.title}`, opts.priority === 'urgent' ? 'error' : 'warning', 'support'));
        return {
          ...prev,
          helpTokens: [newTicket, ...prev.helpTokens],
          activities: [activity, ...prev.activities],
          notifications: [...notifs, ...prev.notifications],
        };
      });
      push('Ticket created');
    },

    updateTicketStatus(ticketId: number, status: TicketStatus) {
      setStore((prev) => {
        const ticket = prev.helpTokens.find((t) => t.id === ticketId);
        if (!ticket) return prev;
        const activity = createActivity(prev, currentUser?.id ?? 0, 'ticket_updated', `updated ticket "${ticket.title}" → ${status}`);
        const notif = createNotification(prev, ticket.user_id, 'Ticket updated', `Your ticket "${ticket.title}" is now ${status.replace('_', ' ')}`, 'info', 'support');
        return {
          ...prev,
          helpTokens: prev.helpTokens.map((t) => (t.id === ticketId ? { ...t, status, resolved_at: status === 'resolved' ? new Date().toISOString() : t.resolved_at } : t)),
          activities: [activity, ...prev.activities],
          notifications: [notif, ...prev.notifications],
        };
      });
      push('Ticket updated');
    },

    addTicketResponse(ticketId: number, userId: number, message: string) {
      setStore((prev) => {
        const ticket = prev.helpTokens.find((t) => t.id === ticketId);
        if (!ticket) return prev;
        return {
          ...prev,
          helpTokens: prev.helpTokens.map((t) =>
            t.id === ticketId
              ? { ...t, responses: [...t.responses, { id: nextId(t.responses), user_id: userId, message, created_at: new Date().toISOString() }] }
              : t,
          ),
        };
      });
      push('Reply added');
    },

    updatePassword(userId: number, password: string) {
      setStore((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === userId ? { ...u, password, is_first_login: false } : u)),
      }));
      push('Password updated');
    },

    updateProfileImages(userId: number, profile_image_url?: string, nid_image_url?: string) {
      setStore((prev) => ({
        ...prev,
        users: prev.users.map((u) => {
          if (u.id === userId) {
            return {
              ...u,
              profile_image_url: profile_image_url !== undefined ? profile_image_url : u.profile_image_url,
              nid_image_url: nid_image_url !== undefined ? nid_image_url : u.nid_image_url,
            };
          }
          return u;
        }),
      }));
      push('Profile images updated successfully');
    },

    updateSettings(settings: AppSettings) {
      setStore((prev) => {
        const activity = createActivity(prev, currentUser?.id ?? 0, 'settings_updated', 'updated organization settings');
        return { ...prev, settings, activities: [activity, ...prev.activities] };
      });
      push('Settings saved');
    },

    sendNotice(opts: { title: string; message: string; priority: Notice['priority']; targetUserIds: number[] }) {
      if (!currentUser) return;
      setStore((prev) => {
        const newNotice: Notice = {
          id: nextId(prev.notices),
          sender_id: currentUser.id,
          target_user_ids: opts.targetUserIds,
          title: opts.title,
          message: opts.message,
          priority: opts.priority,
          created_at: new Date().toISOString(),
        };
        // Create notifications for target tenants
        const targets = opts.targetUserIds.length > 0
          ? prev.users.filter((u) => opts.targetUserIds.includes(u.id))
          : prev.users.filter((u) => u.role === 'user');
        const notifs = targets.map((u) =>
          createNotification(prev, u.id, `📢 ${opts.title}`, opts.message, opts.priority === 'urgent' ? 'error' : opts.priority === 'important' ? 'warning' : 'info', 'home'),
        );
        const activity = createActivity(prev, currentUser.id, 'notice_sent', `sent notice "${opts.title}" to ${targets.length} tenant(s)`);
        return {
          ...prev,
          notices: [newNotice, ...prev.notices],
          notifications: [...notifs, ...prev.notifications],
          activities: [activity, ...prev.activities],
        };
      });
      push('Notice sent successfully');
    },

    sendChatMessage(receiverId: number, message: string) {
      if (!currentUser) return;
      setStore((prev) => {
        const newMsg: ChatMessage = {
          id: nextId(prev.chatMessages),
          sender_id: currentUser.id,
          receiver_id: receiverId,
          message,
          read: false,
          created_at: new Date().toISOString(),
        };
        const notif = createNotification(prev, receiverId, 'New message', `${currentUser.name}: ${message.slice(0, 60)}${message.length > 60 ? '\u2026' : ''}`, 'info', 'chat');
        return {
          ...prev,
          chatMessages: [...prev.chatMessages, newMsg],
          notifications: [notif, ...prev.notifications],
        };
      });
    },

    markChatRead(otherUserId: number) {
      if (!currentUser) return;
      setStore((prev) => ({
        ...prev,
        chatMessages: prev.chatMessages.map((m) =>
          m.sender_id === otherUserId && m.receiver_id === currentUser.id && !m.read
            ? { ...m, read: true }
            : m,
        ),
      }));
    },

    markNotificationsRead(userId: number) {
      setStore((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => (n.user_id === userId ? { ...n, read: true } : n)),
      }));
    },

    markNotificationRead(notificationId: number) {
      setStore((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => (n.id === notificationId ? { ...n, read: true } : n)),
      }));
    },
  };
}
