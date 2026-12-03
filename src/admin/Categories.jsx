import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Reorder, useDragControls } from 'framer-motion';
import { GripVertical, Pencil, Trash2, Plus, Check, Loader2, X, ImagePlus, CornerDownRight } from 'lucide-react';
import { api, shrinkImage } from './api';
import { useAdminCatalog } from './useAdminCatalog';
import { Banner, Button, inputClass, Spinner } from './ui';

const TABS = [
  { kind: 'category', key: 'categories', name: 'Product types', one: 'product type', hint: 'What it is: shirts, T-shirts, hoodies… Shown as the "type" filter in the shop and menus.', param: 'category' },
  { kind: 'section', key: 'sections', name: "Who it's for", one: 'section', hint: "Who it's for: Men's, Ladies', Kids… A section can have sub-sections (e.g. Kids → Kids Boys, Kids Girls).", param: 'for' },
  { kind: 'collection', key: 'collections', name: 'Collections', one: 'collection', hint: 'Seasonal or themed groups, e.g. Christmas. The first collection with products is featured on the homepage.', param: 'collection' },
];

// Admin: add, rename, reorder and delete product types, sections and collections.
export default function Categories() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.kind === params.get('tab')) || TABS[0];
  const { raw, setRaw, counts, loaded, error: loadError, reload } = useAdminCatalog();
  const [error, setError] = useState('');
  const [orderState, setOrderState] = useState('idle');
  const [deleting, setDeleting] = useState(null);

  // Latest list, updated immediately (a drag can end in the same tick as its last move).
  const latest = useRef(raw);
  if (raw && !latest.current) latest.current = raw;
  const update = (fn) => {
    const next = fn(latest.current);
    latest.current = next;
    setRaw(next);
  };
  useEffect(() => { if (raw) latest.current = raw; }, [raw]);

  if (loadError && !loaded) return <Banner>{loadError}</Banner>;
  if (!loaded) return <Spinner />;

  const list = raw[tab.key];
  const count = (id) => counts?.[tab.kind]?.[id] || 0;

  // Reorder one group of siblings (a whole list, or the sub-sections of one section).
  const reorderGroup = (reordered) =>
    update((r) => {
      const all = r[tab.key];
      const ids = new Set(reordered.map((x) => x.id));
      const slots = all.map((x, i) => (ids.has(x.id) ? i : -1)).filter((i) => i >= 0);
      const next = [...all];
      slots.forEach((slot, n) => { next[slot] = reordered[n]; });
      return { ...r, [tab.key]: next };
    });
  const saveOrder = async (parent) => {
    const ids = latest.current[tab.key].filter((x) => (x.parent || null) === (parent || null)).map((x) => x.id);
    setOrderState('saving');
    try {
      await api.reorderCatalog(tab.kind, ids);
      setOrderState('saved');
      setTimeout(() => setOrderState((s) => (s === 'saved' ? 'idle' : s)), 2000);
    } catch (e) {
      setOrderState('idle');
      setError(`Could not save the order: ${e.message}`);
    }
  };

  const add = async (item) => {
    const { item: created } = await api.addCatalogItem(tab.kind, item);
    update((r) => ({ ...r, [tab.key]: [...r[tab.key], created] }));
    return created;
  };
  const save = async (id, item) => {
    const { item: saved } = await api.updateCatalogItem(tab.kind, id, item);
    update((r) => ({ ...r, [tab.key]: r[tab.key].map((x) => (x.id === id ? saved : x)) }));
  };

  const topLevel = tab.kind === 'section' ? list.filter((x) => !x.parent) : list;
  const childrenOf = (id) => list.filter((x) => x.parent === id);

  return (
    <div className="max-w-[900px] space-y-4 md:space-y-5">
      <div>
        <h1 className="font-display text-3xl md:text-4xl text-ink">Categories</h1>
        <p className="text-muted text-[13px] md:text-[14px] mt-1">How products are grouped in the shop. Changes show in the shop within about a minute.</p>
      </div>

      <div className="flex gap-1 bg-white border border-line rounded-xl p-1 overflow-x-auto no-scrollbar" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.kind}
            role="tab"
            aria-selected={tab.kind === t.kind}
            onClick={() => setParams(t.kind === 'category' ? {} : { tab: t.kind }, { replace: true })}
            className={`flex-1 px-3 py-2 rounded-lg text-[13px] font-bold whitespace-nowrap transition-colors ${tab.kind === t.kind ? 'bg-ink text-white' : 'text-muted hover:text-ink'}`}
          >
            {t.name} <span className={`ml-1 text-[11px] ${tab.kind === t.kind ? 'text-white/60' : ''}`}>{raw[t.key].length}</span>
          </button>
        ))}
      </div>

      <p className="text-[13px] text-muted px-1">{tab.hint}</p>
      {error && <Banner onClose={() => setError('')}>{error}</Banner>}

      <AddForm key={tab.kind} tab={tab} parents={tab.kind === 'section' ? topLevel : []} onAdd={add} />

      {list.length ? (
        <>
          <div className="flex items-center justify-between text-[12px] text-muted px-1">
            <span>Drag <GripVertical className="w-3.5 h-3.5 inline -mt-0.5" /> to change the order in the shop</span>
            <span aria-live="polite" className="inline-flex items-center gap-1">
              {orderState === 'saving' && <><Loader2 className="w-3.5 h-3.5 animate-spin" />Saving…</>}
              {orderState === 'saved' && <><Check className="w-3.5 h-3.5 text-green-700" />Order saved</>}
            </span>
          </div>
          <Reorder.Group axis="y" values={topLevel} onReorder={reorderGroup} className="space-y-2">
            {topLevel.map((item) => (
              <ItemRow
                key={item.id}
                tab={tab}
                item={item}
                count={count(item.id)}
                parents={tab.kind === 'section' && !childrenOf(item.id).length ? topLevel.filter((p) => p.id !== item.id) : []}
                onSave={save}
                onDelete={() => setDeleting(item)}
                onDragEnd={() => saveOrder(null)}
              >
                {tab.kind === 'section' && childrenOf(item.id).length > 0 && (
                  <Reorder.Group axis="y" values={childrenOf(item.id)} onReorder={reorderGroup} className="space-y-1.5 mt-2 pl-4 md:pl-8">
                    {childrenOf(item.id).map((c) => (
                      <ItemRow
                        key={c.id}
                        tab={tab}
                        item={c}
                        child
                        count={count(c.id)}
                        parents={topLevel}
                        onSave={save}
                        onDelete={() => setDeleting(c)}
                        onDragEnd={() => saveOrder(item.id)}
                      />
                    ))}
                  </Reorder.Group>
                )}
              </ItemRow>
            ))}
          </Reorder.Group>
        </>
      ) : (
        <div className="bg-white border border-line rounded-xl py-12 text-center text-muted">No {tab.name.toLowerCase()} yet. Add one above.</div>
      )}

      {deleting && (
        <DeleteDialog
          tab={tab}
          item={deleting}
          count={count(deleting.id)}
          hasChildren={tab.kind === 'section' && childrenOf(deleting.id).length > 0}
          options={(tab.kind === 'section' ? raw.sections.filter((s) => !raw.sections.some((c) => c.parent === s.id)) : list).filter((x) => x.id !== deleting.id)}
          onClose={() => setDeleting(null)}
          onDone={() => { setDeleting(null); reload(); }}
        />
      )}
    </div>
  );
}

function AddForm({ tab, parents, onAdd }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [parent, setParent] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [added, setAdded] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError('');
    try {
      const item = await onAdd({ name, desc, parent: parent || null });
      setAdded(item.name);
      setName('');
      setDesc('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border-2 border-dashed border-line text-[13px] font-bold uppercase tracking-wider text-muted hover:border-ink hover:text-ink transition-colors">
        <Plus className="w-4 h-4" /> Add {tab.one}
      </button>
    );
  }
  return (
    <form onSubmit={submit} className="bg-white border-2 border-ink rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-[12px] font-bold uppercase tracking-wider text-ink">New {tab.one}</p>
        <button type="button" onClick={() => setOpen(false)} className="p-1 rounded-full hover:bg-mist" aria-label="Close"><X className="w-4 h-4" /></button>
      </div>
      {added && <Banner tone="ok" onClose={() => setAdded('')}>Added "{added}". Add another, or close.</Banner>}
      {error && <Banner onClose={() => setError('')}>{error}</Banner>}
      <div className="grid sm:grid-cols-2 gap-3">
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={`Name, e.g. ${tab.kind === 'category' ? 'Kurtas' : tab.kind === 'section' ? 'Couples' : 'Onam Collection'}`} maxLength={60} className={inputClass} aria-label="Name" />
        {parents.length > 0 ? (
          <select value={parent} onChange={(e) => setParent(e.target.value)} className={inputClass} aria-label="Where it goes">
            <option value="">Main section</option>
            {parents.map((p) => <option key={p.id} value={p.id}>Inside {p.name}</option>)}
          </select>
        ) : (
          <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Short description (optional)" maxLength={200} className={inputClass} aria-label="Description" />
        )}
      </div>
      {parents.length > 0 && <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Short description (optional)" maxLength={200} className={inputClass} aria-label="Description" />}
      <div className="flex gap-2">
        <Button type="submit" disabled={busy || !name.trim()}>{busy ? 'Adding…' : `Add ${tab.one}`}</Button>
      </div>
    </form>
  );
}

function ItemRow({ tab, item, child, count, parents, onSave, onDelete, onDragEnd, children }) {
  const controls = useDragControls();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(item);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef(null);

  const startEdit = () => { setForm(item); setError(''); setEditing(true); };
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSave(item.id, { name: form.name, desc: form.desc, parent: form.parent || null, banner: form.banner || null });
      setEditing(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const uploadBanner = async (file) => {
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const { url } = await api.upload(await shrinkImage(file, 1800));
      setForm((f) => ({ ...f, banner: url }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <Reorder.Item value={item} dragListener={false} dragControls={controls} onDragEnd={onDragEnd} className="list-none" whileDrag={{ scale: 1.01, zIndex: 20 }}>
      <div className={`bg-white border rounded-xl ${editing ? 'border-ink' : 'border-line'} ${child ? 'bg-white/80' : ''}`}>
        <div className="flex items-center gap-2 p-2.5 md:p-3">
          <button
            type="button"
            onPointerDown={(e) => { e.preventDefault(); controls.start(e); }}
            className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-mist cursor-grab active:cursor-grabbing shrink-0"
            style={{ touchAction: 'none' }}
            aria-label={`Drag to reorder ${item.name}`}
          >
            <GripVertical className="w-5 h-5" />
          </button>
          {child && <CornerDownRight className="w-4 h-4 text-muted shrink-0 -ml-1" />}
          {tab.kind === 'collection' && (
            item.banner
              ? <img src={item.banner} alt="" className="w-12 h-12 rounded-lg object-cover bg-mist shrink-0" />
              : <span className="w-12 h-12 rounded-lg bg-mist shrink-0" />
          )}
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-ink text-[15px] truncate">{item.name}</p>
            {item.desc && <p className="text-[12px] text-muted truncate">{item.desc}</p>}
          </div>
          <Link
            to={`/admin/products?${tab.param}=${encodeURIComponent(item.id)}`}
            className={`shrink-0 text-[12px] font-semibold px-2.5 py-1 rounded-full whitespace-nowrap ${count ? 'bg-mist text-ink hover:bg-line' : 'text-muted'}`}
            title="See these products"
          >
            {count} product{count === 1 ? '' : 's'}
          </Link>
          <button onClick={editing ? () => setEditing(false) : startEdit} className="p-2 rounded-full hover:bg-mist text-ink shrink-0" aria-label={editing ? 'Close editor' : `Edit ${item.name}`}>
            {editing ? <X className="w-4 h-4" /> : <Pencil className="w-4 h-4" />}
          </button>
          <button onClick={onDelete} className="p-2 rounded-full hover:bg-red-50 text-muted hover:text-danger shrink-0" aria-label={`Delete ${item.name}`}>
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        {editing && (
          <form onSubmit={submit} className="border-t border-line p-3 md:p-4 space-y-3">
            {error && <Banner onClose={() => setError('')}>{error}</Banner>}
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1">Name</span>
                <input autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={60} className={inputClass} required />
              </label>
              {tab.kind === 'section' && parents.length > 0 && (
                <label className="block">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1">Where it goes</span>
                  <select value={form.parent || ''} onChange={(e) => setForm({ ...form, parent: e.target.value || null })} className={inputClass}>
                    <option value="">Main section</option>
                    {parents.map((p) => <option key={p.id} value={p.id}>Inside {p.name}</option>)}
                  </select>
                </label>
              )}
              <label className="block sm:col-span-2">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1">{tab.kind === 'collection' ? 'Text on the homepage' : 'Short description'}</span>
                {tab.kind === 'collection' ? (
                  <textarea value={form.desc} onChange={(e) => setForm({ ...form, desc: e.target.value })} rows={3} maxLength={600} className={inputClass} />
                ) : (
                  <input value={form.desc} onChange={(e) => setForm({ ...form, desc: e.target.value })} maxLength={200} className={inputClass} />
                )}
              </label>
              {tab.kind === 'collection' && (
                <div className="sm:col-span-2">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-muted mb-1">Banner photo (homepage)</span>
                  <div className="flex items-center gap-3">
                    {form.banner ? (
                      <div className="relative">
                        <img src={form.banner} alt="" className="w-28 h-20 object-cover rounded-lg border border-line" />
                        <button type="button" onClick={() => setForm({ ...form, banner: null })} className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-white border border-line flex items-center justify-center hover:bg-red-50" aria-label="Remove banner"><X className="w-3 h-3" /></button>
                      </div>
                    ) : null}
                    <Button type="button" variant="outline" disabled={uploading} onClick={() => fileRef.current?.click()}>
                      <ImagePlus className="w-4 h-4" />{uploading ? 'Uploading…' : form.banner ? 'Change' : 'Upload'}
                    </Button>
                    <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { uploadBanner(e.target.files[0]); e.target.value = ''; }} />
                  </div>
                  {!form.banner && <p className="text-[12px] text-muted mt-1">Without one, the first product photo is used.</p>}
                </div>
              )}
            </div>
            <p className="text-[12px] text-muted">Link: /shop?{tab.param}={item.id} (stays the same when you rename)</p>
            <div className="flex gap-2">
              <Button type="submit" disabled={busy || uploading || !form.name.trim()}>{busy ? 'Saving…' : 'Save'}</Button>
              <Button type="button" variant="outline" onClick={() => setEditing(false)}>Cancel</Button>
            </div>
          </form>
        )}
      </div>
      {children}
    </Reorder.Item>
  );
}

function DeleteDialog({ tab, item, count, hasChildren, options, onClose, onDone }) {
  const needsMove = count > 0 && tab.kind !== 'collection';
  const [moveTo, setMoveTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const confirm = async () => {
    setBusy(true);
    setError('');
    try {
      await api.deleteCatalogItem(tab.kind, item.id, needsMove ? moveTo : '');
      onDone();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label={`Delete ${item.name}`}>
      <button className="absolute inset-0 bg-ink/40" aria-label="Close" onClick={onClose} />
      <div className="relative w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl p-5 space-y-4">
        <h2 className="font-display text-2xl text-ink">Delete "{item.name}"?</h2>
        {error && <Banner>{error}</Banner>}
        {hasChildren ? (
          <p className="text-[14px] text-ink">This section has sub-sections. Move or delete them first, then delete this one.</p>
        ) : needsMove ? (
          <>
            <p className="text-[14px] text-ink">
              <b>{count} product{count === 1 ? '' : 's'}</b> {count === 1 ? 'is' : 'are'} in this {tab.one}. Where should {count === 1 ? 'it' : 'they'} go?
            </p>
            <select value={moveTo} onChange={(e) => setMoveTo(e.target.value)} className={inputClass} aria-label="Move products to">
              <option value="">Choose…</option>
              {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </>
        ) : count > 0 ? (
          <p className="text-[14px] text-ink"><b>{count} product{count === 1 ? '' : 's'}</b> will leave this collection. They stay in the shop.</p>
        ) : (
          <p className="text-[14px] text-ink">No products use it. Old links to it will show all products instead.</p>
        )}
        <div className="flex gap-2 justify-end">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          {!hasChildren && (
            <Button type="button" variant="danger" onClick={confirm} disabled={busy || (needsMove && !moveTo)}>
              <Trash2 className="w-4 h-4" />{busy ? 'Deleting…' : needsMove && moveTo ? 'Move & delete' : 'Delete'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
