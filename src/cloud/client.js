import { tr } from "../i18n.js";
import { createClient } from '../../vendor/supabase.js';
import { cloudConfig } from './config.js';
export function makeClient() {
  if (!cloudConfig.url || !cloudConfig.publishableKey) return null;
  if (cloudConfig.publishableKey.startsWith('sb_secret_')) throw new Error(tr("cloud.client.secret"));
  if (cloudConfig.publishableKey.startsWith('ey')) {
    try { if (JSON.parse(atob(cloudConfig.publishableKey.split('.')[1])).role === 'service_role') throw new Error(tr("cloud.client.role")); }
    catch (e) { throw new Error(tr("cloud.client.key")); }
  }
  return createClient(cloudConfig.url, cloudConfig.publishableKey, { auth: {
    persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce',
    storageKey: 'upa-auth-session'
  } });
}
