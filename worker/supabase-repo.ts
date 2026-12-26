import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AdminDashboardSummary,
  Category,
  ContactMessage,
  DiscountType,
  Offer,
  Order,
  OrderItem,
  OrderStatus,
  Product,
  PublicOffer,
} from '../src/shared/types.ts';
import { FREE_SHIPPING_THRESHOLD, STANDARD_SHIPPING_FEE } from '../src/shared/types.ts';
import {
  generateOrderNumber,
  isValidHttpUrl,
  sanitizeImageUrl,
  sanitizeText,
  slugify,
  stripQuotes,
} from './crypto.ts';

export interface SupabaseEnvConfig {
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  SUPABASE_STORAGE_BUCKET?: string;
}

export const REQUIRED_TABLES = [
  'categories',
  'products',
  'offers',
  'orders',
  'order_items',
  'contact_messages',
  'admin_settings',
] as const;

export class DiagnosticError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'DiagnosticError';
    this.code = code;
  }
}

export const DEFAULT_STORAGE_BUCKET = 'products';

export function getDiagnosticHttpStatus(err: unknown, fallback = 400): number {
  if (!(err instanceof DiagnosticError)) return fallback;
  const code = err.code;
  if (
    code === 'MISSING_SUPABASE_ENV' ||
    code === 'MISSING_SUPABASE_URL' ||
    code === 'MISSING_SUPABASE_SERVICE_KEY' ||
    code === 'SUPABASE_URL_CONTAINS_API_KEY' ||
    code === 'INVALID_SUPABASE_URL' ||
    code === 'SUPABASE_CONFIG_ERROR'
  ) {
    return 503;
  }
  if (
    code.startsWith('TABLE_MISSING') ||
    code.startsWith('RLS_PERMISSION_DENIED') ||
    code.startsWith('INVALID_SUPABASE_KEY') ||
    code === 'STORAGE_BUCKET_MISSING' ||
    code === 'SUPABASE_NETWORK_ERROR' ||
    code.startsWith('SUPABASE_')
  ) {
    return 500;
  }
  if (code.startsWith('DUPLICATE_VALUE') || code.startsWith('INVALID_ID') || code.startsWith('FK_VIOLATION')) {
    return 400;
  }
  return fallback;
}

export function formatSupabaseError(
  context: string,
  err: { code?: string; message?: string; status?: number } | null | undefined,
  bucket?: string,
): DiagnosticError {
  const rawCode = String(err?.code || '').trim();
  const rawMsg = String(err?.message || '').trim();
  const lower = rawMsg.toLowerCase();

  if (rawCode === '42P01' || rawCode === 'PGRST205' || lower.includes('does not exist') || lower.includes('could not find the table')) {
    return new DiagnosticError(
      `TABLE_MISSING:${rawCode || 'PGRST205'}`,
      `جدول غير موجود (${context}). قم بتشغيل supabase/schema.sql داخل SQL Editor في Supabase. التفاصيل: ${rawMsg}`,
    );
  }
  if (rawCode === '42501' || lower.includes('permission denied') || lower.includes('row-level security')) {
    return new DiagnosticError(
      `RLS_PERMISSION_DENIED:${rawCode || '42501'}`,
      `رفض صلاحيات RLS (${context}). تأكد من استخدام SUPABASE_SERVICE_ROLE_KEY (أو sb_secret_...) وليس المفتاح العام (anon/publishable).`,
    );
  }
  if (
    rawCode === 'PGRST301' ||
    lower.includes('invalid api key') ||
    lower.includes('jwt') ||
    err?.status === 401
  ) {
    return new DiagnosticError(
      `INVALID_SUPABASE_KEY:${rawCode || '401'}`,
      `مفتاح SUPABASE_SERVICE_ROLE_KEY غير صحيح أو لا يطابق المشروع (${context}).`,
    );
  }
  if (lower.includes('bucket not found')) {
    return new DiagnosticError(
      'STORAGE_BUCKET_MISSING',
      `حاوية التخزين "${bucket || DEFAULT_STORAGE_BUCKET}" غير موجودة في Supabase Storage.`,
    );
  }
  if (rawCode === '23505' || lower.includes('duplicate key')) {
    return new DiagnosticError(
      `DUPLICATE_VALUE:${rawCode || '23505'}`,
      `قيمة مكررة (${context}): ${rawMsg}`,
    );
  }
  if (rawCode === '22P02' || lower.includes('invalid input syntax')) {
    return new DiagnosticError(
      `INVALID_ID:${rawCode || '22P02'}`,
      `صيغة المعرّف أو القيمة غير صالحة (${context}): ${rawMsg}`,
    );
  }
  if (rawCode === '23503' || lower.includes('foreign key')) {
    return new DiagnosticError(
      `FK_VIOLATION:${rawCode || '23503'}`,
      `مرجع غير موجود (${context}): ${rawMsg}`,
    );
  }
  if (lower.includes('fetch failed') || lower.includes('enotfound') || lower.includes('network')) {
    return new DiagnosticError(
      'SUPABASE_NETWORK_ERROR',
      `تعذر الاتصال بعنوان Supabase (${context}): ${rawMsg}`,
    );
  }
  return new DiagnosticError(
    rawCode || 'SUPABASE_ERROR',
    `${context}: ${rawMsg || 'خطأ غير معروف من Supabase'}`,
  );
}

export function getSupabaseClientOrThrow(env: SupabaseEnvConfig): {
  client: SupabaseClient;
  bucket: string;
} {
  const url = stripQuotes(env.SUPABASE_URL);
  const key = stripQuotes(env.SUPABASE_SERVICE_ROLE_KEY);
  const bucket = stripQuotes(env.SUPABASE_STORAGE_BUCKET) || DEFAULT_STORAGE_BUCKET;

  if (!url && !key) {
    throw new DiagnosticError(
      'MISSING_SUPABASE_ENV',
      'متغيرا SUPABASE_URL وSUPABASE_SERVICE_ROLE_KEY غير مضبوطين.',
    );
  }
  if (!url) {
    throw new DiagnosticError(
      'MISSING_SUPABASE_URL',
      'متغير SUPABASE_URL غير مضبوط.',
    );
  }
  if (!key) {
    throw new DiagnosticError(
      'MISSING_SUPABASE_SERVICE_KEY',
      'متغير SUPABASE_SERVICE_ROLE_KEY غير مضبوط.',
    );
  }
  if (!isValidHttpUrl(url)) {
    const looksLikeKey = /^(sb_|eyJ)/i.test(url);
    throw new DiagnosticError(
      looksLikeKey ? 'SUPABASE_URL_CONTAINS_API_KEY' : 'INVALID_SUPABASE_URL',
      looksLikeKey
        ? 'قيمة SUPABASE_URL تبدو كمفتاح API وليست رابط المشروع. يجب أن تكون Project URL بصيغة https://xxxx.supabase.co.'
        : 'قيمة SUPABASE_URL غير صالحة. يجب أن تبدأ بـ https:// (مثال: https://xxxx.supabase.co).',
    );
  }
  return {
    // Works with both legacy service_role JWT keys and new sb_secret_... keys in @supabase/supabase-js v2.
    client: createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    }),
    bucket,
  };
}

export async function probeSupabaseHealth(env: SupabaseEnvConfig) {
  const rawUrl = stripQuotes(env.SUPABASE_URL);
  const rawKey = stripQuotes(env.SUPABASE_SERVICE_ROLE_KEY);
  const bucketName = stripQuotes(env.SUPABASE_STORAGE_BUCKET) || DEFAULT_STORAGE_BUCKET;
  const urlValid = isValidHttpUrl(rawUrl);
  const hasServiceKey = Boolean(rawKey);
  const urlLooksLikeKey = /^(sb_|eyJ)/i.test(rawUrl);

  if (!rawUrl || !rawKey || !urlValid) {
    const errorCode = !rawUrl && !rawKey
      ? 'MISSING_SUPABASE_ENV'
      : !rawUrl
        ? 'MISSING_SUPABASE_URL'
        : !rawKey
          ? 'MISSING_SUPABASE_SERVICE_KEY'
          : urlLooksLikeKey
            ? 'SUPABASE_URL_CONTAINS_API_KEY'
            : 'INVALID_SUPABASE_URL';
    const errorMessage =
      errorCode === 'SUPABASE_URL_CONTAINS_API_KEY'
        ? 'قيمة SUPABASE_URL تحتوي على مفتاح API وليس رابط المشروع (https://xxxx.supabase.co).'
        : errorCode === 'INVALID_SUPABASE_URL'
          ? 'قيمة SUPABASE_URL ليست رابط http/https صالحاً.'
          : errorCode === 'MISSING_SUPABASE_URL'
            ? 'متغير SUPABASE_URL غير مضبوط.'
            : errorCode === 'MISSING_SUPABASE_SERVICE_KEY'
              ? 'متغير SUPABASE_SERVICE_ROLE_KEY غير مضبوط.'
              : 'متغيرا SUPABASE_URL وSUPABASE_SERVICE_ROLE_KEY غير مضبوطين.';

    return {
      ok: false,
      supabaseConfigured: false,
      supabaseUrlValid: urlValid,
      hasServiceKey,
      bucketName,
      errorCode,
      error: errorMessage,
      tables: null,
      bucket: null,
    };
  }

  try {
    const { client } = getSupabaseClientOrThrow(env);
    const tables: Record<string, { ok: boolean; count?: number; code?: string; message?: string }> = {};

    await Promise.all(
      REQUIRED_TABLES.map(async (tableName) => {
        // Use GET (not HEAD) because PostgREST returns an empty 404 body on HEAD for missing tables,
        // which supabase-js may report without an error object.
        const { count, error, status } = await client
          .from(tableName)
          .select('*', { count: 'exact' })
          .limit(1);
        if (error) {
          const formatted = formatSupabaseError(tableName, error, bucketName);
          tables[tableName] = { ok: false, code: formatted.code, message: formatted.message };
        } else if (status >= 400) {
          const formatted = formatSupabaseError(
            tableName,
            { code: status === 404 ? 'PGRST205' : String(status), message: `HTTP ${status}`, status },
            bucketName,
          );
          tables[tableName] = { ok: false, code: formatted.code, message: formatted.message };
        } else {
          tables[tableName] = { ok: true, count: count ?? 0 };
        }
      }),
    );

    let bucketStatus: { ok: boolean; exists?: boolean; code?: string; message?: string } = { ok: false };
    const { data: buckets, error: bucketError } = await client.storage.listBuckets();
    if (bucketError) {
      const formatted = formatSupabaseError('storage.listBuckets', bucketError, bucketName);
      bucketStatus = { ok: false, code: formatted.code, message: formatted.message };
    } else {
      const found = (buckets || []).some((b) => b.name === bucketName || b.id === bucketName);
      bucketStatus = found
        ? { ok: true, exists: true }
        : {
            ok: false,
            exists: false,
            code: 'STORAGE_BUCKET_MISSING',
            message: `الحاوية "${bucketName}" غير موجودة في Supabase Storage. أنشئها باسم "${bucketName}" أو عدّل SUPABASE_STORAGE_BUCKET.`,
          };
    }

    const allTablesOk = Object.values(tables).every((t) => t.ok);
    const firstTableError = Object.values(tables).find((t) => !t.ok);
    const ok = allTablesOk && bucketStatus.ok;

    return {
      ok,
      supabaseConfigured: true,
      supabaseUrlValid: true,
      hasServiceKey: true,
      bucketName,
      errorCode: ok ? null : firstTableError?.code || bucketStatus.code || 'SUPABASE_CHECK_FAILED',
      error: ok ? null : firstTableError?.message || bucketStatus.message || null,
      tables,
      bucket: bucketStatus,
    };
  } catch (err) {
    const code = err instanceof DiagnosticError ? err.code : 'SUPABASE_PROBE_FAILED';
    const message = err instanceof Error ? err.message : 'تعذر فحص اتصال Supabase.';
    return {
      ok: false,
      supabaseConfigured: true,
      supabaseUrlValid: true,
      hasServiceKey: true,
      bucketName,
      errorCode: code,
      error: message,
      tables: null,
      bucket: null,
    };
  }
}

function toCategory(row: Record<string, unknown>): Category {
  return {
    id: String(row['id']),
    name: String(row['name'] ?? ''),
    slug: String(row['slug'] ?? ''),
    description: String(row['description'] ?? ''),
    imageUrl: String(row['image_url'] ?? ''),
    sortOrder: Number(row['sort_order'] ?? 0),
    createdAt: String(row['created_at'] ?? new Date().toISOString()),
  };
}

function toProduct(row: Record<string, unknown>, categoryMap?: Map<string, string>): Product {
  const categoryId = row['category_id'] ? String(row['category_id']) : null;
  return {
    id: String(row['id']),
    name: String(row['name'] ?? ''),
    slug: String(row['slug'] ?? ''),
    categoryId,
    categoryName: categoryId ? categoryMap?.get(categoryId) : undefined,
    price: Number(row['price'] ?? 0),
    compareAtPrice:
      row['compare_at_price'] !== null && row['compare_at_price'] !== undefined
        ? Number(row['compare_at_price'])
        : null,
    description: String(row['description'] ?? ''),
    notesTop: String(row['notes_top'] ?? ''),
    notesHeart: String(row['notes_heart'] ?? ''),
    notesBase: String(row['notes_base'] ?? ''),
    volumeMl: Number(row['volume_ml'] ?? 100),
    concentration: String(row['concentration'] ?? 'Eau de Parfum'),
    stock: Number(row['stock'] ?? 0),
    imageUrl: String(row['image_url'] ?? ''),
    isFeatured: Boolean(row['is_featured']),
    isActive: Boolean(row['is_active']),
    createdAt: String(row['created_at'] ?? new Date().toISOString()),
    updatedAt: String(row['updated_at'] ?? new Date().toISOString()),
  };
}

function toOffer(row: Record<string, unknown>): Offer {
  return {
    id: String(row['id']),
    title: String(row['title'] ?? ''),
    code: String(row['code'] ?? ''),
    discountType: row['discount_type'] === 'fixed' ? 'fixed' : 'percentage',
    discountValue: Number(row['discount_value'] ?? 0),
    minOrderAmount: Number(row['min_order_amount'] ?? 0),
    description: String(row['description'] ?? ''),
    isActive: Boolean(row['is_active']),
    expiresAt: row['expires_at'] ? String(row['expires_at']) : null,
    createdAt: String(row['created_at'] ?? new Date().toISOString()),
  };
}

function toOrderItem(row: Record<string, unknown>): OrderItem {
  return {
    id: String(row['id']),
    orderId: String(row['order_id']),
    productId: row['product_id'] ? String(row['product_id']) : null,
    productName: String(row['product_name'] ?? ''),
    productImage: String(row['product_image'] ?? ''),
    volumeMl: Number(row['volume_ml'] ?? 100),
    unitPrice: Number(row['unit_price'] ?? 0),
    quantity: Number(row['quantity'] ?? 1),
    lineTotal: Number(row['line_total'] ?? 0),
  };
}

function toOrder(row: Record<string, unknown>, items: OrderItem[]): Order {
  const validStatuses: OrderStatus[] = [
    'pending',
    'confirmed',
    'processing',
    'shipped',
    'delivered',
    'cancelled',
  ];
  const rawStatus = String(row['status'] ?? 'pending');
  const status: OrderStatus = validStatuses.includes(rawStatus as OrderStatus)
    ? (rawStatus as OrderStatus)
    : 'pending';
  return {
    id: String(row['id']),
    orderNumber: String(row['order_number'] ?? ''),
    customerName: String(row['customer_name'] ?? ''),
    customerPhone: String(row['customer_phone'] ?? ''),
    customerEmail: String(row['customer_email'] ?? ''),
    city: String(row['city'] ?? ''),
    address: String(row['address'] ?? ''),
    notes: String(row['notes'] ?? ''),
    offerCode: String(row['offer_code'] ?? ''),
    subtotal: Number(row['subtotal'] ?? 0),
    discountAmount: Number(row['discount_amount'] ?? 0),
    shippingAmount: Number(row['shipping_amount'] ?? 0),
    total: Number(row['total'] ?? 0),
    status,
    items,
    createdAt: String(row['created_at'] ?? new Date().toISOString()),
    updatedAt: String(row['updated_at'] ?? new Date().toISOString()),
  };
}

function toContactMessage(row: Record<string, unknown>): ContactMessage {
  return {
    id: String(row['id']),
    name: String(row['name'] ?? ''),
    phone: String(row['phone'] ?? ''),
    email: String(row['email'] ?? ''),
    subject: String(row['subject'] ?? ''),
    message: String(row['message'] ?? ''),
    isRead: Boolean(row['is_read']),
    createdAt: String(row['created_at'] ?? new Date().toISOString()),
  };
}

export function getOfferDiscountAmount(offer: Offer, subtotal: number): number {
  if (!offer.isActive) return 0;
  if (offer.expiresAt && new Date(offer.expiresAt).getTime() < Date.now()) return 0;
  if (subtotal < offer.minOrderAmount) return 0;
  if (offer.discountType === 'percentage') {
    const pct = Math.min(Math.max(offer.discountValue, 0), 90);
    return Math.round(subtotal * (pct / 100) * 100) / 100;
  }
  return Math.min(Math.max(offer.discountValue, 0), subtotal);
}

export function createSupabaseRepository(env: SupabaseEnvConfig) {
  const { client: supabase, bucket } = getSupabaseClientOrThrow(env);

  return {
    async getAdminPasswordHash(): Promise<string | null> {
      const { data, error } = await supabase
        .from('admin_settings')
        .select('value')
        .eq('key', 'admin_password_hash')
        .maybeSingle();
      if (error) {
        console.error('Supabase getAdminPasswordHash error:', error.code, error.message);
        throw formatSupabaseError('admin_settings.get', error, bucket);
      }
      return data ? String(data.value) : null;
    },

    async setAdminPasswordHash(hash: string): Promise<void> {
      const { error } = await supabase.from('admin_settings').upsert({
        key: 'admin_password_hash',
        value: hash,
        updated_at: new Date().toISOString(),
      });
      if (error) {
        console.error('Supabase setAdminPasswordHash error:', error.code, error.message);
        throw formatSupabaseError('admin_settings.upsert', error, bucket);
      }
    },

    async saveUploadedImage(bytes: Uint8Array, ext: string, mime: string): Promise<string> {
      const filename = `${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage
        .from(bucket)
        .upload(filename, bytes, { contentType: mime, upsert: false });
      if (error) {
        console.error('Supabase storage upload error:', error.message);
        throw formatSupabaseError(`storage.upload:${bucket}`, error, bucket);
      }
      const { data } = supabase.storage.from(bucket).getPublicUrl(filename);
      return data.publicUrl;
    },

    async listCategories(): Promise<Category[]> {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true });
      if (error) {
        console.error('Supabase listCategories error:', error.code, error.message);
        throw formatSupabaseError('categories.select', error, bucket);
      }
      return (data || []).map((row) => toCategory(row as Record<string, unknown>));
    },

    async createCategory(input: Record<string, unknown>): Promise<Category> {
      const name = sanitizeText(input['name'], 80);
      if (!name) throw new Error('اسم القسم مطلوب.');
      const description = sanitizeText(input['description'], 400);
      const imageUrl = sanitizeImageUrl(input['imageUrl']);
      const sortOrder = Number.isFinite(Number(input['sortOrder'])) ? Number(input['sortOrder']) : 0;
      const slug = slugify(name);
      const { data, error } = await supabase
        .from('categories')
        .insert({ name, slug, description, image_url: imageUrl, sort_order: sortOrder })
        .select('*')
        .single();
      if (error) {
        console.error('Supabase createCategory error:', error.code, error.message);
        throw formatSupabaseError('categories.insert', error, bucket);
      }
      return toCategory(data as Record<string, unknown>);
    },

    async updateCategory(id: string, input: Record<string, unknown>): Promise<Category> {
      const updates: Record<string, unknown> = {};
      if (input['name'] !== undefined) {
        const name = sanitizeText(input['name'], 80);
        if (!name) throw new Error('اسم القسم مطلوب.');
        updates['name'] = name;
      }
      if (input['description'] !== undefined) updates['description'] = sanitizeText(input['description'], 400);
      if (input['imageUrl'] !== undefined) updates['image_url'] = sanitizeImageUrl(input['imageUrl']);
      if (input['sortOrder'] !== undefined && Number.isFinite(Number(input['sortOrder']))) {
        updates['sort_order'] = Number(input['sortOrder']);
      }
      const { data, error } = await supabase
        .from('categories')
        .update(updates)
        .eq('id', id)
        .select('*')
        .single();
      if (error) {
        console.error('Supabase updateCategory error:', error.code, error.message);
        throw formatSupabaseError('categories.update', error, bucket);
      }
      return toCategory(data as Record<string, unknown>);
    },

    async deleteCategory(id: string): Promise<void> {
      const { error } = await supabase.from('categories').delete().eq('id', id);
      if (error) {
        console.error('Supabase deleteCategory error:', error.code, error.message);
        throw formatSupabaseError('categories.delete', error, bucket);
      }
    },

    async listProducts(options?: {
      includeInactive?: boolean;
      categoryId?: string;
      search?: string;
      featuredOnly?: boolean;
    }): Promise<Product[]> {
      const categories = await this.listCategories();
      const categoryMap = new Map(categories.map((c) => [c.id, c.name]));

      let query = supabase.from('products').select('*').order('created_at', { ascending: false });
      if (!options?.includeInactive) query = query.eq('is_active', true);
      if (options?.categoryId) query = query.eq('category_id', options.categoryId);
      if (options?.featuredOnly) query = query.eq('is_featured', true);

      const { data, error } = await query;
      if (error) {
        console.error('Supabase listProducts error:', error.code, error.message);
        throw formatSupabaseError('products.select', error, bucket);
      }

      let products = (data || []).map((row) => toProduct(row as Record<string, unknown>, categoryMap));
      if (options?.search) {
        const q = options.search.trim().toLowerCase();
        if (q) {
          products = products.filter(
            (p) =>
              p.name.toLowerCase().includes(q) ||
              p.description.toLowerCase().includes(q) ||
              (p.categoryName || '').toLowerCase().includes(q) ||
              p.notesTop.toLowerCase().includes(q) ||
              p.notesHeart.toLowerCase().includes(q) ||
              p.notesBase.toLowerCase().includes(q),
          );
        }
      }
      return products;
    },

    async getProductById(id: string, includeInactive = false): Promise<Product | null> {
      const categories = await this.listCategories();
      const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
      let query = supabase.from('products').select('*').eq('id', id);
      if (!includeInactive) query = query.eq('is_active', true);
      const { data, error } = await query.maybeSingle();
      if (error) {
        console.error('Supabase getProductById error:', error.code, error.message);
        throw formatSupabaseError('products.get', error, bucket);
      }
      return data ? toProduct(data as Record<string, unknown>, categoryMap) : null;
    },

    async createProduct(input: Record<string, unknown>): Promise<Product> {
      const name = sanitizeText(input['name'], 120);
      if (!name) throw new Error('اسم المنتج مطلوب.');
      const price = Number(input['price']);
      if (!Number.isFinite(price) || price < 0 || price > 1000000) {
        throw new Error('يرجى إدخال سعر صالح.');
      }
      const rawCompare = input['compareAtPrice'];
      const compareAtPrice =
        rawCompare !== null && rawCompare !== undefined && rawCompare !== ''
          ? Number(rawCompare)
          : null;
      if (compareAtPrice !== null && (!Number.isFinite(compareAtPrice) || compareAtPrice < 0)) {
        throw new Error('السعر قبل الخصم غير صالح.');
      }
      const now = new Date().toISOString();
      const { data, error } = await supabase
        .from('products')
        .insert({
          name,
          slug: slugify(name),
          category_id: input['categoryId'] ? sanitizeText(input['categoryId'], 100) || null : null,
          price,
          compare_at_price: compareAtPrice,
          description: sanitizeText(input['description'], 2000),
          notes_top: sanitizeText(input['notesTop'], 300),
          notes_heart: sanitizeText(input['notesHeart'], 300),
          notes_base: sanitizeText(input['notesBase'], 300),
          volume_ml: Math.max(1, Math.min(2000, Math.round(Number(input['volumeMl'] || 100)))),
          concentration: sanitizeText(input['concentration'], 80) || 'Eau de Parfum',
          stock: Math.max(0, Math.min(100000, Math.round(Number(input['stock'] ?? 0)))),
          image_url: sanitizeImageUrl(input['imageUrl']),
          is_featured: Boolean(input['isFeatured']),
          is_active: input['isActive'] === undefined ? true : Boolean(input['isActive']),
          created_at: now,
          updated_at: now,
        })
        .select('*')
        .single();
      if (error) {
        console.error('Supabase createProduct error:', error.code, error.message);
        throw formatSupabaseError('products.insert', error, bucket);
      }
      return toProduct(data as Record<string, unknown>);
    },

    async updateProduct(id: string, input: Record<string, unknown>): Promise<Product> {
      const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (input['name'] !== undefined) {
        const name = sanitizeText(input['name'], 120);
        if (!name) throw new Error('اسم المنتج مطلوب.');
        updates['name'] = name;
      }
      if (input['categoryId'] !== undefined) {
        updates['category_id'] = input['categoryId'] ? sanitizeText(input['categoryId'], 100) || null : null;
      }
      if (input['price'] !== undefined) {
        const price = Number(input['price']);
        if (!Number.isFinite(price) || price < 0 || price > 1000000) {
          throw new Error('يرجى إدخال سعر صالح.');
        }
        updates['price'] = price;
      }
      if (input['compareAtPrice'] !== undefined) {
        const raw = input['compareAtPrice'];
        updates['compare_at_price'] = raw === null || raw === '' ? null : Number(raw);
      }
      if (input['description'] !== undefined) updates['description'] = sanitizeText(input['description'], 2000);
      if (input['notesTop'] !== undefined) updates['notes_top'] = sanitizeText(input['notesTop'], 300);
      if (input['notesHeart'] !== undefined) updates['notes_heart'] = sanitizeText(input['notesHeart'], 300);
      if (input['notesBase'] !== undefined) updates['notes_base'] = sanitizeText(input['notesBase'], 300);
      if (input['volumeMl'] !== undefined) {
        updates['volume_ml'] = Math.max(1, Math.min(2000, Math.round(Number(input['volumeMl']))));
      }
      if (input['concentration'] !== undefined) {
        updates['concentration'] = sanitizeText(input['concentration'], 80) || 'Eau de Parfum';
      }
      if (input['stock'] !== undefined) {
        updates['stock'] = Math.max(0, Math.min(100000, Math.round(Number(input['stock']))));
      }
      if (input['imageUrl'] !== undefined) updates['image_url'] = sanitizeImageUrl(input['imageUrl']);
      if (input['isFeatured'] !== undefined) updates['is_featured'] = Boolean(input['isFeatured']);
      if (input['isActive'] !== undefined) updates['is_active'] = Boolean(input['isActive']);

      const { data, error } = await supabase
        .from('products')
        .update(updates)
        .eq('id', id)
        .select('*')
        .single();
      if (error) {
        console.error('Supabase updateProduct error:', error.code, error.message);
        throw formatSupabaseError('products.update', error, bucket);
      }
      return toProduct(data as Record<string, unknown>);
    },

    async deleteProduct(id: string): Promise<void> {
      const { error } = await supabase.from('products').delete().eq('id', id);
      if (error) {
        console.error('Supabase deleteProduct error:', error.code, error.message);
        throw formatSupabaseError('products.delete', error, bucket);
      }
    },

    async listOffers(activeOnly = false): Promise<Offer[]> {
      let query = supabase.from('offers').select('*').order('created_at', { ascending: false });
      if (activeOnly) query = query.eq('is_active', true);
      const { data, error } = await query;
      if (error) {
        console.error('Supabase listOffers error:', error.code, error.message);
        throw formatSupabaseError('offers.select', error, bucket);
      }
      const list = (data || []).map((row) => toOffer(row as Record<string, unknown>));
      return activeOnly
        ? list.filter((o) => !o.expiresAt || new Date(o.expiresAt).getTime() >= Date.now())
        : list;
    },

    async listPublicOffers(): Promise<PublicOffer[]> {
      const offers = await this.listOffers(true);
      return offers.map((o) => ({
        id: o.id,
        title: o.title,
        code: o.code,
        discountType: o.discountType,
        discountValue: o.discountValue,
        minOrderAmount: o.minOrderAmount,
        description: o.description,
        expiresAt: o.expiresAt,
      }));
    },

    async findOfferByCode(code: string): Promise<Offer | null> {
      const normalized = sanitizeText(code, 40).toUpperCase();
      if (!normalized) return null;
      const { data, error } = await supabase
        .from('offers')
        .select('*')
        .eq('code', normalized)
        .maybeSingle();
      if (error) {
        console.error('Supabase findOfferByCode error:', error.code, error.message);
        throw formatSupabaseError('offers.getByCode', error, bucket);
      }
      return data ? toOffer(data as Record<string, unknown>) : null;
    },

    async createOffer(input: Record<string, unknown>): Promise<Offer> {
      const title = sanitizeText(input['title'], 120);
      const code = sanitizeText(input['code'], 40).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      const discountType: DiscountType = input['discountType'] === 'fixed' ? 'fixed' : 'percentage';
      const discountValue = Number(input['discountValue']);
      const minOrderAmount = Math.max(0, Number(input['minOrderAmount'] ?? 0));
      if (!title) throw new Error('عنوان العرض مطلوب.');
      if (!code || code.length < 3) throw new Error('كود الخصم يجب أن يحتوي على 3 أحرف أو أرقام إنجليزية على الأقل.');
      if (!Number.isFinite(discountValue) || discountValue <= 0) throw new Error('قيمة الخصم يجب أن تكون أكبر من صفر.');
      if (discountType === 'percentage' && discountValue > 90) throw new Error('نسبة الخصم لا يمكن أن تتجاوز 90%.');

      const { data, error } = await supabase
        .from('offers')
        .insert({
          title,
          code,
          discount_type: discountType,
          discount_value: discountValue,
          min_order_amount: minOrderAmount,
          description: sanitizeText(input['description'], 400),
          is_active: input['isActive'] === undefined ? true : Boolean(input['isActive']),
          expires_at: input['expiresAt'] ? sanitizeText(input['expiresAt'], 40) || null : null,
        })
        .select('*')
        .single();
      if (error) {
        console.error('Supabase createOffer error:', error.code, error.message);
        throw formatSupabaseError('offers.insert', error, bucket);
      }
      return toOffer(data as Record<string, unknown>);
    },

    async updateOffer(id: string, input: Record<string, unknown>): Promise<Offer> {
      const updates: Record<string, unknown> = {};
      if (input['title'] !== undefined) updates['title'] = sanitizeText(input['title'], 120);
      if (input['code'] !== undefined) {
        updates['code'] = sanitizeText(input['code'], 40).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      }
      if (input['discountType'] !== undefined) {
        updates['discount_type'] = input['discountType'] === 'fixed' ? 'fixed' : 'percentage';
      }
      if (input['discountValue'] !== undefined) updates['discount_value'] = Number(input['discountValue']);
      if (input['minOrderAmount'] !== undefined) updates['min_order_amount'] = Math.max(0, Number(input['minOrderAmount']));
      if (input['description'] !== undefined) updates['description'] = sanitizeText(input['description'], 400);
      if (input['isActive'] !== undefined) updates['is_active'] = Boolean(input['isActive']);
      if (input['expiresAt'] !== undefined) updates['expires_at'] = input['expiresAt'] ? sanitizeText(input['expiresAt'], 40) || null : null;

      const { data, error } = await supabase
        .from('offers')
        .update(updates)
        .eq('id', id)
        .select('*')
        .single();
      if (error) {
        console.error('Supabase updateOffer error:', error.code, error.message);
        throw formatSupabaseError('offers.update', error, bucket);
      }
      return toOffer(data as Record<string, unknown>);
    },

    async deleteOffer(id: string): Promise<void> {
      const { error } = await supabase.from('offers').delete().eq('id', id);
      if (error) {
        console.error('Supabase deleteOffer error:', error.code, error.message);
        throw formatSupabaseError('offers.delete', error, bucket);
      }
    },

    async createOrder(input: Record<string, unknown>): Promise<Order> {
      const customerName = sanitizeText(input['customerName'], 120);
      const customerPhone = sanitizeText(input['customerPhone'], 40);
      const customerEmail = sanitizeText(input['customerEmail'], 120);
      const city = sanitizeText(input['city'], 80);
      const address = sanitizeText(input['address'], 500);
      const notes = sanitizeText(input['notes'], 500);
      const offerCode = sanitizeText(input['offerCode'], 40).toUpperCase();
      const rawItems = input['items'];

      if (!customerName || customerName.length < 2) throw new Error('يرجى إدخال اسم الزبون الكامل.');
      if (!customerPhone || customerPhone.length < 7) throw new Error('يرجى إدخال رقم هاتف صحيح.');
      if (!address || address.length < 5) throw new Error('يرجى إدخال عنوان التوصيل بالتفصيل.');
      if (!Array.isArray(rawItems) || rawItems.length === 0) throw new Error('سلة المشتريات فارغة.');

      const qtyByProduct = new Map<string, number>();
      for (const rawItem of rawItems as Array<{ productId?: unknown; quantity?: unknown }>) {
        const pid = sanitizeText(rawItem?.productId, 100);
        const qty = Math.floor(Number(rawItem?.quantity));
        if (!pid || !Number.isFinite(qty) || qty < 1 || qty > 50) throw new Error('كمية المنتج غير صالحة.');
        qtyByProduct.set(pid, Math.min(50, (qtyByProduct.get(pid) || 0) + qty));
      }

      const productIds = Array.from(qtyByProduct.keys());
      const { data: prodRows, error: prodError } = await supabase
        .from('products')
        .select('*')
        .in('id', productIds)
        .eq('is_active', true);
      if (prodError) {
        console.error('Supabase createOrder load products error:', prodError.code, prodError.message);
        throw formatSupabaseError('orders.loadProducts', prodError, bucket);
      }

      const prodMap = new Map(
        (prodRows || []).map((r) => [String(r['id']), toProduct(r as Record<string, unknown>)]),
      );

      let subtotal = 0;
      const itemsPayload: Array<{
        product_id: string;
        product_name: string;
        product_image: string;
        volume_ml: number;
        unit_price: number;
        quantity: number;
        line_total: number;
        newStock: number;
      }> = [];

      for (const [pid, qty] of qtyByProduct.entries()) {
        const product = prodMap.get(pid);
        if (!product) throw new Error('أحد المنتجات المحددة لم يعد متاحاً.');
        if (product.stock < qty) throw new Error(`الكمية المتوفرة من عطر "${product.name}" هي ${product.stock} فقط.`);
        const lineTotal = Math.round(product.price * qty * 100) / 100;
        subtotal += lineTotal;
        itemsPayload.push({
          product_id: product.id,
          product_name: product.name,
          product_image: product.imageUrl,
          volume_ml: product.volumeMl,
          unit_price: product.price,
          quantity: qty,
          line_total: lineTotal,
          newStock: product.stock - qty,
        });
      }

      subtotal = Math.round(subtotal * 100) / 100;
      let discountAmount = 0;
      let appliedCode = '';
      if (offerCode) {
        const offer = await this.findOfferByCode(offerCode);
        if (offer) {
          discountAmount = getOfferDiscountAmount(offer, subtotal);
          if (discountAmount > 0) appliedCode = offer.code;
        }
      }

      const afterDiscount = Math.max(0, subtotal - discountAmount);
      const shippingAmount = afterDiscount >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;
      const total = Math.round((afterDiscount + shippingAmount) * 100) / 100;
      const now = new Date().toISOString();

      const { data: orderRow, error: orderErr } = await supabase
        .from('orders')
        .insert({
          order_number: generateOrderNumber(),
          customer_name: customerName,
          customer_phone: customerPhone,
          customer_email: customerEmail,
          city,
          address,
          notes,
          offer_code: appliedCode,
          subtotal,
          discount_amount: discountAmount,
          shipping_amount: shippingAmount,
          total,
          status: 'pending',
          created_at: now,
          updated_at: now,
        })
        .select('*')
        .single();
      if (orderErr || !orderRow) {
        console.error('Supabase insert order error:', orderErr?.code, orderErr?.message);
        throw formatSupabaseError('orders.insert', orderErr, bucket);
      }

      const orderId = String(orderRow['id']);
      const { data: insertedItems, error: itemsErr } = await supabase
        .from('order_items')
        .insert(
          itemsPayload.map((item) => ({
            order_id: orderId,
            product_id: item.product_id,
            product_name: item.product_name,
            product_image: item.product_image,
            volume_ml: item.volume_ml,
            unit_price: item.unit_price,
            quantity: item.quantity,
            line_total: item.line_total,
          })),
        )
        .select('*');
      if (itemsErr) {
        console.error('Supabase insert order items error:', itemsErr.code, itemsErr.message);
        throw formatSupabaseError('order_items.insert', itemsErr, bucket);
      }

      for (const item of itemsPayload) {
        const { error: stockErr } = await supabase
          .from('products')
          .update({ stock: item.newStock, updated_at: now })
          .eq('id', item.product_id);
        if (stockErr) {
          console.error('Supabase stock update warning:', stockErr.code, stockErr.message);
        }
      }

      return toOrder(
        orderRow as Record<string, unknown>,
        (insertedItems || []).map((r) => toOrderItem(r as Record<string, unknown>)),
      );
    },

    async listOrders(): Promise<Order[]> {
      const { data: orderRows, error: orderErr } = await supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false });
      if (orderErr) {
        console.error('Supabase listOrders error:', orderErr.code, orderErr.message);
        throw formatSupabaseError('orders.select', orderErr, bucket);
      }
      const orderIds = (orderRows || []).map((o) => String(o['id']));
      const itemsByOrder = new Map<string, OrderItem[]>();
      if (orderIds.length > 0) {
        const { data: itemRows, error: itemsErr } = await supabase
          .from('order_items')
          .select('*')
          .in('order_id', orderIds);
        if (itemsErr) {
          console.error('Supabase listOrders items error:', itemsErr.code, itemsErr.message);
          throw formatSupabaseError('order_items.select', itemsErr, bucket);
        }
        for (const r of itemRows || []) {
          const item = toOrderItem(r as Record<string, unknown>);
          const arr = itemsByOrder.get(item.orderId) || [];
          arr.push(item);
          itemsByOrder.set(item.orderId, arr);
        }
      }
      return (orderRows || []).map((r) =>
        toOrder(r as Record<string, unknown>, itemsByOrder.get(String(r['id'])) || []),
      );
    },

    async updateOrderStatus(id: string, status: OrderStatus): Promise<Order> {
      const valid: OrderStatus[] = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
      if (!valid.includes(status)) throw new Error('حالة الطلب غير صالحة.');
      const { data: orderRow, error } = await supabase
        .from('orders')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select('*')
        .single();
      if (error || !orderRow) {
        console.error('Supabase updateOrderStatus error:', error?.code, error?.message);
        throw formatSupabaseError('orders.updateStatus', error, bucket);
      }
      const { data: itemRows } = await supabase.from('order_items').select('*').eq('order_id', id);
      return toOrder(
        orderRow as Record<string, unknown>,
        (itemRows || []).map((r) => toOrderItem(r as Record<string, unknown>)),
      );
    },

    async deleteOrder(id: string): Promise<void> {
      const { error } = await supabase.from('orders').delete().eq('id', id);
      if (error) {
        console.error('Supabase deleteOrder error:', error.code, error.message);
        throw formatSupabaseError('orders.delete', error, bucket);
      }
    },

    async createContactMessage(input: Record<string, unknown>): Promise<ContactMessage> {
      const name = sanitizeText(input['name'], 120);
      const message = sanitizeText(input['message'], 2000);
      if (!name || name.length < 2) throw new Error('يرجى إدخال الاسم.');
      if (!message || message.length < 5) throw new Error('يرجى كتابة نص الرسالة.');
      const { data, error } = await supabase
        .from('contact_messages')
        .insert({
          name,
          phone: sanitizeText(input['phone'], 40),
          email: sanitizeText(input['email'], 120),
          subject: sanitizeText(input['subject'], 160),
          message,
          is_read: false,
        })
        .select('*')
        .single();
      if (error) {
        console.error('Supabase createContactMessage error:', error.code, error.message);
        throw formatSupabaseError('contact_messages.insert', error, bucket);
      }
      return toContactMessage(data as Record<string, unknown>);
    },

    async listContactMessages(): Promise<ContactMessage[]> {
      const { data, error } = await supabase
        .from('contact_messages')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) {
        console.error('Supabase listContactMessages error:', error.code, error.message);
        throw formatSupabaseError('contact_messages.select', error, bucket);
      }
      return (data || []).map((r) => toContactMessage(r as Record<string, unknown>));
    },

    async markMessageRead(id: string, isRead: boolean): Promise<ContactMessage> {
      const { data, error } = await supabase
        .from('contact_messages')
        .update({ is_read: isRead })
        .eq('id', id)
        .select('*')
        .single();
      if (error) {
        console.error('Supabase markMessageRead error:', error.code, error.message);
        throw formatSupabaseError('contact_messages.update', error, bucket);
      }
      return toContactMessage(data as Record<string, unknown>);
    },

    async deleteContactMessage(id: string): Promise<void> {
      const { error } = await supabase.from('contact_messages').delete().eq('id', id);
      if (error) {
        console.error('Supabase deleteContactMessage error:', error.code, error.message);
        throw formatSupabaseError('contact_messages.delete', error, bucket);
      }
    },

    async getDashboardSummary(): Promise<AdminDashboardSummary> {
      const [products, categories, orders, offers, messages] = await Promise.all([
        this.listProducts({ includeInactive: true }),
        this.listCategories(),
        this.listOrders(),
        this.listOffers(true),
        this.listContactMessages(),
      ]);
      const pendingOrders = orders.filter((o) => o.status === 'pending').length;
      const totalRevenue = orders
        .filter((o) => o.status !== 'cancelled')
        .reduce((sum, o) => sum + o.total, 0);
      const unreadMessages = messages.filter((m) => !m.isRead).length;
      return {
        totalProducts: products.length,
        totalCategories: categories.length,
        totalOrders: orders.length,
        pendingOrders,
        totalRevenue: Math.round(totalRevenue * 100) / 100,
        activeOffers: offers.length,
        unreadMessages,
      };
    },
  };
}
