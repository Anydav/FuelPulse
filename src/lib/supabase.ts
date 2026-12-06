import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

// The publishable key is designed to live inside the app. It can only do what
// the privacy rules in the database allow, and never anything else.
const SUPABASE_URL = 'https://xjopwcbadajquhwxeonc.supabase.co';
const SUPABASE_KEY = 'sb_publishable_DfhuCW__LjzH_bZdHaEVAw_fIbLflYY';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    storage: AsyncStorage, // keeps the login on the phone between app opens
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Only refresh the login token while the app is on screen.
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
