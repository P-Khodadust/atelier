<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/logo-dark.svg">
  <img src="docs/images/logo-light.svg" alt="Atelier" width="380">
</picture>

### A 3D engagement-ring configurator that plugs into Shopify

![Next.js 16](https://img.shields.io/badge/Next.js-16-17293a?style=flat-square)
![React Three Fiber](https://img.shields.io/badge/React_Three_Fiber-9-80602a?style=flat-square)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square)
![Shopify Storefront API](https://img.shields.io/badge/Shopify-Storefront_API-5a8e3a?style=flat-square)
[![MIT](https://img.shields.io/badge/license-MIT-lightgrey?style=flat-square)](LICENSE)

**[Live demo](https://atelier-ring.vercel.app)** · [What it does](#-what-it-does) · [How it works](#-how-it-works) · [Plug it into your Shopify store](#-how-to-plug-this-into-your-shopify-store) · [Run it locally](#-run-it-locally) · [Deploy](#-deploy)

<img src="docs/images/demo.gif" alt="Choosing a metal, a setting, a diamond and an engraving, then adding the ring to the cart" width="100%">

</div>

---

Customers design a ring in four steps. Every choice changes the 3D ring and the price at once, and the finished design goes to the cart with all its details. The same setup works for furniture, sneakers or anything else that comes in many versions.

## ✨ What it does

| | |
|---|---|
| **Step-by-step builder** | Four metals, three settings, five diamond shapes, 0.5 to 3 carats, natural or lab-grown, ring size and an engraving you can read on the ring. |
| **3D ring** | Polished metal that mirrors a photo studio, and diamonds that bend and split light. Turn it, zoom in, or let it turn by itself. |
| **Live price** | An itemized price from one typed table, in euros or US dollars. |
| **Save and share** | The whole design is in the link. Save designs in the browser or download a picture. |
| **Cart** | A real Shopify cart and checkout when store keys are set, and a demo cart when they are not. |
| **Boutique appointment** | A short form that emails the boutique the customer's details and a link to the design. |
| **English and German** | All texts, numbers, prices and emails. |
| **For everyone** | Works with the keyboard, has labels for screen readers, follows dark mode and reduced motion, and shows a drawing where 3D is not available. |

| Choosing the setting | Choosing the diamond, in dark mode |
|---|---|
| ![A yellow gold ring with three oval diamonds next to the metal and style options](docs/images/setting-1440.webp) | ![A close view of a cushion-cut diamond on a platinum ring next to the diamond options](docs/images/diamond-1280.webp) |

![On a phone: the setting step, the review and the cart. On a tablet: the engraving step in German.](docs/images/phone-tablet.webp)

## 🔧 How it works

```mermaid
flowchart LR
  subgraph browser [Browser]
    ui["Builder<br>steps, price, cart"]
    store["Design store<br>(Zustand)"]
    viewer["3D viewer<br>(React Three Fiber)"]
    link["Link and saved designs"]
  end
  subgraph server [Next.js server]
    actions["Server actions<br>check every value again"]
    cart{"Shopify keys<br>set?"}
    mail["Appointment email"]
  end
  ui <--> store
  store --> viewer
  store <--> link
  ui -- "add, remove, load" --> actions
  ui -- "book" --> actions
  actions --> cart
  cart -- yes --> shopify["Shopify<br>Storefront API"]
  cart -- no --> demo["Demo cart<br>in a cookie"]
  actions --> mail --> resend["Resend"]
```

**One design, one shape.** A design is a small object that is checked by one schema. The link, the saved designs, the price, the cart and the 3D ring all read the same object.

**The ring is built in code.** There are no model files. Diamonds are cut plane by plane like real ones, and their shader follows the light from facet to facet. The metal follows its reflections through the ring, the floor and a photographed studio.

**The page does not wait for 3D.** The first screen comes ready from the server with a line drawing. The 3D part loads afterwards and fades in once the graphics card has prepared it. Devices without fast 3D keep a drawing that follows every choice.

**Secrets stay on the server.** The browser never sees a Shopify or Resend key, and prices are never taken from the browser.

| Part | Where |
|---|---|
| Options and prices | [`src/config`](src/config) |
| Design, link, price, cart, appointment | [`src/lib`](src/lib) |
| 3D ring | [`src/components/viewer`](src/components/viewer) |
| Screens | [`src/components/builder`](src/components/builder) |
| Texts | [`messages`](messages) |
| Colors, type and motion rules | [`docs/design-spec.html`](docs/design-spec.html) |

**Built with** Next.js 16, React 19, TypeScript, React Three Fiber, drei, Zustand, Tailwind CSS 4, shadcn/ui on Base UI, Motion, next-intl and Zod.

## 🛍️ How to plug this into your Shopify store

Shopify has no price field for a single cart line. So a ring is sold as two products: a **setting** (metal and style, 12 variants) and a **diamond** (shape, origin and carat, 260 variants).

1. **Set your prices** in [`src/config/prices.json`](src/config/prices.json). The ones here are made up.
2. **Create the products.** Run `pnpm shopify:products` and import the new `shopify-products.csv` in Shopify under *Products → Import*. The prices in it are in euros, so the store's currency has to be the euro.
3. **Get a key.** Install the [Headless](https://apps.shopify.com/headless) channel from the Shopify App Store, create a storefront there and copy its **private** access token.
4. **Make both products available** to the Headless channel.
5. **Set two variables**, then restart or redeploy:

   ```bash
   SHOPIFY_STORE_DOMAIN=your-store.myshopify.com
   SHOPIFY_STOREFRONT_PRIVATE_TOKEN=your-private-token
   ```

6. **For US dollars**, add the United States as a market in Shopify and turn on local currencies.

"Add to cart" now creates a Shopify cart, and "Check out" opens Shopify's own checkout. The setting's line in the order lists every option and the engraving in the customer's language. Two hidden fields, `_ring` and `_design`, keep the two lines together and hold the link to the design.

Good to know:

- The builder shows prices from `prices.json`, while the cart and the checkout show Shopify's. Change them together: edit the file, export and import again.
- To sell something else, change the options in `src/config`, the products in [`shopify-catalog.ts`](src/lib/cart/shopify-catalog.ts) and the 3D model in `src/components/viewer`. The builder, link, cart and checkout logic stay.

## 💻 Run it locally

Needs Node 24 and pnpm. No account or key is needed.

```bash
pnpm install
pnpm dev
```

To connect Shopify or email, copy `.env.example` to `.env.local` and fill in what you need.

| Variable | What it does |
|---|---|
| `SHOPIFY_STORE_DOMAIN` | The store's address, without `https://` |
| `SHOPIFY_STOREFRONT_PRIVATE_TOKEN` | Private access token of the Headless channel. Without both Shopify values, the cart is a demo. |
| `RESEND_API_KEY` | Key for sending appointment emails with [Resend](https://resend.com) |
| `BOUTIQUE_EMAIL` | The mailbox for appointment requests. Without the key and this address, nothing is sent and the form says so. |
| `SENDER_EMAIL` | The sender, on a domain verified at Resend. When empty, emails only reach the address of your own Resend account. |

| Command | What it does |
|---|---|
| `pnpm test` | Runs the unit tests |
| `pnpm typecheck` | Checks the types |
| `pnpm lint` | Checks the code style |
| `pnpm build` | Builds for production |
| `pnpm shopify:products` | Writes the product file for Shopify |

## 🚀 Deploy

1. Import the repository in [Vercel](https://vercel.com/new). It finds Next.js by itself.
2. Add the variables from the table above that you need, under *Settings → Environment Variables*.
3. Deploy.
4. Before a real shop goes live, add a rate limit in the Vercel Firewall, so that nobody can flood the appointment form. Use the condition *Request Path* equals `/api/appointment`, for example with 5 requests in 10 minutes per IP address.

## 📏 Speed and accessibility

Lighthouse 13.9, phone test of the [live demo](https://atelier-ring.vercel.app):

| | With a graphics card | Without one |
|---|---|---|
| Performance | 89 to 93 | 99 |
| Accessibility | 100 | 100 |
| Best practices | 100 | 100 |
| SEO | 100 | 100 |
| Largest content visible | 1.1 s | 1.6 s |

With a graphics card, the test loads the full 3D ring. That score moves with the computer: a hot or busy one gets less. Without a graphics card, the page shows the drawing.

## ⚠️ Known limits

- The Shopify code runs against [mock.shop](https://mock.shop), Shopify's public test shop. It has not been used with a real store yet.
- Saved designs stay in one browser. The link works everywhere.
- The demo cart holds six rings, because it has to fit into one cookie.

## 🔭 What I'd do next

- Take the prices from Shopify, so that there is only one price list.
- Show the ring on the customer's hand with AR.
- Send the picture of the ring to the Shopify order, so that the workshop sees it right away.
- Add browser tests for the whole path from the first choice to the checkout.

## 📄 Credits and license

- Studio photo for the reflections: [Brown Photostudio 02](https://polyhaven.com/a/brown_photostudio_02) from Poly Haven, CC0.
- Fonts: [Marcellus](https://fonts.google.com/specimen/Marcellus) and [Hanken Grotesk](https://fonts.google.com/specimen/Hanken+Grotesk), SIL Open Font License.
- Icons: [Lucide](https://lucide.dev), ISC.
- The ring, the diamonds and all drawings are made in code for this project.

Code: [MIT](LICENSE).
