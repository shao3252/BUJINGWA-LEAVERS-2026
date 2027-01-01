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
let adminToken = sessionStorage.getItem(tokenKey) || "";

function showRoute() {
  const admin = location.hash === "#admin";
  site.style.display = admin ? "none" : "block";
  adminPage.style.display = admin ? "block" : "none";
  if (admin) {
    if (adminToken) openDashboard();
    else { loginPanel.classList.remove("hidden"); dashboard.classList.add("hidden"); }
  }
}
window.addEventListener("hashchange", showRoute);
document.getElementById("year").textContent = new Date().getFullYear();

function publicImage(path) {
  return SUPABASE_URL + "/storage/v1/object/public/wallpapers/" + path.split("/").map(encodeURIComponent).join("/");
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});
}
async function loadPublicWallpapers() {
  try {
    const response = await fetch(SUPABASE_URL + "/rest/v1/wallpapers?select=id,name,image_path&published=eq.true&order=created_at.desc", {
      headers: { apikey: SUPABASE_PUBLIC_KEY, Authorization: "Bearer " + SUPABASE_PUBLIC_KEY }
    });
    if (!response.ok) return;
    const items = await response.json();
    if (!items.length) { document.getElementById("galleryNote").textContent = ""; return; }
    const fragment = document.createDocumentFragment();
    items.forEach(function(item) {
      const link = document.createElement("a");
      link.className = "wall uploaded";
      link.href = "https://wa.me/255760178372?text=" + encodeURIComponent("Habari naweza pata na mimi wallpaper ya jina langu?");
      link.target = "_blank";
      link.rel = "noopener";
      const img = document.createElement("img");
      img.src = publicImage(item.image_path);
      img.alt = "Wallpaper ya " + item.name;
      img.loading = "lazy";
      const label = document.createElement("span"); label.className = "upload-name"; label.textContent = item.name;
      link.append(img,label); fragment.append(link);
    });
    gallery.prepend(fragment);
    document.getElementById("galleryNote").textContent = "Chagua wallpaper unayoipenda";
  } catch (error) { console.warn("Gallery load skipped", error); }
}
async function api(action, data, method) {
  const response = await fetch(ADMIN_API, {
    method: "POST",
    headers: Object.assign({"Content-Type":"application/json", apikey:SUPABASE_PUBLIC_KEY}, adminToken ? {Authorization:"Bearer " + adminToken} : {}),
    body: JSON.stringify(Object.assign({action:action}, data || {}))
  });
  const result = await response.json().catch(function(){return {};});
  if (!response.ok) throw new Error(result.error || "Hitilafu imetokea.");
  return result;
}
async function loadPublicOffer() {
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
    document.getElementById("offerEnabled").checked = Boolean(offer.enabled);
    document.getElementById("offerTitleInput").value = offer.title || "";
    document.getElementById("offerMessageInput").value = offer.message || "";
  } catch (error) { status.textContent = error.message; }
}
document.getElementById("toggleOfferForm").addEventListener("click", function() {
  document.getElementById("offerForm").classList.toggle("hidden");
});

document.getElementById("offerForm").addEventListener("submit", async function(event) {
  event.preventDefault();
  const button = document.getElementById("saveOfferBtn");
  const status = document.getElementById("offerStatus");
  button.disabled = true; status.textContent = "Inahifadhi...";
  try {
    await api("save_offer", {
      enabled: true,
      title: document.getElementById("offerTitleInput").value,
      message: document.getElementById("offerMessageInput").value,
      starts_at: null,
      ends_at: null
    });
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
document.getElementById("logoutBtn").addEventListener("click", function() {
  adminToken = ""; sessionStorage.removeItem(tokenKey);
  dashboard.classList.add("hidden"); loginPanel.classList.remove("hidden");
});
document.getElementById("uploadForm").addEventListener("submit", async function(event) {
  event.preventDefault();

  const button = document.getElementById("uploadBtn");
  const files = Array.from(document.getElementById("wallFiles").files);

  if (!files.length) return;

  const invalidFile = files.find(function(file) {
    return !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 10 * 1024 * 1024;
  });

  if (invalidFile) {
    adminStatus.textContent = invalidFile.name + " haikubaliki. Tumia JPG, PNG au WEBP chini ya 10 MB.";
    return;
  }

  button.disabled = true;
  let uploaded = 0;
  const errors = [];

  for (const file of files) {
    const name = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim() || "Wallpaper";
    const form = new FormData();

    form.append("action", "upload");
    form.append("name", name);
    form.append("file", file);

    adminStatus.textContent = "Inapakia " + (uploaded + 1) + " kati ya " + files.length + "...";

    try {
      const response = await fetch(ADMIN_API, {
        method: "POST",
        headers: {
          apikey: SUPABASE_PUBLIC_KEY,
          Authorization: "Bearer " + adminToken
        },
        body: form
      });

      const result = await response.json().catch(function() { return {}; });
      if (!response.ok) throw new Error(result.error || "Upload imeshindikana.");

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
      renameInput.maxLength = 60;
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
      del.textContent = "Futa";
      del.addEventListener("click", async function(){
        if (!confirm("Una uhakika unataka kufuta wallpaper hii?")) return;
        del.disabled = true;
        try { await api("delete",{id:item.id}); adminStatus.textContent = "Wallpaper imefutwa."; await loadAdminWallpapers(); }
        catch(error) { adminStatus.textContent = error.message; del.disabled = false; }
      });
      actions.append(toggle,del); row.append(img,meta,actions); list.append(row);
    });
  } catch(error) {
    list.innerHTML = '<p class="muted">' + escapeHtml(error.message) + '</p>';
    if (error.message.toLowerCase().includes("session")) {
      adminToken = ""; sessionStorage.removeItem(tokenKey);
      dashboard.classList.add("hidden"); loginPanel.classList.remove("hidden");
    }
  }
}
document.getElementById("gallery").addEventListener("contextmenu", function(event){ event.preventDefault(); });
document.getElementById("gallery").addEventListener("dragstart", function(event){ event.preventDefault(); });
showRoute();
loadPublicWallpapers();
loadPublicOffer();
