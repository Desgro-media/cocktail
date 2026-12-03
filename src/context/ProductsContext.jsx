import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { PRODUCTS as BUILT_IN } from '../data/products';
import { DEFAULT_CATALOG, buildCatalog } from '../data/catalog';

// The shop's products, product types, sections and collections come from the database (edited in the admin
// panel at /admin) via /api/products. Until that answers we show the last list this browser saw, or the
// built-in lists in src/data/products.js, so pages never wait on the network.
// `loaded` turns true once the live list has arrived (or failed).
const ProductsContext = createContext(null);
const CACHE_KEY = 'cocktail_custom_catalog_v2';

const cached = () => {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY));
    return Array.isArray(c?.products) && c.products.length && c.catalog?.categories ? c : null;
  } catch {
    return null;
  }
};

export function ProductsProvider({ children }) {
  const [state, setState] = useState(() => {
    const c = cached();
    return { products: c?.products || BUILT_IN, rawCatalog: c?.catalog || DEFAULT_CATALOG, live: false, loaded: false };
  });

  useEffect(() => {
    let cancelled = false;
    fetch('/api/products')
      .then((r) => (r.ok && (r.headers.get('content-type') || '').includes('application/json') ? r.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (Array.isArray(data?.products)) {
          const rawCatalog = data.catalog?.categories ? data.catalog : DEFAULT_CATALOG;
          setState({ products: data.products, rawCatalog, live: true, loaded: true });
          try { localStorage.setItem(CACHE_KEY, JSON.stringify({ products: data.products, catalog: rawCatalog })); } catch { /* storage full */ }
        } else {
          setState((s) => ({ ...s, loaded: true }));
        }
      })
      .catch(() => !cancelled && setState((s) => ({ ...s, loaded: true })));
    return () => { cancelled = true; };
  }, []);

  const catalog = useMemo(() => buildCatalog(state.rawCatalog), [state.rawCatalog]);
  const value = useMemo(() => ({ products: state.products, live: state.live, loaded: state.loaded, catalog }), [state, catalog]);
  return <ProductsContext.Provider value={value}>{children}</ProductsContext.Provider>;
}

export function useProducts() {
  const ctx = useContext(ProductsContext);
  if (!ctx) throw new Error('useProducts must be used within ProductsProvider');
  return ctx;
}

// Product types, sections and collections (see src/data/catalog.js for what it contains).
export const useCatalog = () => useProducts().catalog;
