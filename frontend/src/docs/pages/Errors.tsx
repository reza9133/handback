import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Callout } from '../../components/ui';
import { DocTable } from '../primitives';

interface Err {
  message: string;
  where: string;
  cause: string;
  fix: string;
  group: 'Inputs' | 'Credit' | 'Offer & acceptance' | 'Return & claim' | 'Response' | 'Review' | 'Settlement';
}

/** Every `[EXPECTED]` message in contracts/handback.py v0.1.0. */
const ERRORS: Err[] = [
  // Inputs
  { group: 'Inputs', message: 'Invalid loan id', where: 'any call taking loan_id', cause: 'The id is empty, longer than 64 characters, or has characters other than letters, digits, dot, dash, underscore, or starts with a symbol.', fix: 'Use something like kit-7f3a.' },
  { group: 'Inputs', message: 'Invalid holder / owner / credit owner', where: 'open_loan, views, owner_text parameters', cause: 'The text is not a valid address.', fix: 'Pass a full 0x address (42 characters).' },
  { group: 'Inputs', message: 'Zero holder / owner / credit owner', where: 'same', cause: 'The address is the zero address.', fix: 'Use a real account.' },
  { group: 'Inputs', message: 'Invalid title / Invalid summary', where: 'open_loan', cause: 'Empty after whitespace is collapsed, or longer than 120 (title) / 600 (summary) characters.', fix: 'Shorten or fill it in.' },
  { group: 'Inputs', message: 'Invalid SHA-256', where: 'open_loan, accept_loan, reports', cause: 'Not 0x followed by exactly 64 hex characters.', fix: 'Use the Tools page or sha256sum and prefix with 0x.' },
  { group: 'Inputs', message: 'Invalid HTTPS URL', where: 'open_loan, hand_back, file_claim, respond_to_claim', cause: 'Empty, over 512 characters, contains spaces or control characters, is not https, has credentials, a port other than 443 or a #fragment.', fix: 'Use a plain https://host/path URL.' },
  { group: 'Inputs', message: 'Local URL target', where: 'URL checks', cause: 'The host is localhost or ends in .local, .localhost, .internal or .test.', fix: 'Host the file on a public domain.' },
  { group: 'Inputs', message: 'IP-literal URL target', where: 'URL checks', cause: 'The host is an IP address.', fix: 'Use a domain name.' },
  { group: 'Inputs', message: 'Invalid HTTPS hostname', where: 'URL checks', cause: 'The host is not a valid public domain (bad labels or top-level domain).', fix: 'Check the spelling of the host.' },
  { group: 'Inputs', message: 'Report needs both a URL and a SHA-256', where: 'hand_back, respond_to_claim', cause: 'Only one of the two report fields was filled in.', fix: 'Fill both, or leave both empty for no report.' },
  { group: 'Inputs', message: 'Invalid transaction timestamp', where: 'any', cause: 'The network gave the contract an unusable block time.', fix: 'Retry shortly.' },
  // Credit
  { group: 'Credit', message: 'Deposit must be positive', where: 'deposit_credit', cause: 'The call sent no GEN.', fix: 'Enter an amount above zero.' },
  { group: 'Credit', message: 'No available credit', where: 'withdraw_credit', cause: 'Your credit is zero.', fix: 'Nothing to withdraw yet. Check the Account page.' },
  { group: 'Credit', message: 'Insufficient available credit', where: 'open_loan, accept_loan', cause: 'Your credit is below the stake (owner) or the deposit (holder).', fix: 'Deposit more credit on the Account page, then retry.' },
  { group: 'Credit', message: 'Invalid transfer', where: 'withdraw_credit', cause: 'An internal safeguard: zero amount or zero recipient.', fix: 'Not expected in normal use.' },
  // Offer
  { group: 'Offer & acceptance', message: 'Owner cannot lend to itself', where: 'open_loan', cause: 'The holder address equals your own.', fix: 'Name a different account.' },
  { group: 'Offer & acceptance', message: 'Invalid item count', where: 'open_loan', cause: 'Not between 1 and 8.', fix: 'Use 1–8 items.' },
  { group: 'Offer & acceptance', message: 'Deposit below minimum', where: 'open_loan', cause: 'Deposit under 10^15 wei (0.001 GEN).', fix: 'Raise the deposit.' },
  { group: 'Offer & acceptance', message: 'Cap list must have one entry per item', where: 'open_loan', cause: 'The comma-separated caps do not match item_count.', fix: 'One cap per item, no trailing comma.' },
  { group: 'Offer & acceptance', message: 'Invalid item cap', where: 'open_loan', cause: 'A cap is not a plain positive integer in wei (no decimals, signs or leading zeros).', fix: 'Convert GEN to wei with the Tools page.' },
  { group: 'Offer & acceptance', message: 'Item cap below minimum', where: 'open_loan', cause: 'A cap is under 10^13 wei.', fix: 'Raise it to at least 0.00001 GEN.' },
  { group: 'Offer & acceptance', message: 'Caps exceed the deposit', where: 'open_loan', cause: 'The caps add up to more than the deposit.', fix: 'Raise the deposit or lower the caps.' },
  { group: 'Offer & acceptance', message: 'Stake below minimum', where: 'open_loan', cause: 'Stake under 10^14 wei (0.0001 GEN).', fix: 'Raise the stake.' },
  { group: 'Offer & acceptance', message: 'Invalid acceptance deadline', where: 'open_loan', cause: 'accept_by is not between 2 minutes and 30 days from now.', fix: 'Pick a later (or earlier) deadline. Allow for confirmation delay.' },
  { group: 'Offer & acceptance', message: 'Invalid return deadline', where: 'open_loan', cause: 'return_by is not between 2 minutes and 90 days after accept_by.', fix: 'Adjust the due time.' },
  { group: 'Offer & acceptance', message: 'Invalid claim window', where: 'open_loan', cause: 'Not between 120 seconds and 14 days.', fix: 'Adjust the claim window.' },
  { group: 'Offer & acceptance', message: 'Invalid response window', where: 'open_loan', cause: 'Not between 120 seconds and 7 days.', fix: 'Adjust the response window.' },
  { group: 'Offer & acceptance', message: 'Duplicate loan id', where: 'open_loan', cause: 'You already used this id.', fix: 'Choose a new id.' },
  { group: 'Offer & acceptance', message: 'Loan not found', where: 'any call on a loan', cause: 'No loan with that owner and id.', fix: 'Check the owner address and id (ids are case-sensitive).' },
  { group: 'Offer & acceptance', message: 'Offer cannot be cancelled', where: 'cancel_offer', cause: 'The loan is no longer in the offered state.', fix: 'After acceptance the loan ends only by release, claim or settlement.' },
  { group: 'Offer & acceptance', message: 'Offer has not expired', where: 'expire_offer', cause: 'Still before accept_by, or the loan is not offered.', fix: 'Wait for the deadline.' },
  { group: 'Offer & acceptance', message: 'Only the named holder may accept', where: 'accept_loan', cause: 'Your account is not the holder in the offer.', fix: 'Switch to the holder account.' },
  { group: 'Offer & acceptance', message: 'Offer is not open', where: 'accept_loan', cause: 'Already accepted, cancelled, or past accept_by.', fix: 'Ask the owner for a new offer.' },
  { group: 'Offer & acceptance', message: 'Inventory hash does not match the offer', where: 'accept_loan', cause: 'The quoted hash differs from the committed one.', fix: 'Copy it from the loan page. The app does this for you.' },
  // Return & claim
  { group: 'Return & claim', message: 'Only the holder may hand back', where: 'hand_back', cause: 'Your account is not the holder.', fix: 'Use the holder account.' },
  { group: 'Return & claim', message: 'Loan cannot be handed back', where: 'hand_back', cause: 'Not active, or already handed back.', fix: 'It can be done once while the loan is active.' },
  { group: 'Return & claim', message: 'Return window is over', where: 'hand_back', cause: 'The time is at or after return_by + claim_window.', fix: 'Too late to record a hand-back.' },
  { group: 'Return & claim', message: 'Loan is not active', where: 'file_claim, release_loan', cause: 'The loan is offered, claimed, settled or cancelled.', fix: 'Check the state on the loan page.' },
  { group: 'Return & claim', message: 'Property is not due back yet', where: 'file_claim, release_loan', cause: 'Not handed back and before return_by.', fix: 'Wait for the hand-back or the due time.' },
  { group: 'Return & claim', message: 'Claim window is over', where: 'file_claim', cause: 'The time is at or after max(return_by, returned_at) + claim_window.', fix: 'The deposit now goes back to the holder on settlement.' },
  { group: 'Return & claim', message: 'Invalid claim mask', where: 'file_claim', cause: 'Zero, or names an item beyond item_count.', fix: 'Select at least one existing item.' },
  // Response
  { group: 'Response', message: 'Only the holder may respond', where: 'respond_to_claim', cause: 'Your account is not the holder.', fix: 'Use the holder account.' },
  { group: 'Response', message: 'No claim awaiting a response', where: 'respond_to_claim', cause: 'No open claim, or the holder already responded.', fix: 'A holder can respond only once.' },
  { group: 'Response', message: 'Response window is over', where: 'respond_to_claim', cause: 'The time is at or after claimed_at + respond_window.', fix: 'The claim stands as disputed; either party may request review.' },
  { group: 'Response', message: 'Accepted items must be part of the claim', where: 'respond_to_claim', cause: 'The accepted mask includes an item that was not claimed.', fix: 'Accept only claimed items.' },
  { group: 'Response', message: 'Holder report already committed', where: 'respond_to_claim', cause: 'A report was committed at hand-back; a second one is not allowed.', fix: 'Respond without a report.' },
  { group: 'Response', message: 'No open claim to withdraw', where: 'withdraw_claim', cause: 'The loan is not claimed, or already has a ruling.', fix: 'A ruled claim cannot be withdrawn.' },
  // Review
  { group: 'Review', message: 'Only the owner or the holder may request a review', where: 'review_claim', cause: 'Your account is a third party.', fix: 'Ask a party to request it.' },
  { group: 'Review', message: 'No claim to review', where: 'review_claim', cause: 'The loan is not claimed.', fix: '—' },
  { group: 'Review', message: 'Nothing is disputed', where: 'review_claim', cause: 'The holder accepted every claimed item.', fix: 'Nothing left to decide.' },
  { group: 'Review', message: 'Review window is not open', where: 'review_claim', cause: 'Before the response (or the end of the response window), or after three days.', fix: 'Wait until the holder responds or the response window ends.' },
  { group: 'Review', message: 'Claim already ruled', where: 'review_claim', cause: 'A decisive verdict exists and is final.', fix: 'Settle the loan.' },
  { group: 'Review', message: 'Review budget exhausted for this claim', where: 'review_claim', cause: '8 calls or 3 assessments used.', fix: 'Settle; undecided items are not deducted.' },
  { group: 'Review', message: 'Review cooldown is active', where: 'review_claim', cause: 'Too soon after the previous call.', fix: 'Wait for the time shown on the loan page.' },
  // Settlement
  { group: 'Settlement', message: 'Claim window is still open', where: 'settle_loan (active)', cause: 'The owner can still file a claim.', fix: 'Wait for the deadline, or let the owner release.' },
  { group: 'Settlement', message: 'Loan cannot be settled', where: 'settle_loan', cause: 'The loan is offered, settled or cancelled, or a claimed loan has nothing disputed (it already settled).', fix: 'Check the state.' },
  { group: 'Settlement', message: 'Claim is still under review', where: 'settle_loan (claimed)', cause: 'No ruling yet, budget remains and the review window is still open.', fix: 'Request a review, or wait for the window to end.' },
  { group: 'Settlement', message: 'Deductions exceed the deposit', where: 'settle_loan', cause: 'An internal invariant; caps are validated to sum to at most the deposit.', fix: 'Not reachable in normal use.' },
  { group: 'Settlement', message: 'Loan index out of range', where: 'get_loan_ref', cause: 'The index is at or above the loan count.', fix: 'Use get_loan_count first.' },
];

const GROUPS = ['Inputs', 'Credit', 'Offer & acceptance', 'Return & claim', 'Response', 'Review', 'Settlement'] as const;

export default function Errors() {
  const [q, setQ] = useState('');
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return needle ? ERRORS.filter((e) => `${e.message} ${e.where} ${e.cause} ${e.fix}`.toLowerCase().includes(needle)) : ERRORS;
  }, [q]);

  return (
    <>
      <p>
        When a guard fails the contract raises an error that starts with <code>[EXPECTED]</code>. The app dry-runs most calls, so you normally meet these messages in the review dialog <em>before</em> your wallet opens. Search below by message, method or cause.
      </p>
      <div className="not-prose my-5">
        <label className="label" htmlFor="err-q">Search errors</label>
        <input id="err-q" type="search" className="input" placeholder="e.g. cooldown, hash, credit…" value={q} onChange={(e) => setQ(e.target.value)} data-testid="err-search" />
        <p className="hint mt-1">{shown.length} of {ERRORS.length} messages</p>
      </div>

      {GROUPS.map((g) => {
        const rows = shown.filter((e) => e.group === g);
        if (!rows.length) return null;
        return (
          <div key={g}>
            <h2>{g}</h2>
            <DocTable
              head={['Message', 'Raised by', 'Cause', 'What to do']}
              rows={rows.map((e) => [<code key={e.message} className="whitespace-normal !text-[12.5px]">{e.message}</code>, e.where, e.cause, e.fix])}
            />
          </div>
        );
      })}
      {shown.length === 0 && <p>No message matches &ldquo;{q}&rdquo;.</p>}

      <h2>Reasons that are not errors</h2>
      <p>
        These appear on a claim as <code>reason</code> after a review that did not decide. The transaction itself succeeded; the budget advanced.
      </p>
      <DocTable
        head={['Reason', 'Meaning', 'What to do']}
        rows={[
          [<code key="1">owner_unavailable</code>, 'Validators could not read the owner\'s inventory or report (non-2xx status, redirect or network error). Counts a strike against the owner; four voids the disputed items.', 'Owner: make the URL reachable and retry.'],
          [<code key="2">holder_unavailable</code>, 'Same for the holder report; four strikes deduct the disputed items.', 'Holder: fix hosting, or accept that a missing report loses the dispute.'],
          [<code key="3">observation_failure</code>, 'The model answered with something unusable, or an unexpected failure occurred. Blames nobody.', 'Retry after the cooldown.'],
          [<code key="4">consensus_execution_failure</code>, 'The validators did not reach consensus on a result.', 'Retry after the cooldown.'],
          [<code key="5">invalid_consensus_result</code>, 'The agreed result failed the contract\'s own structural check.', 'Retry after the cooldown.'],
          [<code key="6">owner:hash_mismatch</code>, 'An evidence fault: the owner\'s bytes do not hash to the commitment. Final.', 'Settle; the owner\'s stake goes to the holder.'],
        ]}
      />

      <h2>Wallet and network messages</h2>
      <DocTable
        head={['Message', 'Cause']}
        rows={[
          ['Request cancelled', 'You rejected the request in your wallet. Nothing was sent.'],
          ['The contract refused this call', 'A guard failed; the exact reason is shown under the title.'],
          ['Studionet is rate-limiting requests', 'The public RPC allows about 60 requests a minute.'],
          ['Wrong network', 'The wallet is not on chain 61999. Use Switch to Studionet.'],
        ]}
      />
      <Callout tone="note">
        Still stuck? Check the transaction on the explorer, re-read the loan page for the current state, and see <Link to="/docs/lifecycle">Lifecycle &amp; deadlines</Link> for who may act when.
      </Callout>
    </>
  );
}
