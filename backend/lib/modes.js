const RAIL = ["RAIL", "HEAVY_RAIL", "HIGH_SPEED_TRAIN", "LONG_DISTANCE_TRAIN", "COMMUTER_TRAIN"];

/**
 * Catalogue des modes de transport : la seule source côté serveur.
 * api    : identifiant du mode dans l'API ADEME Impact CO2
 * route  : mode de calcul Google Routes (absent pour l'avion : vol d'oiseau)
 * via    : types de transports en commun demandés à Google
 * seen   : véhicules qui doivent apparaître dans l'itinéraire. Google propose volontiers un train à la place d'un tram.
 * minKm, maxKm : en dehors, le mode n'a pas de sens pour une étape
 * minLng : pas de grande vitesse proposée sur le continent américain
 * around : le RER n'existe qu'à 150 km autour de Paris
 *
 * Les identifiants ADEME 22 à 29 comptent le conducteur : « 1_passenger » = 2 personnes à bord.
 */
const MODES = {
  plane: { label: "Avion", api: 1, minKm: 150 },
  train_high_speed: { label: "TGV", api: 2, route: "TRANSIT", via: ["RAIL"], seen: RAIL, minKm: 80, minLng: -30 },
  train_intercity: { label: "Intercités", api: 3, route: "TRANSIT", via: ["RAIL"], seen: RAIL, minKm: 60 },
  train_regional: { label: "TER", api: 15, route: "TRANSIT", via: ["RAIL"], seen: RAIL, maxKm: 400 },
  train_paris: { label: "RER", api: 14, route: "TRANSIT", via: ["RAIL"], seen: RAIL, maxKm: 150, around: [48.86, 2.35] },
  bus_gasoline_long_haul: { label: "Autocar", api: 6, route: "DRIVE", minKm: 40 },
  bus_gasoline: { label: "Bus", api: 9, route: "TRANSIT", via: ["BUS"], seen: ["BUS", "INTERCITY_BUS", "TROLLEYBUS"], maxKm: 100 },
  bus_electric: { label: "Bus électrique", api: 16, route: "TRANSIT", via: ["BUS"], seen: ["BUS", "INTERCITY_BUS", "TROLLEYBUS"], maxKm: 100 },
  tram: { label: "Tramway", api: 10, route: "TRANSIT", via: ["LIGHT_RAIL"], seen: ["TRAM"], maxKm: 100 },
  metro: { label: "Métro", api: 11, route: "TRANSIT", via: ["SUBWAY"], seen: ["SUBWAY", "METRO_RAIL"], maxKm: 100 },
  car_gasoline: { label: "Voiture thermique", api: 4, route: "DRIVE" },
  car_gasoline_1_passenger: { label: "Voiture thermique, 2 personnes", api: 22, route: "DRIVE" },
  car_gasoline_2_passengers: { label: "Voiture thermique, 3 personnes", api: 23, route: "DRIVE" },
  car_gasoline_3_passengers: { label: "Voiture thermique, 4 personnes", api: 24, route: "DRIVE" },
  car_gasoline_4_passengers: { label: "Voiture thermique, 5 personnes", api: 25, route: "DRIVE" },
  car_electric: { label: "Voiture électrique", api: 5, route: "DRIVE" },
  car_electric_1_passenger: { label: "Voiture électrique, 2 personnes", api: 26, route: "DRIVE" },
  car_electric_2_passengers: { label: "Voiture électrique, 3 personnes", api: 27, route: "DRIVE" },
  car_electric_3_passengers: { label: "Voiture électrique, 4 personnes", api: 28, route: "DRIVE" },
  car_electric_4_passengers: { label: "Voiture électrique, 5 personnes", api: 29, route: "DRIVE" },
  motorcycle_gasoline: { label: "Moto", api: 13, route: "DRIVE" },
  scooter_gasoline: { label: "Scooter", api: 12, route: "DRIVE", maxKm: 100 },
  bike: { label: "Vélo", api: 7, route: "BICYCLE", maxKm: 150 },
  bike_electric: { label: "Vélo électrique", api: 8, route: "BICYCLE", maxKm: 150 },
  walk: { label: "Marche", api: 30, route: "WALK", maxKm: 40 },
};

const modeLabel = (id) => MODES[id]?.label ?? id ?? "Mode à choisir";

module.exports = { MODES, modeLabel };
