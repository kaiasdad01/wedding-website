// FAQ — grouped by topic with a sticky category index sidebar (matches Boulder).

const FAQS = [
  {
    q: "What's the dress code?",
    a: "Garden formal — think suits, midi/maxi dresses, warm-toned florals. Comfortable shoes for the welcome party (you'll be on your feet outdoors)."
  },
  {
    q: "Are kids invited?",
    a: "We adore your kids and are doing an adults-only celebration. Happy to help arrange a sitter in Boulder if you'd like — just ask."
  },
  {
    q: "Can I bring a plus-one?",
    a: "If your invitation names one, absolutely yes. Otherwise we're keeping it intimate so we can spend real time with everyone."
  },
  {
    q: "What's the weather like in late September?",
    a: "Boulder is usually 70s during the day and 40s–50s at night. Bring a layer — the welcome party and after-party are partly outside."
  },
  {
    q: "Do I need a car?",
    a: "Not really. Both hotels are walkable to Pearl Street and we'll run shuttles to and from the ceremony. The Limelight has free bike rentals if you want to roam."
  },
  {
    q: "Is there a registry?",
    a: "Your presence is the present. If you'd still like to send something, our registry is linked from the homepage."
  },
  {
    q: "What if I'm feeling under the weather?",
    a: "Please don't come if you're sick — we'd much rather catch up later. No tests or masks required otherwise."
  },
];

const FAQ_GROUPS = [
  { num: "01", name: "Logistics", items: [FAQS[4], FAQS[3]] },              // car, weather
  { num: "02", name: "The Day Itself", items: [FAQS[0], FAQS[6]] },         // dress, illness
  { num: "03", name: "Guest List & Gifts", items: [FAQS[2], FAQS[1], FAQS[5]] }, // plus-ones, kids, registry
];

const AccordionItem = ({ q, a, open, onToggle, idx, total }) => (
  <div style={{
    borderTop: "1px solid var(--sage)",
    borderBottom: idx === total - 1 ? "1px solid var(--sage)" : "none",
  }}>
    <button
      onClick={onToggle}
      style={{
        width: "100%",
        background: "transparent",
        border: "none",
        textAlign: "left",
        cursor: "pointer",
        padding: "1.1rem 0.25rem",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: "1rem",
        fontFamily: "var(--font-display)",
        fontSize: "1.2rem",
        color: "var(--wine)",
        letterSpacing: "0.01em",
      }}
    >
      <span>{q}</span>
      <span style={{
        fontFamily: "var(--font-body)",
        fontSize: "1.4rem",
        color: "var(--terracotta)",
        transform: open ? "rotate(45deg)" : "rotate(0)",
        transition: "transform .25s ease",
        display: "inline-block",
        flexShrink: 0,
        lineHeight: 1,
      }}>+</span>
    </button>
    {open ? (
      <div style={{
        padding: "0 0.25rem 1.25rem",
        fontSize: "1.05rem",
        color: "var(--wine)",
        lineHeight: 1.7,
        maxWidth: 620,
      }}>{a}</div>
    ) : null}
  </div>
);

const FaqPage = () => {
  const [open, setOpen] = React.useState({ k: "01-0" });
  const [activeGroup, setActiveGroup] = React.useState(FAQ_GROUPS[0].num);

  // Scroll-spy: highlight whichever group is in view
  React.useEffect(() => {
    const els = FAQ_GROUPS
      .map(g => document.getElementById(`faq-group-${g.num}`))
      .filter(Boolean);
    if (!els.length) return;
    const io = new IntersectionObserver((entries) => {
      const visible = entries
        .filter(e => e.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (visible) setActiveGroup(visible.target.dataset.groupNum);
    }, { rootMargin: "-30% 0px -55% 0px", threshold: 0 });
    els.forEach(el => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div className="page">
      <EditorialIntro
        eyebrow="FREQUENTLY ASKED"
        title="Questions, answered"
        lede="Grouped a few ways. Email us if there's anything else we missed."
      />

      <div style={{
        display: "grid",
        gridTemplateColumns: "200px 1fr",
        gap: "3rem",
        maxWidth: 1040,
        margin: "0 auto",
        alignItems: "start",
      }}>
        {/* Sticky category index — same pattern as Boulder */}
        <aside style={{
          position: "sticky",
          top: 90,
          alignSelf: "start",
          paddingRight: "1rem",
          borderRight: "1px solid var(--sage)",
        }}>
          <div className="wf-meta" style={{ marginBottom: "1rem", color: "var(--terracotta)" }}>CATEGORY</div>
          <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {FAQ_GROUPS.map((g, i) => {
              const active = activeGroup === g.num;
              return (
                <li key={g.num} style={{
                  padding: "0.5rem 0",
                  borderTop: "1px solid rgba(122,143,122,0.4)",
                  borderBottom: i === FAQ_GROUPS.length - 1 ? "1px solid rgba(122,143,122,0.4)" : "none",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "baseline",
                  fontFamily: "var(--font-body)",
                  fontSize: "1rem",
                  color: "var(--wine)",
                }}>
                  <a
                    href={`#faq-group-${g.num}`}
                    onClick={() => setActiveGroup(g.num)}
                    style={{
                      fontStyle: active ? "normal" : "italic",
                      color: "var(--wine)",
                      textDecoration: "none",
                    }}
                  >{g.name}</a>
                  <span style={{
                    fontSize: "0.8rem",
                    color: active ? "var(--terracotta)" : "var(--sage)",
                  }}>{g.items.length}</span>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Grouped accordion content */}
        <div>
          {FAQ_GROUPS.map((g) => (
            <section
              key={g.num}
              id={`faq-group-${g.num}`}
              data-group-num={g.num}
              style={{ marginBottom: "2.75rem", scrollMarginTop: "5rem" }}
            >
              <NumberedHeader
                num={g.num}
                title={g.name}
                rightMeta={`${g.items.length} ${g.items.length === 1 ? "question" : "questions"}`}
              />

              <div>
                {g.items.map((f, i) => {
                  const key = `${g.num}-${i}`;
                  return (
                    <AccordionItem
                      key={key}
                      idx={i}
                      total={g.items.length}
                      q={f.q}
                      a={f.a}
                      open={open.k === key}
                      onToggle={() => setOpen({ k: open.k === key ? null : key })}
                    />
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>

      {/* Email fallback */}
      <div style={{ maxWidth: 540, margin: "3rem auto 0", textAlign: "center" }}>
        <div className="wf-meta" style={{ color: "var(--sage)", marginBottom: "0.5rem" }}>STILL CURIOUS?</div>
        <p style={{ fontStyle: "italic", color: "var(--wine)", margin: 0, fontSize: "1.05rem" }}>
          Email us at <a href="mailto:jillianmattco@gmail.com" style={{
            color: "var(--wine)",
            borderBottom: "1px solid var(--terracotta)",
            textDecoration: "none",
          }}>jillianmattco@gmail.com</a> and we'll get back to you.
        </p>
      </div>
    </div>
  );
};

window.FaqPage = FaqPage;
