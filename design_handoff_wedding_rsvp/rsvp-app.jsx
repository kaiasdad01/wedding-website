/* global React, useTweaks, TweaksPanel, TweakSection, TweakRadio, TweakToggle, TweakColor */
const { useState, useEffect, useMemo, useRef } = React;

/* ----------------------------- data ----------------------------- */
const EVENTS = [
  {
    id: 'welcome',
    tag: 'Thursday · Sept 24',
    name: 'Welcome Event',
    time: '6:00 – 10:00 pm',
    venue: 'Limelight Hotel',
    city: 'Boulder, CO',
    blurb: 'Kick off the weekend — there will be tacos, probably.',
    plain: 'An easy first evening together to start the weekend.',
    slot: 'welcome',
    placeholder: 'Limelight Hotel',
  },
  {
    id: 'celebration',
    tag: 'Friday · Sept 25',
    name: 'Wedding Celebration',
    time: '5:00 – 10:00 pm',
    venue: 'Lyons Farmette',
    city: 'Lyons, CO',
    blurb: 'The main event, at a flower farm. A shuttle runs from Boulder.',
    plain: 'The ceremony and reception. A shuttle runs from the Boulder hotel block.',
    slot: 'celebration',
    placeholder: 'Lyons Farmette',
  },
  {
    id: 'round',
    tag: 'Saturday · Sept 26',
    name: 'One More Round',
    time: '1:00 – 4:00 pm',
    venue: 'Wild Provisions Beer Project',
    city: 'Boulder, CO',
    blurb: 'The best craft beers Colorado has to offer.',
    plain: 'A relaxed afternoon send-off over Colorado craft beer.',
    slot: 'round',
    placeholder: 'Wild Provisions',
  },
];

/* demo party returned by the lookup */
const PARTY = { label: 'Di Filippo', members: ['Linda Di Filippo', 'Pat Di Filippo'] };

const FLOW = ['search', 'party', 'event-0', 'event-1', 'event-2', 'questions', 'done'];
const STORE_KEY = 'jm-rsvp-v1';

/* ----------------------------- palettes ----------------------------- */
const PALETTES = {
  Farmette: { accent: 'oklch(0.52 0.045 148)', deep: 'oklch(0.41 0.045 148)', soft: 'oklch(0.91 0.022 148)', two: 'oklch(0.58 0.085 45)' },
  Foothills: { accent: 'oklch(0.56 0.09 47)', deep: 'oklch(0.45 0.085 45)', soft: 'oklch(0.91 0.03 55)', two: 'oklch(0.52 0.05 150)' },
  Dusk: { accent: 'oklch(0.52 0.05 248)', deep: 'oklch(0.42 0.05 250)', soft: 'oklch(0.91 0.025 250)', two: 'oklch(0.57 0.07 18)' },
};
const HEADINGS = {
  Cormorant: "'Cormorant Garamond', Georgia, serif",
  Playfair: "'Playfair Display', Georgia, serif",
  Garamond: "'EB Garamond', Georgia, serif",
};

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "palette": "Farmette",
  "heading": "Cormorant",
  "playful": true
}/*EDITMODE-END*/;

/* ----------------------------- icons ----------------------------- */
const Check = () => (
  <svg className="ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8.5l3.2 3.2L13 4.5" /></svg>
);

/* ----------------------------- small parts ----------------------------- */
function Masthead({ subtitle }) {
  return (
    <div className="mast">
      <div className="stamp"><b>J&amp;M</b></div>
      <div className="wordmark">Jillian &amp; Matt</div>
      <div className="weekend-line">{subtitle || 'Lyons, Colorado · September 2026'}</div>
    </div>
  );
}

const Rule = () => <div className="rule"><i></i></div>;

function Toggle({ value, onChange }) {
  return (
    <div className="toggle" role="group" aria-label="Attending?">
      <button type="button" className="yes" aria-pressed={value === 'yes'} onClick={() => onChange('yes')}>
        {value === 'yes' && <span className="tick"><Check /></span>} Yes
      </button>
      <button type="button" className="no" aria-pressed={value === 'no'} onClick={() => onChange('no')}>
        No
      </button>
    </div>
  );
}

/* ----------------------------- app ----------------------------- */
function App() {
  const [t, setTweak] = useTweaks(TWEAK_DEFAULTS);

  const saved = useMemo(() => {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { return {}; }
  }, []);

  const [idx, setIdx] = useState(saved.idx || 0);
  const [query, setQuery] = useState(saved.query || '');
  const [found, setFound] = useState(saved.found || false);
  const [attend, setAttend] = useState(saved.attend || {}); // {eventId: {name: 'yes'|'no'}}
  const [info, setInfo] = useState(saved.info || { dietary: '', song: '', note: '' });
  const cardRef = useRef(null);

  useEffect(() => {
    localStorage.setItem(STORE_KEY, JSON.stringify({ idx, query, found, attend, info }));
  }, [idx, query, found, attend, info]);

  const view = FLOW[idx];

  // smooth scroll card to top on step change (no scrollIntoView)
  useEffect(() => { if (cardRef.current) cardRef.current.scrollTop = 0; window.scrollTo({ top: 0 }); }, [idx]);

  const pal = PALETTES[t.palette] || PALETTES.Farmette;
  const appStyle = {
    '--accent': pal.accent, '--accent-deep': pal.deep, '--accent-soft': pal.soft, '--accent-2': pal.two,
    '--heading': HEADINGS[t.heading] || HEADINGS.Cormorant,
  };

  const eventIndex = view && view.startsWith('event-') ? parseInt(view.split('-')[1], 10) : -1;

  const setAttendFor = (evId, name, val) =>
    setAttend((prev) => ({ ...prev, [evId]: { ...(prev[evId] || {}), [name]: val } }));

  const eventComplete = (evId) => PARTY.members.every((m) => (attend[evId] || {})[m]);

  const go = (n) => setIdx((i) => Math.max(0, Math.min(FLOW.length - 1, i + n)));

  const doSearch = (e) => {
    e && e.preventDefault();
    if (!query.trim()) return;
    setFound(true);
    setIdx(1);
  };

  const restart = () => { setIdx(0); }; // keeps data for editing

  /* progress dots across the 3 events */
  const Dots = ({ active }) => (
    <div className="dots" aria-hidden="true">
      {EVENTS.map((ev, i) => (
        <i key={ev.id} className={i === active ? 'on' : i < active ? 'done' : ''}></i>
      ))}
    </div>
  );

  /* ----------------------------- views ----------------------------- */
  let body = null;

  if (view === 'search') {
    body = (
      <div className="step-anim" key="search">
        <Masthead />
        <Rule />
        <div style={{ textAlign: 'center' }}>
          <div className="eyebrow">The Weekend · Sept 24–26</div>
          <h1 className="display">You're <span className="it">invited</span></h1>
          <p className="lede center">
            We're keeping things small so we can be fully present with everyone. Find your invitation below to let us know which moments you'll join.
          </p>
        </div>
        <form onSubmit={doSearch}>
          <div className="field-group">
            <label className="lbl" htmlFor="q">The name on your invitation</label>
            <input id="q" className="input" autoComplete="off" placeholder="e.g. Linda Di Filippo"
              value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div className="nav end">
            <button type="submit" className="btn btn-primary btn-block" disabled={!query.trim()}>Find my invitation</button>
          </div>
        </form>
        <p className="hint" style={{ textAlign: 'center' }}>
          One person can RSVP for your whole party. Can't find your name?{' '}
          <a className="link" href="mailto:jillianmattco@gmail.com">Email us</a> and we'll sort it out.
        </p>
      </div>
    );
  }

  if (view === 'party') {
    body = (
      <div className="step-anim" key="party">
        <div className="stepbar">
          <span className="found"><Check /> Found you</span>
          <a className="link" style={{ fontSize: 12.5 }} onClick={restart}>Not you?</a>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div className="eyebrow">Party of {PARTY.members.length}</div>
          <h1 className="display">Here's your <span className="it">party</span></h1>
          <p className="lede center">If this looks right, we'll walk through each event together — one at a time.</p>
        </div>
        <div className="field-group" style={{ marginTop: 22 }}>
          {PARTY.members.map((m) => (
            <div className="guest" key={m}>
              <div className="who">
                <div className="ava">{m[0]}</div>
                <div className="gname">{m}</div>
              </div>
            </div>
          ))}
        </div>
        <div className="nav">
          <button className="btn btn-ghost" onClick={restart}>← Search again</button>
          <button className="btn btn-primary" onClick={() => go(1)}>Yes, that's us →</button>
        </div>
      </div>
    );
  }

  if (eventIndex >= 0) {
    const ev = EVENTS[eventIndex];
    const ready = eventComplete(ev.id);
    body = (
      <div className="step-anim" key={ev.id}>
        <div className="stepbar">
          <span className="stepnum">{String(eventIndex + 1).padStart(2, '0')} <span style={{ opacity: .5 }}>/ 0{EVENTS.length}</span></span>
          <Dots active={eventIndex} />
        </div>

        <div className="event-photo-wrap">
          <span className="event-tag">{ev.tag}</span>
          {/* eslint-disable-next-line */}
          <image-slot id={'jm-' + ev.slot} className="event-photo" style={{ display: 'block', width: '100%', height: '100%' }} shape="rect" fit="cover" placeholder={ev.placeholder}></image-slot>
        </div>

        <h1 className="display" style={{ fontSize: 'clamp(28px,5.4vw,38px)' }}>{ev.name}</h1>
        <div className="event-meta">
          <span><b>{ev.time}</b></span>
          <span><span className="sep"></span>{ev.venue}</span>
          <span><span className="sep"></span>{ev.city}</span>
        </div>
        <p className="event-blurb">{t.playful ? ev.blurb : ev.plain}</p>

        <div className="who-coming">Who's coming?</div>
        <div>
          {PARTY.members.map((m) => (
            <div className="guest" key={m}>
              <div className="who">
                <div className="ava">{m[0]}</div>
                <div className="gname">{m.split(' ')[0]}<small>{m.split(' ').slice(1).join(' ')}</small></div>
              </div>
              <Toggle value={(attend[ev.id] || {})[m]} onChange={(v) => setAttendFor(ev.id, m, v)} />
            </div>
          ))}
        </div>

        <div className="nav">
          <button className="btn btn-ghost" onClick={() => go(-1)}>← Back</button>
          <button className="btn btn-primary" disabled={!ready} onClick={() => go(1)}>
            {eventIndex < EVENTS.length - 1 ? `Next · ${EVENTS[eventIndex + 1].name} →` : 'Continue →'}
          </button>
        </div>
      </div>
    );
  }

  if (view === 'questions') {
    body = (
      <div className="step-anim" key="questions">
        <div className="stepbar">
          <span className="stepnum">A few <span style={{ fontStyle: 'normal', letterSpacing: '.16em', textTransform: 'uppercase', fontSize: 11 }}>last things</span></span>
          <Dots active={3} />
        </div>
        <h1 className="display">Anything <span className="it">else?</span></h1>
        <p className="lede">All optional — just helps us plan. Asked once for your whole party.</p>

        <div className="field-group">
          <label className="lbl">Dietary restrictions or allergies</label>
          <textarea className="textarea" placeholder="e.g. Pat is vegetarian"
            value={info.dietary} onChange={(e) => setInfo({ ...info, dietary: e.target.value })}></textarea>
        </div>
        <div className="field-group">
          <label className="lbl">A song that has to make the playlist</label>
          <input className="input" placeholder="Artist — Title"
            value={info.song} onChange={(e) => setInfo({ ...info, song: e.target.value })} />
        </div>
        <div className="field-group">
          <label className="lbl">A note for Jillian &amp; Matt</label>
          <textarea className="textarea" placeholder="Say hi, share a memory…"
            value={info.note} onChange={(e) => setInfo({ ...info, note: e.target.value })}></textarea>
        </div>

        <div className="nav">
          <button className="btn btn-ghost" onClick={() => go(-1)}>← Back</button>
          <button className="btn btn-primary" onClick={() => go(1)}>Send our RSVP ✦</button>
        </div>
      </div>
    );
  }

  if (view === 'done') {
    const firstName = (query.trim().split(' ')[0]) || PARTY.members[0].split(' ')[0];
    body = (
      <div className="step-anim" key="done">
        <Masthead subtitle="Thank you — we can't wait" />
        <div style={{ textAlign: 'center' }}>
          <span className="found"><Check /> RSVP received</span>
          <h1 className="display" style={{ marginTop: 12 }}>Thank you!</h1>
          <p className="lede center">Here's everything we've got for the {PARTY.label} party.</p>
        </div>

        <div className="summary">
          {EVENTS.map((ev) => (
            <div className="sum-row" key={ev.id}>
              <div className="sum-head">
                <span className="sum-event">{ev.name}</span>
                <span className="sum-when">{ev.tag.split(' · ')[0]}</span>
              </div>
              <div className="sum-guests">
                {PARTY.members.map((m) => {
                  const v = (attend[ev.id] || {})[m];
                  return (
                    <span key={m} className={'chip ' + (v === 'yes' ? 'yes' : 'no')}>
                      <span className="d"></span>{m.split(' ')[0]} · {v === 'yes' ? 'Yes' : 'No'}
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
          {(info.dietary || info.song || info.note) && (
            <div className="sum-row sum-notes">
              {info.dietary && <div className="sum-note"><span className="k">Dietary</span><span className="v">{info.dietary}</span></div>}
              {info.song && <div className="sum-note"><span className="k">Song</span><span className="v">{info.song}</span></div>}
              {info.note && <div className="sum-note"><span className="k">Note</span><span className="v">{info.note}</span></div>}
            </div>
          )}
        </div>

        <p className="deadline">Need to change something, {firstName}? Just come back to this page<br />and search your name again — anytime before September 1.</p>

        <div className="nav" style={{ justifyContent: 'center' }}>
          <button className="btn btn-primary" onClick={restart}>Update our RSVP</button>
        </div>
      </div>
    );
  }

  return (
    <div className="stage">
      <div className="app" style={appStyle}>
        <div className="card" ref={cardRef}>{body}</div>
      </div>

      <TweaksPanel>
        <TweakSection label="Palette" />
        <TweakRadio label="Color story" value={t.palette}
          options={['Farmette', 'Foothills', 'Dusk']}
          onChange={(v) => setTweak('palette', v)} />
        <TweakSection label="Typography" />
        <TweakRadio label="Headings" value={t.heading}
          options={['Cormorant', 'Playfair', 'Garamond']}
          onChange={(v) => setTweak('heading', v)} />
        <TweakSection label="Voice" />
        <TweakToggle label="Playful event blurbs" value={t.playful}
          onChange={(v) => setTweak('playful', v)} />
      </TweaksPanel>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
