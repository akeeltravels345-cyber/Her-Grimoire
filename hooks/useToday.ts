import { useEffect, useMemo, useState } from 'react';
import { AppState, Platform } from 'react-native';

const keyOf = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/**
 * Today's date, kept current. A screen that stays mounted across midnight
 * (tabs do) would otherwise keep yesterday's "today": the wrong day marked,
 * the wrong week shown, and late labels a day behind. The returned Date only
 * changes identity when the local day changes, so it is safe in memo deps.
 */
export function useToday(): Date {
  const [key, setKey] = useState(() => keyOf(new Date()));
  useEffect(() => {
    const check = () => setKey(prev => { const k = keyOf(new Date()); return k === prev ? prev : k; });
    const timer = setInterval(check, 60 * 1000);
    const sub = AppState.addEventListener('change', s => { if (s === 'active') check(); });
    const onFocus = () => check();
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(timer);
      sub.remove();
      if (Platform.OS === 'web' && typeof window !== 'undefined') window.removeEventListener('focus', onFocus);
    };
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => new Date(), [key]);
}
