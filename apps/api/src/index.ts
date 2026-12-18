import { createApp } from "./app";
import { config } from "./config";
import { releaseExpiredReservations } from "./routes/checkout";

const app = createApp();

app.listen(config.port, () => {
  console.log(`✨ DEVI Jewels API listening on http://localhost:${config.port}/api/v1`);
});

// Background scheduler (PRD §7.1) releasing expired checkout stock locks every 60s
setInterval(() => {
  releaseExpiredReservations().catch((err) => {
    console.error(
      "Reservation sweeper error:",
      config.isProduction && err instanceof Error ? err.message : err
    );
  });
}, 60_000);
