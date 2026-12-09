import { createHash } from 'node:crypto';

const defaultEndpoint = 'https://broadcast-glider-revisable.ngrok-free.dev/api/public/order-status';
const codeFormat = /^[A-Za-z0-9_-]{32}$/u;
const statuses = new Set(['draft', 'awaiting', 'quote', 'approved', 'production', 'shipped', 'cancelled']);
const responseHeaders = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
};

const script = `
const form = document.getElementById('tracking-form');
const code = document.getElementById('code');
const button = document.getElementById('lookup');
const alert = document.getElementById('message');
const result = document.getElementById('result');
const labels = {
  draft: 'Güncel bilgi bekleniyor',
  awaiting: 'Onay bekleniyor',
  quote: 'Fiyat talebi alındı',
  approved: 'Sipariş onaylandı',
  production: 'Üretimde',
  shipped: 'Kargoya verildi',
  cancelled: 'İptal edildi'
};
const timeFormat = new Intl.DateTimeFormat('tr-TR', {
  timeZone: 'Europe/Istanbul', dateStyle: 'medium', timeStyle: 'short'
});
async function lookup(event) {
  if (event) event.preventDefault();
  result.hidden = true;
  const token = code.value.trim();
  if (!/^[A-Za-z0-9_-]{32}$/.test(token)) {
    alert.textContent = 'WhatsApp mesajınızdaki takip kodunu kontrol edin.';
    return;
  }
  alert.textContent = '';
  button.disabled = true;
  button.textContent = 'Sorgulanıyor…';
  try {
    const response = await fetch(location.pathname, {
      method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({code: token}), cache: 'no-store'
    });
    const record = await response.json();
    if (!response.ok) {
      alert.textContent = record.error || 'Sipariş bilgisine şu anda ulaşılamıyor.';
      return;
    }
    document.getElementById('number').textContent = '#' + record.orderNumber;
    document.getElementById('status').textContent = labels[record.status];
    document.getElementById('updated').textContent = timeFormat.format(new Date(record.updatedAt));
    document.getElementById('delivery').textContent = record.delivery || '';
    document.getElementById('delivery-row').hidden = !record.delivery;
    result.hidden = false;
  } catch {
    alert.textContent = 'Sipariş bilgisine şu anda ulaşılamıyor. Biraz sonra tekrar deneyin.';
  } finally {
    button.disabled = false;
    button.textContent = 'Durumu göster';
  }
}
form.addEventListener('submit', lookup);
const sharedCode = location.hash.slice(1);
if (/^[A-Za-z0-9_-]{32}$/.test(sharedCode)) {
  code.value = sharedCode;
  lookup();
}
`;
const scriptHash = createHash('sha256').update(script).digest('base64');

export function GET() {
  return new Response(`<!doctype html>
<html lang="tr">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sipariş Durumu | Aktürk Kuyumculuk</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;background:#f4f0e8;color:#12251f;font:16px/1.55 system-ui,sans-serif}
  header{background:#0e211b;padding:20px max(22px,calc((100vw - 960px)/2))}
  header a{color:#ead5a7;text-decoration:none;font:700 19px Georgia,serif;letter-spacing:.06em}
  main{max-width:620px;margin:64px auto;padding:0 22px 56px}
  h1{font:400 clamp(2.4rem,7vw,3.8rem)/1.05 Georgia,serif;margin:0 0 22px}
  p{margin:0 0 20px;color:#49554e}
  section,form{background:#fffdf8;padding:24px;border:1px solid #caba9a}
  label{display:block;font-weight:650;margin-bottom:8px}
  input,button{font:inherit;border-radius:0;min-height:46px}
  input{width:100%;padding:10px 12px;border:1px solid #9eac9f;background:white;color:#12251f}
  button{margin-top:12px;padding:10px 18px;background:#163c2f;color:white;border:0;cursor:pointer}
  button:disabled{opacity:.65;cursor:wait}
  [hidden]{display:none!important}
  #result{margin-top:18px}
  #result h2{font:700 24px/1.3 Georgia,serif;margin:0 0 12px}
  #number{font-size:15px;color:#47574b;margin-bottom:5px}
  dl{margin:0;padding-top:12px;border-top:1px solid #ddd2be}
  dl div{display:flex;align-items:baseline;justify-content:space-between;gap:14px;padding:5px 0}
  dt{color:#49554e}
  dd{margin:0;text-align:right}
  #message{color:#8b3024;margin:16px 0 0}
  #message:empty{display:none}
  :focus-visible{outline:3px solid #a47928;outline-offset:3px}
  @media(max-width:560px){main{margin-top:40px}section,form{padding:18px}}
</style>
<header><a href="/" aria-label="Aktürk Kuyumculuk ana sayfa">AKTÜRK KUYUMCULUK</a></header>
<main>
  <h1>Sipariş durumu</h1>
  <p>WhatsApp mesajınızdaki özel bağlantıyı açabilir veya takip kodunu girebilirsiniz.</p>
  <form id="tracking-form">
    <label for="code">Takip kodu</label>
    <input id="code" maxlength="32" autocomplete="off" autocapitalize="none" spellcheck="false" required>
    <button id="lookup" type="submit">Durumu göster</button>
    <p id="message" role="alert"></p>
  </form>
  <section id="result" hidden aria-live="polite">
    <p id="number"></p>
    <h2 id="status"></h2>
    <dl>
      <div id="delivery-row"><dt>Tahmini teslim</dt><dd id="delivery"></dd></div>
      <div><dt>Son güncelleme</dt><dd id="updated"></dd></div>
    </dl>
  </section>
</main>
<script>${script}</script>
</html>`, {
    headers: {
      ...responseHeaders,
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': `default-src 'none'; script-src 'sha256-${scriptHash}'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`,
    },
  });
}

function message(error: string, status: number) {
  return Response.json({ error }, { status, headers: responseHeaders });
}

async function readCode(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let length = 0;
  let text = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > 256) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
  try {
    const data: { code?: unknown } | null = JSON.parse(text + decoder.decode());
    return typeof data?.code === 'string' && codeFormat.test(data.code) ? data.code : null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const code = await readCode(request);
  if (!code) return message('WhatsApp mesajınızdaki takip kodunu kontrol edin.', 400);
  try {
    const reply = await fetch(process.env.AKTURK_ORDER_TRACKING_ENDPOINT || defaultEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
    if (reply.status === 404) return message('Sipariş bulunamadı. WhatsApp mesajındaki bağlantıyı tekrar açabilirsiniz.', 404);
    if (!reply.ok) throw new Error('Tracking service unavailable');
    const { orderNumber, status, updatedAt, delivery } = await reply.json();
    if (!Number.isSafeInteger(orderNumber) || orderNumber < 1001 || !statuses.has(status) ||
        typeof updatedAt !== 'string' || !Number.isFinite(Date.parse(updatedAt))) {
      throw new Error('Invalid order status');
    }
    return Response.json({
      orderNumber,
      status,
      updatedAt,
      delivery: typeof delivery === 'string' && /^\d+(?:–\d+)? gün$/u.test(delivery) ? delivery : null,
    }, { headers: responseHeaders });
  } catch {
    return message('Sipariş bilgisine şu anda ulaşılamıyor. Biraz sonra tekrar deneyin.', 503);
  }
}
