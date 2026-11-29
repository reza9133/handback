import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { DocTable } from '../primitives';

const FAQ: { q: string; a: React.ReactNode }[] = [
  { q: 'Who pays for the validators?', a: <>Requesting a review is a normal transaction sent from your wallet, so any network fees for it are paid by the account that sends it. The contract itself charges no fee of its own and keeps nothing from deposits.</> },
  { q: 'Can the owner just keep the whole deposit?', a: <>No. The most that can ever be deducted is the sum of the caps agreed before the loan, and each deduction needs either the holder&apos;s acceptance or a validator ruling. With no claim, the whole deposit returns to the holder.</> },
  { q: 'Can the holder just ignore a claim?', a: <>If the holder does not respond, every claimed item is disputed once the response window ends, and either party can request a review. A holder who never engages gives up the chance to attach a report and to accept items cheaply, but nothing is deducted without a decisive verdict.</> },
  { q: 'What if validators cannot read my document?', a: <>An unreachable document is retryable, not final, and is counted per side: four strikes against the owner void the disputed items; four against the holder deduct them. A document that is reachable but wrong (hash mismatch) is final. See <Link to="/docs/evidence">Evidence &amp; hashing</Link>.</> },
  { q: 'Do I need a holder report?', a: <>No. Submitting none is allowed and avoids any hosting risk. The trade-off is that your side of the story is absent from the review.</> },
  { q: 'Why can I only accept a loan if I am the named holder?', a: <>The owner picks one holder in the offer. This keeps the deposit and the caps tied to one counterparty who has seen the inventory.</> },
  { q: 'Why is there a stake?', a: <>It discourages an owner from committing an inventory or claim report that cannot be reproduced. It is returned in every case except one: when the owner&apos;s committed bytes provably do not match their hash.</> },
  { q: 'How long does a review take?', a: <>It depends on network load: expect anything from seconds to several minutes, since several validators fetch documents and run a model. After a failed attempt there is a cooldown that starts at one minute and doubles up to an hour.</> },
  { q: 'Why does a successful review transaction sometimes change nothing?', a: <>Because the contract records a failed attempt (budget, cooldown, a reason) instead of reverting. Read the claim panel after every review.</> },
  { q: 'Can a ruling be appealed?', a: <>No. The first decisive consensus verdict for a claim is final. Without a decisive verdict the disputed items are simply not deducted.</> },
  { q: 'Where do I get Studionet GEN?', a: <>This site cannot supply it. Use the funding route GenLayer documents for Studionet, then deposit some into the ledger on the <Link to="/account">Account</Link> page.</> },
  { q: 'Does the site store my data?', a: <>Only the identifier of the wallet you last connected, in your browser&apos;s local storage, so it can reconnect silently. Disconnecting clears it.</> },
  { q: 'The wallet button says wrong network. Why?', a: <>Your wallet is on a different chain. Press <strong>Switch to Studionet</strong>; see <Link to="/docs/network">Wallet &amp; network</Link>.</> },
  { q: 'Can I use it from my phone?', a: <>Yes, in a mobile wallet&apos;s built-in browser. The EIP-6963 wallet list depends on the wallet injecting itself; if none appears, open the page in the wallet app&apos;s browser.</> },
];

function Item({ q, a, open, onToggle }: { q: string; a: React.ReactNode; open: boolean; onToggle: () => void }) {
  return (
    <div className="not-prose border-b border-line">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center justify-between gap-4 py-4 text-left">
        <span className="font-display text-lg font-semibold text-ink">{q}</span>
        <Icon name="chevronDown" size={18} className={`shrink-0 text-brass transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="pb-5 pr-8 text-[15px] leading-relaxed text-ink-2">{a}</div>}
    </div>
  );
}

export default function Faq() {
  const [openIndex, setOpen] = useState<number | null>(0);
  return (
    <>
      <h2>Frequently asked questions</h2>
      <div className="my-4 border-t border-line">
        {FAQ.map((f, i) => (
          <Item key={f.q} q={f.q} a={f.a} open={openIndex === i} onToggle={() => setOpen(openIndex === i ? null : i)} />
        ))}
      </div>

      <h2>Glossary</h2>
      <DocTable
        head={['Term', 'Meaning']}
        rows={[
          ['Owner', 'The account that lends the property and opens the loan.'],
          ['Holder', 'The one account named in the offer that borrows the property and locks the deposit.'],
          ['Inventory', 'The owner\'s document listing items I1…In with their condition at handover. Committed by hash.'],
          ['Item cap', 'The fixed amount credited to the owner if that item is deducted. Set before the loan.'],
          ['Item mask', 'A number whose bit n−1 stands for item In. I2 + I5 = 18.'],
          ['Deposit', 'The amount the holder locks on acceptance; covers every cap.'],
          ['Stake', 'The amount the owner locks when opening the offer; returned unless the owner\'s evidence provably cannot be reproduced.'],
          ['Credit', 'Your spendable balance inside the contract. Funded by deposit_credit, drained by withdraw_credit.'],
          ['Claim', 'The owner\'s statement that certain items were damaged or missing, with a committed report.'],
          ['Disputed item', 'A claimed item the holder did not accept.'],
          ['Ruling', 'The recorded outcome of a dispute (ruled, owner_foul, burden_unmet, …).'],
          ['Burden of proof', 'The owner must establish damage; without a decisive finding nothing is deducted.'],
          ['Instruction attempt', 'Text in a document that tries to steer the automated reviewer.'],
          ['Equivalence Principle', 'GenLayer\'s rule for non-deterministic work: validators accept a leader\'s result only if they reproduce the points that matter.'],
          ['Intelligent Contract', 'A GenLayer contract written in Python that can read the web and call a model.'],
          ['Studionet', 'GenLayer\'s development network (chain id 61999).'],
          ['EIP-6963', 'The standard by which each browser wallet announces itself to a page.'],
          ['wei', 'The smallest unit: 10^18 wei = 1 GEN.'],
        ]}
      />
    </>
  );
}
