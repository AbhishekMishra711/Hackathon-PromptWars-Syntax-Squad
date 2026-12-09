import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#1E4EEB",
          borderRadius: 40,
        }}
      >
        <svg width="124" height="124" viewBox="0 0 128 128" fill="none">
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
    ),
    { ...size }
  );
}
