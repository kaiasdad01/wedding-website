// RSVP — on-brand landing card that links out to RSVPify in a new tab.

const RsvpPage = () => (
  <div className="page">
    <div style={{ textAlign: "center", marginBottom: "2.5rem" }}>
      <div className="wf-meta" style={{ color: "var(--sage)", marginBottom: "0.6rem" }}>WE HOPE YOU CAN JOIN US</div>
      <h1 style={{
        fontFamily: "var(--font-display)",
        fontSize: "clamp(2.4rem, 4vw, 3.4rem)",
        color: "var(--wine)",
        margin: 0,
        letterSpacing: "0.01em",
        lineHeight: 1.05,
      }}>RSVP</h1>
    </div>

    <div style={{
      maxWidth: 640, margin: "0 auto",
      border: "1px solid var(--sage)",
      padding: "3rem 2rem",
      textAlign: "center",
      position: "relative",
      background: "var(--cream)",
    }}>
      <div style={{ display: "flex", justifyContent: "center", gap: "1.5rem", marginBottom: "1.5rem" }}>
        <LineIllo label="envelope" w={70} h={56} />
      </div>

      <p style={{
        fontFamily: "var(--font-display)",
        fontSize: "1.5rem",
        color: "var(--wine)",
        lineHeight: 1.3,
        margin: "0 0 1rem",
      }}>
        Kindly reply by July 15, 2026
      </p>
      <p style={{ fontStyle: "italic", color: "var(--sage)", margin: "0 0 2rem" }}>
        We'll ask which events you can join, meal preferences, and any allergies.<br />
        Takes about two minutes.
      </p>

      <a
        href="#"
        target="_blank"
        rel="noopener noreferrer"
        className="wf-btn wf-btn--solid"
        style={{ padding: "0.9rem 2.4rem", fontSize: "1.1rem" }}
      >
        Reply to our invitation
      </a>
      <div style={{ marginTop: "0.75rem" }}>
        <span className="wf-meta">opens RSVPify in a new tab ↗</span>
      </div>

      <div style={{ marginTop: "2rem", paddingTop: "1.5rem", borderTop: "1px dashed var(--sage)" }}>
        <span className="wf-eyebrow">Need to update an existing reply?</span><br />
        <a href="#" style={{ color: "var(--wine)", textDecoration: "underline", textUnderlineOffset: 3 }}>
          Edit your RSVP →
        </a>
      </div>
    </div>
  </div>
);

window.RsvpPage = RsvpPage;
