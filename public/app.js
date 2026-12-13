const $ = (id) => document.getElementById(id);
let mode = "generate";
let selectedFiles = [];
let generatedUrl = null;

const copy = {
  generate: { title: "Imagine it.<br><em>Generate it.</em>", desc: "Turn your ideas into stunning visuals with Nano Banana Pro.", chip: "✦ Nano Banana Pro", model: "Nano Banana Pro", caption: "High quality · detailed generation", button: "Generate image", heading: "Describe your image", upload: false },
  edit: { title: "Refine it.<br><em>Reimagine it.</em>", desc: "Upload an image and transform it with Nano Banana 2.1.", chip: "✦ Nano Banana 2.1", model: "Nano Banana 2.1", caption: "Precise edits · subject consistency", button: "Edit image", heading: "Upload & describe your edit", upload: true }
};

function setMode(next) {
  mode = next;
  const c = copy[mode];
  document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.mode === mode));
  $("crumb").textContent = mode === "edit" ? "Edit image" : "Create image";
  $("page-title").innerHTML = c.title;
  $("page-desc").textContent = c.desc;
  $("model-chip").textContent = c.chip;
  $("selected-model").textContent = c.model;
  $("model-caption").textContent = c.caption;
  $("button-text").textContent = c.button;
  $("task-heading").textContent = c.heading;
  $("upload-zone").style.display = c.upload ? "flex" : "none";
  $("prompt").placeholder = mode === "edit" ? "Describe exactly what you want to change. Example: Replace the background with a cinematic beach sunset while keeping the person’s face and outfit unchanged…" : "A cinematic editorial portrait of a futuristic explorer standing in a neon-lit Tokyo street at night, shot on 85mm lens…";
  $("prompt-label").textContent = mode === "edit" ? "EDIT INSTRUCTIONS" : "YOUR PROMPT";
  $("result-state").textContent = "WAITING FOR PROMPT";
}
document.querySelectorAll(".nav-item").forEach(b => b.addEventListener("click", () => setMode(b.dataset.mode)));
$("browse").addEventListener("click", e => { e.stopPropagation(); $("file-input").click(); });
$("upload-zone").addEventListener("click", () => $("file-input").click());
$("file-input").addEventListener("change", e => addFiles([...e.target.files]));
function addFiles(files) {
  selectedFiles = [...selectedFiles, ...files].slice(0,6);
  $("file-list").innerHTML = selectedFiles.map(f => `<span class="file-pill">${escapeHtml(f.name)}</span>`).join("");
}
function escapeHtml(s) { return s.replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
["dragenter","dragover"].forEach(ev => $("upload-zone").addEventListener(ev, e => {e.preventDefault();$("upload-zone").classList.add("drag");}));
["dragleave","drop"].forEach(ev => $("upload-zone").addEventListener(ev, e => {e.preventDefault();$("upload-zone").classList.remove("drag");}));
$("upload-zone").addEventListener("drop", e => addFiles([...e.dataTransfer.files].filter(f => f.type.startsWith("image/"))));
$("prompt").addEventListener("input", () => $("char-count").textContent = `${$("prompt").value.length} / 3000`);

async function checkApi() {
  try {
    const r = await fetch("/api/health"); const data = await r.json();
    $("api-status").textContent = data.configured ? "Connected · ready" : "Add API key on server";
    $("api-status").style.color = data.configured ? "#55d69a" : "#e5b56e";
  } catch { $("api-status").textContent = "Server unavailable"; }
}
checkApi();

$("generate").addEventListener("click", async () => {
  const prompt = $("prompt").value.trim();
  if (!prompt) { $("prompt").focus(); return showError("Please enter a prompt first."); }
  if (mode === "edit" && !selectedFiles.length) return showError("Upload at least one image to edit.");
  if (prompt.length > 3000) return showError("Prompt is too long. Keep it under 3000 characters.");
  const btn = $("generate"); btn.disabled = true;
  $("result-state").textContent = "CREATING…";
  $("result-canvas").innerHTML = '<div class="loading-state"><div class="spinner"></div>Creating your image…<br><small style="color:#777481;display:block;margin-top:7px">This may take a little while.</small></div>';
  $("result-actions").hidden = true;
  const form = new FormData(); form.append("prompt", prompt); form.append("mode", mode);
  selectedFiles.forEach(f => form.append("images", f));
  try {
    const response = await fetch("/api/generate", { method: "POST", body: form });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Request failed.");
    if (generatedUrl) URL.revokeObjectURL(generatedUrl);
    const image = data.images[0];
    const bytes = Uint8Array.from(atob(image.data), c => c.charCodeAt(0));
    const blob = new Blob([bytes], { type: image.mimeType });
    generatedUrl = URL.createObjectURL(blob);
    $("result-canvas").innerHTML = "";
    const img = document.createElement("img"); img.src = generatedUrl; img.alt = "Generated image"; img.className = "result-image";
    $("result-canvas").appendChild(img);
    $("result-state").textContent = "IMAGE READY";
    $("result-model").textContent = data.model;
    $("result-actions").hidden = false;
    $("download-btn").onclick = () => { const a = document.createElement("a"); a.href = generatedUrl; a.download = `nanopro-${Date.now()}.png`; a.click(); };
  } catch (err) { showError(err.message); $("result-state").textContent = "REQUEST FAILED"; }
  finally { btn.disabled = false; }
});
function showError(message) {
  const old = document.querySelector(".error"); if (old) old.remove();
  const box = document.createElement("div"); box.className = "error"; box.textContent = message;
  $("result-canvas").prepend(box);
}
