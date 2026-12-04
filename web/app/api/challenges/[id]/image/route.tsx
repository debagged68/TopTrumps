import { ImageResponse } from "next/og";
import sharp from "sharp";
import { cardArtwork } from "../../../../../lib/packs";
import { join } from "node:path";
import {
  publicCardPreview,
  PRIVATE_HEADERS,
  IdParams,
} from "../../../../../lib/challenge-http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(_req: Request, { params }: IdParams) {
  const card = await publicCardPreview((await params).id);
  if (!card)
    return new Response("Unavailable", {
      status: 404,
      headers: PRIVATE_HEADERS,
    });
  const artwork = cardArtwork(card.id, card.speaker);
  const art = await sharp(join(process.cwd(), "public", artwork.src))
    .resize({ width: 330, height: 500, fit: "inside" })
    .png()
    .toBuffer();
  const image = new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          width: "100%",
          height: "100%",
          background: "#102b31",
          padding: 30,
          color: "#192b33",
        }}
      >
        <div
          style={{
            display: "flex",
            width: "100%",
            border: "5px solid #cca453",
            borderRadius: 20,
            background: "#fff5df",
            padding: 30,
            gap: 35,
          }}
        >
          <img
            src={`data:image/png;base64,${art.toString("base64")}`}
            width="330"
            height="500"
            style={{ objectFit: "contain" }}
            alt=""
          />
          <div
            style={{
              display: "flex",
              flex: 1,
              flexDirection: "column",
              justifyContent: "center",
            }}
          >
            <div style={{ display: "flex", fontSize: 24, marginBottom: 20 }}>
              TrumpThatQuote.com · YOUR MOVE
            </div>
            <div
              style={{
                display: "flex",
                fontSize:
                  card.front.length > 500
                    ? 23
                    : card.front.length > 300
                      ? 29
                      : 38,
              }}
            >{`“${card.front}”`}</div>
            <div style={{ display: "flex", fontSize: 22, marginTop: 22 }}>
              {card.speaker || "Donald Trump"}
            </div>
            {card.sourceUrl && (
              <div style={{ display: "flex", fontSize: 19, marginTop: 8 }}>
                {`Verified quote · ${new URL(card.sourceUrl).hostname.replace(/^www\./, "")}`}
              </div>
            )}
            <div style={{ display: "flex", fontSize: 23, marginTop: 20 }}>
              Which sin have I chosen?
            </div>
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
  const jpeg = await sharp(Buffer.from(await image.arrayBuffer())).jpeg({ quality: 82 }).toBuffer();
  return new Response(new Uint8Array(jpeg), {
    headers: { ...PRIVATE_HEADERS, "Content-Type": "image/jpeg" },
  });
}
