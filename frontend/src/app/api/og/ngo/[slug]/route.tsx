import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fetchPublicNgoTenant } from "../../../../../lib/ngoMetadata";

let cachedFontPromise: Promise<ArrayBuffer> | null = null;

function loadAlexandriaFont(): Promise<ArrayBuffer> {
  if (!cachedFontPromise) {
    const fontPath = path.join(process.cwd(), "public", "fonts", "Alexandria-Bold.ttf");
    cachedFontPromise = readFile(fontPath).then((buf) =>
      buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)
    );
  }
  return cachedFontPromise;
}

/**
 * Satori (next/og) shapes individual Arabic words cleanly but lays out words LTR.
 * Rendering each word inside a `row-reverse` flex container restores natural RTL
 * reading order (right-to-left) including multi-line wrapping.
 */
function RtlWords({
  text,
  fontSize,
  color,
  maxWidth = 1000,
  gap = 12,
}: {
  text: string;
  fontSize: number;
  color: string;
  maxWidth?: number;
  gap?: number;
}) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "row-reverse",
        flexWrap: "wrap",
        justifyContent: "center",
        alignItems: "center",
        maxWidth: `${maxWidth}px`,
        columnGap: `${gap}px`,
        rowGap: "8px",
        fontSize: `${fontSize}px`,
        fontWeight: 700,
        color,
        lineHeight: 1.35,
      }}
    >
      {words.map((word, idx) => (
        <span key={`${idx}-${word}`} style={{ display: "flex" }}>
          {word}
        </span>
      ))}
    </div>
  );
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const mode = request.nextUrl.searchParams.get("mode") === "portal" ? "portal" : "beneficiary";
  const versionParam = request.nextUrl.searchParams.get("v");

  const [tenant, fontData] = await Promise.all([
    fetchPublicNgoTenant(slug),
    loadAlexandriaFont(),
  ]);

  const ngoName = tenant?.ngo_name?.trim() || "الجمعية";
  const initial = ngoName.charAt(0) || "ج";
  const subtitle = mode === "beneficiary" ? "تسجيل المستفيدين" : "البوابة العامة";
  const license = tenant?.license_number?.trim() || "";

  const cacheHeader = versionParam
    ? "public, max-age=31536000, immutable"
    : "no-store, no-cache, must-revalidate";

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #0B1F33 0%, #102A43 55%, #1B3A5C 100%)",
          fontFamily: "Alexandria",
          padding: "48px",
          position: "relative",
        }}
      >
        {/* Inner refined gold frame */}
        <div
          style={{
            position: "absolute",
            top: "24px",
            left: "24px",
            right: "24px",
            bottom: "24px",
            border: "2px solid rgba(200, 164, 93, 0.35)",
            borderRadius: "28px",
            display: "flex",
          }}
        />

        {/* Organization First-Letter Emblem */}
        <div
          style={{
            width: "152px",
            height: "152px",
            borderRadius: "36px",
            background: "#FFFFFF",
            border: "4px solid #C8A45D",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "76px",
            fontWeight: 700,
            color: "#102A43",
            marginBottom: "28px",
            boxShadow: "0 16px 40px rgba(0, 0, 0, 0.25)",
          }}
        >
          {initial}
        </div>

        {/* Organization Name (Proper RTL word order) */}
        <RtlWords text={ngoName} fontSize={48} color="#FFFFFF" maxWidth={1000} gap={14} />

        {/* Subtitle (Proper RTL word order) */}
        <div
          style={{
            marginTop: "22px",
            padding: "10px 32px",
            borderRadius: "999px",
            background: "rgba(200, 164, 93, 0.16)",
            border: "1.5px solid rgba(200, 164, 93, 0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <RtlWords text={subtitle} fontSize={26} color="#E5C67B" maxWidth={600} gap={10} />
        </div>

        {license ? (
          <div
            style={{
              marginTop: "18px",
              color: "#CBD5E1",
              fontSize: "20px",
              display: "flex",
            }}
          >
            {license}
          </div>
        ) : null}
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [
        {
          name: "Alexandria",
          data: fontData,
          style: "normal",
          weight: 700,
        },
      ],
      headers: {
        "Cache-Control": cacheHeader,
      },
    }
  );
}
