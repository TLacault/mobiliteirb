const express = require("express");
const cors = require("cors");
const swaggerUi = require("swagger-ui-express");
const { HttpError, errorHandler, limited } = require("./lib/http");
const { router: auth, authenticate } = require("./routes/auth");

const app = express();
app.disable("x-powered-by");
app.use(cors({ origin: process.env.FRONTEND_URL || "http://localhost:8080" }));
app.use(express.json());

app.get("/", (req, res) => res.json({ ok: true }));
app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(require("./openapi")));

app.use("/api/v1/auth", auth);
app.use("/api/v1", authenticate);
// Ces adresses appellent Google, qui est payant : un compte ne peut pas les boucler.
app.use("/api/v1/places", limited(120));
app.use("/api/v1/compare", limited(30));
app.use(["/api/v1/mobilities", "/api/v1/trips", "/api/v1/steps"], limited(120, "GET"));
app.use("/api/v1", require("./routes/places"));
app.use("/api/v1/mobilities", require("./routes/mobilities"));
app.use("/api/v1/trips", require("./routes/trips"));
app.use("/api/v1/steps", require("./routes/steps").router);
app.use("/api/v1/explore", require("./routes/explore"));

app.use((req, res, next) => next(new HttpError(404, "not_found", "Cette adresse n’existe pas.")));
app.use(errorHandler);

module.exports = app;
