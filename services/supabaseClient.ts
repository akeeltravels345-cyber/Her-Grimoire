import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

// Circle backend (docs/COMMUNITY-spec.md, phase 2).
// The anon key is the publishable client key; row-level security does the
// real protection server-side.
export const SUPABASE_URL = 'https://ytflldwrljslndfkzegd.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_fStKr6B-9wrH85AitSzBlw_q7wJFZv6';

export const supabaseReady = SUPABASE_ANON_KEY.length > 0;

// Expo web statically renders route modules in Node, where `window` does not
// exist; a persisting auth client would touch storage at import time and crash
// the dev server. Browsers and React Native both define `window`, so gate on it.
const canPersist = typeof window !== 'undefined';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY || 'placeholder', {
  auth: canPersist
    ? {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      }
    : {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
});
