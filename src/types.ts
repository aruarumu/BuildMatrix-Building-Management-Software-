export type Role = 'admin' | 'manager' | 'collector' | 'user';
export type BillStatus = 'unpaid' | 'pending' | 'paid' | 'overdue';
export type PaymentStatus = 'pending' | 'approved' | 'rejected';
export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';
export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';
export type ActivityKind =
  | 'login'
  | 'bill_created'
  | 'payment_submitted'
  | 'payment_approved'
  | 'payment_rejected'
  | 'tenant_added'
  | 'building_added'
  | 'room_added'
  | 'tenant_assigned'
  | 'ticket_created'
  | 'ticket_updated'
  | 'settings_updated'
  | 'notice_sent'
  | 'chat_message';

export interface User {
  id: number;
  name: string;
  email: string;
  phone?: string;
  password: string;
  role: Role;
  nid_number?: string;
  profile_initials: string;
  color: string;
  is_first_login: boolean;
  joined_at: string;
  status: 'active' | 'inactive';
  profile_image_url?: string;
  nid_image_url?: string;
}

export interface Building {
  id: number;
  name: string;
  address: string;
  floors: number;
  manager_id?: number | null;
  created_at: string;
}

export interface Room {
  id: number;
  building_id: number;
  room_number: string;
  floor_number: number;
  size_sqft: number;
  base_rent: number;
  current_tenant_id: number | null;
  tenant_since?: string | null;
}

export interface Bill {
  id: number;
  room_id: number;
  user_id: number;
  billing_month: string;
  due_date: string;
  base_rent: number;
  gas_bill: number;
  water_bill: number;
  electricity_bill: number;
  service_charge: number;
  extra_charges: number;
  late_fee: number;
  discount: number;
  total_amount: number;
  notes?: string;
  status: BillStatus;
  created_at: string;
}

export interface Payment {
  id: number;
  bill_id: number;
  user_id: number;
  amount_paid: number;
  payment_method: 'bKash' | 'Rocket' | 'Nagad' | 'Bank' | 'Cash';
  transaction_id: string;
  screenshot_url: string;
  status: PaymentStatus;
  notes?: string;
  submitted_at: string;
  verified_at?: string | null;
  verified_by: number | null;
  rejection_reason?: string;
}

export interface HelpToken {
  id: number;
  user_id: number;
  title: string;
  description: string;
  category: 'plumbing' | 'electrical' | 'cleaning' | 'security' | 'other';
  priority: TicketPriority;
  status: TicketStatus;
  assigned_to?: number | null;
  created_at: string;
  resolved_at?: string | null;
  responses: TicketResponse[];
}

export interface TicketResponse {
  id: number;
  user_id: number;
  message: string;
  created_at: string;
}

export interface Notification {
  id: number;
  user_id: number;
  title: string;
  message: string;
  kind: 'info' | 'success' | 'warning' | 'error';
  link?: string;
  read: boolean;
  created_at: string;
}

export interface Activity {
  id: number;
  actor_id: number;
  kind: ActivityKind;
  description: string;
  meta?: Record<string, unknown>;
  created_at: string;
}

export interface ChatMessage {
  id: number;
  sender_id: number;
  receiver_id: number;
  message: string;
  read: boolean;
  created_at: string;
}

export interface Notice {
  id: number;
  sender_id: number;
  target_user_ids: number[];
  title: string;
  message: string;
  priority: 'normal' | 'important' | 'urgent';
  created_at: string;
}

export interface AppSettings {
  organization_name: string;
  currency: string;
  bill_due_day: number;
  late_fee_per_day: number;
  payment_methods: {
    bKash?: string;
    Rocket?: string;
    Nagad?: string;
    Bank?: string;
  };
  theme: 'dark' | 'light';
}

export interface AppState {
  users: User[];
  buildings: Building[];
  rooms: Room[];
  bills: Bill[];
  payments: Payment[];
  helpTokens: HelpToken[];
  notifications: Notification[];
  activities: Activity[];
  chatMessages: ChatMessage[];
  notices: Notice[];
  settings: AppSettings;
}
