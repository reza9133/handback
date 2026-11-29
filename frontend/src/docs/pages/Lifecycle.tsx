import { Link } from 'react-router-dom';
import { Callout } from '../../components/ui';
import { CodeBlock, DocTable } from '../primitives';

export default function Lifecycle() {
  return (
    <>
      <p>
        Every loan is a small state machine with five states. Which actions are possible depends on the state, on who is calling and on the clock. The loan page shows the buttons the contract currently allows for your account and says why the others are off.
      </p>

      <h2>States</h2>
      <CodeBlock
        lang="text"
        title="State machine"
        code={`            open_loan                accept_loan               file_claim
 (none) ---------------> offered ---------------> active ---------------> claimed
                          |  |                      |  |                      |
   cancel_offer / expire  |  |                      |  | settle_loan          | settle_loan / respond (all accepted)
                          v  |                      |  | release_loan         | withdraw_claim
                     cancelled                      |  v                      v
                                                    +---------------------> settled`}
      />
      <DocTable
        head={['State', 'Meaning', 'How it ends']}
        rows={[
          [<code key="1">offered</code>, 'The offer exists and the owner\'s stake is locked. Nobody has put a deposit down yet.', 'Holder accepts, owner cancels, or anyone expires it after accept_by.'],
          [<code key="2">active</code>, 'The holder accepted and the deposit is locked. The property is out.', 'Owner releases, owner files a claim, or anyone settles after the claim window.'],
          [<code key="3">claimed</code>, 'The owner filed a claim with a committed report. The holder may respond; validators may review.', 'All claimed items accepted, owner withdraws the claim, or anyone settles after a ruling, an exhausted budget or the review window.'],
          [<code key="4">settled</code>, 'Terminal. Every wei has been credited to the ledger.', 'Withdraw your credit from the Account page.'],
          [<code key="5">cancelled</code>, 'Terminal. The offer ended before acceptance and the stake went back to the owner\'s credit.', '—'],
        ]}
      />
      <p>
        <code>hand_back</code> does not change the state. It records when the property returned and optionally commits the holder&apos;s report.
      </p>

      <h2>Who can do what, and when</h2>
      <DocTable
        head={['Action', 'Caller', 'State', 'Allowed when']}
        rows={[
          ['open_loan', 'Owner', '(new)', 'The owner has credit for the stake; every input is valid.'],
          ['cancel_offer', 'Owner', 'offered', 'Any time before acceptance.'],
          ['expire_offer', 'Anyone', 'offered', 'Time is at or after accept_by.'],
          ['accept_loan', 'Named holder', 'offered', 'Before accept_by; holder has credit for the deposit; quoted hash matches.'],
          ['hand_back', 'Holder', 'active', 'Not yet handed back; before return_by + claim window.'],
          ['release_loan', 'Owner', 'active', 'The property was handed back, or return_by has passed.'],
          ['file_claim', 'Owner', 'active', 'Handed back or past return_by, and before the claim deadline.'],
          ['respond_to_claim', 'Holder', 'claimed', 'Once, before the response deadline.'],
          ['withdraw_claim', 'Owner', 'claimed', 'No ruling yet.'],
          ['review_claim', 'Owner or holder', 'claimed', 'Items are disputed, the review window is open, no ruling yet, budget left and no cooldown.'],
          ['settle_loan', 'Anyone', 'active or claimed', 'After the claim window (active); after a ruling, exhausted budget or the review deadline (claimed).'],
        ]}
      />

      <h2>Time windows</h2>
      <DocTable
        head={['Window', 'Opens', 'Closes (exclusive)']}
        rows={[
          ['Acceptance', 'open_loan', 'accept_by'],
          ['Loan period', 'acceptance', 'return_by'],
          ['Hand back', 'acceptance', 'return_by + claim_window'],
          ['Claim', 'the return, or return_by if there was none', 'max(return_by, returned_at) + claim_window'],
          ['Response', 'claimed_at', 'claimed_at + respond_window'],
          ['Review', 'the response, or the end of the response window', '3 days later'],
        ]}
      />
      <p>
        &ldquo;Exclusive&rdquo; means the call fails at the exact closing second. The contract reads the time of the block that carries your transaction, not your clock, so leave margin.
      </p>
      <h3>Limits you set when opening</h3>
      <DocTable
        head={['Parameter', 'Minimum', 'Maximum']}
        rows={[
          ['accept_by (from now)', '120 seconds', '30 days'],
          ['return_by (after accept_by)', '120 seconds', '90 days'],
          ['claim_window', '120 seconds', '14 days'],
          ['respond_window', '120 seconds', '7 days'],
        ]}
      />
      <Callout tone="note" title="Why a late hand-back moves the claim deadline">
        The owner always gets a full claim window after the property actually came back. The deadline is <code>max(return_by, returned_at) + claim_window</code>. A holder who never hands back cannot stretch it: the deadline then counts from <code>return_by</code>.
      </Callout>
      <Callout tone="tip" title="An early return does not shorten the owner&apos;s window">
        If the holder hands back before <code>return_by</code>, the owner may claim at once, but the claim deadline is still <code>return_by + claim_window</code>.
      </Callout>

      <h2>When the owner stays silent</h2>
      <p>
        If nobody claims before the claim deadline, anyone can call <code>settle_loan</code>. The whole deposit is credited to the holder and the owner&apos;s stake is returned. The owner can also <strong>release</strong> the deposit early once the property is back, which has the same effect immediately.
      </p>

      <h2>Claim, response, review</h2>
      <ol>
        <li>The owner files a claim: a bitmask of items (bit <code>n-1</code> is item <code>In</code>) plus the hash-committed owner report.</li>
        <li>The holder has <code>respond_window</code> to accept any subset of the claimed items. Each accepted item is deducted at its cap. If every claimed item is accepted the loan settles in the same transaction.</li>
        <li>The <em>disputed</em> items are claimed minus accepted. Either party can request validator review once the response is in or the response window has closed; the window stays open for three days.</li>
        <li>A decisive verdict is final. If there is none (budget spent, review window over), the disputed items are simply not deducted.</li>
        <li>Anyone settles. The owner can also withdraw the claim at any point before a ruling, giving up every disputed item.</li>
      </ol>
      <p>
        Next: <Link to="/docs/money">Money flow &amp; ledger</Link> for the arithmetic, and <Link to="/docs/review">Validator review</Link> for the review itself.
      </p>
    </>
  );
}
