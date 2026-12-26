# ADR-2026-12-26: UI and UX direction

- **Status:** Proposed
- **Approved by:** (name, date; filled in by the maintainer)
- **Companion:** [ADR-2026-12-26-ui-direction-for-dummies.md](ADR-2026-12-26-ui-direction-for-dummies.md)

## Context

The owner wants TintSwap's screens to look and behave like today's Uniswap web app for the parts TintSwap has: light, thin, soft and calm, with the same layout, card shapes and flows. Uniswap has far more than TintSwap needs, so only the matching parts are adopted. What makes TintSwap different, hidden amounts, must be designed as our own, not copied: confidentiality is the product, not an add-on.

The reference was studied on 2026-12-26 by using app.uniswap.org (swap, token picker, settings, review, wallet panel, explore, token page, pool, portfolio, search, landing) and measuring its computed styles, plus Zerion's swap page and its confidential vault screen announced by Zama on 2026-12-24.

Fonts chosen by the owner: **Inter Tight** for headings and **Nunito** for body text, both free under the SIL Open Font License. Basel, Uniswap's typeface, was considered and dropped because it is paid.

## What Uniswap does, measured

| Element              | Measured                                                                                                                                                                                                                                                                                                          |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Page                 | White background, near-black text `#131313`, secondary text the same black at 63% opacity                                                                                                                                                                                                                         |
| Body text            | 16 px / 24 px, weight 485; labels 14 px, weight 535                                                                                                                                                                                                                                                               |
| Header               | 72 px tall: logo, plain text nav (18 px, active black, others 63%), search field 240 x 36 with radius 20 and a `/` hint, wallet pill on the right                                                                                                                                                                 |
| Swap card            | 480 px wide, centred, about 120 px from the top. Segmented tabs above it: pill group, active tab filled light grey, radius 999                                                                                                                                                                                    |
| Top panel ("Sell")   | White, 1 px border `rgba(19,19,19,0.08)`, radius 20, shadow `0 1px 6px 2px rgba(0,0,0,0.03), 0 1px 2px rgba(0,0,0,0.02)`, padding 16                                                                                                                                                                              |
| Bottom panel ("Buy") | Filled `#F9F9F9`, no border, radius 20                                                                                                                                                                                                                                                                            |
| Flip button          | Small square button with an arrow, overlapping the gap between the panels, white with a soft border                                                                                                                                                                                                               |
| Amount field         | 36 px, weight 485, placeholder `0` at 37%; quick 25%, 50%, 75%, Max chips appear on focus                                                                                                                                                                                                                         |
| Token chip           | Pill: icon, symbol, chevron; white with a soft border. Empty state is a filled accent pill "Select token"                                                                                                                                                                                                         |
| Main button          | Full width, 55 px tall, radius 20; disabled state is grey `#F9F9F9` with 63% text ("Select a token"), active state is the accent colour                                                                                                                                                                           |
| Token picker         | Centred modal about 420 px wide on a dimmed page, radius 24, search field filled `#F9F9F9` radius 16, rows 58 px with icon, name, symbol, balance on the right                                                                                                                                                    |
| Settings             | Popover from a gear icon: rows of label, info icon and a control on the right                                                                                                                                                                                                                                     |
| Review               | Modal: "You're swapping", each side as a large amount with its value and icon, a "Show more" divider, fee and network cost rows, one full-width button                                                                                                                                                            |
| Wallet panel         | Drawer under the wallet pill: account, total value, two tinted action tiles (Send, Receive), recent activity list                                                                                                                                                                                                 |
| Lists and tables     | Rounded header row filled `#F9F9F9`, plain rows, sparklines, green and red for change                                                                                                                                                                                                                             |
| Home, first screen   | Full viewport height: headline ("Swap anytime, anywhere."), the swap card, a line of supporting text, blurred token logos floating around it that sharpen on hover, and "Scroll to learn more" with a chevron at the bottom                                                                                       |
| Home, stats          | Two columns: a 52 px heading and 36 px body text with a pill link on the left; on the right a "protocol stats" pill and a 2 x 2 grid of cards (filled `#F9F9F9`, radius 20, padding 32, dotted background) whose 24 px labels sit above large numbers that roll into place digit by digit when scrolled into view |
| Home, products       | "Built for all the ways you swap" (52 px), then a two-column grid of six cards, radius 32, padding 48, each tinted in its own colour: small icon and label, a 36 px title and text in that colour, a white pill link with an arrow, and an illustration or live preview filling the card's lower or right side    |
| Home, links          | A large heading, then full-width rows separated by thin lines: icon, a large title, a description, an arrow on the right                                                                                                                                                                                          |
| Footer               | Social icons on the left, four link columns on the right, a thin line, copyright and legal links                                                                                                                                                                                                                  |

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
- **Floating tokens, tinted.** The home page keeps Uniswap's floating token logos, but each sits behind tinted glass instead of a blur. Hovering rolls the tint down to show the token and its price; clicking picks it in the swap card.
- **Send, privately.** A Send tab beside Swap and Shield, and a Send tile in the wallet panel: pick a confidential token, paste an address, enter an amount. The recipient can reveal it; everyone else sees only that a transfer happened. Uniswap's wallet sends ordinary tokens in the clear.
- **Progress wording for hidden steps.** "Sealing your amount…", "Revealing your balance…", following the plain-language rule.

### Fonts

- Headings: Inter Tight. Body: Nunito. Both self-hosted through `next/font/google`, so no request goes to Google when the app runs.
- Nunito is rounded, so body text reads softer and friendlier than Uniswap's Basel. Sizes follow the measured scale, with Nunito 400 and 600 standing in for Uniswap's 485 and 535.

### Scope per screen

| TintSwap screen     | Uniswap reference                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Swap                | Swap tab, token picker, settings, review                                                                                                                                                                                                                                                                                                                                                                                                   |
| Shield and unshield | Swap card layout, one token, "Shield" and "Unshield" tabs                                                                                                                                                                                                                                                                                                                                                                                  |
| Faucet              | Token picker rows with a claim button and a "next claim" time                                                                                                                                                                                                                                                                                                                                                                              |
| Portfolio           | Portfolio overview and token table, amounts tinted                                                                                                                                                                                                                                                                                                                                                                                         |
| Wallet panel        | Wallet drawer                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Developers          | Token page layout for addresses and the token list                                                                                                                                                                                                                                                                                                                                                                                         |
| Stats               | Explore stats row and tables                                                                                                                                                                                                                                                                                                                                                                                                               |
| Send                | Wallet panel's Send, as a tab on the swap card                                                                                                                                                                                                                                                                                                                                                                                             |
| Home                | Same sections, order and layout as Uniswap's home page: full-height first screen with the swap card and "Scroll to learn more"; stats (swaps made, wallets, tokens shielded, projects building on TintSwap: counts only, because amounts are hidden by design); "Built for all the ways you trade privately" with six cards (Swap, Shield, Send, Faucet, Portfolio, For builders); link rows (How it works, Developers, GitHub, X); footer |

Not adopted: limit orders, buy and sell with cards, pools and positions, launches, NFTs, cross-chain, charts on token pages.

## Diagram

```
Header ─ logo │ Trade  Faucet  Portfolio  Developers │ search │ privacy lens │ wallet pill
                                    │
                     ┌──────────────▼──────────────┐
                     │ [Swap] [Shield] [Send]  ⚙   │   segmented tabs, settings popover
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
- Illustrations for the product cards are our own, drawn in our colours in the same soft style; Uniswap's artwork is not traced or recoloured.
- Packages added with the first screen: none for fonts (`next/font` ships with Next.js); shadcn primitives as each is first used.

## Verification

- Side-by-side check of the swap card against the measured values above, in light mode, on desktop and a phone-sized screen.
- The review switch shows exactly what an outside observer can read onchain, checked against a real transaction on BSC testnet.
- Accessibility check of press and hold with keyboard and screen reader, and of the reduced-motion fallback.
