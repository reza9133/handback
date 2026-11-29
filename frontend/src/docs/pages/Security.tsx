import { Link } from 'react-router-dom';
import { Callout } from '../../components/ui';
import { CONTRACT_SOURCE_SHA256, LINKS } from '../../lib/config';
import { DocTable } from '../primitives';

export default function Security() {
  return (
    <>
      <p>
        Handback is deliberately narrow, and it is honest about the edges. This page lists what the design protects against, what it cannot, and what this interface does and does not verify.
      </p>

      <h2>What the design protects against</h2>
      <DocTable
        head={['Threat', 'Mitigation']}
        rows={[
          ['The owner invents a price after the fact', 'Caps are fixed per item before the loan and never change; the model never sees an amount.'],
          ['The holder is surprised by the worst case', 'The worst case is the sum of caps, visible before accepting and always at most the deposit.'],
          ['A model hallucinates a verdict', 'Only a bounded three-way label per disputed item counts, below confidence 80 nothing is decisive, and validators must reproduce the same damaged set.'],
          ['Prompt injection inside a document', 'Quoted data is fenced and treated as untrusted; a detected instruction attempt voids (owner) or deducts (holder) the disputed items.'],
          ['Swapping a document after committing it', 'Everything is compared byte-for-byte with its SHA-256. A mismatch is final and, for the owner, forfeits the stake.'],
          ['A stranger spams reviews', 'Only the two parties can request a review, with a hard budget and a doubling cooldown.'],
          ['Re-rolling until the verdict flips', 'The first decisive consensus verdict is final.'],
          ['A claim used to hold the deposit hostage', 'A claim only delays the holder for at most the response window (7 days) plus the review window (3 days), and the holder can end the wait at once by responding and requesting review.'],
          ['A partial payout failure', 'Settlement moves ledger numbers only; no settlement step emits a transfer.'],
          ['Re-entrancy on withdrawal', 'The credit is zeroed before the single transfer is emitted.'],
        ]}
      />

      <h2>What it cannot do</h2>
      <ul>
        <li><strong>SHA-256 proves byte identity, not truth or authorship.</strong> It shows that the file validators read is the file that was committed, not that its contents are accurate or who wrote them.</li>
        <li><strong>URL admission cannot pin DNS or forbid every redirect.</strong> Use immutable hosting (a commit-pinned raw file, an IPFS gateway). A host that edits bytes after commitment costs its owner a stake.</li>
        <li><strong>Reports are text.</strong> Validators cannot see photographs. Both sides must describe condition item by item, referring to items as I1…In.</li>
        <li><strong>Physical handover is not verified.</strong> A claim can be filed for an item that was never returned; the owner&apos;s report must say so, and <code>damaged</code> includes &ldquo;did not come back&rdquo;. The contract has no way to confirm a hand-over.</li>
        <li><strong>The holder&apos;s later report cannot be answered.</strong> A report attached with the response is allowed only when none was committed before, and the owner cannot reply to it.</li>
        <li><strong>Consensus is probabilistic.</strong> Models can disagree with a fixture; a retry is allowed, and once a decisive verdict exists it is final.</li>
        <li><strong>Withdrawal delivery is not observable.</strong> Withdrawal uses <code>emit_transfer</code>; the contract cannot see whether a downstream credit reaches a recipient. Use ordinary wallet accounts and check your balance.</li>
        <li><strong>It is not legal advice, insurance or a court.</strong> A ruling is a record of what the committed documents established.</li>
      </ul>

      <Callout tone="warn" title="Studionet is a test network">
        This deployment lives on GenLayer Studionet. Its tokens have no value, its state may be reset, and its validators and models are not those of a production network. Do not rely on it for real property.
      </Callout>

      <h2>Verification status of the contract</h2>
      <ul>
        <li>Source SHA-256 <code className="break-all">{CONTRACT_SOURCE_SHA256}</code>, version 0.1.0.</li>
        <li>The repository reports 273 Direct Mode tests with no skips, a clean <code>genvm-lint</code>, and a 35-mutant mutation check with no survivor.</li>
        <li>A live end-to-end run on Studionet with real validators and a real model passed 127 of 127 checks across six loans, including a mixed claim, a steering attempt, a tampered report, an unclaimed loan, an early release and a silent holder. <a href={LINKS.liveReport} target="_blank" rel="noreferrer">Read the report</a>.</li>
      </ul>
      <p>
        These are claims by the project&apos;s repository; this interface does not re-run them. You can recompute the source hash yourself and compare it with the deployment on the <a href={LINKS.contractExplorer} target="_blank" rel="noreferrer">explorer</a>.
      </p>

      <h2>What this interface does for your safety</h2>
      <ul>
        <li><strong>No keys, no custody.</strong> It never sees a private key. Your wallet signs; the page only builds the request.</li>
        <li><strong>No backend.</strong> Reads go from your browser to the public Studionet RPC; nothing is sent to a server owned by this site. The only thing stored locally is the identifier of the wallet you last used.</li>
        <li><strong>Dry run first.</strong> Calls are simulated before the wallet opens, so rule violations are explained in plain words instead of costing a failed transaction.</li>
        <li><strong>Exact money.</strong> Amounts are parsed from decimal text into integers (BigInt) and displayed from integers. No floating-point arithmetic touches a balance.</li>
        <li><strong>Network guard.</strong> Transactions are confirmed only on Studionet; on any other chain the dialog offers to switch instead.</li>
        <li><strong>Untrusted text is text.</strong> Titles, summaries and rationales written by other users are rendered as plain text, never as markup.</li>
      </ul>

      <h2>What this interface does not verify</h2>
      <Callout tone="note">
        The interface was built against the contract&apos;s source and ABI and exercised against a mocked network. It cannot prove how a live Studionet node formats every field of a transaction receipt or fee estimate, so the transaction progress panel treats an unrecognised receipt shape cautiously and always re-reads the loan from the contract afterwards. If anything looks different on screen from the explorer, trust the explorer and the contract.
      </Callout>

      <h2>Good practice</h2>
      <ul>
        <li>Use small amounts, and short windows only for testing.</li>
        <li>Verify the contract address in the footer against the explorer link before sending anything.</li>
        <li>Host evidence immutably and check the hash round-trip before opening or claiming. See <Link to="/docs/evidence">Evidence &amp; hashing</Link>.</li>
        <li>Never put secrets, personal data or anything you would not want public in a committed document: validators fetch it from a public URL.</li>
      </ul>
    </>
  );
}
