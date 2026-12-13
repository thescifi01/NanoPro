const $ = (id) => document.getElementById(id);
let mode = "generate";

const THEME_KEY = "nanopro-theme";
function applyTheme(theme) {
  const dark = theme === "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  $("theme-icon").textContent = dark ? "☀" : "☾";
  $("theme-toggle").setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
  $("theme-toggle").title = dark ? "Switch to light mode" : "Switch to dark mode";
  $("theme-toggle").querySelector(".theme-label").textContent = dark ? "Light mode" : "Dark mode";
  document.querySelector('meta[name="theme-color"]').setAttribute("content", dark ? "#111210" : "#f7f7f5");
}
const savedTheme = localStorage.getItem(THEME_KEY);
applyTheme(savedTheme === "dark" ? "dark" : "light");
$("theme-toggle").addEventListener("click", () => {
  const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  localStorage.setItem(THEME_KEY, nextTheme);
  applyTheme(nextTheme);
});

let selectedFiles = [];
let generatedUrl = null;
let currentImageBlob = null;
let galleryItems = [];
const DB_NAME = "nanopro-gallery";
const DB_VERSION = 1;
const STORE_NAME = "images";

const modes = {
  generate: { model: "Nano Banana Pro", description: "For high-quality image creation", action: "Generate", promptLabel: "Describe your image", placeholder: "A quiet modern cabin in a pine forest, morning fog, soft natural light, editorial photography…", hint: "Describe the subject, setting, style and lighting." },
  edit: { model: "Nano Banana 2.1", description: "For precise image editing", action: "Apply edit", promptLabel: "What should change?", placeholder: "Remove the background and replace it with a warm studio backdrop. Keep the subject and details unchanged…", hint: "Upload an image, then describe the changes you want." }
};

function openGalleryView() {
  $("studio-view").hidden = true;
  $("studio-heading").hidden = true;
  $("gallery-view").hidden = false;
  $("studio-nav").classList.remove("active");
  $("gallery-nav").classList.add("active");
  renderGallery();
}
function openStudioView() {
  $("studio-view").hidden = false;
  $("studio-heading").hidden = false;
  $("gallery-view").hidden = true;
  $("studio-nav").classList.add("active");
  $("gallery-nav").classList.remove("active");
}
$("studio-nav").addEventListener("click", openStudioView);
$("gallery-nav").addEventListener("click", openGalleryView);
$("start-creating").addEventListener("click", openStudioView);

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

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) return reject(new Error("This browser does not support local image storage."));
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("createdAt", "createdAt", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not open the local gallery."));
  });
}
async function galleryRequest(action, value) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, action === "getAll" ? "readonly" : "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const request = action === "getAll" ? store.getAll() : action === "delete" ? store.delete(value) : action === "clear" ? store.clear() : store.put(value);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Gallery storage request failed."));
    tx.oncomplete = () => db.close();
    tx.onerror = () => { db.close(); reject(tx.error || new Error("Gallery transaction failed.")); };
  });
}
async function loadGallery() {
  try {
    galleryItems = await galleryRequest("getAll");
    galleryItems.sort((a, b) => b.createdAt - a.createdAt);
    updateGalleryCount();
    renderGallery();
  } catch (error) {
    console.warn("NanoPro gallery:", error);
    $("gallery-empty").hidden = false;
    $("gallery-empty").querySelector("p").textContent = "Local image storage is unavailable in this browser.";
  }
}
function updateGalleryCount() {
  $("gallery-count").textContent = galleryItems.length;
  $("gallery-total").textContent = `${galleryItems.length} ${galleryItems.length === 1 ? "image" : "images"}`;
}
async function saveToGallery(blob, metadata) {
  const item = {
    id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)),
    blob,
    prompt: metadata.prompt,
    model: metadata.model,
    mode: metadata.mode,
    aspectRatio: metadata.aspectRatio,
    imageSize: metadata.imageSize,
    mimeType: blob.type || "image/png",
    createdAt: Date.now()
  };
  await galleryRequest("put", item);
  galleryItems.unshift(item);
  updateGalleryCount();
  return item;
}
function renderGallery() {
  const grid = $("gallery-grid");
  grid.replaceChildren();
  $("gallery-empty").hidden = galleryItems.length > 0;
  $("gallery-total").textContent = `${galleryItems.length} ${galleryItems.length === 1 ? "image" : "images"}`;
  galleryItems.forEach(item => {
    const card = document.createElement("article"); card.className = "gallery-card";
    const imageButton = document.createElement("button"); imageButton.type = "button"; imageButton.className = "gallery-image-button"; imageButton.setAttribute("aria-label", "Open image");
    const img = document.createElement("img"); img.src = URL.createObjectURL(item.blob); img.alt = item.prompt; img.loading = "lazy";
    imageButton.append(img);
    imageButton.addEventListener("click", () => showGalleryImage(item));
    const details = document.createElement("div"); details.className = "gallery-card-body";
    const prompt = document.createElement("p"); prompt.className = "gallery-prompt"; prompt.textContent = item.prompt;
    const meta = document.createElement("div"); meta.className = "gallery-meta";
    const model = document.createElement("span"); model.textContent = item.model;
    const date = document.createElement("span"); date.textContent = new Date(item.createdAt).toLocaleDateString();
    meta.append(model, date);
    const actions = document.createElement("div"); actions.className = "gallery-card-actions";
    const download = document.createElement("button"); download.type = "button"; download.textContent = "↓ Download";
    download.addEventListener("click", () => downloadBlob(item.blob, item.id));
    const remove = document.createElement("button"); remove.type = "button"; remove.className = "delete-image"; remove.textContent = "Delete";
    remove.addEventListener("click", () => deleteGalleryItem(item.id));
    actions.append(download, remove); details.append(prompt, meta, actions); card.append(imageButton, details); grid.append(card);
  });
}
function showGalleryImage(item) {
  currentImageBlob = item.blob;
  if (generatedUrl) URL.revokeObjectURL(generatedUrl);
  generatedUrl = URL.createObjectURL(item.blob);
  $("result-canvas").replaceChildren();
  const img = document.createElement("img"); img.src = generatedUrl; img.alt = item.prompt; img.className = "result-image";
  $("result-canvas").append(img);
  $("result-state").textContent = "Saved image";
  $("result-meta").textContent = `${item.imageSize} · ${item.aspectRatio} · ${item.model}`;
  $("result-actions").hidden = false;
  $("download-btn").onclick = () => downloadBlob(item.blob, item.id);
  openStudioView();
  window.scrollTo({ top: $("studio-view").offsetTop + window.scrollY - 20, behavior: "smooth" });
}
function downloadBlob(blob, id) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = `nanopro-${id}.png`; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function deleteGalleryItem(id) {
  try {
    await galleryRequest("delete", id);
    galleryItems = galleryItems.filter(item => item.id !== id);
    updateGalleryCount(); renderGallery();
  } catch (error) { showError(error.message); }
}
$("clear-gallery").addEventListener("click", async () => {
  if (!galleryItems.length || !window.confirm("Delete every saved image from this browser's NanoPro gallery? This cannot be undone.")) return;
  try {
    await galleryRequest("clear");
    galleryItems = []; updateGalleryCount(); renderGallery();
  } catch (error) { showError(error.message); }
});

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
loadGallery();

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
    const image = data.images[0];
    const bytes = Uint8Array.from(atob(image.data), character => character.charCodeAt(0));
    const blob = new Blob([bytes], { type: image.mimeType });
    if (generatedUrl) URL.revokeObjectURL(generatedUrl);
    currentImageBlob = blob;
    generatedUrl = URL.createObjectURL(blob);
    const img = document.createElement("img");
    img.src = generatedUrl; img.alt = "NanoPro generated result"; img.className = "result-image";
    $("result-canvas").replaceChildren(img);
    $("result-state").textContent = "Image ready";
    $("result-meta").textContent = `${data.imageSize} · ${data.aspectRatio} · ${data.model}`;
    $("result-actions").hidden = false;
    $("download-btn").onclick = () => downloadBlob(blob, Date.now());
    try {
      await saveToGallery(blob, {
        prompt, model: data.model, mode,
        aspectRatio: data.aspectRatio, imageSize: data.imageSize
      });
      $("result-state").textContent = "Saved to gallery";
    } catch (storageError) {
      console.warn("Could not save image to gallery:", storageError);
      $("result-state").textContent = "Image ready · not saved";
    }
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
  generatedUrl = null; currentImageBlob = null;
  $("result-canvas").innerHTML = '<div class="empty"><div class="empty-mark">N<span>✳</span></div><b>Your image will appear here</b><p>Start with a prompt. Your result will be ready to preview and download.</p></div>';
  $("result-actions").hidden = true;
  $("result-state").textContent = "Ready when you are";
});
