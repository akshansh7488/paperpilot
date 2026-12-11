const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const modal = $("#demoModal");
const toast = $("#toast");
const demoPlaceholder = $("#demoPlaceholder");
const demoLoading = $("#demoLoading");
const demoResults = $("#demoResults");

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("show"), 4200);
}

function openDemo() {
  if (typeof modal.showModal === "function") modal.showModal();
  else modal.setAttribute("open", "");
}

function closeDemo() {
  if (typeof modal.close === "function") modal.close();
  else modal.removeAttribute("open");
}

$$('[data-open-demo]').forEach((button) => button.addEventListener("click", openDemo));
$("#closeDemo").addEventListener("click", closeDemo);
$("#modalDemo").addEventListener("click", () => {
  closeDemo();
  $("#demo").scrollIntoView({ behavior: "smooth", block: "center" });
  window.setTimeout(runDemo, 450);
});
modal.addEventListener("click", (event) => { if (event.target === modal) closeDemo(); });

function resetDemo() {
  demoPlaceholder.hidden = false;
  demoLoading.hidden = true;
  demoResults.hidden = true;
}

function runDemo() {
  const task = $("#taskSelect").value;
  const age = $("#ageSelect").value;
  demoPlaceholder.hidden = true;
  demoResults.hidden = true;
  demoLoading.hidden = false;
  window.setTimeout(() => {
    const patterns = {
      "Picture description": ["Steady", "Typical", "High"],
      "Story retell": ["Varied", "Some longer", "Good"],
      "Read aloud": ["Developing", "Typical", "High"]
    };
    const [rhythm, pauses, confidence] = patterns[task];
    $("#resultTask").textContent = `${task.toUpperCase()} · ${age.toUpperCase()}`;
    $("#rhythmValue").textContent = rhythm;
    $("#pauseValue").textContent = pauses;
    $("#confidenceValue").textContent = confidence;
    demoLoading.hidden = true;
    demoResults.hidden = false;
  }, 1250);
}

$("#runDemo").addEventListener("click", runDemo);
$("#resetDemo").addEventListener("click", resetDemo);

const audiences = {
  family: {
    eyebrow: "FOR FAMILIES",
    title: "A reassuring next step—not another thing to worry about.",
    copy: "Use gentle prompts at a comfortable pace. Keep the recording, the notes, and the decision about what happens next in your hands.",
    items: ["Simple, plain-language explanations", "Private practice ideas for everyday routines", "Clear guidance on when to seek a professional view"],
    cta: "Explore family support"
  },
  clinician: {
    eyebrow: "FOR CLINICIANS",
    title: "Spend less time locating the moment. More time interpreting it.",
    copy: "Review a consistent sample, inspect what shaped a signal, and bring family observations into a workflow built for clinical judgement.",
    items: ["Audio-quality and confidence flags before review", "Editable observations and clear source clips", "Comparable samples and goal-based progress notes"],
    cta: "Shape the clinician pilot"
  }
};

$$('.tab').forEach((tab) => tab.addEventListener("click", () => {
  const mode = tab.dataset.audience;
  const data = audiences[mode];
  $$('.tab').forEach((item) => { item.classList.toggle("active", item === tab); item.setAttribute("aria-selected", item === tab ? "true" : "false"); });
  $("#audienceEyebrow").textContent = data.eyebrow;
  $("#audienceTitle").textContent = data.title;
  $("#audienceCopy").textContent = data.copy;
  $("#audienceCTA").textContent = data.cta;
  $("#audienceList").innerHTML = data.items.map((item) => `<li>${item}</li>`).join("");
  $("#audiencePanel").classList.remove("panel-refresh");
  requestAnimationFrame(() => $("#audiencePanel").classList.add("panel-refresh"));
}));

const accountModal = $("#accountModal");
let authMode = "login";
let accountState = null;
const recordings = new Map();
const recorders = new Map();

function clearProfileRecordings() {
  for (const recorder of recorders.values()) { recorder.onstop = null; if (recorder.state === "recording") recorder.stop(); recorder.stream.getTracks().forEach((track) => track.stop()); }
  recorders.clear();
  for (const recording of recordings.values()) URL.revokeObjectURL(recording.url);
  recordings.clear();
}

function readCookie(name) {
  const item = document.cookie.split("; ").find((value) => value.startsWith(`${name}=`));
  return item ? decodeURIComponent(item.split("=").slice(1).join("=")) : "";
}

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);
}

async function api(path, options = {}) {
  const headers = { ...(options.body ? { "Content-Type": "application/json" } : {}), ...(options.headers || {}) };
  if (options.method && options.method !== "GET") headers["X-CSRF-Token"] = readCookie("speak_csrf");
  const response = await fetch(path, { credentials: "same-origin", ...options, headers });
  const contentType = response.headers.get("content-type") || "";
  const payload = contentType.includes("application/json") ? await response.json() : null;
  if (!response.ok) throw new Error(payload?.detail || "Something went wrong. Please try again.");
  return payload;
}

function showAccountModal() {
  if (accountState) { $("#workspace").scrollIntoView({ behavior: "smooth" }); return; }
  accountModal.showModal();
}

function setAuthMode(mode) {
  authMode = mode;
  const register = mode === "register";
  $$(".auth-tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.authMode === mode));
  $$(".auth-register").forEach((field) => { field.hidden = !register; });
  $("#authTitle").textContent = register ? "Create your private workspace" : "Sign in to Speak AI";
  $("#authCopy").textContent = register ? "Use your own secure account to keep profiles and draft notes together." : "Access your private profiles and saved draft notes.";
  $("#authSubmit").textContent = register ? "Create secure account" : "Sign in securely";
  $("#authPassword").autocomplete = register ? "new-password" : "current-password";
  $("#authError").textContent = "";
}

function renderAccount(data) {
  accountState = data;
  $("#accountButton").textContent = data.user.display_name;
  $("#workspace").hidden = false;
  $("#accountName").textContent = data.user.display_name;
  $("#profileCount").textContent = data.children.length ? `${data.children.length} private profile${data.children.length === 1 ? "" : "s"}` : "No profiles yet";
  const recordsByChild = data.assessments.reduce((grouped, record) => ({ ...grouped, [record.child_id]: [...(grouped[record.child_id] || []), record] }), {});
  $("#profileList").innerHTML = data.children.length ? data.children.map((child) => {
    const records = recordsByChild[child.id] || [];
    return `<article class="profile-card"><div class="profile-card-head"><div><span class="profile-initial">${escapeHtml(child.nickname.slice(0, 1).toUpperCase())}</span><div><h4>${escapeHtml(child.nickname)}</h4><p>${escapeHtml(child.age_band)} years · ${escapeHtml(child.preferred_language)}</p></div></div><button class="delete-profile" data-delete-child="${child.id}" aria-label="Remove ${escapeHtml(child.nickname)}">×</button></div><div class="record-summary"><b>${records.length}</b><span>saved draft${records.length === 1 ? "" : "s"}</span><small>Audio storage is off</small></div><form class="assessment-form" data-child-id="${child.id}"><label>Save a planned activity<select name="task"><option value="picture_description">Picture description</option><option value="story_retell">Story retell</option><option value="read_aloud">Read aloud</option><option value="target_word_practice">Target-word practice</option></select></label><label>Private note <input name="note" maxlength="1000" placeholder="Optional context for this draft"></label><button class="text-save" type="submit">Save draft</button></form></article>`;
  }).join("") : `<div class="empty-profiles"><span>✦</span><h4>Your workspace is ready.</h4><p>Add a guardian-confirmed child profile when you are ready. No audio is stored here.</p></div>`;
  $$("[data-delete-child]").forEach((button) => button.addEventListener("click", deleteChild));
  $$(".assessment-form").forEach((form) => form.addEventListener("submit", saveAssessment));
  $$(".assessment-form").forEach((form) => { const capture = document.createElement("div"); capture.className = "voice-capture"; const recording = recordings.get(form.dataset.childId); capture.innerHTML = '<button class="button button-coral record-button" type="button">Record voice</button><span class="record-timer">00:00</span><audio class="recording-player" controls hidden></audio><small>Speak naturally for 10–60 seconds. The sample stays in this browser.</small>'; form.before(capture); if (recording) { capture.querySelector("button").textContent = "Record again"; const player = capture.querySelector("audio"); player.src = recording.url; player.hidden = false; } });
  const childSelect = $("#reportChild"); childSelect.replaceChildren();
  data.children.forEach((child) => { const option = document.createElement("option"); option.value = child.id; option.textContent = child.nickname; childSelect.append(option); });
  $("#reportSavePanel").hidden = !currentReport || !data.children.length;
  $$(".assessment-form").forEach((form) => { const saved = (data.reports || []).filter((report) => report.child_id === form.dataset.childId); if (!saved.length) return; const summary = document.createElement("p"); summary.className = "saved-report-summary"; summary.textContent = `${saved.length} saved recording report${saved.length === 1 ? "" : "s"}; latest: ${saved[0].data.quality}. Audio was not saved.`; form.after(summary); });
}

async function loadAccount() {
  try {
    const data = await api("/api/me");
    renderAccount(data);
  } catch (error) {
    if (!/sign in|session|account/i.test(error.message)) showToast("Your cloud workspace could not be loaded right now.");
  }
}

async function deleteChild(event) {
  const childId = event.currentTarget.dataset.deleteChild;
  if (!window.confirm("Remove this profile and its saved draft notes?")) return;
  try {
    await api(`/api/children/${childId}`, { method: "DELETE" });
    await loadAccount();
    showToast("Private profile removed.");
  } catch (error) { showToast(error.message); }
}

async function saveAssessment(event) {
  event.preventDefault();
  const form = event.currentTarget;
  try {
    const recording = recordings.get(form.dataset.childId); const voiceNote = recording ? `Voice sample recorded in browser (${recording.seconds}s). ` : "";
    await api(`/api/children/${form.dataset.childId}/assessments`, { method: "POST", body: JSON.stringify({ task: form.task.value, note: `${voiceNote}${form.note.value}`.trim() }) });
    await loadAccount();
    showToast("Draft activity saved to this private workspace.");
  } catch (error) { showToast(error.message); }
}

$("#accountButton").addEventListener("click", showAccountModal);
$("#closeAccount").addEventListener("click", () => accountModal.close());
accountModal.addEventListener("click", (event) => { if (event.target === accountModal) accountModal.close(); });
$$('[data-auth-mode]').forEach((tab) => tab.addEventListener("click", () => setAuthMode(tab.dataset.authMode)));

$("#authForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const error = $("#authError");
  error.textContent = "";
  const register = authMode === "register";
  const payload = register ? { email: $("#authEmail").value, password: $("#authPassword").value, display_name: $("#authName").value, privacy_consent: $("#authConsent").checked } : { email: $("#authEmail").value, password: $("#authPassword").value };
  try {
    await api(register ? "/api/auth/register" : "/api/auth/login", { method: "POST", body: JSON.stringify(payload) });
    accountModal.close();
    $("#authForm").reset();
    await loadAccount();
    $("#workspace").scrollIntoView({ behavior: "smooth", block: "start" });
    showToast(register ? "Your private workspace is ready." : "Signed in securely.");
  } catch (requestError) { error.textContent = requestError.message; }
});

$("#childForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    await api("/api/children", { method: "POST", body: JSON.stringify({ nickname: $("#childNickname").value, age_band: $("#childAgeBand").value, preferred_language: $("#childLanguage").value, guardian_confirmed: $("#guardianConfirm").checked }) });
    $("#childForm").reset();
    await loadAccount();
    showToast("Private profile saved. Audio remains off in this preview.");
  } catch (error) { showToast(error.message); }
});

$("#logoutButton").addEventListener("click", async () => {
  try {
    await api("/api/auth/logout", { method: "POST" });
    clearProfileRecordings();
    currentReport = null; $("#reportSavePanel").hidden = true;
    accountState = null;
    $("#workspace").hidden = true;
    $("#accountButton").textContent = "Sign in";
    showToast("Signed out of your private workspace.");
  } catch (error) { showToast(error.message); }
});

$("#deleteAccountButton").addEventListener("click", async () => {
  const password = window.prompt("To permanently delete your Speak AI preview account, profiles, and draft notes, enter your password.");
  if (password === null) return;
  if (!password) { showToast("Account deletion was cancelled. No data was removed."); return; }
  if (!window.confirm("This permanently deletes your account and all saved profiles and draft notes. Continue?")) return;
  try {
    await api("/api/account", { method: "DELETE", body: JSON.stringify({ password }) });
    clearProfileRecordings();
    currentReport = null; $("#reportSavePanel").hidden = true;
    accountState = null;
    $("#workspace").hidden = true;
    $("#accountButton").textContent = "Sign in";
    showToast("Your preview account and saved data were deleted.");
  } catch (error) { showToast(error.message); }
});

$("#navToggle").addEventListener("click", () => {
  const header = $(".site-header");
  const expanded = header.classList.toggle("menu-open");
  $("#navToggle").setAttribute("aria-expanded", String(expanded));
  $("#navToggle").textContent = expanded ? "×" : "☰";
});

$$('#siteNav a').forEach((link) => link.addEventListener("click", () => {
  $(".site-header").classList.remove("menu-open");
  $("#navToggle").setAttribute("aria-expanded", "false");
  $("#navToggle").textContent = "☰";
}));

$("#year").textContent = new Date().getFullYear();
loadAccount();

document.addEventListener("click", async (event) => {
  const button = event.target.closest(".profile-card .record-button");
  if (!button) return;
  const form = button.closest(".profile-card").querySelector(".assessment-form"); const childId = form.dataset.childId; const capture = button.closest(".voice-capture"); const active = recorders.get(childId);
  if (active) { active.stop(); return; }
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { showToast("This browser does not support voice recording."); return; }
  try { const stream = await navigator.mediaDevices.getUserMedia({ audio: true }); const recorder = new MediaRecorder(stream); const chunks = []; const started = Date.now(); const timer = capture.querySelector(".record-timer"); const player = capture.querySelector("audio"); const tick = window.setInterval(() => { timer.textContent = new Date(Date.now() - started).toISOString().slice(14, 19); }, 1000); recorders.set(childId, recorder); button.textContent = "Stop recording"; recorder.ondataavailable = (item) => { if (item.data.size) chunks.push(item.data); }; recorder.onstop = () => { window.clearInterval(tick); stream.getTracks().forEach((track) => track.stop()); recorders.delete(childId); const seconds = Math.max(1, Math.round((Date.now() - started) / 1000)); const url = URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType || "audio/webm" })); recordings.set(childId, { url, seconds }); player.src = url; player.hidden = false; button.textContent = "Record again"; showToast("Voice sample ready for playback. It stays in this browser."); }; recorder.start(); } catch (error) { showToast(error.name === "NotAllowedError" ? "Microphone access was blocked. Allow it in your browser settings and try again." : "We could not start the microphone. Please try again."); }
});

const liveRecordButton = $("#liveRecordButton");
const liveRecordStatus = $("#liveRecordStatus");
const liveRecordTimer = $("#liveRecordTimer");
const liveRecordDot = $("#liveRecordDot");
const liveRecordPlayer = $("#liveRecordPlayer");
const liveRecordDownload = $("#liveRecordDownload");
const liveRecordHelp = $("#liveRecordHelp");
let currentReport = null;
let liveRecorder = null;
let liveRecordingUrl = null;
let liveTimer = null;
let liveStarted = 0;

function finishLiveRecording() {
  if (liveRecorder?.state === "recording") liveRecorder.stop();
}

liveRecordButton.addEventListener("click", async () => {
  if (liveRecorder?.state === "recording") { finishLiveRecording(); return; }
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    liveRecordHelp.textContent = "This browser cannot record audio. Try an updated browser on a device with a microphone.";
    return;
  }
  liveRecordButton.disabled = true;
  liveRecordStatus.textContent = "Opening microphone…";
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const recorder = new MediaRecorder(stream);
    const chunks = [];
    liveStarted = Date.now();
    liveRecorder = recorder;
    recorder.addEventListener("dataavailable", (event) => { if (event.data.size) chunks.push(event.data); });
    recorder.addEventListener("stop", () => {
      clearInterval(liveTimer);
      stream.getTracks().forEach((track) => track.stop());
      liveRecordDot.classList.remove("active");
      liveRecordButton.textContent = "Record again";
      if (!chunks.length) { liveRecordStatus.textContent = "No audio captured"; liveRecordHelp.textContent = "Please check your microphone and try again."; return; }
      if (liveRecordingUrl) URL.revokeObjectURL(liveRecordingUrl);
      const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
      liveRecordingUrl = URL.createObjectURL(blob);
      liveRecordPlayer.src = liveRecordingUrl;
      liveRecordPlayer.hidden = false;
      liveRecordDownload.href = liveRecordingUrl;
      liveRecordDownload.download = blob.type.includes("mp4") ? "speak-ai-recording.m4a" : "speak-ai-recording.webm";
      liveRecordDownload.hidden = false;
      liveRecordStatus.textContent = "Recording ready to play";
      liveRecordHelp.textContent = "Listen, download, or record again. Reloading this page removes the recording from the site.";
    }, { once: true });
    recorder.addEventListener("error", () => { finishLiveRecording(); liveRecordStatus.textContent = "Recording interrupted"; }, { once: true });
    recorder.start();
    liveRecordStatus.textContent = "Recording now";
    liveRecordDot.classList.add("active");
    liveRecordButton.textContent = "Stop recording";
    liveRecordHelp.textContent = "Invite the child to speak naturally. Recording stops automatically after one minute.";
    liveRecordTimer.textContent = "00:00";
    liveTimer = setInterval(() => {
      const seconds = Math.min(60, Math.floor((Date.now() - liveStarted) / 1000));
      liveRecordTimer.textContent = `00:${String(seconds).padStart(2, "0")}`;
      if (seconds >= 60) finishLiveRecording();
    }, 250);
  } catch (error) {
    liveRecordStatus.textContent = "Microphone unavailable";
    liveRecordHelp.textContent = error.name === "NotAllowedError" ? "Microphone permission was blocked. Allow this site to use the microphone in your browser and try again." : "Check that a microphone is connected, then try again.";
  } finally { liveRecordButton.disabled = false; }
});

window.addEventListener("pagehide", () => { finishLiveRecording(); if (liveRecordingUrl) URL.revokeObjectURL(liveRecordingUrl); });

function reportLine(parent, label, value) {
  const line = document.createElement("p");
  const heading = document.createElement("strong"); heading.textContent = `${label}: `;
  line.append(heading, document.createTextNode(value)); parent.append(line);
}

$("#reportForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const error = $("#reportError"); const output = $("#realReport");
  error.textContent = ""; output.hidden = true; currentReport = null; $("#reportSavePanel").hidden = true;
  const file = $("#reportFile").files[0];
  if (!file && !liveRecordingUrl) { error.textContent = "Record a voice above or choose an audio file first."; return; }
  try {
    const blob = file || await (await fetch(liveRecordingUrl)).blob();
    if (blob.size > 15 * 1024 * 1024) throw new Error("Please choose a recording under 15 MB.");
    const context = new (window.AudioContext || window.webkitAudioContext)();
    let decoded;
    try { decoded = await context.decodeAudioData(await blob.arrayBuffer()); } finally { await context.close(); }
    if (decoded.duration > 300) throw new Error("Please use a recording under five minutes.");
    if (typeof window.measureAudio !== "function") throw new Error("The analysis tool did not load. Refresh the page and try again.");
    const metrics = window.measureAudio(decoded.getChannelData(0), decoded.sampleRate);
    const transcript = $("#reportTranscript").value.trim();
    currentReport = { task: $("#reportTask").value, language: $("#reportLanguage").value.trim(), duration_seconds: metrics.duration, active_seconds: metrics.activeSeconds, pause_count: metrics.pauses, quality: metrics.quality, issues: metrics.issues, transcript };
    const words = transcript ? transcript.split(/\s+/).filter(Boolean).length : 0;
    const title = document.createElement("h3"); title.textContent = metrics.issues.length ? "More audio needed" : "Recording observation report";
    output.replaceChildren(title);
    reportLine(output, "Source", "The audio selected on this device; measurements calculated directly from its waveform.");
    reportLine(output, "Activity and language", `${$("#reportTask").value} · ${$("#reportLanguage").value.trim()}`);
    reportLine(output, "Recording length", `${metrics.duration.toFixed(1)} seconds`);
    reportLine(output, "Possible voice or sound activity", `${metrics.activeSeconds.toFixed(1)} seconds (automatic estimate; other sounds may count)`);
    reportLine(output, "Pauses", `${metrics.pauses} quiet gaps of at least 0.3 seconds between detected sound`);
    reportLine(output, "Recording quality", metrics.quality);
    if (metrics.issues.length) reportLine(output, "Why to try again", metrics.issues.join(" "));
    reportLine(output, "Transcript", transcript ? `Guardian-entered, not automatically verified: ${transcript}` : "Unavailable. No trustworthy automatic transcript was produced.");
    reportLine(output, "Speech rate", !metrics.issues.length && words >= 5 ? `${Math.round(words / (metrics.activeSeconds / 60))} words per active minute, based on the guardian-entered transcript; verify the words and speaker before interpreting` : "Unavailable without a usable sample and a checked transcript of at least five words.");
    reportLine(output, "Limits", "Sound activity can include noise or another speaker. This report does not score pronunciation, fluency, language development, or diagnose a condition.");
    reportLine(output, "Question for a speech-language professional", "Is this sample representative of how the child speaks during everyday conversation in their languages?");
    reportLine(output, "Privacy", "This report and recording stay in this browser session; they are removed on reload. Download the recording separately if you want to keep it.");
    output.hidden = false; output.scrollIntoView({ behavior: "smooth", block: "start" });
    $("#reportSavePanel").hidden = !accountState?.children?.length;
  } catch (cause) { error.textContent = cause.message || "This audio format could not be analyzed in this browser."; }
});

$("#saveRealReport").addEventListener("click", async () => {
  const status = $("#reportSaveStatus"); status.textContent = "";
  if (!currentReport || !accountState) { status.textContent = "Sign in and analyze a recording first."; return; }
  try { await api(`/api/children/${$("#reportChild").value}/reports`, { method: "POST", body: JSON.stringify({ ...currentReport, guardian_consented: $("#reportConsent").checked }) }); await loadAccount(); status.textContent = "Report saved privately to this child profile. Audio was not uploaded."; }
  catch (error) { status.textContent = error.message; }
});
