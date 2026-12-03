import { useCallback, useEffect, useMemo, useState } from 'react';
import { buildCatalog } from '../data/catalog';
import { useCatalog } from '../context/ProductsContext';
import { api } from './api';

// Product types, sections and collections, fresh from the admin API (the shop's copy can be up to a minute old).
// Until it loads, the shop's copy is used so the page can render straight away.
export function useAdminCatalog() {
  const shopCatalog = useCatalog();
  const [raw, setRaw] = useState(null);
  const [counts, setCounts] = useState(null);
  const [error, setError] = useState('');

  const reload = useCallback(
    () =>
      api
        .catalog()
        .then((d) => { setRaw(d.catalog); setCounts(d.counts); setError(''); })
        .catch((e) => setError(e.message)),
    []
  );
  useEffect(() => { reload(); }, [reload]);

  const catalog = useMemo(() => (raw ? buildCatalog(raw) : shopCatalog), [raw, shopCatalog]);
  return { catalog, raw, setRaw, counts, loaded: !!raw, error, reload };
}
