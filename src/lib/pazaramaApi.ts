import { db } from './firebase';
import { doc, getDoc } from 'firebase/firestore';

const PROXY_URL = 'http://localhost:8787';

interface PazaramaCreds {
  baseUrl: string;
  clientId?: string;
  clientSecret?: string;
  supplierId?: string;
}

export async function getPazaramaCredentials(companyId: string): Promise<PazaramaCreds | null> {
  const docRef = doc(db, 'companies', companyId);
  const snap = await getDoc(docRef);
  
  if (snap.exists()) {
    const data = snap.data() as any;
    if (data.pazarama_supplier_id && data.pazarama_client_id && data.pazarama_client_secret) {
      return {
        baseUrl: 'https://isortagimapi.pazarama.com',
        supplierId: data.pazarama_supplier_id,
        clientId: data.pazarama_client_id,
        clientSecret: data.pazarama_client_secret,
      };
    }
  }
  return null;
}

export async function getPazaramaToken(creds: PazaramaCreds): Promise<string | null> {
  if (!creds.clientId || !creds.clientSecret) {
      console.warn('Missing Pazarama credentials');
      return null;
  }
  
  const tokenUrl = 'https://isortagimgiris.pazarama.com/connect/token';
  const url = `${PROXY_URL}/proxy?url=${encodeURIComponent(tokenUrl)}`;
  
  const basic = btoa(`${creds.clientId.trim()}:${creds.clientSecret.trim()}`);
  
  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    scope: 'merchantgatewayapi.fullaccess',
  }).toString();

  try {
    const res = await fetch(url, {
        method: 'POST',
        headers: {
        'Authorization': `Basic ${basic}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        },
        body,
    });

    if (!res.ok) {
        const text = await res.text();
        console.error('Pazarama Token Failed:', res.status, text);
        // Do not return here, let it fail naturally or return null
        return null;
    }

    const json = await res.json();
    return json?.access_token || null;
  } catch (error) {
      console.error('Pazarama Token Exception:', error);
      return null;
  }
}

export async function fetchPazaramaOrders(creds: PazaramaCreds, payload: any, token?: string) {
  const target = `${creds.baseUrl.replace(/\/+$/, '')}/order/getOrdersForApi`;
  const url = `${PROXY_URL}/proxy?url=${encodeURIComponent(target)}`;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Pazarama API Error: ${res.status} - ${text}`);
  }
  return res.json();
}
