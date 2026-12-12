export const GALLON_PRICE = 18500;

export interface Building {
  id: number;
  code: string;
  name: string;
  full_stock: number;
  empty_stock: number;
  max_capacity: number;
  updated_at: string;
}

export type PaymentStatus = "PENDING" | "PAID" | "FAILED";
export type TicketStatus = "WAITING" | "COMPLETED";

export interface Order {
  id: string;
  token_code: string;
  building_id: number;
  student_name: string;
  room_number: string;
  qty: number;
  total_price: number;
  payment_status: PaymentStatus;
  ticket_status: TicketStatus;
  doku_invoice_number: string | null;
  proof_photo_url?: string | null;
  created_at: string;
  verified_at: string | null;
}

export interface OrderWithBuilding extends Order {
  buildings?: Pick<Building, "id" | "code" | "name"> | null;
}

export type RestockStatus = "SCHEDULED" | "IN_TRANSIT" | "COMPLETED";

export interface RestockSchedule {
  id: string;
  building_id: number;
  full_in: number;
  empty_out: number;
  courier_name: string;
  status: RestockStatus;
  created_at: string;
}

export interface RestockScheduleWithBuilding extends RestockSchedule {
  buildings?: Pick<Building, "id" | "code" | "name" | "full_stock" | "empty_stock"> | null;
}

export interface LocalOrderRecord {
  token_code: string;
  student_name: string;
  room_number: string;
  building_code: string;
  building_name: string;
  qty: number;
  total_price: number;
  created_at: string;
}
