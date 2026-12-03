exports.handler = async (event) => {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    return { statusCode: 500, body: "Variables manquantes" };
  }

  const page = event.queryStringParameters?.page || "/";
  const referrer = event.headers?.referer || "direct";
  const userAgent = event.headers?.["user-agent"] || "inconnu";

  const message = `👀 Nouvelle visite portfolio\n\n📄 Page : ${page}\n🔗 Venu de : ${referrer}\n📱 Appareil : ${userAgent}`;

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: message }),
    });

    if (!response.ok) {
      return { statusCode: 502, body: "Erreur Telegram" };
    }

    return { statusCode: 200, body: "ok" };
  } catch {
    return { statusCode: 500, body: "Erreur réseau" };
  }
};
