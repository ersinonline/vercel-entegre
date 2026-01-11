import { db } from './firebase';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  addDoc,
  updateDoc,
  serverTimestamp,
  deleteDoc,
  orderBy,
  limit,
} from 'firebase/firestore';

export async function updateCompany(companyId: string, payload: any) {
  const ref = doc(db, 'companies', companyId);
  await updateDoc(ref, payload);
}

// --- Products ---

export async function findProductByKeys(companyId: string, keys: { sku?: string; barcode?: string; gtin?: string }) {
  const base = collection(db, 'companies', companyId, 'products');
  if (keys.sku) {
    const q = query(base, where('sku', '==', keys.sku));
    const snap = await getDocs(q);
    if (!snap.empty) return { id: snap.docs[0].id, ...snap.docs[0].data() };
  }
  if (keys.barcode) {
    const q = query(base, where('barcode', '==', keys.barcode));
    const snap = await getDocs(q);
    if (!snap.empty) return { id: snap.docs[0].id, ...snap.docs[0].data() };
  }
  if (keys.gtin) {
    const q = query(base, where('gtin', '==', keys.gtin));
    const snap = await getDocs(q);
    if (!snap.empty) return { id: snap.docs[0].id, ...snap.docs[0].data() };
  }
  return null;
}

export async function updateProduct(companyId: string, productId: string, payload: any) {
  const ref = doc(db, 'companies', companyId, 'products', productId);
  await updateDoc(ref, { ...payload, updatedAt: serverTimestamp() });
}

export async function insertProduct(companyId: string, payload: any) {
  const col = collection(db, 'companies', companyId, 'products');
  await addDoc(col, { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}

export async function listProducts(companyId: string) {
  const col = collection(db, 'companies', companyId, 'products');
  const q = query(col, orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function deleteProduct(companyId: string, id: string) {
  const ref = doc(db, 'companies', companyId, 'products', id);
  await deleteDoc(ref);
}

// --- Sales & POS ---

export async function insertSale(companyId: string, payload: any) {
  const col = collection(db, 'companies', companyId, 'sales');
  const docRef = await addDoc(col, { ...payload, createdAt: serverTimestamp() });
  return { id: docRef.id, ...payload };
}

export async function insertSaleItem(companyId: string, payload: any) {
  const col = collection(db, 'companies', companyId, 'sale_items');
  await addDoc(col, payload);
}

export async function listSales(companyId: string) {
  const col = collection(db, 'companies', companyId, 'sales');
  const q = query(col, orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function listSaleItems(companyId: string, saleId: string) {
  const col = collection(db, 'companies', companyId, 'sale_items');
  const q = query(col, where('sale_id', '==', saleId));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function deleteSale(companyId: string, id: string) {
  const ref = doc(db, 'companies', companyId, 'sales', id);
  await deleteDoc(ref);

  // Delete related Incomes
  const incomeCol = collection(db, 'companies', companyId, 'incomes');
  const incomeQ = query(incomeCol, where('sale_id', '==', id));
  const incomeSnap = await getDocs(incomeQ);
  for (const d of incomeSnap.docs) {
    await deleteDoc(d.ref);
  }

  // Delete related Expenses
  const expenseCol = collection(db, 'companies', companyId, 'expenses');
  const expenseQ = query(expenseCol, where('sale_id', '==', id));
  const expenseSnap = await getDocs(expenseQ);
  for (const d of expenseSnap.docs) {
    await deleteDoc(d.ref);
  }

  // Delete related Invoices
  await deleteInvoiceBySaleId(companyId, id);
}

export async function getSale(companyId: string, id: string) {
  const ref = doc(db, 'companies', companyId, 'sales', id);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    return { id: snap.id, ...snap.data() };
  }
  return null;
}

export async function updateSale(companyId: string, id: string, payload: any) {
  const ref = doc(db, 'companies', companyId, 'sales', id);
  await updateDoc(ref, payload);
}

export async function insertStockMovement(companyId: string, payload: any) {
  const col = collection(db, 'companies', companyId, 'stock_movements');
  await addDoc(col, { ...payload, created_at: serverTimestamp() });
}

// --- Expenses & Incomes ---

export async function listExpenses(companyId: string) {
  const col = collection(db, 'companies', companyId, 'expenses');
  const q = query(col, orderBy('date', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function insertExpense(companyId: string, payload: any) {
  const col = collection(db, 'companies', companyId, 'expenses');
  const docRef = await addDoc(col, { ...payload, created_at: serverTimestamp() });
  return { id: docRef.id, ...payload };
}

export async function deleteExpense(companyId: string, id: string) {
  const ref = doc(db, 'companies', companyId, 'expenses', id);
  await deleteDoc(ref);
}

export async function updateExpense(companyId: string, id: string, payload: any) {
  const ref = doc(db, 'companies', companyId, 'expenses', id);
  await updateDoc(ref, payload);
}

export async function listIncomes(companyId: string) {
  const col = collection(db, 'companies', companyId, 'incomes');
  const q = query(col, orderBy('date', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function insertIncome(companyId: string, payload: any) {
  const col = collection(db, 'companies', companyId, 'incomes');
  const docRef = await addDoc(col, { ...payload, created_at: serverTimestamp() });
  return { id: docRef.id, ...payload };
}

export async function deleteIncome(companyId: string, id: string) {
  const ref = doc(db, 'companies', companyId, 'incomes', id);
  await deleteDoc(ref);
}

export async function updateIncome(companyId: string, id: string, payload: any) {
  const ref = doc(db, 'companies', companyId, 'incomes', id);
  await updateDoc(ref, payload);
}

// --- Bank Accounts ---

export async function listBankAccounts(companyId: string) {
  const col = collection(db, 'companies', companyId, 'bank_accounts');
  const snap = await getDocs(col);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function insertBankAccount(companyId: string, payload: any) {
  const col = collection(db, 'companies', companyId, 'bank_accounts');
  await addDoc(col, { ...payload, created_at: serverTimestamp() });
}

export async function updateBankAccountBalance(companyId: string, id: string, newBalance: number) {
  const ref = doc(db, 'companies', companyId, 'bank_accounts', id);
  await updateDoc(ref, { current_balance: newBalance });
}

export async function deleteBankAccount(companyId: string, id: string) {
  const ref = doc(db, 'companies', companyId, 'bank_accounts', id);
  await deleteDoc(ref);
}

export async function listBankTransactions(companyId: string, accountId?: string) {
  const col = collection(db, 'companies', companyId, 'bank_transactions');
  let q;
  if (accountId) {
    q = query(col, where('account_id', '==', accountId), orderBy('date', 'desc'));
  } else {
    q = query(col, orderBy('date', 'desc'));
  }
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function insertBankTransaction(companyId: string, payload: any) {
  const col = collection(db, 'companies', companyId, 'bank_transactions');
  await addDoc(col, { ...payload, created_at: serverTimestamp() });
}

export async function deleteBankTransaction(companyId: string, id: string) {
  const ref = doc(db, 'companies', companyId, 'bank_transactions', id);
  await deleteDoc(ref);
}

// --- XML Imports ---

export async function listXmlSources(companyId: string) {
  const col = collection(db, 'companies', companyId, 'xmlSources');
  const snap = await getDocs(col);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function insertXmlSource(companyId: string, payload: any) {
  const col = collection(db, 'companies', companyId, 'xmlSources');
  const docRef = await addDoc(col, { ...payload, createdAt: serverTimestamp(), last_import_at: null });
  return { id: docRef.id, ...payload };
}

export async function deleteXmlSource(companyId: string, id: string) {
  const ref = doc(db, 'companies', companyId, 'xmlSources', id);
  await deleteDoc(ref);
}

export async function updateXmlSource(companyId: string, id: string, payload: any) {
  const ref = doc(db, 'companies', companyId, 'xmlSources', id);
  await updateDoc(ref, payload);
}

export async function insertXmlImport(companyId: string, payload: any) {
  const col = collection(db, 'companies', companyId, 'xmlImports');
  const docRef = await addDoc(col, { ...payload, import_date: serverTimestamp() });
  const snap = await getDoc(docRef);
  return { id: docRef.id, ...snap.data() };
}

export async function updateXmlImport(companyId: string, id: string, payload: any) {
  const ref = doc(db, 'companies', companyId, 'xmlImports', id);
  await updateDoc(ref, payload);
}

export async function listXmlImports(companyId: string) {
  const col = collection(db, 'companies', companyId, 'xmlImports');
  const q = query(col, orderBy('import_date', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function setXmlRule(companyId: string, sourceId: string, rule: any) {
  const ref = doc(db, 'companies', companyId, 'xmlRules', sourceId);
  await updateDoc(ref, rule).catch(async () => {
    await addDoc(collection(db, 'companies', companyId, 'xmlRules'), { sourceId, ...rule });
  });
}

export async function getXmlRule(companyId: string, sourceId: string) {
  const col = collection(db, 'companies', companyId, 'xmlRules');
  const q = query(col, where('sourceId', '==', sourceId));
  const snap = await getDocs(q);
  if (!snap.empty) {
    const d = snap.docs[0];
    const x = d.data() as any;
    return {
      multiplier: x.multiplier ?? 2,
      addition: x.addition ?? 90,
      updateStock: x.updateStock ?? true,
      updatePrice: x.updatePrice ?? true,
      addNew: x.addNew ?? false,
    };
  }
  return null;
}
// --- Invoices ---

export async function listSalesMinimal(companyId: string) {
  const col = collection(db, 'companies', companyId, 'sales');
  const q = query(col, orderBy('createdAt', 'desc'), limit(50));
  const snap = await getDocs(q);
  return snap.docs.map((d) => {
    const x = d.data() as any;
    return {
      id: d.id,
      order_number: x.order_number || '',
      customer_name: x.customer_name || '',
      total_amount: x.total_amount || 0,
    };
  });
}

export async function insertInvoice(companyId: string, payload: any) {
  const col = collection(db, 'companies', companyId, 'invoices');
  await addDoc(col, { ...payload, created_at: serverTimestamp() });
}

export async function listInvoices(companyId: string) {
  const col = collection(db, 'companies', companyId, 'invoices');
  const q = query(col, orderBy('invoice_date', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function updateInvoice(companyId: string, id: string, payload: any) {
  const ref = doc(db, 'companies', companyId, 'invoices', id);
  await updateDoc(ref, payload);
}

export async function deleteInvoice(companyId: string, id: string) {
  const ref = doc(db, 'companies', companyId, 'invoices', id);
  await deleteDoc(ref);
}

export async function deleteInvoiceBySaleId(companyId: string, saleId: string) {
  const col = collection(db, 'companies', companyId, 'invoices');
  const q = query(col, where('sale_id', '==', saleId));
  const snap = await getDocs(q);
  
  for (const d of snap.docs) {
    await deleteDoc(d.ref);
  }
}

// --- Customers ---

export async function listCustomers(companyId: string) {
  const col = collection(db, 'companies', companyId, 'customers');
  const q = query(col, orderBy('name', 'asc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

function toCustomerKey(name: string) {
  return name
    .toLocaleLowerCase('tr-TR')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\s/g, '');
}

export async function insertCustomer(companyId: string, payload: any) {
  const col = collection(db, 'companies', companyId, 'customers');
  const name = String(payload?.name || '').trim();
  const name_key = payload?.name_key || (name ? toCustomerKey(name) : undefined);
  const docRef = await addDoc(col, { ...payload, name, name_key, created_at: serverTimestamp(), balance: 0 });
  return { id: docRef.id, ...payload, name, name_key };
}

export async function updateCustomer(companyId: string, id: string, payload: any) {
  const ref = doc(db, 'companies', companyId, 'customers', id);
  const name = payload?.name ? String(payload.name).trim() : undefined;
  const name_key = name ? toCustomerKey(name) : undefined;
  await updateDoc(ref, { ...payload, ...(name ? { name, name_key } : {}), updated_at: serverTimestamp() });
}

export async function deleteCustomer(companyId: string, id: string) {
  const ref = doc(db, 'companies', companyId, 'customers', id);
  await deleteDoc(ref);
}

export async function getCustomer(companyId: string, id: string) {
  const ref = doc(db, 'companies', companyId, 'customers', id);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    return { id: snap.id, ...snap.data() };
  }
  return null;
}

export async function upsertCustomerByName(companyId: string, payload: { name: string; phone?: string; email?: string; address?: string; source?: string }) {
  const col = collection(db, 'companies', companyId, 'customers');
  const name = String(payload.name || '').trim();
  const name_key = toCustomerKey(name);
  const q = query(col, where('name_key', '==', name_key), limit(1));
  const snap = await getDocs(q);
  if (!snap.empty) {
    const existing = snap.docs[0];
    await updateDoc(existing.ref, { ...payload, name, name_key, updated_at: serverTimestamp() });
    return { id: existing.id, ...(existing.data() as any), ...payload, name, name_key };
  }
  const docRef = await addDoc(col, { ...payload, name, name_key, created_at: serverTimestamp(), balance: 0 });
  return { id: docRef.id, ...payload, name, name_key };
}

export async function listSalesByCustomerId(companyId: string, customerId: string) {
  const col = collection(db, 'companies', companyId, 'sales');
  const q = query(col, where('customer_id', '==', customerId), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function listSalesByCustomerNameKey(companyId: string, nameKey: string) {
  const col = collection(db, 'companies', companyId, 'sales');
  const q = query(col, where('customer_name_key', '==', nameKey), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function listInvoicesByCustomerId(companyId: string, customerId: string) {
  const col = collection(db, 'companies', companyId, 'invoices');
  const q = query(col, where('customer_id', '==', customerId), orderBy('invoice_date', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function listInvoicesByCustomerNameKey(companyId: string, nameKey: string) {
  const col = collection(db, 'companies', companyId, 'invoices');
  const q = query(col, where('customer_name_key', '==', nameKey), orderBy('invoice_date', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function updateCustomerBalance(companyId: string, id: string, amount: number, type: 'credit' | 'debit') {
  // credit: alacak (müşteri ödeme yaptı), debit: borç (müşteri ürün aldı)
  const ref = doc(db, 'companies', companyId, 'customers', id);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    const current = snap.data().balance || 0;
    const newBalance = type === 'debit' ? current + amount : current - amount;
    await updateDoc(ref, { balance: newBalance, updated_at: serverTimestamp() });
  }
}
