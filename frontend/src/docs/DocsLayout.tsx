import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { PageHeader } from '../components/ui';
import { DOC_PAGES } from './registry';
import NotFound from '../pages/NotFound';

const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');

interface TocItem {
  id: string;
  text: string;
  level: 2 | 3;
}

function useToc(slug: string) {
  const ref = useRef<HTMLElement>(null);
  const [items, setItems] = useState<TocItem[]>([]);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const out: TocItem[] = [];
    const used = new Set<string>();
    root.querySelectorAll<HTMLHeadingElement>('h2, h3').forEach((h) => {
      let id = h.id || slugify(h.textContent ?? '');
      while (used.has(id)) id += '-2';
      used.add(id);
      h.id = id;
      out.push({ id, text: h.textContent ?? '', level: h.tagName === 'H2' ? 2 : 3 });
    });
    setItems(out);
  }, [slug]);
  return { ref, items };
}

export default function DocsLayout() {
  const { slug } = useParams();
  const index = DOC_PAGES.findIndex((p) => p.slug === slug);
  const page = DOC_PAGES[index];
  const { ref, items } = useToc(slug ?? '');
  const [menu, setMenu] = useState(false);

  if (!slug) return <Navigate to="/docs/overview" replace />;
  if (!page) return <NotFound />;

  const prev = DOC_PAGES[index - 1];
  const next = DOC_PAGES[index + 1];
  const groups = ['Start here', 'Concepts', 'Reference'] as const;
  const Content = page.Component;

  // Hash routing owns location.hash, so in-page navigation scrolls instead of changing the URL.
  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const nav = (
    <nav aria-label="Documentation" className="space-y-6">
      {groups.map((g) => (
        <div key={g}>
          <p className="eyebrow mb-2">{g}</p>
          <ul className="space-y-0.5 border-l border-line">
            {DOC_PAGES.filter((p) => p.group === g).map((p) => (
              <li key={p.slug}>
                <Link
                  to={`/docs/${p.slug}`}
                  onClick={() => setMenu(false)}
                  className={`-ml-px block border-l-2 py-1.5 pl-4 text-[14px] transition ${p.slug === slug ? 'border-cobalt font-semibold text-cobalt' : 'border-transparent text-ink-2 hover:border-line-strong hover:text-ink'}`}
                >
                  {p.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <>
      <PageHeader eyebrow={`Documentation · ${page.group}`} title={page.title} lead={page.summary} />
      <div className="container-page grid gap-10 py-10 lg:grid-cols-[230px_minmax(0,1fr)] xl:grid-cols-[230px_minmax(0,1fr)_200px]">
        <aside className="lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto">
          <button
            type="button"
            className="btn-secondary mb-2 w-full justify-between lg:hidden"
            onClick={() => setMenu((v) => !v)}
            aria-expanded={menu}
          >
            <span className="inline-flex items-center gap-2"><Icon name="book" size={16} /> All documentation pages</span>
            <Icon name="chevronDown" size={16} />
          </button>
          <div className={`${menu ? 'block' : 'hidden'} rounded-xl border border-line bg-surface p-4 lg:block lg:border-0 lg:bg-transparent lg:p-0`}>{nav}</div>
        </aside>

        <div className="min-w-0">
          <article ref={ref} key={slug} className="prose-doc max-w-3xl" data-testid="doc-article">
            <Content />
          </article>
          <div className="mt-14 grid max-w-3xl gap-3 border-t border-line pt-6 sm:grid-cols-2">
            {prev ? (
              <Link to={`/docs/${prev.slug}`} className="card card-pad group !p-4 transition hover:border-cobalt/40">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">Previous</p>
                <p className="mt-1 flex items-center gap-2 font-display text-lg font-semibold group-hover:text-cobalt"><Icon name="arrowLeft" size={16} /> {prev.title}</p>
              </Link>
            ) : <span />}
            {next && (
              <Link to={`/docs/${next.slug}`} className="card card-pad group !p-4 text-right transition hover:border-cobalt/40">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">Next</p>
                <p className="mt-1 flex items-center justify-end gap-2 font-display text-lg font-semibold group-hover:text-cobalt">{next.title} <Icon name="arrowRight" size={16} /></p>
              </Link>
            )}
          </div>
        </div>

        <aside className="hidden xl:sticky xl:top-24 xl:block xl:self-start">
          {items.length > 0 && (
            <>
              <p className="eyebrow mb-3">On this page</p>
              <ul className="space-y-1.5 text-[13px]">
                {items.map((t) => (
                  <li key={t.id} className={t.level === 3 ? 'pl-3' : ''}>
                    <button type="button" onClick={() => jump(t.id)} className="text-left text-muted transition hover:text-cobalt">
                      {t.text}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </aside>
      </div>
    </>
  );
}
