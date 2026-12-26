import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  FREE_SHIPPING_THRESHOLD,
  STANDARD_SHIPPING_FEE,
  type OrderStatus,
} from './src/shared/types.ts';
import { getOfferDiscountAmount, repository, UPLOADS_DIR } from './server/repository.ts';
import { probeSupabaseHealth } from './worker/supabase-repo.ts';
import {
  clearFailedAttempts,
  createAdminToken,
  detectImageType,
  hashPassword,
  isRateLimited,
  recordFailedAttempt,
  revokeAdminToken,
  verifyAdminToken,
  verifyPasswordHash,
  verifyPlainSecret,
} from './server/security.ts';

const PORT = Number(process.env['PORT'] || 3000);
const isProduction = process.env['NODE_ENV'] === 'production';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

function getClientKey(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  const ip = Array.isArray(fwd)
    ? fwd[0]
    : typeof fwd === 'string'
      ? fwd.split(',')[0]?.trim()
      : req.socket.remoteAddress;
  return ip || 'unknown';
}

function getBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  return token || null;
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = getBearerToken(req);
  if (!token || !verifyAdminToken(token)) {
    res.status(401).json({ error: 'غير مصرح لك بالوصول. يرجى تسجيل الدخول.' });
    return;
  }
  next();
}

function getEnvAdminPassword(): string {
  const raw = process.env['ADMIN_PASSWORD'] || '';
  return raw.trim().replace(/^['"]+|['"]+$/g, '').trim();
}

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    next();
  });

  // Safe uploaded image serving with strict path confinement
  app.get('/api/uploads/:filename', (req, res) => {
    const filename = path.basename(String(req.params['filename'] || ''));
    if (!/^[a-f0-9-]+\.(jpg|png|webp)$/i.test(filename)) {
      res.status(400).json({ error: 'اسم الملف غير صالح.' });
      return;
    }
    const resolvedPath = path.resolve(UPLOADS_DIR, filename);
    if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolvedPath)) {
      res.status(404).json({ error: 'الصورة غير موجودة.' });
      return;
    }
    const ext = path.extname(filename).toLowerCase();
    const mime =
      ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    res.setHeader('Content-Type', mime);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(resolvedPath);
  });

  // ---------- Public Storefront APIs ----------
  app.get('/api/health', async (_req, res) => {
    const health = await probeSupabaseHealth({
      SUPABASE_URL: process.env['SUPABASE_URL'],
      SUPABASE_SERVICE_ROLE_KEY: process.env['SUPABASE_SERVICE_ROLE_KEY'],
      SUPABASE_STORAGE_BUCKET: process.env['SUPABASE_STORAGE_BUCKET'],
    });
    res.json({
      runtime: 'express-node',
      ...health,
    });
  });

  app.get('/api/storefront', async (_req, res) => {
    try {
      const [categories, products, featuredOffers] = await Promise.all([
        repository.listCategories(),
        repository.listProducts({ includeInactive: false }),
        repository.listPublicOffers(),
      ]);
      res.json({
        categories,
        products,
        featuredOffers,
        shippingFee: STANDARD_SHIPPING_FEE,
        freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
      });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'تعذر تحميل بيانات المتجر.') });
    }
  });

  app.get('/api/categories', async (_req, res) => {
    try {
      const categories = await repository.listCategories();
      res.json({ categories });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'تعذر تحميل الأقسام.') });
    }
  });

  app.get('/api/products', async (req, res) => {
    try {
      const categoryId = typeof req.query['categoryId'] === 'string' ? req.query['categoryId'] : undefined;
      const search = typeof req.query['search'] === 'string' ? req.query['search'] : undefined;
      const featuredOnly = req.query['featured'] === 'true';
      const products = await repository.listProducts({
        includeInactive: false,
        categoryId,
        search,
        featuredOnly,
      });
      res.json({ products });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'تعذر تحميل المنتجات.') });
    }
  });

  app.get('/api/products/:id', async (req, res) => {
    try {
      const product = await repository.getProductById(String(req.params['id']), false);
      if (!product) {
        res.status(404).json({ error: 'المنتج غير موجود.' });
        return;
      }
      res.json({ product });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'تعذر تحميل تفاصيل المنتج.') });
    }
  });

  app.post('/api/offers/validate', async (req, res) => {
    try {
      const code = typeof req.body?.code === 'string' ? req.body.code : '';
      const subtotal = Number(req.body?.subtotal ?? 0);
      if (!code.trim()) {
        res.status(400).json({ error: 'يرجى إدخال كود الخصم.' });
        return;
      }
      if (!Number.isFinite(subtotal) || subtotal < 0) {
        res.status(400).json({ error: 'قيمة السلة غير صالحة.' });
        return;
      }
      const offer = await repository.findOfferByCode(code);
      if (!offer || !offer.isActive) {
        res.status(404).json({ error: 'كود الخصم غير صحيح أو غير مفعل.' });
        return;
      }
      if (offer.expiresAt && new Date(offer.expiresAt).getTime() < Date.now()) {
        res.status(400).json({ error: 'انتهت صلاحية كود الخصم.' });
        return;
      }
      if (subtotal < offer.minOrderAmount) {
        res.status(400).json({
          error: `الحد الأدنى لاستخدام هذا الكود هو ${offer.minOrderAmount} ر.س.`,
        });
        return;
      }
      const discountAmount = getOfferDiscountAmount(offer, subtotal);
      res.json({
        offer: {
          code: offer.code,
          title: offer.title,
          discountType: offer.discountType,
          discountValue: offer.discountValue,
          minOrderAmount: offer.minOrderAmount,
        },
        discountAmount,
      });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'تعذر التحقق من كود الخصم.') });
    }
  });

  app.post('/api/orders', async (req, res) => {
    try {
      const order = await repository.createOrder({
        customerName: req.body?.customerName,
        customerPhone: req.body?.customerPhone,
        customerEmail: req.body?.customerEmail,
        city: req.body?.city,
        address: req.body?.address,
        notes: req.body?.notes,
        offerCode: req.body?.offerCode,
        items: req.body?.items,
      });
      res.status(201).json({ order });
    } catch (err) {
      res.status(400).json({ error: errorMessage(err, 'تعذر إتمام الطلب.') });
    }
  });

  app.post('/api/contact', async (req, res) => {
    try {
      const message = await repository.createContactMessage({
        name: req.body?.name,
        phone: req.body?.phone,
        email: req.body?.email,
        subject: req.body?.subject,
        message: req.body?.message,
      });
      res.status(201).json({ message });
    } catch (err) {
      res.status(400).json({ error: errorMessage(err, 'تعذر إرسال الرسالة.') });
    }
  });

  // ---------- Admin Authentication ----------
  app.get('/api/admin/auth/status', async (req, res) => {
    try {
      const envPasswordActive = Boolean(getEnvAdminPassword());
      const storedHash = envPasswordActive ? null : await repository.getAdminPasswordHash();
      const setupRequired = !envPasswordActive && !storedHash;
      const token = getBearerToken(req);
      const authenticated = Boolean(token && verifyAdminToken(token));
      res.json({ setupRequired, envPasswordActive, authenticated });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'تعذر التحقق من حالة الدخول.') });
    }
  });

  app.post('/api/admin/auth/setup', async (req, res) => {
    const clientKey = getClientKey(req);
    if (isRateLimited(clientKey)) {
      res.status(429).json({ error: 'محاولات كثيرة جداً. يرجى المحاولة لاحقاً.' });
      return;
    }

    try {
      if (getEnvAdminPassword()) {
        res.status(403).json({ error: 'تم إعداد كلمة مرور المدير مسبقاً عبر إعدادات الخادم.' });
        return;
      }
      const existingHash = await repository.getAdminPasswordHash();
      if (existingHash) {
        res.status(409).json({ error: 'تم إنشاء كلمة مرور المدير مسبقاً. يرجى تسجيل الدخول.' });
        return;
      }

      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const confirmPassword =
        typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : password;
      if (password.length < 8 || password.length > 128) {
        recordFailedAttempt(clientKey);
        res.status(400).json({ error: 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.' });
        return;
      }
      if (password !== confirmPassword) {
        res.status(400).json({ error: 'كلمتا المرور غير متطابقتين.' });
        return;
      }

      await repository.setAdminPasswordHash(hashPassword(password));
      clearFailedAttempts(clientKey);
      const token = createAdminToken();
      res.status(201).json({ token });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'تعذر إعداد كلمة مرور المدير.') });
    }
  });

  app.post('/api/admin/auth/login', async (req, res) => {
    const clientKey = getClientKey(req);
    if (isRateLimited(clientKey)) {
      res.status(429).json({ error: 'تم تجاوز عدد المحاولات المسموح بها. يرجى الانتظار 15 دقيقة.' });
      return;
    }

    try {
      const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
      const password = rawPassword.trim();
      if (!password) {
        recordFailedAttempt(clientKey);
        res.status(400).json({ error: 'يرجى إدخال كلمة المرور.' });
        return;
      }

      const envPassword = getEnvAdminPassword();
      let isValid = false;
      if (envPassword) {
        isValid = verifyPlainSecret(password, envPassword);
      } else {
        const storedHash = await repository.getAdminPasswordHash();
        if (!storedHash) {
          res.status(409).json({ error: 'لم يتم إعداد كلمة مرور المدير بعد.' });
          return;
        }
        isValid = verifyPasswordHash(password, storedHash);
      }

      if (!isValid) {
        recordFailedAttempt(clientKey);
        res.status(401).json({ error: 'كلمة المرور غير صحيحة.' });
        return;
      }

      clearFailedAttempts(clientKey);
      const token = createAdminToken();
      res.json({ token });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'تعذر تسجيل الدخول.') });
    }
  });

  app.post('/api/admin/auth/logout', (req, res) => {
    const token = getBearerToken(req);
    if (token) revokeAdminToken(token);
    res.json({ ok: true });
  });

  app.post('/api/admin/auth/change-password', requireAdmin, async (req, res) => {
    try {
      if (getEnvAdminPassword()) {
        res.status(400).json({
          error: 'كلمة المرور مضبوطة عبر متغير البيئة ADMIN_PASSWORD. يرجى تحديثها من إعدادات الاستضافة.',
        });
        return;
      }
      const currentPassword =
        typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
      const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
      if (newPassword.length < 8 || newPassword.length > 128) {
        res.status(400).json({ error: 'كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.' });
        return;
      }
      const storedHash = await repository.getAdminPasswordHash();
      if (!storedHash || !verifyPasswordHash(currentPassword, storedHash)) {
        res.status(401).json({ error: 'كلمة المرور الحالية غير صحيحة.' });
        return;
      }
      await repository.setAdminPasswordHash(hashPassword(newPassword));
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'تعذر تغيير كلمة المرور.') });
    }
  });

  // ---------- Protected Admin APIs ----------
  app.get('/api/admin/dashboard', requireAdmin, async (_req, res) => {
    try {
      const summary = await repository.getDashboardSummary();
      res.json({ summary });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'تعذر تحميل الإحصائيات.') });
    }
  });

  app.post('/api/admin/upload', requireAdmin, (req, res) => {
    upload.single('image')(req, res, async (uploadErr: unknown) => {
      if (uploadErr) {
        res.status(400).json({ error: 'حجم الصورة يجب ألا يتجاوز 5 ميجابايت.' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'يرجى اختيار ملف صورة للرفع.' });
        return;
      }
      const detected = detectImageType(req.file.buffer);
      if (!detected) {
        res.status(400).json({ error: 'صيغة الصورة غير مدعومة. يرجى رفع JPG أو PNG أو WEBP.' });
        return;
      }
      try {
        const url = await repository.saveUploadedImage(
          req.file.buffer,
          detected.ext,
          detected.mime,
        );
        res.status(201).json({ url });
      } catch (err) {
        res.status(500).json({ error: errorMessage(err, 'تعذر رفع الصورة.') });
      }
    });
  });

  app.get('/api/admin/products', requireAdmin, async (_req, res) => {
    try {
      const products = await repository.listProducts({ includeInactive: true });
      res.json({ products });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'تعذر تحميل المنتجات.') });
    }
  });

  app.post('/api/admin/products', requireAdmin, async (req, res) => {
    try {
      const product = await repository.createProduct(req.body || {});
      res.status(201).json({ product });
    } catch (err) {
      res.status(400).json({ error: errorMessage(err, 'تعذر إضافة المنتج.') });
    }
  });

  app.put('/api/admin/products/:id', requireAdmin, async (req, res) => {
    try {
      const product = await repository.updateProduct(String(req.params['id']), req.body || {});
      res.json({ product });
    } catch (err) {
      res.status(400).json({ error: errorMessage(err, 'تعذر تعديل المنتج.') });
    }
  });

  app.delete('/api/admin/products/:id', requireAdmin, async (req, res) => {
    try {
      await repository.deleteProduct(String(req.params['id']));
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: errorMessage(err, 'تعذر حذف المنتج.') });
    }
  });

  app.get('/api/admin/categories', requireAdmin, async (_req, res) => {
    try {
      const categories = await repository.listCategories();
      res.json({ categories });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'تعذر تحميل الأقسام.') });
    }
  });

  app.post('/api/admin/categories', requireAdmin, async (req, res) => {
    try {
      const category = await repository.createCategory(req.body || {});
      res.status(201).json({ category });
    } catch (err) {
      res.status(400).json({ error: errorMessage(err, 'تعذر إضافة القسم.') });
    }
  });

  app.put('/api/admin/categories/:id', requireAdmin, async (req, res) => {
    try {
      const category = await repository.updateCategory(String(req.params['id']), req.body || {});
      res.json({ category });
    } catch (err) {
      res.status(400).json({ error: errorMessage(err, 'تعذر تعديل القسم.') });
    }
  });

  app.delete('/api/admin/categories/:id', requireAdmin, async (req, res) => {
    try {
      await repository.deleteCategory(String(req.params['id']));
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: errorMessage(err, 'تعذر حذف القسم.') });
    }
  });

  app.get('/api/admin/orders', requireAdmin, async (_req, res) => {
    try {
      const orders = await repository.listOrders();
      res.json({ orders });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'تعذر تحميل الطلبات.') });
    }
  });

  app.patch('/api/admin/orders/:id/status', requireAdmin, async (req, res) => {
    try {
      const status = String(req.body?.status || '') as OrderStatus;
      const order = await repository.updateOrderStatus(String(req.params['id']), status);
      res.json({ order });
    } catch (err) {
      res.status(400).json({ error: errorMessage(err, 'تعذر تحديث حالة الطلب.') });
    }
  });

  app.delete('/api/admin/orders/:id', requireAdmin, async (req, res) => {
    try {
      await repository.deleteOrder(String(req.params['id']));
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: errorMessage(err, 'تعذر حذف الطلب.') });
    }
  });

  app.get('/api/admin/offers', requireAdmin, async (_req, res) => {
    try {
      const offers = await repository.listOffers(false);
      res.json({ offers });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'تعذر تحميل العروض.') });
    }
  });

  app.post('/api/admin/offers', requireAdmin, async (req, res) => {
    try {
      const offer = await repository.createOffer(req.body || {});
      res.status(201).json({ offer });
    } catch (err) {
      res.status(400).json({ error: errorMessage(err, 'تعذر إضافة العرض.') });
    }
  });

  app.put('/api/admin/offers/:id', requireAdmin, async (req, res) => {
    try {
      const offer = await repository.updateOffer(String(req.params['id']), req.body || {});
      res.json({ offer });
    } catch (err) {
      res.status(400).json({ error: errorMessage(err, 'تعذر تعديل العرض.') });
    }
  });

  app.delete('/api/admin/offers/:id', requireAdmin, async (req, res) => {
    try {
      await repository.deleteOffer(String(req.params['id']));
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: errorMessage(err, 'تعذر حذف العرض.') });
    }
  });

  app.get('/api/admin/messages', requireAdmin, async (_req, res) => {
    try {
      const messages = await repository.listContactMessages();
      res.json({ messages });
    } catch (err) {
      res.status(500).json({ error: errorMessage(err, 'تعذر تحميل الرسائل.') });
    }
  });

  app.patch('/api/admin/messages/:id/read', requireAdmin, async (req, res) => {
    try {
      const isRead = Boolean(req.body?.isRead);
      const message = await repository.markMessageRead(String(req.params['id']), isRead);
      res.json({ message });
    } catch (err) {
      res.status(400).json({ error: errorMessage(err, 'تعذر تحديث الرسالة.') });
    }
  });

  app.delete('/api/admin/messages/:id', requireAdmin, async (req, res) => {
    try {
      await repository.deleteContactMessage(String(req.params['id']));
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: errorMessage(err, 'تعذر حذف الرسالة.') });
    }
  });

  // Ensure unmatched /api/* requests and JSON parse errors ALWAYS return JSON (never HTML)
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'المسار غير موجود.' });
  });

  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith('/api/')) {
      console.error('API error:', err instanceof Error ? err.message : err);
      res.status(400).json({ error: 'طلب غير صالح إلى الخادم.' });
      return;
    }
    next(err);
  });

  // Frontend Vite middleware in development or static dist in production
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Luxury Perfumes server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
