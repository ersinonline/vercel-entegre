/*
  # Bank Transactions, XML Sources, and XML Imports
*/

CREATE TABLE IF NOT EXISTS bank_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bank_account_id uuid NOT NULL REFERENCES bank_accounts(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  transaction_type text NOT NULL,
  amount decimal(12, 2) NOT NULL,
  transaction_date date NOT NULL,
  linked_entity_type text,
  linked_entity_id text,
  description text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE bank_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can view transactions"
  ON bank_transactions FOR SELECT
  TO authenticated
  USING (company_id IN (
    SELECT company_id FROM company_members WHERE user_id = auth.uid()
  ));

CREATE POLICY "Company members can create transactions"
  ON bank_transactions FOR INSERT
  TO authenticated
  WITH CHECK (company_id IN (
    SELECT company_id FROM company_members WHERE user_id = auth.uid()
  ));

CREATE TABLE IF NOT EXISTS xml_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  source_name text NOT NULL,
  source_type text NOT NULL,
  feed_url text,
  last_import_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(company_id, source_name)
);

ALTER TABLE xml_sources ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can view xml sources"
  ON xml_sources FOR SELECT
  TO authenticated
  USING (company_id IN (
    SELECT company_id FROM company_members WHERE user_id = auth.uid()
  ));

CREATE POLICY "Company members can create xml sources"
  ON xml_sources FOR INSERT
  TO authenticated
  WITH CHECK (company_id IN (
    SELECT company_id FROM company_members WHERE user_id = auth.uid()
  ));

CREATE TABLE IF NOT EXISTS xml_imports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  source_name text NOT NULL,
  import_status text DEFAULT 'pending',
  products_added integer DEFAULT 0,
  products_updated integer DEFAULT 0,
  error_message text,
  import_date timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE xml_imports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Company members can view xml imports"
  ON xml_imports FOR SELECT
  TO authenticated
  USING (company_id IN (
    SELECT company_id FROM company_members WHERE user_id = auth.uid()
  ));

CREATE POLICY "Company members can create xml imports"
  ON xml_imports FOR INSERT
  TO authenticated
  WITH CHECK (company_id IN (
    SELECT company_id FROM company_members WHERE user_id = auth.uid()
  ));

CREATE INDEX idx_bank_transactions_account ON bank_transactions(bank_account_id, transaction_date DESC);
