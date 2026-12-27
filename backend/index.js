require("dotenv").config();
const app = require("./app");

const port = process.env.PORT || 3001;
app.listen(port, "0.0.0.0", () => console.log(`API sur le port ${port}`));

for (const name of ["GMAPS_API_KEY", "EIRB_CONNECT_CLIENT_SECRET"]) {
  if (!process.env[name]) console.warn(`${name} est vide : ce qui en dépend ne marchera pas.`);
}
