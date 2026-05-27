// Where to Stay — photo + essentials per hotel, group code call-out, book CTA.

const HOTELS = [
  {
    num: "01",
    name: "The Limelight Boulder",
    rate: "$329 / night",
    address: "2225 Pearl St, Boulder",
    bookUrl: "#",
  },
  {
    num: "02",
    name: "The Moxy Boulder",
    rate: "$249 / night",
    address: "2855 Pearl St, Boulder",
    bookUrl: "#",
  },
];

const TextLinkCta = ({ href, children }) => (
  <a href={href} style={{
    fontFamily: "var(--font-display)",
    fontSize: "1.2rem",
    color: "var(--wine)",
    textDecoration: "none",
    borderBottom: "1px solid var(--terracotta)",
    paddingBottom: 2,
    display: "inline-block",
  }}>{children}</a>
);

const StayPage = () => (
  <div className="page">
    <EditorialIntro
      eyebrow="WHERE TO STAY"
      title="Two places to land"
      lede="Two room blocks in Boulder, both walkable to Pearl Street."
    />

    <CenteredNote>
      Both blocks are held under the code <strong style={{ fontWeight: 500, color: "var(--terracotta)" }}>JMWED</strong>. Blocks release in early August.
    </CenteredNote>

    {HOTELS.map((h) => (
      <section key={h.name} style={{ maxWidth: 880, margin: "0 auto 3.5rem" }}>
        <NumberedHeader num={h.num} title={h.name} />

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "2.5rem", alignItems: "start" }}>
          <Placeholder
            label="EXTERIOR PHOTO"
            hint="3:2 ratio · hotel hero shot"
            height={260}
          />

          <div>
            <p style={{
              fontFamily: "var(--font-display)",
              fontSize: "1.6rem",
              color: "var(--wine)",
              margin: "0 0 0.25rem",
            }}>{h.rate}</p>
            <p className="wf-meta" style={{ color: "var(--sage)", marginBottom: "1.25rem" }}>OUR GROUP RATE</p>

            <p style={{ fontSize: "1.05rem", color: "var(--wine)", margin: 0 }}>{h.address}</p>

            <div style={{ marginTop: "1.5rem" }}>
              <TextLinkCta href={h.bookUrl}>Book your stay →</TextLinkCta>
            </div>
          </div>
        </div>
      </section>
    ))}
  </div>
);

window.StayPage = StayPage;
