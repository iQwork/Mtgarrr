import {
  FREE_SHIPPING_THRESHOLD,
  STANDARD_SHIPPING_FEE,
  type OrderStatus,
} from '../src/shared/types.ts';
import {
  createAdminTokenWeb,
  deriveSessionSecret,
  detectImageType,
  hashPasswordWeb,
  stripQuotes,
  verifyAdminTokenWeb,
  verifyPasswordHashWeb,
  verifyPlainSecretWeb,
} from './crypto.ts';
import {
  createSupabaseRepository,
  DiagnosticError,
  getDiagnosticHttpStatus,
  getOfferDiscountAmount,
  probeSupabaseHealth,
  type SupabaseEnvConfig,
} from './supabase-repo.ts';

interface AssetsBinding {
  fetch(input: Request | string): Promise<Response>;
}

export interface WorkerEnv extends SupabaseEnvConfig {
  ADMIN_PASSWORD?: string;
  SESSION_SECRET?: string;
  ASSETS: AssetsBinding;
}

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin',
    },
  });
}

function getBearerToken(request: Request): string | null {
  const authHeader = request.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  return token || null;
}

async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const parsed = await request.json();
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    throw new Error('صيغة البيانات المرسلة غير صالحة.');
  }
}

function errMsg(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

async function handleApiRequest(request: Request, env: WorkerEnv): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method.toUpperCase();

  // Health check with real live Supabase table & bucket probe (never leaks secret values)
  if (path === '/api/health' && method === 'GET') {
    const health = await probeSupabaseHealth(env);
    return jsonResponse({
      runtime: 'cloudflare-workers',
      ...health,
    });
  }

  let repo;
  try {
    repo = createSupabaseRepository(env);
  } catch (err) {
    const code = err instanceof DiagnosticError ? err.code : 'SUPABASE_CONFIG_ERROR';
    return jsonResponse(
      { error: errMsg(err, 'إعدادات قاعدة البيانات غير مكتملة.'), code },
      503,
    );
  }

  const sessionSecret = await deriveSessionSecret(env);
  const envAdminPassword = stripQuotes(env.ADMIN_PASSWORD);

  const requireAdmin = async (): Promise<Response | null> => {
    const token = getBearerToken(request);
    if (!token) {
      return jsonResponse({ error: 'غير مصرح لك بالوصول. يرجى تسجيل الدخول.' }, 401);
    }
    const payload = await verifyAdminTokenWeb(token, sessionSecret);
    if (!payload) {
      return jsonResponse({ error: 'انتهت صلاحية الجلسة. يرجى إعادة تسجيل الدخول.' }, 401);
    }
    return null;
  };

  try {
    // ---------- Public Storefront Routes ----------
    if (path === '/api/storefront' && method === 'GET') {
      const [categories, products, featuredOffers] = await Promise.all([
        repo.listCategories(),
        repo.listProducts({ includeInactive: false }),
        repo.listPublicOffers(),
      ]);
      return jsonResponse({
        categories,
        products,
        featuredOffers,
        shippingFee: STANDARD_SHIPPING_FEE,
        freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
      });
    }

    if (path === '/api/categories' && method === 'GET') {
      const categories = await repo.listCategories();
      return jsonResponse({ categories });
    }

    if (path === '/api/products' && method === 'GET') {
      const products = await repo.listProducts({
        includeInactive: false,
        categoryId: url.searchParams.get('categoryId') || undefined,
        search: url.searchParams.get('search') || undefined,
        featuredOnly: url.searchParams.get('featured') === 'true',
      });
      return jsonResponse({ products });
    }

    const productMatch = path.match(/^\/api\/products\/([^/]+)$/);
    if (productMatch && method === 'GET') {
      const product = await repo.getProductById(decodeURIComponent(productMatch[1]!), false);
      if (!product) return jsonResponse({ error: 'المنتج غير موجود.' }, 404);
      return jsonResponse({ product });
    }

    if (path === '/api/offers/validate' && method === 'POST') {
      const body = await readJsonBody(request);
      const code = typeof body['code'] === 'string' ? body['code'] : '';
      const subtotal = Number(body['subtotal'] ?? 0);
      if (!code.trim()) return jsonResponse({ error: 'يرجى إدخال كود الخصم.' }, 400);
      if (!Number.isFinite(subtotal) || subtotal < 0) {
        return jsonResponse({ error: 'قيمة السلة غير صالحة.' }, 400);
      }
      const offer = await repo.findOfferByCode(code);
      if (!offer || !offer.isActive) {
        return jsonResponse({ error: 'كود الخصم غير صحيح أو غير مفعل.' }, 404);
      }
      if (offer.expiresAt && new Date(offer.expiresAt).getTime() < Date.now()) {
        return jsonResponse({ error: 'انتهت صلاحية كود الخصم.' }, 400);
      }
      if (subtotal < offer.minOrderAmount) {
        return jsonResponse(
          { error: `الحد الأدنى لاستخدام هذا الكود هو ${offer.minOrderAmount} ر.س.` },
          400,
        );
      }
      const discountAmount = getOfferDiscountAmount(offer, subtotal);
      return jsonResponse({
        offer: {
          code: offer.code,
          title: offer.title,
          discountType: offer.discountType,
          discountValue: offer.discountValue,
          minOrderAmount: offer.minOrderAmount,
        },
        discountAmount,
      });
    }

    if (path === '/api/orders' && method === 'POST') {
      const body = await readJsonBody(request);
      const order = await repo.createOrder(body);
      return jsonResponse({ order }, 201);
    }

    if (path === '/api/contact' && method === 'POST') {
      const body = await readJsonBody(request);
      const message = await repo.createContactMessage(body);
      return jsonResponse({ message }, 201);
    }

    // ---------- Admin Authentication Routes ----------
    if (path === '/api/admin/auth/status' && method === 'GET') {
      const envPasswordActive = Boolean(envAdminPassword);
      const storedHash = envPasswordActive ? null : await repo.getAdminPasswordHash();
      const setupRequired = !envPasswordActive && !storedHash;
      const token = getBearerToken(request);
      const authenticated = Boolean(token && (await verifyAdminTokenWeb(token, sessionSecret)));
      return jsonResponse({ setupRequired, envPasswordActive, authenticated });
    }

    if (path === '/api/admin/auth/setup' && method === 'POST') {
      if (envAdminPassword) {
        return jsonResponse({ error: 'تم إعداد كلمة مرور المدير مسبقاً عبر إعدادات الخادم.' }, 403);
      }
      const existingHash = await repo.getAdminPasswordHash();
      if (existingHash) {
        return jsonResponse({ error: 'تم إنشاء كلمة مرور المدير مسبقاً. يرجى تسجيل الدخول.' }, 409);
      }
      const body = await readJsonBody(request);
      const password = typeof body['password'] === 'string' ? body['password'].trim() : '';
      const confirmPassword =
        typeof body['confirmPassword'] === 'string' ? body['confirmPassword'].trim() : password;
      if (password.length < 8 || password.length > 128) {
        return jsonResponse({ error: 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.' }, 400);
      }
      if (password !== confirmPassword) {
        return jsonResponse({ error: 'كلمتا المرور غير متطابقتين.' }, 400);
      }
      await repo.setAdminPasswordHash(await hashPasswordWeb(password));
      const token = await createAdminTokenWeb(sessionSecret);
      return jsonResponse({ token }, 201);
    }

    if (path === '/api/admin/auth/login' && method === 'POST') {
      const body = await readJsonBody(request);
      const password = typeof body['password'] === 'string' ? body['password'].trim() : '';
      if (!password) return jsonResponse({ error: 'يرجى إدخال كلمة المرور.' }, 400);

      let isValid = false;
      if (envAdminPassword) {
        isValid = await verifyPlainSecretWeb(password, envAdminPassword);
      } else {
        const storedHash = await repo.getAdminPasswordHash();
        if (!storedHash) {
          return jsonResponse({ error: 'لم يتم إعداد كلمة مرور المدير بعد.' }, 409);
        }
        isValid = await verifyPasswordHashWeb(password, storedHash);
      }
      if (!isValid) {
        return jsonResponse({ error: 'كلمة المرور غير صحيحة.' }, 401);
      }
      const token = await createAdminTokenWeb(sessionSecret);
      return jsonResponse({ token });
    }

    if (path === '/api/admin/auth/logout' && method === 'POST') {
      return jsonResponse({ ok: true });
    }

    if (path === '/api/admin/auth/change-password' && method === 'POST') {
      const denied = await requireAdmin();
      if (denied) return denied;
      if (envAdminPassword) {
        return jsonResponse(
          { error: 'كلمة المرور مضبوطة عبر متغير البيئة ADMIN_PASSWORD. يرجى تحديثها من إعدادات Cloudflare.' },
          400,
        );
      }
      const body = await readJsonBody(request);
      const currentPassword = typeof body['currentPassword'] === 'string' ? body['currentPassword'].trim() : '';
      const newPassword = typeof body['newPassword'] === 'string' ? body['newPassword'].trim() : '';
      if (newPassword.length < 8 || newPassword.length > 128) {
        return jsonResponse({ error: 'كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.' }, 400);
      }
      const storedHash = await repo.getAdminPasswordHash();
      if (!storedHash || !(await verifyPasswordHashWeb(currentPassword, storedHash))) {
        return jsonResponse({ error: 'كلمة المرور الحالية غير صحيحة.' }, 401);
      }
      await repo.setAdminPasswordHash(await hashPasswordWeb(newPassword));
      return jsonResponse({ ok: true });
    }

    // ---------- Protected Admin API Routes ----------
    if (path.startsWith('/api/admin/')) {
      const denied = await requireAdmin();
      if (denied) return denied;

      if (path === '/api/admin/dashboard' && method === 'GET') {
        const summary = await repo.getDashboardSummary();
        return jsonResponse({ summary });
      }

      if (path === '/api/admin/upload' && method === 'POST') {
        const formData = await request.formData();
        const file = formData.get('image');
        if (!(file instanceof File)) {
          return jsonResponse({ error: 'يرجى اختيار ملف صورة للرفع.' }, 400);
        }
        if (file.size > MAX_UPLOAD_BYTES) {
          return jsonResponse({ error: 'حجم الصورة يجب ألا يتجاوز 5 ميجابايت.' }, 400);
        }
        const bytes = new Uint8Array(await file.arrayBuffer());
        const detected = detectImageType(bytes);
        if (!detected) {
          return jsonResponse({ error: 'صيغة الصورة غير مدعومة. يرجى رفع JPG أو PNG أو WEBP.' }, 400);
        }
        const publicUrl = await repo.saveUploadedImage(bytes, detected.ext, detected.mime);
        return jsonResponse({ url: publicUrl }, 201);
      }

      // Products
      if (path === '/api/admin/products' && method === 'GET') {
        return jsonResponse({ products: await repo.listProducts({ includeInactive: true }) });
      }
      if (path === '/api/admin/products' && method === 'POST') {
        const product = await repo.createProduct(await readJsonBody(request));
        return jsonResponse({ product }, 201);
      }
      const adminProdMatch = path.match(/^\/api\/admin\/products\/([^/]+)$/);
      if (adminProdMatch) {
        const id = decodeURIComponent(adminProdMatch[1]!);
        if (method === 'PUT') {
          return jsonResponse({ product: await repo.updateProduct(id, await readJsonBody(request)) });
        }
        if (method === 'DELETE') {
          await repo.deleteProduct(id);
          return jsonResponse({ ok: true });
        }
      }

      // Categories
      if (path === '/api/admin/categories' && method === 'GET') {
        return jsonResponse({ categories: await repo.listCategories() });
      }
      if (path === '/api/admin/categories' && method === 'POST') {
        const category = await repo.createCategory(await readJsonBody(request));
        return jsonResponse({ category }, 201);
      }
      const adminCatMatch = path.match(/^\/api\/admin\/categories\/([^/]+)$/);
      if (adminCatMatch) {
        const id = decodeURIComponent(adminCatMatch[1]!);
        if (method === 'PUT') {
          return jsonResponse({ category: await repo.updateCategory(id, await readJsonBody(request)) });
        }
        if (method === 'DELETE') {
          await repo.deleteCategory(id);
          return jsonResponse({ ok: true });
        }
      }

      // Orders
      if (path === '/api/admin/orders' && method === 'GET') {
        return jsonResponse({ orders: await repo.listOrders() });
      }
      const orderStatusMatch = path.match(/^\/api\/admin\/orders\/([^/]+)\/status$/);
      if (orderStatusMatch && method === 'PATCH') {
        const body = await readJsonBody(request);
        const order = await repo.updateOrderStatus(
          decodeURIComponent(orderStatusMatch[1]!),
          String(body['status'] || '') as OrderStatus,
        );
        return jsonResponse({ order });
      }
      const adminOrderMatch = path.match(/^\/api\/admin\/orders\/([^/]+)$/);
      if (adminOrderMatch && method === 'DELETE') {
        await repo.deleteOrder(decodeURIComponent(adminOrderMatch[1]!));
        return jsonResponse({ ok: true });
      }

      // Offers
      if (path === '/api/admin/offers' && method === 'GET') {
        return jsonResponse({ offers: await repo.listOffers(false) });
      }
      if (path === '/api/admin/offers' && method === 'POST') {
        const offer = await repo.createOffer(await readJsonBody(request));
        return jsonResponse({ offer }, 201);
      }
      const adminOfferMatch = path.match(/^\/api\/admin\/offers\/([^/]+)$/);
      if (adminOfferMatch) {
        const id = decodeURIComponent(adminOfferMatch[1]!);
        if (method === 'PUT') {
          return jsonResponse({ offer: await repo.updateOffer(id, await readJsonBody(request)) });
        }
        if (method === 'DELETE') {
          await repo.deleteOffer(id);
          return jsonResponse({ ok: true });
        }
      }

      // Messages
      if (path === '/api/admin/messages' && method === 'GET') {
        return jsonResponse({ messages: await repo.listContactMessages() });
      }
      const msgReadMatch = path.match(/^\/api\/admin\/messages\/([^/]+)\/read$/);
      if (msgReadMatch && method === 'PATCH') {
        const body = await readJsonBody(request);
        const message = await repo.markMessageRead(
          decodeURIComponent(msgReadMatch[1]!),
          Boolean(body['isRead']),
        );
        return jsonResponse({ message });
      }
      const adminMsgMatch = path.match(/^\/api\/admin\/messages\/([^/]+)$/);
      if (adminMsgMatch && method === 'DELETE') {
        await repo.deleteContactMessage(decodeURIComponent(adminMsgMatch[1]!));
        return jsonResponse({ ok: true });
      }
    }

    return jsonResponse({ error: 'المسار غير موجود.' }, 404);
  } catch (err) {
    const code = err instanceof DiagnosticError ? err.code : 'WORKER_API_ERROR';
    const message = errMsg(err, 'حدث خطأ في الخادم.');
    const status = getDiagnosticHttpStatus(err, 400);
    console.error('Worker API error:', code, status, message);
    return jsonResponse({ error: message, code }, status);
  }
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      return handleApiRequest(request, env);
    }
    return env.ASSETS.fetch(request);
  },
};
