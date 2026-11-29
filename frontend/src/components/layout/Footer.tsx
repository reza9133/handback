import { Link } from 'react-router-dom';
import { CONTRACT_ADDRESS, CONTRACT_VERSION, LINKS } from '../../lib/config';
import { Icon } from '../Icon';
import { BrandLockup } from '../Logo';
import { AddressChip } from '../ui';

export function Footer() {
  return (
    <footer className="mt-24 border-t border-line bg-paper-2/60">
      <div className="container-page grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div>
          <BrandLockup size={42} />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
            Itemized deposit escrow for borrowed and rented property. Fixed caps per item, hash-committed evidence, and validators who judge only what is disputed.
          </p>
          <div className="mt-5 flex items-center gap-2">
            <a href={LINKS.github} target="_blank" rel="noreferrer" aria-label="Handback on GitHub" className="grid h-10 w-10 place-items-center rounded-xl border border-line-strong bg-surface text-ink-2 transition hover:border-cobalt/50 hover:text-cobalt">
              <Icon name="github" size={18} />
            </a>
            <a href={LINKS.x} target="_blank" rel="noreferrer" aria-label="@amirhp771 on X" className="grid h-10 w-10 place-items-center rounded-xl border border-line-strong bg-surface text-ink-2 transition hover:border-cobalt/50 hover:text-cobalt">
              <Icon name="x" size={16} />
            </a>
          </div>
        </div>

        <div>
          <p className="eyebrow mb-4">App</p>
          <ul className="space-y-2.5 text-sm">
            <li><Link className="text-ink-2 hover:text-cobalt" to="/loans">Browse loans</Link></li>
            <li><Link className="text-ink-2 hover:text-cobalt" to="/new">Open an offer</Link></li>
            <li><Link className="text-ink-2 hover:text-cobalt" to="/account">Credit &amp; withdrawals</Link></li>
            <li><Link className="text-ink-2 hover:text-cobalt" to="/tools">Evidence tools</Link></li>
          </ul>
        </div>

        <div>
          <p className="eyebrow mb-4">Learn</p>
          <ul className="space-y-2.5 text-sm">
            <li><Link className="text-ink-2 hover:text-cobalt" to="/docs">Documentation</Link></li>
            <li><Link className="text-ink-2 hover:text-cobalt" to="/demo">Interactive demo</Link></li>
            <li><Link className="text-ink-2 hover:text-cobalt" to="/docs/reference">Contract reference</Link></li>
            <li><a className="inline-flex items-center gap-1 text-ink-2 hover:text-cobalt" href={LINKS.liveReport} target="_blank" rel="noreferrer">Live test report <Icon name="external" size={12} /></a></li>
            <li><a className="inline-flex items-center gap-1 text-ink-2 hover:text-cobalt" href={LINKS.contractExplorer} target="_blank" rel="noreferrer">Contract on explorer <Icon name="external" size={12} /></a></li>
          </ul>
        </div>

        <div>
          <p className="eyebrow mb-4">Built on</p>
          <a href={LINKS.genlayer} target="_blank" rel="noreferrer" className="inline-block" aria-label="GenLayer">
            <img src="./brand/genlayer-logo.svg" alt="GenLayer" className="h-8 w-auto" />
          </a>
          <p className="mt-3 text-sm leading-relaxed text-muted">An Intelligent Contract running on GenLayer Studionet, with Equivalence-Principle consensus over validator LLMs.</p>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="container-page flex flex-col items-start justify-between gap-3 py-5 text-xs text-muted sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-2">
            <span>Contract v{CONTRACT_VERSION}</span>
            <AddressChip address={CONTRACT_ADDRESS} />
          </div>
          <p>
            Built by <a href={LINKS.x} target="_blank" rel="noreferrer" className="font-medium text-ink-2 hover:text-cobalt">@amirhp771</a> · Studionet is a test network, GEN has no value.
          </p>
        </div>
      </div>
    </footer>
  );
}
