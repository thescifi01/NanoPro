const $ = (id) => document.getElementById(id);
let mode = "generate";
let selectedFiles = [];
let generatedUrl = null;

const modes = {
  generate: { model: "Nano Banana Pro", description: "For high-quality image creation", action: "Generate", promptLabel: "Describe your image", placeholder: "A quiet modern cabin in a pine forest, morning fog, soft natural light, editorial photography…", hint: "Describe the subject, setting, style and lighting." },
  edit: { model: "Nano Banana 2.1", description: "For precise image editing", action: "Apply edit", promptLabel: "What should change?", placeholder: "Remove the background and replace it with a warm studio backdrop. Keep the subject and details unchanged…", hint: "Upload an image, then describe the changes you want." }
};

function setMode(next) {
  mode = next;
  const config = modes[mode];
  $("create-tab").classList.toggle("active", mode === "generate");
  $("edit-tab").classList.toggle("active", mode === "edit");
  $("create-tab").setAttribute("aria-selected", String(mode === "generate"));
  $("edit-tab").setAttribute("aria-selected", String(mode === "edit"));
  $("upload-block").hidden = mode !== "edit";
  $("model-name").textContent = config.model;
  $("model-desc").textContent = config.description;
  $("button-label").textContent = config.action;
  $("prompt-label").textContent = config.promptLabel;
  $("prompt").placeholder = config.placeholder;
  $("prompt-hint").textContent = config.hint;
  $("result-state").textContent = "Ready when you are";
}
document.querySelectorAll(".mode-tab").forEach(button => button.addEventListener("click", () => setMode(button.dataset.mode)));

$("prompt").addEventListener("input", () => $("char-count").textContent = `${$("prompt").value.length} / 3000`);
$("dropzone").addEventListener("click", () => $("file-input").click());
$("file-input").addEventListener("change", event => addFiles([...event.target.files]));
["dragenter", "dragover"].forEach(name => $("dropzone").addEventListener(name, event => { event.preventDefault(); $("dropzone").classList.add("drag"); }));
["dragleave", "drop"].forEach(name => $("dropzone").addEventListener(name, event => { event.preventDefault(); $("dropzone").classList.remove("drag"); }));
$("dropzone").addEventListener("drop", event => {
  event.preventDefault();
  addFiles([...event.dataTransfer.files].filter(file => file.type.startsWith("image/")));
});

function addFiles(files) {
  const allowed = ["image/png", "image/jpeg", "image/webp", "image/heic", "image/heif"];
  const valid = files.filter(file => allowed.includes(file.type) && file.size <= 15 * 1024 * 1024);
  selectedFiles = [...selectedFiles, ...valid].slice(0, 14);
  renderFiles();
  if (files.length !== valid.length) showError("Some files were skipped. Use PNG, JPG, WEBP or HEIC images up to 15 MB.");
}
function renderFiles() {
  $("preview-list").replaceChildren();
  selectedFiles.forEach((file, index) => {
    const item = document.createElement("div"); item.className = "preview-item";
    const img = document.createElement("img"); img.alt = file.name; img.src = URL.createObjectURL(file);
    const remove = document.createElement("button"); remove.type = "button"; remove.textContent = "×"; remove.setAttribute("aria-label", "Remove " + file.name);
    remove.addEventListener("click", () => { selectedFiles.splice(index, 1); renderFiles(); });
    item.append(img, remove); $("preview-list").append(item);
  });
}
async function checkApi() {
  try {
    const response = await fetch("/api/health");
    const data = await response.json();
    $("api-status").textContent = data.configured ? "API ready" : "API key required";
    $("api-indicator").className = "api-indicator " + (data.configured ? "ready" : "offline");
  } catch {
    $("api-status").textContent = "Server unavailable";
    $("api-indicator").className = "api-indicator offline";
  }
}
checkApi();

$("generate").addEventListener("click", async () => {
  const prompt = $("prompt").value.trim();
  if (!prompt) { $("prompt").focus(); showError("Add a prompt to continue."); return; }
  if (mode === "edit" && selectedFiles.length === 0) { showError("Choose at least one image to edit."); return; }

  const button = $("generate");
  button.disabled = true;
  $("result-state").textContent = "Working…";
  $("result-actions").hidden = true;
  $("result-canvas").innerHTML = '<div class="loading"><div class="spinner"></div><span>Creating your image…</span></div>';

  const form = new FormData();
  form.append("prompt", prompt);
  form.append("mode", mode);
  form.append("aspectRatio", $("aspect-ratio").value);
  form.append("imageSize", $("image-size").value);
  if (mode === "edit") selectedFiles.forEach(file => form.append("images", file));

  try {
    const response = await fetch("/api/generate", { method: "POST", body: form });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "The request failed.");
    if (generatedUrl) URL.revokeObjectURL(generatedUrl);
    const image = data.images[0];
    const bytes = Uint8Array.from(atob(image.data), character => character.charCodeAt(0));
    const blob = new Blob([bytes], { type: image.mimeType });
    generatedUrl = URL.createObjectURL(blob);
    const img = document.createElement("img");
    img.src = generatedUrl; img.alt = "NanoPro generated result"; img.className = "result-image";
    $("result-canvas").replaceChildren(img);
    $("result-state").textContent = "Image ready";
    $("result-meta").textContent = `${data.imageSize} · ${data.aspectRatio} · ${data.model}`;
    $("result-actions").hidden = false;
    $("download-btn").onclick = () => {
      const anchor = document.createElement("a");
      anchor.href = generatedUrl; anchor.download = `nanopro-${Date.now()}.png`; anchor.click();
    };
  } catch (error) {
    $("result-canvas").innerHTML = "";
    showError(error.message);
    $("result-state").textContent = "Could not generate";
  } finally {
    button.disabled = false;
  }
});

function showError(message) {
  const error = document.createElement("div");
  error.className = "error"; error.textContent = message;
  $("result-canvas").prepend(error);
}
$("clear-output").addEventListener("click", () => {
  if (generatedUrl) URL.revokeObjectURL(generatedUrl);
  generatedUrl = null;
  $("result-canvas").innerHTML = '<div class="empty"><div class="empty-mark">N<span>✳</span></div><b>Your image will appear here</b><p>Start with a prompt. Your result will be ready to preview and download.</p></div>';
  $("result-actions").hidden = true;
  $("result-state").textContent = "Ready when you are";
});
