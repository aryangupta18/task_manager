require("dotenv").config();

const { connectDb } = require("./config/db");
const { createApp } = require("./app");

const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI;

async function main() {
  await connectDb(MONGODB_URI);
  const app = createApp();

  app.listen(PORT, () => {
    // Keep logs minimal; useful for local dev.
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

