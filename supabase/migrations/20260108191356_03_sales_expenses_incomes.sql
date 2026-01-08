/*
  # Sales, Expenses, Incomes, Invoices
*/

CREATE TABLE IF NOT EXISTS sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  sale_type text NOT NULL,
  marketplace text,
  order_number text,
  customer_name text,
  subtotal decimal(12, 2) DEFAULT 0,
  tax_amount decimal(12, 2) DEFAULT 0,
  discount_amount decimal(12, 2) DEFAULT 0,
  shipping_cost decimal(12, 2) DEFAULT 0,
  commission_amount decimal(12, 2) DEFAULT 0,
  total_amount decimal(12, 2) NOT NULL,
  payment_method text,
  status text DEFAULT 'completed',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE sales ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can view sales"
  ON sales FOR SELECT
  TO authenticated
  USING (company_id IN (
    SELECT company_id FROM company_members WHERE user_id = auth.uid()
  ));

CREATE POLICY "Company members can create sales"
  ON sales FOR INSERT
  TO authenticated
  WITH CHECK (company_id IN (
    SELECT company_id FROM company_members WHERE user_id = auth.uid()
  ));

CREATE POLICY "Company members can update sales"
  ON sales FOR UPDATE
  TO authenticated
  USING (company_id IN (
    SELECT company_id FROM company_members WHERE user_id = auth.uid()
  ))
  WITH CHECK (company_id IN (
    SELECT company_id FROM company_members WHERE user_id = auth.uid()
  ));

CREATE TABLE IF NOT EXISTS sale_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id uuid NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  product_id uuid REFERENCES products(id),
  product_name text NOT NULL,
  quantity integer NOT NULL,
  unit_price decimal(12, 2) NOT NULL,
  unit_cost decimal(12, 2),
  tax_rate decimal(5, 2) DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE sale_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can view sale items"
  ON sale_items FOR SELECT
  TO authenticated
  USING (sale_id IN (
    SELECT id FROM sales WHERE company_id IN (
      SELECT company_id FROM company_members WHERE user_id = auth.uid()
    )
  ));

CREATE TABLE IF NOT EXISTS expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  category text NOT NULL,
  amount decimal(12, 2) NOT NULL,
  description text,
  expense_date date NOT NULL,
  bank_account_id uuid REFERENCES bank_accounts(id),
  attachments text[],
  created_at timestamptz DEFAULT now()
);

ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can view expenses"
  ON expenses FOR SELECT
  TO authenticated
  USING (company_id IN (
    SELECT company_id FROM company_members WHERE user_id = auth.uid()
  ));

CREATE POLICY "Company members can create expenses"
  ON expenses FOR INSERT
  TO authenticated
  WITH CHECK (company_id IN (
    SELECT company_id FROM company_members WHERE user_id = auth.uid()
  ));

CREATE TABLE IF NOT EXISTS incomes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  category text NOT NULL,
  amount decimal(12, 2) NOT NULL,
  description text,
  income_date date NOT NULL,
  bank_account_id uuid REFERENCES bank_accounts(id),
  attachments text[],
  created_at timestamptz DEFAULT now()
);

ALTER TABLE incomes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can view incomes"
  ON incomes FOR SELECT
  TO authenticated
  USING (company_id IN (
    SELECT company_id FROM company_members WHERE user_id = auth.uid()
  ));

CREATE POLICY "Company members can create incomes"
  ON incomes FOR INSERT
  TO authenticated
  WITH CHECK (company_id IN (
    SELECT company_id FROM company_members WHERE user_id = auth.uid()
  ));

CREATE TABLE IF NOT EXISTS invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  invoice_number text NOT NULL,
  invoice_date date NOT NULL,
  customer_name text,
  related_sale_id uuid REFERENCES sales(id),
  file_url text,
  file_path text,
  created_at timestamptz DEFAULT now(),
  UNIQUE(company_id, invoice_number)
);

ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can view invoices"
  ON invoices FOR SELECT
  TO authenticated
  USING (company_id IN (
    SELECT company_id FROM company_members WHERE user_id = auth.uid()
  ));

CREATE POLICY "Company members can create invoices"
  ON invoices FOR INSERT
  TO authenticated
  WITH CHECK (company_id IN (
    SELECT company_id FROM company_members WHERE user_id = auth.uid()
  ));

CREATE INDEX idx_sales_company_created ON sales(company_id, created_at DESC);
CREATE INDEX idx_expenses_company_date ON expenses(company_id, expense_date DESC);
CREATE INDEX idx_incomes_company_date ON incomes(company_id, income_date DESC);
