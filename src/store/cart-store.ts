import { create } from "zustand";
import type { Currency } from "@/config/options";
import { addToCart, loadCart, removeFromCart } from "@/lib/cart/actions";
import { type Cart, type CartResult, EMPTY_CART } from "@/lib/cart/cart";
import { type Design, designToParams } from "@/lib/design";

/** Pictures of the rings in the cart, by design. The cart itself is kept by the server. */
const PICTURES_KEY = "atelier:cart-pictures";
type Pictures = Record<string, string | undefined>;

export const pictureKey = (design: Design) => designToParams(design).toString();

/** Undefined when this browser has not used the cart yet. */
function readPictures(): Pictures | undefined {
  try {
    const pictures: unknown = JSON.parse(localStorage.getItem(PICTURES_KEY) ?? "null");
    return typeof pictures === "object" && pictures ? (pictures as Pictures) : undefined;
  } catch {
    return undefined;
  }
}

function writePictures(pictures: Pictures) {
  try {
    localStorage.setItem(PICTURES_KEY, JSON.stringify(pictures));
  } catch {
    // The cart also works without pictures.
  }
}

type CartStore = {
  cart: Cart;
  pictures: Pictures;
  isOpen: boolean;
  busy: boolean;
  problem?: "full" | "failed";
  setOpen: (isOpen: boolean) => void;
  /** Does nothing for visitors who have not used the cart yet. */
  load: (currency: Currency) => Promise<void>;
  add: (design: Design, currency: Currency, locale: string, picture?: string) => Promise<void>;
  remove: (ringId: string, currency: Currency) => Promise<void>;
};

export const useCartStore = create<CartStore>()((set, get) => {
  async function run(request: () => Promise<CartResult>) {
    set({ busy: true, problem: undefined });
    // The request itself fails when the visitor is offline.
    const result = await request().catch(() => ({ problem: "failed" }) as const);
    set({ busy: false, ...result });
    if ("problem" in result) return;
    const inCart = result.cart.rings.map(({ design }) => pictureKey(design));
    const pictures = Object.fromEntries(inCart.map((key) => [key, get().pictures[key]]));
    set({ pictures });
    writePictures(pictures);
  }

  return {
    cart: EMPTY_CART,
    pictures: {},
    isOpen: false,
    busy: false,
    setOpen: (isOpen) => set({ isOpen, problem: undefined }),
    load: async (currency) => {
      const pictures = readPictures();
      if (!pictures) return;
      set({ pictures });
      await run(() => loadCart(currency));
    },
    add: async (design, currency, locale, picture) => {
      set(({ pictures }) => ({ pictures: { ...pictures, [pictureKey(design)]: picture } }));
      await run(() => addToCart(design, currency, locale));
      set({ isOpen: true });
    },
    remove: (ringId, currency) => run(() => removeFromCart(ringId, currency)),
  };
});
