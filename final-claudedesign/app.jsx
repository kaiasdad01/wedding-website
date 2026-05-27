// App entry — tabs + mount panels.

window.activateTab = function activateTab(name) {
  document.querySelectorAll(".pc__tab").forEach((b) => {
    b.setAttribute("aria-selected", b.dataset.tab === name ? "true" : "false");
  });
  document.querySelectorAll(".tab-panel").forEach((p) => {
    p.hidden = p.dataset.panel !== name;
  });
  try { localStorage.setItem("final-tab", name); } catch {}
  window.scrollTo({ top: 0, behavior: "instant" });
};

document.getElementById("tabs").addEventListener("click", (e) => {
  const btn = e.target.closest(".pc__tab");
  if (btn) window.activateTab(btn.dataset.tab);
});

try {
  const saved = localStorage.getItem("final-tab");
  if (saved && document.querySelector(`[data-tab="${saved}"]`)) window.activateTab(saved);
} catch {}

const mountIfPresent = (id, Comp) => {
  const el = document.getElementById(id);
  if (el && Comp) ReactDOM.createRoot(el).render(<Comp />);
};

mountIfPresent("panel-stay", window.StayPage);
mountIfPresent("panel-boulder", window.BoulderPage);
mountIfPresent("panel-rsvp", window.RsvpPage);
mountIfPresent("panel-faq", window.FaqPage);
