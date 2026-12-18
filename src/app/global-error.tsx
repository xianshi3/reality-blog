"use client";

import { useEffect } from "react";

const cardStyle: React.CSSProperties = {
  position: "relative",
  width: "100%",
  maxWidth: "30rem",
  padding: "2.75rem 2rem 2.25rem",
  textAlign: "center",
  background: "rgba(20, 23, 36, 0.86)",
  border: "1px solid rgba(255, 255, 255, 0.1)",
  borderRadius: "1.5rem",
  boxShadow: "0 24px 60px -20px rgba(0, 0, 0, 0.8)",
  overflow: "hidden",
  color: "#f1f5f9",
  fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
};

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="zh">
      <body style={{ margin: 0 }}>
        <div
          style={{
            minHeight: "100vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "2rem 1rem",
            background:
              "radial-gradient(50rem 34rem at 15% 5%, rgba(148,163,184,.16), transparent 60%), radial-gradient(42rem 30rem at 85% 15%, rgba(120,140,160,.1), transparent 60%), #080a12",
          }}
        >
          <div style={cardStyle}>
            <div
              style={{
                position: "absolute",
                inset: "0 0 auto 0",
                height: 3,
                background: "linear-gradient(90deg, #5b6f85, #7b8ea2, #93a3b3)",
              }}
            />
            <div
              style={{
                display: "inline-block",
                marginBottom: "1.2rem",
                padding: "0.28rem 0.7rem",
                borderRadius: 999,
                fontSize: "0.7rem",
                fontWeight: 700,
                letterSpacing: "0.16em",
                color: "#f87171",
                background: "rgba(239, 68, 68, 0.12)",
                border: "1px solid rgba(248, 113, 113, 0.25)",
              }}
            >
              FATAL ERROR
            </div>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 700, margin: "0 0 0.5rem" }}>
              应用发生严重错误
            </h2>
            <p style={{ fontSize: "0.92rem", lineHeight: 1.65, color: "#a8b0c2", margin: "0 0 0.75rem", wordBreak: "break-word" }}>
              {error.message || "发生未知错误，请稍后重试"}
            </p>
            {error.digest && (
              <p style={{ fontSize: "0.75rem", color: "#6b7280", margin: "0 0 0.75rem" }}>
                错误标识：{error.digest}
              </p>
            )}
            <button
              onClick={reset}
              style={{
                marginTop: "0.75rem",
                padding: "0.65rem 1.4rem",
                borderRadius: 999,
                border: "none",
                fontSize: "0.88rem",
                fontWeight: 600,
                color: "#fff",
                cursor: "pointer",
                background: "linear-gradient(135deg, #465b72, #6d8197)",
                boxShadow: "0 10px 24px -10px rgba(99, 102, 241, 0.65)",
              }}
            >
              重新加载
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
