// Shared editorial primitives — used across Stay, Boulder, RSVP, and FAQ
// for a consistent visual vocabulary.

function EditorialIntro({ eyebrow, title, lede }) {
  return (
    <div style={{ maxWidth: 720, margin: "0 auto", textAlign: "center", padding: "1rem 0 2.5rem" }}>
      <div className="wf-meta" style={{ color: "var(--sage)", marginBottom: "0.6rem" }}>{eyebrow}</div>
      <h1 style={{
        fontFamily: "var(--font-display)",
        fontSize: "clamp(2.4rem, 4vw, 3.4rem)",
        color: "var(--wine)",
        margin: "0 0 0.75rem",
        letterSpacing: "0.01em",
        lineHeight: 1.05,
      }}>{title}</h1>
      {lede ? (
        <p style={{ fontStyle: "italic", fontSize: "1.2rem", color: "var(--wine)", margin: "0 auto", maxWidth: 540 }}>
          {lede}
        </p>
      ) : null}
    </div>
  );
}

function CenteredNote({ children, maxWidth = 720 }) {
  return (
    <p style={{
      maxWidth, margin: "0 auto 3rem",
      fontSize: "1.05rem", color: "var(--wine)", lineHeight: 1.7, textAlign: "center",
    }}>{children}</p>
  );
}

function NumberedHeader({ num, title, rightMeta }) {
  return (
    <div style={{ display: "flex", alignItems: "baseline", gap: "0.75rem", marginBottom: "1.5rem" }}>
      <span className="wf-meta" style={{ color: "var(--terracotta)" }}>{num}</span>
      <h2 style={{
        fontFamily: "var(--font-display)",
        fontSize: "clamp(1.6rem, 2.5vw, 2rem)",
        color: "var(--wine)",
        margin: 0,
        letterSpacing: "0.01em",
        fontWeight: "normal",
      }}>{title}</h2>
      <span style={{ flex: 1, height: 1, background: "var(--sage)", opacity: 0.4, alignSelf: "center" }}></span>
      {rightMeta ? <span className="wf-eyebrow" style={{ whiteSpace: "nowrap" }}>{rightMeta}</span> : null}
    </div>
  );
}

const Placeholder = ({ label, hint, height, style }) => (
  <div className="ph" style={{ height: height || undefined, ...style }}>
    <div>
      {label}
      {hint ? <small>{hint}</small> : null}
    </div>
  </div>
);

const LineIllo = ({ label, w = 96, h = 96 }) => (
  <div style={{
    width: w, height: h,
    border: "1.5px dashed var(--ink)",
    borderRadius: 6,
    display: "flex", alignItems: "center", justifyContent: "center",
    fontFamily: "var(--font-mono)",
    fontSize: "0.6rem",
    color: "var(--ink)",
    letterSpacing: "0.15em",
    textTransform: "uppercase",
    textAlign: "center",
    background:
      "repeating-linear-gradient(45deg, transparent 0 6px, rgba(42,26,29,0.06) 6px 7px)",
    padding: 4,
    lineHeight: 1.1,
  }}>{label}</div>
);

Object.assign(window, {
  EditorialIntro, CenteredNote, NumberedHeader, Placeholder, LineIllo,
});
