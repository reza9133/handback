import { Link } from 'react-router-dom';
import { Callout, ExternalLink } from '../../components/ui';
import { CONTRACT_ADDRESS, CONTRACT_SOURCE_SHA256, CONTRACT_VERSION, LINKS } from '../../lib/config';
import { DocTable } from '../primitives';

export default function Overview() {
  return (
    <>
      <p>
        <strong>Handback</strong> is a GenLayer Intelligent Contract for <em>itemized deposit escrow</em> on borrowed or rented property: a camera kit, a power tool, a bike, a short let, a borrowed instrument. An owner commits an inventory by hash and attaches a fixed deduction cap to every numbered item. A holder accepts by locking a deposit that covers all the caps. When the property comes back, the owner may claim that specific items were damaged or missing, and GenLayer validators decide <strong>only the items that stay disputed</strong>.
      </p>
      <p>
        This site is the full interface for the deployed contract. It talks to Studionet directly from your wallet; there is no server in between and no database of its own.
      </p>

      <h2>The idea in one paragraph</h2>
      <p>
        Deposit disputes are usually about prose: is a scratch &ldquo;beyond normal wear&rdquo;, was that paint chip already there? A plain smart contract cannot read prose, and a single off-chain judge can be bought. Handback asks several validators to fetch the same hash-committed documents and independently classify each disputed item as <code>damaged</code>, <code>not_damaged</code> or <code>unclear</code>. A result stands only if the validators reproduce the same decisive findings. The model is never asked about money: amounts are the caps both sides agreed to <em>before</em> the loan, and ordinary code adds them up.
      </p>

      <h2>Who does what</h2>
      <DocTable
        head={['Role', 'Who', 'What they can do']}
        rows={[
          ['Owner', 'The account that opens the loan.', 'Opens and cancels the offer, files a claim, withdraws a claim, releases the deposit early, requests review.'],
          ['Holder', 'The single account named in the offer.', 'Accepts (locking the deposit), hands back with an optional report, responds to a claim, requests review.'],
          ['Anyone', 'Any account.', 'Expires a stale offer, settles a loan once the deadline logic allows it, reads everything.'],
          ['Validators', 'GenLayer validator nodes.', 'Run the review: fetch the committed documents, classify the disputed items, and reach consensus under the Equivalence Principle.'],
        ]}
      />

      <h2>The five-minute tour</h2>
      <ol>
        <li><strong>Fund your ledger.</strong> Everything is paid from credit you deposit into the contract. <Link to="/account">Account</Link> shows and manages it.</li>
        <li><strong>Open an offer.</strong> Write the inventory, host it at a stable HTTPS URL, and commit its SHA-256 on the <Link to="/new">New offer</Link> page. Your stake is locked from credit.</li>
        <li><strong>The holder accepts.</strong> They quote the same hash back and lock the deposit. From this moment the terms are immutable.</li>
        <li><strong>Hand back, then claim or release.</strong> The holder returns the property; the owner either releases the deposit, files a claim with a hash-committed report, or stays silent.</li>
        <li><strong>Respond, review, settle.</strong> The holder may accept some claimed items immediately. Validators classify whatever is left. Anyone settles; everyone withdraws their own credit.</li>
      </ol>
      <p>
        Prefer to see it first? The <Link to="/demo">interactive demo</Link> plays a complete loan with a faithful in-browser simulation, no wallet needed.
      </p>

      <h2>Design principles</h2>
      <ul>
        <li><strong>Fixed prices, decided early.</strong> One cap per item, agreed before the loan. A holder can compute the worst case before accepting.</li>
        <li><strong>Small questions for the model.</strong> One three-way classification per disputed item, never an amount, never &ldquo;who is right&rdquo;.</li>
        <li><strong>The owner carries the burden.</strong> If nothing decisive is established, nothing is deducted for the disputed items.</li>
        <li><strong>Deterministic penalties only.</strong> A stake is forfeited only when committed bytes can be shown not to match their own hash. A model&apos;s opinion can change which disputed items are deducted, never move a stake.</li>
        <li><strong>Pull payments.</strong> Settlement only moves numbers on an internal ledger. Withdrawing zeroes your credit first and then sends one transfer.</li>
      </ul>

      <h2>What Handback is not</h2>
      <Callout tone="warn" title="Read this before relying on it">
        It is not a legal service, an insurer, or a claim that an AI can inspect a physical object. Validators judge what the committed documents establish and nothing more. The contract cannot confirm that property was physically handed over or returned, and SHA-256 proves byte identity, not truth or authorship. See <Link to="/docs/security">Security &amp; limits</Link>.
      </Callout>

      <h2>This deployment</h2>
      <DocTable
        head={['', '']}
        rows={[
          ['Network', 'GenLayer Studionet (chain id 61999)'],
          ['Contract address', <code key="a" className="break-all">{CONTRACT_ADDRESS}</code>],
          ['Contract version', `v${CONTRACT_VERSION}`],
          ['Source SHA-256', <code key="h" className="break-all">{CONTRACT_SOURCE_SHA256}</code>],
          ['Explorer', <ExternalLink key="e" href={LINKS.contractExplorer}>View on the explorer</ExternalLink>],
          ['Source code', <ExternalLink key="g" href={LINKS.github}>github.com/reza9133/handback</ExternalLink>],
          ['Verification', <>The repository reports 273 passing Direct Mode tests, a 35-mutant mutation check with no survivor, and a live Studionet run with real validators that passed 127 of 127 checks (<ExternalLink href={LINKS.liveReport}>report</ExternalLink>).</>],
        ]}
      />
      <p>
        Studionet is a development network. Treat everything here as a test deployment: use small amounts and expect the network to be reset or to behave differently from a production chain.
      </p>
    </>
  );
}
