import { Link } from 'react-router-dom';
import { Callout } from '../../components/ui';
import { CodeBlock, DocTable } from '../primitives';

export default function MoneyFlow() {
  return (
    <>
      <p>
        Handback never pays anyone during a settlement. It moves numbers on an internal <strong>pull-payment ledger</strong>, and each party later withdraws only their own credit in a single transfer. That is why there is no partial-failure state: either the books balance or the call reverts.
      </p>

      <h2>The four buckets</h2>
      <DocTable
        head={['Bucket', 'What it holds', 'How money enters', 'How it leaves']}
        rows={[
          ['Credit', 'GEN you can spend or withdraw. Belongs to one address.', 'deposit_credit, or any settlement outcome in your favour.', 'Spent on a stake or deposit; withdrawn with withdraw_credit.'],
          ['Locked stake', 'The owner\'s good-faith stake for one loan.', 'open_loan spends it from the owner\'s credit.', 'Credited back to the owner on settlement or cancellation (or to the holder if forfeited).'],
          ['Locked deposit', 'The holder\'s deposit for one loan.', 'accept_loan spends it from the holder\'s credit.', 'Split on settlement into deductions (owner) and the remainder (holder).'],
          ['Contract balance', 'The actual GEN held by the contract.', 'deposit_credit.', 'withdraw_credit only.'],
        ]}
      />
      <p>
        The liability invariant is <code>total_credits + total_locked_deposits + total_locked_stakes</code> = every wei ever deposited and not yet withdrawn. <code>get_accounting()</code> reports it next to the real balance; the <Link to="/account">Account</Link> page shows the same numbers and a solvency flag.
      </p>

      <h2>Per-item caps</h2>
      <p>
        When opening a loan the owner fixes one cap per item: at least <code>10^13</code> wei each, between one and eight items, adding up to at most the deposit. Caps are stored as a comma-separated list of wei (<code>&quot;400000000000000,300000000000000,…&quot;</code>) and never change. An item is deducted <em>only</em> if</p>
      <ul>
        <li>the holder accepted it in response to a claim, or</li>
        <li>validators ruled it <code>damaged</code>, or</li>
        <li>the holder&apos;s own evidence failed in a way that deducts every disputed item (see the table below).</li>
      </ul>
      <p>The deduction for an item is always exactly its cap. The holder is always credited <code>deposit − deductions</code> (plus a forfeited stake in the one case described below).</p>

      <h2>Minimums</h2>
      <DocTable
        head={['Value', 'Minimum', 'Notes']}
        rows={[
          ['Deposit', '0.001 GEN (10^15 wei)', 'Must be at least the sum of caps.'],
          ['Owner stake', '0.0001 GEN (10^14 wei)', 'Locked from the owner\'s credit when the offer opens.'],
          ['One item cap', '0.00001 GEN (10^13 wei)', 'One cap per item, 1 to 8 items.'],
        ]}
      />

      <h2>Every outcome</h2>
      <DocTable
        head={['Event', 'Deducted from deposit', 'Owner stake']}
        rows={[
          ['Nothing claimed before the claim window ends, or the owner releases early', 'Nothing. The whole deposit is credited to the holder.', 'Returned to the owner'],
          ['Holder accepts a claimed item', 'That item\'s cap, credited to the owner at once.', 'Returned (at settlement)'],
          ['Validators rule a disputed item damaged', 'That item\'s cap.', 'Returned'],
          ['Validators rule an item not damaged', 'Nothing for that item.', 'Returned'],
          ['Owner withdraws the claim', 'Nothing for the disputed items. Items the holder accepted still stand.', 'Returned'],
          ['No decisive finding (budget spent or review window over)', 'Nothing for the disputed items: the owner carries the burden of proof.', 'Returned'],
          ['Owner evidence cannot be reproduced (hash mismatch, empty, oversized, not UTF-8)', 'Nothing for the disputed items.', <strong key="f">Forfeited to the holder</strong>],
          ['Holder report cannot be reproduced', 'Every disputed item.', 'Returned'],
          ['Owner evidence stays unreachable for four probes', 'Nothing for the disputed items.', 'Returned'],
          ['Holder report stays unreachable for four probes', 'Every disputed item.', 'Returned'],
          ['Instruction attempt in the owner\'s inventory or report', 'Nothing for the disputed items.', 'Returned'],
          ['Instruction attempt in the holder\'s report', 'Every disputed item.', 'Returned'],
          ['Offer cancelled or expired', 'There is no deposit yet.', 'Returned'],
        ]}
      />
      <Callout tone="note" title="Stakes move only for deterministic faults">
        The stake is forfeited in exactly one situation: the owner&apos;s committed bytes cannot be reproduced. That is checkable by anyone with a hash function. A model&apos;s opinion, such as spotting a steering attempt, can change which disputed items are deducted but can never move a stake.
      </Callout>

      <h2>A worked example</h2>
      <p>
        This is the &ldquo;loan A&rdquo; scenario from the contract&apos;s live Studionet run (and the one the <Link to="/demo">demo</Link> plays). Five items with caps of 0.0004, 0.0003, 0.00025, 0.0002 and 0.00015 GEN; deposit 0.002 GEN; owner stake 0.0003 GEN.
      </p>
      <CodeBlock
        lang="text"
        title="Loan A"
        code={`owner claims I2, I3, I4, I5            caps: 0.0003 + 0.00025 + 0.0002 + 0.00015
holder accepts I5                      deducted now: 0.00015   -> owner credit
disputed: I2, I3, I4                   -> validator review
validators rule I2 damaged             I3 was already recorded, I4 is ordinary wear
deducted in total: I2 + I5             0.0003 + 0.00015 = 0.00045 GEN

owner credit   = 0.00045 (deductions) + 0.0003 (stake back)   = 0.00075 GEN
holder credit  = 0.002 (deposit) - 0.00045                    = 0.00155 GEN`}
      />
      <p>
        The live run recorded exactly these figures: <code>deducted_wei = 450000000000000</code> on items 2 and 5, <code>returned_wei = 1550000000000000</code>, no stake forfeited.
      </p>

      <h2>Funding and withdrawing</h2>
      <ul>
        <li><strong>deposit_credit</strong> is payable: you send GEN with the call and it becomes credit for the sender only. Stakes and deposits are <em>always</em> spent from credit, never taken from your wallet directly.</li>
        <li><strong>withdraw_credit</strong> zeroes your whole credit first and then emits one native transfer of that amount to you. Nothing else is paid out by any other call.</li>
        <li>You do not need credit to <em>read</em> anything, to cancel, to hand back, or to claim; only <code>open_loan</code> (stake) and <code>accept_loan</code> (deposit) spend credit.</li>
      </ul>
      <Callout tone="warn" title="One thing to verify on your own network">
        Withdrawal uses <code>emit_transfer</code>. The contract cannot observe whether a downstream credit reaches a recipient, and a recipient that is a contract rejecting plain transfers could not be re-credited. Use ordinary wallet accounts, and check your real wallet balance after a withdrawal.
      </Callout>
    </>
  );
}
