import { Link } from 'react-router-dom';
import { Callout, ExternalLink } from '../../components/ui';
import { ADD_CHAIN_PARAMS, CHAIN_ID, CHAIN_ID_HEX, CHAIN_NAME, EXPLORER_BASE, RPC_URL } from '../../lib/config';
import { CodeBlock, DocTable } from '../primitives';

export default function Network() {
  return (
    <>
      <p>
        The interface never asks you for a key or a seed phrase. It talks to wallets through <strong>EIP-6963</strong>, the standard way for a page to discover every wallet installed in the browser, and it signs nothing itself: your wallet shows each transaction and you approve or reject it there.
      </p>

      <h2>How wallets are discovered</h2>
      <p>
        Older sites read a single global, <code>window.ethereum</code>, and whichever extension loaded last won. With EIP-6963 each wallet <em>announces</em> itself with an event that carries its name, icon, a reverse-DNS identifier (<code>io.metamask</code>, <code>io.rabby</code>, …) and its provider object. This site listens for those announcements, then asks for any it missed by dispatching <code>eip6963:requestProvider</code>.
      </p>
      <CodeBlock
        lang="typescript"
        title="What the page does"
        code={`window.addEventListener('eip6963:announceProvider', (event) => {
  const { info, provider } = event.detail;   // { uuid, name, icon, rdns }, EIP-1193 provider
  wallets.set(info.uuid, { info, provider });
});
window.dispatchEvent(new Event('eip6963:requestProvider'));`}
      />
      <p>
        The <strong>Connect wallet</strong> button lists every announced wallet. If you have several installed you simply choose one; nothing is picked for you. Only when no wallet announces itself at all does the page fall back to a legacy <code>window.ethereum</code>, and that wallet is labelled as such.
      </p>

      <h2>Connecting</h2>
      <ol>
        <li>Press <strong>Connect wallet</strong> and choose a wallet from the list.</li>
        <li>The wallet asks for permission to share your account (<code>eth_requestAccounts</code>). Approve it.</li>
        <li>The header shows your address and a network badge. The site remembers which wallet you used (only its identifier, never an address) and reconnects silently on your next visit, if that wallet still has this site authorised.</li>
      </ol>

      <h2>Disconnecting</h2>
      <p>
        The address menu has a <strong>Disconnect</strong> button and it does real work, not just hiding the address:
      </p>
      <ul>
        <li>The page stops listening to the wallet&apos;s <code>accountsChanged</code> and <code>chainChanged</code> events and drops its connection state.</li>
        <li>It forgets the remembered wallet, so the next visit does not reconnect automatically.</li>
        <li>It asks the wallet to revoke this site&apos;s permission with <code>wallet_revokePermissions</code>. Wallets that implement it (MetaMask does) will list the site as no longer connected.</li>
        <li>If your wallet does not support revoking, the site says so plainly; the permission can then only be removed from the wallet&apos;s own &ldquo;connected sites&rdquo; screen.</li>
      </ul>
      <p>
        If you disconnect this site from inside the wallet, the page notices the empty account list and returns to the disconnected state with a notice.
      </p>

      <h2>The wrong-network message</h2>
      <p>
        Handback lives on GenLayer Studionet. When your wallet is connected to anything else, a banner appears under the header naming the network you are on and offering <strong>Switch to Studionet</strong>. While you are on another network the confirmation dialog of every transaction replaces its confirm button with a <strong>Switch network</strong> button, and the New offer button stays disabled, so a call cannot be sent to the wrong chain by accident.
      </p>
      <p>The button does two things in order:</p>
      <ol>
        <li>It sends <code>wallet_switchEthereumChain</code> with chain id <code>{CHAIN_ID_HEX}</code>.</li>
        <li>If the wallet does not know the chain (error 4902, or the unrecognised-chain error some wallets use), it sends <code>wallet_addEthereumChain</code> with the parameters below, which makes the wallet ask you to add the network and then switch to it.</li>
      </ol>
      <p>When the chain changes the page re-reads everything automatically; there is no need to reload.</p>

      <h2>Network parameters</h2>
      <p>If you prefer to add the network by hand:</p>
      <DocTable
        head={['Field', 'Value']}
        rows={[
          ['Network name', CHAIN_NAME],
          ['Chain ID', `${CHAIN_ID} (${CHAIN_ID_HEX})`],
          ['RPC URL', <code key="r">{RPC_URL}</code>],
          ['Currency symbol', `${ADD_CHAIN_PARAMS.nativeCurrency.symbol} (${ADD_CHAIN_PARAMS.nativeCurrency.decimals} decimals)`],
          ['Block explorer', <ExternalLink key="e" href={EXPLORER_BASE}>{EXPLORER_BASE}</ExternalLink>],
        ]}
      />
      <Callout tone="note" title="Where do I get GEN?">
        Studionet GEN is a test token. This site cannot mint it for you and does not pretend to; use whatever faucet or funding route GenLayer currently documents for Studionet, then check the balance on the <Link to="/account">Account</Link> page.
      </Callout>

      <h2>Reads and writes</h2>
      <p>
        <strong>Reads</strong> (loan lists, claims, credit, accounting) go to the public Studionet RPC directly and need no wallet. The public endpoint allows roughly 60 requests a minute per IP address, so the site spaces requests out, caches results for a short time and merges duplicate requests. If you still see a rate-limit message, wait a few seconds.
      </p>
      <p>
        <strong>Writes</strong> follow a fixed sequence so mistakes surface before they cost anything:
      </p>
      <ol>
        <li><strong>Review.</strong> A dialog restates exactly what the call will do and with which values.</li>
        <li><strong>Dry run.</strong> The call is simulated against the contract. If a rule would reject it, you see the contract&apos;s own message and your wallet never opens. (Validator review is the one call that skips this step, because its result depends on consensus.)</li>
        <li><strong>Fees.</strong> The app estimates the consensus fees for the call and attaches them.</li>
        <li><strong>Wallet confirmation.</strong> Approve or reject in your wallet.</li>
        <li><strong>Consensus.</strong> A progress panel shows the transaction hash (linked to the explorer) and its status until validators finalise it. This can take from seconds to a few minutes.</li>
      </ol>
      <Callout tone="warn" title="A finished transaction is not always a changed loan">
        A call can be accepted by the network while the contract only records a failed attempt. A review whose documents were unreachable, for example, consumes budget and sets a reason but decides nothing. After each write the page re-reads the loan so what you see is the contract&apos;s truth. See <Link to="/docs/review">Validator review</Link>.
      </Callout>

      <h2>Troubleshooting</h2>
      <DocTable
        head={['Symptom', 'Likely cause and fix']}
        rows={[
          ['The wallet list is empty', 'No EIP-6963 wallet is installed or enabled for this site. Install one, enable it for the page, and press Connect again. Private windows often disable extensions.'],
          ['“Wrong network” will not go away', 'Your wallet refused the switch or the add. Add Studionet manually with the table above, then select it in the wallet.'],
          ['The wallet opens but nothing happens', 'A previous request is pending in the wallet. Open the wallet popup and resolve or reject it.'],
          ['“Studionet is rate-limiting requests”', 'The public RPC allows about 60 requests per minute. Wait a few seconds; the site retries reads on its own.'],
          ['Disconnect says access may still be listed', 'Your wallet does not implement permission revocation. Remove the site under the wallet\'s connected sites.'],
          ['Transaction stuck on “consensus”', 'Studionet validators can be slow or busy. Open the transaction in the explorer to follow it; the page keeps polling.'],
        ]}
      />
    </>
  );
}
