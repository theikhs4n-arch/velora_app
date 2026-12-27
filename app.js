import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./supabase-config.js";

const $ = (s) => document.querySelector(s);
const VELORA_REDIRECT_URL = "https://theikhs4n-arch.github.io/velora_app/";
const toast = (message) => {
  const el = $("#toast");
  if (!el) return;
  el.textContent = message;
  el.style.display = "block";
  window.clearTimeout(toast.timer);
  toast.timer = window.setTimeout(() => { el.style.display = "none"; }, 2800);
};

let supabase;
let stories = [];
let session = null;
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
    $("#accountBtn").textContent = session ? "Akun" : "Masuk";
    $("#authMethods").hidden = !!session;
    $("#signedInPanel").hidden = !session;
    $("#signOut").hidden = !session;
    $("#signedInIdentity").textContent = session ? (session.user.email || session.user.phone || "Pengguna VELORA") : "";
    if (session) $("#authStatus").textContent = "";
  });
}
function openAuth() {
  $("#auth").hidden = false;
  $("#auth").scrollIntoView({ behavior: "smooth", block: "center" });
}
function closeAuth() { $("#auth").hidden = true; }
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
$("#signIn").addEventListener("click", async () => {
  const email = $("#email").value.trim();
  const password = $("#password").value;
  if (!email || !password) { $("#authStatus").textContent = "Isi email dan password terlebih dahulu."; return; }
  $("#signIn").disabled = true;
  try {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    $("#authStatus").textContent = error ? error.message : "Berhasil masuk ke VELORA.";
    if (!error) await refreshSession();
  } catch (error) { $("#authStatus").textContent = error.message || "Gagal masuk."; }
  finally { $("#signIn").disabled = false; }
});
$("#signUp").addEventListener("click", async () => {
  const email = $("#email").value.trim();
  const password = $("#password").value;
  if (!email || password.length < 6) { $("#authStatus").textContent = "Isi email dan password minimal 6 karakter."; return; }
  $("#signUp").disabled = true;
  try {
    const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: VELORA_REDIRECT_URL } });
    $("#authStatus").textContent = error ? error.message : "Pendaftaran dikirim. Periksa email untuk konfirmasi akun.";
  } catch (error) { $("#authStatus").textContent = error.message || "Pendaftaran gagal."; }
  finally { $("#signUp").disabled = false; }
});
$("#sendPhoneOtp").addEventListener("click", async () => {
  const phone = $("#phone").value.trim();
  if (!/^\\+[1-9]\\d{7,14}$/.test(phone)) { $("#authStatus").textContent = "Gunakan format internasional, contoh: +6281234567890."; return; }
  $("#sendPhoneOtp").disabled = true;
  try {
    const { error } = await supabase.auth.signInWithOtp({ phone, options: { channel: "sms" } });
    $("#authStatus").textContent = error ? error.message : "Kode OTP dikirim melalui SMS. Masukkan kode di bawah.";
    if (!error) $("#phoneOtp").hidden = false;
  } catch (error) { $("#authStatus").textContent = error.message || "Gagal mengirim OTP."; }
  finally { $("#sendPhoneOtp").disabled = false; }
});
$("#verifyPhoneOtp").addEventListener("click", async () => {
  const phone = $("#phone").value.trim();
  const token = $("#phoneToken").value.trim();
  if (!token) { $("#authStatus").textContent = "Masukkan kode OTP dari SMS."; return; }
  $("#verifyPhoneOtp").disabled = true;
  try {
    const { error } = await supabase.auth.verifyOtp({ phone, token, type: "sms" });
    $("#authStatus").textContent = error ? error.message : "Nomor HP berhasil diverifikasi. Selamat datang di VELORA!";
    if (!error) await refreshSession();
  } catch (error) { $("#authStatus").textContent = error.message || "Verifikasi OTP gagal."; }
  finally { $("#verifyPhoneOtp").disabled = false; }
});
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
$("#facebookLogin").addEventListener("click", async () => {
  $("#facebookLogin").disabled = true;
  try {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "facebook",
      options: { redirectTo: window.location.origin + window.location.pathname }
    });
    if (error) $("#authStatus").textContent = error.message;
  } catch (error) { $("#authStatus").textContent = error.message || "Login Facebook gagal."; }
  finally { $("#facebookLogin").disabled = false; }
});
$("#signOut").addEventListener("click", async () => {
  const { error } = await supabase.auth.signOut();
  $("#authStatus").textContent = error ? error.message : "Kamu sudah keluar.";
  await refreshSession();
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
$("#searchInput").addEventListener("input", (event) => {
  const query = event.target.value.toLowerCase();
  render(stories.filter((story) => (story.title + " " + (story.genre || []).join(" ")).toLowerCase().includes(query)));
});
$("#featured").addEventListener("click", () => $("#catalog").scrollIntoView({ behavior: "smooth" }));
$("#premiumBtn").addEventListener("click", () => toast("Fitur pembayaran premium sedang disiapkan."));
document.querySelectorAll("[data-tab]").forEach((button) => button.addEventListener("click", async () => {
  if (button.dataset.tab === "account") { openAuth(); return; }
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
  }
  if (supabase) await loadStories();
  else { stories = demo; render(demo); }
})();
