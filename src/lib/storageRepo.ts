import { storage } from './firebase';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';

export async function uploadInvoiceFile(companyId: string, file: File) {
  const fileName = `${companyId}/${Date.now()}_${file.name}`;
  const r = ref(storage, `invoices/${fileName}`);
  await uploadBytes(r, file);
  const url = await getDownloadURL(r);
  return { url, path: `invoices/${fileName}` };
}

export async function deleteInvoiceFile(path: string) {
  const r = ref(storage, path);
  await deleteObject(r);
}
