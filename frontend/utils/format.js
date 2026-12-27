const nf = (digits) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: digits });

// 0.02 → « 0,02 kg », 981.2 → « 981 kg », 1965 → « 1,97 t »
export function formatKg(kg) {
  if (kg >= 1000) return `${nf(2).format(kg / 1000)} t`;
  if (kg >= 100) return `${nf(0).format(kg)} kg`;
  if (kg >= 1) return `${nf(1).format(kg)} kg`;
  return `${nf(2).format(kg)} kg`;
}

export const formatKm = (km) => `${nf(km < 10 ? 1 : 0).format(km)} km`;

// Durées en minutes : 45 → « 45 min », 130 → « 2 h 10 »
export function formatTime(minutes) {
  const m = Math.round(minutes);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, "0")}` : ""}`;
}

export const formatPercent = (ratio) =>
  ratio > 0 && ratio < 0.001 ? "moins de 0,1 %" : `${nf(ratio < 0.1 ? 1 : 0).format(ratio * 100)} %`;

// « Bordeaux, France » → « Bordeaux »
export const city = (label) => (label ?? "").split(",")[0].trim();

// Empreinte annuelle moyenne d’un Français (ecologie.gouv.fr), en kg
export const FRENCH_YEARLY_KG = 9000;

// count(1, "étape") → « 1 étape », count(3, "étape") → « 3 étapes »
export const count = (n, word) => `${nf(0).format(n)} ${word}${n > 1 ? "s" : ""}`;
