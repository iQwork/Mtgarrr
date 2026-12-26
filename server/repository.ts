import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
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
import { generateOrderNumber, sanitizeImageUrl, sanitizeText, slugify } from './security.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const STORE_FILE = path.join(DATA_DIR, 'store.json');

interface LocalStoreSchema {
  categories: Category[];
  products: Product[];
  offers: Offer[];
  orders: Order[];
  contactMessages: ContactMessage[];
  adminSettings: Record<string, string>;
}

function stripQuotes(value: string): string {
  return value.trim().replace(/^['"]+|['"]+$/g, '').trim();
}

function isValidHttpUrl(value: string): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

const supabaseUrl = stripQuotes(process.env['SUPABASE_URL'] || '');
const supabaseServiceKey = stripQuotes(process.env['SUPABASE_SERVICE_ROLE_KEY'] || '');
const supabaseBucket = stripQuotes(process.env['SUPABASE_STORAGE_BUCKET'] || '') || 'perfume-images';

function initSupabaseClient(): SupabaseClient | null {
  if (!supabaseUrl || !supabaseServiceKey) {
    return null;
  }
  if (!isValidHttpUrl(supabaseUrl)) {
    console.warn(
      'Invalid SUPABASE_URL ignored (must be a valid http/https URL). Falling back to local server storage.',
    );
    return null;
  }
  try {
    return createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  } catch (err) {
    console.warn(
      'Failed to initialize Supabase client; falling back to local server storage:',
      err instanceof Error ? err.message : 'Unknown error',
    );
    return null;
  }
}

const supabase: SupabaseClient | null = initSupabaseClient();

function ensureDirs(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

function buildSeedData(): LocalStoreSchema {
  const now = new Date().toISOString();
  const catOudId = 'cat-oud-royal';
  const catOrientalId = 'cat-amber-oriental';
  const catFloralId = 'cat-floral-velvet';
  const catMuskId = 'cat-white-musk';

  const categories: Category[] = [
    {
      id: catOudId,
      name: 'العود الملكي',
      slug: 'royal-oud',
      description: 'توليفات نادرة من دهن العود الكمبودي والهندي المعتق بلمسات دافئة وفخامة لا تُنسى.',
      imageUrl: '/src/assets/images/perfume_oud_royal_1798257398652.jpg',
      sortOrder: 1,
      createdAt: now,
    },
    {
      id: catOrientalId,
      name: 'العطور الشرقية',
      slug: 'oriental-amber',
      description: 'عطور العنبر والزعفران والتوابل الفاخرة المصممة لإطلالة مسائية مهيبة.',
      imageUrl: '/src/assets/images/perfume_amber_noir_1798257398486.jpg',
      sortOrder: 2,
      createdAt: now,
    },
    {
      id: catFloralId,
      name: 'الأزهار الفاخرة',
      slug: 'luxury-florals',
      description: 'باقات الورد الدمشقي والياسمين الممزوجة بلمسة مخملية من خشب الصندل.',
      imageUrl: '/src/assets/images/perfume_velvet_rose_1798257399314.jpg',
      sortOrder: 3,
      createdAt: now,
    },
    {
      id: catMuskId,
      name: 'المسك النقي',
      slug: 'pure-musk',
      description: 'صفاء المسك الأبيض والأزهار الناعمة لإحساس متجدد بالنقاء والأناقة اليومية.',
      imageUrl: '/src/assets/images/perfume_white_musk_1798257398379.jpg',
      sortOrder: 4,
      createdAt: now,
    },
  ];

  const products: Product[] = [
    {
      id: 'prod-oud-majesty',
      name: 'عود المهابة',
      slug: 'oud-al-mahaba',
      categoryId: catOudId,
      price: 540,
      compareAtPrice: 620,
      description:
        'إصدار أيقوني يجمع بين ثراء العود الكمبودي المعتق ودفء الزعفران الأحمر ولمسات الفانيليا الداكنة، يمنحك حضوراً آسراً يدوم طوال اليوم.',
      notesTop: 'الزعفران، البرغموت الإيطالي، الهيل',
      notesHeart: 'العود الكمبودي، الورد التركي، اللبان',
      notesBase: 'العنبر الرمادي، خشب الصندل، الجلد المدبوغ',
      volumeMl: 100,
      concentration: 'Extrait de Parfum',
      stock: 18,
      imageUrl: '/src/assets/images/perfume_oud_royal_1798257398652.jpg',
      isFeatured: true,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-amber-noir',
      name: 'عنبر الليل',
      slug: 'amber-noir',
      categoryId: catOrientalId,
      price: 460,
      compareAtPrice: null,
      description:
        'عطر شرقي عميق يوازن بين توهج العنبر الذهبي وأخشاب الأرز المدخنة مع نفحة خفيفة من القرفة وحبوب التونكا المحمصة.',
      notesTop: 'الفلفل الوردي، الماندرين الأسود، القرفة',
      notesHeart: 'العنبر الذهبي، خشب الأرز، الباتشولي',
      notesBase: 'حبوب التونكا، البنزوين، الفانيليا المدخنة',
      volumeMl: 100,
      concentration: 'Eau de Parfum',
      stock: 24,
      imageUrl: '/src/assets/images/perfume_amber_noir_1798257398486.jpg',
      isFeatured: true,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-velvet-rose',
      name: 'مخمل الورد',
      slug: 'velvet-rose',
      categoryId: catFloralId,
      price: 490,
      compareAtPrice: 560,
      description:
        'نفحات الورد الدمشقي المقطوف فجراً تمتزج بعذوبة التوت الأسود ونعومة المسك المخملي على قاعدة غنية من أخشاب الكشمير.',
      notesTop: 'التوت الأسود، الإجاص الأبيض، البرغموت',
      notesHeart: 'الورد الدمشقي، الفاوانيا، الياسمين',
      notesBase: 'أخشاب الكشمير، المسك المخملي، العنبر الناعم',
      volumeMl: 100,
      concentration: 'Eau de Parfum',
      stock: 15,
      imageUrl: '/src/assets/images/perfume_velvet_rose_1798257399314.jpg',
      isFeatured: true,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-white-musk',
      name: 'نقاء المسك',
      slug: 'pure-white-musk',
      categoryId: catMuskId,
      price: 380,
      compareAtPrice: null,
      description:
        'تركيبة هادئة وراقية من المسك الأبيض السويسري مع زهر البرتقال والسوسن، مثالية للاستخدام اليومي والمناسبات النهارية.',
      notesTop: 'زهر البرتقال، الكمثرى، الحمضيات الهادئة',
      notesHeart: 'المسك الأبيض، السوسن، أزهار القطن',
      notesBase: 'خشب الأرز الأبيض، العنبر الكريستالي',
      volumeMl: 100,
      concentration: 'Eau de Parfum',
      stock: 30,
      imageUrl: '/src/assets/images/perfume_white_musk_1798257398379.jpg',
      isFeatured: true,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-valeureuse-gold',
      name: 'فالوروز الذهبي',
      slug: 'valeureuse-gold',
      categoryId: catOrientalId,
      price: 680,
      compareAtPrice: 750,
      description:
        'توقيع دار Luxury Perfumes الخاص: مزيج مترف من العود الأسود والعسل البري والعنبر السائل في زجاجة مصقولة يدوياً.',
      notesTop: 'العسل البري، الهيل الأخضر، البرغموت',
      notesHeart: 'العود الأسود، السوسن الإيطالي، القهوة المحمصة',
      notesBase: 'العنبر السائل، الفانيليا البرية، خشب الغاياك',
      volumeMl: 100,
      concentration: 'Parfum',
      stock: 10,
      imageUrl: '/src/assets/images/hero_luxury_perfume_1798257398631.jpg',
      isFeatured: true,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-atelier-essence',
      name: 'إكسير الدار',
      slug: 'atelier-elixir',
      categoryId: catOudId,
      price: 590,
      compareAtPrice: null,
      description:
        'مستحضر حصري من أتيليه العطور يجمع بين خلاصة راتنج العنبر النقي ورقائق العود البري المعتقة في براميل السنديان.',
      notesTop: 'الراتنجات الذهبية، جوزة الطيب، الليمون الأخضر',
      notesHeart: 'العود البري، المر، البخور العماني',
      notesBase: 'البتشول المعتق، خشب الأرز، المسك الداكن',
      volumeMl: 75,
      concentration: 'Extrait de Parfum',
      stock: 12,
      imageUrl: '/src/assets/images/story_perfume_atelier_1798257399901.jpg',
      isFeatured: false,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const offers: Offer[] = [
    {
      id: 'offer-welcome15',
      title: 'خصم ترحيبي 15%',
      code: 'LUXURY15',
      discountType: 'percentage',
      discountValue: 15,
      minOrderAmount: 300,
      description: 'خصم 15% على الطلبات التي تتجاوز 300 ر.س بمناسبة الإطلاق.',
      isActive: true,
      expiresAt: null,
      createdAt: now,
    },
    {
      id: 'offer-royal100',
      title: 'خصم 100 ر.س للمجموعات',
      code: 'ROYAL100',
      discountType: 'fixed',
      discountValue: 100,
      minOrderAmount: 750,
      description: 'وفر 100 ر.س مباشرة عند شراء طلب بقيمة 750 ر.س أو أكثر.',
      isActive: true,
      expiresAt: null,
      createdAt: now,
    },
  ];

  return {
    categories,
    products,
    offers,
    orders: [],
    contactMessages: [],
    adminSettings: {},
  };
}

function readLocalStore(): LocalStoreSchema {
  ensureDirs();
  if (!fs.existsSync(STORE_FILE)) {
    const seeded = buildSeedData();
    writeLocalStore(seeded);
    return seeded;
  }
  const raw = fs.readFileSync(STORE_FILE, 'utf8');
  return JSON.parse(raw) as LocalStoreSchema;
}

function writeLocalStore(data: LocalStoreSchema): void {
  ensureDirs();
  const tempFile = `${STORE_FILE}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempFile, STORE_FILE);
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

export const repository = {
  // ---------- Admin Password Settings ----------
  async getAdminPasswordHash(): Promise<string | null> {
    if (supabase) {
      const { data, error } = await supabase
        .from('admin_settings')
        .select('value')
        .eq('key', 'admin_password_hash')
        .maybeSingle();
      if (error) {
        console.error('Supabase getAdminPasswordHash error:', error.message);
        throw new Error('تعذر التحقق من إعدادات الحماية.');
      }
      return data ? String(data.value) : null;
    }
    const store = readLocalStore();
    return store.adminSettings['admin_password_hash'] || null;
  },

  async setAdminPasswordHash(hash: string): Promise<void> {
    if (supabase) {
      const { error } = await supabase.from('admin_settings').upsert({
        key: 'admin_password_hash',
        value: hash,
        updated_at: new Date().toISOString(),
      });
      if (error) {
        console.error('Supabase setAdminPasswordHash error:', error.message);
        throw new Error('تعذر حفظ كلمة المرور.');
      }
      return;
    }
    const store = readLocalStore();
    store.adminSettings['admin_password_hash'] = hash;
    writeLocalStore(store);
  },

  // ---------- Image Storage ----------
  async saveUploadedImage(buffer: Buffer, ext: string, mime: string): Promise<string> {
    const filename = `${crypto.randomUUID()}.${ext}`;
    if (supabase) {
      const { error } = await supabase.storage
        .from(supabaseBucket)
        .upload(filename, buffer, { contentType: mime, upsert: false });
      if (error) {
        console.error('Supabase storage upload error:', error.message);
        throw new Error('تعذر رفع الصورة إلى وحدة التخزين.');
      }
      const { data } = supabase.storage.from(supabaseBucket).getPublicUrl(filename);
      return data.publicUrl;
    }

    ensureDirs();
    const targetPath = path.resolve(UPLOADS_DIR, filename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      throw new Error('مسار الملف غير صالح.');
    }
    fs.writeFileSync(targetPath, buffer);
    return `/api/uploads/${filename}`;
  },

  // ---------- Categories ----------
  async listCategories(): Promise<Category[]> {
    if (supabase) {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true });
      if (error) {
        console.error('Supabase listCategories error:', error.message);
        throw new Error('تعذر تحميل الأقسام.');
      }
      return (data || []).map((row) => toCategory(row as Record<string, unknown>));
    }
    const store = readLocalStore();
    return [...store.categories].sort((a, b) => a.sortOrder - b.sortOrder);
  },

  async createCategory(input: {
    name: string;
    description?: string;
    imageUrl?: string;
    sortOrder?: number;
  }): Promise<Category> {
    const name = sanitizeText(input.name, 80);
    if (!name) throw new Error('اسم القسم مطلوب.');
    const description = sanitizeText(input.description, 400);
    const imageUrl = sanitizeImageUrl(input.imageUrl);
    const sortOrder = Number.isFinite(Number(input.sortOrder)) ? Number(input.sortOrder) : 0;
    const slug = slugify(name);

    if (supabase) {
      const { data, error } = await supabase
        .from('categories')
        .insert({ name, slug, description, image_url: imageUrl, sort_order: sortOrder })
        .select('*')
        .single();
      if (error) {
        console.error('Supabase createCategory error:', error.message);
        throw new Error('تعذر إضافة القسم.');
      }
      return toCategory(data as Record<string, unknown>);
    }

    const store = readLocalStore();
    const category: Category = {
      id: `cat-${crypto.randomUUID()}`,
      name,
      slug,
      description,
      imageUrl,
      sortOrder,
      createdAt: new Date().toISOString(),
    };
    store.categories.push(category);
    writeLocalStore(store);
    return category;
  },

  async updateCategory(
    id: string,
    input: {
      name?: string;
      description?: string;
      imageUrl?: string;
      sortOrder?: number;
    },
  ): Promise<Category> {
    const updates: Record<string, unknown> = {};
    if (input.name !== undefined) {
      const name = sanitizeText(input.name, 80);
      if (!name) throw new Error('اسم القسم مطلوب.');
      updates['name'] = name;
    }
    if (input.description !== undefined) {
      updates['description'] = sanitizeText(input.description, 400);
    }
    if (input.imageUrl !== undefined) {
      updates['image_url'] = sanitizeImageUrl(input.imageUrl);
    }
    if (input.sortOrder !== undefined && Number.isFinite(Number(input.sortOrder))) {
      updates['sort_order'] = Number(input.sortOrder);
    }

    if (supabase) {
      const { data, error } = await supabase
        .from('categories')
        .update(updates)
        .eq('id', id)
        .select('*')
        .single();
      if (error) {
        console.error('Supabase updateCategory error:', error.message);
        throw new Error('تعذر تحديث القسم.');
      }
      return toCategory(data as Record<string, unknown>);
    }

    const store = readLocalStore();
    const index = store.categories.findIndex((c) => c.id === id);
    if (index === -1) throw new Error('القسم غير موجود.');
    const current = store.categories[index]!;
    const updated: Category = {
      ...current,
      name: updates['name'] !== undefined ? String(updates['name']) : current.name,
      description:
        updates['description'] !== undefined ? String(updates['description']) : current.description,
      imageUrl: updates['image_url'] !== undefined ? String(updates['image_url']) : current.imageUrl,
      sortOrder:
        updates['sort_order'] !== undefined ? Number(updates['sort_order']) : current.sortOrder,
    };
    store.categories[index] = updated;
    writeLocalStore(store);
    return updated;
  },

  async deleteCategory(id: string): Promise<void> {
    if (supabase) {
      const { error } = await supabase.from('categories').delete().eq('id', id);
      if (error) {
        console.error('Supabase deleteCategory error:', error.message);
        throw new Error('تعذر حذف القسم.');
      }
      return;
    }
    const store = readLocalStore();
    const before = store.categories.length;
    store.categories = store.categories.filter((c) => c.id !== id);
    if (store.categories.length === before) throw new Error('القسم غير موجود.');
    store.products = store.products.map((p) => (p.categoryId === id ? { ...p, categoryId: null } : p));
    writeLocalStore(store);
  },

  // ---------- Products ----------
  async listProducts(options?: {
    includeInactive?: boolean;
    categoryId?: string;
    search?: string;
    featuredOnly?: boolean;
  }): Promise<Product[]> {
    const categories = await this.listCategories();
    const categoryMap = new Map(categories.map((c) => [c.id, c.name]));

    let products: Product[];
    if (supabase) {
      let query = supabase.from('products').select('*').order('created_at', { ascending: false });
      if (!options?.includeInactive) {
        query = query.eq('is_active', true);
      }
      if (options?.categoryId) {
        query = query.eq('category_id', options.categoryId);
      }
      if (options?.featuredOnly) {
        query = query.eq('is_featured', true);
      }
      const { data, error } = await query;
      if (error) {
        console.error('Supabase listProducts error:', error.message);
        throw new Error('تعذر تحميل المنتجات.');
      }
      products = (data || []).map((row) => toProduct(row as Record<string, unknown>, categoryMap));
    } else {
      const store = readLocalStore();
      products = store.products
        .filter((p) => (options?.includeInactive ? true : p.isActive))
        .filter((p) => (options?.categoryId ? p.categoryId === options.categoryId : true))
        .filter((p) => (options?.featuredOnly ? p.isFeatured : true))
        .map((p) => ({
          ...p,
          categoryName: p.categoryId ? categoryMap.get(p.categoryId) : undefined,
        }))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }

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

    if (supabase) {
      let query = supabase.from('products').select('*').eq('id', id);
      if (!includeInactive) query = query.eq('is_active', true);
      const { data, error } = await query.maybeSingle();
      if (error) {
        console.error('Supabase getProductById error:', error.message);
        throw new Error('تعذر تحميل بيانات المنتج.');
      }
      return data ? toProduct(data as Record<string, unknown>, categoryMap) : null;
    }

    const store = readLocalStore();
    const found = store.products.find((p) => p.id === id && (includeInactive || p.isActive));
    if (!found) return null;
    return {
      ...found,
      categoryName: found.categoryId ? categoryMap.get(found.categoryId) : undefined,
    };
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
    const volumeMl = Math.max(1, Math.min(2000, Math.round(Number(input['volumeMl'] || 100))));
    const stock = Math.max(0, Math.min(100000, Math.round(Number(input['stock'] ?? 0))));
    const categoryId = input['categoryId'] ? sanitizeText(input['categoryId'], 100) || null : null;
    const description = sanitizeText(input['description'], 2000);
    const notesTop = sanitizeText(input['notesTop'], 300);
    const notesHeart = sanitizeText(input['notesHeart'], 300);
    const notesBase = sanitizeText(input['notesBase'], 300);
    const concentration = sanitizeText(input['concentration'], 80) || 'Eau de Parfum';
    const imageUrl = sanitizeImageUrl(input['imageUrl']);
    const isFeatured = Boolean(input['isFeatured']);
    const isActive = input['isActive'] === undefined ? true : Boolean(input['isActive']);
    const slug = slugify(name);
    const now = new Date().toISOString();

    if (supabase) {
      const { data, error } = await supabase
        .from('products')
        .insert({
          name,
          slug,
          category_id: categoryId,
          price,
          compare_at_price: compareAtPrice,
          description,
          notes_top: notesTop,
          notes_heart: notesHeart,
          notes_base: notesBase,
          volume_ml: volumeMl,
          concentration,
          stock,
          image_url: imageUrl,
          is_featured: isFeatured,
          is_active: isActive,
          created_at: now,
          updated_at: now,
        })
        .select('*')
        .single();
      if (error) {
        console.error('Supabase createProduct error:', error.message);
        throw new Error('تعذر إضافة المنتج.');
      }
      return toProduct(data as Record<string, unknown>);
    }

    const store = readLocalStore();
    const product: Product = {
      id: `prod-${crypto.randomUUID()}`,
      name,
      slug,
      categoryId,
      price,
      compareAtPrice,
      description,
      notesTop,
      notesHeart,
      notesBase,
      volumeMl,
      concentration,
      stock,
      imageUrl,
      isFeatured,
      isActive,
      createdAt: now,
      updatedAt: now,
    };
    store.products.unshift(product);
    writeLocalStore(store);
    return product;
  },

  async updateProduct(id: string, input: Record<string, unknown>): Promise<Product> {
    const now = new Date().toISOString();
    const updates: Record<string, unknown> = { updated_at: now };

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
      if (raw === null || raw === '') {
        updates['compare_at_price'] = null;
      } else {
        const cmp = Number(raw);
        if (!Number.isFinite(cmp) || cmp < 0) throw new Error('السعر قبل الخصم غير صالح.');
        updates['compare_at_price'] = cmp;
      }
    }
    if (input['description'] !== undefined) {
      updates['description'] = sanitizeText(input['description'], 2000);
    }
    if (input['notesTop'] !== undefined) {
      updates['notes_top'] = sanitizeText(input['notesTop'], 300);
    }
    if (input['notesHeart'] !== undefined) {
      updates['notes_heart'] = sanitizeText(input['notesHeart'], 300);
    }
    if (input['notesBase'] !== undefined) {
      updates['notes_base'] = sanitizeText(input['notesBase'], 300);
    }
    if (input['volumeMl'] !== undefined) {
      updates['volume_ml'] = Math.max(1, Math.min(2000, Math.round(Number(input['volumeMl']))));
    }
    if (input['concentration'] !== undefined) {
      updates['concentration'] = sanitizeText(input['concentration'], 80) || 'Eau de Parfum';
    }
    if (input['stock'] !== undefined) {
      updates['stock'] = Math.max(0, Math.min(100000, Math.round(Number(input['stock']))));
    }
    if (input['imageUrl'] !== undefined) {
      updates['image_url'] = sanitizeImageUrl(input['imageUrl']);
    }
    if (input['isFeatured'] !== undefined) {
      updates['is_featured'] = Boolean(input['isFeatured']);
    }
    if (input['isActive'] !== undefined) {
      updates['is_active'] = Boolean(input['isActive']);
    }

    if (supabase) {
      const { data, error } = await supabase
        .from('products')
        .update(updates)
        .eq('id', id)
        .select('*')
        .single();
      if (error) {
        console.error('Supabase updateProduct error:', error.message);
        throw new Error('تعذر تحديث المنتج.');
      }
      return toProduct(data as Record<string, unknown>);
    }

    const store = readLocalStore();
    const index = store.products.findIndex((p) => p.id === id);
    if (index === -1) throw new Error('المنتج غير موجود.');
    const current = store.products[index]!;
    const updated: Product = {
      ...current,
      name: updates['name'] !== undefined ? String(updates['name']) : current.name,
      categoryId:
        updates['category_id'] !== undefined
          ? (updates['category_id'] as string | null)
          : current.categoryId,
      price: updates['price'] !== undefined ? Number(updates['price']) : current.price,
      compareAtPrice:
        updates['compare_at_price'] !== undefined
          ? (updates['compare_at_price'] as number | null)
          : current.compareAtPrice,
      description:
        updates['description'] !== undefined ? String(updates['description']) : current.description,
      notesTop: updates['notes_top'] !== undefined ? String(updates['notes_top']) : current.notesTop,
      notesHeart:
        updates['notes_heart'] !== undefined ? String(updates['notes_heart']) : current.notesHeart,
      notesBase:
        updates['notes_base'] !== undefined ? String(updates['notes_base']) : current.notesBase,
      volumeMl: updates['volume_ml'] !== undefined ? Number(updates['volume_ml']) : current.volumeMl,
      concentration:
        updates['concentration'] !== undefined
          ? String(updates['concentration'])
          : current.concentration,
      stock: updates['stock'] !== undefined ? Number(updates['stock']) : current.stock,
      imageUrl: updates['image_url'] !== undefined ? String(updates['image_url']) : current.imageUrl,
      isFeatured:
        updates['is_featured'] !== undefined ? Boolean(updates['is_featured']) : current.isFeatured,
      isActive: updates['is_active'] !== undefined ? Boolean(updates['is_active']) : current.isActive,
      updatedAt: now,
    };
    store.products[index] = updated;
    writeLocalStore(store);
    return updated;
  },

  async deleteProduct(id: string): Promise<void> {
    if (supabase) {
      const { error } = await supabase.from('products').delete().eq('id', id);
      if (error) {
        console.error('Supabase deleteProduct error:', error.message);
        throw new Error('تعذر حذف المنتج.');
      }
      return;
    }
    const store = readLocalStore();
    const before = store.products.length;
    store.products = store.products.filter((p) => p.id !== id);
    if (store.products.length === before) throw new Error('المنتج غير موجود.');
    writeLocalStore(store);
  },

  // ---------- Offers ----------
  async listOffers(activeOnly = false): Promise<Offer[]> {
    if (supabase) {
      let query = supabase.from('offers').select('*').order('created_at', { ascending: false });
      if (activeOnly) query = query.eq('is_active', true);
      const { data, error } = await query;
      if (error) {
        console.error('Supabase listOffers error:', error.message);
        throw new Error('تعذر تحميل العروض.');
      }
      const list = (data || []).map((row) => toOffer(row as Record<string, unknown>));
      return activeOnly
        ? list.filter((o) => !o.expiresAt || new Date(o.expiresAt).getTime() >= Date.now())
        : list;
    }

    const store = readLocalStore();
    return store.offers
      .filter((o) =>
        activeOnly
          ? o.isActive && (!o.expiresAt || new Date(o.expiresAt).getTime() >= Date.now())
          : true,
      )
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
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
    if (supabase) {
      const { data, error } = await supabase
        .from('offers')
        .select('*')
        .eq('code', normalized)
        .maybeSingle();
      if (error) {
        console.error('Supabase findOfferByCode error:', error.message);
        throw new Error('تعذر التحقق من كود الخصم.');
      }
      return data ? toOffer(data as Record<string, unknown>) : null;
    }
    const store = readLocalStore();
    return store.offers.find((o) => o.code.toUpperCase() === normalized) || null;
  },

  async createOffer(input: Record<string, unknown>): Promise<Offer> {
    const title = sanitizeText(input['title'], 120);
    const code = sanitizeText(input['code'], 40).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const discountType: DiscountType = input['discountType'] === 'fixed' ? 'fixed' : 'percentage';
    const discountValue = Number(input['discountValue']);
    const minOrderAmount = Math.max(0, Number(input['minOrderAmount'] ?? 0));
    const description = sanitizeText(input['description'], 400);
    const isActive = input['isActive'] === undefined ? true : Boolean(input['isActive']);
    const expiresAt = input['expiresAt'] ? sanitizeText(input['expiresAt'], 40) || null : null;

    if (!title) throw new Error('عنوان العرض مطلوب.');
    if (!code || code.length < 3) throw new Error('كود الخصم يجب أن يحتوي على 3 أحرف أو أرقام إنجليزية على الأقل.');
    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      throw new Error('قيمة الخصم يجب أن تكون أكبر من صفر.');
    }
    if (discountType === 'percentage' && discountValue > 90) {
      throw new Error('نسبة الخصم لا يمكن أن تتجاوز 90%.');
    }

    if (supabase) {
      const { data, error } = await supabase
        .from('offers')
        .insert({
          title,
          code,
          discount_type: discountType,
          discount_value: discountValue,
          min_order_amount: minOrderAmount,
          description,
          is_active: isActive,
          expires_at: expiresAt,
        })
        .select('*')
        .single();
      if (error) {
        console.error('Supabase createOffer error:', error.message);
        throw new Error('تعذر إنشاء العرض (ربما كود الخصم مستخدم مسبقاً).');
      }
      return toOffer(data as Record<string, unknown>);
    }

    const store = readLocalStore();
    if (store.offers.some((o) => o.code.toUpperCase() === code)) {
      throw new Error('كود الخصم مستخدم مسبقاً.');
    }
    const offer: Offer = {
      id: `offer-${crypto.randomUUID()}`,
      title,
      code,
      discountType,
      discountValue,
      minOrderAmount,
      description,
      isActive,
      expiresAt,
      createdAt: new Date().toISOString(),
    };
    store.offers.unshift(offer);
    writeLocalStore(store);
    return offer;
  },

  async updateOffer(id: string, input: Record<string, unknown>): Promise<Offer> {
    const updates: Record<string, unknown> = {};
    if (input['title'] !== undefined) {
      const title = sanitizeText(input['title'], 120);
      if (!title) throw new Error('عنوان العرض مطلوب.');
      updates['title'] = title;
    }
    if (input['code'] !== undefined) {
      const code = sanitizeText(input['code'], 40).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      if (!code || code.length < 3) throw new Error('كود الخصم غير صالح.');
      updates['code'] = code;
    }
    if (input['discountType'] !== undefined) {
      updates['discount_type'] = input['discountType'] === 'fixed' ? 'fixed' : 'percentage';
    }
    if (input['discountValue'] !== undefined) {
      const val = Number(input['discountValue']);
      if (!Number.isFinite(val) || val <= 0) throw new Error('قيمة الخصم غير صالحة.');
      updates['discount_value'] = val;
    }
    if (input['minOrderAmount'] !== undefined) {
      updates['min_order_amount'] = Math.max(0, Number(input['minOrderAmount']));
    }
    if (input['description'] !== undefined) {
      updates['description'] = sanitizeText(input['description'], 400);
    }
    if (input['isActive'] !== undefined) {
      updates['is_active'] = Boolean(input['isActive']);
    }
    if (input['expiresAt'] !== undefined) {
      updates['expires_at'] = input['expiresAt'] ? sanitizeText(input['expiresAt'], 40) || null : null;
    }

    if (supabase) {
      const { data, error } = await supabase
        .from('offers')
        .update(updates)
        .eq('id', id)
        .select('*')
        .single();
      if (error) {
        console.error('Supabase updateOffer error:', error.message);
        throw new Error('تعذر تحديث العرض.');
      }
      return toOffer(data as Record<string, unknown>);
    }

    const store = readLocalStore();
    const index = store.offers.findIndex((o) => o.id === id);
    if (index === -1) throw new Error('العرض غير موجود.');
    const current = store.offers[index]!;
    const updated: Offer = {
      ...current,
      title: updates['title'] !== undefined ? String(updates['title']) : current.title,
      code: updates['code'] !== undefined ? String(updates['code']) : current.code,
      discountType:
        updates['discount_type'] !== undefined
          ? (updates['discount_type'] as DiscountType)
          : current.discountType,
      discountValue:
        updates['discount_value'] !== undefined
          ? Number(updates['discount_value'])
          : current.discountValue,
      minOrderAmount:
        updates['min_order_amount'] !== undefined
          ? Number(updates['min_order_amount'])
          : current.minOrderAmount,
      description:
        updates['description'] !== undefined ? String(updates['description']) : current.description,
      isActive: updates['is_active'] !== undefined ? Boolean(updates['is_active']) : current.isActive,
      expiresAt:
        updates['expires_at'] !== undefined
          ? (updates['expires_at'] as string | null)
          : current.expiresAt,
    };
    store.offers[index] = updated;
    writeLocalStore(store);
    return updated;
  },

  async deleteOffer(id: string): Promise<void> {
    if (supabase) {
      const { error } = await supabase.from('offers').delete().eq('id', id);
      if (error) {
        console.error('Supabase deleteOffer error:', error.message);
        throw new Error('تعذر حذف العرض.');
      }
      return;
    }
    const store = readLocalStore();
    const before = store.offers.length;
    store.offers = store.offers.filter((o) => o.id !== id);
    if (store.offers.length === before) throw new Error('العرض غير موجود.');
    writeLocalStore(store);
  },

  // ---------- Orders ----------
  async createOrder(input: {
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    city?: string;
    address: string;
    notes?: string;
    offerCode?: string;
    items: Array<{ productId: string; quantity: number }>;
  }): Promise<Order> {
    const customerName = sanitizeText(input.customerName, 120);
    const customerPhone = sanitizeText(input.customerPhone, 40);
    const customerEmail = sanitizeText(input.customerEmail, 120);
    const city = sanitizeText(input.city, 80);
    const address = sanitizeText(input.address, 500);
    const notes = sanitizeText(input.notes, 500);
    const offerCode = sanitizeText(input.offerCode, 40).toUpperCase();

    if (!customerName || customerName.length < 2) {
      throw new Error('يرجى إدخال اسم الزبون الكامل.');
    }
    if (!customerPhone || customerPhone.length < 7) {
      throw new Error('يرجى إدخال رقم هاتف صحيح.');
    }
    if (!address || address.length < 5) {
      throw new Error('يرجى إدخال عنوان التوصيل بالتفصيل.');
    }
    if (!Array.isArray(input.items) || input.items.length === 0) {
      throw new Error('سلة المشتريات فارغة.');
    }

    // Deduplicate and sanitize quantities
    const qtyByProduct = new Map<string, number>();
    for (const rawItem of input.items) {
      const pid = sanitizeText(rawItem?.productId, 100);
      const qty = Math.floor(Number(rawItem?.quantity));
      if (!pid || !Number.isFinite(qty) || qty < 1 || qty > 50) {
        throw new Error('كمية المنتج غير صالحة.');
      }
      qtyByProduct.set(pid, Math.min(50, (qtyByProduct.get(pid) || 0) + qty));
    }

    const orderNumber = generateOrderNumber();
    const now = new Date().toISOString();

    if (supabase) {
      // Fetch authoritative prices & stock from Supabase
      const productIds = Array.from(qtyByProduct.keys());
      const { data: prodRows, error: prodError } = await supabase
        .from('products')
        .select('*')
        .in('id', productIds)
        .eq('is_active', true);

      if (prodError) {
        console.error('Supabase createOrder load products error:', prodError.message);
        throw new Error('تعذر التحقق من توفر المنتجات.');
      }

      const prodMap = new Map(
        (prodRows || []).map((r) => [String(r['id']), toProduct(r as Record<string, unknown>)]),
      );

      let subtotal = 0;
      const orderItemsPayload: Array<{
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
        if (!product) {
          throw new Error('أحد المنتجات المحددة لم يعد متاحاً.');
        }
        if (product.stock < qty) {
          throw new Error(`الكمية المتوفرة من عطر "${product.name}" هي ${product.stock} فقط.`);
        }
        const lineTotal = Math.round(product.price * qty * 100) / 100;
        subtotal += lineTotal;
        orderItemsPayload.push({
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

      const { data: orderRow, error: orderErr } = await supabase
        .from('orders')
        .insert({
          order_number: orderNumber,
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
        console.error('Supabase insert order error:', orderErr?.message);
        throw new Error('تعذر حفظ الطلب في قاعدة البيانات.');
      }

      const orderId = String(orderRow['id']);
      const { data: insertedItems, error: itemsErr } = await supabase
        .from('order_items')
        .insert(
          orderItemsPayload.map((item) => ({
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
        console.error('Supabase insert order items error:', itemsErr.message);
        throw new Error('تعذر حفظ تفاصيل الطلب.');
      }

      // Decrement stock for each ordered product
      for (const item of orderItemsPayload) {
        await supabase
          .from('products')
          .update({ stock: item.newStock, updated_at: now })
          .eq('id', item.product_id);
      }

      return toOrder(
        orderRow as Record<string, unknown>,
        (insertedItems || []).map((r) => toOrderItem(r as Record<string, unknown>)),
      );
    }

    // Local JSON atomic store fallback
    const store = readLocalStore();
    let subtotal = 0;
    const orderId = `ord-${crypto.randomUUID()}`;
    const orderItems: OrderItem[] = [];

    for (const [pid, qty] of qtyByProduct.entries()) {
      const product = store.products.find((p) => p.id === pid && p.isActive);
      if (!product) {
        throw new Error('أحد المنتجات المحددة لم يعد متاحاً.');
      }
      if (product.stock < qty) {
        throw new Error(`الكمية المتوفرة من عطر "${product.name}" هي ${product.stock} فقط.`);
      }
      const lineTotal = Math.round(product.price * qty * 100) / 100;
      subtotal += lineTotal;
      orderItems.push({
        id: `oi-${crypto.randomUUID()}`,
        orderId,
        productId: product.id,
        productName: product.name,
        productImage: product.imageUrl,
        volumeMl: product.volumeMl,
        unitPrice: product.price,
        quantity: qty,
        lineTotal,
      });
    }

    subtotal = Math.round(subtotal * 100) / 100;
    let discountAmount = 0;
    let appliedCode = '';
    if (offerCode) {
      const offer = store.offers.find((o) => o.code.toUpperCase() === offerCode);
      if (offer) {
        discountAmount = getOfferDiscountAmount(offer, subtotal);
        if (discountAmount > 0) appliedCode = offer.code;
      }
    }

    const afterDiscount = Math.max(0, subtotal - discountAmount);
    const shippingAmount = afterDiscount >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;
    const total = Math.round((afterDiscount + shippingAmount) * 100) / 100;

    // Decrement stock
    for (const [pid, qty] of qtyByProduct.entries()) {
      const pIdx = store.products.findIndex((p) => p.id === pid);
      if (pIdx !== -1) {
        store.products[pIdx] = {
          ...store.products[pIdx]!,
          stock: Math.max(0, store.products[pIdx]!.stock - qty),
          updatedAt: now,
        };
      }
    }

    const order: Order = {
      id: orderId,
      orderNumber,
      customerName,
      customerPhone,
      customerEmail,
      city,
      address,
      notes,
      offerCode: appliedCode,
      subtotal,
      discountAmount,
      shippingAmount,
      total,
      status: 'pending',
      items: orderItems,
      createdAt: now,
      updatedAt: now,
    };

    store.orders.unshift(order);
    writeLocalStore(store);
    return order;
  },

  async listOrders(): Promise<Order[]> {
    if (supabase) {
      const { data: orderRows, error: orderErr } = await supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false });
      if (orderErr) {
        console.error('Supabase listOrders error:', orderErr.message);
        throw new Error('تعذر تحميل الطلبات.');
      }
      const orderIds = (orderRows || []).map((o) => String(o['id']));
      let itemsByOrder = new Map<string, OrderItem[]>();
      if (orderIds.length > 0) {
        const { data: itemRows, error: itemsErr } = await supabase
          .from('order_items')
          .select('*')
          .in('order_id', orderIds);
        if (itemsErr) {
          console.error('Supabase listOrders items error:', itemsErr.message);
          throw new Error('تعذر تحميل عناصر الطلبات.');
        }
        itemsByOrder = new Map();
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
    }

    const store = readLocalStore();
    return [...store.orders].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  },

  async updateOrderStatus(id: string, status: OrderStatus): Promise<Order> {
    const valid: OrderStatus[] = [
      'pending',
      'confirmed',
      'processing',
      'shipped',
      'delivered',
      'cancelled',
    ];
    if (!valid.includes(status)) throw new Error('حالة الطلب غير صالحة.');
    const now = new Date().toISOString();

    if (supabase) {
      const { data: orderRow, error } = await supabase
        .from('orders')
        .update({ status, updated_at: now })
        .eq('id', id)
        .select('*')
        .single();
      if (error || !orderRow) {
        console.error('Supabase updateOrderStatus error:', error?.message);
        throw new Error('تعذر تحديث حالة الطلب.');
      }
      const { data: itemRows } = await supabase.from('order_items').select('*').eq('order_id', id);
      return toOrder(
        orderRow as Record<string, unknown>,
        (itemRows || []).map((r) => toOrderItem(r as Record<string, unknown>)),
      );
    }

    const store = readLocalStore();
    const idx = store.orders.findIndex((o) => o.id === id);
    if (idx === -1) throw new Error('الطلب غير موجود.');
    const updated: Order = { ...store.orders[idx]!, status, updatedAt: now };
    store.orders[idx] = updated;
    writeLocalStore(store);
    return updated;
  },

  async deleteOrder(id: string): Promise<void> {
    if (supabase) {
      const { error } = await supabase.from('orders').delete().eq('id', id);
      if (error) {
        console.error('Supabase deleteOrder error:', error.message);
        throw new Error('تعذر حذف الطلب.');
      }
      return;
    }
    const store = readLocalStore();
    const before = store.orders.length;
    store.orders = store.orders.filter((o) => o.id !== id);
    if (store.orders.length === before) throw new Error('الطلب غير موجود.');
    writeLocalStore(store);
  },

  // ---------- Contact Messages ----------
  async createContactMessage(input: {
    name: string;
    phone?: string;
    email?: string;
    subject?: string;
    message: string;
  }): Promise<ContactMessage> {
    const name = sanitizeText(input.name, 120);
    const phone = sanitizeText(input.phone, 40);
    const email = sanitizeText(input.email, 120);
    const subject = sanitizeText(input.subject, 160);
    const message = sanitizeText(input.message, 2000);

    if (!name || name.length < 2) throw new Error('يرجى إدخال الاسم.');
    if (!message || message.length < 5) throw new Error('يرجى كتابة نص الرسالة.');

    const now = new Date().toISOString();
    if (supabase) {
      const { data, error } = await supabase
        .from('contact_messages')
        .insert({ name, phone, email, subject, message, is_read: false, created_at: now })
        .select('*')
        .single();
      if (error) {
        console.error('Supabase createContactMessage error:', error.message);
        throw new Error('تعذر إرسال الرسالة.');
      }
      return toContactMessage(data as Record<string, unknown>);
    }

    const store = readLocalStore();
    const msg: ContactMessage = {
      id: `msg-${crypto.randomUUID()}`,
      name,
      phone,
      email,
      subject,
      message,
      isRead: false,
      createdAt: now,
    };
    store.contactMessages.unshift(msg);
    writeLocalStore(store);
    return msg;
  },

  async listContactMessages(): Promise<ContactMessage[]> {
    if (supabase) {
      const { data, error } = await supabase
        .from('contact_messages')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) {
        console.error('Supabase listContactMessages error:', error.message);
        throw new Error('تعذر تحميل الرسائل.');
      }
      return (data || []).map((r) => toContactMessage(r as Record<string, unknown>));
    }
    const store = readLocalStore();
    return [...store.contactMessages].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  },

  async markMessageRead(id: string, isRead: boolean): Promise<ContactMessage> {
    if (supabase) {
      const { data, error } = await supabase
        .from('contact_messages')
        .update({ is_read: isRead })
        .eq('id', id)
        .select('*')
        .single();
      if (error) {
        console.error('Supabase markMessageRead error:', error.message);
        throw new Error('تعذر تحديث حالة الرسالة.');
      }
      return toContactMessage(data as Record<string, unknown>);
    }
    const store = readLocalStore();
    const idx = store.contactMessages.findIndex((m) => m.id === id);
    if (idx === -1) throw new Error('الرسالة غير موجودة.');
    const updated: ContactMessage = { ...store.contactMessages[idx]!, isRead };
    store.contactMessages[idx] = updated;
    writeLocalStore(store);
    return updated;
  },

  async deleteContactMessage(id: string): Promise<void> {
    if (supabase) {
      const { error } = await supabase.from('contact_messages').delete().eq('id', id);
      if (error) {
        console.error('Supabase deleteContactMessage error:', error.message);
        throw new Error('تعذر حذف الرسالة.');
      }
      return;
    }
    const store = readLocalStore();
    const before = store.contactMessages.length;
    store.contactMessages = store.contactMessages.filter((m) => m.id !== id);
    if (store.contactMessages.length === before) throw new Error('الرسالة غير موجودة.');
    writeLocalStore(store);
  },

  // ---------- Admin Dashboard KPI Summary ----------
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
