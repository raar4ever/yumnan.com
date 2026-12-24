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

        {/* Organization Name */}
        <div
          style={{
            fontSize: "48px",
            fontWeight: 700,
            color: "#FFFFFF",
            textAlign: "center",
            maxWidth: "1000px",
            lineHeight: 1.35,
            display: "flex",
          }}
        >
          {ngoName}
        </div>

        {/* Subtitle */}
        <div
          style={{
            marginTop: "20px",
            padding: "10px 30px",
            borderRadius: "999px",
            background: "rgba(200, 164, 93, 0.16)",
            border: "1.5px solid rgba(200, 164, 93, 0.55)",
            color: "#E5C67B",
            fontSize: "26px",
            fontWeight: 700,
            display: "flex",
          }}
        >
          {subtitle}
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
