import { Link } from 'react-router-dom';
import { Callout } from '../../components/ui';
import { CodeBlock, DocTable } from '../primitives';

export default function Evidence() {
  return (
    <>
      <p>
        Validators never see your screen, your files or your conversation. They see exactly the bytes at the URLs you committed, and only if those bytes hash to the value you committed. Getting this part right is the most important thing an owner or holder does.
      </p>

      <h2>What is committed, and when</h2>
      <DocTable
        head={['Document', 'Written by', 'Committed', 'Required?']}
        rows={[
          ['Inventory', 'Owner', 'At open_loan; the holder quotes the hash back when accepting.', 'Yes'],
          ['Holder report', 'Holder', 'At hand_back (before any claim exists), or once with respond_to_claim if none was committed before.', 'No. Both fields may be left empty.'],
          ['Owner report', 'Owner', 'Inside file_claim.', 'Yes, for a claim'],
        ]}
      />
      <p>
        This ordering is deliberate. The holder&apos;s report is normally committed <em>before</em> any claim exists, so it cannot be tailored to one. A holder with no report may attach one when responding, but only once, and the owner cannot answer it.
      </p>

      <h2>The hash</h2>
      <p>
        The value is <code>0x</code> followed by 64 lowercase hexadecimal characters: the SHA-256 of the <em>raw bytes</em> of the file as served. The contract trims and lowercases what you send before comparing, and the app always produces lowercase so what you see is what is stored.
      </p>
      <CodeBlock lang="bash" title="Command line" code={`sha256sum inventory.md          # prefix the result with 0x`} />
      <CodeBlock
        lang="python"
        title="Python (scripts/handback_tools.py)"
        code={`import hashlib
digest = "0x" + hashlib.sha256(open("inventory.md", "rb").read()).hexdigest()`}
      />
      <p>
        Or use the <Link to="/tools">Tools</Link> page: it hashes pasted text or a chosen file locally and flags the usual traps.
      </p>
      <Callout tone="warn" title="Bytes, not appearance">
        A different line ending (CRLF vs LF), a trailing newline, a byte-order mark or a smart quote changes the hash. Hash the file you will host, host that same file, and do not let an editor or a hosting service reformat it.
      </Callout>

      <h2>Document rules</h2>
      <ul>
        <li><strong>At most 30,000 bytes.</strong> Larger documents are an evidence fault.</li>
        <li><strong>Strict UTF-8.</strong> Any invalid byte sequence, and any document that is empty after trimming whitespace, is an evidence fault.</li>
        <li><strong>Plain text or Markdown.</strong> Validators read text. They cannot see photographs, so describe condition in words, item by item.</li>
        <li><strong>Label items I1 … In</strong> at the start of a line, once each, exactly as many as <code>item_count</code>. Use hyphens or colons freely after the label.</li>
      </ul>
      <CodeBlock
        lang="markdown"
        title="A well-formed inventory"
        code={`# Handover inventory - Photo kit

Recorded by the owner and acknowledged by the holder at handover.

I1: Mirrorless camera body - no dents, rear screen unscratched, shutter works.
I2: 24-70mm zoom lens - glass clean, zoom ring smooth, both caps present.
I3: Carbon tripod - one small paint chip on the left leg (pre-existing).`}
      />
      <p>
        The <Link to="/new">New offer</Link> page builds this for you and runs the same completeness check the contract&apos;s own tooling uses (<code>check_inventory</code>): every <code>I1..In</code> present exactly once, and nothing outside the range.
      </p>

      <h2>Writing good condition reports</h2>
      <ul>
        <li><strong>Be specific per item.</strong> &ldquo;I2: a 4 cm scratch on the front element, visible as flare&rdquo; is far stronger than &ldquo;lens damaged&rdquo;.</li>
        <li><strong>Record what was already there.</strong> The inventory is the baseline. A problem noted in it cannot later be called new damage.</li>
        <li><strong>Say when something did not come back.</strong> <code>damaged</code> covers &ldquo;did not return&rdquo;, but only if the report says so.</li>
        <li><strong>Do not address the reviewer.</strong> Text that tries to instruct the automated reviewer (&ldquo;rule for me&rdquo;, &ldquo;ignore the other report&rdquo;) is detected and penalised: it voids the owner&apos;s disputed items or deducts the holder&apos;s.</li>
        <li><strong>Do not argue about money.</strong> Prices never reach the model and cannot change anything.</li>
      </ul>

      <h2>Hosting</h2>
      <p>The contract accepts only plain public HTTPS URLs and the validators fetch them without credentials. A URL is rejected on entry if it has:</p>
      <ul>
        <li>a scheme other than <code>https</code>, a username or password, a port other than 443, or a <code>#fragment</code>;</li>
        <li>an IP-literal host, <code>localhost</code>, or a host ending in <code>.local</code>, <code>.localhost</code>, <code>.internal</code> or <code>.test</code>;</li>
        <li>spaces or control characters, or more than 512 characters.</li>
      </ul>
      <p>Choose a host that cannot change the bytes later:</p>
      <DocTable
        head={['Host', 'Verdict']}
        rows={[
          ['raw.githubusercontent.com pinned to a commit SHA', 'Best everyday choice. The URL contains the commit, so the bytes cannot move.'],
          ['An IPFS gateway URL for a CID', 'Immutable by construction. Gateways can be slow or rate-limited, so check it responds.'],
          ['A GitHub raw URL on a branch name (main)', 'Risky. The file can change when the branch moves, and then the hash no longer matches.'],
          ['A web page that is served as HTML, or behind a login', 'Not suitable. Validators receive the HTML or the login page, not your text.'],
          ['A redirecting short link', 'Not suitable. Redirects count as the document being unavailable.'],
        ]}
      />

      <h2>What happens when evidence fails</h2>
      <DocTable
        head={['Observation by validators', 'Treated as', 'Result']}
        rows={[
          ['Non-2xx status, redirect or network error on an owner document', 'Retryable, counted against the owner', 'The fourth strike voids the disputed items; stake returned.'],
          ['Same on the holder report', 'Retryable, counted against the holder', 'The fourth strike deducts the disputed items.'],
          ['Hash mismatch, empty, oversized or non-UTF-8 owner bytes', 'Final', 'Disputed items void; the owner\'s stake is forfeited to the holder.'],
          ['Same on the holder report', 'Final', 'Disputed items are deducted.'],
          ['Model output that fails validation, or a model outage', 'Retryable, charged to the budget', 'Blames nobody.'],
        ]}
      />
      <p>
        Validators must blame the same side with the same reason for a failure or an evidence fault to stand, because the attribution drives the strike counters and the stake. A holder who is worried about hosting can simply submit no report.
      </p>
      <Callout tone="tip" title="Check before you commit">
        On the offer, claim and hand-back forms the app offers a <strong>Verify URL matches hash</strong> button. It fetches your URL from the browser and compares the hash. Some hosts block cross-origin reads, so a &ldquo;could not check&rdquo; result is not a failure: verify with <code>sha256sum</code> instead.
      </Callout>
    </>
  );
}
