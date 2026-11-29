import { Link } from 'react-router-dom';
import { Callout } from '../../components/ui';
import { CodeBlock, DocTable } from '../primitives';

export default function Review() {
  return (
    <>
      <p>
        Validator review is the one place Handback uses a language model, and it is fenced in tightly. Validators read the committed documents, classify <em>only the disputed items</em>, and reach agreement under GenLayer&apos;s <strong>Equivalence Principle</strong>. Ordinary code then turns the agreed classification into money using the caps fixed before the loan.
      </p>

      <h2>When a review can be requested</h2>
      <ul>
        <li>Only the <strong>owner or the holder</strong> can request one, so a stranger cannot burn the budget.</li>
        <li>The loan is <code>claimed</code>, at least one item is <strong>disputed</strong> (claimed and not accepted), and there is no ruling yet.</li>
        <li>The review window is open: it starts when the holder responds (or, if the holder never does, when the response window ends) and lasts <strong>three days</strong>.</li>
        <li>Budget remains and no cooldown is active (see below).</li>
      </ul>

      <h2>What validators do</h2>
      <ol>
        <li><strong>Fetch</strong> the owner&apos;s inventory, then the owner&apos;s report, then the holder&apos;s report (if any), each over HTTPS, with a 30,000-byte limit and strict UTF-8. Every document is hashed and compared with its commitment.</li>
        <li><strong>Ask a model</strong> for one JSON object: a label per disputed item, two instruction-attempt flags, an overall confidence and a short rationale. No amounts appear in the prompt.</li>
        <li><strong>Reach agreement.</strong> The leader&apos;s result must be structurally valid, and each validator re-runs the whole observation and accepts only a result it can reproduce on the points that matter.</li>
      </ol>
      <CodeBlock
        lang="json"
        title="The model's answer (for three disputed items)"
        code={`{
  "items": ["damaged", "not_damaged", "not_damaged"],
  "owner_instruction_attempt": "no",
  "holder_instruction_attempt": "no",
  "confidence": 95,
  "rationale": "I2 has a new 4 cm scratch; I3 was recorded at handover; I4 is ordinary wear."
}`}
      />
      <h3>The labels</h3>
      <DocTable
        head={['Label', 'Meaning']}
        rows={[
          [<code key="1">damaged</code>, 'The documents clearly establish damage beyond fair wear and tear, or that the item did not come back.'],
          [<code key="2">not_damaged</code>, 'It returned in acceptable condition; or the problem is already in the inventory; or the owner report does not describe harm to that item; or the harm is ordinary wear.'],
          [<code key="3">unclear</code>, 'The text does not allow a confident decision.'],
        ]}
      />
      <p>
        Quoted data is fenced between <code>BEGIN_UNTRUSTED_…</code> and <code>END_UNTRUSTED_…</code> markers. The contract neutralises those marker strings inside the data so a document cannot forge them, and the prompt tells the model to treat everything inside as untrusted.
      </p>

      <h2>From one assessment to a decision</h2>
      <DocTable
        head={['Condition', 'Outcome class']}
        rows={[
          ['Confidence below 80', 'inconclusive: nothing is decisive in either direction.'],
          ['Owner instruction flag is yes (confidence ≥ 80)', 'owner_foul. If both flags are yes, the owner\'s counts: the owner carries the burden.'],
          ['Holder instruction flag is yes (confidence ≥ 80)', 'holder_foul.'],
          ['Both flags no, no item unclear, confidence ≥ 80', 'ruled: the damaged items are deducted.'],
          ['Anything else (some item unclear, or a flag unclear)', 'inconclusive.'],
        ]}
      />
      <h3>How validators agree</h3>
      <ul>
        <li><code>analysis</code> results agree if they have the <strong>same outcome class</strong>. For <code>ruled</code>, they must also name the <strong>same set of damaged items</strong>. For a foul class or <code>inconclusive</code> nothing more is compared.</li>
        <li><code>failure</code> results agree if they have the same reason: owner side, holder side or generic.</li>
        <li><code>evidence_issue</code> results agree if they blame the same party for the same reason.</li>
      </ul>
      <p>
        The rationale text and the exact confidence number are stored for you to read but are <strong>never compared</strong> and never authorise anything.
      </p>

      <h2>Rulings</h2>
      <DocTable
        head={['Ruling', 'Cause', 'Effect on the disputed items', 'Owner stake']}
        rows={[
          [<code key="1">ruled</code>, 'Consensus on a classification', 'Items classified damaged are deducted; the rest are not.', 'Returned'],
          [<code key="2">owner_foul</code>, 'Instruction attempt in the owner\'s inventory or report', 'None deducted.', 'Returned'],
          [<code key="3">holder_foul</code>, 'Instruction attempt in the holder\'s report', 'All deducted.', 'Returned'],
          [<code key="4">owner_evidence_tampered</code>, 'Owner bytes do not match their hash (or are empty, oversized, not UTF-8)', 'None deducted.', <strong key="s">Forfeited to the holder</strong>],
          [<code key="5">holder_evidence_tampered</code>, 'Holder report bytes do not match their hash', 'All deducted.', 'Returned'],
          [<code key="6">owner_evidence_unavailable</code>, 'Four probes found the owner documents unreachable', 'None deducted.', 'Returned'],
          [<code key="7">holder_evidence_unavailable</code>, 'Four probes found the holder report unreachable', 'All deducted.', 'Returned'],
          [<code key="8">burden_unmet</code>, 'Budget exhausted or review window over with no decisive verdict', 'None deducted.', 'Returned'],
          [<code key="9">claim_withdrawn</code>, 'The owner withdrew the claim', 'None deducted. Accepted items still stand.', 'Returned'],
        ]}
      />
      <Callout tone="note" title="The first decisive verdict is final">
        Once a review produces a decisive result, the claim has a ruling and cannot be reviewed again or withdrawn. Re-rolling cannot flip it.
      </Callout>

      <h2>Budget and cooldown</h2>
      <p>
        Each claim has at most <strong>8 review calls</strong> and <strong>3 semantic assessments</strong>. After call <code>n</code> a cooldown of <code>min(60 × 2^(n−1), 3600)</code> seconds applies before the next one.
      </p>
      <DocTable
        head={['After call', '1', '2', '3', '4', '5', '6+']}
        rows={[['Cooldown', '1 min', '2 min', '4 min', '8 min', '16 min', 'up to 60 min']]}
      />
      <p>
        A transport failure (documents unreachable, model outage) consumes a call but not an assessment. Assessments are counted only when a model actually produced a valid answer. If the budget runs out, or the review window ends, with no decisive verdict, anyone can settle and the disputed items are <em>not</em> deducted.
      </p>

      <h2>What you see after requesting a review</h2>
      <p>
        A review transaction can <em>succeed</em> without deciding anything. The loan page shows the claim&apos;s state after every call:
      </p>
      <DocTable
        head={['You see', 'Meaning']}
        rows={[
          ['A ruling card with the outcome, confidence, both steering flags and the rationale', 'The review reached a decisive result. Settle next.'],
          ['“No ruling yet” and a “Last review note” with a reason', 'The call was recorded (budget and cooldown advanced) but nothing was decided. Typical reasons: owner_unavailable, holder_unavailable, observation_failure, consensus_execution_failure.'],
          ['“Next review possible after …”', 'A cooldown is running; you must wait before requesting again.'],
          ['Two meters: review calls (of 8) and semantic assessments (of 3)', 'How much budget is left.'],
        ]}
      />
      <p>
        Hosting trouble is the most common cause of a non-decisive review. See <Link to="/docs/evidence">Evidence &amp; hashing</Link> for how to host files so validators can always read them.
      </p>

      <h2>What a ruling means, and does not</h2>
      <p>
        A ruling records which disputed items the validators found <em>established by the committed documents</em>. It is not a finding about who is honest, the real condition of the object, or whether a hand-over happened. See <Link to="/docs/security">Security &amp; limits</Link>.
      </p>
    </>
  );
}
