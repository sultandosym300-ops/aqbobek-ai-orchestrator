import app from "./app";
import { logger } from "./lib/logger";
import { setWebhook } from "./bot/telegram.js";
import { scheduleCanteenReport } from "./bot/canteen-report.js";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");

  // ── Daily canteen report at 09:00 ──
  scheduleCanteenReport();

  const domains = process.env["REPLIT_DOMAINS"];
  if (domains && process.env["TELEGRAM_BOT_TOKEN"]) {
    const primaryDomain = domains.split(",")[0]?.trim();
    if (primaryDomain) {
      const webhookUrl = `https://${primaryDomain}/api/bot/webhook`;
      setWebhook(webhookUrl)
        .then((ok) => {
          if (ok) {
            logger.info({ webhookUrl }, "Telegram webhook registered");
          } else {
            logger.error({ webhookUrl }, "Failed to register Telegram webhook");
          }
        })
        .catch((e) => logger.error({ err: e }, "Webhook setup error"));
    }
  }
});
