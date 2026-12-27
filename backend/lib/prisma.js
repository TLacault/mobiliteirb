const { PrismaClient } = require("@prisma/client");

// Un seul client, donc un seul pool de connexions pour toute l'API.
module.exports = new PrismaClient();
