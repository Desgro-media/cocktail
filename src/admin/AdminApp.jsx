import React, { useCallback, useEffect, useState } from 'react';
import { NavLink, Route, Routes, Navigate, Link } from 'react-router-dom';
import { LayoutDashboard, Package, ShoppingBag, LogOut, ExternalLink, Lock, Tags } from 'lucide-react';
import { api, SESSION_EXPIRED } from './api';
import { Banner, Button, Field, inputClass, Spinner } from './ui';
import Dashboard from './Dashboard';
import Orders from './Orders';
import Products from './Products';
import ProductForm from './ProductForm';
import Categories from './Categories';

// Admin panel at /admin. Rendered without the shop's header and footer (see App.jsx).
export default function AdminApp() {
  const [session, setSession] = useState(null); // { configured, signedIn } | { error }

  const check = useCallback(() => {
    api.session().then(setSession).catch((e) => setSession({ error: e.message }));
  }, []);

  useEffect(() => {
    check();
    const prevTitle = document.title;
    document.title = 'Admin · Cocktail Custom Prints';
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex, nofollow';
    document.head.appendChild(robots);
    return () => {
      document.title = prevTitle;
      robots.remove();
    };
  }, [check]);

  // Any API call that comes back 401 (session expired) sends the admin to the sign-in screen.
  useEffect(() => {
    const onExpired = () => setSession({ configured: true, signedIn: false });
    window.addEventListener(SESSION_EXPIRED, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED, onExpired);
  }, []);

  if (!session) return <div className="min-h-screen bg-mist"><Spinner /></div>;
  if (session.error) return <Shell><Banner>{session.error}</Banner></Shell>;
  if (!session.configured) {
    return (
      <Shell>
        <Banner tone="info">
          The admin panel is not set up yet. In Vercel → Settings → Environment Variables add <b>ADMIN_PASSWORD</b> (at least
          8 characters, long and hard to guess), then redeploy.
        </Banner>
      </Shell>
    );
  }
  if (!session.signedIn) return <SignIn onDone={check} />;

  const signOut = async () => {
    await api.signOut().catch(() => {});
    setSession({ configured: true, signedIn: false });
  };

  return <Layout onSignOut={signOut} />;
}

function Shell({ children }) {
  return (
    <div className="min-h-screen bg-mist flex items-center justify-center p-4">
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}

function SignIn({ onDone }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.signIn(password);
      onDone();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Shell>
      <form onSubmit={submit} className="bg-white border border-line rounded-2xl p-8 space-y-5">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-full bg-brand flex items-center justify-center"><Lock className="w-5 h-5" /></span>
          <div>
            <h1 className="font-display text-2xl text-ink leading-none">Store admin</h1>
            <p className="text-[13px] text-muted mt-1">Cocktail Custom Prints</p>
          </div>
        </div>
        {error && <Banner>{error}</Banner>}
        <Field label="Password">
          <input type="password" autoFocus autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} required />
        </Field>
        <Button type="submit" disabled={busy || !password} className="w-full">{busy ? 'Signing in…' : 'Sign in'}</Button>
      </form>
    </Shell>
  );
}

const NAV = [
  { to: '/admin', end: true, label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingBag },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/categories', label: 'Categories', icon: Tags },
];

function Layout({ onSignOut }) {
  const link = ({ isActive }) =>
    `flex items-center gap-2.5 px-3 py-2 rounded-lg text-[14px] font-semibold transition-colors whitespace-nowrap ${
      isActive ? 'bg-brand text-ink' : 'text-white/75 hover:text-white hover:bg-white/10'
    }`;
  const tab = ({ isActive }) =>
    `flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold uppercase tracking-wide transition-colors ${
      isActive ? 'text-ink' : 'text-muted'
    }`;
  return (
    <div className="min-h-screen bg-mist md:flex">
      {/* Tablet & desktop: sidebar */}
      <aside className="hidden md:flex bg-ink text-white w-56 shrink-0 sticky top-0 h-screen flex-col gap-1 p-4">
        <Link to="/admin" className="font-display text-xl px-3 pt-2 pb-5">COCKTAIL<span className="block text-[11px] font-sans font-bold tracking-[0.25em] text-brand">ADMIN</span></Link>
        <nav className="flex flex-col gap-1 flex-1">
          {NAV.map(({ to, end, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={end} className={link}><Icon className="w-4 h-4" />{label}</NavLink>
          ))}
        </nav>
        <div className="flex flex-col gap-1 border-t border-white/10 pt-3">
          <a href="/" target="_blank" rel="noreferrer" className={link({})}><ExternalLink className="w-4 h-4" />View shop</a>
          <button onClick={onSignOut} className={link({})}><LogOut className="w-4 h-4" />Sign out</button>
        </div>
      </aside>

      {/* Phone: top bar */}
      <header className="md:hidden sticky top-0 z-40 bg-ink text-white flex items-center justify-between px-4 h-12">
        <Link to="/admin" className="font-display text-lg leading-none">COCKTAIL <span className="font-sans text-[10px] font-bold tracking-[0.25em] text-brand align-middle">ADMIN</span></Link>
        <div className="flex items-center gap-1">
          <a href="/" target="_blank" rel="noreferrer" className="p-2 rounded-full hover:bg-white/10" aria-label="View shop"><ExternalLink className="w-4 h-4" /></a>
          <button onClick={onSignOut} className="p-2 rounded-full hover:bg-white/10" aria-label="Sign out"><LogOut className="w-4 h-4" /></button>
        </div>
      </header>

      <main className="flex-1 min-w-0 p-3 pb-[76px] sm:p-4 sm:pb-[76px] md:p-8">
        <Routes>
          <Route index element={<Dashboard />} />
          <Route path="orders" element={<Orders />} />
          <Route path="products" element={<Products />} />
          <Route path="products/new" element={<ProductForm />} />
          <Route path="products/:id" element={<ProductForm />} />
          <Route path="categories" element={<Categories />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </main>

      {/* Phone: bottom tabs */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 h-[60px] bg-white border-t border-line flex" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }} aria-label="Admin">
        {NAV.map(({ to, end, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={end} className={tab}>
            {({ isActive }) => (
              <>
                <span className={`px-4 py-1 rounded-full ${isActive ? 'bg-brand' : ''}`}><Icon className="w-5 h-5" /></span>
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
