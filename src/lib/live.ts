import { useEffect, useRef } from 'react';

import { supabase } from '@/lib/supabase';

type Table = 'readings' | 'alerts' | 'refuels' | 'generators';

// Calls reload() whenever the database changes for this generator,
// so screens update by themselves without pulling to refresh.
export function useLiveReload(generatorId: string | null | undefined, tables: Table[], reload: () => void) {
  const reloadRef = useRef(reload);
  reloadRef.current = reload;
  const key = tables.join(',');

  useEffect(() => {
    if (!generatorId) return;
    let channel = supabase.channel(`live-${key}-${generatorId}-${Math.random().toString(36).slice(2, 7)}`);
    for (const table of key.split(',') as Table[]) {
      channel = channel.on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table,
          filter: table === 'generators' ? `id=eq.${generatorId}` : `generator_id=eq.${generatorId}`,
        },
        () => reloadRef.current(),
      );
    }
    channel.subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [generatorId, key]);
}
