<img src=".github/readme/banner.gif" alt="Sillage: typing Bordeaux to Rome in the app, then comparing the plane (203 kg of CO₂) with the train (4.4 kg)" width="100%">

<p align="center">
  <img src="https://img.shields.io/badge/Nuxt-4-ada2ff?style=flat-square&logo=nuxt&logoColor=white" alt="Nuxt 4">
  <img src="https://img.shields.io/badge/Express-Prisma-ff9a8a?style=flat-square&logo=express&logoColor=white" alt="Express and Prisma">
  <img src="https://img.shields.io/badge/PostgreSQL-PostGIS-c9f26b?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL with PostGIS">
  <img src="https://img.shields.io/badge/PFA-ENSEIRB--MATMECA%202026-d9a2ff?style=flat-square" alt="PFA ENSEIRB-MATMECA 2026">
</p>

ENSEIRB-MATMECA students spend a semester or an internship abroad, and their mobility report has to say what the travel cost the planet. **Sillage** (the Mobilit'Eirb project) works that out. You type where you leave from and where you're going, every way of getting there shows up with its CO₂ and its travel time, and the one you pick becomes a mobility you can edit, compare and export.

A real trip abroad is rarely one flight. It's a train to Paris, a plane, a bus, and the same thing backwards six months later. So a mobility holds several trips, each split into steps, and the app adds them up. It started as a second-year team project (PFA) in Bordeaux in 2026. The interface is in French.

## Watch the film

<a href=".github/readme/sillage.mp4?raw=true"><img src=".github/readme/film.webp" alt="Launch film: a white bead leaves a wake on a green sea, with the sentence Votre mobilité laisse du CO₂ dans son sillage" width="100%"></a>

*Sillage* is French for the wake a boat leaves behind. In this 32-second film, in French with sound, the heavier the trip, the bigger the waves. The kilos on screen come from the app. Clicking the picture downloads it (8 MB).

## What it looks like

<table>
  <tr>
    <td width="50%"><img src=".github/readme/dashboard.webp" alt="Your mobilities next to the globe"><br><b>Your mobilities</b> · what they weigh together, and one globe that follows whatever you point at.</td>
    <td width="50%"><img src=".github/readme/modes.webp" alt="Transport modes compared for one step"><br><b>Compare first</b> · each mode with its CO₂ and its duration, before you choose.</td>
  </tr>
  <tr>
    <td width="50%"><img src=".github/readme/swap.webp" alt="A lighter replacement suggested in the summary"><br><b>Lighter swaps</b> · the summary finds what to replace. One click to apply, one to undo.</td>
    <td width="50%"><img src=".github/readme/search.webp" alt="Mobilities shared by other students"><br><b>Explore</b> · how other students got there. Copy a mobility and make it yours.</td>
  </tr>
</table>

## How it works

- Distances come from Google Routes for trains, cars and coaches, and from the great-circle formula for flights. When no route exists, you can type the distance yourself.
- CO₂ uses ADEME's emission factors, through the [Impact CO2](https://impactco2.fr) API.
- A mobility is private until its author shares it, with or without their name. Exploring needs a school account.
- It exports as a PDF to attach to the mobility report, or a CSV with one row per step.

The results are estimates. The formulas and their limits are in [`docs/CALCULS_DISTANCE_CO2.md`](docs/CALCULS_DISTANCE_CO2.md).

## Run it

You need Docker and Make.

```bash
make install    # first time: creates the .env files and builds the images
make up         # app on http://localhost:8080, API on :3001, Prisma Studio on :5555
make seed       # demo accounts with a few mobilities
make test       # API tests, while the app is running
make down       # stop
make clean      # also wipes the database
```

Ask the team for the Google Maps and Impact CO2 keys and put them in `backend/.env`. In production people sign in with EirbConnect, the school's account. On your machine you can use the demo account button on the login page.

## How it's built

Nuxt 4 and Vue 3 with globe.gl and GSAP, an Express and Prisma API, PostgreSQL with PostGIS, all in Docker Compose. The site is generated as static files and served by nginx.

| Where | What |
|---|---|
| `frontend/layouts/app.vue` | the app shell; the globe lives here and never reloads between pages |
| `frontend/composables/useScene.js` | what the globe shows, and how the camera frames it |
| `frontend/components/app/` | the pieces of the app: cards, route fields, mode picker, step editor |
| `backend/routes/` | the API, one short file per resource |
| `backend/lib/estimate.js` | distance, duration and CO₂ of one step |
| `backend/lib/modes.js` | the list of transport modes |
| `backend/prisma/schema.prisma` | the database |
| `film/` | the launch film, drawn in code; its [notes](film/NOTE.md) say what is real and what is staged |

## Docs

In French, like the code comments.

- [Architecture](docs/ARCHITECTURE.md): the pieces, the data and the API
- [Interface](docs/INTERFACE.md): the design rules and the globe
- [Sign-in and permissions](docs/AUTHENTIFICATION.md)
- [Distances and CO₂](docs/CALCULS_DISTANCE_CO2.md)
- [The December 2026 rebuild](docs/REFONTE.md): what changed, why, and what to do before deploying

## Team

| Name | Contact |
|---|---|
| Eve Turchet | eve.turchet@enseirb-matmeca.fr |
| Mano Domingo | mano.domingo@enseirb-matmeca.fr |
| Margaux Lopez | margaux.lopez@enseirb-matmeca.fr |
| Tim Lacault | tim.lacault@enseirb-matmeca.fr |
| Yoann Moresco | yoann.moresco@enseirb-matmeca.fr |
