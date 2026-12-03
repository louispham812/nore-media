import React from "react";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Application runtime error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main
          style={{
            minHeight: "100vh",
            background: "#000000",
            color: "#f8fafc",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "2rem",
            textAlign: "center",
            fontFamily: "Montserrat, Inter, Segoe UI, sans-serif",
          }}
        >
          <div
            style={{
              maxWidth: "480px",
              width: "100%",
              border: "1px solid rgba(255,255,255,0.16)",
              borderRadius: "20px",
              padding: "2.5rem 2rem",
              background: "rgba(255,255,255,0.04)",
            }}
          >
            <p
              style={{
                fontSize: "0.75rem",
                letterSpacing: "0.22em",
                textTransform: "uppercase",
                color: "#cbd5e1",
                marginBottom: "0.75rem",
              }}
            >
              NORE MEDIA
            </p>
            <h1 style={{ fontSize: "1.5rem", marginBottom: "0.75rem", color: "#ffffff" }}>
              Đã có sự cố hiển thị ngoài ý muốn
            </h1>
            <p style={{ color: "#cbd5e1", fontSize: "0.95rem", marginBottom: "1.75rem" }}>
              Vui lòng tải lại trang hoặc quay về trang chủ để tiếp tục trải nghiệm.
            </p>
            <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center", flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => window.location.reload()}
              >
                Tải lại trang
              </button>
              <a href="/" className="btn btn-secondary">
                Về trang chủ
              </a>
            </div>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
