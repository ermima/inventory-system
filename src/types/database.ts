// src/types/database.ts

export type UserRole = 'ADMIN' | 'MANAGER' | 'SELLS';

export interface UserProfile {
  id: string;
  role: UserRole;
  created_at: string;
}

export interface InventoryItem {
  id: string;
  code: string;
  name: string;
  type: string;
  unit: string;
  price: number;
  cost_price: number;
  stock_quantity: number;
  store_id?: string; 
  stores?: {         
    name: string;
  };
  created_at: string;
  updated_at: string;
}

export interface SoldItemRecord {
  id: string;
  sale_id: string;
  quantity: number;
  price_at_time: number;
  created_at: string;
  items: {
    name: string;
    code: string;
  };
  sales: {
    created_at: string;
  };
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  created_at: string;
  updated_at: string;
}

export interface StoreLocation {
  id: string;
  name: string;
  location: string;
  manager_name: string;
  phone: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}


export interface BankAccount {
  id: string;
  bank_name: string;
  account_name: string;
  account_number: string;
  branch: string;
  currency: string;
  created_at: string;
  updated_at: string;
}

export interface Creditor {
  id: string;
  supplier_name: string;
  contact_person: string;
  phone: string;
  amount_owed: number;
  due_date: string;
  created_at: string;
  updated_at: string;
}

export interface DailyCost {
  id: string;
  user_id: string;
  amount: number;
  reason: string;
  created_at: string;
  user_email?: string; // We will map this in the UI
}