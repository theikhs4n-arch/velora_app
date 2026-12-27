import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./supabase-config.js";

const $ = (s) => document.querySelector(s);
const VELORA_REDIRECT_URL = "https://theikhs4n-arch.github.io/velora_app/";
const toast = (_message) => {};

let supabase;
let stories = [];
let session = null;
const DRAFTS_KEY='velora_creator_drafts_v1';
let drafts=[];
let editingDraftIndex=null;
try{drafts=JSON.parse(localStorage.getItem(DRAFTS_KEY)||'[]')}catch{drafts=[]}
function renderDrafts(){
 const count=document.querySelector('#draftCount'),list=document.querySelector('#draftList');
 if(!count||!list)return;
 count.textContent=drafts.length;
 list.innerHTML=drafts.length?drafts.map((d,i)=>'<article class="draft-card"><div class="draft-info"><b>'+esc(d.title)+'</b><small>'+esc(d.typeLabel)+' · '+esc(d.genre||'Tanpa genre')+' · Draf lokal</small></div><div class="draft-actions"><button type="button" data-edit-draft="'+i+'">Lanjutkan</button><button type="button" data-delete-draft="'+i+'">Hapus</button></div></article>').join(''):'<p class="empty-drafts">Belum ada draf. Karya pertamamu bisa dimulai sekarang.</p>';
}
function saveDrafts(){localStorage.setItem(DRAFTS_KEY,JSON.stringify(drafts));renderDrafts();}
const demo = [
  { id: "demo-romance", title: "Kontrak Pernikahan Rahasia", kind: "comic", genre: ["Romantis", "Drama"], synopsis: "Contoh cerita untuk pratinjau VELORA.", cover_path: "https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?w=600", rating: "4.9" },
  { id: "demo-fantasy", title: "Warisan Sang Naga", kind: "comic", genre: ["Fantasi"], synopsis: "Contoh cerita fantasi untuk pratinjau.", cover_path: "https://images.unsplash.com/photo-1518709594023-6eab9bab7b23?w=600", rating: "4.8" },
  { id: "demo-novel", title: "Langit Setelah Hujan", kind: "novel", genre: ["Drama"], synopsis: "Contoh novel untuk pratinjau.", cover_path: "https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?w=600", rating: "4.9" }
];

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}
function cover(story) {
  return story.cover_path || "https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?w=600";
}
function render(items) {
  $("#count").textContent = items.length + " cerita";
  $("#catalog").innerHTML = items.map((story) => `
    <article class="card" data-id="${esc(story.id)}">
      <img src="${esc(cover(story))}" alt="">
      <div><b>${esc(story.title)}</b><small>${esc((story.genre || []).join(" · ") || story.kind || "Cerita")} · ★ ${esc(story.rating || "Baru")}</small></div>
    </article>`).join("") || "<p>Belum ada cerita terbit.</p>";
}
async function loadStories() {
  $("#status").textContent = "Menghubungkan ke database VELORA...";
  try {
    const { data, error } = await supabase.from("stories")
      .select("id,slug,title,synopsis,kind,genre,cover_path,status")
      .eq("status", "published").order("created_at", { ascending: false }).limit(60);
    if (error) throw error;
    stories = data || [];
    $("#status").textContent = stories.length ? "Cerita berhasil dimuat." : "Belum ada cerita terbit. Menampilkan contoh.";
    render(stories.length ? stories : demo);
  } catch (error) {
    console.error("VELORA stories:", error);
    stories = demo;
    $("#status").textContent = "Mode pratinjau aktif. Database belum siap: " + (error.message || "koneksi gagal");
    render(demo);
  }
}
async function refreshSession() {
  if (!supabase) return;
  return supabase.auth.getSession().then(({ data, error }) => {
    if (error) console.error(error);
    session = data?.session || null;
    $("#accountBtn").textContent = "Akun";
    document.body.classList.toggle("logged-out", !session);
    $("#appShell").hidden = !session;
    $("#auth").hidden = !!session;
    $("#authMethods").hidden = !!session;
    $("#signedInPanel").hidden = !session;
    $("#signOut").hidden = !session;
    $("#signedInIdentity").textContent = session ? (session.user.email || session.user.phone || "Pengguna VELORA") : "";
    if (session) $("#authStatus").textContent = "";
  });
}
function openAuth() {
  if (session) { $("#auth").hidden = false; $("#auth").scrollIntoView({ behavior: "smooth", block: "center" }); return; }
  $("#auth").hidden = false;
}
function closeAuth() { if (!session) return; $("#auth").hidden = true; }
function showDetail(story) {
  $("#detail").hidden = false;
  $("#detail").innerHTML = `
    <article class="detail">
      <button id="closeDetail">‹ Kembali</button>
      <img src="${esc(cover(story))}" alt="">
      <small>${esc((story.kind || "STORY").toUpperCase())}</small>
      <h2>${esc(story.title)}</h2><p>${esc(story.synopsis || "Sinopsis belum tersedia.")}</p>
      <button id="saveStory">♡ Simpan ke Koleksi</button><div style="clear:both"></div>
    </article>`;
  $("#closeDetail").onclick = () => { $("#detail").hidden = true; };
  $("#saveStory").onclick = async () => {
    if (!session) { toast("Masuk dahulu untuk menyimpan cerita."); openAuth(); return; }
    if (String(story.id).startsWith("demo-")) { toast("Cerita contoh belum dapat disimpan."); return; }
    const { error } = await supabase.from("library_items").upsert({ user_id: session.user.id, story_id: story.id });
    toast(error ? "Gagal menyimpan: " + error.message : "Berhasil disimpan ke Koleksi Saya.");
  };
  $("#detail").scrollIntoView({ behavior: "smooth", block: "start" });
}

$("#accountBtn").addEventListener("click", (event) => { event.preventDefault(); openAuth(); });
$("#closeAuth").addEventListener("click", closeAuth);
$("#googleLogin").addEventListener("click", async () => {
  $("#googleLogin").disabled = true;
  try {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: VELORA_REDIRECT_URL }
    });
    if (error) $("#authStatus").textContent = error.message;
  } catch (error) { $("#authStatus").textContent = error.message || "Login Google gagal."; }
  finally { $("#googleLogin").disabled = false; }
});
$("#signOut").addEventListener("click", async () => {
  const { error } = await supabase.auth.signOut();
  $("#authStatus").textContent = error ? error.message : "Kamu sudah keluar.";
  await refreshSession();
  if (!session) { $("#auth").hidden = false; document.body.classList.add("logged-out"); $("#appShell").hidden = true; }
});

document.addEventListener("click", (event) => {
  const card = event.target.closest("[data-id]");
  if (card) {
    const story = stories.find((item) => String(item.id) === card.dataset.id) || demo.find((item) => item.id === card.dataset.id);
    if (story) showDetail(story);
  }
  const category = event.target.closest("[data-kind]");
  if (category) {
    document.querySelectorAll("nav button").forEach((button) => button.classList.toggle("selected", button === category));
    const kind = category.dataset.kind;
    render(kind === "comic" || kind === "novel" ? stories.filter((story) => story.kind === kind) :
      kind === "ranking" ? [...stories].sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0)) : stories);
  }
});
$("#searchBtn").addEventListener("click", () => {
  $("#searchBox").hidden = !$("#searchBox").hidden;
  if (!$("#searchBox").hidden) $("#searchInput").focus();
});
$("#clearSearch").addEventListener("click", () => { $("#searchInput").value = ""; render(stories); $("#searchInput").focus(); });
$("#searchInput").addEventListener("input", (event) => {
  const query = event.target.value.toLowerCase();
  render(stories.filter((story) => (story.title + " " + (story.genre || []).join(" ")).toLowerCase().includes(query)));
});
$("#featured").addEventListener("click", () => $("#catalog").scrollIntoView({ behavior: "smooth" }));
$("#premiumBtn").addEventListener("click", () => toast("Fitur pembayaran premium sedang disiapkan."));
const workType=$("#workType");
function updateCreatorType(){const t=workType.value;$("#novelEditor").hidden=t!=="novel";$("#mediaNotice").hidden=t==="novel";$("#mediaNotice").textContent=t==="comic"?"Pengunggahan halaman komik akan diaktifkan setelah penyimpanan gambar VELORA terhubung.":"Pengunggahan dan pemutaran video akan diaktifkan setelah layanan video VELORA terhubung.";}
workType.addEventListener("change",updateCreatorType);
$("#creatorForm").addEventListener("submit",e=>{
 e.preventDefault();
 const title=$("#workTitle").value.trim(),t=workType.value;
 if(!title){$("#workTitle").focus();return;}
 const item={title,type:t,typeLabel:t==="novel"?"Novel":t==="comic"?"Komik":"Video",genre:$("#workGenre").value.trim(),synopsis:$("#workSynopsis").value.trim(),body:t==="novel"?$("#workBody").value:"",savedAt:new Date().toISOString()};
 if(editingDraftIndex===null)drafts.unshift(item);else drafts[editingDraftIndex]=item;
 saveDrafts();editingDraftIndex=null;$("#creatorForm").reset();updateCreatorType();$("#saveDraftBtn").textContent="Simpan sebagai draf";$("#cancelEditDraft").hidden=true;
 $("#creatorStatus").textContent="Draf berhasil disimpan di perangkat ini. Belum diterbitkan.";
});
$("#draftList").addEventListener("click",e=>{
 const edit=e.target.closest("[data-edit-draft]");
 if(edit){
  editingDraftIndex=Number(edit.dataset.editDraft);const d=drafts[editingDraftIndex];
  workType.value=d.type||"novel";$("#workTitle").value=d.title||"";$("#workGenre").value=d.genre||"";$("#workSynopsis").value=d.synopsis||"";$("#workBody").value=d.body||"";
  updateCreatorType();$("#saveDraftBtn").textContent="Perbarui draf";$("#cancelEditDraft").hidden=false;
  $("#creatorStatus").textContent="Kamu sedang melanjutkan draf. Simpan untuk memperbarui perubahan.";
  $("#creatorStudio").scrollIntoView({behavior:"smooth",block:"start"});$("#workTitle").focus();return;
 }
 const del=e.target.closest("[data-delete-draft]");if(!del)return;
 const index=Number(del.dataset.deleteDraft);drafts.splice(index,1);
 if(editingDraftIndex===index){editingDraftIndex=null;$("#creatorForm").reset();$("#saveDraftBtn").textContent="Simpan sebagai draf";$("#cancelEditDraft").hidden=true;updateCreatorType();}
 saveDrafts();
});
$("#cancelEditDraft").addEventListener("click",()=>{editingDraftIndex=null;$("#creatorForm").reset();updateCreatorType();$("#saveDraftBtn").textContent="Simpan sebagai draf";$("#cancelEditDraft").hidden=true;$("#creatorStatus").textContent="Pengeditan draf dibatalkan.";});

renderDrafts();updateCreatorType();
document.querySelectorAll("[data-tab]").forEach((button) => button.addEventListener("click", async () => {
  if (button.dataset.tab === "account") { openAuth(); return; }
  if (button.dataset.tab === "creator") { $("#library").hidden=true; $("#detail").hidden=true; $("#creatorStudio").hidden=false; renderDrafts(); $("#creatorStudio").scrollIntoView({behavior:"smooth",block:"start"}); return; }
  $("#creatorStudio").hidden=true;
  if (button.dataset.tab === "library") {
    if (!session) { openAuth(); return; }
    try {
      const { data, error } = await supabase.from("library_items")
        .select("story_id,stories(id,title,synopsis,kind,genre,cover_path)").eq("user_id", session.user.id);
      if (error) throw error;
      const saved = (data || []).map((row) => row.stories).filter(Boolean);
      render(saved);
      $("#status").textContent = saved.length ? "Koleksi akun kamu." : "Koleksi masih kosong.";
      window.scrollTo({ top: 400, behavior: "smooth" });
    } catch (error) { toast("Koleksi belum bisa dimuat: " + error.message); }
  } else {
    $("#auth").hidden = true;
    $("#creatorStudio").hidden = true;
    $("#library").hidden = true;
    $("#detail").hidden = true;
    await loadStories();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
}));

(async function init() {
  try {
    if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) throw new Error("Konfigurasi Supabase belum lengkap.");
    supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
    supabase.auth.onAuthStateChange(() => refreshSession());
    await refreshSession();
  } catch (error) {
    console.error("VELORA init:", error);
    $("#status").textContent = "Mode pratinjau: " + (error.message || "konfigurasi belum siap");
    $("#accountBtn").disabled = true;
    document.body.classList.add("logged-out");
    $("#appShell").hidden = true;
    $("#auth").hidden = false;
  }
  if (supabase) await loadStories();
  else { stories = demo; render(demo); }
})();
