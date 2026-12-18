const messagesEl = document.getElementById("messages");
const welcomeEl = document.getElementById("welcome");
const form = document.getElementById("chatForm");
const input = document.getElementById("questionInput");
const sendBtn = document.getElementById("sendBtn");
const fileInput = document.getElementById("fileInput");
const uploadStatus = document.getElementById("uploadStatus");
const historyList = document.getElementById("historyList");

let history = [];
let savedChats = JSON.parse(localStorage.getItem("bankassist-chats") || "[]");

function addMessage(role, text, sources = []) {
  welcomeEl.style.display = "none";
  const row = document.createElement("div");
  row.className = `message ${role}`;
  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.textContent = role === "user" ? "You" : "AI";
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = text;
  if (sources.length) {
    const sourceEl = document.createElement("div");
    sourceEl.className = "sources";
    sourceEl.textContent = "Sources: " + sources.join(", ");
    bubble.appendChild(sourceEl);
  }
  row.append(avatar, bubble);
  messagesEl.appendChild(row);
  messagesEl.scrollIntoView({ behavior: "smooth", block: "end" });
}

function setTyping(show) {
  let el = document.getElementById("typing");
  if (show && !el) {
    el = document.createElement("div");
    el.id = "typing";
    el.className = "typing";
    el.textContent = "BankAssist AI is searching the knowledge base…";
    messagesEl.appendChild(el);
  } else if (!show && el) el.remove();
}

function renderHistory() {
  historyList.innerHTML = "";
  if (!savedChats.length) {
    const p = document.createElement("p");
    p.className = "muted small";
    p.textContent = "Your recent chats appear here.";
    historyList.appendChild(p);
    return;
  }
  savedChats.slice(0, 6).forEach(chat => {
    const button = document.createElement("button");
    button.className = "history-item";
    button.textContent = chat.title;
    button.title = chat.title;
    button.addEventListener("click", () => {
      messagesEl.innerHTML = "";
      welcomeEl.style.display = "none";
      chat.messages.forEach(m => addMessage(m.role, m.text, m.sources || []));
      history = [...chat.messages];
    });
    historyList.appendChild(button);
  });
}

function saveCurrentChat() {
  if (!history.length) return;
  const title = history.find(m => m.role === "user")?.text.slice(0, 38) || "Banking conversation";
  savedChats = [{ title, messages: history, savedAt: Date.now() }, ...savedChats.filter(c => c.title !== title)].slice(0, 8);
  localStorage.setItem("bankassist-chats", JSON.stringify(savedChats));
  renderHistory();
}

async function sendQuestion(question) {
  const clean = question.trim();
  if (!clean || sendBtn.disabled) return;
  addMessage("user", clean);
  history.push({ role: "user", text: clean });
  input.value = "";
  sendBtn.disabled = true;
  setTyping(true);
  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: clean })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Request failed.");
    addMessage("assistant", data.answer, data.sources || []);
    history.push({ role: "assistant", text: data.answer, sources: data.sources || [] });
    saveCurrentChat();
  } catch (error) {
    addMessage("assistant", `Sorry, I couldn't complete that request. ${error.message}`);
  } finally {
    setTyping(false);
    sendBtn.disabled = false;
    input.focus();
  }
}

form.addEventListener("submit", event => {
  event.preventDefault();
  sendQuestion(input.value);
});
document.querySelectorAll(".suggestion").forEach(button => {
  button.addEventListener("click", () => sendQuestion(button.dataset.question));
});

function openFilePicker() { fileInput.click(); }
document.getElementById("uploadBtn").addEventListener("click", openFilePicker);
document.getElementById("uploadSideBtn").addEventListener("click", openFilePicker);
fileInput.addEventListener("change", async () => {
  const file = fileInput.files[0];
  if (!file) return;
  if (file.size > 10 * 1024 * 1024) {
    uploadStatus.textContent = "File is larger than the 10 MB limit.";
    fileInput.value = "";
    return;
  }
  const formData = new FormData();
  formData.append("document", file);
  uploadStatus.textContent = `Uploading and indexing ${file.name}…`;
  try {
    const response = await fetch("/api/upload", { method: "POST", body: formData });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Upload failed.");
    uploadStatus.textContent = `${data.message} Added ${data.chunksAdded} searchable text chunks.`;
  } catch (error) {
    uploadStatus.textContent = `Upload error: ${error.message}`;
  } finally {
    fileInput.value = "";
  }
});

document.getElementById("newChatBtn").addEventListener("click", () => {
  saveCurrentChat();
  history = [];
  messagesEl.innerHTML = "";
  welcomeEl.style.display = "";
});
document.getElementById("menuBtn").addEventListener("click", () => {
  document.getElementById("sidebar").classList.toggle("open");
});
renderHistory();
