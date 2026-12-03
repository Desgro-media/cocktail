import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ImagePlus, Trash2, X, ExternalLink, ChevronDown, Star, Plus, Settings2 } from 'lucide-react';
import { ADULT_SIZES, KIDS_SIZES } from '../data/products';
import { useAdminCatalog } from './useAdminCatalog';
import ProductCard from '../components/ProductCard';
import { api, shrinkImage } from './api';
import { Banner, Button, chipClass, inputClass, Spinner } from './ui';

const SIZE_PRESETS = [
  { name: 'Adult S–XXL', sizes: ADULT_SIZES },
  { name: 'Kids 20–38', sizes: KIDS_SIZES },
  { name: 'Free size', sizes: ['Free Size'] },
];
const MAX_PHOTOS = 10;

const EMPTY = {
  name: '', slug: '', category: '', for: [], collection: '', tagline: '', badge: '', description: '',
  details: [], sizes: ADULT_SIZES, images: [], price: '', mrp: '', inStock: true, visible: true, reel: '',
};
const slugify = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
const toForm = (p) => ({ ...EMPTY, ...p, collection: p.collection || '', badge: p.badge || '', reel: p.reel || '', mrp: p.mrp > p.price ? p.mrp : '' });

// Remount for each product, so nothing carries over between "Add product" and editing.
export default function ProductFormRoute() {
  const { id } = useParams();
  const location = useLocation();
  return <ProductForm key={`${id || 'new'}-${location.state?.n || 0}`} id={id} />;
}

function ProductForm({ id }) {
  const isNew = !id;
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState(isNew ? EMPTY : null);
  const [original, setOriginal] = useState(isNew ? JSON.stringify(EMPTY) : null);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [detailsText, setDetailsText] = useState('');
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(location.state?.saved || '');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [newSize, setNewSize] = useState('');
  const fileRef = useRef(null);
  const { catalog, setRaw } = useAdminCatalog();
  const { categories: CATEGORIES, sectionLinks, allSections, collections: COLLECTIONS } = catalog;
  // Sections a product can go in, plus any it's already in that now have sub-sections.
  const SECTION_LINKS = [...sectionLinks, ...allSections.filter((s) => s.children && form?.for.includes(s.id))];
  // Create a type / section / collection from inside the form and select it.
  const quickAdd = async (kind, name) => {
    const { item } = await api.addCatalogItem(kind, { name });
    const key = { category: 'categories', section: 'sections', collection: 'collections' }[kind];
    setRaw((r) => (r ? { ...r, [key]: [...r[key], item] } : { ...catalog.raw, [key]: [...catalog.raw[key], item] }));
    if (kind === 'category') set({ category: item.id });
    if (kind === 'section') set({ for: [...form.for, item.id] });
    if (kind === 'collection') set({ collection: item.id });
  };
  const refs = { photos: useRef(null), name: useRef(null), price: useRef(null), category: useRef(null), for: useRef(null), sizes: useRef(null) };

  useEffect(() => {
    if (isNew) return;
    api
      .products()
      .then(({ products }) => {
        const p = products.find((x) => x.id === id);
        if (!p) return setError('This product no longer exists.');
        const f = toForm(p);
        setForm(f);
        setOriginal(JSON.stringify(f));
        setDetailsText((p.details || []).join('\n'));
      })
      .catch((e) => setError(e.message));
  }, [id, isNew]);

  const dirty = form && original && (JSON.stringify(form) !== original || detailsText !== (JSON.parse(original).details || []).join('\n'));

  // Warn before closing the tab with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (!form) return error ? <Banner>{error}</Banner> : <Spinner />;

  const set = (patch) => {
    setSaved('');
    setErrors((e) => {
      const next = { ...e };
      Object.keys(patch).forEach((k) => delete next[k === 'slug' ? 'name' : k]);
      return next;
    });
    setForm((f) => ({ ...f, ...patch }));
  };
  const toggle = (key, value) => set({ [key]: form[key].includes(value) ? form[key].filter((x) => x !== value) : [...form[key], value] });
  const onName = (name) => set(slugTouched ? { name } : { name, slug: slugify(name) });

  const addPhotos = async (files) => {
    setError('');
    const list = [...files].slice(0, MAX_PHOTOS - form.images.length - uploading);
    if (!list.length) return;
    setUploading((n) => n + list.length);
    for (const file of list) {
      try {
        const blob = await shrinkImage(file);
        const { url } = await api.upload(blob);
        setForm((f) => ({ ...f, images: [...f.images, url] }));
        setSaved('');
      } catch (e) {
        setError(e.message);
      } finally {
        setUploading((n) => n - 1);
      }
    }
  };
  const movePhoto = (i, dir) => {
    const images = [...form.images];
    [images[i], images[i + dir]] = [images[i + dir], images[i]];
    set({ images });
  };
  const makeMain = (i) => set({ images: [form.images[i], ...form.images.filter((_, n) => n !== i)] });

  const addSize = () => {
    const sizes = newSize.split(',').map((s) => s.trim()).filter((s) => s && !form.sizes.includes(s));
    if (sizes.length) set({ sizes: [...form.sizes, ...sizes] });
    setNewSize('');
  };

  const price = Number(form.price) || 0;
  const mrp = Number(form.mrp) || 0;
  const off = mrp > price && price > 0 ? Math.round(((mrp - price) / mrp) * 100) : 0;

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Give the product a name.';
    if (!Number.isInteger(price) || price < 1) e.price = 'Enter the price in whole rupees.';
    if (form.mrp !== '' && mrp < price) e.mrp = 'MRP should be higher than the price (or leave it empty).';
    if (!form.category) e.category = 'Choose a product type.';
    if (!form.for.length) e.for = 'Choose at least one.';
    if (!form.sizes.length) e.sizes = 'Add at least one size.';
    return e;
  };

  const payload = () => ({
    ...form,
    details: detailsText.split('\n').map((s) => s.trim()).filter(Boolean),
    price: form.price === '' ? '' : Number(form.price),
    mrp: form.mrp === '' ? '' : Number(form.mrp),
  });

  const save = async (andNew = false) => {
    setError('');
    setSaved('');
    const e = validate();
    setErrors(e);
    const first = ['name', 'price', 'mrp', 'category', 'for', 'sizes'].find((k) => e[k]);
    if (first) {
      (refs[first] || refs.price).current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setBusy(true);
    try {
      if (isNew) {
        const { product } = await api.createProduct(payload());
        const msg = `${product.name} added${product.visible ? '. It shows in the shop within about a minute.' : ' (hidden from the shop).'}`;
        setOriginal(JSON.stringify(form)); // not dirty any more
        if (andNew) navigate('/admin/products/new', { replace: true, state: { saved: msg, n: Date.now() } });
        else navigate(`/admin/products/${encodeURIComponent(product.id)}`, { replace: true, state: { saved: msg } });
        window.scrollTo({ top: 0 });
        return;
      }
      const { product } = await api.updateProduct(id, payload());
      const f = toForm(product);
      setForm(f);
      setOriginal(JSON.stringify(f));
      setDetailsText((product.details || []).join('\n'));
      setSaved('Saved. Changes show in the shop within about a minute.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err.message);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete "${form.name}"? This cannot be undone. To take it off the shop for now, switch off "Show in shop" instead.`)) return;
    setBusy(true);
    try {
      await api.deleteProduct(id);
      navigate('/admin/products', { replace: true });
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  const preview = { ...payload(), id: form.slug || 'preview', price, mrp: mrp || price, name: form.name || 'Product name' };
  const saveLabel = busy ? 'Saving…' : uploading ? 'Uploading photos…' : isNew ? 'Add product' : 'Save changes';
  const canSave = !busy && !uploading && (isNew || dirty);
  const optionalFilled = [form.tagline, form.badge, form.reel, detailsText].filter((x) => String(x).trim()).length;

  return (
    <form onSubmit={(e) => { e.preventDefault(); save(); }} className="max-w-[1200px] pb-24 lg:pb-0" noValidate>
      <Link to="/admin/products" className="inline-flex items-center gap-1 text-[13px] font-bold text-muted hover:text-ink mb-2">
        <ArrowLeft className="w-4 h-4" /> Products
      </Link>
      <div className="flex items-start justify-between gap-3 mb-4">
        <h1 className="font-display text-3xl md:text-4xl text-ink leading-tight min-w-0 break-words">{isNew ? 'Add product' : form.name || 'Edit product'}</h1>
        {!isNew && form.visible && (
          <a href={`/product/${form.slug}`} target="_blank" rel="noreferrer" className="shrink-0">
            <Button type="button" variant="outline"><ExternalLink className="w-4 h-4" /><span className="hidden sm:inline">View in shop</span></Button>
          </a>
        )}
      </div>

      <div className="space-y-3 mb-4">
        {error && <Banner onClose={() => setError('')}>{error}</Banner>}
        {saved && <Banner tone="ok" onClose={() => setSaved('')}>{saved}</Banner>}
      </div>

      <div className="grid lg:grid-cols-[1fr_300px] gap-4 lg:gap-5 items-start">
        <div className="space-y-4">
          {/* 1. Photos */}
          <Section n={1} title="Photos" hint="Drag photos here or tap to choose. The first one is the main photo." innerRef={refs.photos}>
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => { e.preventDefault(); setDragOver(false); addPhotos(e.dataTransfer.files); }}
              className={`grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5 rounded-xl transition-colors ${dragOver ? 'bg-brand/20 ring-2 ring-brand p-2' : ''}`}
            >
              {form.images.map((src, i) => (
                <div key={src} className="relative group aspect-[4/5] rounded-lg overflow-hidden bg-mist border border-line">
                  <img src={src} alt={`Photo ${i + 1}`} className="w-full h-full object-cover" />
                  {i === 0 ? (
                    <span className="absolute top-1.5 left-1.5 bg-brand text-ink text-[10px] font-bold px-1.5 py-0.5 rounded uppercase">Main</span>
                  ) : (
                    <button type="button" onClick={() => makeMain(i)} className="absolute top-1.5 left-1.5 bg-white/90 text-ink text-[10px] font-bold px-1.5 py-0.5 rounded uppercase inline-flex items-center gap-1 hover:bg-brand">
                      <Star className="w-3 h-3" />Main
                    </button>
                  )}
                  <IconBtn label="Remove photo" onClick={() => set({ images: form.images.filter((x) => x !== src) })} className="absolute top-1.5 right-1.5"><X className="w-3.5 h-3.5" /></IconBtn>
                  <div className="absolute inset-x-0 bottom-0 flex justify-between p-1.5 bg-gradient-to-t from-black/50 to-transparent">
                    {i > 0 ? <IconBtn label="Move left" onClick={() => movePhoto(i, -1)}><ArrowLeft className="w-3.5 h-3.5" /></IconBtn> : <span />}
                    {i < form.images.length - 1 && <IconBtn label="Move right" onClick={() => movePhoto(i, 1)}><ArrowRight className="w-3.5 h-3.5" /></IconBtn>}
                  </div>
                </div>
              ))}
              {Array.from({ length: uploading }).map((_, i) => (
                <div key={`u${i}`} className="aspect-[4/5] rounded-lg bg-mist border border-line flex items-center justify-center text-[12px] text-muted animate-pulse">Uploading…</div>
              ))}
              {form.images.length + uploading < MAX_PHOTOS && (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className={`aspect-[4/5] rounded-lg border-2 border-dashed flex flex-col items-center justify-center gap-1.5 transition-colors ${
                    form.images.length ? 'border-line text-muted hover:border-ink hover:text-ink' : 'border-ink/40 text-ink bg-mist hover:border-ink'
                  }`}
                >
                  <ImagePlus className="w-6 h-6" />
                  <span className="text-[11px] font-bold uppercase text-center px-1">{form.images.length ? 'Add more' : 'Add photos'}</span>
                </button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { addPhotos(e.target.files); e.target.value = ''; }} />
            {!form.images.length && !uploading && <p className="text-[12px] text-muted mt-2">You can save without photos; the shop shows a branded tile until you add one.</p>}
          </Section>

          {/* 2. Basics */}
          <Section n={2} title="Name & price">
            <div className="grid grid-cols-2 gap-3 md:gap-4">
              <F label="Product name" required error={errors.name} className="col-span-2" innerRef={refs.name}>
                <input value={form.name} onChange={(e) => onName(e.target.value)} className={inputClass} maxLength={120} placeholder="e.g. TEMPLE THEMED SHIRT" />
              </F>
              <F label="Price (₹)" required error={errors.price} innerRef={refs.price}>
                <input type="number" inputMode="numeric" min={1} step={1} value={form.price} onChange={(e) => set({ price: e.target.value })} className={inputClass} placeholder="799" />
              </F>
              <F label="MRP (₹)" error={errors.mrp} hint={off ? <span className="text-green-700 font-semibold">Shows {off}% off</span> : 'Optional, shown crossed out'}>
                <input type="number" inputMode="numeric" min={1} step={1} value={form.mrp} onChange={(e) => set({ mrp: e.target.value })} className={inputClass} placeholder="999" />
              </F>
              <F label="Description" className="col-span-2" hint="Shown on the product page.">
                <textarea value={form.description} onChange={(e) => set({ description: e.target.value })} rows={3} className={inputClass} maxLength={3000} placeholder="What is it, what can be customised, fabric…" />
              </F>
            </div>
          </Section>

          {/* 3. Category */}
          <Section n={3} title="Category" action={<Link to="/admin/categories" className="inline-flex items-center gap-1 text-[12px] font-bold text-muted hover:text-ink"><Settings2 className="w-3.5 h-3.5" />Manage</Link>}>
            <div className="space-y-4">
              <Choice label="Product type" required error={errors.category} innerRef={refs.category}>
                {CATEGORIES.map((c) => (
                  <button type="button" key={c.id} onClick={() => set({ category: c.id })} aria-pressed={form.category === c.id} className={chipClass(form.category === c.id, true)}>{c.name}</button>
                ))}
                <QuickAdd label="type" onAdd={(name) => quickAdd('category', name)} />
              </Choice>
              <Choice label="Who it's for" hint="pick all that apply" required error={errors.for} innerRef={refs.for}>
                {SECTION_LINKS.map((s) => (
                  <button type="button" key={s.id} onClick={() => toggle('for', s.id)} aria-pressed={form.for.includes(s.id)} className={chipClass(form.for.includes(s.id), true)}>{s.name}</button>
                ))}
                <QuickAdd label="section" onAdd={(name) => quickAdd('section', name)} />
              </Choice>
              <Choice label="Collection">
                <button type="button" onClick={() => set({ collection: '' })} aria-pressed={!form.collection} className={chipClass(!form.collection, true)}>None</button>
                {COLLECTIONS.map((c) => (
                  <button type="button" key={c.id} onClick={() => set({ collection: c.id })} aria-pressed={form.collection === c.id} className={chipClass(form.collection === c.id, true)}>{c.name}</button>
                ))}
                <QuickAdd label="collection" onAdd={(name) => quickAdd('collection', name)} />
              </Choice>
            </div>
          </Section>

          {/* 4. Sizes & stock */}
          <Section n={4} title="Sizes & stock" innerRef={refs.sizes}>
            <div className="flex flex-wrap gap-2">
              {SIZE_PRESETS.map((p) => {
                const active = p.sizes.length === form.sizes.length && p.sizes.every((s) => form.sizes.includes(s));
                return <button type="button" key={p.name} onClick={() => set({ sizes: p.sizes })} aria-pressed={active} className={chipClass(active, true)}>{p.name}</button>;
              })}
            </div>
            <div className="flex flex-wrap gap-1.5 mt-3">
              {form.sizes.map((s) => (
                <span key={s} className="inline-flex items-center gap-1 pl-3 pr-1 py-1 rounded-full bg-mist border border-line text-ink text-[12px] font-bold">
                  {s}
                  <button type="button" onClick={() => toggle('sizes', s)} className="p-0.5 rounded-full hover:bg-line" aria-label={`Remove size ${s}`}><X className="w-3 h-3" /></button>
                </span>
              ))}
              <span className="inline-flex gap-1">
                <input
                  value={newSize}
                  onChange={(e) => setNewSize(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSize(); } }}
                  onBlur={addSize}
                  placeholder="+ size"
                  aria-label="Add a size (comma separated)"
                  maxLength={60}
                  className="w-24 bg-white border border-dashed border-line rounded-full px-3 py-1 text-[12px] focus:outline-none focus:border-ink"
                />
              </span>
            </div>
            {errors.sizes && <p className="text-[12px] text-danger mt-2">{errors.sizes}</p>}
            <div className="grid sm:grid-cols-2 gap-3 mt-5 pt-4 border-t border-line">
              <Toggle checked={form.inStock} onChange={(v) => set({ inStock: v })} label="In stock" hint="When off, shown in the shop but can't be bought." />
              <Toggle checked={form.visible} onChange={(v) => set({ visible: v })} label="Show in shop" hint="When off, hidden from customers." />
            </div>
          </Section>

          {/* 5. Optional extras */}
          <details className="group bg-white border border-line rounded-xl" open={!isNew && optionalFilled > 0}>
            <summary className="flex items-center justify-between gap-3 p-4 md:p-5 cursor-pointer list-none">
              <span>
                <span className="text-[12px] font-bold uppercase tracking-wider text-muted">More details <span className="normal-case font-normal tracking-normal">· optional</span></span>
                <span className="block text-[13px] text-muted mt-0.5">Tagline, highlights, badge, web address, Instagram reel</span>
              </span>
              <ChevronDown className="w-5 h-5 text-muted transition-transform group-open:rotate-180 shrink-0" />
            </summary>
            <div className="grid sm:grid-cols-2 gap-3 md:gap-4 px-4 md:px-5 pb-5">
              <F label="Short tagline" className="sm:col-span-2" hint="One line under the name on the product card.">
                <input value={form.tagline} onChange={(e) => set({ tagline: e.target.value })} className={inputClass} maxLength={160} placeholder="e.g. Your temple, printed your way" />
              </F>
              <F label="Highlights" className="sm:col-span-2" hint="One per line, shown as a checklist on the product page.">
                <textarea value={detailsText} onChange={(e) => { setDetailsText(e.target.value); setSaved(''); }} rows={3} className={inputClass} placeholder={'Front and back print options\nDM / WhatsApp us with your design'} />
              </F>
              <F label="Badge" hint="e.g. Bestseller, New, Combo">
                <input value={form.badge} onChange={(e) => set({ badge: e.target.value })} className={inputClass} maxLength={30} />
              </F>
              <F label="Instagram reel" hint="Paste the reel link or its code">
                <input value={form.reel} onChange={(e) => set({ reel: e.target.value.trim().replace(/^.*\/reels?\/([^/?#]+).*$/, '$1') })} className={inputClass} maxLength={200} />
              </F>
              <F label="Web address" className="sm:col-span-2" hint={`${window.location.host}/product/${form.slug || 'your-product'}`}>
                <input value={form.slug} onChange={(e) => { setSlugTouched(true); set({ slug: slugify(e.target.value) }); }} className={inputClass} maxLength={80} />
              </F>
            </div>
          </details>

          {!isNew && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-line rounded-xl p-4 md:p-5">
              <div>
                <p className="font-semibold text-ink">Delete product</p>
                <p className="text-[13px] text-muted">Past orders keep their details. To take it off the shop for now, switch off "Show in shop".</p>
              </div>
              <Button type="button" variant="danger" onClick={remove} disabled={busy} className="shrink-0"><Trash2 className="w-4 h-4" />Delete</Button>
            </div>
          )}
        </div>

        {/* Desktop: preview + save */}
        <aside className="hidden lg:block space-y-3 lg:sticky lg:top-8">
          <p className="text-[12px] font-bold uppercase tracking-wider text-muted">Preview</p>
          <div className="pointer-events-none max-w-[260px]"><ProductCard product={preview} /></div>
          <Button type="submit" disabled={!canSave} className="w-full">{saveLabel}</Button>
          {isNew && <Button type="button" variant="outline" disabled={!canSave} onClick={() => save(true)} className="w-full">Add & start another</Button>}
          {!isNew && !dirty && !busy && <p className="text-[12px] text-muted text-center">All changes saved</p>}
        </aside>
      </div>

      {/* Phone/tablet: save bar fixed at the bottom */}
      <div className="lg:hidden fixed bottom-[60px] md:bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-line p-3 flex gap-2">
        {isNew && <Button type="button" variant="outline" disabled={!canSave} onClick={() => save(true)} className="flex-1">Add & another</Button>}
        <Button type="submit" disabled={!canSave} className="flex-1">{!isNew && !dirty && !busy ? 'Saved' : saveLabel}</Button>
      </div>
    </form>
  );
}

const Section = ({ n, title, hint, action, children, innerRef }) => (
  <section ref={innerRef} className="bg-white border border-line rounded-xl p-4 md:p-5 scroll-mt-4">
    <div className="flex items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider text-ink">
        <span className="w-5 h-5 rounded-full bg-ink text-white text-[11px] flex items-center justify-center">{n}</span>
        {title}
      </h2>
      {action}
    </div>
    {hint && <p className="text-[13px] text-muted mt-1">{hint}</p>}
    <div className="mt-4">{children}</div>
  </section>
);

function F({ label, required, hint, error, children, className = '', innerRef }) {
  return (
    <label ref={innerRef} className={`block min-w-0 ${className}`}>
      <span className="block text-[12px] font-bold uppercase tracking-wider text-ink mb-1.5">{label}{required && <span className="text-danger"> *</span>}</span>
      <span className={error ? '[&>*]:border-danger block' : 'block'}>{children}</span>
      {error ? <span className="block text-[12px] text-danger mt-1">{error}</span> : hint && <span className="block text-[12px] text-muted mt-1">{hint}</span>}
    </label>
  );
}

const Choice = ({ label, hint, required, error, children, innerRef }) => (
  <div ref={innerRef}>
    <span className="block text-[12px] font-bold uppercase tracking-wider text-ink mb-1.5">
      {label}{required && <span className="text-danger"> *</span>}
      {hint && <span className="normal-case font-normal tracking-normal text-muted"> · {hint}</span>}
    </span>
    <div className="flex flex-wrap gap-2">{children}</div>
    {error && <p className="text-[12px] text-danger mt-1.5">{error}</p>}
  </div>
);

const IconBtn = ({ label, children, className = '', ...props }) => (
  <button type="button" aria-label={label} title={label} {...props} className={`w-7 h-7 rounded-full bg-white/95 text-ink flex items-center justify-center hover:bg-brand shadow-sm ${className}`}>{children}</button>
);

const Toggle = ({ checked, onChange, label, hint }) => (
  <label className="flex items-start gap-3 cursor-pointer rounded-lg border border-line p-3 hover:border-ink transition-colors">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
    <span className={`mt-0.5 w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 peer-focus-visible:ring-2 peer-focus-visible:ring-brand ${checked ? 'bg-green-600' : 'bg-line'}`}>
      <span className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-4' : ''}`} />
    </span>
    <span>
      <span className="block text-[14px] font-semibold text-ink">{label}</span>
      <span className="block text-[12px] text-muted">{hint}</span>
    </span>
  </label>
);

// "+ New" chip that turns into a small input; Enter adds it.
function QuickAdd({ label, onAdd }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      await onAdd(name.trim());
      setName('');
      setOpen(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="px-3 py-1.5 rounded-full border border-dashed border-line text-[11px] font-bold uppercase tracking-wider text-muted hover:border-ink hover:text-ink inline-flex items-center gap-1">
        <Plus className="w-3 h-3" />New {label}
      </button>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); submit(); }
          if (e.key === 'Escape') { e.preventDefault(); setOpen(false); }
        }}
        placeholder={`New ${label} name`}
        maxLength={60}
        aria-label={`New ${label} name`}
        className="w-40 bg-white border border-ink rounded-full px-3 py-1 text-[12px] focus:outline-none"
      />
      <button type="button" onClick={submit} disabled={busy || !name.trim()} className="px-3 py-1.5 rounded-full bg-ink text-white text-[11px] font-bold uppercase disabled:opacity-50">{busy ? '…' : 'Add'}</button>
      <button type="button" onClick={() => setOpen(false)} className="p-1 rounded-full hover:bg-mist" aria-label="Cancel"><X className="w-3.5 h-3.5" /></button>
      {error && <span className="basis-full text-[12px] text-danger">{error}</span>}
    </span>
  );
}
