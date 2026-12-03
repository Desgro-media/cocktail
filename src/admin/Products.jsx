import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Reorder, useDragControls } from 'framer-motion';
import { Plus, Search, GripVertical, ChevronUp, ChevronDown, Pencil, X, Check, Loader2 } from 'lucide-react';
import { useAdminCatalog } from './useAdminCatalog';
import { api } from './api';
import { Banner, Button, Pill, chipClass, inputClass, inr, Spinner } from './ui';

const STATUS = [
  { id: 'all', name: 'All', test: () => true },
  { id: 'shown', name: 'In shop', test: (p) => p.visible },
  { id: 'hidden', name: 'Hidden', test: (p) => !p.visible },
  { id: 'out', name: 'Out of stock', test: (p) => !p.inStock },
];

// Product list. Filters work like the shop (who it's for, the Christmas collection, product type), plus status.
// Drag the handle (or use the arrows) to change the order products appear in the shop; it saves by itself.
export default function Products() {
  const [params, setParams] = useSearchParams();
  const section = params.get('for') || 'all';
  const category = params.get('category') || 'all';
  const collection = params.get('collection') || 'all';
  const status = params.get('status') || 'all';
  const [query, setQuery] = useState('');
  const [products, setProducts] = useState(null);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [orderState, setOrderState] = useState('idle'); // idle | saving | saved
  const savedOrder = useRef('');

  useEffect(() => {
    api.products().then((d) => {
      latest.current = d.products;
      setProducts(d.products);
      savedOrder.current = d.products.map((p) => p.id).join('|');
    }).catch((e) => setError(e.message));
  }, []);

  const update = (next) => {
    const merged = { for: section, category, collection, status, ...next };
    const out = {};
    for (const [k, v] of Object.entries(merged)) if (v !== 'all') out[k] = v;
    setParams(out, { replace: true });
  };

  const { catalog } = useAdminCatalog();
  const { categories: CATEGORIES, sections: SECTIONS, collections: COLLECTIONS, inSection, groupOf } = catalog;
  const group = groupOf(section);

  const inChosen = useMemo(
    () => (products || []).filter((p) => (section === 'all' || inSection(p, section)) && (collection === 'all' || p.collection === collection)),
    [products, section, collection, inSection]
  );
  const types = CATEGORIES.filter((c) => inChosen.some((p) => p.category === c.id));
  const ofType = inChosen.filter((p) => category === 'all' || p.category === category);
  const q = query.trim().toLowerCase();
  const statusTest = (STATUS.find((s) => s.id === status) || STATUS[0]).test;
  const shown = ofType.filter((p) => statusTest(p) && (!q || `${p.name} ${p.tagline} ${p.slug} ${p.badge || ''}`.toLowerCase().includes(q)));

  // Put the reordered (filtered) products back into the slots they occupy in the full list.
  // `latest` is updated right away (not on the next render), because the drag can end in the same tick as the last move.
  const latest = useRef(products);
  if (latest.current === null && products) latest.current = products;
  const applyOrder = (reordered) => {
    const all = latest.current;
    const ids = new Set(reordered.map((p) => p.id));
    const slots = all.map((p, i) => (ids.has(p.id) ? i : -1)).filter((i) => i >= 0);
    const next = [...all];
    slots.forEach((slot, n) => { next[slot] = reordered[n]; });
    latest.current = next;
    setProducts(next);
  };
  const setList = (fn) => setProducts((list) => (latest.current = fn(list)));

  const saveOrder = async () => {
    const list = latest.current;
    const key = list.map((p) => p.id).join('|');
    if (key === savedOrder.current) return;
    setOrderState('saving');
    try {
      await api.reorderProducts(list.map((p) => p.id));
      savedOrder.current = key;
      setOrderState('saved');
      setTimeout(() => setOrderState((s) => (s === 'saved' ? 'idle' : s)), 2000);
    } catch (e) {
      setOrderState('idle');
      setError(`Could not save the new order: ${e.message}`);
    }
  };

  const move = (p, dir) => {
    const i = shown.findIndex((x) => x.id === p.id);
    if (!shown[i + dir]) return;
    const next = [...shown];
    [next[i], next[i + dir]] = [next[i + dir], next[i]];
    applyOrder(next);
    saveOrder();
  };

  const patch = async (p, changes) => {
    setBusyId(p.id);
    setError('');
    setList((list) => list.map((x) => (x.id === p.id ? { ...x, ...changes } : x))); // instant feedback
    try {
      const { product } = await api.patchProduct(p.id, changes);
      setList((list) => list.map((x) => (x.id === product.id ? product : x)));
    } catch (e) {
      setList((list) => list.map((x) => (x.id === p.id ? p : x)));
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  };

  const filtered = section !== 'all' || category !== 'all' || collection !== 'all' || status !== 'all' || q;
  const clearFilters = () => { setQuery(''); setParams({}, { replace: true }); };

  return (
    <div className="max-w-[1200px] space-y-4 md:space-y-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl md:text-4xl text-ink">Products</h1>
          {products && (
            <p className="text-muted text-[13px] md:text-[14px] mt-1">
              {products.filter((p) => p.visible).length} in the shop · {products.length} in total
            </p>
          )}
        </div>
        <Link to="/admin/products/new" className="shrink-0">
          <Button variant="brand"><Plus className="w-4 h-4" /><span className="hidden sm:inline">Add product</span><span className="sm:hidden">Add</span></Button>
        </Link>
      </div>

      {/* Filters */}
      <div className="bg-white border border-line rounded-xl p-3 md:p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name" aria-label="Search products" className={`${inputClass} pl-9 pr-9 rounded-full`} />
          {query && (
            <button onClick={() => setQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full hover:bg-mist" aria-label="Clear search"><X className="w-4 h-4" /></button>
          )}
        </div>
        <Row label="Shop">
          <button onClick={() => update({ for: 'all', category: 'all', collection: 'all' })} className={chipClass(section === 'all' && collection === 'all', true)}>All</button>
          {COLLECTIONS.map((c) => (
            <button
              key={c.id}
              onClick={() => update({ collection: collection === c.id ? 'all' : c.id, category: 'all' })}
              aria-pressed={collection === c.id}
              className={`px-3.5 py-1.5 text-[11px] rounded-full font-bold uppercase tracking-wider border-2 transition-colors whitespace-nowrap shrink-0 ${
                collection === c.id ? 'bg-brand text-ink border-brand' : 'bg-white text-ink border-brand hover:bg-brand'
              }`}
            >
              {c.name.replace(' Collection', '')}
            </button>
          ))}
          {SECTIONS.map((s) => (
            <button key={s.id} onClick={() => update({ for: s.id, category: 'all' })} className={chipClass(s.children ? group?.id === s.id : section === s.id, true)}>{s.name}</button>
          ))}
        </Row>
        {group && (
          <Row label={group.name}>
            <button onClick={() => update({ for: group.id, category: 'all' })} className={chipClass(section === group.id, true)}>All {group.name}</button>
            {group.children.map((c) => (
              <button key={c.id} onClick={() => update({ for: c.id, category: 'all' })} className={chipClass(section === c.id, true)}>{c.name}</button>
            ))}
          </Row>
        )}
        {types.length > 1 && (
          <Row label="Type">
            <button onClick={() => update({ category: 'all' })} className={chipClass(category === 'all', true)}>All types</button>
            {types.map((c) => (
              <button key={c.id} onClick={() => update({ category: c.id })} className={chipClass(category === c.id, true)}>{c.name}</button>
            ))}
          </Row>
        )}
        <div className="flex gap-1 border-t border-line pt-3 overflow-x-auto no-scrollbar" role="tablist" aria-label="Status">
          {STATUS.map((s) => {
            const n = ofType.filter(s.test).length;
            return (
              <button
                key={s.id}
                role="tab"
                aria-selected={status === s.id}
                onClick={() => update({ status: s.id })}
                className={`px-3 py-1.5 rounded-lg text-[13px] font-semibold whitespace-nowrap transition-colors ${status === s.id ? 'bg-mist text-ink' : 'text-muted hover:text-ink'}`}
              >
                {s.name} <span className={`ml-1 text-[11px] px-1.5 py-0.5 rounded-full ${s.id === 'out' && n ? 'bg-red-100 text-red-900' : 'bg-line/70'}`}>{n}</span>
              </button>
            );
          })}
        </div>
      </div>

      {error && <Banner onClose={() => setError('')}>{error}</Banner>}

      {!products ? (
        !error && <Spinner />
      ) : shown.length ? (
        <>
          <div className="flex items-center justify-between text-[12px] text-muted px-1">
            <span>{shown.length} product{shown.length === 1 ? '' : 's'} · drag <GripVertical className="w-3.5 h-3.5 inline -mt-0.5" /> to change the shop order</span>
            <span aria-live="polite" className="inline-flex items-center gap-1">
              {orderState === 'saving' && <><Loader2 className="w-3.5 h-3.5 animate-spin" />Saving order…</>}
              {orderState === 'saved' && <><Check className="w-3.5 h-3.5 text-green-700" />Order saved</>}
            </span>
          </div>
          <Reorder.Group axis="y" values={shown} onReorder={applyOrder} className="bg-white border border-line rounded-xl divide-y divide-line">
            {shown.map((p, i) => (
              <ProductRow
                key={p.id}
                p={p}
                catalog={catalog}
                first={i === 0}
                last={i === shown.length - 1}
                busy={busyId === p.id}
                onMove={(dir) => move(p, dir)}
                onDragEnd={saveOrder}
                onPatch={(changes) => patch(p, changes)}
              />
            ))}
          </Reorder.Group>
        </>
      ) : (
        <div className="bg-white border border-line rounded-xl py-16 px-4 text-center text-muted">
          {filtered ? (
            <>No products match these filters. <button onClick={clearFilters} className="font-bold text-ink underline decoration-brand decoration-2 underline-offset-4">Clear filters</button></>
          ) : (
            <>
              No products yet.
              <div className="mt-4"><Link to="/admin/products/new"><Button variant="brand"><Plus className="w-4 h-4" />Add product</Button></Link></div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Row({ label, children }) {
  return (
    <div className="flex items-center gap-2 min-w-0">
      <span className="hidden sm:block w-12 shrink-0 text-[11px] font-bold uppercase tracking-wider text-muted">{label}</span>
      <div className="flex gap-2 overflow-x-auto no-scrollbar -mr-3 pr-3 sm:mr-0 sm:pr-0 min-w-0" role="group" aria-label={label}>{children}</div>
    </div>
  );
}

function ProductRow({ p, catalog, first, last, busy, onMove, onDragEnd, onPatch }) {
  const { categoryName, sectionName, collectionName } = catalog;
  const controls = useDragControls();
  const editUrl = `/admin/products/${encodeURIComponent(p.id)}`;
  const type = categoryName(p.category) || <span className="text-danger">No type</span>;
  const coll = p.collection ? (collectionName(p.collection) || p.collection).replace(' Collection', '') : null;
  // Don't repeat the badge when it just says the collection name (e.g. "Christmas" twice).
  const badge = p.badge && p.badge.toLowerCase() !== (coll || '').toLowerCase() ? p.badge : null;
  const off = p.mrp > p.price ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0;

  return (
    <Reorder.Item
      value={p}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDragEnd}
      className={`relative bg-white first:rounded-t-xl last:rounded-b-xl ${p.visible ? '' : 'bg-neutral-50'}`}
      whileDrag={{ scale: 1.01, boxShadow: '0 12px 30px rgba(0,0,0,0.15)', zIndex: 20 }}
    >
      <div className="flex items-center gap-2 md:gap-3 p-2.5 md:p-3">
        {/* Drag handle + arrows */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onPointerDown={(e) => { e.preventDefault(); controls.start(e); }}
            className="p-1.5 md:p-2 rounded-lg text-muted hover:text-ink hover:bg-mist cursor-grab active:cursor-grabbing"
            style={{ touchAction: 'none' }}
            aria-label={`Drag to reorder ${p.name}`}
            title="Drag to reorder"
          >
            <GripVertical className="w-5 h-5" />
          </button>
          <div className="hidden md:flex flex-col">
            <button onClick={() => onMove(-1)} disabled={first} className="p-0.5 text-muted hover:text-ink disabled:opacity-20" aria-label={`Move ${p.name} up`}><ChevronUp className="w-4 h-4" /></button>
            <button onClick={() => onMove(1)} disabled={last} className="p-0.5 text-muted hover:text-ink disabled:opacity-20" aria-label={`Move ${p.name} down`}><ChevronDown className="w-4 h-4" /></button>
          </div>
        </div>

        <Link to={editUrl} className="shrink-0" tabIndex={-1} draggable={false}>
          {p.images[0] ? (
            <img src={p.images[0]} alt="" draggable={false} className={`w-14 h-[70px] md:w-16 md:h-20 object-cover rounded-lg bg-mist ${p.visible ? '' : 'opacity-50 grayscale'}`} />
          ) : (
            <span className="w-14 h-[70px] md:w-16 md:h-20 rounded-lg bg-ink text-white text-[9px] font-bold flex items-center justify-center text-center p-1">NO PHOTO</span>
          )}
        </Link>

        <Link to={editUrl} draggable={false} className="flex-1 min-w-0 group">
          <span className="block font-semibold text-ink text-[14px] md:text-[15px] leading-snug line-clamp-2 md:truncate group-hover:underline decoration-brand decoration-2 underline-offset-4">{p.name}</span>
          <span className="block text-[12px] text-muted truncate">{type} · {p.for.map(sectionName).filter(Boolean).join(', ')}</span>
          <span className="flex flex-wrap items-center gap-1 mt-1">
            <span className="md:hidden text-[13px] font-bold text-ink mr-1">{inr(p.price)}</span>
            {!p.visible && <Pill className="bg-neutral-200 text-neutral-700">Hidden</Pill>}
            {!p.inStock && <Pill className="bg-red-100 text-red-900">Out of stock</Pill>}
            {coll && <Pill className="bg-brand text-ink">{coll}</Pill>}
            {badge && <Pill className="bg-mist text-ink">{badge}</Pill>}
            {!p.images.length && <Pill className="bg-amber-100 text-amber-900">Add a photo</Pill>}
          </span>
        </Link>

        <div className="hidden md:block text-right shrink-0 w-24">
          <span className="block font-bold text-ink">{inr(p.price)}</span>
          {off > 0 && <span className="block text-[12px] text-muted"><span className="line-through">{inr(p.mrp)}</span> · {off}%</span>}
        </div>

        <div className="hidden md:flex flex-col gap-1.5 shrink-0 w-36">
          <Switch checked={p.inStock} disabled={busy} onChange={(v) => onPatch({ inStock: v })} on="In stock" off="Out of stock" offTone="text-danger" />
          <Switch checked={p.visible} disabled={busy} onChange={(v) => onPatch({ visible: v })} on="Shown in shop" off="Hidden" />
        </div>

        <Link to={editUrl} className="p-2 rounded-full hover:bg-mist text-ink shrink-0" aria-label={`Edit ${p.name}`} title="Edit">
          <Pencil className="w-4 h-4" />
        </Link>
      </div>

      {/* Phone: quick switches under the product */}
      <div className="md:hidden flex gap-4 px-3 pb-2.5 pl-[3.25rem]">
        <Switch checked={p.inStock} disabled={busy} onChange={(v) => onPatch({ inStock: v })} on="In stock" off="Out of stock" offTone="text-danger" />
        <Switch checked={p.visible} disabled={busy} onChange={(v) => onPatch({ visible: v })} on="In shop" off="Hidden" />
      </div>
    </Reorder.Item>
  );
}

function Switch({ checked, onChange, on, off, offTone = 'text-muted', disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2 text-[12px] font-semibold disabled:opacity-60"
    >
      <span className={`w-8 h-[18px] rounded-full p-0.5 transition-colors shrink-0 ${checked ? 'bg-green-600' : 'bg-line'}`}>
        <span className={`block w-[14px] h-[14px] rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-[14px]' : ''}`} />
      </span>
      <span className={checked ? 'text-ink' : offTone}>{checked ? on : off}</span>
    </button>
  );
}
