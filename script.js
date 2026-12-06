const chat = document.getElementById("chat");
const form = document.getElementById("form");
const input = document.getElementById("input");
const mic = document.getElementById("mic");

function addMessage(text, sender) {
  const message = document.createElement("div");
  message.className = "message " + sender;
  message.textContent = text;
  chat.appendChild(message);
  chat.scrollTop = chat.scrollHeight;
  return message;
}

function speak(text) {
  if (!("speechSynthesis" in window)) return;
  const speech = new SpeechSynthesisUtterance(text);
  const voices = speechSynthesis.getVoices();
  // Android voices rarely state gender, so try known female names, then raise the pitch.
  const female = voices.find(v => /female|zira|samantha/i.test(v.name));
  if (female) speech.voice = female;
  speech.lang = "en-US";
  speech.pitch = 1.3;
  speechSynthesis.cancel();
  speechSynthesis.speak(speech);
}

function reply(text) {
  const message = addMessage(text, "agent");
  speak(text);
  return message;
}

// Safest approach: every link action needs a tap to confirm.
function offerLink(text, label, url) {
  const message = reply(text);
  const link = document.createElement("a");
  link.className = "action";
  link.textContent = label;
  link.href = url;
  link.target = url.startsWith("http") ? "_blank" : "_self";
  link.rel = "noopener";
  message.appendChild(link);
  chat.scrollTop = chat.scrollHeight;
}

function offerPhoneAction(target) {
  if (!CONFIG.MACRODROID_URL.startsWith("https://")) {
    reply("Please add your MacroDroid webhook URL in config.js.");
    return;
  }
  const message = reply("Should I run: " + target + "?");
  const button = document.createElement("button");
  button.type = "button";
  button.className = "action";
  button.textContent = "Confirm";
  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      const url = new URL(CONFIG.MACRODROID_URL);
      url.searchParams.set("target", target);
      await fetch(url, { mode: "no-cors" });
      reply("Command sent to your phone.");
    } catch (error) {
      button.disabled = false;
      reply("I could not send the command. Check your internet.");
    }
  });
  message.appendChild(button);
  chat.scrollTop = chat.scrollHeight;
}

function handleCommand(text) {
  const command = text.trim();
  let match;
  
  if ((match = command.match(/^call\s+(\+?[\d\s-]+)$/i))) {
    const number = match[1].replace(/[\s-]/g, "");
    offerLink("Ready to call " + number + ".", "Call now", "tel:" + number);
  } else if ((match = command.match(/^whatsapp\s+(\+?\d+)\s+(.+)$/i))) {
    // Full WhatsApp access is not safely available. This opens a draft for you to send.
    // Use the international format, for example 234 followed by the number without the first 0.
    const number = match[1].replace("+", "");
    const url = "https://wa.me/" + number + "?text=" + encodeURIComponent(match[2]);
    offerLink("Your WhatsApp message is ready.", "Open WhatsApp", url);
  } else if ((match = command.match(/^(?:search|google)\s+(.+)$/i))) {
    const url = "https://www.google.com/search?q=" + encodeURIComponent(match[1]);
    offerLink("Here is your search.", "Open Google", url);
  } else if ((match = command.match(/^open\s+(.+)$/i))) {
    offerPhoneAction("open " + match[1].toLowerCase());
  } else if ((match = command.match(/^control\s+(.+)$/i))) {
    offerPhoneAction(match[1].toLowerCase());
  } else {
    reply("Try: call 08012345678, whatsapp 2348012345678 hello, search news, open camera, or control torch on.");
  }
}

function submitCommand(text) {
  if (!text.trim()) return;
  addMessage(text, "user");
  handleCommand(text);
}

form.addEventListener("submit", event => {
  event.preventDefault();
  submitCommand(input.value);
  input.value = "";
});

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

if (Recognition) {
  const recognition = new Recognition();
  recognition.lang = "en-NG";
  
  recognition.onresult = event => {
    // Speech results may end with a period, so remove it.
    submitCommand(event.results[0][0].transcript.replace(/\.$/, ""));
  };
  
  recognition.onerror = () => reply("I could not hear you. Please try again.");
  
  mic.addEventListener("click", () => {
    try {
      recognition.start();
    } catch (error) {
      reply("I am already listening.");
    }
  });
} else {
  mic.disabled = true;
}

addMessage("Hello, I am Happiness. How can I help you?", "agent");