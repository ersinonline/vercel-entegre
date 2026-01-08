export interface User {
  id: string;
  email: string;
  full_name?: string;
}

export interface Company {
  id: string;
  name: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
}

export interface CompanyMember {
  id: string;
  company_id: string;
  user_id: string;
  role: 'owner' | 'admin' | 'staff';
  created_at: string;
}

export interface Product {
  id: string;
  company_id: string;
  sku?: string;
  barcode?: string;
  gtin?: string;
  name: string;
  brand?: string;
  category?: string;
  category_path?: string;
  description_html?: string;
  purchase_price?: number;
  sale_price: number;
  tax_rate: number;
  currency: string;
  stock: number;
  min_stock: number;
  source: 'manual' | 'xml1' | 'xml2' | 'xml3';
  external_id?: string;
  images?: string[];
  variants?: any[];
  created_at: string;
  updated_at: string;
}

export interface Sale {
  id: string;
  company_id: string;
  sale_type: 'pos' | 'marketplace';
  marketplace?: string;
  order_number?: string;
  customer_name?: string;
  subtotal: number;
  tax_amount: number;
  discount_amount: number;
  shipping_cost: number;
  commission_amount: number;
  total_amount: number;
  payment_method?: string;
  status: 'completed' | 'cancelled' | 'returned';
  created_at: string;
  updated_at: string;
}

export interface SaleItem {
  id: string;
  sale_id: string;
  product_id?: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  unit_cost?: number;
  tax_rate: number;
  created_at: string;
}

export interface Expense {
  id: string;
  company_id: string;
  category: string;
  amount: number;
  description?: string;
  expense_date: string;
  bank_account_id?: string;
  attachments?: string[];
  created_at: string;
}

export interface Income {
  id: string;
  company_id: string;
  category: string;
  amount: number;
  description?: string;
  income_date: string;
  bank_account_id?: string;
  attachments?: string[];
  created_at: string;
}

export interface BankAccount {
  id: string;
  company_id: string;
  bank_name: string;
  iban?: string;
  account_name: string;
  opening_balance: number;
  current_balance: number;
  created_at: string;
  updated_at: string;
}

export interface Invoice {
  id: string;
  company_id: string;
  invoice_number: string;
  invoice_date: string;
  customer_name?: string;
  related_sale_id?: string;
  file_url?: string;
  file_path?: string;
  created_at: string;
}

export interface AuthContextType {
  user: User | null;
  company: Company | null;
  loading: boolean;
  signUp: (email: string, password: string, companyName: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  createCompany: (companyName: string) => Promise<void>;
}
