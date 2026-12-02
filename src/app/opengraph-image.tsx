import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "StoreDoctor: Shopify Store Checkups & App Savings";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#132030",
          color: "#F5F7F9",
          padding: "56px 64px",
          fontFamily: "system-ui, -apple-system, sans-serif",
          backgroundImage:
            "radial-gradient(circle at 86% 18%, rgba(15, 169, 104, 0.25), transparent 48%), radial-gradient(circle at 14% 88%, rgba(255, 107, 26, 0.16), transparent 44%)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div
            style={{
              width: "52px",
              height: "52px",
              borderRadius: "14px",
              backgroundColor: "#0FA968",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "26px",
              fontWeight: 800,
              color: "#FFFFFF",
            }}
          >
            +
          </div>
          <div style={{ display: "flex", fontSize: "30px", fontWeight: 800 }}>
            <span>Store</span>
            <span style={{ color: "#34D399" }}>Doctor</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "940px" }}>
          <div
            style={{
              fontSize: "58px",
              fontWeight: 800,
              lineHeight: 1.06,
              letterSpacing: "-0.03em",
            }}
          >
            Find what slows your Shopify store down and stop renting expensive apps.
          </div>
          <div style={{ fontSize: "24px", color: "#A8B8CB", lineHeight: 1.4 }}>
            Plain-English health checkups, live product page checks, and one-time custom theme replacements starting from $90.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255,255,255,0.14)",
            paddingTop: "24px",
            fontSize: "20px",
            color: "#A8B8CB",
          }}
        >
          <span>6 Store Checks + Paid App Break-Even Math</span>
          <span style={{ color: "#34D399", fontWeight: 700 }}>
            Custom Shopify Engineering by BuildwithBola
          </span>
        </div>
      </div>
    ),
    { ...size }
  );
}
