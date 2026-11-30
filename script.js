const form = document.querySelector("#contact-form");
const messageField = document.querySelector("#message");
const messageCounter = document.querySelector("#message-counter");
const submitButton = document.querySelector("#submit-button");
const buttonText = submitButton.querySelector(".button-text");
const buttonLoader = submitButton.querySelector(".button-loader");
const statusBox = document.querySelector("#form-status");
const cooldownText = document.querySelector("#cooldown");

let cooldownInterval = null;

function showStatus(message, type) {
  statusBox.textContent = message;
  statusBox.className = `status visible ${type}`;
}

function setLoading(loading) {
  submitButton.disabled = loading;
  buttonText.hidden = loading;
  buttonLoader.hidden = !loading;
}

function startCooldown(seconds = 30) {
  clearInterval(cooldownInterval);
  let remaining = seconds;
  submitButton.disabled = true;
  cooldownText.hidden = false;

  const update = () => {
    cooldownText.textContent = `Повторная отправка будет доступна через ${remaining} сек.`;
    if (remaining <= 0) {
      clearInterval(cooldownInterval);
      cooldownText.hidden = true;
      submitButton.disabled = false;
      return;
    }
    remaining -= 1;
  };
  update();
  cooldownInterval = setInterval(update, 1000);
}

messageField.addEventListener("input", () => {
  messageCounter.textContent = `${messageField.value.length} / 1500`;
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  statusBox.className = "status";
  statusBox.textContent = "";

  if (!form.checkValidity()) {
    form.reportValidity();
    showStatus("Проверьте обязательные поля и правильность введённых данных.", "error");
    return;
  }

  const data = new FormData(form);
  const payload = {
    name: data.get("name"),
    email: data.get("email"),
    phone: data.get("phone"),
    topic: data.get("topic"),
    message: data.get("message"),
    website: data.get("website"),
    consent: data.get("consent") === "on"
  };

  setLoading(true);
  try {
    const response = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Не удалось отправить обращение.");

    form.reset();
    messageCounter.textContent = "0 / 1500";
    showStatus(result.message || "Сообщение отправлено в Telegram.", "success");
    startCooldown(30);
  } catch (error) {
    showStatus(error.message || "Произошла ошибка. Попробуйте позже.", "error");
    submitButton.disabled = false;
  } finally {
    buttonText.hidden = false;
    buttonLoader.hidden = true;
  }
});
