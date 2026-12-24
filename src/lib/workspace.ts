import { Order } from './types';

export interface GmailMessageSummary {
  id: string;
  subject: string;
  from: string;
  date: string;
  snippet: string;
}

export interface WorkspaceError {
  status: number;
  disabledApi?: boolean;
  messageBn: string;
  messageEn: string;
}

function parseWorkspaceError(status: number, bodyText: string, apiName: 'Gmail API' | 'Google Drive API'): WorkspaceError {
  const isDisabled = status === 403 && (bodyText.includes('accessNotConfigured') || bodyText.includes('has not been used') || bodyText.includes('is disabled'));
  if (isDisabled) {
    return {
      status,
      disabledApi: true,
      messageBn: `${apiName} এখনো Google Cloud Console-এ চালু করা হয়নি। APIs & Services > Library থেকে "${apiName}" Enable করে কয়েক মিনিট পর আবার চেষ্টা করুন।`,
      messageEn: `${apiName} is not enabled yet in Google Cloud Console. Enable "${apiName}" under APIs & Services > Library and retry in a minute.`,
    };
  }
  if (status === 401) {
    return {
      status,
      messageBn: 'সেশনের মেয়াদ শেষ হয়েছে। অনুগ্রহ করে আবার Google দিয়ে লগইন করুন।',
      messageEn: 'Session token expired. Please reconnect with Google.',
    };
  }
  return {
    status,
    messageBn: `${apiName} কল করতে সমস্যা হয়েছে (কোড ${status})। আবার চেষ্টা করুন।`,
    messageEn: `Failed to call ${apiName} (status ${status}). Please try again.`,
  };
}

export async function fetchRecentOrderEmails(accessToken: string): Promise<GmailMessageSummary[]> {
  const q = encodeURIComponent('order OR ট্রানজেকশন OR bKash OR Nagad OR Madaripur');
  const listRes = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=8&q=${q}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!listRes.ok) {
    throw parseWorkspaceError(listRes.status, await listRes.text(), 'Gmail API');
  }
  const listData = (await listRes.json()) as { messages?: { id: string }[] };
  let ids = listData.messages?.map((m) => m.id) || [];

  // Fallback to latest 6 inbox emails if no order-specific matches
  if (ids.length === 0) {
    const fallbackRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=6', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (fallbackRes.ok) {
      const fbData = (await fallbackRes.json()) as { messages?: { id: string }[] };
      ids = fbData.messages?.map((m) => m.id) || [];
    }
  }

  const results: GmailMessageSummary[] = [];
  for (const id of ids.slice(0, 6)) {
    const msgRes = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(id)}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!msgRes.ok) continue;
    const msgData = (await msgRes.json()) as {
      id: string;
      snippet?: string;
      payload?: { headers?: { name: string; value: string }[] };
    };
    const headers = msgData.payload?.headers || [];
    const getHeader = (name: string) => headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || '';
    results.push({
      id: msgData.id,
      subject: getHeader('Subject') || '(No Subject)',
      from: getHeader('From') || 'Unknown sender',
      date: getHeader('Date') || '',
      snippet: msgData.snippet || '',
    });
  }
  return results;
}

export function buildOrdersCsv(orders: Order[]): string {
  const escape = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const rows = [
    ['Order Number', 'Customer', 'Phone', 'Upazila', 'Payment', 'TrxID', 'Subtotal', 'Delivery Fee', 'Total', 'Status'],
    ...orders.map((o) => [
      o.orderNumber,
      o.customerName,
      o.customerPhone,
      o.upazila,
      o.paymentMethod,
      o.trxId || '',
      o.subtotal,
      o.deliveryFee,
      o.total,
      o.status,
    ]),
  ];
  return rows.map((r) => r.map(escape).join(',')).join('\n');
}

export async function uploadSalesCsvToDrive(
  accessToken: string,
  csvContent: string,
  filename: string
): Promise<{ id: string; name: string; webViewLink?: string }> {
  const boundary = 'madaripur_csv_boundary_7f9';
  const metadata = JSON.stringify({ name: filename, mimeType: 'text/csv' });
  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${metadata}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: text/csv; charset=UTF-8\r\n\r\n` +
    `${csvContent}\r\n` +
    `--${boundary}--`;

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );
  if (!res.ok) {
    throw parseWorkspaceError(res.status, await res.text(), 'Google Drive API');
  }
  return (await res.json()) as { id: string; name: string; webViewLink?: string };
}
