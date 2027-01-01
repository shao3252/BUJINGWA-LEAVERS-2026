const SUPABASE_URL = "https://jesxffjlgeqfdjnxzulj.supabase.co";
const SUPABASE_PUBLIC_KEY = "sb_publishable_0FkWmHIr-l3Q3hhjBQhXOw_lwqKUQkC";
const ADMIN_API = SUPABASE_URL + "/functions/v1/shao-admin";
const gallery = document.getElementById("gallery");
const site = document.getElementById("site");
const adminPage = document.getElementById("adminPage");
const loginPanel = document.getElementById("loginPanel");
const dashboard = document.getElementById("dashboard");
const loginStatus = document.getElementById("loginStatus");
const adminStatus = document.getElementById("adminStatus");
const tokenKey = "shao_admin_session";
const WHATSAPP_NUMBER = "255760178372";
const DEFAULT_MESSAGE = "Habari naweza pata na mimi wallpaper ya jina langu?";
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_NAME_LENGTH = 60;
const viewer = document.getElementById("viewer");
let currentOffer = null;
let adminToken = sessionStorage.getItem(tokenKey) || "";

function showRoute() {
  const admin = location.hash === "#admin";
  site.style.display = admin ? "none" : "block";
  adminPage.style.display = admin ? "block" : "none";
  if (viewer.open) viewer.close();
  if (admin) {
    window.scrollTo(0, 0);
    if (adminToken) openDashboard();
    else { loginPanel.classList.remove("hidden"); dashboard.classList.add("hidden"); }
  }
}
window.addEventListener("hashchange", function(event) {
  showRoute();
  if (event.oldURL.endsWith("#admin") && location.hash !== "#admin") {
    loadPublicWallpapers();
    loadPublicOffer();
  }
});
document.getElementById("year").textContent = new Date().getFullYear();

function publicImage(path) {
  return SUPABASE_URL + "/storage/v1/object/public/wallpapers/" + path.split("/").map(encodeURIComponent).join("/");
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});
}
function whatsappLink(message) {
  return "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(message);
}
function openViewer(item) {
  const img = document.getElementById("viewerImage");
  img.src = publicImage(item.image_path);
  img.alt = "Wallpaper ya " + item.name;
  document.getElementById("viewerName").textContent = item.name;
  document.getElementById("viewerOrder").href = whatsappLink('Habari, nimependa design ya "' + item.name + '". Naweza pata na mimi wallpaper ya jina langu?');
  viewer.showModal();
}
function galleryMessage(text, retry) {
  const note = document.getElementById("galleryNote");
  note.textContent = text;
  if (retry) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn secondary small";
    button.textContent = "Jaribu tena";
    button.addEventListener("click", loadPublicWallpapers);
    note.append(" ", button);
  }
}
async function loadPublicWallpapers() {
  galleryMessage("Inapakia wallpapers...");
  try {
    const response = await fetch(SUPABASE_URL + "/rest/v1/wallpapers?select=id,name,image_path&published=eq.true&order=created_at.desc", {
      headers: { apikey: SUPABASE_PUBLIC_KEY }
    });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const items = await response.json();
    const fragment = document.createDocumentFragment();
    items.forEach(function(item) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "wall";
      card.setAttribute("aria-label", "Tazama wallpaper ya " + item.name);
      const img = document.createElement("img");
      img.src = publicImage(item.image_path);
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      const label = document.createElement("span"); label.className = "upload-name"; label.textContent = item.name;
      card.append(img, label);
      card.addEventListener("click", function() { openViewer(item); });
      fragment.append(card);
    });
    gallery.replaceChildren(fragment);
    galleryMessage(items.length ? "Chagua wallpaper unayoipenda" : "Wallpapers mpya zinakuja hivi karibuni.");
  } catch (error) {
    console.warn("Gallery load failed", error);
    galleryMessage("Imeshindikana kupakia wallpapers.", true);
  }
}
document.getElementById("viewerClose").addEventListener("click", function() { viewer.close(); });
viewer.addEventListener("click", function(event) { if (event.target === viewer) viewer.close(); });
function endSession(message) {
  adminToken = ""; sessionStorage.removeItem(tokenKey);
  dashboard.classList.add("hidden"); loginPanel.classList.remove("hidden");
  loginStatus.textContent = message || "";
}
async function request(options, isLogin) {
  let response;
  try {
    response = await fetch(ADMIN_API, options);
  } catch (error) {
    throw new Error("Hakuna mtandao. Jaribu tena.");
  }
  const result = await response.json().catch(function(){return {};});
  if (!response.ok) {
    const message = result.error || "Hitilafu imetokea.";
    if (!isLogin && adminToken && (response.status === 401 || /session/i.test(message))) {
      endSession("Muda wa session umeisha. Ingia tena.");
    }
    throw new Error(message);
  }
  return result;
}
function api(action, data) {
  return request({
    method: "POST",
    headers: Object.assign({"Content-Type":"application/json", apikey:SUPABASE_PUBLIC_KEY}, adminToken ? {Authorization:"Bearer " + adminToken} : {}),
    body: JSON.stringify(Object.assign({action:action}, data || {}))
  }, action === "login" || action === "offer_public");
}
async function loadPublicOffer() {
  document.getElementById("offerBanner").hidden = true;
  try {
    const result = await api("offer_public");
    const offer = result.offer;
    if (!offer || !offer.enabled) return;
    const now = Date.now();
    if (offer.starts_at && now < Date.parse(offer.starts_at)) return;
    if (offer.ends_at && now > Date.parse(offer.ends_at)) return;
    document.getElementById("offerTitle").textContent = offer.title || "";
    document.getElementById("offerMessage").textContent = offer.message || "";
    document.getElementById("offerBanner").hidden = false;
  } catch (error) { console.warn("Offer is unavailable", error); }
}
async function loadAdminOffer() {
  const status = document.getElementById("offerStatus");
  try {
    const result = await api("offer_public");
    const offer = result.offer || {};
    document.getElementById("offerTitleInput").value = offer.title || "";
    document.getElementById("offerMessageInput").value = offer.message || "";
    setCurrentOffer(offer.enabled ? offer : null);
  } catch (error) { status.textContent = error.message; }
}
function setCurrentOffer(offer) {
  currentOffer = offer;
  document.getElementById("disableOfferBtn").classList.toggle("hidden", !offer);
  document.getElementById("offerState").textContent = offer ? "OFA inaonekana kwa wageni." : "Hakuna OFA inayoonekana.";
}
document.getElementById("toggleOfferForm").addEventListener("click", function() {
  const hidden = document.getElementById("offerForm").classList.toggle("hidden");
  this.setAttribute("aria-expanded", String(!hidden));
});
document.getElementById("disableOfferBtn").addEventListener("click", async function() {
  if (!currentOffer || !confirm("Zima OFA hii?")) return;
  const status = document.getElementById("offerStatus");
  this.disabled = true; status.textContent = "Inazima...";
  try {
    await api("save_offer", { enabled: false, title: currentOffer.title, message: currentOffer.message, starts_at: null, ends_at: null });
    setCurrentOffer(null);
    status.textContent = "OFA imezimwa.";
  } catch (error) { status.textContent = error.message; }
  finally { this.disabled = false; }
});

document.getElementById("offerForm").addEventListener("submit", async function(event) {
  event.preventDefault();
  const button = document.getElementById("saveOfferBtn");
  const status = document.getElementById("offerStatus");
  button.disabled = true; status.textContent = "Inahifadhi...";
  try {
    const title = document.getElementById("offerTitleInput").value.trim();
    const message = document.getElementById("offerMessageInput").value.trim();
    if (!title || !message) throw new Error("Jaza kichwa na maelezo ya OFA.");
    await api("save_offer", {
      enabled: true,
      title: title,
      message: message,
      starts_at: null,
      ends_at: null
    });
    setCurrentOffer({ title: title, message: message });
    status.textContent = "OFA imehifadhiwa.";
    document.getElementById("offerForm").classList.add("hidden");
  } catch (error) { status.textContent = error.message; }
  finally { button.disabled = false; }
});

function openDashboard() {
  loginPanel.classList.add("hidden"); dashboard.classList.remove("hidden");
  loadAdminWallpapers();
  loadAdminOffer();
}
document.getElementById("loginForm").addEventListener("submit", async function(event) {
  event.preventDefault(); const button = document.getElementById("loginBtn");
  button.disabled = true; loginStatus.textContent = "Inakagua...";
  try {
    const result = await api("login", {code:document.getElementById("secretCode").value});
    adminToken = result.token; sessionStorage.setItem(tokenKey, adminToken);
    document.getElementById("secretCode").value = ""; loginStatus.textContent = "";
    openDashboard();
  } catch(error) { loginStatus.textContent = error.message; }
  finally { button.disabled = false; }
});
document.getElementById("logoutBtn").addEventListener("click", function() { endSession(); });
document.getElementById("uploadForm").addEventListener("submit", async function(event) {
  event.preventDefault();

  const button = document.getElementById("uploadBtn");
  const files = Array.from(document.getElementById("wallFiles").files);

  if (!files.length) return;

  const invalidFile = files.find(function(file) {
    return !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > MAX_FILE_SIZE;
  });

  if (invalidFile) {
    adminStatus.textContent = invalidFile.name + " haikubaliki. Tumia JPG, PNG au WEBP chini ya 10 MB.";
    return;
  }

  button.disabled = true;
  let uploaded = 0;
  const errors = [];

  const addWatermark = document.getElementById("watermark").checked;

  for (const [index, file] of files.entries()) {
    if (!adminToken) break;
    const name = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, MAX_NAME_LENGTH) || "Wallpaper";

    adminStatus.textContent = "Inapakia " + (index + 1) + " kati ya " + files.length + "...";

    try {
      const form = new FormData();
      form.append("action", "upload");
      form.append("name", name);
      form.append("file", addWatermark ? await watermarkImage(file) : file);

      await request({
        method: "POST",
        headers: {
          apikey: SUPABASE_PUBLIC_KEY,
          Authorization: "Bearer " + adminToken
        },
        body: form
      });

      uploaded++;
    } catch (error) {
      errors.push(file.name + ": " + error.message);
    }
  }

  document.getElementById("uploadForm").reset();
  button.disabled = false;

  if (errors.length) {
    adminStatus.textContent = uploaded + " zimehifadhiwa. Zilizoshindwa: " + errors.join(" | ");
  } else {
    adminStatus.textContent = "Wallpapers " + uploaded + " zimehifadhiwa.";
  }

  await loadAdminWallpapers();
});
// Burns the watermark into the picture itself, so a downloaded copy keeps it.
async function watermarkImage(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  context.fillStyle = "#111";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const size = Math.max(14, Math.round(canvas.width / 24));
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate(-32 * Math.PI / 180);
  context.font = "900 " + size + "px Arial, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = "rgba(255,255,255,0.4)";
  context.shadowColor = "rgba(0,0,0,0.6)";
  context.shadowBlur = size / 3;
  const reach = Math.hypot(canvas.width, canvas.height) / 2;
  for (let y = -reach; y <= reach; y += size * 7) {
    context.fillText("SHAO  •  PREVIEW  •  SHAO  •  PREVIEW  •  SHAO", 0, y);
  }

  const blob = await new Promise(function(resolve) { canvas.toBlob(resolve, "image/jpeg", 0.9); });
  if (!blob) throw new Error("Imeshindikana kuweka watermark.");
  return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
}
async function adminList() {
  const result = await api("list");
  return result.items || [];
}
async function loadAdminWallpapers() {
  const list = document.getElementById("adminList");
  list.innerHTML = '<p class="muted">Inapakia...</p>';
  try {
    const items = await adminList();
    if (!items.length) { list.innerHTML = '<p class="muted">Bado huja-upload wallpaper.</p>'; return; }
    list.innerHTML = "";
    items.forEach(function(item) {
      const row = document.createElement("div");
      row.className = "admin-item";
      const img = document.createElement("img");
      img.src = publicImage(item.image_path);
      img.alt = "";
      img.loading = "lazy";
      const meta = document.createElement("div");
      meta.className = "meta";
      const title = document.createElement("strong");
      title.textContent = item.name;
      const state = document.createElement("small");
      state.textContent = item.published ? "Inaonekana kwa wageni" : "Imefichwa";
      meta.append(title,state);
      const renameInput = document.createElement("input");
      renameInput.className = "rename-input";
      renameInput.type = "text";
      renameInput.maxLength = MAX_NAME_LENGTH;
      renameInput.value = item.name;
      renameInput.setAttribute("aria-label", "Jina jipya la wallpaper");
      const renameButton = document.createElement("button");
      renameButton.className = "btn secondary small";
      renameButton.type = "button";
      renameButton.textContent = "Badili jina";
      renameButton.addEventListener("click", async function() {
        const newName = renameInput.value.trim();
        if (!newName) {
          adminStatus.textContent = "Weka jina la wallpaper.";
          return;
        }
        if (newName === item.name) {
          adminStatus.textContent = "Jina halijabadilika.";
          return;
        }
        renameButton.disabled = true;
        try {
          await api("rename", { id: item.id, name: newName });
          adminStatus.textContent = "Jina la wallpaper limebadilishwa.";
          await loadAdminWallpapers();
        } catch (error) {
          adminStatus.textContent = error.message;
          renameButton.disabled = false;
        }
      });
      renameInput.addEventListener("keydown", function(event) {
        if (event.key === "Enter") renameButton.click();
      });
      meta.append(renameInput, renameButton);
      const actions = document.createElement("div");
      actions.className = "admin-actions";
      const toggle = document.createElement("button");
      toggle.className = "btn secondary small";
      toggle.textContent = item.published ? "Ficha" : "Onyesha";
      toggle.addEventListener("click", async function(){
        toggle.disabled = true;
        try { await api("publish",{id:item.id,published:!item.published}); await loadAdminWallpapers(); }
        catch(error) { adminStatus.textContent = error.message; toggle.disabled = false; }
      });
      const del = document.createElement("button");
      del.className = "btn danger small";
      toggle.type = "button";
      del.type = "button";
      del.textContent = "Futa";
      del.addEventListener("click", async function(){
        if (!confirm('Una uhakika unataka kufuta "' + item.name + '"?')) return;
        del.disabled = true;
        try { await api("delete",{id:item.id}); adminStatus.textContent = "Wallpaper imefutwa."; await loadAdminWallpapers(); }
        catch(error) { adminStatus.textContent = error.message; del.disabled = false; }
      });
      actions.append(toggle,del); row.append(img,meta,actions); list.append(row);
    });
  } catch(error) {
    list.innerHTML = '<p class="muted">' + escapeHtml(error.message) + '</p>';
  }
}
[gallery, viewer].forEach(function(element) {
  element.addEventListener("contextmenu", function(event){ event.preventDefault(); });
  element.addEventListener("dragstart", function(event){ event.preventDefault(); });
});
showRoute();
loadPublicWallpapers();
loadPublicOffer();
