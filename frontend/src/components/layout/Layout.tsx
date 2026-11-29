import { Component, useEffect } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Button } from '../ui';
import { Footer } from './Footer';
import { Header } from './Header';
import { NetworkBanner, WalletModal, WalletNotice } from './WalletUI';

class RouteBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Route crashed', error, info.componentStack);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="container-page py-24">
        <div className="card card-ruled mx-auto max-w-xl p-8 text-center">
          <h1 className="text-3xl font-semibold">This page hit a problem</h1>
          <p className="mt-3 text-sm text-muted">Nothing was sent to the network. You can reload the page or go back to the start.</p>
          <pre className="mt-4 max-h-32 overflow-auto rounded-lg bg-paper-2 p-3 text-left text-xs text-bad">{this.state.error.message}</pre>
          <div className="mt-6 flex justify-center gap-3">
            <Button onClick={() => window.location.reload()}>Reload</Button>
            <Link to="/" className="btn-secondary" onClick={() => this.setState({ error: null })}>
              Home
            </Link>
          </div>
        </div>
      </div>
    );
  }
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0 });
  }, [pathname]);
  return null;
}

export function Layout() {
  const { pathname } = useLocation();
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }} className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-cobalt focus:px-4 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <ScrollToTop />
      <Header />
      <NetworkBanner />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        <RouteBoundary key={pathname}>
          <Outlet />
        </RouteBoundary>
      </main>
      <Footer />
      <WalletModal />
      <WalletNotice />
    </div>
  );
}
