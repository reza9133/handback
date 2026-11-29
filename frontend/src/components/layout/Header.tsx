import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Icon } from '../Icon';
import { BrandLockup } from '../Logo';
import { WalletButton } from './WalletUI';

export const NAV = [
  { to: '/', label: 'Home', end: true },
  { to: '/loans', label: 'Loans' },
  { to: '/new', label: 'New offer' },
  { to: '/account', label: 'Account' },
  { to: '/tools', label: 'Tools' },
  { to: '/docs', label: 'Docs' },
  { to: '/demo', label: 'Demo' },
];

export function Header() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={`sticky top-0 z-50 transition ${scrolled ? 'border-b border-line bg-paper/90 backdrop-blur-md' : 'bg-transparent'}`}>
      <div className="container-page flex h-[68px] items-center justify-between gap-4">
        <Link to="/" aria-label="Handback home" className="shrink-0">
          <BrandLockup size={38} />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `relative rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'text-cobalt' : 'text-ink-2 hover:text-ink'}`
              }
            >
              {({ isActive }) => (
                <>
                  {item.label}
                  {isActive && <span className="absolute inset-x-3 -bottom-0.5 h-[2px] rounded-full bg-brass" />}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <WalletButton />
          <button
            type="button"
            className="grid h-10 w-10 place-items-center rounded-xl border border-line-strong bg-surface lg:hidden"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            <Icon name={open ? 'close' : 'menu'} size={18} />
          </button>
        </div>
      </div>
      {open && (
        <nav aria-label="Mobile" className="border-t border-line bg-paper lg:hidden">
          <div className="container-page grid gap-1 py-3">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `rounded-lg px-3 py-2.5 text-[15px] font-medium ${isActive ? 'bg-cobalt-50 text-cobalt' : 'text-ink-2 hover:bg-paper-2'}`}
              >
                {item.label}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
