import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { WalletProvider } from './lib/wallet/WalletContext';
import { Layout } from './components/layout/Layout';
import { TxProvider } from './components/tx/TxContext';
import DocsLayout from './docs/DocsLayout';
import Account from './pages/Account';
import Demo from './pages/Demo';
import Home from './pages/Home';
import LoanDetail from './pages/LoanDetail';
import Loans from './pages/Loans';
import NewLoan from './pages/NewLoan';
import NotFound from './pages/NotFound';
import Tools from './pages/Tools';

/**
 * HashRouter on purpose: the app is a static site, and hash URLs survive any static host
 * (Cloudflare Pages, GitHub Pages, IPFS, a plain file server) without rewrite rules or a base path.
 */
export default function App() {
  return (
    <HashRouter>
      <WalletProvider>
        <TxProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="loans" element={<Loans />} />
            <Route path="loan/:owner/:id" element={<LoanDetail />} />
            <Route path="new" element={<NewLoan />} />
            <Route path="account" element={<Account />} />
            <Route path="tools" element={<Tools />} />
            <Route path="docs" element={<Navigate to="/docs/overview" replace />} />
            <Route path="docs/:slug" element={<DocsLayout />} />
            <Route path="demo" element={<Demo />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
        </TxProvider>
      </WalletProvider>
    </HashRouter>
  );
}
