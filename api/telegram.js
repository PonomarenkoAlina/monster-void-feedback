
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const ADMIN_CHAT_ID = process.env.TELEGRAM_CHAT_ID;

const MAIN_MENU = {
  inline_keyboard: [
    [{ text: "🤖 О боте", callback_data: "about" }],
    [{ text: "💬 Помощь", callback_data: "help" }],
    [{ text: "📩 Связаться с нами", callback_data: "contact" }],
    [{ text: "🌐 Наш сайт", url: "https://monster-void-feedback-14ca.vercel.app/" }],
    [{ text: "👤 Мой профиль", callback_data: "profile" }]
  ]
};

async function telegram(method, data) {
  const response = await fetch(
    `https://api.telegram.org/bot${BOT_TOKEN}/${method}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    }
  );

  return response.json();
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).send("Method Not Allowed");
  }

  if (!BOT_TOKEN || !ADMIN_CHAT_ID) {
    return res.status(500).send("Bot settings are missing");
  }

  try {
    const update = req.body;
    const message = update.message;
    const callback = update.callback_query;

    if (message) {
      const chatId = message.chat.id;
      const user = message.from;
      const name = user.first_name || "Пользователь";
      const text = (message.text || message.caption || "").trim();

      // Отправляем администратору информацию о сообщении
      if (String(chatId) !== String(ADMIN_CHAT_ID)) {
        const notification =
          `📩 <b>Новое сообщение от пользователя!</b>\n\n` +
          `👤 Имя: ${escapeHTML(name)}\n` +
          `🔗 Username: ${user.username ? "@" + escapeHTML(user.username) : "не указан"}\n` +
          `🆔 ID: <code>${user.id}</code>\n\n` +
          `💬 Сообщение: ${escapeHTML(text || "Пользователь отправил файл или медиа")}`;

        await telegram("sendMessage", {
          chat_id: ADMIN_CHAT_ID,
          text: notification,
          parse_mode: "HTML"
        });

        // Пересылаем оригинальное сообщение
        await telegram("forwardMessage", {
          chat_id: ADMIN_CHAT_ID,
          from_chat_id: chatId,
          message_id: message.message_id
        });
      }

      if (text === "/start" || text === "/menu") {
        await telegram("sendMessage", {
          chat_id: chatId,
          text: `🖤 Привет, ${name}!\n\nДобро пожаловать в MonsterVoid!\n\nЯ твой универсальный помощник. Выбери нужный раздел:`,
          reply_markup: MAIN_MENU
        });
      } else {
        await telegram("sendMessage", {
          chat_id: chatId,
          text: "Я получил твоё сообщение! 🖤\n\nВыбери раздел меню или напиши /start."
        });
      }
    }

    if (callback) {
      const chatId = callback.message.chat.id;
      const id = callback.data;

      const answers = {
        about: "🖤 MonsterVoid — твой универсальный помощник!",
        help: "ℹ️ Я помогу с навигацией, вопросами и обратной связью. Используй кнопки меню.",
        contact: "📩 Напиши своё обращение следующим сообщением. Мы получим его!",
        profile: `👤 Твой профиль\nИмя: ${callback.from.first_name || "Пользователь"}\nID: ${callback.from.id}`
      };

      await telegram("answerCallbackQuery", {
        callback_query_id: callback.id
      });

      await telegram("sendMessage", {
        chat_id: chatId,
        text: answers[id] || "Выбери раздел меню:",
        reply_markup: MAIN_MENU
      });
    }

    return res.status(200).send("OK");
  } catch (error) {
    console.error("Telegram bot error:", error);
    return res.status(500).send("Internal Server Error");
  }
}
