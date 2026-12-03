import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import WhatsAppIcon from '../components/WhatsAppIcon';
import SortMenu from '../components/SortMenu';
import { useProducts } from '../context/ProductsContext';
import { BRAND } from '../data/products';

// URL: /shop?for=<section>&category=<type>&collection=<id>   e.g. /shop?collection=christmas&for=men
export default function Shop() {
  const [params, setParams] = useSearchParams();
  const { products: PRODUCTS, catalog } = useProducts();
  const { categories: CATEGORIES, sections: SECTIONS, allSections: ALL_SECTIONS, collections: COLLECTIONS, inSection, groupOf } = catalog;
  const section = params.get('for') || 'all';
  const category = params.get('category') || 'all';
  const collection = params.get('collection') || 'all';
  const activeCollection = COLLECTIONS.find((c) => c.id === collection);
  const [sort, setSort] = useState('featured');

  const current = ALL_SECTIONS.find((s) => s.id === section);
  // The section with sub-sections we're in (e.g. Kids → Kids Boys / Kids Girls), to show its sub-filter.
  const group = groupOf(section);

  // Products in the chosen section (before the type filter), to show only types that exist there
  const inChosenSection = useMemo(
    () =>
      PRODUCTS.filter(
        (p) => (section === 'all' || inSection(p, section)) && (collection === 'all' || p.collection === collection)
      ),
    [PRODUCTS, section, collection, inSection]
  );
  const types = CATEGORIES.filter((c) => inChosenSection.some((p) => p.category === c.id));

  const products = useMemo(() => {
    let r = category === 'all' ? [...inChosenSection] : inChosenSection.filter((p) => p.category === category);
    if (sort === 'low') r.sort((a, b) => a.price - b.price);
    if (sort === 'high') r.sort((a, b) => b.price - a.price);
    return r;
  }, [inChosenSection, category, sort]);

  const update = (next) => {
    const merged = { for: section, category, collection, ...next };
    const out = {};
    if (merged.for !== 'all') out.for = merged.for;
    if (merged.category !== 'all') out.category = merged.category;
    if (merged.collection !== 'all') out.collection = merged.collection;
    setParams(out);
  };
  // Switching section resets the type filter, since that type may not exist in the new section
  const pickSection = (id) => update({ for: id, category: 'all' });
  const pickType = (id) => update({ category: id });
  const toggleCollection = (id) => update({ collection: collection === id ? 'all' : id, category: 'all' });

  const chip = (active, small) =>
    `${small ? 'px-3.5 py-1.5 text-[11px]' : 'px-4 py-2 text-[12px]'} rounded-full font-bold uppercase tracking-wider border transition-colors whitespace-nowrap shrink-0 ${
      active ? 'bg-ink text-white border-ink' : 'bg-white text-ink border-line hover:border-ink'
    }`;
  const row = 'flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 md:mx-0 md:px-0';

  return (
    <div className="bg-mist min-h-screen py-12 md:py-16">
      <div className="max-w-[1320px] mx-auto px-4 md:px-10">
        <span className="inline-block bg-brand text-ink px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.2em] mb-2">
          {activeCollection ? activeCollection.name : 'THE COLLECTION'}
        </span>
        <h1 className="font-display text-4xl md:text-6xl text-ink mb-8">
          {current ? current.name : activeCollection ? activeCollection.name : 'SHOP ALL'}
        </h1>

        <div className="space-y-3 mb-8">
          {/* Who it's for */}
          <div className={row} role="group" aria-label="Shop by section">
            <button onClick={() => pickSection('all')} className={chip(section === 'all')}>All</button>
            {COLLECTIONS.map((c) => (
              <button
                key={c.id}
                onClick={() => toggleCollection(c.id)}
                aria-pressed={collection === c.id}
                className={`px-4 py-2 text-[12px] rounded-full font-bold uppercase tracking-wider border-2 transition-colors whitespace-nowrap shrink-0 ${
                  collection === c.id ? 'bg-brand text-ink border-brand' : 'bg-white text-ink border-brand hover:bg-brand'
                }`}
              >
                {c.name.replace(' Collection', '')}
              </button>
            ))}
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                onClick={() => pickSection(s.id)}
                className={chip(s.children ? group?.id === s.id : section === s.id)}
              >
                {s.name}
              </button>
            ))}
          </div>

          {/* Kids: boys / girls */}
          {group && (
            <div className={row} role="group" aria-label={group.name}>
              <button onClick={() => pickSection(group.id)} className={chip(section === group.id, true)}>All {group.name}</button>
              {group.children.map((c) => (
                <button key={c.id} onClick={() => pickSection(c.id)} className={chip(section === c.id, true)}>
                  {c.name}
                </button>
              ))}
            </div>
          )}

          {/* Product type + sort */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-3 border-t border-line">
            {types.length > 1 ? (
              <div className={row} role="group" aria-label="Product type">
                <button onClick={() => pickType('all')} className={chip(category === 'all', true)}>All types</button>
                {types.map((c) => (
                  <button key={c.id} onClick={() => pickType(c.id)} className={chip(category === c.id, true)}>
                    {c.name}
                  </button>
                ))}
              </div>
            ) : (
              <span />
            )}
            <SortMenu
              value={sort}
              onChange={setSort}
              options={[
                { value: 'featured', label: 'Featured' },
                { value: 'low', label: 'Price: Low to High' },
                { value: 'high', label: 'Price: High to Low' },
              ]}
            />
          </div>
        </div>

        {products.length ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4">
            {products.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        ) : (
          <div className="py-20 text-center max-w-md mx-auto">
            <p className="font-display text-2xl text-ink">New designs coming soon</p>
            <p className="text-muted mt-2">
              We print to order, so we can still make {current ? `${current.name.toLowerCase()} pieces` : 'this'} for you. Send us your idea.
            </p>
            <a
              href={BRAND.whatsapp}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 mt-6 px-6 py-3 rounded-full bg-whatsapp text-white font-bold text-[13px] uppercase tracking-wider"
            >
              <WhatsAppIcon className="w-4 h-4" /> Ask on WhatsApp
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
