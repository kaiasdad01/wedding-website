// What to do in Boulder — sticky sidebar index + categorized list with inline pick badges.

const BOULDER_INTRO = {
  eyebrow: "EXPLORE WITH US",
  title: "Our Favorites in Boulder",
  lede: "We've spent years falling in love with this place. Here's where we actually go.",
};

const GETTING_AROUND = "Pearl Street is the main drag — a pedestrian-only stretch lined with shops, restaurants, and bars, and very easy to spend an afternoon on. It's about a 15-minute walk from the hotel. The Limelight also has free bike rentals, and Boulder is one of the most bikeable cities in the country, so most of our picks are accessible on two wheels. Ubers are readily available too if you'd rather not think about it.";

const SECTIONS = [
  {
    name: "Restaurants",
    items: [
      { name: "Blackbelly", neighborhood: "East Boulder", note: "Farm-to-table done right. One of our go-tos for a special dinner." },
      { name: "Santo", neighborhood: "North Boulder", note: "New Mexican comfort food. Get the enchiladas. Trust us." },
      { name: "The Toad", neighborhood: "North Boulder", note: "Neighborhood spot, great vibe, no pretense." },
      { name: "Pizzeria Alberico", neighborhood: "Pearl Street", note: "She orders the arancini and a Braulio spritz every time.", pick: "jillian" },
      { name: "Barchetta", neighborhood: "Pearl Street", note: "Pour-your-own drink wall. Need we say more.", pick: "matt" },
      { name: "Tacos Ay Ay Ay", neighborhood: "South Boulder", note: "Best hole-in-the-wall Mexican in Boulder. Go hungry. Breakfast burritos are a thing here." },
      { name: "Le Frigo", neighborhood: "Pearl Street", note: "A French sandwich shop with a cheese cave and basically every European product you didn't know you needed." },
      { name: "Sherpas", neighborhood: "University Hill", note: "Indian and Nepali food with incredible chai and a great patio." },
      { name: "Rosetta Hall", neighborhood: "Pearl Street", note: "Food hall with a rotating lineup of local vendors and a rooftop bar with some of the best Flatiron views in town." },
      { name: "Dushanbe Teahouse", neighborhood: "Boulder Creek", note: "In 1987, Boulder's sister city in Tajikistan hand-built a Persian teahouse using 40 artisans and no power tools, packed it into 200 crates, and shipped it here as a gift. It sat in storage for nearly a decade before finally opening in 1998. The only authentic Persian teahouse in the Western Hemisphere. Great for lunch or brunch — and afternoon tea if you have time.", pick: "both" },
      { name: "The Buff", neighborhood: "North Boulder", note: "Boulder's quintessential brunch spot, open since 1995. Expect a line on weekends. 99-cent mimosas and Bloody Marys don't hurt." },
      { name: "Rincon Argentino", neighborhood: "Pearl Street", note: "A family-run Argentine spot that's become a Boulder legend. Matt's order is always the empanadas.", pick: "matt" },
    ],
  },
  {
    name: "Bars",
    items: [
      { name: "Avery Brewing", neighborhood: "East Boulder", note: "Colorado craft beer institution, with a food menu that's legitimately great." },
      { name: "Flats Beer Garden", neighborhood: "North Boulder", note: "Outdoor, casual, perfect for an afternoon." },
      { name: "Bitter Bar", neighborhood: "North Boulder", note: "Classic cocktail bar, great list." },
      { name: "Rosetta Hall Rooftop", neighborhood: "Pearl Street", note: "See restaurants above — but worth a second mention for the Flatiron views from the rooftop." },
      { name: "Foxglove", neighborhood: "Lafayette (15 min drive)", note: "Worth the short drive. More intimate, a little hidden, great cocktails.", pick: "both" },
    ],
  },
  {
    name: "Coffee",
    items: [
      { name: "BoxCar", neighborhood: "Pearl Street", note: "A Boulder institution. Their Pearl Street cafe is the flagship, with French-inspired pastries baked in-house." },
      { name: "Süti & Co.", neighborhood: "Just off Pearl", note: "A Scandinavian cafe tucked into a converted historic home. Danish butter shortbreads, seasonal lattes. Cozy and intentional." },
      { name: "Creature Comforts", neighborhood: "Pearl Street", note: "All-day cafe with great coffee, beer, wine, Japanese-inspired pastries, and a no-tipping policy. Stays open later than most." },
      { name: "Moxie", neighborhood: "North Boulder", note: "James Beard-nominated bakery milling its own heirloom grains on-site. Get a sourdough loaf and an almond croissant. Go early — things sell out.", pick: "both" },
    ],
  },
  {
    name: "Hiking",
    intro: "Trails are basically everywhere here. A few we love:",
    items: [
      { name: "Sanitas", neighborhood: "Mt Sanitas Trailhead", note: "Boulder classic. A little steep, very rewarding." },
      { name: "Shanahan Ridge", neighborhood: "South Boulder", note: "Quieter, beautiful views." },
      { name: "Enchanted Mesa", neighborhood: "Chautauqua", note: "Starts behind the Chautauqua auditorium. ~2.5 miles, easy, wide path through pine forest with Flatiron views the whole way. Our go-to for people who aren't big hikers.", pick: "both" },
      { name: "Dry Creek", neighborhood: "South Boulder", note: "Easy and lovely. Good if you're easing into altitude." },
      { name: "Indian Peaks Wilderness", neighborhood: "Nederland (45 min drive)", note: "Bigger commitment, bigger payoff." },
    ],
  },
  {
    name: "Half-Day Trips",
    items: [
      { name: "Gold Hill", neighborhood: "20 min up a dirt road", note: "A tiny gold rush town. Get lunch at the Gold Hill Inn or grab something from the general store and sit outside." },
      { name: "Nederland", neighborhood: "30 min west", note: "Our closest mountain town. Hike, wander, and grab lunch at Crosscut Pizza." },
      { name: "Rocky Mountain National Park", neighborhood: "1 hour", note: "An hour from Boulder. The big one." },
    ],
  },
  {
    name: "Go Further",
    intro: "Late September is peak fall color in Colorado. If you're staying longer, you're in luck.",
    items: [
      { name: "Buena Vista", neighborhood: "2.5 hours", note: "Hot springs, mountain air, classic Colorado." },
      { name: "Steamboat Springs", neighborhood: "3 hours", note: "Charming town, beautiful in fall." },
      { name: "Crested Butte", neighborhood: "4 hours", note: "One of the best fall color destinations in the state." },
      { name: "Telluride + Ouray", neighborhood: "6 hours", note: "Worth every minute. Drive the Million Dollar Highway when the aspens are gold. One of the most beautiful things you'll ever see.", pick: "both" },
    ],
  },
];

const PICK_BADGE = {
  matt:    { bg: "var(--wine)",       fg: "var(--cream)", label: "Matt's Pick" },
  jillian: { bg: "var(--terracotta)", fg: "var(--cream)", label: "Jillian's Pick" },
  both:    { bg: "var(--gold)",       fg: "var(--wine)",  label: "Don't Miss" },
};

const PickBadge = ({ pick }) => {
  const cfg = PICK_BADGE[pick];
  if (!cfg) return null;
  return (
    <span style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 4,
      background: cfg.bg,
      color: cfg.fg,
      fontFamily: "var(--font-body)",
      fontSize: "0.65rem",
      fontWeight: 500,
      letterSpacing: "0.12em",
      textTransform: "uppercase",
      padding: "3px 8px 3px 7px",
      whiteSpace: "nowrap",
      verticalAlign: "1px",
    }}>
      <span style={{ fontSize: "0.7rem", lineHeight: 1 }}>★</span> {cfg.label}
    </span>
  );
};

const BoulderPage = () => (
  <div className="page">
    {/* Intro band */}
    <div style={{ maxWidth: 900, margin: "0 auto 3rem", textAlign: "center" }}>
      <div className="wf-meta" style={{ color: "var(--sage)", marginBottom: "0.6rem" }}>{BOULDER_INTRO.eyebrow}</div>
      <h1 style={{
        fontFamily: "var(--font-display)",
        fontSize: "clamp(2.4rem, 4vw, 3.4rem)",
        color: "var(--wine)",
        margin: "0 0 0.75rem",
        letterSpacing: "0.01em",
        lineHeight: 1.05,
      }}>{BOULDER_INTRO.title}</h1>
      <p style={{ fontStyle: "italic", fontSize: "1.2rem", color: "var(--wine)", margin: "0 auto", maxWidth: 540 }}>{BOULDER_INTRO.lede}</p>
    </div>

    {/* Getting around */}
    <p style={{
      maxWidth: 720, margin: "0 auto 3rem",
      fontSize: "1.05rem", color: "var(--wine)", lineHeight: 1.7, textAlign: "center",
    }}>{GETTING_AROUND}</p>

    {/* Badge legend */}
    <div style={{
      display: "flex", justifyContent: "center",
      gap: "0.75rem", flexWrap: "wrap",
      maxWidth: 720, margin: "0 auto 3rem",
      paddingTop: "1rem", paddingBottom: "1rem",
      borderTop: "1px solid var(--sage)",
      borderBottom: "1px solid var(--sage)",
    }}>
      <span className="wf-meta" style={{ color: "var(--sage)", alignSelf: "center" }}>OUR PICKS</span>
      <PickBadge pick="jillian" />
      <PickBadge pick="matt" />
      <PickBadge pick="both" />
    </div>

    {/* Sidebar + main */}
    <div style={{
      display: "grid",
      gridTemplateColumns: "200px 1fr",
      gap: "3rem",
      maxWidth: 1100,
      margin: "0 auto",
      alignItems: "start",
    }}>
      {/* Sticky category index */}
      <aside style={{
        position: "sticky",
        top: 90,
        alignSelf: "start",
        paddingRight: "1rem",
        borderRight: "1px solid var(--sage)",
      }}>
        <div className="wf-meta" style={{ marginBottom: "1rem", color: "var(--terracotta)" }}>CATEGORY</div>
        <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {SECTIONS.map((s, i) => (
            <li key={s.name} style={{
              padding: "0.5rem 0",
              borderTop: "1px solid rgba(122,143,122,0.4)",
              borderBottom: i === SECTIONS.length - 1 ? "1px solid rgba(122,143,122,0.4)" : "none",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
              fontFamily: "var(--font-body)",
              fontSize: "1rem",
              color: "var(--wine)",
            }}>
              <span style={{ fontStyle: "italic" }}>{s.name}</span>
              <span style={{ fontSize: "0.8rem", color: "var(--sage)" }}>{s.items.length}</span>
            </li>
          ))}
        </ul>
      </aside>

      {/* Main */}
      <div>
        {SECTIONS.map((sec, si) => (
          <section key={sec.name} style={{ marginBottom: "3rem" }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: "0.75rem", marginBottom: sec.intro ? "0.4rem" : "1.25rem" }}>
              <span className="wf-meta" style={{ color: "var(--terracotta)" }}>0{si + 1}</span>
              <h2 style={{
                fontFamily: "var(--font-display)",
                fontSize: "1.6rem",
                color: "var(--wine)",
                margin: 0,
                letterSpacing: "0.01em",
                fontWeight: "normal",
              }}>{sec.name}</h2>
              <span style={{ flex: 1, height: 1, background: "var(--sage)", opacity: 0.4 }}></span>
            </div>
            {sec.intro ? (
              <p style={{ fontStyle: "italic", color: "var(--sage)", margin: "0 0 1.25rem", fontSize: "1rem" }}>{sec.intro}</p>
            ) : null}

            <div style={{
              display: "grid",
              gridTemplateColumns: sec.items.length > 3 ? "1fr 1fr" : "1fr",
              gap: "0.5rem 2rem",
            }}>
              {sec.items.map((it) => {
                const isPick = Boolean(it.pick);
                return (
                  <div key={it.name} style={{
                    paddingTop: "0.6rem",
                    paddingBottom: isPick ? "0.7rem" : 0,
                    paddingLeft: isPick ? "0.75rem" : 0,
                    paddingRight: isPick ? "0.75rem" : 0,
                    borderTop: "1px solid rgba(122,143,122,0.4)",
                    background: isPick ? "rgba(217,162,27,0.08)" : "transparent",
                    borderLeft: isPick ? "3px solid var(--terracotta)" : "none",
                    marginLeft: isPick ? "-0.75rem" : 0,
                    transition: "background 0.2s",
                  }}>
                    {isPick ? (
                      <div style={{ marginBottom: "0.35rem" }}>
                        <PickBadge pick={it.pick} />
                      </div>
                    ) : null}
                    <div style={{
                      display: "flex",
                      alignItems: "baseline",
                      justifyContent: "space-between",
                      gap: "0.5rem",
                      marginBottom: "0.2rem",
                    }}>
                      <h3 style={{
                        fontFamily: "var(--font-display)",
                        fontSize: "1.1rem",
                        color: "var(--wine)",
                        margin: 0,
                        fontWeight: "normal",
                      }}>{it.name}</h3>
                      <span style={{
                        fontStyle: "italic",
                        color: "var(--sage)",
                        fontSize: "0.85rem",
                        whiteSpace: "nowrap",
                      }}>{it.neighborhood}</span>
                    </div>
                    <p style={{ margin: 0, fontSize: "0.95rem", color: "var(--wine)", lineHeight: 1.55 }}>{it.note}</p>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  </div>
);

window.BoulderPage = BoulderPage;
