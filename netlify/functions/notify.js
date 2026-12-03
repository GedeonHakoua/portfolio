function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function countryCodeToFlag(code) {
  if (!code || code.length !== 2) return "";
  return code
    .toUpperCase()
    .replace(/./g, (char) => String.fromCodePoint(127397 + char.charCodeAt(0)));
}

function parseUserAgent(ua = "") {
  const isBot =
    /bot|crawler|spider|slurp|googlebot|bingbot|duckduckbot|baiduspider|yandex|facebookexternalhit|whatsapp|telegrambot|linkedinbot|headlesschrome|lighthouse|playwright|puppeteer|selenium/i.test(
      ua
    );

  let os = "Inconnu";
  if (/Windows NT 10\.0/i.test(ua)) os = "Windows 10/11";
  else if (/Windows NT 6\.3/i.test(ua)) os = "Windows 8.1";
  else if (/Windows NT 6\.1/i.test(ua)) os = "Windows 7";
  else if (/Windows/i.test(ua)) os = "Windows";
  else if (/iPhone/i.test(ua)) os = "iOS (iPhone)";
  else if (/iPad/i.test(ua)) os = "iPadOS (iPad)";
  else if (/Android\s([\d.]+)/i.test(ua)) {
    const match = ua.match(/Android\s([\d.]+)/i);
    os = `Android ${match[1]}`;
  } else if (/Android/i.test(ua)) os = "Android";
  else if (/Mac OS X\s([\d_]+)/i.test(ua)) {
    const match = ua.match(/Mac OS X\s([\d_]+)/i);
    os = `macOS ${match[1].replace(/_/g, ".")}`;
  } else if (/Mac OS X/i.test(ua)) os = "macOS";
  else if (/CrOS/i.test(ua)) os = "ChromeOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  let browser = "Inconnu";
  let match;
  if ((match = ua.match(/EdgA?\/([\d.]+)/))) browser = `Microsoft Edge ${match[1].split(".")[0]}`;
  else if ((match = ua.match(/OPR\/([\d.]+)/))) browser = `Opera ${match[1].split(".")[0]}`;
  else if ((match = ua.match(/SamsungBrowser\/([\d.]+)/)))
    browser = `Samsung Internet ${match[1].split(".")[0]}`;
  else if ((match = ua.match(/Firefox\/([\d.]+)/))) browser = `Firefox ${match[1].split(".")[0]}`;
  else if ((match = ua.match(/CriOS\/([\d.]+)/))) browser = `Chrome iOS ${match[1].split(".")[0]}`;
  else if ((match = ua.match(/Chrome\/([\d.]+)/))) browser = `Chrome ${match[1].split(".")[0]}`;
  else if ((match = ua.match(/Version\/([\d.]+).*Safari/)))
    browser = `Safari ${match[1].split(".")[0]}`;
  else if (/Safari/i.test(ua)) browser = "Safari";

  let deviceType = "💻 Ordinateur";
  if (isBot) deviceType = "🤖 Bot / Crawler";
  else if (/iPad|Tablet|PlayBook|Silk/i.test(ua)) deviceType = "📲 Tablette";
  else if (/Mobi|Android|iPhone|iPod/i.test(ua)) deviceType = "📱 Mobile";

  return { os, browser, deviceType, isBot };
}

const CLOUD_PROVIDER_REGEX =
  /google\s*llc|google\s*cloud|amazon|aws|microsoft\s*corp|azure|digitalocean|ovh|hetzner|linode|akamai|vultr|cloudflare|oracle\s*cloud|alibaba|fastly|scaleway|contabo|m247|datacamp|choopa|leaseweb|fly\.io|netlify|vercel|heroku|render|railway|vultr|ionos|aruba|packet|equinix|softlayer|ibm\s*cloud/i;

function classifyVisitor({ isBot, isWebdriver, isp, timezone }) {
  const isCloud = Boolean(isp && CLOUD_PROVIDER_REGEX.test(isp));
  const isUtc = timezone === "UTC" || timezone === "Etc/UTC";
  const reasons = [];

  if (isBot) reasons.push("User-Agent robot");
  if (isWebdriver) reasons.push("Navigateur automatisé");
  if (isCloud) reasons.push(`Datacenter ${isp}`);
  if (isCloud && isUtc) reasons.push("Fuseau UTC");

  if (isBot || isWebdriver || (isCloud && isUtc)) {
    return {
      title: "🤖 <b>Visite Bot / Serveur Cloud détectée</b>",
      badge: `🤖 <b>Profil :</b> Bot / Serveur Cloud probable (${escapeHtml(reasons.join(" + "))})`,
    };
  }

  if (isCloud) {
    return {
      title: "⚠️ <b>Visite via Serveur Cloud / VPN</b>",
      badge: `⚠️ <b>Profil :</b> VPN ou Serveur Cloud probable (${escapeHtml(reasons.join(" + "))})`,
    };
  }

  return {
    title: "👀 <b>Nouvelle visite sur ton portfolio</b>",
    badge: "✅ <b>Profil :</b> Visiteur humain probable",
  };
}

function parseNetlifyGeo(headerValue) {
  if (!headerValue) return null;
  try {
    const decoded = Buffer.from(headerValue, "base64").toString("utf8");
    const geo = JSON.parse(decoded);
    return {
      city: geo.city || "",
      region: geo.subdivision?.name || "",
      country: geo.country?.name || "",
      countryCode: geo.country?.code || "",
      timezone: geo.timezone || "",
      latitude: geo.latitude ?? null,
      longitude: geo.longitude ?? null,
    };
  } catch {
    return null;
  }
}

async function fetchIpGeo(ip) {
  if (
    !ip ||
    ip === "Inconnue" ||
    ip === "127.0.0.1" ||
    ip === "::1" ||
    ip.startsWith("192.168.") ||
    ip.startsWith("10.")
  ) {
    return null;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2500);

  try {
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data.success) return null;

    return {
      city: data.city || "",
      region: data.region || "",
      country: data.country || "",
      countryCode: data.country_code || "",
      isp: data.connection?.isp || data.connection?.org || "",
      asn: data.connection?.asn ? `AS${data.connection.asn}` : "",
      timezone: data.timezone?.id || "",
      latitude: data.latitude ?? null,
      longitude: data.longitude ?? null,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function formatReferrer(rawReferrer, host) {
  if (!rawReferrer) return "Accès direct";
  try {
    const parsed = new URL(rawReferrer);
    if (host && parsed.hostname === host) return "Accès direct";
    const safeUrl = escapeHtml(rawReferrer);
    const label = escapeHtml(parsed.hostname + (parsed.pathname !== "/" ? parsed.pathname : ""));
    return `<a href="${safeUrl}">${label}</a>`;
  } catch {
    return escapeHtml(rawReferrer);
  }
}

exports.handler = async (event) => {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    return { statusCode: 500, body: "Variables manquantes" };
  }

  let body = {};
  if (event.body) {
    try {
      body = JSON.parse(event.body);
    } catch {
      body = {};
    }
  }

  const headers = event.headers || {};
  const host = headers["host"] || "";
  const userAgent = headers["user-agent"] || "";
  const acceptLang = headers["accept-language"]?.split(",")[0] || "";

  const rawIp =
    headers["x-nf-client-connection-ip"] ||
    headers["x-forwarded-for"]?.split(",")[0] ||
    headers["client-ip"] ||
    "";
  const ip = rawIp.trim() || "Inconnue";

  const nfGeo = parseNetlifyGeo(headers["x-nf-geo"]);
  const ipGeo = await fetchIpGeo(ip);

  const city = ipGeo?.city || nfGeo?.city || "";
  const region = ipGeo?.region || nfGeo?.region || "";
  const country = ipGeo?.country || nfGeo?.country || "";
  const countryCode = ipGeo?.countryCode || nfGeo?.countryCode || "";
  const isp = ipGeo?.isp || "";
  const latitude = ipGeo?.latitude ?? nfGeo?.latitude ?? null;
  const longitude = ipGeo?.longitude ?? nfGeo?.longitude ?? null;

  const flag = countryCodeToFlag(countryCode);
  const locationParts = [city, region, country].filter(Boolean);
  const locationText = locationParts.length
    ? `${flag ? `${flag} ` : ""}${escapeHtml(locationParts.join(", "))}`
    : "Inconnue";

  const page = body.page || event.queryStringParameters?.page || "/";
  const referrerHtml = formatReferrer(body.referrer || "", host);
  const { os, browser, deviceType, isBot } = parseUserAgent(userAgent);

  const timezone = body.timezone || ipGeo?.timezone || nfGeo?.timezone || "Inconnu";
  const language = body.language || acceptLang || "Inconnue";
  const screenText = body.screen
    ? `${escapeHtml(body.screen)}${body.viewport ? ` (fenêtre ${escapeHtml(body.viewport)})` : ""}`
    : "Inconnu";
  const theme = body.theme || "";
  const connection = body.connection ? body.connection.toUpperCase() : "";

  const classification = classifyVisitor({
    isBot,
    isWebdriver: Boolean(body.webdriver),
    isp,
    timezone,
  });

  const now = new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "short",
    timeStyle: "medium",
    timeZone: "Africa/Douala",
  }).format(new Date());

  const lines = [
    classification.title,
    `🕒 <i>${escapeHtml(now)} (UTC+1)</i>`,
    classification.badge,
    ``,
    `📍 <b>Localisation &amp; Réseau</b>`,
    `• <b>IP :</b> <code>${escapeHtml(ip)}</code>`,
    `• <b>Lieu :</b> ${locationText}`,
  ];

  if (isp) {
    lines.push(`• <b>FAI :</b> ${escapeHtml(isp)}`);
  }
  lines.push(`• <b>Fuseau :</b> ${escapeHtml(timezone)}`);
  if (latitude !== null && longitude !== null) {
    lines.push(
      `• <b>Carte :</b> <a href="https://www.google.com/maps?q=${latitude},${longitude}">Position approximative</a>`
    );
  }

  lines.push(
    ``,
    `🧭 <b>Navigation</b>`,
    `• <b>Page :</b> <code>${escapeHtml(page)}</code>`,
    `• <b>Source :</b> ${referrerHtml}`,
    ``,
    `💻 <b>Appareil</b>`,
    `• <b>Type :</b> ${deviceType}`,
    `• <b>Système :</b> ${escapeHtml(os)}`,
    `• <b>Navigateur :</b> ${escapeHtml(browser)}`,
    `• <b>Écran :</b> ${screenText}`
  );

  const extras = [`<b>Langue :</b> ${escapeHtml(language)}`];
  if (theme) extras.push(`<b>Thème :</b> ${escapeHtml(theme)}`);
  if (connection) extras.push(`<b>Réseau :</b> ${escapeHtml(connection)}`);
  lines.push(`• ${extras.join("  |  ")}`);

  const message = lines.join("\n");

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
    });

    if (!response.ok) {
      return { statusCode: 502, body: "Erreur Telegram" };
    }

    return { statusCode: 200, body: "ok" };
  } catch {
    return { statusCode: 500, body: "Erreur réseau" };
  }
};
