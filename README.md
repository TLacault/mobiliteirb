<img src=".github/readme/banner.webp" alt="Mobilit'Eirb: the carbon footprint of a student mobility abroad" width="100%">

<p align="center">
  <img src="https://img.shields.io/badge/Nuxt-4-c9f26b?style=flat-square&logo=nuxt&logoColor=white" alt="Nuxt 4">
  <img src="https://img.shields.io/badge/Express-Prisma-6fe3d0?style=flat-square&logo=express&logoColor=white" alt="Express and Prisma">
  <img src="https://img.shields.io/badge/PostgreSQL-PostGIS-8cb7ff?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL with PostGIS">
  <img src="https://img.shields.io/badge/PFA-ENSEIRB--MATMECA%202026-3dbb7d?style=flat-square" alt="PFA ENSEIRB-MATMECA 2026">
</p>

**Mobilit'Eirb** estimates the CO₂ emissions of a student mobility. ENSEIRB-MATMECA students spend a semester or an internship abroad, and their mobility report has to include what the travel cost the planet. Here a student creates a mobility, adds the trips, and splits each trip into steps (origin, destination, transport mode). The app works out the distance and emissions of every step and sums up the whole mobility.

It's built around the mobility as a whole (several trips, several steps, several modes) rather than a single A→B calculator, so a student can compare *fly direct* with *train to Rome, then fly* before booking, log what they actually took, and export it for the report afterwards. Mobilities are shared, so you can look up how others got to the same city.

A second-year team project (PFA) at ENSEIRB-MATMECA, Bordeaux, 2026. The interface is in French.

<table>
  <tr>
    <td width="50%"><img src=".github/readme/synthesis.webp" alt="Mobility synthesis"><br><b>Synthesis</b> · emissions, steps, distance and time for the mobility; tick the trips to compare.</td>
    <td width="50%"><img src=".github/readme/trips.webp" alt="Trips and steps"><br><b>Trips</b> · each trip split into steps, each step with its mode, distance and CO₂.</td>
  </tr>
  <tr>
    <td width="50%"><img src=".github/readme/search.webp" alt="Search"><br><b>Search</b> · browse other students' mobilities by place, mode, emissions, duration or distance.</td>
    <td width="50%"><img src=".github/readme/modes.webp" alt="Transport modes"><br><b>About 25 modes</b> · car by occupancy and engine, train types, coach, tram, bike, walking.</td>
  </tr>
  <tr>
    <td width="50%"><img src=".github/readme/dashboard.webp" alt="Dashboard"><br><b>Dashboard</b> · your mobilities, or import one from another student and adapt it.</td>
    <td width="50%"><img src=".github/readme/globe.webp" alt="Globe of the trips"><br><b>Globe</b> · every trip of the mobility drawn on a 3D globe, one colour per trip.</td>
  </tr>
</table>

## How the numbers are made

- **Distance**: Google Routes API for ground modes, great-circle (Haversine) distance for flights.
- **Emission factors**: ADEME's [Impact CO2](https://impactco2.fr) API, radiative forcing included for flights.
- **Export**: a PDF report or a CSV of the mobility, ready for the mobility report.

The details are in [`docs/CALCULS_DISTANCE_CO2.md`](docs/CALCULS_DISTANCE_CO2.md). The results are estimates.

## Run it

You need Docker and Make.

```bash
make install    # first time: creates .env, builds the images
make up         # app on http://localhost:8080, API on :3001, Prisma Studio on :5555
make seed       # fill the database with random test data
make down       # stop
make clean      # also wipe the volumes
```

Sign-in goes through the school's account (EirbConnect), so the dashboard needs an ENSEIRB-MATMECA login. Search works without one. Seeding is documented in [`docs/backend/SEEDING.md`](docs/backend/SEEDING.md).

## Stack

Nuxt 4 (Vue 3) with globe.gl for the frontend, Express and Prisma for the API, PostgreSQL with PostGIS, everything in Docker Compose. More in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) and [`docs/WORKFLOW.md`](docs/WORKFLOW.md).

## Team

| Name | Contact |
|---|---|
| Eve Turchet | eve.turchet@enseirb-matmeca.fr |
| Mano Domingo | mano.domingo@enseirb-matmeca.fr |
| Margaux Lopez | margaux.lopez@enseirb-matmeca.fr |
| Tim Lacault | tim.lacault@enseirb-matmeca.fr |
| Yoann Moresco | yoann.moresco@enseirb-matmeca.fr |
