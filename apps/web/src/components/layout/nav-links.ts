import { layoutCopy } from "./copy";

export interface NavLink {
  href: string;
  label: string;
}

export interface NavGroup {
  label: string;
  href: string;
  listLabel: string;
  items: readonly NavLink[];
}

export const TRADE: NavGroup = {
  label: layoutCopy.trade,
  href: "/swap",
  listLabel: layoutCopy.tradeMenu.label,
  items: [
    { href: "/swap", label: layoutCopy.tradeMenu.swap },
    { href: "/limit", label: layoutCopy.tradeMenu.limit },
    { href: "/scheduled", label: layoutCopy.tradeMenu.scheduled },
  ],
};

export const PORTFOLIO: NavGroup = {
  label: layoutCopy.portfolio,
  href: "/portfolio",
  listLabel: layoutCopy.portfolioMenu.label,
  items: [
    { href: "/portfolio/overview", label: layoutCopy.portfolioMenu.overview },
    { href: "/portfolio/tokens", label: layoutCopy.portfolioMenu.tokens },
    { href: "/portfolio/activity", label: layoutCopy.portfolioMenu.activity },
  ],
};

export const PRIVACY: NavGroup = {
  label: layoutCopy.privacy,
  href: "/privacy",
  listLabel: layoutCopy.privacyMenu.label,
  items: [
    { href: "/privacy", label: layoutCopy.privacyMenu.whatOthersSee },
    { href: "/sharing", label: layoutCopy.privacyMenu.sharing },
    { href: "/proofs", label: layoutCopy.privacyMenu.proofs },
  ],
};

export const SHIELD: NavLink = { href: "/shield", label: layoutCopy.shield };
export const SEND: NavLink = { href: "/send", label: layoutCopy.send };
export const DEVELOPERS: NavLink = { href: "/developers", label: layoutCopy.developers };
export const FAUCET: NavLink = { href: "/faucet", label: layoutCopy.faucet };
const HOW_IT_WORKS: NavLink = { href: "/how-it-works", label: layoutCopy.howItWorks };
const START: NavLink = { href: "/start", label: layoutCopy.start };

type SideMenuEntry = NavGroup | NavLink;

export const SIDE_MENU: readonly SideMenuEntry[] = [
  TRADE,
  SHIELD,
  SEND,
  PORTFOLIO,
  PRIVACY,
  DEVELOPERS,
  FAUCET,
  HOW_IT_WORKS,
  START,
];

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
