// Helpers for computing date ranges
export const today = () => new Date().toISOString().slice(0, 10);

export const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
};

export const PRESETS = {
  today: { label: "Heute", start: today(), end: today() },
  d7: { label: "7 Tage", start: daysAgo(6), end: today() },
  d30: { label: "30 Tage", start: daysAgo(29), end: today() },
  d90: { label: "90 Tage", start: daysAgo(89), end: today() },
  all: { label: "Allzeit", start: null, end: null },
};

export const refreshPresets = () => ({
  today: { label: "Heute", start: today(), end: today() },
  d7: { label: "7 Tage", start: daysAgo(6), end: today() },
  d30: { label: "30 Tage", start: daysAgo(29), end: today() },
  d90: { label: "90 Tage", start: daysAgo(89), end: today() },
  all: { label: "Allzeit", start: null, end: null },
});

export const formatDateDE = (iso) => {
  if (!iso) return "—";
  try {
    const d = new Date(iso.length > 10 ? iso : iso + "T00:00:00");
    return d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
  } catch {
    return iso;
  }
};
