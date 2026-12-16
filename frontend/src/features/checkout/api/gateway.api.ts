import type { CardForm, CheckoutConfig } from '../checkout.types';
import { onlyDigits, parseExpiry } from '../domain/card';

export class CardTokenizationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CardTokenizationError';
  }
}

interface TokenResponse {
  data?: { id: string; brand: string; last_four: string };
  error?: { messages?: Record<string, string[]> };
}

/**
 * Sends the card straight from the browser to the payment gateway with the public key and
 * gets back a token. The raw card data never reaches our own API.
 */
export async function tokenizeCard(
  card: CardForm,
  gateway: CheckoutConfig['paymentGateway'],
): Promise<{ token: string; brand: string; lastFour: string }> {
  const expiry = parseExpiry(card.expiry);
  let response: Response;
  try {
    response = await fetch(`${gateway.apiUrl}/tokens/cards`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${gateway.publicKey}`,
      },
      body: JSON.stringify({
        number: onlyDigits(card.number),
        cvc: card.cvc,
        exp_month: expiry?.month,
        exp_year: expiry?.year,
        card_holder: card.holder.trim(),
      }),
    });
  } catch {
    throw new CardTokenizationError('Could not reach the payment provider. Try again.');
  }

  const body = (await response.json().catch(() => ({}))) as TokenResponse;
  if (!response.ok || !body.data) {
    throw new CardTokenizationError('The card was not accepted. Check the details and try again.');
  }
  return { token: body.data.id, brand: body.data.brand, lastFour: body.data.last_four };
}
