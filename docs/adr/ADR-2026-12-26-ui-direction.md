# ADR-2026-12-26: UI and UX direction

- **Status:** Proposed
- **Approved by:** (name, date; filled in by the maintainer)
- **Companion:** [ADR-2026-12-26-ui-direction-for-dummies.md](ADR-2026-12-26-ui-direction-for-dummies.md)

## Context

The owner wants TintSwap's screens to look and behave like today's Uniswap web app for the parts TintSwap has: light, thin, soft and calm, with the same layout, card shapes and flows. Uniswap has far more than TintSwap needs, so only the matching parts are adopted. What makes TintSwap different, hidden amounts, must be designed as our own, not copied: confidentiality is the product, not an add-on.

The reference was studied on 2026-12-26 by using app.uniswap.org (swap, token picker, settings, review, wallet panel, explore, token page, pool, portfolio, search, landing) and measuring its computed styles, plus Zerion's swap page and its confidential vault screen announced by Zama on 2026-12-24.

Fonts chosen by the owner: **Inter Tight** for headings and **Basel** for body text. Inter Tight is free under the SIL Open Font License. Basel (Basel Grotesk by Optimo) is a paid typeface; Uniswap licenses it, and its font files may not be taken from Uniswap's site.

## What Uniswap does, measured

| Element              | Measured                                                                                                                                                       |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Page                 | White background, near-black text `#131313`, secondary text the same black at 63% opacity                                                                      |
| Body text            | 16 px / 24 px, weight 485; labels 14 px, weight 535                                                                                                            |
| Header               | 72 px tall: logo, plain text nav (18 px, active black, others 63%), search field 240 x 36 with radius 20 and a `/` hint, wallet pill on the right              |
| Swap card            | 480 px wide, centred, about 120 px from the top. Segmented tabs above it: pill group, active tab filled light grey, radius 999                                 |
| Top panel ("Sell")   | White, 1 px border `rgba(19,19,19,0.08)`, radius 20, shadow `0 1px 6px 2px rgba(0,0,0,0.03), 0 1px 2px rgba(0,0,0,0.02)`, padding 16                           |
| Bottom panel ("Buy") | Filled `#F9F9F9`, no border, radius 20                                                                                                                         |
| Flip button          | Small square button with an arrow, overlapping the gap between the panels, white with a soft border                                                            |
| Amount field         | 36 px, weight 485, placeholder `0` at 37%; quick 25%, 50%, 75%, Max chips appear on focus                                                                      |
| Token chip           | Pill: icon, symbol, chevron; white with a soft border. Empty state is a filled accent pill "Select token"                                                      |
| Main button          | Full width, 55 px tall, radius 20; disabled state is grey `#F9F9F9` with 63% text ("Select a token"), active state is the accent colour                        |
| Token picker         | Centred modal about 420 px wide on a dimmed page, radius 24, search field filled `#F9F9F9` radius 16, rows 58 px with icon, name, symbol, balance on the right |
| Settings             | Popover from a gear icon: rows of label, info icon and a control on the right                                                                                  |
| Review               | Modal: "You're swapping", each side as a large amount with its value and icon, a "Show more" divider, fee and network cost rows, one full-width button         |
| Wallet panel         | Drawer under the wallet pill: account, total value, two tinted action tiles (Send, Receive), recent activity list                                              |
| Lists and tables     | Rounded header row filled `#F9F9F9`, plain rows, sparklines, green and red for change                                                                          |
| Landing              | Large headline, the swap card, and blurred token logos floating around it that sharpen on hover and show the symbol and daily change                           |

## Options considered

### Look

- **Adopt Uniswap's visual language for matching screens, with our own colour and brand.** Familiar to crypto users from the first second, calm, and proven. We change the accent colour, logo, illustrations and all confidentiality patterns so it is clearly not a copy.
- **Our own visual language.** More distinct, but slower to design well in a week, and the owner wants this look.

### How hidden amounts behave

- **Copy Uniswap's hover-to-sharpen effect.** Rejected: it is Uniswap's signature, and hover reveals by accident on a shared screen.
- **Zerion's "•••• cUSDC" with a Reveal button.** Clear, but plain, and the reference product already uses it.
- **Our own "tint" system, below.** Unique to TintSwap, ties the name to the behaviour, and makes the privacy visible as the product's core.

## Decision

### Adopted from Uniswap (layout and feel)

Header, segmented tabs, the two-panel swap card with the flip button, token chips, quick amount chips, the full-width main button and its states, the token picker modal, the settings popover, the review modal, the wallet panel, list and table styling, the spacing, radii, borders, shadows and type sizes measured above.

### Our own

- **Brand:** TintSwap's own accent colour and logo, never Uniswap pink or the unicorn. Proposed accent: a deep smoked violet-blue, the colour of tinted glass, with amber kept for "hidden" states. Final colours are picked when the first screen is built and recorded in `globals.css`.
- **Tint, our hidden-amount material.** Every confidential amount sits behind a tinted glass layer: a soft frosted pill in the token's own colour with a slow light sweep across it, so a hidden balance looks deliberately sealed, not missing.
- **Press and hold to reveal.** Revealing your own amount is a deliberate press and hold, not a hover. The tint lifts from top to bottom like a car window rolling down, shows the number, and rolls back up after a few seconds or when the page loses focus.
- **"What others see" on review.** The review modal has a two-way switch: _You see_ shows the full swap; _Everyone else sees_ shows the same card with both amounts tinted and only the tokens and your address visible. Confidentiality becomes something the user can see before confirming.
- **Privacy lens.** One switch in the header tints every amount on screen at once, for screen sharing and streams.
- **Landing: the public window.** Instead of floating token logos, a live strip of recent TintSwap swaps: tokens and short addresses in clear, every amount tinted. Hovering a row shows "Only the trader can see this amount". It shows the product's promise using real activity.
- **Progress wording for hidden steps.** "Sealing your amount…", "Revealing your balance…", following the plain-language rule.

### Fonts

- Headings: Inter Tight, self-hosted through `next/font`.
- Body: Basel, self-hosted through `next/font/local` from files we license. Until the licence is bought, body text uses Inter Tight as well, so nothing waits on it.

### Scope per screen

| TintSwap screen     | Uniswap reference                                                                |
| ------------------- | -------------------------------------------------------------------------------- |
| Swap                | Swap tab, token picker, settings, review                                         |
| Shield and unshield | Swap card layout, one token, "Shield" and "Unshield" tabs                        |
| Faucet              | Token picker rows with a claim button and a "next claim" time                    |
| Portfolio           | Portfolio overview and token table, amounts tinted                               |
| Wallet panel        | Wallet drawer                                                                    |
| Developers          | Token page layout for addresses and the token list                               |
| Stats               | Explore stats row and tables                                                     |
| Landing             | Landing headline and card, with the public window in place of the floating logos |

Not adopted: limit orders, buy and sell with cards, pools and positions, launches, NFTs, cross-chain, charts on token pages.

## Diagram

```
Header ─ logo │ Swap  Shield  Faucet  Portfolio  Developers │ search │ privacy lens │ wallet pill
                                    │
                     ┌──────────────▼──────────────┐
                     │ [Swap] [Shield]       ⚙     │   segmented tabs, settings popover
                     │ ┌─────────────────────────┐ │
                     │ │ Sell        ░░░░░ tinted│ │   white panel, border, soft shadow
                     │ └───────────(↓)───────────┘ │   flip button
                     │ ┌─────────────────────────┐ │
                     │ │ Buy         ░░░░░ tinted│ │   filled panel
                     │ └─────────────────────────┘ │
                     │ [        Review          ]  │   55 px, radius 20
                     └─────────────────────────────┘
Review modal: [You see | Everyone else sees] → Swap
```

## Consequences

- Crypto users understand every screen at once, and the confidential parts stand out as the new thing.
- The tint system needs care: reduced-motion users get a fade instead of the roll, every tinted amount has a text alternative ("Hidden amount"), and press and hold also works with the keyboard (hold Space or Enter).
- Basel costs money; until it is licensed, the app runs on Inter Tight only.
- Packages added with the first screen: none for fonts (`next/font` ships with Next.js); shadcn primitives as each is first used.

## Verification

- Side-by-side check of the swap card against the measured values above, in light mode, on desktop and a phone-sized screen.
- The review switch shows exactly what an outside observer can read onchain, checked against a real transaction on BSC testnet.
- Accessibility check of press and hold with keyboard and screen reader, and of the reduced-motion fallback.
