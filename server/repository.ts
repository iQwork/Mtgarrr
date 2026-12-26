import path from 'path';
import {
  createSupabaseRepository,
  getOfferDiscountAmount,
  probeSupabaseHealth,
  type SupabaseEnvConfig,
} from '../worker/supabase-repo.ts';

export const UPLOADS_DIR = path.resolve(process.cwd(), 'data', 'uploads');

export function readNodeSupabaseEnv(): SupabaseEnvConfig {
  return {
    SUPABASE_URL: process.env['SUPABASE_URL'],
    SUPABASE_SERVICE_ROLE_KEY: process.env['SUPABASE_SERVICE_ROLE_KEY'],
    SUPABASE_STORAGE_BUCKET: process.env['SUPABASE_STORAGE_BUCKET'],
  };
}

// Always creates a Supabase-backed repository strictly from server-side process.env.
// Throws DiagnosticError (e.g. MISSING_SUPABASE_ENV, SUPABASE_URL_CONTAINS_API_KEY)
// instead of falling back to mock/demo data.
export function getServerRepository() {
  return createSupabaseRepository(readNodeSupabaseEnv());
}

export function probeServerSupabaseHealth() {
  return probeSupabaseHealth(readNodeSupabaseEnv());
}

export { getOfferDiscountAmount };
