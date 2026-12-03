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

$("#pilotForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const email = $("#email").value.trim();
  if (!email) return;
  $("#formMessage").textContent = "Thanks — your pilot interest is recorded in this browser demo. Connect this form to your secure waitlist service before launch.";
  showToast("Thanks for exploring Speak AI. Your demo form was not sent anywhere.");
  event.currentTarget.reset();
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
