# Distance, durée et CO₂

Tout se passe dans `backend/lib/estimate.js`, avec le catalogue de `backend/lib/modes.js`.

## Distance et durée

| Transport | Source |
|---|---|
| Avion | Distance à vol d'oiseau entre les deux lieux (formule de haversine). Durée : 800 km/h, plus 40 minutes de montée et de descente |
| Voiture, moto, scooter, autocar | Google Routes, mode `DRIVE`, sans trafic. L'autocar compte 20 % de temps en plus |
| Vélo, marche | Google Routes, `BICYCLE` et `WALK` |
| Train, bus, tram, métro | Google Routes, `TRANSIT`, un lundi à 9 h |

Google propose parfois un train à la place d'un tram, ou un car à la place d'un train. On lit donc les véhicules de chaque itinéraire proposé et on garde le premier qui utilise vraiment le transport demandé (`seen` dans le catalogue).

Pour le train, la vérification s'arrête à « il y a bien un train » : Google ne distingue pas un TGV d'un TER de façon fiable. La distance et la durée viennent du meilleur itinéraire en train, et seul le facteur d'émission change. **Une durée affichée en TGV peut donc comprendre un tronçon en TER.**

### Garde-fous

`minKm` et `maxKm` écartent les propositions absurdes (un tram de 600 km, un avion de 40 km). Le RER n'est proposé qu'à 150 km autour de Paris, et le TGV pas sur le continent américain.

Quand aucun itinéraire n'existe, l'étape est gardée avec sa raison. L'étudiant change de transport ou saisit la distance lui-même : le CO₂ est alors calculé sur sa valeur.

## CO₂

Les émissions viennent de l'API [Impact CO2](https://impactco2.fr) de l'ADEME, qui renvoie des kg de CO₂e pour une distance et un transport.

| Réglage | Valeur | Effet |
|---|---|---|
| `ignoreRadiativeForcing` | `0` | L'avion compte les traînées de condensation, pas seulement le carburant |
| `includeConstruction` | `0` | La fabrication du véhicule n'est pas comptée |
| `occupencyRate` | `1` | Une personne par voiture. Le covoiturage a ses propres identifiants |

Les identifiants 22 à 29 comptent les passagers **en plus** du conducteur : `car_gasoline_1_passenger` veut dire deux personnes à bord. L'interface affiche le nombre de personnes.

### Repères affichés

- **9 t par an** : l'empreinte moyenne d'un Français, telle qu'utilisée sur l'accueil et le tableau de bord.
- Les équivalences de la synthèse sont calculées, pas écrites en dur.

## Alléger

La synthèse propose de remplacer une étape par un transport plus léger. Une proposition apparaît si elle économise au moins 1 kg et 20 % de l'étape, sans ajouter plus de six heures. Un clic l'applique, un autre l'annule.

## Ce qui est gardé en mémoire

- Les coordonnées des lieux, en base (`places`).
- Les itinéraires et les émissions, dans la mémoire du backend (5 000 entrées, vidées au redémarrage). Une panne de Google n'est jamais gardée, mais un lieu que Google ne connaît pas l'est, pour ne pas le redemander à chaque affichage.

## Limites connues

- L'ADEME donne des moyennes françaises. Un TGV espagnol ou un métro canadien est compté avec le facteur français.
- La distance en avion ignore les détours et l'attente à l'aéroport.
- Les anciennes mobilités gardent la valeur calculée à l'époque. Changer un lieu ou un transport la recalcule.
