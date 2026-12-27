// Apparence des modes de transport. Les facteurs, les calculs et les limites sont dans backend/lib/modes.js.
import {
  Bike, BusFront, CarFront, CircleHelp, Footprints, Motorbike, Plane, Train, TrainFront, TrainFrontTunnel, TramFront,
} from "lucide-vue-next";

// Du plus lourd au plus léger par kilomètre : la teinte s’éclaircit avec les émissions.
export const FAMILIES = [
  { id: "air", label: "Avion", color: "#0a2a20" },
  { id: "road", label: "Route", color: "#0b6b46" },
  { id: "rail", label: "Rail et mobilités douces", color: "#3fae80" },
];
const COLORS = Object.fromEntries(FAMILIES.map((f) => [f.id, f.color]));

const LIST = {
  plane: ["Avion", Plane, "air"],
  train_high_speed: ["TGV", TrainFront, "rail"],
  train_intercity: ["Intercités", TrainFront, "rail"],
  train_regional: ["TER", Train, "rail"],
  train_paris: ["RER", TrainFrontTunnel, "rail"],
  bus_gasoline_long_haul: ["Autocar", BusFront, "road"],
  bus_gasoline: ["Bus", BusFront, "road"],
  bus_electric: ["Bus électrique", BusFront, "road"],
  tram: ["Tramway", TramFront, "rail"],
  metro: ["Métro", TrainFrontTunnel, "rail"],
  car_gasoline: ["Voiture thermique", CarFront, "road"],
  car_electric: ["Voiture électrique", CarFront, "road"],
  motorcycle_gasoline: ["Moto", Motorbike, "road"],
  scooter_gasoline: ["Scooter", Motorbike, "road"],
  bike: ["Vélo", Bike, "rail"],
  bike_electric: ["Vélo électrique", Bike, "rail"],
  walk: ["Marche", Footprints, "rail"],
};

// « car_gasoline_2_passengers » : une voiture thermique avec 3 personnes à bord
export function splitMode(id) {
  const [, base, extra] = /^(car_(?:gasoline|electric))(?:_(\d)_passengers?)?$/.exec(id ?? "") ?? [];
  return base ? { base, people: Number(extra ?? 0) + 1 } : { base: id, people: null };
}

export const carMode = (base, people) =>
  people > 1 ? `${base}_${people - 1}_passenger${people > 2 ? "s" : ""}` : base;

// Un mode inconnu (anciennes données) garde son nom et une icône neutre
export function modeInfo(id) {
  const { base, people } = splitMode(id);
  const [label, icon, family] = LIST[base] ?? [base || "Transport à choisir", CircleHelp, "road"];
  return { id, label: people > 1 ? `${label}, ${people} personnes` : label, icon, family, color: COLORS[family] };
}

export const ALL_MODES = Object.keys(LIST).map(modeInfo);
