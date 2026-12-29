import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { layoutCopy } from "@/components/layout/copy";
import { BRAND_INK, BRAND_PAPER, brandCoinDataUri } from "@/config/brand";
import { siteConfig } from "@/config/site";
import { landingCopy } from "@/features/landing";
import { shareCopy } from "./copy";

export const alt = shareCopy.alt;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const COINS = [
  { file: "btc.svg", type: "svg+xml", left: 820, top: 70, size: 150, blur: 10 },
  { file: "eth.svg", type: "svg+xml", left: 1010, top: 210, size: 110, blur: 7 },
  { file: "xau.png", type: "png", left: 760, top: 330, size: 120, blur: 9 },
  { file: "bnb.svg", type: "svg+xml", left: 960, top: 420, size: 140, blur: 12 },
  { file: "tsla.svg", type: "svg+xml", left: 1080, top: 40, size: 80, blur: 10 },
  { file: "usdt.svg", type: "svg+xml", left: 900, top: 560, size: 90, blur: 8 },
];

async function blurredCoin(file: string, type: string, blur: number) {
  const data = await readFile(join(process.cwd(), "public/tokens", file));
  const pad = blur * 3;
  const box = 100 + pad * 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${box} ${box}"><defs><filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${blur}"/></filter><clipPath id="c"><circle cx="50" cy="50" r="50"/></clipPath></defs><g filter="url(#b)" transform="translate(${pad} ${pad})"><image href="data:image/${type};base64,${data.toString("base64")}" width="100" height="100" clip-path="url(#c)"/></g></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

export default async function OpenGraphImage() {
  const font = await readFile(join(process.cwd(), "assets/inter-tight-latin-600-normal.woff"));
  const coins = await Promise.all(
    COINS.map(async (coin) => ({
      ...coin,
      src: await blurredCoin(coin.file, coin.type, coin.blur),
    }))
  );
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "72px 80px",
        background: BRAND_PAPER,
        color: BRAND_INK,
        fontFamily: "Inter Tight",
        position: "relative",
      }}
    >
      {coins.map((coin) => {
        const scale = (100 + coin.blur * 6) / 100;
        return (
          <img
            key={coin.file}
            src={coin.src}
            width={coin.size * scale}
            height={coin.size * scale}
            alt=""
            style={{
              position: "absolute",
              left: coin.left - (coin.size * (scale - 1)) / 2,
              top: coin.top - (coin.size * (scale - 1)) / 2,
              opacity: 0.85,
            }}
          />
        );
      })}
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <img src={brandCoinDataUri(BRAND_INK)} width={72} height={72} alt="" />
        <span style={{ fontSize: 44, letterSpacing: -1.5 }}>{layoutCopy.brand.name}</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            fontSize: 92,
            lineHeight: 1.05,
            letterSpacing: -3.5,
          }}
        >
          <span>{landingCopy.headlineLead.join(" ")}</span>
          <div style={{ display: "flex", marginTop: 14 }}>
            <span
              style={{
                background: BRAND_INK,
                color: BRAND_PAPER,
                borderRadius: 999,
                padding: "4px 36px 14px",
              }}
            >
              {landingCopy.headlineSpotlight}
            </span>
          </div>
        </div>
        <span style={{ fontSize: 30, maxWidth: 640, lineHeight: 1.3, opacity: 0.62 }}>
          {siteConfig.description}
        </span>
      </div>
    </div>,
    { ...size, fonts: [{ name: "Inter Tight", data: font, weight: 600, style: "normal" }] }
  );
}
