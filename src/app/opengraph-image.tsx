import { ImageResponse } from "next/og";

export const alt = "Eventwise — Plan, check and finalize your event";
export const size = { width: 1200, height: 630 };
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
          background: "#F8FAFC",
          padding: "72px 84px",
          border: "1px solid #E2E8F0",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: 18,
              background: "#1E4EEB",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width="52" height="52" viewBox="0 0 128 128" fill="none">
              <path
                d="M84 30H42C38.6863 30 36 32.6863 36 36V92C36 95.3137 38.6863 98 42 98H84"
                stroke="#FFFFFF"
                strokeWidth="14"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M46 66L60 79L87 52"
                stroke="#FFFFFF"
                strokeWidth="14"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M81 58L87 52"
                stroke="#F5B027"
                strokeWidth="14"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <div
            style={{
              fontSize: 44,
              fontWeight: 700,
              color: "#0F1E3D",
              letterSpacing: "-0.02em",
            }}
          >
            Eventwise
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div
            style={{
              fontSize: 60,
              fontWeight: 700,
              color: "#0F1E3D",
              lineHeight: 1.12,
              letterSpacing: "-0.03em",
              maxWidth: 920,
            }}
          >
            Plan, check and finalize your event without guesswork.
          </div>
          <div
            style={{
              fontSize: 26,
              color: "#475569",
              maxWidth: 820,
              lineHeight: 1.4,
            }}
          >
            Build a verified schedule, real-vendor budget table, and checklist —
            checked for budget math and timing overlaps before you commit.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: 28,
            fontSize: 20,
            color: "#1E4EEB",
            fontWeight: 600,
          }}
        >
          <span>Schedule Timeline</span>
          <span>·</span>
          <span>Live Vendor Search</span>
          <span>·</span>
          <span>Word & PDF Export</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
