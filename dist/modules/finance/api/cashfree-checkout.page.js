export function cashfreeCheckoutPage(nonce, kind) {
    const title = kind === 'autopay' ? 'Rent AutoPay' : 'Pay accommodation dues';
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · PGInfo</title>
<style nonce="${nonce}">
  * { box-sizing: border-box; }
  body { margin: 0; background: #f2f7f5; color: #152b27; font: 16px system-ui, sans-serif; }
  main { margin: max(32px, 8vh) auto; width: min(92%, 450px); background: #fff;
    border: 1px solid #dbe8e1; border-radius: 20px; padding: 28px; }
  h1 { font-size: 26px; margin: 0 0 16px; }
  p { line-height: 1.5; }
  button { background: #096449; color: #fff; padding: 12px 16px; min-height: 44px;
    border: 0; border-radius: 10px; font: inherit; cursor: pointer; width: 100%; }
  button:disabled { opacity: .55; cursor: wait; }
  #error { color: #a91b39; }
</style>
${kind === 'reminder' ? '' : '<script src="https://sdk.cashfree.com/js/v3/cashfree.js" defer></script>'}
</head>
<body>
<main>
  <h1>${title}</h1>
  <p id="status" role="status">Checking your invitation…</p>
  <p id="summary" hidden></p>
  <p id="error" role="alert" hidden></p>
  <button id="continue" type="button" hidden>Continue to Cashfree</button>
</main>
<script nonce="${nonce}">
  const status = document.querySelector('#status');
  const summary = document.querySelector('#summary');
  const error = document.querySelector('#error');
  const proceed = document.querySelector('#continue');
  const invite = new URLSearchParams(location.hash.slice(1)).get('invite');
  const autopay = ${kind === 'autopay'};
  const reminder = ${kind === 'reminder'};
  const methods = { UPI: 'UPI AutoPay', EMANDATE: 'bank e-mandate', CARD: 'card mandate' };
  const storageKey = 'pginfo:${kind}:invite';
  const displayError = (message) => {
    error.textContent = message;
    error.hidden = false;
  };
  addEventListener('DOMContentLoaded', async () => {
    let token = invite;
    try {
      if (token) sessionStorage.setItem(storageKey, token);
      else token = sessionStorage.getItem(storageKey);
    } catch {}
    if (!token) {
      status.textContent = autopay
        ? 'Open the AutoPay invitation from your property manager to check your setup.'
        : 'Open the rent payment link from your property manager to pay or check your payment.';
      return;
    }
    const loadCheckout = () => fetch((location.pathname.endsWith('/') ? location.pathname : location.pathname + '/') + 'checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
      });
    if (reminder) {
      if (token === 'example') {
        status.textContent = 'This is a preview. The Pay button in a rent reminder opens checkout for the recipient’s current dues.';
        return;
      }
      status.textContent = 'Continue to open checkout for your current dues.';
      proceed.textContent = 'Review dues and pay';
      proceed.hidden = false;
      proceed.onclick = async () => {
        proceed.disabled = true;
        error.hidden = true;
        try {
          const response = await loadCheckout();
          const result = await response.json();
          if (!response.ok || typeof result.paymentLink !== 'string')
            throw new Error(result.detail || result.message);
          location.assign(result.paymentLink);
        } catch (reason) {
          displayError(reason.message || 'Checkout could not be opened. Try again or contact your property manager.');
        } finally {
          proceed.disabled = false;
        }
      };
      return;
    }
    try {
      const response = await loadCheckout();
      if (!response.ok) throw new Error();
      const checkout = await response.json();
      const amount = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
        .format(checkout.rentAmount / 100);
      summary.textContent = autopay
        ? checkout.property + ' · Up to ' + amount + ' monthly · Billing day ' + checkout.billingDay
          + ' · ' + checkout.tenureMonths + ' months · ' + (methods[checkout.mandateChannel] || 'AutoPay')
        : amount;
      summary.hidden = false;
      if (!checkout.session) {
        if (autopay && checkout.status === 'ACTIVE') status.textContent = 'Your AutoPay mandate is active.';
        else if (autopay && checkout.status === 'BANK_APPROVAL_PENDING')
          status.textContent = 'Your bank is processing the authorization. Check back for an update.';
        else if (autopay && checkout.status === 'CANCELLATION_PENDING')
          status.textContent = 'Cancellation was requested. Your property manager can check the latest status.';
        else if (autopay && ['CANCELLED', 'CUSTOMER_CANCELLED'].includes(checkout.status))
          status.textContent = 'Your AutoPay mandate is canceled.';
        else if (checkout.status === 'PAID') status.textContent = 'Cashfree received your payment.';
        else if (checkout.status === 'BALANCE_CHANGED') status.textContent = 'Your balance changed. Open the original rent reminder or ask your manager for a new checkout.';
        else if (['INITIALIZED', 'EXPIRED', 'TERMINATED', 'TERMINATION_REQUESTED'].includes(checkout.status))
          status.textContent = 'This link is closed. Ask your property manager for a new one.';
        else status.textContent = 'Status: ' + checkout.status.replaceAll('_', ' ').toLowerCase();
        return;
      }
      status.textContent = autopay
        ? 'Review and authorize your rent mandate on Cashfree.'
        : 'Review your dues and securely pay on Cashfree.';
      proceed.hidden = false;
      proceed.onclick = async () => {
        error.hidden = true;
        proceed.disabled = true;
        try {
          const gateway = window.Cashfree({ mode: checkout.mode });
          const result = autopay
            ? await gateway.subscriptionsCheckout({ subsSessionId: checkout.session, redirectTarget: '_self' })
            : await gateway.checkout({ paymentSessionId: checkout.session, redirectTarget: '_self' });
          if (result?.error) displayError(result.error.message || 'Cashfree could not open checkout.');
        } catch {
          displayError('Cashfree could not open checkout. Try again.');
        } finally {
          proceed.disabled = false;
        }
      };
    } catch {
      status.textContent = 'This invitation could not be loaded.';
      displayError('Refresh the page or ask your property manager for an updated link.');
    }
  });
</script>
</body>
</html>`;
}
//# sourceMappingURL=cashfree-checkout.page.js.map