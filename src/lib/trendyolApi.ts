import { db } from './firebase';
import { doc, getDoc } from 'firebase/firestore';

const PROXY_URL = 'http://localhost:8787';

interface TrendyolCreds {
  supplierId: string;
  apiKey: string;
  apiSecret: string;
}

export async function getTrendyolCredentials(companyId: string): Promise<TrendyolCreds | null> {
  const docRef = doc(db, 'companies', companyId);
  const snap = await getDoc(docRef);
  if (snap.exists()) {
    const data = snap.data();
    if (data.trendyol_supplier_id && data.trendyol_api_key && data.trendyol_api_secret) {
      return {
        supplierId: data.trendyol_supplier_id,
        apiKey: data.trendyol_api_key,
        apiSecret: data.trendyol_api_secret,
      };
    }
  }
  return null;
}

export async function fetchTrendyolOrders(creds: TrendyolCreds, status?: string, startDate?: number, endDate?: number) {
  const { supplierId, apiKey, apiSecret } = creds;
  
  // Construct Basic Auth Header
  const auth = btoa(`${apiKey}:${apiSecret}`);
  
  // Construct Query Params
  const params = new URLSearchParams({
    orderByField: 'PackageLastModifiedDate',
    orderByDirection: 'DESC',
    size: '200', // Max size allowed by API
  });

  if (status) params.append('status', status);
  if (startDate) params.append('startDate', startDate.toString());
  if (endDate) params.append('endDate', endDate.toString());

  // Use the proxy path convention we set up: /trendyol/... maps to https://apigw.trendyol.com/...
  // Original: https://apigw.trendyol.com/integration/order/sellers/{sellerId}/orders
  const path = `/trendyol/integration/order/sellers/${supplierId}/orders`;
  const url = `${PROXY_URL}${path}?${params.toString()}`;

  console.log('Fetching Trendyol Orders via Proxy:', url);

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'Authorization': `Basic ${auth}`,
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Trendyol API Error: ${response.status} - ${text}`);
  }

  return response.json();
}
