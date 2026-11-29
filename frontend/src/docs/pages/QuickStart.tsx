import { Link } from 'react-router-dom';
import { Callout } from '../../components/ui';
import { DocTable, StepList } from '../primitives';

export default function QuickStart() {
  return (
    <>
      <p>
        This walkthrough runs a complete loan on Studionet with two accounts: an <strong>owner</strong> and a <strong>holder</strong>. Use two wallet accounts (or two browsers); the whole thing takes about ten minutes when you choose the &ldquo;Quick test&rdquo; timing preset.
      </p>
      <Callout tone="tip" title="Want to rehearse first?">
        The <Link to="/demo">demo</Link> plays this exact story in a safe in-browser simulation, including the validator review.
      </Callout>

      <h2>Before you start</h2>
      <ul>
        <li>A browser wallet that supports EIP-6963 (MetaMask, Rabby, Coinbase Wallet and most others). See <Link to="/docs/network">Wallet &amp; network</Link>.</li>
        <li>A little GEN on Studionet in <em>each</em> account. The amounts involved are tiny (a few thousandths of a GEN), plus network fees.</li>
        <li>Somewhere to host two or three text files at a stable public <code>https://</code> URL: a GitHub repository (use the <em>raw</em> URL pinned to a commit), a gist, or an IPFS gateway.</li>
      </ul>

      <h2>Owner: open the offer</h2>
      <StepList
        steps={[
          { title: 'Connect and switch network', body: <>Click <strong>Connect wallet</strong>, pick your wallet, and approve. If the banner says you are on the wrong network, press <strong>Switch to Studionet</strong>; the wallet will offer to add the network if it is missing.</> },
          { title: 'Put credit in the ledger', body: <>On <Link to="/account">Account</Link>, deposit at least your stake (for example 0.0005 GEN). Stakes and deposits are always paid from ledger credit, never straight from the wallet.</> },
          { title: 'Write the inventory', body: <>On <Link to="/new">New offer</Link>, list each item with its recorded condition and a deduction cap. The page generates the document, shows its SHA-256 and lets you download it. Items must be labelled <code>I1</code>, <code>I2</code>… at the start of a line.</> },
          { title: 'Host it, unchanged', body: <>Upload the downloaded file to a stable HTTPS location, paste the URL, and press <strong>Verify URL matches hash</strong>. If the hash differs, you re-uploaded a different file; fix that before opening the offer.</> },
          { title: 'Set money and timing', body: <>Choose the deposit (at least the caps total and at least 0.001 GEN), your stake (at least 0.0001 GEN), and the windows. Pick <strong>Quick test</strong> to keep every window to minutes.</> },
          { title: 'Open the offer', body: <>Press <strong>Review &amp; open offer</strong>, then confirm in the summary dialog. The app dry-runs the call first, so a rule violation is reported before your wallet opens. Confirm in the wallet and wait for the transaction to finish.</> },
        ]}
      />

      <h2>Holder: accept</h2>
      <StepList
        steps={[
          { title: 'Open the loan', body: <>Send the holder the link from the loan page (or find it under <Link to="/loans">Loans</Link>). The holder account sees an <strong>Accept</strong> panel.</> },
          { title: 'Read before you lock', body: <>Open the inventory URL, check the condition notes, and note the worst-case deduction: the sum of the caps. Verify the hash on the page matches the file.</> },
          { title: 'Deposit credit and accept', body: <>If your credit is below the deposit, the panel offers a one-click top-up. Then open <strong>Accept &amp; lock deposit</strong> in the Actions panel and confirm. The app quotes the inventory hash back to the contract for you.</> },
        ]}
      />

      <h2>After the loan period</h2>
      <p>The owner can only act once the property is handed back or the due time has passed.</p>
      <StepList
        steps={[
          { title: 'Holder: hand back', body: <>Optionally attach a condition report (URL + hash). It is committed now, before any claim exists, so it cannot be tailored to one. A holder who is unsure about hosting can submit no report.</> },
          { title: 'Owner: release, claim or wait', body: <>If everything is fine, <strong>Release deposit</strong> frees it at once. If not, <strong>File a claim</strong>: pick the items and commit your own report. If you do nothing, anyone can settle once the claim window closes and the whole deposit goes back to the holder.</> },
          { title: 'Holder: respond', body: <>Accept any subset of the claimed items (each is paid to the owner immediately) and optionally attach a first report. If you accept all of them, the loan settles on the spot. Anything left is disputed.</> },
          { title: 'Either party: request review', body: <>Once the response is in (or the response window has ended), either party can request validator review of the disputed items. Reviews take a while: consensus involves several validators fetching documents and running a model.</> },
          { title: 'Anyone: settle', body: <>When there is a ruling, or the budget or window has run out, anyone can use <strong>Settle claim</strong> (or <strong>Settle (no claim)</strong> when nothing was claimed). Credit is distributed on the ledger.</> },
          { title: 'Everyone: withdraw', body: <>On <Link to="/account">Account</Link>, press <strong>Withdraw all credit</strong> to move your credit back to your wallet as native GEN.</> },
        ]}
      />

      <h2>Typical timings for a quick test</h2>
      <DocTable
        head={['Step', 'Earliest', 'Latest']}
        rows={[
          ['Holder accepts', 'Immediately after the offer', 'accept_by (about 25 minutes with the preset)'],
          ['Holder hands back', 'Any time while active', 'return_by + claim window'],
          ['Owner files claim', 'After hand-back, or after return_by', 'max(return_by, return time) + claim window'],
          ['Holder responds', 'After the claim', 'claim time + response window'],
          ['Validator review', 'After the response (or after the response window)', '3 days later'],
        ]}
      />
      <Callout tone="note" title="Windows have a 2-minute minimum">
        That is deliberate, so a whole run can be done quickly. Real loans should use hours or days so nobody is rushed by wallet and consensus delays.
      </Callout>
    </>
  );
}
