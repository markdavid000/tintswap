# How TintSwap will look and feel, in plain English

- **Status:** Proposed
- **Technical version:** [ADR-2026-12-26-ui-direction.md](ADR-2026-12-26-ui-direction.md)

## What is the problem?

People who trade crypto already know how Uniswap looks and works. If TintSwap feels the same, they can use it straight away. But TintSwap's big difference, hiding how much you trade and hold, has nothing to copy, so it needs its own look.

## What are we doing about it?

We use Uniswap's clean, soft layout for the screens we share with it: the swap box, the token list, the settings, the review step, the wallet panel, and the home page that continues below the swap box when you scroll. We use our own colours, logo and pictures.

For hidden amounts we design our own "tint": amounts sit behind a tinted-glass layer, like a car window. You press and hold to roll the window down and see your own number. Before you confirm a swap, you can flip to "what everyone else sees" and watch your amounts disappear. One switch at the top hides every number on screen, for when you share your screen. You can also send confidential tokens to anyone: they can see the amount, nobody else can.

## What changes for people?

TintSwap feels familiar from the first click, and the privacy is something you can see and try, not a line of small print.

## What could go wrong?

Body text uses Nunito, which is free but rounder than Uniswap's font, so it feels a little softer. The tint effects must also work for people who use a keyboard or prefer less motion, so each has a simpler version.
