import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./supabase-config.js";
const supabase=createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
const $=s=>document.querySelector(s),toast=t=>{const e=$("#toast");e.textContent=t;e.style.display="block";setTimeout(()=>e.style.display="none",2300)};
let stories=[],session=null;
const demo=[
{id:"demo-romance",title:"Kontrak Pernikahan Rahasia",kind:"comic",genre:["Romantis","Drama"],synopsis:"Contoh cerita untuk pratinjau tampilan VELORA.",cover_path:"https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?w=600",rating:"4.9"},
{id:"demo-fantasy",title:"Warisan Sang Naga",kind:"comic",genre:["Fantasi"],synopsis:"Contoh cerita fantasi untuk pratinjau.",cover_path:"https://images.unsplash.com/photo-1518709594023-6eab9bab7b23?w=600",rating:"4.8"},
{id:"demo-novel",title:"Langit Setelah Hujan",kind:"novel",genre:["Drama"],synopsis:"Contoh novel untuk pratinjau.",cover_path:"https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?w=600",rating:"4.9"}
];
function cover(s){return s.cover_path||"https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?w=600"}
function render(items){$("#count").textContent=items.length+" cerita";$("#catalog").innerHTML=items.map(s=>`<article class="card" data-id="${s.id}"><img src="${cover(s)}" alt=""><div><b>${esc(s.title)}</b><small>${esc((s.genre||[]).join(" · ")||s.kind||"Cerita")} · ★ ${s.rating||"Baru"}</small></div></article>`).join("")||"<p>Belum ada cerita terbit.</p>"}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
async function loadStories(){ $("#status").textContent="Mengambil cerita dari database VELORA...";const {data,error}=await supabase.from("stories").select("id,slug,title,synopsis,kind,genre,cover_path,status").eq("status","published").order("created_at",{ascending:false}).limit(60);if(error){console.warn(error);stories=demo;$("#status").textContent="Database terhubung atau tabel belum cocok/izin baca belum tersedia. Menampilkan konten demo sementara.";render(stories);return}stories=data||[];$("#status").textContent=stories.length?"Cerita dimuat dari database VELORA.":"Database siap. Belum ada cerita berstatus published.";render(stories.length?stories:demo)}
function detail(s){$("#detail").hidden=false;$("#detail").innerHTML=`<article class="detail"><button id="closeDetail">‹ Kembali</button><img src="${cover(s)}" alt=""><small>${esc(s.kind||"STORY").toUpperCase()}</small><h2>${esc(s.title)}</h2><p>${esc(s.synopsis||"Sinopsis belum tersedia.")}</p><button id="saveStory">♡ Simpan ke Koleksi</button><div style="clear:both"></div></article>`;$("#closeDetail").onclick=()=>$("#detail").hidden=true;$("#saveStory").onclick=async()=>{if(!session){toast("Masuk dahulu untuk menyimpan koleksi.");return}const {error}=await supabase.from("library_items").upsert({user_id:session.user.id,story_id:s.id});toast(error?"Gagal menyimpan: "+error.message:"Disimpan ke koleksi akun.")};$("#detail").scrollIntoView({behavior:"smooth"})}
async function refreshSession(){const {data}=await supabase.auth.getSession();session=data.session;$("#accountBtn").textContent=session?"Akun":"Masuk";$("#signOut").hidden=!session}
$("#accountBtn").onclick=()=>{$("#auth").hidden=!$("#auth").hidden};
$("#closeAuth").onclick=()=>$("#auth").hidden=true;
$("#signIn").onclick=async()=>{const {error}=await supabase.auth.signInWithPassword({email:$("#email").value,password:$("#password").value});$("#authStatus").textContent=error?error.message:"Berhasil masuk.";await refreshSession()};
$("#signUp").onclick=async()=>{const {error}=await supabase.auth.signUp({email:$("#email").value,password:$("#password").value});$("#authStatus").textContent=error?error.message:"Pendaftaran diterima. Periksa email untuk verifikasi jika diminta."};
$("#signOut").onclick=async()=>{await supabase.auth.signOut();await refreshSession();$("#authStatus").textContent="Kamu sudah keluar."};
supabase.auth.onAuthStateChange(()=>refreshSession());
document.addEventListener("click",e=>{const c=e.target.closest("[data-id]");if(c){const s=stories.find(x=>String(x.id)===c.dataset.id);if(s)detail(s)}const k=e.target.closest("[data-kind]");if(k){document.querySelectorAll("nav button").forEach(b=>b.classList.toggle("selected",b===k));const v=k.dataset.kind;render(v==="comic"||v==="novel"?stories.filter(s=>s.kind===v):v==="ranking"?[...stories].sort((a,b)=>(b.rating||0)-(a.rating||0)):stories)}});
$("#searchBtn").onclick=()=>{$("#searchBox").hidden=!$("#searchBox").hidden;$("#searchInput").focus()};
$("#searchInput").addEventListener("input",e=>{const q=e.target.value.toLowerCase();render(stories.filter(s=>(s.title+" "+(s.genre||[]).join(" ")).toLowerCase().includes(q)));});
$("#featured").onclick=()=>window.scrollTo({top:400,behavior:"smooth"});
$("#premiumBtn").onclick=()=>toast("Pembayaran premium belum diaktifkan.");
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=async()=>{if(b.dataset.tab==="library"){if(!session){$("#auth").hidden=false;return}const {data,error}=await supabase.from("library_items").select("story_id,stories(id,title,synopsis,kind,genre,cover_path)").eq("user_id",session.user.id);if(error){toast(error.message);return}render((data||[]).map(x=>x.stories).filter(Boolean));window.scrollTo({top:400,behavior:"smooth"})}else loadStories()});
await refreshSession();await loadStories();
