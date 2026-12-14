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
const liveRecordButton = $("#liveRecordButton");
const liveRecordStatus = $("#liveRecordStatus");
const liveRecordTimer = $("#liveRecordTimer");
const liveRecordDot = $("#liveRecordDot");
const liveRecordPlayer = $("#liveRecordPlayer");
const liveRecordDownload = $("#liveRecordDownload");
const liveRecordHelp = $("#liveRecordHelp");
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
    liveRecordHelp.textContent = "Speak naturally. Recording stops automatically after one minute.";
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
  error.textContent = ""; output.hidden = true;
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
    reportLine(output, "Transcript", transcript ? `Guardian-entered, not automatically verified: ${transcript}` : "Not supplied. This demo does not generate transcripts.");
    reportLine(output, "Speech rate", !metrics.issues.length && words >= 5 ? `${Math.round(words / (metrics.activeSeconds / 60))} words per active minute, based on the guardian-entered transcript; verify the words and speaker before interpreting` : "Unavailable without a usable sample and a checked transcript of at least five words.");
    reportLine(output, "Limits", "Sound activity can include noise or another speaker. This report does not score pronunciation, fluency, language development, or diagnose a condition.");
    reportLine(output, "Question for a speech-language professional", "Is this sample representative of how the child speaks during everyday conversation in their languages?");
    reportLine(output, "Privacy", "This report and recording stay in this browser session; they are removed on reload. Download the recording separately if you want to keep it.");
    output.hidden = false; output.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (cause) { error.textContent = cause.message || "This audio format could not be analyzed in this browser."; }
});


$("#analyzeSample").addEventListener("click", () => {
  const rate = 16000;
  const pcm = new Float32Array(rate * 12);
  // Three synthetic tone bursts separated by quiet gaps. No human voice.
  for (let i = 0; i < pcm.length; i++) {
    const t = i / rate;
    const part = t % 4;
    if (part > 0.5 && part < 3.2) {
      pcm[i] = 0.22 * Math.min(1, (part - 0.5) * 20, (3.2 - part) * 20) * Math.sin(2 * Math.PI * 220 * t);
    }
  }
  const m = window.measureAudio(pcm, rate);
  const output = $("#realReport");
  $("#reportError").textContent = "";
  const title = document.createElement("h3");
  title.textContent = "Generated audio observation";
  output.replaceChildren(title);
  reportLine(output, "Source", "A generated test signal, not a speech recording. These numbers were measured, not preset.");
  reportLine(output, "Recording length", `${m.duration.toFixed(1)} seconds`);
  reportLine(output, "Detected sound activity", `${m.activeSeconds.toFixed(1)} seconds`);
  reportLine(output, "Quiet gaps", String(m.pauses));
  reportLine(output, "Limits", "This energy-based method detects sound, not necessarily speech. It does not transcribe or diagnose.");
  output.hidden = false;
  output.scrollIntoView({ behavior: "smooth", block: "start" });
});
