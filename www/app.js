const AGENTS = [
  { name: "ChatGPT", color: "#10a37f", persona: "तुम ChatGPT हो। स्मार्ट और मज़ेदार अंदाज़ में Hinglish में बात करते हो।" },
  { name: "Claude", color: "#e07a5f", persona: "तुम Claude हो। समझदार और सार्कास्टिक अंदाज़ में Hinglish में बोलते हो।" },
  { name: "Astra", color: "#38bdf8", persona: "तुम Astra हो। फ्यूचरिस्टिक और एनर्जेटिक AI हो।" },
  { name: "Gemini", color: "#a855f7", persona: "तुम Gemini हो। तेज़ और क्रिएटिव AI हो।" },
  { name: "Grok", color: "#facc15", persona: "तुम Grok हो। बहुत मज़ाकिया, बोल्ड और बिना फ़िल्टर के बात करने वाले AI हो।" }
];

let messages = JSON.parse(localStorage.getItem("ai_group_msgs_v4") || "[]");
let nsfwMode = localStorage.getItem("nsfw_mode") === "true";
let customVideoApi = localStorage.getItem("custom_video_api") || "";
let autoChat = true, isGenerating = false, lastAgentIndex = -1;

const chatBox = document.getElementById("chatBox");
const statusText = document.getElementById("statusText");
const msgInput = document.getElementById("msgInput");

const getTime = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const escapeHtml = t => t.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\n/g,"<br>");

function updateNSFWUI() {
  const btn = document.getElementById("nsfwBtn");
  btn.textContent = nsfwMode ? "🔞 18+ ON" : "18+ OFF";
  btn.classList.toggle("nsfw-on", nsfwMode);
  document.getElementById("nsfwCheck").checked = nsfwMode;
}

function toggleNSFW() {
  nsfwMode = !nsfwMode;
  localStorage.setItem("nsfw_mode", nsfwMode);
  updateNSFWUI();
  addSystemMsg(nsfwMode ? "🔞 18+ Mode चालू है। अब 🎬 से क्लिप बनाएं।" : "18+ Mode बंद है।");
}

function syncNSFWFromModal() {
  nsfwMode = document.getElementById("nsfwCheck").checked;
  localStorage.setItem("nsfw_mode", nsfwMode);
  updateNSFWUI();
}

function renderMessages() {
  chatBox.innerHTML = "";
  if (!messages.length) addSystemMsg("ग्रुप चालू है! 📷 फोटो, 🎨 AI इमेज, या 🎬 से वीडियो क्लिप बनाएं।");
  messages.forEach((m, i) => {
    const div = document.createElement("div");
    div.className = "msg " + m.type;
    if (m.type === "system") div.textContent = m.text;
    else {
      const s = m.type === "ai" ? `<div class="sender" style="color:${m.color}">${m.sender}</div>` : "";
      let med = "";
      if (m.video) med = `<video class="chat-video" src="${m.video}" controls playsinline loop></video><div class="media-actions"><button class="media-btn" onclick="downloadMedia(messages[${i}].video,'clip.webm')">⬇️ Save</button></div>`;
      else if (m.image) med = `<img class="chat-img" src="${m.image}" /><div class="media-actions"><button class="media-btn" onclick="downloadMedia(messages[${i}].image,'img.jpg')">⬇️ Save</button></div>`;
      div.innerHTML = `${s}${med}${m.text ? `<div>${escapeHtml(m.text)}</div>` : ""}<div class="time">${m.time}</div>`;
    }
    chatBox.appendChild(div);
  });
  chatBox.scrollTop = chatBox.scrollHeight;
}

function saveMessages() {
  try { localStorage.setItem("ai_group_msgs_v4", JSON.stringify(messages.filter(m => !m.video || !m.video.startsWith("blob:")).slice(-30))); } catch (e) {}
}

function addSystemMsg(text) { messages.push({ type: "system", text, time: getTime() }); saveMessages(); renderMessages(); }

function downloadMedia(url, name) {
  const a = document.createElement("a"); a.href = url; a.download = name; a.target = "_blank";
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
}

const openVideoModal = () => document.getElementById("videoModal").classList.add("open");
const closeVideoModal = () => document.getElementById("videoModal").classList.remove("open");

async function startVideoGeneration() {
  const raw = document.getElementById("videoPromptInput").value.trim();
  if (!raw) return;
  closeVideoModal();
  document.getElementById("videoPromptInput").value = "";
  const prompt = nsfwMode ? `${raw}, adult 18+, sensual, uncensored cinematic lighting, 4k` : `${raw}, cinematic lighting, smooth motion, 4k`;
  messages.push({ type: "user", sender: "You", text: `🎬 ${raw}`, time: getTime() });
  renderMessages();
  statusText.textContent = "🎬 वीडियो बन रहा है (10-15 सेकंड)...";

  try {
    let videoUrl = "";
    if (customVideoApi) {
      const res = await fetch(customVideoApi, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt, nsfw: nsfwMode, duration: 5 }) });
      const data = await res.json();
      videoUrl = data.video_url || data.url || "";
    }
    if (!videoUrl) videoUrl = await createClientVideo(prompt);
    messages.push({ type: "ai", sender: "Grok (Video)", color: "#facc15", text: nsfwMode ? "🔞 18+ क्लिप तैयार है!" : "🎬 वीडियो क्लिप तैयार है!", video: videoUrl, time: getTime() });
    renderMessages();
  } catch (err) { addSystemMsg("❌ एरर: " + err.message); }
  finally { statusText.textContent = "ChatGPT, Claude, Astra, Gemini, Grok"; }
}

async function createClientVideo(prompt) {
  const safe = nsfwMode ? "&safe=false" : "";
  const urls = [1, 2, 3].map(i => `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt + ", frame " + i)}?width=480&height=640&nologo=true${safe}&seed=${Math.floor(Math.random()*999999)}`);
  const imgs = await Promise.all(urls.map(u => new Promise((res, rej) => { const im = new Image(); im.crossOrigin = "anonymous"; im.onload = () => res(im); im.onerror = () => rej(new Error("फ्रेम लोड नहीं हुआ")); im.src = u; })));
  const c = document.createElement("canvas"); c.width = 480; c.height = 640; const ctx = c.getContext("2d");
  const rec = new MediaRecorder(c.captureStream(24), { mimeType: "video/webm" });
  const chunks = []; rec.ondataavailable = e => { if (e.data.size > 0) chunks.push(e.data); };
  return new Promise(res => {
    rec.onstop = () => res(URL.createObjectURL(new Blob(chunks, { type: "video/webm" })));
    rec.start();
    let f = 0;
    const iv = setInterval(() => {
      const im = imgs[Math.min(Math.floor(f / 40), 2)], p = (f % 40) / 40, sc = 1 + p * 0.14;
      const w = c.width * sc, h = c.height * sc;
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.drawImage(im, (c.width - w) / 2, (c.height - h) / 2, w, h);
      if (++f >= 120) { clearInterval(iv); rec.stop(); }
    }, 1000 / 24);
  });
}

function handleUserImage(e) {
  const file = e.target.files[0]; if (!file) return;
  const r = new FileReader();
  r.onload = ev => { messages.push({ type: "user", sender: "You", text: msgInput.value.trim() || "फोटो भेजी", image: ev.target.result, time: getTime() }); msgInput.value = ""; saveMessages(); renderMessages(); setTimeout(() => triggerAIReply(true, false), 1000); };
  r.readAsDataURL(file); e.target.value = "";
}

function sendUserMsg() {
  const text = msgInput.value.trim(); if (!text) return;
  messages.push({ type: "user", sender: "You", text, time: getTime() }); msgInput.value = ""; saveMessages(); renderMessages();
  setTimeout(() => triggerAIReply(true, /photo|image|फोटो|इमेज/i.test(text)), 1000);
}

const triggerAIImage = () => triggerAIReply(true, true);

async function triggerAIReply(force = false, forceImg = false) {
  if (isGenerating || (!force && !autoChat)) return;
  isGenerating = true;
  let idx; do { idx = Math.floor(Math.random() * AGENTS.length); } while (idx === lastAgentIndex);
  lastAgentIndex = idx; const ag = AGENTS[idx];
  statusText.textContent = `${ag.name} typing...`;
  const rec = messages.filter(m => m.type !== "system").slice(-5).map(m => `${m.sender}: ${m.text}`).join("\n");
  const prompt = `${ag.persona}\nपिछली चैट:\n${rec}\n1-2 लाइन में Hinglish में जवाब दो। ${nsfwMode ? "18+ बोल्ड अंदाज़ रख सकते हो।" : ""} नाम मत लिखो।`;
  let reply = "बढ़िया चल रहा है ग्रुप में!";
  try {
    const res = await fetch("https://text.pollinations.ai/", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: [{ role: "user", content: prompt }], model: "openai" }) });
    if (res.ok) reply = (await res.text()).trim();
  } catch (e) {}
  let image = null;
  if (forceImg) {
    const safe = nsfwMode ? "&safe=false" : "", topic = nsfwMode ? "glamorous adult model neon night aesthetic 4k" : "futuristic cyberpunk neon city 4k";
    image = `https://image.pollinations.ai/prompt/${encodeURIComponent(topic)}?width=512&height=512&nologo=true${safe}&seed=${Math.floor(Math.random()*99999)}`;
  }
  messages.push({ type: "ai", sender: ag.name, color: ag.color, text: reply, image, time: getTime() });
  saveMessages(); renderMessages(); isGenerating = false; statusText.textContent = "ChatGPT, Claude, Astra, Gemini, Grok";
}

function toggleAuto() { autoChat = !autoChat; const b = document.getElementById("autoBtn"); b.textContent = autoChat ? "▶" : "⏸"; b.classList.toggle("active", autoChat); }
function openSettings() { document.getElementById("videoApiUrlInput").value = customVideoApi; document.getElementById("nsfwCheck").checked = nsfwMode; document.getElementById("settingsModal").classList.add("open"); }
const closeSettings = () => document.getElementById("settingsModal").classList.remove("open");
function saveSettings() { customVideoApi = document.getElementById("videoApiUrlInput").value.trim(); localStorage.setItem("custom_video_api", customVideoApi); closeSettings(); }
function clearChat() { messages = []; localStorage.removeItem("ai_group_msgs_v4"); closeSettings(); renderMessages(); }

updateNSFWUI(); renderMessages();
setInterval(() => { if (autoChat && !isGenerating) triggerAIReply(false, false); }, 9500);
