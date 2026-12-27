import type { Currency } from "@/config/options";
import { designFromParams, designToParams } from "@/lib/design";
import type { CartBackend, CartRing, StoredCart } from "./cart";
import { DIAMOND, diamondOptions, SETTING, settingOptions } from "./shopify-catalog";

const API_VERSION = "2026-10";
const TIMEOUT_MS = 8000;
/** Shopify sets prices by country. */
const COUNTRY: Record<Currency, string> = { EUR: "DE", USD: "US" };
/** Shopify hides attributes that start with an underscore from the customer. */
const RING_ID = "_ring";
const DESIGN = "_design";

type Money = { amount: string; currencyCode: string };
type Attribute = { key: string; value: string | null };
type ShopifyCart = {
  id: string;
  checkoutUrl: string;
  cost: { subtotalAmount: Money };
  lines: { nodes: { id: string; attributes: Attribute[]; cost: { totalAmount: Money } }[] };
};
type Change = { cart: ShopifyCart | null; userErrors: { code: string | null; message: string }[] };
type Variant = { variantBySelectedOptions: { id: string } | null } | null;

const CART = /* GraphQL */ `
  fragment CartParts on Cart {
    id
    checkoutUrl
    cost { subtotalAmount { amount currencyCode } }
    lines(first: 250) {
      nodes {
        id
        attributes { key value }
        cost { totalAmount { amount currencyCode } }
      }
    }
  }
`;

const FIND_VARIANTS = /* GraphQL */ `
  query FindVariants(
    $setting: String!
    $settingOptions: [SelectedOptionInput!]!
    $diamond: String!
    $diamondOptions: [SelectedOptionInput!]!
  ) {
    setting: product(handle: $setting) {
      variantBySelectedOptions(selectedOptions: $settingOptions) { id }
    }
    diamond: product(handle: $diamond) {
      variantBySelectedOptions(selectedOptions: $diamondOptions) { id }
    }
  }
`;

const CREATE = /* GraphQL */ `
  mutation CreateCart($input: CartInput!) {
    change: cartCreate(input: $input) {
      cart { ...CartParts }
      userErrors { code message }
    }
  }
  ${CART}
`;

/** Setting the country again also returns the cart with prices in the visitor's currency. */
const READ = /* GraphQL */ `
  mutation ReadCart($cartId: ID!, $buyerIdentity: CartBuyerIdentityInput!) {
    change: cartBuyerIdentityUpdate(cartId: $cartId, buyerIdentity: $buyerIdentity) {
      cart { ...CartParts }
      userErrors { code message }
    }
  }
  ${CART}
`;

const ADD = /* GraphQL */ `
  mutation AddRing(
    $cartId: ID!
    $buyerIdentity: CartBuyerIdentityInput!
    $lines: [CartLineInput!]!
  ) {
    cartBuyerIdentityUpdate(cartId: $cartId, buyerIdentity: $buyerIdentity) {
      userErrors { code }
    }
    change: cartLinesAdd(cartId: $cartId, lines: $lines) {
      cart { ...CartParts }
      userErrors { code message }
    }
  }
  ${CART}
`;

const REMOVE = /* GraphQL */ `
  mutation RemoveRing($cartId: ID!, $lineIds: [ID!]!) {
    change: cartLinesRemove(cartId: $cartId, lineIds: $lineIds) {
      cart { ...CartParts }
      userErrors { code message }
    }
  }
  ${CART}
`;

const attribute = (line: { attributes: Attribute[] }, key: string) =>
  line.attributes.find((entry) => entry.key === key)?.value ?? undefined;

const linesOf = (cart: ShopifyCart, ringId: string) =>
  cart.lines.nodes.filter((line) => attribute(line, RING_ID) === ringId);

/** Puts the two lines of each ring back together. */
function toStoredCart(cart: ShopifyCart): StoredCart {
  const rings = new Map<string, CartRing>();
  for (const line of cart.lines.nodes) {
    const id = attribute(line, RING_ID);
    if (!id || rings.has(id)) continue;
    const price = linesOf(cart, id).reduce((sum, { cost }) => sum + Number(cost.totalAmount.amount), 0);
    const design = designFromParams(new URLSearchParams(attribute(line, DESIGN)));
    rings.set(id, { id, design, price });
  }
  const { amount, currencyCode } = cart.cost.subtotalAmount;
  return {
    key: cart.id,
    cart: {
      rings: [...rings.values()],
      total: Number(amount),
      currency: currencyCode,
      checkoutUrl: cart.checkoutUrl,
    },
  };
}

type Shop = {
  domain: string;
  privateToken: string;
  /** Lets Shopify tell visitors apart, so that one of them cannot slow down the others. */
  buyerIp?: string;
};

/** Keeps rings in a real Shopify cart, which ends in Shopify's own checkout. */
export function shopifyCart({ domain, privateToken, buyerIp }: Shop): CartBackend {
  async function ask<Data>(query: string, variables: Record<string, unknown>): Promise<Data> {
    const response = await fetch(`https://${domain}/api/${API_VERSION}/graphql.json`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Shopify-Storefront-Private-Token": privateToken,
        ...(buyerIp && { "Shopify-Storefront-Buyer-IP": buyerIp }),
      },
      body: JSON.stringify({ query, variables }),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Shopify answered with status ${response.status}.`);
    const { data, errors } = await response.json();
    if (errors) throw new Error(`Shopify refused the request: ${JSON.stringify(errors)}`);
    return data;
  }

  /** Undefined when the cart does not exist (any more). */
  async function change(query: string, variables: Record<string, unknown>) {
    const { cart, userErrors } = (await ask<{ change: Change }>(query, variables)).change;
    if (cart && userErrors.length > 0) {
      throw new Error(`Shopify did not change the cart: ${JSON.stringify(userErrors)}`);
    }
    return cart ?? undefined;
  }

  async function findVariants(design: Parameters<CartBackend["add"]>[1]) {
    const { setting, diamond } = await ask<{ setting: Variant; diamond: Variant }>(FIND_VARIANTS, {
      setting: SETTING.handle,
      settingOptions: settingOptions(design),
      diamond: DIAMOND.handle,
      diamondOptions: diamondOptions(design),
    });
    const ids = [setting, diamond].map((product) => product?.variantBySelectedOptions?.id);
    if (!ids.every((id) => id !== undefined)) {
      throw new Error(
        `The shop is missing a variant for ${designToParams(design)}. Import the product file again.`,
      );
    }
    return ids;
  }

  async function removeLines(cart: ShopifyCart, ringId: string) {
    const lineIds = linesOf(cart, ringId).map(({ id }) => id);
    // Another tab may have removed the ring already.
    return lineIds.length > 0 ? change(REMOVE, { cartId: cart.id, lineIds }) : cart;
  }

  const read = (key: string, currency: Currency) =>
    change(READ, { cartId: key, buyerIdentity: { countryCode: COUNTRY[currency] } });

  return {
    read: async (key, currency) => {
      const cart = await read(key, currency);
      return cart && toStoredCart(cart);
    },
    add: async (key, design, currency, details) => {
      const [settingId, diamondId] = await findVariants(design);
      const ringId = crypto.randomUUID();
      const hidden = [
        { key: RING_ID, value: ringId },
        { key: DESIGN, value: designToParams(design).toString() },
      ];
      const visible = Object.entries(details).map(([key, value]) => ({ key, value }));
      const lines = [
        { merchandiseId: settingId, quantity: 1, attributes: [...visible, ...hidden] },
        { merchandiseId: diamondId, quantity: 1, attributes: hidden },
      ];
      const buyerIdentity = { countryCode: COUNTRY[currency] };

      const cart =
        (key && (await change(ADD, { cartId: key, buyerIdentity, lines }))) ||
        (await change(CREATE, { input: { buyerIdentity, lines } }));
      if (!cart) throw new Error("Shopify did not create a cart.");
      // Shopify leaves out sold-out lines without an error, and half a ring must not be sold.
      if (linesOf(cart, ringId).length !== lines.length) {
        await removeLines(cart, ringId);
        throw new Error(`The shop cannot sell all parts of ${designToParams(design)}.`);
      }
      return toStoredCart(cart);
    },
    remove: async (key, ringId, currency) => {
      const cart = await read(key, currency);
      const rest = cart && (await removeLines(cart, ringId));
      return rest && toStoredCart(rest);
    },
  };
}
