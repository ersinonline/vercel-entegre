/*
  # Products, Stock Movements, and Bank Accounts
*/

CREATE TABLE IF NOT EXISTS products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  sku text,
  barcode text,
  gtin text,
  name text NOT NULL,
  brand text,
  category text,
  category_path text,
  description_html text,
  purchase_price decimal(12, 2),
  sale_price decimal(12, 2) NOT NULL,
  tax_rate decimal(5, 2) DEFAULT 0,
  currency text DEFAULT 'TRY',
  stock integer DEFAULT 0,
  min_stock integer DEFAULT 0,
  source text DEFAULT 'manual',
  external_id text,
  images text[],
  variants jsonb DEFAULT '[]'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(company_id, sku),
  UNIQUE(company_id, barcode)
);

ALTER TABLE products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can view products"
  ON products FOR SELECT
  TO authenticated
  USING (company_id IN (
    SELECT company_id FROM company_members WHERE user_id = auth.uid()
  ));

CREATE POLICY "Company members can create products"
  ON products FOR INSERT
  TO authenticated
  WITH CHECK (company_id IN (
    SELECT company_id FROM company_members WHERE user_id = auth.uid()
  ));

CREATE POLICY "Company members can update products"
  ON products FOR UPDATE
  TO authenticated
  USING (company_id IN (
    SELECT company_id FROM company_members WHERE user_id = auth.uid()
  ))
  WITH CHECK (company_id IN (
    SELECT company_id FROM company_members WHERE user_id = auth.uid()
  ));

CREATE TABLE IF NOT EXISTS stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  movement_type text NOT NULL,
  quantity integer NOT NULL,
  reference_type text,
  reference_id text,
  note text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE stock_movements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can view stock movements"
  ON stock_movements FOR SELECT
  TO authenticated
  USING (company_id IN (
    SELECT company_id FROM company_members WHERE user_id = auth.uid()
  ));

CREATE POLICY "Company members can create stock movements"
  ON stock_movements FOR INSERT
  TO authenticated
  WITH CHECK (company_id IN (
    SELECT company_id FROM company_members WHERE user_id = auth.uid()
  ));

CREATE TABLE IF NOT EXISTS bank_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  bank_name text NOT NULL,
  iban text UNIQUE,
  account_name text,
  opening_balance decimal(12, 2) DEFAULT 0,
  current_balance decimal(12, 2) DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE bank_accounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can view bank accounts"
  ON bank_accounts FOR SELECT
  TO authenticated
  USING (company_id IN (
    SELECT company_id FROM company_members WHERE user_id = auth.uid()
  ));

CREATE POLICY "Company members can create bank accounts"
  ON bank_accounts FOR INSERT
  TO authenticated
  WITH CHECK (company_id IN (
    SELECT company_id FROM company_members WHERE user_id = auth.uid()
  ));

CREATE POLICY "Company members can update bank accounts"
  ON bank_accounts FOR UPDATE
  TO authenticated
  USING (company_id IN (
    SELECT company_id FROM company_members WHERE user_id = auth.uid()
  ))
  WITH CHECK (company_id IN (
    SELECT company_id FROM company_members WHERE user_id = auth.uid()
  ));

CREATE INDEX idx_products_company_sku ON products(company_id, sku);
CREATE INDEX idx_products_company_barcode ON products(company_id, barcode);
CREATE INDEX idx_stock_movements_product ON stock_movements(product_id, created_at DESC);
