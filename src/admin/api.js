// Admin panel API client. Every change sends X-Admin: 1, which the server requires (see api/_lib/admin.js).
export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export const SESSION_EXPIRED = 'cc-admin-session-expired';
const NO_API = 'The admin API is not running here. Run `vercel dev` instead of `npm run dev`, or open the deployed site.';

async function call(method, url, body, { raw } = {}) {
  let res;
  try {
    res = await fetch(url, {
      method,
      credentials: 'same-origin',
      headers: {
        ...(method !== 'GET' ? { 'X-Admin': '1' } : {}),
        ...(body !== undefined && !raw ? { 'Content-Type': 'application/json' } : {}),
        ...(raw ? { 'Content-Type': body.type } : {}),
      },
      body: body === undefined ? undefined : raw ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Could not reach the server. Check your connection.', 0);
  }
  const isJson = (res.headers.get('content-type') || '').includes('application/json');
  const data = isJson ? await res.json().catch(() => ({})) : {};
  if (!res.ok) {
    if (res.status === 401 && !(method === 'POST' && url === '/api/admin/session')) window.dispatchEvent(new Event(SESSION_EXPIRED));
    if (!isJson && res.status === 404) throw new ApiError(NO_API, 404);
    throw new ApiError(data.error || `Request failed (${res.status}).`, res.status);
  }
  if (!isJson) throw new ApiError(NO_API, 0); // `npm run dev` answers /api/* with the web page itself
  return data;
}

export const api = {
  session: () => call('GET', '/api/admin/session'),
  signIn: (password) => call('POST', '/api/admin/session', { password }),
  signOut: () => call('DELETE', '/api/admin/session'),

  stats: () => call('GET', '/api/admin/stats'),

  orders: (params) => call('GET', `/api/admin/orders?${new URLSearchParams(params)}`),
  updateOrder: (id, changes) => call('PATCH', `/api/admin/orders?id=${id}`, changes),

  products: () => call('GET', '/api/admin/products'),
  createProduct: (p) => call('POST', '/api/admin/products', p),
  updateProduct: (id, p) => call('PUT', `/api/admin/products?id=${encodeURIComponent(id)}`, p),
  patchProduct: (id, changes) => call('PATCH', `/api/admin/products?id=${encodeURIComponent(id)}`, changes),
  deleteProduct: (id) => call('DELETE', `/api/admin/products?id=${encodeURIComponent(id)}`),
  reorderProducts: (ids) => call('POST', '/api/admin/products?action=reorder', { ids }),
  upload: (blob) => call('POST', '/api/admin/upload', blob, { raw: true }),

  catalog: () => call('GET', '/api/admin/catalog'),
  addCatalogItem: (kind, item) => call('POST', '/api/admin/catalog', { kind, ...item }),
  updateCatalogItem: (kind, id, item) => call('PUT', `/api/admin/catalog?${new URLSearchParams({ kind, id })}`, item),
  deleteCatalogItem: (kind, id, moveTo) => call('DELETE', `/api/admin/catalog?${new URLSearchParams({ kind, id, ...(moveTo ? { moveTo } : {}) })}`),
  reorderCatalog: (kind, ids) => call('POST', '/api/admin/catalog?action=reorder', { kind, ids }),
};

// Shrinks a photo in the browser (longest side 1600px, JPEG) so uploads are fast and fit Vercel's limits.
export async function shrinkImage(file, maxSide = 1600) {
  if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type) && !/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) {
    throw new Error(`${file.name} is not a photo.`);
  }
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(`${file.name} could not be read. Save it as JPG or PNG and try again.`);
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; // transparent PNGs get a white background, not black
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not process the photo.'))), 'image/jpeg', 0.86)
  );
}
