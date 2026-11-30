const limits = { name: 60, email: 120, phone: 25, topic: 40, message: 1500 };

function clean(value, maxLength) {
  return String(value ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, maxLength);
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(value);
}

function sendJson(res, status, data) {
  res.status(status).setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  return res.json(data);
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { error: "Используйте POST-запрос." });
  }

  const origin = req.headers.origin;
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) {
        return sendJson(res, 403, { error: "Запрос с другого сайта запрещён." });
      }
    } catch {
      return sendJson(res, 403, { error: "Некорректный источник запроса." });
    }
  }

  if (!String(req.headers["content-type"] || "").includes("application/json")) {
    return sendJson(res, 415, { error: "Ожидается JSON." });
  }

  const body = typeof req.body === "string" ? (() => {
    try { return JSON.parse(req.body); } catch { return null; }
  })() : req.body;

  if (!body || typeof body !== "object") {
    return sendJson(res, 400, { error: "Некорректные данные формы." });
  }

  // Скрытое поле-ловушка для простых спам-ботов.
  if (clean(body.website, 200)) {
    return sendJson(res, 200, { message: "Сообщение успешно отправлено." });
  }

  const name = clean(body.name, limits.name);
  const email = clean(body.email, limits.email).toLowerCase();
  const phone = clean(body.phone, limits.phone);
  const topic = clean(body.topic, limits.topic);
  const message = clean(body.message, limits.message);

  if (name.length < 2) return sendJson(res, 400, { error: "Имя должно содержать минимум 2 символа." });
  if (!isEmail(email)) return sendJson(res, 400, { error: "Укажите корректный адрес электронной почты." });
  if (phone && !/^[0-9+() -]{7,25}$/.test(phone)) return sendJson(res, 400, { error: "Проверьте формат телефона." });
  if (!["Учебный вопрос", "Техническая проблема", "Другое"].includes(topic)) {
    return sendJson(res, 400, { error: "Выберите тему обращения из списка." });
  }
  if (message.length < 10) return sendJson(res, 400, { error: "Сообщение должно содержать минимум 10 символов." });
  if (body.consent !== true) return sendJson(res, 400, { error: "Необходимо подтвердить согласие на обработку данных." });

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    console.error("Telegram environment variables are missing.");
    return sendJson(res, 500, { error: "Сервис отправки пока не настроен. Проверьте переменные Vercel." });
  }

  const sentAt = new Intl.DateTimeFormat("ru-RU", {
    dateStyle: "medium", timeStyle: "medium", timeZone: "Europe/Moscow"
  }).format(new Date());

  const text = [
    "📩 Новое обращение с сайта MonsterVoid",
    "",
    `Тема: ${topic}`,
    `Имя: ${name}`,
    `Email: ${email}`,
    `Телефон: ${phone || "не указан"}`,
    "",
    "Сообщение:",
    message,
    "",
    `Время: ${sentAt}`
  ].join("\n");

  try {
    const telegramResponse = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text })
    });
    const result = await telegramResponse.json();

    if (!telegramResponse.ok || !result.ok) {
      console.error("Telegram API error:", result.description || "unknown error");
      return sendJson(res, 502, { error: "Telegram не принял сообщение. Проверьте токен и ID чата." });
    }
  } catch (error) {
    console.error("Telegram request failed:", error.message);
    return sendJson(res, 502, { error: "Не удалось связаться с Telegram." });
  }

  return sendJson(res, 200, { message: "Спасибо! Обращение отправлено администратору в Telegram." });
}
