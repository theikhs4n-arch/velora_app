let SUPABASE_URL = "";
let SUPABASE_PUBLISHABLE_KEY = "";

const $ = (s) => document.querySelector(s);
const VELORA_REDIRECT_URL = "https://theikhs4n-arch.github.io/velora_app/";
const toast = (message) => {
 const node=document.querySelector("#toastNotice");
 if(!node){console.info("VELORA:",message);return;}
 node.textContent=String(message||"");node.hidden=false;node.classList.add("visible");
 clearTimeout(window.__veloraToastTimer);
 window.__veloraToastTimer=setTimeout(()=>{node.classList.remove("visible");node.hidden=true;},3200);
};

let supabase;
let stories = [];
let activeKind="all";
let session = null;
let currentProfileAvatarUrl = null;
let pendingProfilePhoto = null;
let recommendationRun=0;
let activeReaderScrollHandler=null;
const DRAFTS_KEY='velora_creator_drafts_v1';
let drafts=[];
let editingDraftIndex=null;
let chapterDrafts=[{title:"Bab 1",body:""}];
try{drafts=JSON.parse(localStorage.getItem(DRAFTS_KEY)||'[]')}catch{drafts=[]}
function renderDrafts(){
 const count=document.querySelector('#draftCount'),list=document.querySelector('#draftList');
 if(!count||!list)return;
 count.textContent=drafts.length;
 list.innerHTML=drafts.length?drafts.map((d,i)=>{const status=d.status||"draft",published=status==="published";const label=({published:"Terbit",submitted:"Menunggu pemeriksaan",rejected:"Perlu revisi",archived:"Diarsipkan",draft:"Draf"})[status]||"Draf";const scheduledCount=(d.chapters||[]).filter(ch=>ch.status==="scheduled"||((ch.scheduled_at||ch.scheduledAt)&&new Date(ch.scheduled_at||ch.scheduledAt)>new Date())).length;return '<article class="draft-card '+(published?"work-published":"")+'"><div class="draft-info"><b>'+esc(d.title)+'</b><small>'+esc(d.typeLabel)+' · '+esc(d.genre||"Tanpa genre")+' · '+label+(scheduledCount?' · '+scheduledCount+' bab terjadwal':'')+'</small></div><div class="draft-actions">'+(published?'<button type="button" data-preview-work="'+i+'">Lihat karya</button>':'<button type="button" data-edit-draft="'+i+'">Lanjutkan</button><button type="button" data-delete-draft="'+i+'">Hapus</button>')+'</div></article>';}).join(""):'<p class="empty-drafts">Belum ada karya. Mulai karya pertamamu sekarang.</p>';
}
function saveDrafts(){localStorage.setItem(DRAFTS_KEY,JSON.stringify(drafts));renderDrafts();}
function collectChapters(){return [...document.querySelectorAll(".chapter-editor-item")].map((block,i)=>({title:block.querySelector("[data-chapter-title]").value.trim()||("Bab "+(i+1)),body:block.querySelector("[data-chapter-body]").value.trim(),scheduledAt:block.querySelector("[data-chapter-schedule]")?.value||""}));}
function updateChapterStats(){
 const blocks=[...document.querySelectorAll(".chapter-editor-item")];
 let words=0,chars=0;
 blocks.forEach((block,i)=>{
  const body=block.querySelector("[data-chapter-body]")?.value||"";
  const count=body.trim()?body.trim().split(/\s+/).length:0;
  words+=count;chars+=body.length;
  const meta=block.querySelector("[data-chapter-stats]");
  if(meta)meta.textContent=count.toLocaleString("id-ID")+" kata · "+body.length.toLocaleString("id-ID")+" karakter";
 });
 const summary=$("#chapterWritingSummary");
 if(summary)summary.textContent=blocks.length+" bab · "+words.toLocaleString("id-ID")+" kata · ±"+Math.max(1,Math.ceil(words/200))+" menit baca";
}
function renderChapters(){
 const host=$("#chapterEditorList");if(!host)return;
 host.innerHTML=chapterDrafts.map((ch,i)=>'<section class="chapter-editor-item"><div class="chapter-editor-head"><b>Bab '+(i+1)+'</b>'+(i?'<button type="button" class="chapter-remove" data-remove-chapter="'+i+'">Hapus bab</button>':'')+'</div><label>Judul bab</label><input data-chapter-title maxlength="120" value="'+esc(ch.title)+'" placeholder="Judul bab '+(i+1)+'"><label>Isi bab</label><textarea data-chapter-body rows="10" maxlength="100000" placeholder="Mulai menulis bab '+(i+1)+'...">'+esc(ch.body)+'</textarea><label>Jadwalkan terbit (opsional)</label><input data-chapter-schedule type="datetime-local" value="'+esc(ch.scheduledAt||"") +'"><small class="chapter-schedule-hint">Waktu mengikuti perangkatmu. Minimal 5 menit ke depan; kosongkan untuk terbit langsung.</small><small class="chapter-writing-stats" data-chapter-stats></small></section>').join("");
 updateChapterStats();
}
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
function genreIndonesia(value){const aliases={"romance":"Romantis","romantic":"Romantis","fantasy":"Fantasi","mystery":"Misteri","action":"Aksi","horror":"Horor","comedy":"Komedi","adventure":"Petualangan","thriller":"Cerita Tegang","drama":"Drama","technology":"Teknologi","inspiration":"Inspirasi"};return aliases[String(value||"").trim().toLowerCase()]||value;}
function render(items) {
  $("#count").textContent = items.length + " cerita";
  $("#catalog").innerHTML = items.map((story) => {
    const kind=({novel:"NOVEL",comic:"KOMIK",video:"VIDEO"}[story.kind]||"CERITA");
    const genres=(story.genre||[]).slice(0,2).map(genreIndonesia).join(" · ");
    const popularity=story.likeCount||0;
    return `
    <article class="discovery-card" data-id="${esc(story.id)}" tabindex="0" role="button" aria-label="Buka cerita ${esc(story.title)}">
      <div class="discovery-cover"><img loading="lazy" src="${esc(cover(story))}" alt="Sampul ${esc(story.title)}">${activeKind==="ranking"?`<span class="discovery-popularity">♥ ${popularity} suka</span>`:""}<span class="discovery-open">BACA CERITA ↗</span></div>
      <div class="discovery-copy"><div class="discovery-meta"><span class="discovery-kind">${kind}</span></div><span class="discovery-genre">${esc(genres||"Karya VELORA")}</span><h3>${esc(story.title)}</h3><small class="discovery-author">Oleh ${esc(story.creatorName||"Penulis VELORA")}</small><p>${esc(story.synopsis||"Temukan kisah selengkapnya di VELORA.")}</p><span class="discovery-link">Jelajahi cerita <b>→</b></span></div>
    </article>`;
  }).join("") || '<div class="discovery-empty"><b>Belum ada cerita di kategori ini.</b><span>Coba kategori lain atau hapus filter pencarian.</span></div>';
}
function applyStoryFilters(){
 const query=$("#searchInput").value.trim().toLowerCase();
 const genre=$("#genreFilter")?.value||"";
 const kindFilter=$("#kindStories")?.value||"";
 const sort=$("#sortStories")?.value||"popular";
 const filtered=stories.filter(story=>{
  const kindOk=(!kindFilter||story.kind===kindFilter)&&(activeKind==="all"||activeKind==="ranking"||story.kind===activeKind);
  const genreOk=!genre||(story.genre||[]).some(g=>String(g).toLowerCase()===genre);
  const searchable=[story.title,story.synopsis,story.creatorName,(story.genre||[]).join(" "),story.kind].filter(Boolean).join(" ").toLowerCase();
  const queryOk=!query||searchable.includes(query);
  return kindOk&&genreOk&&queryOk;
 });
 const sorted=[...filtered];
 if(activeKind==="ranking"||sort==="popular")sorted.sort((a,b)=>(b.likeCount||0)-(a.likeCount||0));
 else if(sort==="newest")sorted.sort((a,b)=>new Date(b.published_at||b.created_at||0)-new Date(a.published_at||a.created_at||0));
 else if(sort==="az")sorted.sort((a,b)=>(a.title||"").localeCompare(b.title||"","id"));
 render(sorted);
}
function populateGenreFilter(){
 const select=$("#genreFilter");if(!select)return;
 const current=select.value;
 const genres=[...new Set(stories.flatMap(s=>s.genre||[]))].sort((a,b)=>a.localeCompare(b,"id"));
 select.innerHTML='<option value="">Semua Genre</option>'+genres.map(g=>'<option value="'+esc(String(g).toLowerCase())+'">'+esc(genreIndonesia(g))+'</option>').join("");
 select.value=current;
}

async function loadPopularity(){
 const ids=stories.filter(w=>!String(w.id).startsWith("demo-")).map(w=>w.id);
 const counts={};
 if(ids.length){
  const {data,error}=await supabase.from("work_likes").select("work_id").in("work_id",ids);
  if(error){console.warn("VELORA popularity:",error.message);return false;}
  for(const row of (data||[]))counts[row.work_id]=(counts[row.work_id]||0)+1;
 }
 stories=stories.map(work=>({...work,likeCount:counts[work.id]||0}));
 return true;
}


function buildFeaturedCarousel(){
 const track=$("#heroTrack"),dots=$("#heroDots");if(!track||!dots)return;
 const slides=[
  {art:"assets/hero-velora-moonlit.svg",eyebrow:"SELAMAT DATANG DI VELORA",title:"Temukan kisah yang akan kamu cintai.",description:"Novel, komik, dan serial video dalam satu tempat.",action:"catalog",cta:"Jelajahi Cerita"},
  {art:"assets/hero-velora-rose.svg",eyebrow:"PILIH CERITAMU",title:"Romansa, fantasi, dan petualangan.",description:"Buka halaman baru dan temukan dunia yang terasa dekat.",action:"catalog",cta:"Temukan Bacaan"},
  {art:"assets/hero-velora-starlight.svg",eyebrow:"RUANG NYAMAN UNTUK PEMBACA",title:"Simpan cerita. Lanjutkan kapan saja.",description:"Koleksi bacaan favoritmu dan nikmati pengalaman membaca yang lebih nyaman.",action:"catalog",cta:"Lihat Koleksi"},
  {art:"assets/hero-velora-moonlit.svg",eyebrow:"UNTUK PARA KREATOR",title:"Mulai kisahmu bersama VELORA.",description:"Terbitkan novel atau komik dan bagikan ceritamu kepada pembaca.",action:"creator",cta:"Mulai Berkarya"}
 ];
 const markup=(item,index)=>'<article class="hero-slide hero-slide-art" data-slide="'+index+'" style="--slide-art:url(&quot;'+item.art+'&quot;)"><div class="hero-shade"></div><div class="hero-copy"><span class="eyebrow"><i></i> '+esc(item.eyebrow)+'</span><h1>'+esc(item.title)+'</h1><p>'+esc(item.description)+'</p><button type="button" class="primary-cta hero-read" data-action="'+item.action+'">'+esc(item.cta)+' <b>›</b></button></div></article>';
 track.innerHTML=slides.map((item,index)=>markup(item,index)).join("")+markup(slides[0],slides.length);
 dots.innerHTML=slides.map((item,index)=>'<button type="button" class="'+(index===0?"active":"")+'" data-slide-to="'+index+'" aria-label="Banner '+(index+1)+'"></button>').join("");
 const count=slides.length;let timer=null,raf=0,settleTimer=null,current=0;
 const width=()=>track.clientWidth||1;
 const setActive=index=>{current=((index%count)+count)%count;dots.querySelectorAll("button").forEach((dot,i)=>dot.classList.toggle("active",i===current));};
 const jumpFirst=()=>{track.scrollTo({left:0,behavior:"instant"});setActive(0);};
 const goTo=index=>{
  const target=((index%count)+count)%count;
  const currentPhysical=Math.round(track.scrollLeft/width());
  if(currentPhysical===count-1&&target===0){track.scrollTo({left:count*width(),behavior:"smooth"});setActive(0);return;}
  track.scrollTo({left:target*width(),behavior:"smooth"});setActive(target);
 };
 const sync=()=>{
  const raw=Math.round(track.scrollLeft/width());
  if(raw>=count){
   setActive(0);if(settleTimer)clearTimeout(settleTimer);
   settleTimer=setTimeout(()=>{if(Math.round(track.scrollLeft/width())>=count)jumpFirst();},220);
  }else setActive(Math.max(0,Math.min(count-1,raw)));
 };
 track.onscroll=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(sync);};
 track.addEventListener("scrollend",()=>{if(Math.round(track.scrollLeft/width())>=count)jumpFirst();},{passive:true});
 dots.onclick=e=>{const dot=e.target.closest("[data-slide-to]");if(dot)goTo(Number(dot.dataset.slideTo));};
 const stop=()=>{if(timer){clearInterval(timer);timer=null;}};
 const startAuto=()=>{stop();if(!window.matchMedia("(prefers-reduced-motion: reduce)").matches)timer=setInterval(()=>goTo(current+1),5600);};
 let pointerStartX=0,pointerStartScroll=0,pointerActive=false,pointerMoved=false;
 track.style.touchAction="pan-x pan-y";
 track.addEventListener("pointerdown",event=>{
  if(event.pointerType!=="mouse"||event.button!==0)return;
  stop();pointerActive=true;pointerMoved=false;pointerStartX=event.clientX;pointerStartScroll=track.scrollLeft;
  track.classList.add("is-dragging");
 },{passive:true});
 track.addEventListener("pointermove",event=>{
  if(!pointerActive||event.pointerType!=="mouse")return;
  const delta=event.clientX-pointerStartX;
  if(Math.abs(delta)>5)pointerMoved=true;
  if(pointerMoved){track.scrollLeft=pointerStartScroll-delta;event.preventDefault();}
 },{passive:false});
 const finishPointer=()=>{
  if(!pointerActive)return;pointerActive=false;track.classList.remove("is-dragging");
  if(pointerMoved){
   const nearest=Math.round(track.scrollLeft/width());
   if(nearest>=count)jumpFirst();else setActive(nearest);
  }
  startAuto();
 };
 track.addEventListener("pointerup",finishPointer,{passive:true});
 track.addEventListener("pointercancel",finishPointer,{passive:true});
 track.addEventListener("lostpointercapture",finishPointer,{passive:true});
 track.addEventListener("touchstart",stop,{passive:true});
 track.addEventListener("touchend",startAuto,{passive:true});
 track.addEventListener("touchcancel",startAuto,{passive:true});
 track.addEventListener("mouseenter",stop);track.addEventListener("mouseleave",startAuto);
 track.addEventListener("focusin",stop);track.addEventListener("focusout",startAuto);startAuto();
}
document.querySelectorAll(".quick-menu [data-quick], .category-nav [data-quick]").forEach(button=>button.addEventListener("click",()=>{
 const action=button.dataset.quick;
 if(action==="popular"){activeKind="ranking";applyStoryFilters();$("#explore").scrollIntoView({behavior:"smooth"});return;}
 if(action==="latest"){activeKind="all";applyStoryFilters();$("#explore").scrollIntoView({behavior:"smooth"});return;}
 if(action==="premium"){$("#premiumBtn").click();return;}
 if(action==="community"){openStandalonePage("community","Komunitas");$("#communityPage").hidden=false;loadCommunityFeed();return;}if(action==="reward"){openStandalonePage("reward","Reward VELORA");$("#rewardPage").hidden=false;return;}if(action==="editor"){$("#editorPicksSection")?.scrollIntoView({behavior:"smooth",block:"start"});return;}if(action==="event"){openStandalonePage("events","Event VELORA");$("#eventsPage").hidden=false;loadVeloraEvents();return;}if(action==="calendar"){openStandalonePage("calendar","Kalender Terbit");$("#releaseCalendarPage").hidden=false;loadReleaseCalendar();return;}if(action==="universe"){openStandalonePage("universe","VELORA Universe");$("#universePage").hidden=false;loadUniversePage();return;}toast("Segera hadir.");
}));
document.addEventListener("click",event=>{
 const editorCard=event.target.closest("[data-editor-work]");
 if(editorCard){const work=stories.find(item=>String(item.id)===String(editorCard.dataset.editorWork));if(work)showDetail(work);return;}
 const featured=event.target.closest(".hero-read");
 if(!featured)return;
 const action=featured.dataset.action;
 if(action==="story"){const story=stories.find(item=>String(item.id)===String(featured.dataset.id));if(story)showDetail(story);}
 else if(action==="catalog")$("#explore")?.scrollIntoView({behavior:"smooth"});
 else if(action==="creator")document.querySelector('[data-tab="creator"]')?.click();
});

async function loadStories() {
  $("#status").textContent = "Menghubungkan ke basis data VELORA...";
  try {
    const { data, error } = await supabase.from("works")
      .select("id,slug,title,synopsis,kind,genre,cover_url,age_rating,status,creator_id,created_at,published_at")
      .eq("status", "published").order("published_at", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false }).limit(60);
    if (error) throw error;
    const creatorIds=[...new Set((data||[]).map(work=>work.creator_id).filter(Boolean))];
    let creatorNames={};
    if(creatorIds.length){
      const {data:profiles,error:profilesError}=await supabase.from("creator_profiles").select("user_id,pen_name").in("user_id",creatorIds);
      if(profilesError)console.warn("VELORA creator names:",profilesError.message);
      else for(const profile of (profiles||[]))creatorNames[profile.user_id]=profile.pen_name||"Penulis VELORA";
    }
    stories = (data || []).map(work => ({...work, creatorName:creatorNames[work.creator_id]||"Penulis VELORA", cover_path:work.cover_url, rating:"Baru"}));
    $("#status").textContent = stories.length ? "" : "Belum ada cerita terbit. Jadilah kreator pertama yang menerbitkan karya di VELORA.";
    await loadPopularity();populateGenreFilter();applyStoryFilters();loadRecommendations();loadContinueReading();loadEditorPicks();buildFeaturedCarousel();
  } catch (error) {
    console.error("VELORA stories:", error);
    stories = demo;
    $("#status").textContent = "Mode pratinjau aktif. Basis data belum siap: " + (error.message || "koneksi gagal");
    await loadPopularity();populateGenreFilter();applyStoryFilters();loadRecommendations();buildFeaturedCarousel();
  }
}

async function loadEditorPicks(){
 const section=$("#editorPicksSection"),host=$("#editorPicksGrid");
 if(!section||!host)return;
 const candidates=stories.filter(work=>!String(work.id).startsWith("demo-"));
 if(!candidates.length){section.hidden=true;return;}
 const now=Date.now();
 const ranked=candidates.map((work,index)=>{
  const published=work.published_at||work.created_at;
  const ageDays=published?Math.max(0,(now-new Date(published).getTime())/86400000):45;
  const freshness=Math.max(0,1-Math.min(ageDays,45)/45);
  const likes=Math.max(0,Number(work.likeCount)||0);
  return {...work,_editorScore:Math.log1p(likes)*2+freshness,_editorIndex:index};
 }).sort((a,b)=>b._editorScore-a._editorScore||a._editorIndex-b._editorIndex).slice(0,4);
 host.innerHTML=ranked.map(work=>{
  const kind=({novel:"NOVEL",comic:"KOMIK",video:"VIDEO"}[work.kind]||"CERITA");
  const genres=(work.genre||[]).slice(0,2).map(genreIndonesia).join(" · ");
  return '<article class="editor-pick-card" data-editor-work="'+esc(work.id)+'" tabindex="0" role="button" aria-label="Buka pilihan editor '+esc(work.title)+'"><div class="editor-pick-cover"><img loading="lazy" src="'+esc(cover(work))+'" alt="Sampul '+esc(work.title)+'"><span>PILIHAN VELORA</span></div><div class="editor-pick-copy"><small>'+kind+' · '+esc(genres||"Karya VELORA")+'</small><b>'+esc(work.title)+'</b><span>Oleh '+esc(work.creatorName||"Kreator VELORA")+'</span><em>Jelajahi cerita →</em></div></article>';
 }).join("");
 section.hidden=false;
}
async function loadContinueReading(){
 const section=$("#continueReadingSection"),host=$("#continueReadingList");
 if(!section||!host)return;
 if(!session||!supabase){section.hidden=true;host.innerHTML="";return;}
 const {data,error}=await supabase.from("reading_progress")
  .select("work_id,chapter_id,position,updated_at,works(id,title,kind,cover_url,status)")
  .eq("user_id",session.user.id).order("updated_at",{ascending:false}).limit(12);
 if(error){console.warn("VELORA continue reading:",error.message);section.hidden=true;return;}
 const rows=(data||[]).filter(row=>row.works&&row.works.status==="published");
 if(!rows.length){section.hidden=true;host.innerHTML="";return;}
 host.innerHTML=rows.map(row=>{
  const work=row.works,kind=work.kind==="comic"?"Komik":"Novel";
  return '<button type="button" class="continue-reading-card" data-continue-work="'+esc(work.id)+'"><img loading="lazy" src="'+esc(work.cover_url||"assets/velora-mark.svg")+'" alt=""><span class="continue-reading-copy"><b>'+esc(work.title)+'</b><small>'+kind+' · '+(row.chapter_id?"Lanjutkan bacaan terakhir":"Mulai membaca")+'</small></span><strong aria-hidden="true">›</strong></button>';
 }).join("");
 section.hidden=false;
}
$("#continueReadingList")?.addEventListener("click",async event=>{
 const card=event.target.closest("[data-continue-work]");if(!card)return;
 let story=stories.find(item=>String(item.id)===String(card.dataset.continueWork));
 if(!story){await loadStories();story=stories.find(item=>String(item.id)===String(card.dataset.continueWork));}
 if(story)showDetail(story);
});

async function loadRecommendations(){
 const section=$("#recommendSection"),host=$("#recommendGrid");
 if(!section||!host)return;
 const run=++recommendationRun;
 const userId=session?.user?.id||null;
 const genreWeights={},creatorWeights={};
 let signals=0;
 if(userId&&supabase){
  try{
   const [reading,saved,follows]=await Promise.all([
    supabase.from("reading_progress").select("work_id,works(genre,creator_id)").eq("user_id",userId).order("updated_at",{ascending:false}).limit(30),
    supabase.from("user_library").select("work_id,works(genre,creator_id)").eq("user_id",userId).limit(50),
    supabase.from("creator_follows").select("creator_id").eq("follower_id",userId).limit(50)
   ]);
   if(run!==recommendationRun||(session?.user?.id||null)!==userId)return;
   const addWorkSignal=(relation,multiplier)=>{
    const work=Array.isArray(relation)?relation[0]:relation;
    if(!work)return;
    (Array.isArray(work.genre)?work.genre:[]).forEach(g=>{
     const key=String(g||"").trim().toLowerCase();
     if(key){genreWeights[key]=(genreWeights[key]||0)+multiplier;signals++;}
    });
    if(work.creator_id){creatorWeights[work.creator_id]=(creatorWeights[work.creator_id]||0)+multiplier*2;signals++;}
   };
   if(reading.error)console.warn("VELORA reading signals:",reading.error.message);
   else (reading.data||[]).forEach(row=>addWorkSignal(row.works,3));
   if(saved.error)console.warn("VELORA collection signals:",saved.error.message);
   else (saved.data||[]).forEach(row=>addWorkSignal(row.works,2));
   if(follows.error)console.warn("VELORA follow signals:",follows.error.message);
   else (follows.data||[]).forEach(row=>{
    if(row.creator_id){creatorWeights[row.creator_id]=(creatorWeights[row.creator_id]||0)+5;signals++;}
   });
  }catch(error){console.warn("VELORA discovery signals:",error);}
 }
 if(run!==recommendationRun||(session?.user?.id||null)!==userId)return;
 const now=Date.now();
 const scored=stories.map((work,index)=>{
  const genreScore=(Array.isArray(work.genre)?work.genre:[]).reduce((sum,g)=>sum+(genreWeights[String(g||"").trim().toLowerCase()]||0),0);
  const creatorScore=creatorWeights[work.creator_id]||0;
  const published=work.published_at||work.created_at;
  const ageDays=published?Math.max(0,(now-new Date(published).getTime())/86400000):30;
  const freshness=Math.max(0,30-Math.min(ageDays,30))/30;
  const popularity=Math.log1p(Math.max(0,Number(work.likeCount)||0));
  return {...work,_personalScore:genreScore*2+creatorScore,_score:genreScore*2+creatorScore+freshness*1.5+popularity*0.35,_index:index};
 }).sort((a,b)=>b._score-a._score||a._index-b._index);
 if(!scored.length){section.hidden=true;return;}
 const personalized=signals>0&&scored.some(work=>work._personalScore>0);
 $("#recommendEyebrow").textContent=personalized?"SESUAI MINAT BACA":"PILIHAN VELORA";
 $("#recommendTitle").textContent=personalized?"Mungkin kamu suka":"Cerita untuk dijelajahi";
 $("#recommendDescription").textContent=personalized?"Disusun dari riwayat baca, Koleksi, kreator yang diikuti, dan popularitas cerita.":"Pilihan cerita berdasarkan kebaruan dan respons pembaca VELORA.";
 host.innerHTML=scored.slice(0,12).map(work=>'<article class="recommend-card" data-id="'+esc(work.id)+'" tabindex="0" role="button" aria-label="Buka '+esc(work.title)+'"><img loading="lazy" src="'+esc(cover(work))+'" alt="Sampul '+esc(work.title)+'"><span><small>'+esc((work.genre||[]).slice(0,2).map(genreIndonesia).join(" · ")||"Karya VELORA")+'</small><b>'+esc(work.title)+'</b><em>'+esc(({novel:"Novel",comic:"Komik",video:"Video"}[work.kind]||"Cerita"))+' · Baca sekarang →</em></span></article>').join("");
 section.hidden=false;
}
async function loadUserProfile(){
 if(!session)return;
 $("#profileEmail").textContent=session.user.email||"Akun Google";
 const joinedAt=new Date(session.user.created_at||Date.now());const joinedDate=[String(joinedAt.getDate()).padStart(2,"0"),String(joinedAt.getMonth()+1).padStart(2,"0"),joinedAt.getFullYear()].join("/");$("#profileSince").textContent="Bergabung "+joinedDate;
 const meta=session.user.user_metadata||{};
 // Only create the profile row when it does not exist. Never overwrite a user's
 // saved display_name with the Google account name during profile reload.
 const {data:existingProfile,error:lookupError}=await supabase.from("profiles").select("id").eq("id",session.user.id).maybeSingle();
 if(lookupError){$("#userProfileStatus").textContent="Data anggota belum dapat diperiksa: "+lookupError.message;return;}
 if(!existingProfile){
  const {error:ensureError}=await supabase.from("profiles").insert({id:session.user.id,display_name:meta.full_name||meta.name||null,avatar_url:meta.avatar_url||meta.picture||null});
  if(ensureError){$("#userProfileStatus").textContent="Data anggota belum dapat disiapkan: "+ensureError.message;return;}
 }
 const {data,error}=await supabase.from("profiles").select("display_name,username,bio,avatar_url,created_at").eq("id",session.user.id).maybeSingle();
 if(error){$("#userProfileStatus").textContent="Profil belum dapat dimuat: "+error.message;return;}
 const displayName=data?.display_name||meta.full_name||meta.name||"";
 currentProfileAvatarUrl=data?.avatar_url||meta.avatar_url||meta.picture||null;
 const setAvatar=(el,url,initial)=>{if(!el)return;el.textContent="";if(url){const img=document.createElement("img");img.src=url;img.alt="Foto profil";img.loading="lazy";el.appendChild(img);}else el.textContent=initial;};
 const initial=((displayName||"V").trim()[0]||"V").toUpperCase();
 setAvatar($("#accountHubAvatar"),currentProfileAvatarUrl,initial);setAvatar($("#profileAvatar"),currentProfileAvatarUrl,initial);setAvatar($("#savedProfileAvatar"),currentProfileAvatarUrl,initial);setAvatar($("#profilePhotoPreview"),currentProfileAvatarUrl,initial);
 pendingProfilePhoto=null;const photoInput=$("#profilePhotoFile");if(photoInput)photoInput.value="";

 $("#profileDisplayName").value=displayName;
 $("#profileUsername").value=data?.username||"";
 $("#profileBio").value=data?.bio||"";
 $("#accountHubName").textContent=displayName||"Pengguna VELORA";$("#accountHubEmail").textContent=data?.username?"@"+data.username:(session.user.email||"Anggota VELORA");
 $("#profileAvatar").textContent=((displayName||"V").trim()[0]||"V").toUpperCase();
 $("#savedProfileAvatar").textContent=((displayName||"V").trim()[0]||"V").toUpperCase();
 const saved=!!(data?.display_name);
 const summary=$("#profileSavedSummary"),form=$("#userProfileForm");
 if(summary){summary.hidden=!saved;$("#savedProfileName").textContent=displayName||"Pengguna VELORA";$("#savedProfileUsername").textContent=data?.username?"@"+data.username:"Nama pengguna belum diatur";$("#savedProfileBio").textContent=data?.bio||"Belum ada deskripsi.";}
 if(form)form.hidden=saved;
 $("#userProfileStatus").textContent=saved?"Profil akun tersimpan.":"Lengkapi profil agar identitasmu tampil di VELORA.";
}

function applySession(currentSession) {
  const previousUserId = session?.user?.id || null;
  session = currentSession || null;
  $("#themeBtn").setAttribute("aria-label","Pilih tema");
  $("#themeBtn").title="Tema tampilan";
  document.body.classList.remove("logged-out");
  $("#appShell").hidden = false;
  $("#auth").hidden = true;
  $("#accountHubLogin").hidden = !!session;
  $("#accountHubSignOut").hidden = !session;
  $("#authMethods").hidden = !!session;
  $("#signedInPanel").hidden = !session;
  $("#signOut").hidden = !session;
  $("#signedInIdentity").textContent = session ? (session.user.email || session.user.phone || "Pengguna VELORA") : "";
  if (session && session.user.id !== previousUserId) {
    $("#authStatus").textContent = "";
    // Defer data requests until the Supabase auth callback has released its lock.
    window.setTimeout(() => {
      if (!session || session.user.id !== currentSession.user.id) return;
      loadContinueReading();
      loadUserProfile();
      refreshNotificationBadge();
      loadRecommendations();
    }, 0);
  } else if (!session) {
    updateNotificationBadge(0);
    $("#continueSection").hidden = true;
  }
}
async function refreshSession() {
  if (!supabase) return;
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    console.error(error);
    $("#authStatus").textContent = "Sesi akun belum dapat diperiksa. Coba muat ulang aplikasi.";
  }
  applySession(data?.session || null);
}
function openAuth() {
  if (session) {
    document.querySelector('[data-tab="account"]')?.click();
    return;
  }
  document.body.classList.add("logged-out");
  $("#auth").hidden = false;
  $("#authMethods").hidden = false;
  $("#signedInPanel").hidden = true;
  $("#authStatus").textContent = "";
  $("#auth").scrollIntoView({ behavior: "smooth", block: "center" });
}
function closeAuth() {
  $("#auth").hidden = true;
  document.body.classList.remove("logged-out");
}
let detailReturnPage="home";
function closeStoryDetail(){
 if(activeReaderScrollHandler){window.removeEventListener("scroll",activeReaderScrollHandler);activeReaderScrollHandler=null;}
 $("#detail").hidden=true;
 const page=detailReturnPage||"home";
 if(page==="library"){openStandalonePage("library","Koleksi Saya");$("#library").hidden=false;}
 else if(page==="explore"){openStandalonePage("explore","Jelajah Cerita");$("#searchBox").hidden=false;}
 else if(page==="publicCreator"){openStandalonePage("publicCreator","Profil Kreator");$("#publicCreator").hidden=false;}
 else {openStandalonePage("home","VELORA");$("#searchBox").hidden=true;}
 window.scrollTo({top:0,behavior:"smooth"});
}
let publicCreatorReturnPage="detail";
async function openPublicCreator(creatorId){
 if(!creatorId)return;
 publicCreatorReturnPage="detail";
 openStandalonePage("publicCreator","Profil Kreator");
 $("#publicCreator").hidden=false;
 $("#publicCreatorStatus").textContent="Memuat profil kreator...";
 $("#publicCreatorWorks").innerHTML="";
 const [{data:profile,error:profileError},{data:works,error:worksError},{count:followers,error:followError}]=await Promise.all([
  supabase.from("creator_profiles").select("pen_name,about").eq("user_id",creatorId).maybeSingle(),
  supabase.from("works").select("id,title,kind,genre,synopsis,cover_url,age_rating,status,published_at").eq("creator_id",creatorId).eq("status","published").order("published_at",{ascending:false}).limit(30),
  supabase.from("creator_follows").select("*",{count:"exact",head:true}).eq("creator_id",creatorId)
 ]);
 if(profileError||worksError||followError){$("#publicCreatorStatus").textContent="Profil kreator belum dapat dimuat. Coba beberapa saat lagi.";return;}
 const name=profile?.pen_name||"Penulis VELORA";
 $("#publicCreatorName").textContent=name;$("#publicCreatorBio").textContent=profile?.about||"Kreator yang berkarya di VELORA.";
 $("#publicCreatorAvatar").textContent=(name.trim()[0]||"V").toUpperCase();
 $("#publicCreatorFollowers").textContent=String(followers||0);$("#publicCreatorWorksCount").textContent=String(works?.length||0);
 $("#publicCreatorWorks").innerHTML=(works||[]).map(w=>'<article class="card" data-id="'+esc(w.id)+'"><img loading="lazy" src="'+esc(w.cover_url||"")+'" alt="Sampul '+esc(w.title)+'"><div><b>'+esc(w.title)+'</b><small>'+esc(({novel:"Novel",comic:"Komik",video:"Video"}[w.kind]||"Karya"))+' · '+esc((w.genre||[]).map(genreIndonesia).join(" · ")||"Tanpa genre")+'</small></div></article>').join("")||'<div class="discovery-empty">Kreator ini belum menerbitkan karya.</div>';
 const btn=$("#publicCreatorFollow");
 if(!session){btn.textContent="Masuk untuk mengikuti";btn.disabled=false;btn.onclick=()=>openAuth();return;}
 if(session.user.id===creatorId){btn.textContent="Ini profil kreatormu";btn.disabled=true;return;}
 const {data:existing}=await supabase.from("creator_follows").select("creator_id").eq("creator_id",creatorId).eq("follower_id",session.user.id).maybeSingle();
 btn.dataset.following=String(!!existing);btn.textContent=existing?"✓ Mengikuti":"＋ Ikuti Kreator";btn.disabled=false;
 btn.onclick=async()=>{
  btn.disabled=true;$("#publicCreatorStatus").textContent="Memperbarui...";
  const following=btn.dataset.following==="true";
  const result=following?await supabase.from("creator_follows").delete().eq("creator_id",creatorId).eq("follower_id",session.user.id):await supabase.from("creator_follows").insert({creator_id:creatorId,follower_id:session.user.id});
  if(result.error)$("#publicCreatorStatus").textContent="Belum berhasil: "+result.error.message;
  else{btn.dataset.following=String(!following);btn.textContent=following?"＋ Ikuti Kreator":"✓ Mengikuti";$("#publicCreatorStatus").textContent=following?"Kamu berhenti mengikuti kreator ini.":"Kamu sekarang mengikuti kreator ini.";const {count}=await supabase.from("creator_follows").select("*",{count:"exact",head:true}).eq("creator_id",creatorId);$("#publicCreatorFollowers").textContent=String(count||0);}
  btn.disabled=false;
 };
}
$("#publicCreatorWorks").addEventListener("click",e=>{const card=e.target.closest("[data-id]");if(!card)return;const work=stories.find(w=>String(w.id)===card.dataset.id);if(work)showDetail(work);else loadStories().then(()=>{const found=stories.find(w=>String(w.id)===card.dataset.id);if(found)showDetail(found);});});
async function showDetail(story) {
 detailReturnPage=document.body.dataset.page||"home";
 openStandalonePage("detail","Detail Cerita");
 $("#detail").hidden=false;
 $("#detail").innerHTML=`
  <article class="detail"><button id="closeDetail">‹ Kembali</button>
   <section class="author-panel" id="authorPanel" hidden><span class="eyebrow">TENTANG PENULIS</span><h3 id="authorName"></h3><p id="authorBio"></p><div class="author-follow-row"><span id="followCount">0 pengikut</span><button id="followCreator" type="button">＋ Ikuti Penulis</button></div><button type="button" id="viewCreatorProfile" class="creator-profile-link">Lihat profil kreator →</button><p id="followStatus" aria-live="polite"></p></section><img src="${esc(cover(story))}" alt=""><small>${esc((story.kind||"CERITA").toUpperCase())}</small><h2>${esc(story.title)}</h2><p>${esc(story.synopsis||"Sinopsis belum tersedia.")}</p>
   
   <section id="comicReaderPanel" class="comic-reader-panel" hidden><div class="reader-section-heading"><div><span class="eyebrow muted">BACA KOMIK</span><h3>Halaman Komik</h3></div><span id="comicReaderCount"></span></div><div id="comicReaderPages" class="comic-reader-pages"></div></section>
   <section class="toc-panel"><div class="reader-section-heading"><div><span class="eyebrow muted">PERJALANAN CERITA</span><h3>Daftar Isi</h3></div><span class="reader-chapter-count" id="readerChapterCount"></span></div><p id="tocStatus">Memuat daftar bab...</p><ol id="chapterToc"></ol></section>
   <section class="reader-workspace">
    <div class="reader-toolbar"><span class="reader-toolbar-label">TAMPILAN BACA</span><div class="reader-tools"><button type="button" id="readerSmaller" aria-label="Perkecil teks">A−</button><button type="button" id="readerLarger" aria-label="Perbesar teks">A+</button><button type="button" id="readerTheme" aria-label="Ubah tema baca">☾</button><select id="readerSpacing" aria-label="Jarak paragraf" title="Jarak paragraf"><option value="1.0">Rapat</option><option value="1.35" selected>Normal</option><option value="1.7">Lapang</option></select></div></div>
    <div class="reader-progress-track"><span id="readerProgressFill"></span></div>
    <div id="storyReading" class="reader-paper"><p>Pilih bab untuk mulai membaca.</p></div>
    <div class="reader-chapter-nav"><button type="button" id="readerPrev" disabled>← Bab sebelumnya</button><span id="readerChapterLabel">Pilih bab</span><button type="button" id="readerNext" disabled>Bab berikutnya →</button></div>
   </section>
   
   <section class="engagement-panel"><div class="engagement-actions" aria-label="Interaksi cerita"><button id="likeStory" type="button" aria-label="Sukai cerita"><span class="engagement-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20.8 8.7c0 5.1-8.8 11-8.8 11s-8.8-5.9-8.8-11A4.7 4.7 0 0 1 12 6.1a4.7 4.7 0 0 1 8.8 2.6Z"/></svg></span><span id="likeCount">0</span></button><button id="toggleComments" type="button" aria-label="Lihat komentar" aria-expanded="false"><span class="engagement-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20.5 11.5a8.5 8.5 0 0 1-8.7 8.5 9 9 0 0 1-3.7-.8L3 20l1.1-4.3a8.2 8.2 0 0 1-1.3-4.2A8.5 8.5 0 0 1 11.5 3h.3a8.5 8.5 0 0 1 8.7 8.2Z"/></svg></span><span id="commentCount">0</span></button><button id="shareStory" type="button" aria-label="Bagikan cerita"><span class="engagement-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 16V3m0 0L7 8m5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg></span></button><button id="saveStory" type="button" aria-label="Simpan cerita"><span class="engagement-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 3.5h12v17l-6-4-6 4z"/></svg></span></button></div><p id="engagementStatus" aria-live="polite"></p><section id="readerDiscussion" class="reader-discussion" hidden><div class="reader-discussion-heading"><h3>Diskusi Pembaca</h3><span id="discussionSummary">Komentar pembaca</span></div><div id="commentList"><p>Memuat komentar...</p></div><form id="commentForm"><textarea id="commentBody" rows="2" maxlength="2000" placeholder="Tambahkan komentar..."></textarea><button type="submit">Kirim</button></form><p id="commentStatus" aria-live="polite"></p></section><div class="report-row"><button type="button" id="openReport">Laporkan Cerita</button></div><form id="reportForm" hidden><div class="report-form-heading"><h3>Laporkan Cerita</h3><button type="button" id="closeReport" aria-label="Kembali ke cerita">← Kembali</button></div><label for="reportReason">Alasan laporan</label><select id="reportReason" required><option value="">Pilih alasan</option><option>Konten tidak pantas</option><option>Hak cipta</option><option>Spam atau penipuan</option><option>Informasi menyesatkan</option><option>Lainnya</option></select><textarea id="reportDetails" rows="2" maxlength="1000" placeholder="Keterangan tambahan (opsional)"></textarea><button type="submit">Kirim Laporan</button><p id="reportStatus" aria-live="polite"></p></form></section><div style="clear:both"></div></article>`;
 $("#closeDetail").onclick=closeStoryDetail;
 if(story.id&&!String(story.id).startsWith("demo-")&&story.kind==="comic"){
  const panel=$("#comicReaderPanel"),host=$("#comicReaderPages");
  panel.hidden=false;host.innerHTML='<p>Memuat halaman komik...</p>';
  const {data:pages,error}=await supabase.from("comic_pages").select("page_number,image_url").eq("work_id",story.id).order("page_number",{ascending:true});
  if(error)host.innerHTML='<p>Halaman komik belum dapat dimuat.</p>';
  else if(!pages?.length)host.innerHTML='<p>Belum ada halaman komik yang diterbitkan.</p>';
  else{$("#comicReaderCount").textContent=pages.length+" halaman";host.innerHTML=pages.map(page=>'<img loading="lazy" src="'+esc(page.image_url)+'" alt="Halaman komik '+page.page_number+'">').join("");}
  requestAnimationFrame(()=>panel.scrollIntoView({behavior:"smooth",block:"start"}));
 }
 if(story.id&&!String(story.id).startsWith("demo-")&&story.kind==="novel"){
  const {data:chapters,error}=await supabase.from("work_chapters").select("id,chapter_number,title,body").eq("work_id",story.id).eq("status","published").order("chapter_number",{ascending:true});
  const toc=$("#chapterToc"),status=$("#tocStatus"),reader=$("#storyReading");
  if(error){status.textContent="Daftar bab belum dapat dimuat.";reader.textContent="Isi cerita belum dapat dimuat.";}
  else if(!chapters?.length){status.textContent="Belum ada bab yang diterbitkan.";reader.textContent="Belum ada isi cerita.";}
  else{
   status.textContent=chapters.length+" bab tersedia.";
   toc.innerHTML=chapters.map((ch,i)=>'<li><button type="button" data-read-chapter="'+i+'">'+esc(ch.title||("Bab "+ch.chapter_number))+'</button></li>').join("");
   let currentChapterIndex=0,readerFontSize=15,readerDark=true,readerSpacing=1.35;
   try{const savedFontSize=Number(localStorage.getItem("velora_reader_font_size"));if(Number.isFinite(savedFontSize)&&savedFontSize>=15&&savedFontSize<=25)readerFontSize=savedFontSize;const savedSpacing=Number(localStorage.getItem("velora_reader_spacing"));if([1,1.35,1.7].includes(savedSpacing))readerSpacing=savedSpacing;readerDark=localStorage.getItem("velora_reader_theme")!=="light";}catch{}
   const paintReader=()=>{reader.style.setProperty("--reader-font-size",readerFontSize+"px");reader.style.setProperty("--reader-paragraph-gap",readerSpacing+"em");reader.classList.toggle("reader-night",readerDark);reader.classList.toggle("reader-day",!readerDark);reader.dataset.readerTheme=readerDark?"dark":"light";$("#readerTheme").textContent=readerDark?"☀":"☾";$("#readerTheme").setAttribute("aria-label",readerDark?"Aktifkan mode terang":"Aktifkan mode gelap");$("#readerTheme").title=readerDark?"Mode terang":"Mode gelap";const spacingControl=$("#readerSpacing");if(spacingControl)spacingControl.value=String(readerSpacing);};
   let progressSaveTimer=null;
   let restoringReadPosition=false;
   const saveReadPosition=()=>{
    if(!session||!supabase||!chapters[currentChapterIndex])return;
    clearTimeout(progressSaveTimer);
    progressSaveTimer=setTimeout(async()=>{
     const ch=chapters[currentChapterIndex];
     const position=Math.max(0,Math.round(window.scrollY||document.documentElement.scrollTop||0));
     const {error}=await supabase.from("reading_progress").upsert({user_id:session.user.id,work_id:story.id,chapter_id:ch.id,position,updated_at:new Date().toISOString()},{onConflict:"user_id,work_id"});
     if(error)console.warn("Posisi baca belum tersimpan:",error.message);
    },700);
   };
   const readChapter=async(index,restorePosition=null)=>{
    if(index<0||index>=chapters.length)return;
    clearTimeout(progressSaveTimer);
    currentChapterIndex=index;const ch=chapters[index];
    const paragraphs=String(ch.body||"").replace(/\r\n?/g,"\n").trim().split(/\n\s*\n+/).map(part=>part.replace(/\n+/g," ").trim()).filter(Boolean);reader.innerHTML='<section class="reading-chapter"><div class="reading-chapter-heading"><span class="reading-kicker">BAB '+esc(ch.chapter_number)+'</span><h3>'+esc(ch.title||("Bab "+ch.chapter_number))+'</h3><div class="reading-ornament">✦</div></div><div class="reading-prose">'+paragraphs.map(part=>'<p>'+esc(part)+'</p>').join("")+'</div></section>';
    toc.querySelectorAll("button").forEach((b,i)=>b.classList.toggle("active",i===index));
    $("#readerChapterCount").textContent=(index+1)+" / "+chapters.length+" bab";
    $("#readerChapterLabel").textContent="Bab "+(index+1)+" dari "+chapters.length;
    $("#readerProgressFill").style.width=((index+1)/chapters.length*100)+"%";
    $("#readerPrev").disabled=index===0;$("#readerNext").disabled=index===chapters.length-1;
    paintReader();
    if(restorePosition!==null&&Number(restorePosition)>0){
     restoringReadPosition=true;
     requestAnimationFrame(()=>{window.scrollTo({top:Math.max(0,Number(restorePosition)||0),behavior:"auto"});restoringReadPosition=false;});
    }
    if(session){const position=restorePosition===null?0:Math.max(0,Math.round(Number(restorePosition)||0));const {error}=await supabase.from("reading_progress").upsert({user_id:session.user.id,work_id:story.id,chapter_id:ch.id,position,updated_at:new Date().toISOString()},{onConflict:"user_id,work_id"});if(error)console.warn("Progress baca tidak tersimpan:",error.message);}
   };
   $("#readerSmaller").onclick=()=>{readerFontSize=Math.max(15,readerFontSize-1);try{localStorage.setItem("velora_reader_font_size",String(readerFontSize));}catch{}paintReader();};
   $("#readerLarger").onclick=()=>{readerFontSize=Math.min(25,readerFontSize+1);try{localStorage.setItem("velora_reader_font_size",String(readerFontSize));}catch{}paintReader();};
   $("#readerTheme").onclick=()=>{readerDark=!readerDark;try{localStorage.setItem("velora_reader_theme",readerDark?"dark":"light");}catch{}paintReader();};
   $("#readerSpacing").onchange=e=>{const value=Number(e.target.value);if(![1,1.35,1.7].includes(value))return;readerSpacing=value;try{localStorage.setItem("velora_reader_spacing",String(value));}catch{}paintReader();};
   $("#readerPrev").onclick=()=>readChapter(currentChapterIndex-1);
   $("#readerNext").onclick=()=>readChapter(currentChapterIndex+1);
   if(activeReaderScrollHandler)window.removeEventListener("scroll",activeReaderScrollHandler);
   activeReaderScrollHandler=()=>{if(!restoringReadPosition)saveReadPosition();};
   window.addEventListener("scroll",activeReaderScrollHandler,{passive:true});
   toc.addEventListener("click",e=>{const b=e.target.closest("[data-read-chapter]");if(b)readChapter(Number(b.dataset.readChapter));});
   let resumeIndex=0,resumePosition=0;
   if(session){const {data:progress}=await supabase.from("reading_progress").select("chapter_id,position").eq("user_id",session.user.id).eq("work_id",story.id).maybeSingle();if(progress?.chapter_id){const found=chapters.findIndex(ch=>ch.id===progress.chapter_id);if(found>=0){resumeIndex=found;resumePosition=Math.max(0,Number(progress.position)||0);}}}
   await readChapter(resumeIndex,resumePosition);
   requestAnimationFrame(()=>$("#storyReading")?.scrollIntoView({behavior:"smooth",block:"start"}));
  }
  const {data:work}=await supabase.from("works").select("creator_id").eq("id",story.id).maybeSingle();
  if(work?.creator_id){
   const {data:profile}=await supabase.from("creator_profiles").select("pen_name,about").eq("user_id",work.creator_id).maybeSingle();
   $("#authorPanel").hidden=false;$("#authorName").textContent=profile?.pen_name||story.creatorName||"Penulis VELORA";$("#authorBio").textContent=profile?.about||"Penulis di VELORA.";
   $("#viewCreatorProfile").onclick=()=>openPublicCreator(work.creator_id);
   const [{count:followers},{data:myFollow}]=await Promise.all([
    supabase.from("creator_follows").select("*",{count:"exact",head:true}).eq("creator_id",work.creator_id),
    session?supabase.from("creator_follows").select("creator_id").eq("creator_id",work.creator_id).eq("follower_id",session.user.id).maybeSingle():Promise.resolve({data:null})
   ]);
   $("#followCount").textContent=(followers||0)+" pengikut";
   $("#followCreator").textContent=myFollow?"✓ Mengikuti":"＋ Ikuti Penulis";
   $("#followCreator").classList.toggle("active",!!myFollow);
   $("#followCreator").disabled=!!session&&session.user.id===work.creator_id;
   $("#followCreator").dataset.following=String(!!myFollow);
   $("#followCreator").onclick=async()=>{
    if(!session){openAuth();return;}
    if(session.user.id===work.creator_id)return;
    const btn=$("#followCreator"),following=btn.dataset.following==="true";
    btn.disabled=true;$("#followStatus").textContent="Memperbarui...";
    const result=following
      ?await supabase.from("creator_follows").delete().eq("creator_id",work.creator_id).eq("follower_id",session.user.id)
      :await supabase.from("creator_follows").insert({creator_id:work.creator_id,follower_id:session.user.id});
    if(result.error)$("#followStatus").textContent="Belum berhasil: "+result.error.message;
    else{
     btn.dataset.following=String(!following);btn.textContent=!following?"✓ Mengikuti":"＋ Ikuti Penulis";btn.classList.toggle("active",!following);
     $("#followStatus").textContent=!following?"Kamu sekarang mengikuti penulis ini.":"Kamu berhenti mengikuti penulis ini.";
     const {count}=await supabase.from("creator_follows").select("*",{count:"exact",head:true}).eq("creator_id",work.creator_id);
     $("#followCount").textContent=(count||0)+" pengikut";
    }
    btn.disabled=false;
   };
  }
 }else{$("#tocStatus").textContent="Daftar isi belum tersedia untuk contoh ini.";}
 const isRealWork=story.id&&!String(story.id).startsWith("demo-");
 if(isRealWork){
  let [{count:likes},{data:myLike},{data:mySave},{data:comments,error:commentError},{data:commentLikes,error:commentLikeError}]=await Promise.all([
   supabase.from("work_likes").select("*",{count:"exact",head:true}).eq("work_id",story.id),
   session?supabase.from("work_likes").select("work_id").eq("work_id",story.id).eq("user_id",session.user.id).maybeSingle():Promise.resolve({data:null}),
   session?supabase.from("user_library").select("work_id").eq("work_id",story.id).eq("user_id",session.user.id).maybeSingle():Promise.resolve({data:null}),
   supabase.from("work_comments").select("id,parent_comment_id,body,created_at,user_id").eq("work_id",story.id).eq("status","visible").order("created_at",{ascending:true}).limit(100),
   supabase.from("work_comment_likes").select("comment_id,user_id").eq("work_id",story.id)
  ]);
  $("#likeCount").textContent=String(likes||0);$("#commentCount").textContent=String(comments?.length||0);$("#discussionSummary").textContent=(comments?.length||0)+" komentar";$("#likeStory").classList.toggle("active",!!myLike);$("#saveStory").classList.toggle("active",!!mySave);$("#saveStory").setAttribute("aria-pressed",String(!!mySave));$("#saveStory").setAttribute("aria-label",mySave?"Hapus dari Koleksi":"Simpan ke Koleksi");
  const renderDiscussion=()=>{const rows=comments||[],likesRows=commentLikes||[],roots=rows.filter(c=>!c.parent_comment_id),nameOf=c=>c.profiles?.display_name||c.profiles?.username||"Pembaca VELORA",renderOne=c=>{const replies=rows.filter(r=>r.parent_comment_id===c.id),liked=!!session&&likesRows.some(x=>x.comment_id===c.id&&x.user_id===session.user.id),count=likesRows.filter(x=>x.comment_id===c.id).length;return '<article class="reader-comment" data-comment-id="'+c.id+'"><div class="reader-comment-author"><span class="reader-comment-avatar">'+esc((nameOf(c)[0]||"V").toUpperCase())+'</span><div><b>'+esc(nameOf(c))+'</b><small>'+new Date(c.created_at).toLocaleDateString("id-ID") +'</small></div></div><p>'+esc(c.body)+'</p><div class="reader-comment-actions"><button type="button" data-comment-like="'+c.id+'" class="'+(liked?"active":"")+'" aria-pressed="'+liked+'">♡ Suka <span>'+count+'</span></button><button type="button" data-comment-reply="'+c.id+'">Balas</button><button type="button" data-comment-report="'+c.id+'">Laporkan</button></div><form class="comment-reply-form" data-reply-form="'+c.id+'" hidden><textarea rows="2" maxlength="2000" placeholder="Tulis balasan..." required></textarea><div><button type="button" data-reply-cancel="'+c.id+'">Batal</button><button type="submit">Kirim balasan</button></div></form>'+(replies.length?'<div class="reader-comment-replies">'+replies.map(r=>'<article class="reader-comment reader-comment-reply" data-comment-id="'+r.id+'"><div class="reader-comment-author"><span class="reader-comment-avatar">'+esc((nameOf(r)[0]||"V").toUpperCase())+'</span><div><b>'+esc(nameOf(r))+'</b><small>'+new Date(r.created_at).toLocaleDateString("id-ID")+'</small></div></div><p>'+esc(r.body)+'</p><div class="reader-comment-actions"><button type="button" data-comment-like="'+r.id+'" class="'+(session&&likesRows.some(x=>x.comment_id===r.id&&x.user_id===session.user.id)?"active":"")+'" aria-pressed="'+!!(session&&likesRows.some(x=>x.comment_id===r.id&&x.user_id===session.user.id))+'">♡ Suka <span>'+likesRows.filter(x=>x.comment_id===r.id).length+'</span></button><button type="button" data-comment-report="'+r.id+'">Laporkan</button></div></article>').join("")+'</div>':"")+'</article>'};$("#commentList").innerHTML=commentError?'<p>Komentar belum dapat dimuat.</p>':roots.map(renderOne).join("")||'<p>Belum ada komentar. Jadilah yang pertama berdiskusi.</p>';};renderDiscussion();
 }else{$("#likeStory").disabled=true;$("#toggleComments").disabled=true;$("#commentCount").textContent="0";$("#commentForm").hidden=true;$("#commentList").innerHTML="<p>Diskusi tersedia untuk karya yang sudah diterbitkan.</p>";}
 $("#toggleComments").onclick=()=>{const panel=$("#readerDiscussion"),btn=$("#toggleComments");const opening=panel.hidden;panel.hidden=!opening;btn.setAttribute("aria-expanded",String(opening));if(opening)panel.scrollIntoView({behavior:"smooth",block:"nearest"});};
 $("#shareStory").onclick=async()=>{const shareData={title:story.title||"VELORA",text:"Baca "+(story.title||"cerita ini")+" di VELORA",url:window.location.href};try{if(navigator.share)await navigator.share(shareData);else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(shareData.url);$("#engagementStatus").textContent="Tautan cerita berhasil disalin.";}else{$("#engagementStatus").textContent="Bagikan tautan halaman ini melalui menu browser.";}}catch(err){if(err?.name!=="AbortError")$("#engagementStatus").textContent="Tautan belum dapat dibagikan.";} };
 $("#likeStory").onclick=async()=>{if(!session){openAuth();return;}if(!isRealWork)return;const btn=$("#likeStory");btn.disabled=true;const {data:existing}=await supabase.from("work_likes").select("work_id").eq("work_id",story.id).eq("user_id",session.user.id).maybeSingle();const result=existing?await supabase.from("work_likes").delete().eq("work_id",story.id).eq("user_id",session.user.id):await supabase.from("work_likes").insert({work_id:story.id,user_id:session.user.id});if(result.error)$("#engagementStatus").textContent="Suka belum berhasil diperbarui: "+result.error.message;else{const {count}=await supabase.from("work_likes").select("*",{count:"exact",head:true}).eq("work_id",story.id);$("#likeCount").textContent=String(count||0);btn.classList.toggle("active",!existing);}btn.disabled=false;};
 $("#saveStory").onclick=async()=>{if(!session){openAuth();return;}if(!isRealWork)return;const btn=$("#saveStory");btn.disabled=true;const {data:existing,error:lookupError}=await supabase.from("user_library").select("work_id").eq("user_id",session.user.id).eq("work_id",story.id).maybeSingle();if(lookupError){$("#engagementStatus").textContent="Status koleksi belum dapat diperiksa.";btn.disabled=false;return;}const result=existing?await supabase.from("user_library").delete().eq("user_id",session.user.id).eq("work_id",story.id):await supabase.from("user_library").upsert({user_id:session.user.id,work_id:story.id},{onConflict:"user_id,work_id"});if(result.error){$("#engagementStatus").textContent="Koleksi gagal diperbarui: "+result.error.message;}else{const saved=!existing;btn.classList.toggle("active",saved);btn.setAttribute("aria-pressed",String(saved));btn.setAttribute("aria-label",saved?"Hapus dari Koleksi":"Simpan ke Koleksi");$("#engagementStatus").textContent=saved?"Berhasil disimpan ke Koleksi Saya.":"Dihapus dari Koleksi Saya."; }btn.disabled=false;};
 $("#openReport").onclick=()=>{if(!session){openAuth();return;}$("#reportForm").hidden=!$("#reportForm").hidden;$("#openReport").hidden=!$("#reportForm").hidden;};$("#closeReport").onclick=()=>{$("#reportForm").hidden=true;$("#openReport").hidden=false;};
 $("#reportForm").onsubmit=async(e)=>{e.preventDefault();if(!session){openAuth();return;}const reason=$("#reportReason").value;if(!reason){$("#reportStatus").textContent="Pilih alasan laporan.";return;}const btn=$("#reportForm button[type=submit]");btn.disabled=true;const {error}=await supabase.from("content_reports").insert({reporter_id:session.user.id,work_id:story.id,reason,details:$("#reportDetails").value.trim()});$("#reportStatus").textContent=error?"Laporan gagal dikirim: "+error.message:"Laporan berhasil dikirim untuk diperiksa.";if(!error){$("#reportForm").reset();$("#reportForm").hidden=true;}btn.disabled=false;};
 const refreshComments=async()=>{const [cr,lr]=await Promise.all([supabase.from("work_comments").select("id,parent_comment_id,body,created_at,user_id").eq("work_id",story.id).eq("status","visible").order("created_at",{ascending:true}).limit(100),supabase.from("work_comment_likes").select("comment_id,user_id").eq("work_id",story.id)]);if(cr.error){commentError=cr.error;$("#commentList").innerHTML="<p>Komentar gagal dimuat: "+esc(cr.error.message)+"</p>";$("#commentStatus").textContent="Daftar komentar gagal dimuat: "+cr.error.message;return false;}commentError=null;comments=cr.data||[];commentLikes=lr.error?[]:(lr.data||[]);$("#commentCount").textContent=String(comments.length);$("#discussionSummary").textContent=comments.length+" komentar";renderDiscussion();if(lr.error)$("#commentStatus").textContent="Komentar tampil. Fitur suka sementara tidak tersedia.";return true;};
 $("#commentList").addEventListener("click",async e=>{
  const reply=e.target.closest("[data-comment-reply]"),cancel=e.target.closest("[data-reply-cancel]"),like=e.target.closest("[data-comment-like]"),report=e.target.closest("[data-comment-report]");
  if(reply){const form=Array.from($("#commentList").querySelectorAll("[data-reply-form]")).find(x=>x.dataset.replyForm===reply.dataset.commentReply);if(form){form.hidden=!form.hidden;if(!form.hidden)form.querySelector("textarea").focus();}return;}
  if(cancel){const form=Array.from($("#commentList").querySelectorAll("[data-reply-form]")).find(x=>x.dataset.replyForm===cancel.dataset.replyCancel);if(form)form.hidden=true;return;}
  if(report){if(!session){openAuth();return;}const reason=window.prompt("Alasan melaporkan komentar ini:");if(!reason||!reason.trim())return;report.disabled=true;try{const {error}=await supabase.from("work_comment_reports").insert({comment_id:report.dataset.commentReport,work_id:story.id,reporter_id:session.user.id,reason:reason.trim().slice(0,500)});$("#commentStatus").textContent=error?(error.code==="23505"?"Komentar ini sudah pernah Anda laporkan.":"Laporan gagal dikirim: "+error.message):"Laporan komentar berhasil dikirim untuk ditinjau.";}catch(err){$("#commentStatus").textContent="Laporan gagal dikirim: "+(err?.message||"kesalahan jaringan");}finally{report.disabled=false;}return;}
  if(like){
   if(!session){openAuth();return;}
   const id=like.dataset.commentLike,wasActive=like.classList.contains("active");
   like.disabled=true;
   try{
    if(wasActive){
     const {error}=await supabase.from("work_comment_likes").delete().eq("comment_id",id).eq("user_id",session.user.id);
     if(error)throw error;
    }else{
     const {error}=await supabase.from("work_comment_likes").insert({comment_id:id,work_id:story.id,user_id:session.user.id});
     if(error)throw error;
    }
    const nextActive=!wasActive;
    like.classList.toggle("active",nextActive);like.setAttribute("aria-pressed",String(nextActive));
    const countNode=like.querySelector("span");
    if(countNode)countNode.textContent=String(Math.max(0,(Number(countNode.textContent)||0)+(nextActive?1:-1)));
    const row=comments.find(x=>x.id===id);
    if(nextActive)commentLikes.push({comment_id:id,user_id:session.user.id});
    else commentLikes=commentLikes.filter(x=>!(x.comment_id===id&&x.user_id===session.user.id));
    $("#commentStatus").textContent=nextActive?"Komentar disukai.":"Suka dibatalkan.";
   }catch(err){$("#commentStatus").textContent="Suka komentar gagal: "+(err?.message||"kesalahan jaringan");}
   finally{like.disabled=false;}
  }
 });
 $("#commentList").addEventListener("submit",async e=>{
  const form=e.target.closest("[data-reply-form]");if(!form)return;e.preventDefault();if(!session){openAuth();return;}
  const body=form.querySelector("textarea").value.trim();if(!body){$("#commentStatus").textContent="Tulis balasan terlebih dahulu.";return;}
  const parentId=form.dataset.replyForm,btn=form.querySelector("button[type=submit]");btn.disabled=true;btn.textContent="Mengirim...";
  try{
   const payload={work_id:story.id,user_id:session.user.id,parent_comment_id:parentId,body,status:"visible"};
   const {error}=await supabase.from("work_comments").insert(payload);if(error)throw error;
   const optimistic={id:"local-reply-"+Date.now(),...payload,created_at:new Date().toISOString()};
   comments.push(optimistic);form.querySelector("textarea").value="";renderDiscussion();
   $("#commentStatus").textContent="Balasan berhasil dikirim.";
   refreshComments().catch(()=>{});
  }catch(err){$("#commentStatus").textContent="Balasan gagal dikirim: "+(err?.message||"kesalahan jaringan");}
  finally{btn.disabled=false;btn.textContent="Kirim balasan";}
 });
 $("#commentForm").onsubmit=async(e)=>{e.preventDefault();if(!session){openAuth();return;}if(!isRealWork)return;const body=$("#commentBody").value.trim();if(!body){$("#commentStatus").textContent="Tulis komentar terlebih dahulu.";return;}const btn=$("#commentForm button");btn.disabled=true;btn.textContent="Mengirim...";try{const {error}=await supabase.from("work_comments").insert({work_id:story.id,user_id:session.user.id,body,status:"visible"});if(error)$("#commentStatus").textContent="Komentar gagal dikirim: "+error.message;else{$("#commentBody").value="";$("#commentStatus").textContent="Komentar tersimpan. Memuat daftar komentar...";await refreshComments();}}catch(err){$("#commentStatus").textContent="Komentar gagal dikirim: "+(err?.message||"kesalahan jaringan");}finally{btn.disabled=false;btn.textContent="Kirim";}};
 // Keep the reader at the current viewport; the user scrolls manually.
}
$("#userProfileForm").addEventListener("submit",async(e)=>{
 e.preventDefault();if(!session){openAuth();return;}
 const display_name=$("#profileDisplayName").value.trim(),username=$("#profileUsername").value.trim().toLowerCase(),bio=$("#profileBio").value.trim();
 if(username&&!/^[a-z0-9_]{3,30}$/.test(username)){$("#userProfileStatus").textContent="Nama pengguna harus 3–30 karakter: huruf, angka, atau garis bawah.";return;}
 if(!display_name){$("#userProfileStatus").textContent="Nama tampilan wajib diisi.";return;}
 const btn=$("#saveUserProfile");btn.disabled=true;$("#userProfileStatus").textContent="Menyimpan profil...";
 try{
  let avatar_url=currentProfileAvatarUrl;
  if(pendingProfilePhoto){const ext=pendingProfilePhoto.name.split(".").pop().toLowerCase();const path=session.user.id+"/profile-"+Date.now()+"."+ext;const {error:uploadError}=await supabase.storage.from("velora-avatars").upload(path,pendingProfilePhoto,{upsert:true,contentType:pendingProfilePhoto.type,cacheControl:"3600"});if(uploadError)throw uploadError;avatar_url=supabase.storage.from("velora-avatars").getPublicUrl(path).data.publicUrl;}
  const {data,error}=await supabase.from("profiles").upsert({id:session.user.id,display_name,username:username||null,bio,avatar_url},{onConflict:"id"}).select("id,display_name,username,bio").single();
  if(error)throw error;
  if(!data?.display_name)throw new Error("Profil belum terkonfirmasi tersimpan.");
  await loadUserProfile();
  $("#accountHubName").textContent=data.display_name;
  $("#accountHubEmail").textContent=data.username?"@"+data.username:(session.user.email||"Anggota VELORA");
  $("#userProfileStatus").textContent="Profil berhasil disimpan.";
 }catch(error){
  console.error("VELORA profile save:",error);
  $("#userProfileStatus").textContent=error.code==="23505"?"Nama pengguna sudah dipakai. Pilih nama lain.":"Profil gagal disimpan: "+(error.message||"Coba lagi.");
 }finally{btn.disabled=false;}
});
$("#profilePhotoFile")?.addEventListener("change",e=>{
 const file=e.target.files?.[0];if(!file)return;
 if(!["image/jpeg","image/png","image/webp"].includes(file.type)){e.target.value="";$("#userProfileStatus").textContent="Gunakan foto JPG, PNG, atau WebP.";return;}
 if(file.size>3*1024*1024){e.target.value="";$("#userProfileStatus").textContent="Ukuran foto maksimal 3 MB.";return;}
 pendingProfilePhoto=file;const preview=$("#profilePhotoPreview");preview.textContent="";
 const img=document.createElement("img");img.src=URL.createObjectURL(file);img.alt="Pratinjau foto profil";preview.appendChild(img);
 $("#userProfileStatus").textContent="Foto siap diunggah. Tekan Simpan Profil untuk menerapkan.";
});
$("#removeProfilePhoto")?.addEventListener("click",()=>{
 pendingProfilePhoto=null;currentProfileAvatarUrl=null;const input=$("#profilePhotoFile");if(input)input.value="";
 const initial=(($("#profileDisplayName").value.trim()||"V")[0]||"V").toUpperCase();$("#profilePhotoPreview").textContent=initial;
 $("#userProfileStatus").textContent="Foto akan dihapus saat profil disimpan.";
});
$("#editSavedProfile")?.addEventListener("click",()=>{
 $("#profileSavedSummary").hidden=true;
 $("#userProfileForm").hidden=false;
 $("#userProfileStatus").textContent="Ubah informasi profilmu, lalu simpan kembali.";
 $("#profileDisplayName").focus();
});
$("#profileSignOut").addEventListener("click",()=>$("#signOut").click());

const VELORA_THEMES=["gold","ruby","violet","amber","ocean","emerald","rose","platinum","galaxy","mint","mocha","cyber","lavender"];
const VELORA_THEME_NAMES={gold:"Royal Gold",ruby:"Ruby Romance",violet:"Royal Violet",amber:"Sunset Amber",ocean:"Ocean Blue",emerald:"Emerald Luxury",rose:"Rose Gold",platinum:"Platinum Silver",galaxy:"Midnight Galaxy",mint:"Mint Fresh",mocha:"Mocha Cream",cyber:"Cyber Neon",lavender:"Lavender Dream"};
const VELORA_THEME_DESCRIPTIONS={
 gold:"Elegan dan hangat dengan aksen emas klasik.",
 ruby:"Romantis dan dramatis dengan karakter merah ruby.",
 violet:"Identitas ungu royal VELORA dengan cahaya lavender.",
 amber:"Nuansa senja yang hangat dengan aksen tembaga.",
 ocean:"Biru samudra yang tenang, bersih, dan modern.",
 emerald:"Hijau zamrud yang mewah dengan sentuhan emas.",
 rose:"Blush lembut dan rose gold yang anggun.",
 platinum:"Perak dan grafit untuk tampilan minimal premium.",
 galaxy:"Indigo kosmik dengan suasana malam misterius.",
 mint:"Mint segar berpadu ivory yang ringan.",
 mocha:"Espresso dan karamel untuk suasana hangat klasik.",
 cyber:"Onyx gelap dengan aksen cyan futuristik.",
 lavender:"Lavender lembut dan pearl yang romantis."
};
let veloraTheme="violet";
function applyVeloraTheme(theme,save=true){
 veloraTheme=VELORA_THEMES.includes(theme)?theme:"violet";
 document.documentElement.dataset.veloraTheme=veloraTheme;
 document.body.dataset.veloraTheme=veloraTheme;
 document.querySelectorAll("[data-theme-choice]").forEach(button=>{
  const active=button.dataset.themeChoice===veloraTheme;
  button.classList.toggle("selected",active);button.setAttribute("aria-pressed",String(active));
 });
 if(save){try{localStorage.setItem("velora_theme",veloraTheme);}catch{}}
 updateThemeStatus();
}
function updateThemeStatus(){
 const status=$("#themePickerStatus");
 if(status)status.textContent="Pratinjau "+VELORA_THEME_NAMES[veloraTheme]+" — "+VELORA_THEME_DESCRIPTIONS[veloraTheme];
}
let themePickerScrollY=0;
function closeThemePicker(keepPreview=false){
 if(!keepPreview){try{applyVeloraTheme(localStorage.getItem("velora_theme")||"violet",false);}catch{}}
 $("#themePicker").hidden=true;$("#themePickerBackdrop").hidden=true;
 document.documentElement.classList.remove("theme-dialog-open");document.body.classList.remove("theme-dialog-open");
 $("#themeBtn").setAttribute("aria-expanded","false");window.scrollTo(0,themePickerScrollY);
}
try{applyVeloraTheme(localStorage.getItem("velora_theme")||"violet",false);}catch{applyVeloraTheme("violet",false);}
$("#themeBtn").addEventListener("click",()=>{
 const panel=$("#themePicker"),open=panel.hidden;
 if(open){themePickerScrollY=window.scrollY;document.documentElement.classList.add("theme-dialog-open");document.body.classList.add("theme-dialog-open");try{applyVeloraTheme(localStorage.getItem("velora_theme")||"violet",false);}catch{}}
 panel.hidden=!open;$("#themePickerBackdrop").hidden=!open;
 $("#themeBtn").setAttribute("aria-expanded",String(open));
});
$("#closeThemePicker").addEventListener("click",()=>closeThemePicker(false));
 $("#saveThemeChoice").addEventListener("click",()=>{
  applyVeloraTheme(veloraTheme,true);
  const status=$("#themePickerStatus");if(status)status.textContent="Tema "+VELORA_THEME_NAMES[veloraTheme]+" berhasil disimpan.";
  closeThemePicker(true);
 });
$("#themePickerBackdrop").addEventListener("click",()=>closeThemePicker(false));
$("#themePicker").addEventListener("click",event=>{
 const option=event.target.closest("[data-theme-choice]");
 if(option)applyVeloraTheme(option.dataset.themeChoice,false);
});
document.addEventListener("keydown",event=>{if(event.key==="Escape"&&!$("#themePicker").hidden)closeThemePicker(false);});
$("#closeAuth").addEventListener("click", closeAuth);
$("#googleLogin").addEventListener("click", async () => {
  if (!supabase) {
    $("#authStatus").textContent = "Layanan akun belum tersambung. Periksa koneksi lalu coba lagi.";
    return;
  }
  const button = $("#googleLogin");
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  $("#authStatus").textContent = "Menghubungkan ke Google...";
  try {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: VELORA_REDIRECT_URL, queryParams: { prompt: "select_account" } }
    });
    if (error) throw error;
  } catch (error) {
    console.error("VELORA Google sign-in:", error);
    $("#authStatus").textContent = "Login Google belum berhasil: " + (error.message || "Coba beberapa saat lagi.");
    button.disabled = false;
    button.removeAttribute("aria-busy");
  }
});
$("#signOut").addEventListener("click", async () => {
  const { error } = await supabase.auth.signOut();
  $("#authStatus").textContent = error ? error.message : "Kamu sudah keluar.";
  await refreshSession();
  if (!session) {
    $("#auth").hidden = true;
    document.body.classList.remove("logged-out");
    $("#appShell").hidden = false;
    toast("Kamu sudah keluar. VELORA tetap bisa dijelajahi sebagai tamu.");
  }
});

document.addEventListener("click", (event) => {
  const resume=event.target.closest("[data-continue-work]");if(resume){const story=stories.find(x=>x.id===resume.dataset.continueWork);if(story)showDetail(story);else loadStories().then(()=>{const found=stories.find(x=>x.id===resume.dataset.continueWork);if(found)showDetail(found);});return;}
  const card = event.target.closest("[data-id]");
  if (card) {
    const story = stories.find((item) => String(item.id) === card.dataset.id) || demo.find((item) => item.id === card.dataset.id);
    if (story) showDetail(story);
  }
  const category = event.target.closest("[data-kind]");
  if (category) {
    document.querySelectorAll("nav button").forEach((button) => button.classList.toggle("selected", button === category));
    const kind = category.dataset.kind; activeKind=kind;
    applyStoryFilters();
  }
});
$("#searchBtn").addEventListener("click", () => {
  $("#searchBox").hidden = !$("#searchBox").hidden;
  if (!$("#searchBox").hidden) $("#searchInput").focus();
});
$("#clearSearch").addEventListener("click", () => { $("#searchInput").value = ""; $("#genreFilter").value=""; $("#kindStories").value=""; $("#sortStories").value="popular"; activeKind="all"; applyStoryFilters(); $("#searchInput").focus(); });
$("#genreFilter").addEventListener("change",applyStoryFilters);
$("#kindStories")?.addEventListener("change",applyStoryFilters);
$("#sortStories")?.addEventListener("change",applyStoryFilters);
$("#searchInput").addEventListener("input", (event) => {
  const query = event.target.value.toLowerCase();
  applyStoryFilters();
});
$("#featured").addEventListener("click", () => $("#catalog").scrollIntoView({ behavior: "smooth" }));
$("#premiumBtn").addEventListener("click", () => toast("Fitur pembayaran premium sedang disiapkan."));
const workType=$("#workType");
let comicPages=[];
function renderComicPages(){
 const host=$("#comicPageList");if(!host)return;
 host.innerHTML=comicPages.map((page,i)=>'<article class="comic-page-item"><img src="'+esc(page.previewUrl||page.image_url||"")+'" alt="Halaman komik '+(i+1)+'"><div class="comic-page-meta"><b>Halaman '+(i+1)+'</b><small>'+(page.file?esc(page.file.name):"Tersimpan")+'</small><div><button type="button" data-page-up="'+i+'" '+(i===0?"disabled":"")+'>↑</button><button type="button" data-page-down="'+i+'" '+(i===comicPages.length-1?"disabled":"")+'>↓</button><button type="button" data-page-remove="'+i+'">Hapus</button></div></div></article>').join("");
 $("#comicPageSummary").textContent=comicPages.length+" halaman komik · Urutkan halaman sebelum menyimpan.";
 const preview=$("#previewComicBtn");if(preview)preview.disabled=!comicPages.length;
 const hint=$("#comicPreviewHint");if(hint)hint.textContent=comicPages.length?"Periksa urutan halaman sebelum menyimpan.":"Tambahkan halaman untuk melihat pratinjau.";
}
function resetComicPages(pages=[]){comicPages=pages.map(p=>({...p}));renderComicPages();}
function updateCreatorType(){
 const t=workType.value,isNovel=t==="novel",isComic=t==="comic";
 $("#novelEditor").hidden=!isNovel;
 $("#comicEditor").hidden=!isComic;
 $("#mediaNotice").hidden=isNovel||isComic;
 $("#mediaNotice").textContent="Fitur unggah dan pemutar video sedang disiapkan. Untuk saat ini video belum dapat diterbitkan.";
 const publish=$("#submitWorkBtn");
 publish.disabled=t==="video";
 publish.title=t==="video"?"Penerbitan video belum tersedia.": "Karya akan langsung terbit tanpa persetujuan admin.";
 publish.textContent=t==="video"?"Segera Hadir":"Terbitkan karya";
}
let comicPreviewIndex=0;
function renderComicPreview(){
 const page=comicPages[comicPreviewIndex],src=page?.previewUrl||page?.image_url||"";
 $("#comicPreviewImage").hidden=!src;$("#comicPreviewEmpty").hidden=!!src;
 if(src)$("#comicPreviewImage").src=src;
 $("#comicPreviewCounter").textContent=comicPages.length?(comicPreviewIndex+1)+" / "+comicPages.length:"0 / 0";
 $("#comicPreviewPrev").disabled=comicPreviewIndex<=0;
 $("#comicPreviewNext").disabled=comicPreviewIndex>=comicPages.length-1;
}
function openComicPreview(){
 if(!comicPages.length)return;
 comicPreviewIndex=0;renderComicPreview();$("#comicPreviewTitle").textContent=$("#workTitle").value.trim()||"Pratinjau komik";
 $("#comicPreviewModal").hidden=false;document.body.classList.add("modal-open");
}
function closeComicPreview(){
 $("#comicPreviewModal").hidden=true;document.body.classList.remove("modal-open");
}
$("#previewComicBtn").addEventListener("click",openComicPreview);
$("#closeComicPreview").addEventListener("click",closeComicPreview);
$("#comicPreviewModal").addEventListener("click",e=>{if(e.target.id==="comicPreviewModal")closeComicPreview();});
$("#comicPreviewPrev").addEventListener("click",()=>{comicPreviewIndex=Math.max(0,comicPreviewIndex-1);renderComicPreview();});
$("#comicPreviewNext").addEventListener("click",()=>{comicPreviewIndex=Math.min(comicPages.length-1,comicPreviewIndex+1);renderComicPreview();});
document.addEventListener("keydown",e=>{if($("#comicPreviewModal")?.hidden)return;if(e.key==="Escape")closeComicPreview();if(e.key==="ArrowLeft")$("#comicPreviewPrev").click();if(e.key==="ArrowRight")$("#comicPreviewNext").click();});
$("#comicPageFiles").addEventListener("change",e=>{
 const files=[...e.target.files||[]];
 const allowed=["image/jpeg","image/png","image/webp"];
 for(const file of files){
  if(!allowed.includes(file.type)){toast("Halaman komik harus JPG, PNG, atau WebP.");continue;}
  if(file.size>8*1024*1024){toast("Ukuran setiap halaman maksimal 8 MB.");continue;}
  if(comicPages.length>=80){toast("Maksimal 80 halaman per karya.");break;}
  comicPages.push({file,previewUrl:URL.createObjectURL(file)});
 }
 e.target.value="";renderComicPages();
});
$("#comicPageList").addEventListener("click",e=>{
 const up=e.target.closest("[data-page-up]"),down=e.target.closest("[data-page-down]"),remove=e.target.closest("[data-page-remove]");
 const i=Number((up||down||remove)?.dataset.pageUp??(up||down||remove)?.dataset.pageDown??(up||down||remove)?.dataset.pageRemove);
 if(!Number.isInteger(i)||!comicPages[i])return;
 if(up&&i>0)[comicPages[i-1],comicPages[i]]=[comicPages[i],comicPages[i-1]];
 else if(down&&i<comicPages.length-1)[comicPages[i+1],comicPages[i]]=[comicPages[i],comicPages[i+1]];
 else if(remove){const page=comicPages.splice(i,1)[0];if(page.previewUrl)URL.revokeObjectURL(page.previewUrl);}
 renderComicPages();
});
async function persistComicPages(workId){
 const {data:previousPages,error:readError}=await supabase.from("comic_pages").select("id").eq("work_id",workId);
 if(readError)throw readError;
 const uploaded=[];
 for(let i=0;i<comicPages.length;i++){
  const page=comicPages[i];let imageUrl=page.image_url||null;
  if(page.file){
   const ext=page.file.type==="image/png"?"png":page.file.type==="image/webp"?"webp":"jpg";
   const path=session.user.id+"/"+workId+"/"+crypto.randomUUID()+"."+ext;
   const {error}=await supabase.storage.from("comic-pages").upload(path,page.file,{contentType:page.file.type,upsert:false});
   if(error)throw error;
   imageUrl=supabase.storage.from("comic-pages").getPublicUrl(path).data.publicUrl;
  }
  if(!imageUrl)continue;
  uploaded.push({work_id:workId,page_number:i+1,image_url:imageUrl});
 }
 if(!uploaded.length)throw new Error("Tidak ada halaman komik valid untuk disimpan.");
 const {error:insertError}=await supabase.from("comic_pages").insert(uploaded);
 if(insertError)throw insertError;
 const previousIds=(previousPages||[]).map(page=>page.id).filter(Boolean);
 if(previousIds.length){
  const {error:deleteError}=await supabase.from("comic_pages").delete().in("id",previousIds);
  if(deleteError)throw deleteError;
 }
}
workType.addEventListener("change",updateCreatorType);
function slugify(value){return value.toLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,70)||"karya";}
async function uploadCreatorCover(){
 const file=$("#workCover").files[0];
 if(!file)return null;
 const allowed=["image/jpeg","image/png","image/webp"];
 if(!allowed.includes(file.type))throw new Error("Format sampul harus JPEG, PNG, atau WebP.");
 if(file.size>5*1024*1024)throw new Error("Ukuran sampul maksimal 5 MB.");
 const ext=file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg";
 const path=session.user.id+"/"+crypto.randomUUID()+"."+ext;
 const {error}=await supabase.storage.from("creator-covers").upload(path,file,{contentType:file.type,upsert:false});
 if(error)throw error;
 return supabase.storage.from("creator-covers").getPublicUrl(path).data.publicUrl;
}
async function persistCreatorWork(nextStatus){
 if(!session){$("#creatorStatus").textContent="Masuk ke akun Google terlebih dahulu untuk menyimpan karya ke akun.";openAuth();return;}
 const title=$("#workTitle").value.trim(),type=workType.value;
 if(!title){$("#workTitle").focus();return;}
 if(nextStatus==="published"&&type==="video"){
  $("#creatorStatus").textContent="Penerbitan video belum tersedia karena fitur unggah dan pemutar video belum selesai.";
  return;
 }
 if(type==="comic"&&!comicPages.length){$("#creatorStatus").textContent="Tambahkan minimal satu halaman komik sebelum menyimpan.";$("#comicEditor").scrollIntoView({behavior:"smooth",block:"center"});return;}
 if(nextStatus==="published"&&type==="novel"){
  const now=Date.now(),minimum=now+5*60*1000;
  const invalid=collectChapters().find(ch=>ch.body&&ch.scheduledAt&&new Date(ch.scheduledAt).getTime()>now&&new Date(ch.scheduledAt).getTime()<minimum);
  if(invalid){$("#creatorStatus").textContent="Jadwal terbit minimal 5 menit dari sekarang. Periksa tanggal dan jam bab tersebut.";return;}
 }
 if(nextStatus==="published"&&type==="novel"&&!collectChapters().some(ch=>ch.body)){
  $("#creatorStatus").textContent="Isi minimal satu bab sebelum menerbitkan karya.";
  $("#chapterEditorList").scrollIntoView({behavior:"smooth",block:"center"});
  return;
 }
 const button=nextStatus==="published"?$("#submitWorkBtn"):$("#saveDraftBtn");
 button.disabled=true;
 $("#creatorStatus").textContent="Menyimpan karya ke akun VELORA...";
 try{
  const coverUrl=await uploadCreatorCover();
  const index=editingDraftIndex;
  const current=index===null?null:drafts[index];
  const payload={
   creator_id:session.user.id,title,slug:current?.slug||slugify(title)+"-"+Date.now(),
   synopsis:$("#workSynopsis").value.trim(),
   kind:type,genre:$("#workGenre").value.split(",").map(x=>x.trim()).filter(Boolean),
   age_rating:"general",cover_url:coverUrl||current?.coverUrl||null,status:nextStatus
  };
  let saved;
  if(current?.cloudId){
   const {data,error}=await supabase.from("works").update(payload).eq("id",current.cloudId).select("id,slug,title,kind,genre,age_rating,status,cover_url").single();
   if(error)throw error;saved=data;
  }else{
   const {data,error}=await supabase.from("works").insert(payload).select("id,slug,title,kind,genre,status,cover_url").single();
   if(error)throw error;saved=data;
  }
  let chapters=[];
  if(type==="comic"){if(!comicPages.length)throw new Error("Tambahkan minimal satu halaman komik sebelum menyimpan.");await persistComicPages(saved.id);}
  if(type==="novel"){
   chapters=collectChapters().filter(ch=>ch.body);
   if(!chapters.length)throw new Error("Isi minimal satu bab sebelum menyimpan atau menerbitkan.");
   const rows=chapters.map((ch,i)=>{const scheduled=nextStatus==="published"&&ch.scheduledAt&&new Date(ch.scheduledAt).getTime()>Date.now();return {work_id:saved.id,chapter_number:i+1,title:ch.title,body:ch.body,status:nextStatus==="published"?(scheduled?"scheduled":"published"):"draft",published_at:nextStatus==="published"&&!scheduled?new Date().toISOString():null,scheduled_at:ch.scheduledAt?new Date(ch.scheduledAt).toISOString():null};});
   const {error}=await supabase.from("work_chapters").upsert(rows,{onConflict:"work_id,chapter_number"});
   if(error)throw error;
   // Deliberately do not delete chapters omitted from this editor submission.
   // Existing chapters remain intact; chapter deletion must be an explicit, separately confirmed action.
  }
  const item={cloudId:saved.id,slug:saved.slug,title:saved.title,type:saved.kind,typeLabel:type==="novel"?"Novel":type==="comic"?"Komik":"Video",genre:$("#workGenre").value.trim(),synopsis:$("#workSynopsis").value.trim(),body:chapters[0]?.body||"",chapters,comicPages:type==="comic"?comicPages.map(p=>({image_url:p.image_url||null})):[],coverUrl:saved.cover_url,status:saved.status,savedAt:new Date().toISOString()};
  if(index===null)drafts.unshift(item);else drafts[index]=item;
  saveDrafts();$("#creatorStudio").refreshCreatorMetrics?.();editingDraftIndex=null;$("#creatorForm").reset();chapterDrafts=[{title:"Bab 1",body:""}];renderChapters();resetComicPages();updateCreatorType();
  $("#saveDraftBtn").textContent="Simpan Draf ke Akun";$("#cancelEditDraft").hidden=true;
  $("#creatorStatus").textContent=nextStatus==="published"?(chapters.some(ch=>ch.scheduledAt&&new Date(ch.scheduledAt)>new Date())?"Karya tersimpan. Bab terjadwal akan terbit otomatis sesuai kalender.":"Karya langsung diterbitkan tanpa menunggu persetujuan admin."):"Draf berhasil disimpan ke akun VELORA.";
  if(nextStatus==="published")$("#creatorStudio").showCreatorView?.("works");
 }catch(error){
  console.error("VELORA creator save:",error);
  $("#creatorStatus").textContent="Belum berhasil disimpan: "+(error.message||"Periksa pengaturan basis data.");
 }finally{button.disabled=false;}
}
$("#saveDraftBtn").addEventListener("click",()=>{$("#creatorForm").dataset.submitAction="draft";});
$("#submitWorkBtn").addEventListener("click",()=>{$("#creatorForm").dataset.submitAction="published";});
$("#creatorForm").addEventListener("submit",e=>{e.preventDefault();const action=e.submitter?.id==="submitWorkBtn"||e.currentTarget.dataset.submitAction==="published"?"published":"draft";e.currentTarget.dataset.submitAction="";persistCreatorWork(action);});
$("#draftList").addEventListener("click",async e=>{
 const preview=e.target.closest("[data-preview-work]");
 if(preview){const item=drafts[Number(preview.dataset.previewWork)];if(!item)return;await loadStories();const story=stories.find(w=>w.id===item.cloudId);if(story)showDetail(story);else $("#creatorStatus").textContent="Karya terbit belum ditemukan di katalog.";return;}
 const edit=e.target.closest("[data-edit-draft]");
 if(edit){
  editingDraftIndex=Number(edit.dataset.editDraft);const d=drafts[editingDraftIndex];if(!d)return;
  workType.value=d.type||"novel";resetComicPages(d.comicPages||[]);$("#workTitle").value=d.title||"";$("#workGenre").value=d.genre||"";$("#workSynopsis").value=d.synopsis||"";chapterDrafts=Array.isArray(d.chapters)&&d.chapters.length?d.chapters.map(ch=>({title:ch.title||"",body:ch.body||"",scheduledAt:ch.scheduled_at?new Date(ch.scheduled_at).toISOString().slice(0,16):ch.scheduledAt||""})):[{title:"Bab 1",body:d.body||""}];renderChapters();$("#workCover").value="";
  updateCreatorType();$("#saveDraftBtn").textContent="Perbarui Draf";$("#cancelEditDraft").hidden=false;
  $("#creatorStatus").textContent="Draf dibuka. Lanjutkan menulis, lalu simpan perubahan atau terbitkan karya.";
  $("#creatorStudio").showCreatorView?.("write");
  requestAnimationFrame(()=>{$("#creatorForm").scrollIntoView({behavior:"smooth",block:"start"});$("#workTitle").focus({preventScroll:true});});return;
 }
 const del=e.target.closest("[data-delete-draft]");if(!del)return;
 const index=Number(del.dataset.deleteDraft),item=drafts[index];drafts.splice(index,1);
 if(item?.cloudId&&session){supabase.from("works").delete().eq("id",item.cloudId).then(({error})=>{if(error)$("#creatorStatus").textContent="Draf lokal dihapus, tetapi data akun gagal dihapus: "+error.message;});}
 if(editingDraftIndex===index){editingDraftIndex=null;$("#creatorForm").reset();$("#saveDraftBtn").textContent="Simpan Draf ke Akun";$("#cancelEditDraft").hidden=true;updateCreatorType();}
 saveDrafts();
});
$("#cancelEditDraft").addEventListener("click",()=>{editingDraftIndex=null;$("#creatorForm").reset();resetComicPages();updateCreatorType();$("#saveDraftBtn").textContent="Simpan Draf ke Akun";$("#cancelEditDraft").hidden=true;$("#creatorStatus").textContent="Pengeditan draf dibatalkan.";});
async function loadCreatorWorks(){
 if(!session)return;
 $("#creatorStatus").textContent="Memuat karya dari akun...";
 const {data,error}=await supabase.from("works").select("id,slug,title,kind,genre,status,synopsis,cover_url,age_rating,updated_at").eq("creator_id",session.user.id).order("updated_at",{ascending:false});
 if(error){$("#creatorStatus").textContent="Belum dapat memuat karya akun: "+error.message;return;}
 const works=data||[];
 const workIds=works.map(w=>w.id);
 let chaptersByWork={},comicPagesByWork={};
 if(workIds.length){const {data:pages,error:pageError}=await supabase.from("comic_pages").select("work_id,page_number,image_url").in("work_id",workIds).order("page_number",{ascending:true});if(pageError){$("#creatorStatus").textContent="Karya dimuat, tetapi halaman komik belum dapat dibaca: "+pageError.message;return;}for(const page of (pages||[])){(comicPagesByWork[page.work_id] ||= []).push(page);}}
 if(workIds.length){
  const {data:chapters,error:chapterError}=await supabase.from("work_chapters").select("work_id,body,title,chapter_number,status,scheduled_at").in("work_id",workIds).order("chapter_number",{ascending:true});
  if(chapterError){$("#creatorStatus").textContent="Karya dimuat, tetapi isi bab belum bisa dibaca: "+chapterError.message;return;}
  for(const chapter of (chapters||[])){(chaptersByWork[chapter.work_id] ||= []).push({title:chapter.title||("Bab "+chapter.chapter_number),body:chapter.body||"",status:chapter.status,scheduled_at:chapter.scheduled_at||null});}
 }
 const cloud=works.map(w=>({cloudId:w.id,slug:w.slug,title:w.title,type:w.kind,typeLabel:w.kind==="novel"?"Novel":w.kind==="comic"?"Komik":"Video",genre:(w.genre||[]).join(", "),synopsis:w.synopsis||"",ageRating:w.age_rating||"general",chapters:chaptersByWork[w.id]||[],comicPages:comicPagesByWork[w.id]||[],body:chaptersByWork[w.id]?.[0]?.body||"",coverUrl:w.cover_url,status:w.status,savedAt:w.updated_at}));
 const localOnly=drafts.filter(d=>!d.cloudId);
 drafts=[...cloud,...localOnly];saveDrafts();
 $("#creatorStatus").textContent=works.length?"Karya akun berhasil dimuat. Draf tersimpan aman di basis data.":"Belum ada karya di akun ini. Mulai karya pertamamu melalui menu Tulis Karya.";
}

$("#addChapterBtn").addEventListener("click",()=>{chapterDrafts=collectChapters();chapterDrafts.push({title:"Bab "+(chapterDrafts.length+1),body:""});renderChapters();});
$("#chapterEditorList").addEventListener("input",updateChapterStats);
$("#chapterEditorList").addEventListener("click",e=>{const btn=e.target.closest("[data-remove-chapter]");if(!btn)return;chapterDrafts=collectChapters();chapterDrafts.splice(Number(btn.dataset.removeChapter),1);if(!chapterDrafts.length)chapterDrafts=[{title:"Bab 1",body:""}];renderChapters();});
async function loadCreatorProfile(){
 if(!session)return;
 const {data,error}=await supabase.from("creator_profiles").select("pen_name,about").eq("user_id",session.user.id).maybeSingle();
 if(error){$("#profileStatus").textContent="Profil belum dapat dimuat: "+error.message;return;}
 $("#penName").value=data?.pen_name||"";
 $("#penAbout").value=data?.about||"";
 const status=$("#profileStatus");
 if(status&&!data?.pen_name)status.textContent="Lengkapi nama pena agar identitasmu tampil pada setiap karya.";
}
$("#saveCreatorProfile").addEventListener("click",async()=>{
 if(!session){openAuth();return;}
 const pen_name=$("#penName").value.trim();
 if(!pen_name){$("#penName").focus();$("#profileStatus").textContent="Isi nama pena terlebih dahulu.";return;}
 const btn=$("#saveCreatorProfile"),about=$("#penAbout").value.trim();
 btn.disabled=true;$("#profileStatus").textContent="Menyimpan profil penulis...";
 try{
  const {data,error}=await supabase.from("creator_profiles").upsert({user_id:session.user.id,pen_name,about},{onConflict:"user_id"}).select("user_id,pen_name,about").single();
  if(error)throw error;
  if(!data?.pen_name)throw new Error("Profil tersimpan tetapi nama pena belum terkonfirmasi.");
  $("#penName").value=data.pen_name;$("#penAbout").value=data.about||"";
  $("#profileStatus").textContent="Profil penulis berhasil disimpan dan siap ditampilkan pada karya terbit.";
  await loadStories();
 }catch(error){
  console.error("VELORA creator profile save:",error);
  $("#profileStatus").textContent="Profil belum berhasil dikonfirmasi: "+(error.message||"Coba lagi.");
 }finally{btn.disabled=false;}
});
renderDrafts();renderChapters();updateCreatorType();

// Creator Studio: ubah ruang kreator menjadi halaman mandiri dengan sub-halaman.
(function setupCreatorStudio(){
 const studio=$("#creatorStudio"), form=$("#creatorForm"), heading=studio.querySelector(".draft-heading"),
       draftList=$("#draftList"), profile=studio.querySelector(".creator-profile-editor"),
       dashboard=$("#creatorDashboard");
 if(!studio||!form||!heading||!draftList||!profile||!dashboard)return;
 const views={dashboard:document.createElement("section"),works:document.createElement("section"),
              write:document.createElement("section"),profile:document.createElement("section"),monetization:document.createElement("section")};
 Object.entries(views).forEach(([key,node])=>{node.className="creator-view";node.dataset.creatorPanel=key;node.hidden=key!=="dashboard";});
 dashboard.appendChild(views.dashboard);
 views.dashboard.innerHTML='<div class="creator-welcome"><span class="eyebrow">RUANG KREATOR VELORA</span><h1>Studio Kreator</h1><p>Pantau karya dan respons pembaca dari satu ruang kerja.</p><button type="button" class="creator-primary" data-go-creator="write">＋ Mulai Karya Baru</button></div><div class="creator-metrics"><article><small>Total karya</small><strong id="studioTotalWorks">0</strong></article><article><small>Draf</small><strong id="studioDraftCount">0</strong></article><article><small>Terbit</small><strong id="studioPublishedCount">0</strong></article><article><small>Pengikut</small><strong id="studioFollowerCount">—</strong></article></div><section class="studio-insights"><div class="studio-insights-head"><div><span class="eyebrow muted">RESPONS PEMBACA</span><h2>Performa karya</h2></div><span id="studioInsightStatus">Memuat data...</span></div><div class="studio-engagement-grid"><article><small>Total suka</small><strong id="studioLikeCount">—</strong></article><article><small>Komentar</small><strong id="studioCommentCount">—</strong></article><article><small>Pembaca tercatat</small><strong id="studioReadCount">—</strong></article></div><section class="creator-achievements"><div class="creator-achievements-head"><div><span class="eyebrow muted">PENCAPAIAN KREATOR</span><h2>Milestone perjalananmu</h2></div><span id="studioAchievementSummary">Menunggu data</span></div><div id="studioAchievementList" class="creator-achievement-list"><p>Memuat pencapaian...</p></div><small class="creator-achievement-note">Pencapaian dihitung dari aktivitas yang tercatat. Ini bukan saldo atau hadiah uang.</small></section><div id="studioTopWorks" class="studio-top-works"><p>Menyiapkan ringkasan karya...</p></div><section class="studio-comments"><div class="studio-comments-head"><div><span class="eyebrow muted">KOMUNITAS</span><h2>Diskusi terbaru</h2></div><span id="studioRecentCommentCount">0 komentar</span></div><div id="studioRecentComments"><p>Memuat komentar...</p></div><div class="studio-activity-head"><h3>Aktivitas lainnya</h3><span id="studioActivityStatus">Memuat...</span></div><div id="studioActivityFeed"><p>Memuat aktivitas...</p></div></section></section><div class="creator-quick"><h2>Akses cepat</h2><button type="button" data-go-creator="works">Kelola karya saya <span>→</span></button><button type="button" data-go-creator="write">Tulis karya baru <span>→</span></button><button type="button" data-go-creator="profile">Atur profil kreator <span>→</span></button></div>';
 const introNodes=[...studio.children].filter(node=>node.matches(".eyebrow, h2, p"));
 const intro=document.createElement("div");
 intro.className="creator-write-intro";
 introNodes.forEach(node=>intro.appendChild(node));
 views.write.appendChild(intro);
 views.write.appendChild(form);
 views.works.append(heading,draftList);
 views.profile.appendChild(profile);
 views.monetization.innerHTML='<div class="creator-welcome"><span class="eyebrow">VELORA CREATOR ECONOMY</span><h1>Monetisasi Kreator</h1><p>Kelola potensi pendapatan novel, komik, dan serial video dari satu tempat.</p><span class="monetization-status">PERSIAPAN — BELUM AKTIF</span></div><div class="creator-metrics monetization-metrics"><article><small>Saldo tersedia</small><strong>—</strong><small>Belum ada data transaksi</small></article><article><small>Saldo tertahan</small><strong>—</strong><small>Menunggu ledger aman</small></article><article><small>Total dibayarkan</small><strong>—</strong><small>Belum ada pencairan</small></article></div><section class="studio-insights monetization-panel"><span class="eyebrow muted">FITUR MONETISASI</span><h2>Semua sumber penghasilan</h2><div class="monetization-feature-list"><article><b>Bab & episode berbayar</b><small>Novel, komik, dan video serial</small><span>Dalam pengembangan</span></article><article><b>Dukungan pembaca</b><small>Tip langsung untuk kreator</small><span>Dalam pengembangan</span></article><article><b>Membership</b><small>Keanggotaan dan benefit kreator</small><span>Dalam pengembangan</span></article><article><b>Iklan & bagi hasil</b><small>Alokasi pendapatan berdasarkan aktivitas valid</small><span>Dalam pengembangan</span></article><article><b>Reward & event</b><small>Program insentif dengan aturan transparan</small><span>Dalam pengembangan</span></article><article><b>Pencairan dana</b><small>Verifikasi identitas, rekening, dan rekonsiliasi</small><span>Belum dibuka</span></article></div><div class="monetization-notice"><b>Keamanan didahulukan</b><p>Menu ini belum menerima pembayaran dan tidak menampilkan saldo palsu. Aktivasi menunggu penguatan privilege database, ledger transaksi, verifikasi pembayaran, serta pengujian pencairan.</p></div></section>';
 studio.append(views.dashboard,views.works,views.write,views.profile,views.monetization);
 async function refreshMetrics(){
  const total=drafts.length;
  $("#studioTotalWorks").textContent=String(total);
  $("#studioDraftCount").textContent=String(drafts.filter(d=>d.status!=="published").length);
  $("#studioPublishedCount").textContent=String(drafts.filter(d=>d.status==="published").length);
  if(!session||!supabase)return;
  $("#studioInsightStatus").textContent="Memuat data akun...";
  const {data:works,error:worksError}=await supabase.from("works").select("id,title,status,updated_at").eq("creator_id",session.user.id).order("updated_at",{ascending:false});
  if(worksError){$("#studioInsightStatus").textContent="Data statistik belum tersedia";$("#studioTopWorks").innerHTML="<p>Belum dapat membaca performa karya: "+esc(worksError.message)+"</p>";return;}
  const rows=works||[],ids=rows.map(w=>w.id);
  const requests=[
   supabase.from("creator_follows").select("*",{count:"exact",head:true}).eq("creator_id",session.user.id),
   ids.length?supabase.from("work_likes").select("*",{count:"exact",head:true}).in("work_id",ids):Promise.resolve({count:0}),
   ids.length?supabase.from("work_comments").select("*",{count:"exact",head:true}).in("work_id",ids).eq("status","visible"):Promise.resolve({count:0}),
   ids.length?supabase.from("reading_progress").select("*",{count:"exact",head:true}).in("work_id",ids):Promise.resolve({count:0})
  ];
  const [followers,likes,comments,reads]=await Promise.all(requests);
  $("#studioFollowerCount").textContent=followers.error?"—":String(followers.count||0);
  $("#studioLikeCount").textContent=likes.error?"—":String(likes.count||0);
  $("#studioCommentCount").textContent=comments.error?"—":String(comments.count||0);
  $("#studioReadCount").textContent=reads.error?"—":String(reads.count||0);
  const achievementHost=$("#studioAchievementList");
  const achievementSummary=$("#studioAchievementSummary");
  const achievementMetrics=[
   {label:"Karya pertama terbit",detail:"Terbitkan karya pertamamu.",value:rows.filter(w=>w.status==="published").length,target:1,icon:"✦"},
   {label:"Mulai dikenal",detail:"Raih 5 pengikut.",value:followers.count||0,target:5,icon:"＋"},
   {label:"Disukai pembaca",detail:"Kumpulkan 10 suka.",value:likes.count||0,target:10,icon:"♥"},
   {label:"Ruang diskusi hidup",detail:"Dapatkan 5 komentar terlihat.",value:comments.count||0,target:5,icon:"▤"},
   {label:"Mulai dibaca",detail:"Capai 10 catatan pembaca.",value:reads.count||0,target:10,icon:"◉"}
  ];
  const unlocked=achievementMetrics.filter(m=>!m.error&&m.value>=m.target).length;
  achievementSummary.textContent=[followers,likes,comments,reads].every(x=>!x.error)?unlocked+" / "+achievementMetrics.length+" tercapai":"Sebagian data belum tersedia";
  achievementHost.innerHTML=achievementMetrics.map(m=>{const done=m.value>=m.target;const pct=Math.min(100,Math.round(m.value/m.target*100));return '<article class="creator-achievement '+(done?"is-unlocked":"")+'"><span class="creator-achievement-icon">'+m.icon+'</span><div class="creator-achievement-copy"><b>'+m.label+'</b><small>'+m.detail+'</small><div class="creator-achievement-track"><span style="width:'+pct+'%"></span></div><small>'+Math.min(m.value,m.target)+' / '+m.target+'</small></div><span class="creator-achievement-state">'+(done?"✓":"")+"</span></article>";}).join("");
  const metricErrors=[followers,likes,comments,reads].filter(x=>x.error);
  $("#studioInsightStatus").textContent=metricErrors.length?"Sebagian data dibatasi kebijakan akses":"Diperbarui dari Supabase";
  $("#studioTopWorks").innerHTML=rows.length?'<div class="studio-work-list-title">Karya terbaru</div>'+rows.slice(0,4).map(w=>'<div class="studio-work-row"><span><b>'+esc(w.title)+'</b><small>'+esc(({draft:"Draf",submitted:"Menunggu tinjauan",published:"Terbit",rejected:"Ditolak",archived:"Diarsipkan"}[w.status]||w.status))+'</small></span><span class="studio-work-date">'+(w.updated_at?new Date(w.updated_at).toLocaleDateString("id-ID"):"—")+'</span></div>').join(""):'<p>Belum ada karya di akunmu. Mulai dengan menerbitkan novel pertamamu.</p>';
  const recentHost=$("#studioRecentComments");
  if(!ids.length){$("#studioRecentCommentCount").textContent="0 komentar";recentHost.innerHTML="<p>Belum ada komentar karena belum ada karya terbit.</p>";}
  else{
   const {data:recent,error:recentError}=await supabase.from("work_comments").select("id,body,created_at,work_id,works(title)").in("work_id",ids).eq("status","visible").order("created_at",{ascending:false}).limit(6);
   if(recentError){$("#studioRecentCommentCount").textContent="—";recentHost.innerHTML="<p>Komentar belum dapat dimuat: "+esc(recentError.message)+"</p>";}
   else{
    const list=recent||[];$("#studioRecentCommentCount").textContent=list.length+" terbaru";
    recentHost.innerHTML=list.length?list.map(c=>'<article class="studio-comment-row"><span class="studio-comment-avatar">V</span><div><b>'+esc(c.works?.title||"Karyamu")+'</b><p>'+esc(c.body)+'</p><small>'+new Date(c.created_at).toLocaleString("id-ID")+'</small></div></article>').join(""):'<p>Belum ada komentar pada karya terbitmu.</p>';
   }
  const activityHost=$("#studioActivityFeed"),activityStatus=$("#studioActivityStatus");
  const activityRequests=ids.length?await Promise.all([
   supabase.from("work_likes").select("created_at,work_id").in("work_id",ids).order("created_at",{ascending:false}).limit(8),
   supabase.from("creator_follows").select("created_at").eq("creator_id",session.user.id).order("created_at",{ascending:false}).limit(8)
  ]):[{data:[],error:null},{data:[],error:null}];
  const [likeEvents,followEvents]=activityRequests;
  if(likeEvents.error||followEvents.error){activityStatus.textContent="Sebagian aktivitas tidak dapat dimuat";activityHost.innerHTML="<p>Periksa kembali izin akses data aktivitas di Supabase.</p>";}
  else{
   const workNames=Object.fromEntries(rows.map(w=>[w.id,w.title]));
   const events=[...(likeEvents.data||[]).map(e=>({type:"like",created_at:e.created_at,title:workNames[e.work_id]||"Karyamu"})),...(followEvents.data||[]).map(e=>({type:"follow",created_at:e.created_at}))].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).slice(0,8);
   activityStatus.textContent=events.length?events.length+" aktivitas":"Belum ada aktivitas";
   activityHost.innerHTML=events.length?events.map(e=>'<article class="studio-activity-row"><span class="studio-activity-icon">'+(e.type==="like"?"♥":"＋")+'</span><div><b>'+(e.type==="like"?"Seseorang menyukai karyamu":"Kamu mendapat pengikut baru")+'</b><p>'+(e.type==="like"?esc(e.title):"Ada pembaca baru yang mengikuti profil kreatormu.")+'</p><small>'+new Date(e.created_at).toLocaleString("id-ID")+"</small></div></article>").join(""):'<p>Aktivitas suka dan pengikut akan muncul di sini.</p>';
  }
  }
 }
 function showView(name){
  if(!views[name])name="dashboard";
  Object.entries(views).forEach(([key,node])=>node.hidden=key!==name);
  studio.querySelectorAll("[data-creator-view]").forEach(btn=>btn.classList.toggle("active",btn.dataset.creatorView===name));
  refreshMetrics();
  if(name==="write")$("#workTitle").focus({preventScroll:true});
  window.scrollTo({top:0,behavior:"instant"});
 }
 studio.addEventListener("click",e=>{
  const nav=e.target.closest("[data-creator-view],[data-go-creator]");
  if(nav){showView(nav.dataset.creatorView||nav.dataset.goCreator);return;}
 });
 $("#creatorBack").addEventListener("click",()=>{
  document.body.classList.remove("creator-mode");
  studio.hidden=true;
  document.querySelector('[data-tab="home"]')?.classList.add("active");
  document.querySelectorAll("[data-tab]:not([data-tab=home])").forEach(b=>b.classList.remove("active"));
  window.scrollTo({top:0,behavior:"smooth"});
 });
 studio.showCreatorView=showView;
 studio.refreshCreatorMetrics=refreshMetrics;
 showView("dashboard");
})();
async function loadNotifications(){
 const status=$("#notificationStatus"),host=$("#notificationList");
 if(!status||!host)return;
 if(!session||!supabase){status.textContent="Masuk ke akun untuk melihat notifikasi.";host.innerHTML='<div class="notification-empty">Notifikasi tersimpan pada akunmu. Masuk untuk melihat aktivitas terbaru.</div>';updateNotificationBadge(0);return;}
 status.textContent="Memuat notifikasi...";
 host.setAttribute("aria-busy","true");
 try{
  const {data,error}=await supabase.from("notifications").select("id,kind,message,created_at,read_at,work_id,works(title)").eq("user_id",session.user.id).order("created_at",{ascending:false}).limit(50);
  if(error)throw error;
  const rows=data||[],unread=rows.filter(n=>!n.read_at).length;
  updateNotificationBadge(unread);
  status.textContent=rows.length?rows.length+" notifikasi terakhir":"Belum ada notifikasi";
  host.innerHTML=rows.length?rows.map(n=>'<article class="notification-item '+(n.read_at?"":"unread")+'" data-notification-id="'+esc(n.id)+'" data-work-id="'+esc(n.work_id||"")+'" role="button" tabindex="0" aria-label="'+esc(n.message)+'"><span class="notification-icon">'+({like:"♥",comment:"▤",follow:"＋"}[n.kind]||"✦")+'</span><div class="notification-copy"><b>'+esc(n.message)+'</b>'+(n.works?.title?'<small>Karya: '+esc(n.works.title)+'</small>':"")+'<time>'+new Date(n.created_at).toLocaleString("id-ID")+"</time></div>"+(n.read_at?"":'<span class="notification-unread-dot" aria-label="Belum dibaca"></span>')+"</article>").join(""):'<div class="notification-empty">Belum ada aktivitas baru. Suka, komentar, dan pengikut baru akan muncul di sini.</div>';
 }catch(error){
  console.error("VELORA notifications:",error);
  status.textContent="Notifikasi belum dapat dimuat.";
  host.innerHTML='<div class="notification-empty">Terjadi kendala saat memuat notifikasi. Periksa koneksi, tabel notifications, dan izin akses akun di Supabase.<br><small>'+esc(error.message||"Kesalahan tidak diketahui")+'</small></div>';
 }finally{host.removeAttribute("aria-busy");}
}
function updateNotificationBadge(count){
 const badge=$("#notificationBadge");if(!badge)return;const n=Number(count)||0;badge.textContent=n>99?"99+":String(n);badge.hidden=n===0;
}
async function refreshNotificationBadge(){
 if(!session||!supabase){updateNotificationBadge(0);return;}
 const {count,error}=await supabase.from("notifications").select("id",{count:"exact",head:true}).eq("user_id",session.user.id).is("read_at",null);
 if(!error)updateNotificationBadge(count||0);
}
async function markAllNotificationsRead(){
 if(!session)return;
 const btn=$("#markAllNotifications");btn.disabled=true;
 const {error}=await supabase.from("notifications").update({read_at:new Date().toISOString()}).eq("user_id",session.user.id).is("read_at",null);
 if(error)$("#notificationStatus").textContent="Gagal memperbarui notifikasi: "+error.message;
 else await loadNotifications();
 btn.disabled=false;
}
$("#notificationBtn").addEventListener("click",async()=>{
 if(!session){openAuth();return;}
 document.querySelectorAll("[data-tab]").forEach(item=>item.classList.remove("active"));
 openStandalonePage("notifications","Notifikasi");$("#notifications").hidden=false;await loadNotifications();
});
$("#markAllNotifications").addEventListener("click",markAllNotificationsRead);
async function activateNotification(item){
 if(!item||!session||!supabase)return;
 const workId=item.dataset.workId;
 if(item.classList.contains("unread")){
  const {error}=await supabase.from("notifications").update({read_at:new Date().toISOString()}).eq("id",item.dataset.notificationId).eq("user_id",session.user.id).is("read_at",null);
  if(error){$("#notificationStatus").textContent="Status notifikasi gagal diperbarui: "+error.message;return;}
  await loadNotifications();await refreshNotificationBadge();
 }
 if(workId){
  let story=stories.find(work=>String(work.id)===String(workId));
  if(!story){await loadStories();story=stories.find(work=>String(work.id)===String(workId));}
  if(story)showDetail(story);
  else $("#notificationStatus").textContent="Notifikasi sudah dibaca. Karya terkait mungkin sudah tidak tersedia.";
 }
}
$("#notificationList").addEventListener("click",event=>activateNotification(event.target.closest("[data-notification-id]")));
$("#notificationList").addEventListener("keydown",event=>{
 if((event.key==="Enter"||event.key===" ")&&event.target.matches("[data-notification-id]")){event.preventDefault();activateNotification(event.target);}
});
async function loadReleaseCalendar(){
 const status=$("#releaseCalendarStatus"),host=$("#releaseCalendarList");if(!status||!host)return;
 status.textContent="Memuat jadwal terbit...";
 const {data,error}=await supabase.rpc("velora_public_release_calendar");
 if(error){status.textContent="Kalender belum tersedia. Jalankan pembaruan database VELORA terlebih dahulu.";host.innerHTML='<div class="community-empty">'+esc(error.message)+'</div>';return;}
 const rows=(data||[]).filter(row=>row.chapter_id&&row.work_title);
 status.textContent=rows.length?rows.length+" bab terjadwal":"Belum ada jadwal terbit mendatang.";
 host.innerHTML=rows.length?rows.map(row=>'<article class="release-calendar-card"><div class="release-date"><b>'+new Date(row.scheduled_at).toLocaleDateString("id-ID",{day:"2-digit"})+'</b><span>'+new Date(row.scheduled_at).toLocaleDateString("id-ID",{month:"short",year:"numeric"})+'</span></div><div class="release-calendar-copy"><b>'+esc(row.work_title)+'</b><span>'+esc(row.chapter_title||("Bab "+row.chapter_number))+' · '+(row.work_kind==="comic"?"Komik":"Novel")+'</span><small>'+new Date(row.scheduled_at).toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit"})+' WIB</small></div><span class="release-scheduled-tag">Terjadwal</span></article>').join(""):'<div class="community-empty">Belum ada jadwal terbit. Kreator dapat mengatur jadwal melalui Creator Studio.</div>';
}
function isVeloraAdmin(){return session?.user?.app_metadata?.role==="admin" && !!session?.user?.id;}
function resetEventAdminForm(){
 const form=$("#eventAdminForm");if(!form)return;
 form.reset();delete form.dataset.currentStatus;$("#eventAdminId").value="";$("#eventAdminSave").textContent="Simpan sebagai draf";$("#eventAdminPublish").textContent="Terbitkan event";
}
function toLocalDateTimeValue(value){
 if(!value)return "";
 const date=new Date(value);
 return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
}
function fillEventAdminForm(item){
 $("#eventAdminId").value=item.id;$("#eventAdminForm").dataset.currentStatus=item.status||"draft";$("#eventAdminTitle").value=item.title||"";$("#eventAdminType").value=item.event_type||"Komunitas";$("#eventAdminDescription").value=item.description||"";
 $("#eventAdminStarts").value=item.starts_at?toLocalDateTimeValue(item.starts_at):"";
 $("#eventAdminEnds").value=item.ends_at?toLocalDateTimeValue(item.ends_at):"";
 $("#eventAdminRegistration").checked=!!item.registration_enabled;$("#eventAdminCapacity").value=item.participant_limit||"";
 $("#eventAdminSave").textContent=item.status==="published"?"Simpan perubahan":"Perbarui draf";$("#eventAdminPublish").textContent="Simpan & terbitkan";
 $("#eventAdminStatus").textContent="Mengedit: "+item.title;
 $("#eventAdminForm").scrollIntoView({behavior:"smooth",block:"start"});
}
async function loadVeloraEvents(){
 const status=$("#eventsStatus"),host=$("#eventsList");if(!status||!host)return;
 const admin=isVeloraAdmin(),panel=$("#eventAdminPanel");
 if(panel)panel.hidden=!admin;
 status.textContent="Memuat event VELORA...";
 let query=supabase.from("velora_events").select("id,title,description,event_type,starts_at,ends_at,registration_enabled,participant_limit,status").order("starts_at",{ascending:true}).limit(100);
 /* RLS exposes published events and registered event history. */
 const {data,error}=await query;
 if(error){status.textContent="Daftar event belum tersedia: "+error.message;host.innerHTML='<div class="community-empty">'+esc(error.message)+'</div>';return;}
 const rows=data||[];let registered=new Set(),participantCounts={};
 const publicRows=rows.filter(row=>row.status==="published");
 if(session&&rows.length){const result=await supabase.from("velora_event_registrations").select("event_id,participant_number,attendance_status,created_at,checked_in_at,completed_at,points_awarded,award_label,certificate_url").eq("user_id",session.user.id).in("event_id",rows.map(row=>row.id));if(!result.error){const mine=result.data||[];registered=new Set(mine.map(row=>row.event_id));const mineHost=$("#myEventRegistrations");if(mineHost){const byId=Object.fromEntries(mine.map(row=>[row.event_id,row]));const mineEvents=rows.filter(row=>byId[row.id]);mineHost.innerHTML=mineEvents.length?mineEvents.map(row=>{const reg=byId[row.id],state=({registered:"Terdaftar",attended:"Hadir",completed:"Selesai",absent:"Tidak hadir"})[reg.attendance_status]||"Terdaftar";return '<article class="my-event-item"><div><b>'+esc(row.title)+'</b><small>'+new Date(row.starts_at).toLocaleDateString("id-ID",{day:"2-digit",month:"long",year:"numeric"})+' · '+new Date(row.starts_at).toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit"})+' WIB</small><span>Status: '+state+'</span></div><strong>Peserta #'+Number(reg.participant_number||0).toLocaleString("id-ID")+'</strong>'+(reg.award_label?'<small>'+esc(reg.award_label)+'</small>':"")+(reg.certificate_url?'<a href="'+esc(reg.certificate_url)+'" target="_blank" rel="noopener">Lihat sertifikat</a>':"")+(reg.points_awarded?'<small>+ '+Number(reg.points_awarded).toLocaleString("id-ID")+' poin</small>':"")+'<button type="button" class="my-event-calendar" data-event-calendar data-event-title="'+esc(row.title)+'" data-event-description="'+esc(row.description||"Event VELORA")+'" data-event-start="'+esc(row.starts_at)+'" data-event-end="'+esc(row.ends_at)+'">＋ Tambahkan ke kalender</button></article>';}).join(""):'<p class="my-events-empty">Kamu belum mendaftar event. Setelah mendaftar, event akan muncul di sini.</p>';}}
 if(admin&&rows.length){const counts=await Promise.all(rows.map(async row=>{const result=await supabase.from("velora_event_registrations").select("event_id",{count:"exact",head:true}).eq("event_id",row.id);return [row.id,result.count||0,result.error];}));for(const [id,count,error] of counts){participantCounts[id]=count;if(error)console.warn("VELORA participant count:",error.message);}}
 status.textContent=rows.length?rows.length+" event":"Belum ada event aktif.";
 host.innerHTML=rows.length?rows.map(item=>{
  const ended=new Date(item.ends_at)<new Date(),started=new Date(item.starts_at)<=new Date(),joined=registered.has(item.id);
  const participantPanel=admin?'<section class="event-participant-panel"><button type="button" class="event-participant-toggle" data-event-participants="'+esc(item.id)+'" aria-expanded="false">Peserta · '+Number(participantCounts[item.id]||0).toLocaleString("id-ID")+' peserta <span>＋</span></button><div class="event-participant-list" data-participant-list="'+esc(item.id)+'" hidden><div class="event-participant-tools"><input type="search" data-participant-search="'+esc(item.id)+'" placeholder="Cari nama atau username..." aria-label="Cari peserta"><select data-participant-sort="'+esc(item.id)+'" aria-label="Urutkan peserta"><option value="newest">Terbaru</option><option value="oldest">Terlama</option><option value="az">Nama A–Z</option><option value="za">Nama Z–A</option></select><button type="button" data-participant-export="'+esc(item.id)+'">Ekspor CSV</button></div><div class="event-participant-results" data-participant-results="'+esc(item.id)+'"><p>Memuat peserta saat panel dibuka.</p></div><div class="event-participant-pagination" data-participant-pagination="'+esc(item.id)+'"></div></div></section>':'';
  const adminActions=admin?'<div class="event-admin-row"><span class="event-admin-status">'+esc(item.status==="published"?"Terbit":item.status==="ended"?"Berakhir":"Draf")+'</span><button type="button" data-event-edit="'+esc(item.id)+'">Edit</button>'+(item.status==="published"?'<button type="button" data-event-end="'+esc(item.id)+'">Akhiri</button>':'')+'</div>':'';
  const publicAction=item.status!=="published"?'':ended?'<span class="release-scheduled-tag">Berakhir</span>':item.registration_enabled?(joined?'<button type="button" data-event-cancel="'+esc(item.id)+'">Batalkan pendaftaran</button>':'<button type="button" data-event-register="'+esc(item.id)+'">'+(session?"Daftar":"Masuk untuk daftar")+'</button>'):'<span class="release-scheduled-tag">'+(started?"Sedang berlangsung":"Akan datang")+'</span>';
   const eventDate=new Date(item.starts_at),eventEnd=new Date(item.ends_at);
   const capacityLabel=item.participant_limit?" · Kuota "+Number(item.participant_limit).toLocaleString("id-ID")+" peserta":"";
   const eventStartDateLabel=eventDate.toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"});
   const eventEndDateLabel=eventEnd.toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"});
   const eventStartTime=eventDate.toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit",hour12:false});
   const eventEndTime=eventEnd.toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit",hour12:false});
   const eventStartDateShort=eventDate.toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"});
   const eventEndDateShort=eventEnd.toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"});
   return '<article class="velora-event-card"><div class="velora-event-schedule" aria-label="Jadwal event"><div class="velora-event-schedule-item"><span>MULAI</span><b>'+eventStartDateShort+'</b><strong>'+eventStartTime+'</strong><small>WIB</small></div><div class="velora-event-schedule-item"><span>BERAKHIR</span><b>'+eventEndDateShort+'</b><strong>'+eventEndTime+'</strong><small>WIB</small></div></div><div class="velora-event-copy"><span class="velora-event-type">'+esc(item.event_type||"EVENT VELORA")+'</span><b>'+esc(item.title)+'</b><p>'+esc(item.description||"Informasi acara VELORA.")+'</p></div><div class="velora-event-action">'+publicAction+'</div>'+adminActions+participantPanel+'</article>';
 }).join(""):'<div class="community-empty">Belum ada event yang diumumkan. Ikuti halaman ini untuk melihat kompetisi dan program VELORA.</div>';
 if(admin){const drafts=rows.filter(item=>item.status!=="published");$("#eventAdminDrafts").innerHTML=drafts.length?'<h4>Draf & event berakhir</h4>'+drafts.map(item=>'<button type="button" class="event-admin-draft" data-event-edit="'+esc(item.id)+'">'+esc(item.title)+' · '+esc(item.status)+'</button>').join(""):"";}
}
async function saveVeloraEvent(statusValue){
 if(!isVeloraAdmin()){openAuth();return;}
 const title=$("#eventAdminTitle").value.trim(),starts=$("#eventAdminStarts").value,ends=$("#eventAdminEnds").value;
 const startDate=new Date(starts),endDate=new Date(ends);
 if(title.length<3){$("#eventAdminStatus").textContent="Nama event minimal 3 karakter.";return;}
 if(!starts||!ends||!Number.isFinite(startDate.getTime())||!Number.isFinite(endDate.getTime())||endDate<=startDate){$("#eventAdminStatus").textContent="Periksa tanggal dan jam. Waktu selesai harus setelah waktu mulai.";return;}
 const payload={title,description:$("#eventAdminDescription").value.trim(),event_type:$("#eventAdminType").value,starts_at:startDate.toISOString(),ends_at:endDate.toISOString(),registration_enabled:$("#eventAdminRegistration").checked,participant_limit:$("#eventAdminCapacity").value?Number($("#eventAdminCapacity").value):null,status:statusValue,updated_at:new Date().toISOString()};
 const id=$("#eventAdminId").value,button=statusValue==="published"?$("#eventAdminPublish"):$("#eventAdminSave");
 button.disabled=true;$("#eventAdminStatus").textContent="Menyimpan event...";
 const result=id?await supabase.from("velora_events").update(payload).eq("id",id).select("id").single():await supabase.from("velora_events").insert(payload).select("id").single();
 button.disabled=false;
 if(result.error){$("#eventAdminStatus").textContent="Gagal menyimpan: "+result.error.message;return;}
 $("#eventAdminStatus").textContent=statusValue==="published"?"Event berhasil diterbitkan.":"Draf event berhasil disimpan.";
 resetEventAdminForm();await loadVeloraEvents();
}
$("#eventAdminForm")?.addEventListener("submit",event=>{event.preventDefault();saveVeloraEvent(event.currentTarget.dataset.currentStatus==="published"?"published":"draft");});
$("#eventAdminPublish")?.addEventListener("click",()=>saveVeloraEvent("published"));
$("#eventAdminReset")?.addEventListener("click",resetEventAdminForm);
const participantPageState={};
async function loadEventParticipantPage(eventId,page=0,searchText="",sort="newest"){
 const host=$("#eventsList").querySelector('[data-participant-results="'+eventId+'"]'),pager=$("#eventsList").querySelector('[data-participant-pagination="'+eventId+'"]');if(!host||!pager)return;
 const size=25;host.innerHTML="<p>Memuat peserta...</p>";pager.innerHTML="";
 let query=supabase.from("velora_event_registrations").select("user_id,created_at,participant_number,attendance_status,checked_in_at,completed_at,points_awarded,award_label,certificate_url",{count:"exact"}).eq("event_id",eventId);
 const term=searchText.trim();
 if(term){const safe=term.replace(/[,%()]/g," ").trim();if(safe){const pr=await supabase.from("profiles").select("id").or("display_name.ilike.%"+safe+"%,username.ilike.%"+safe+"%").limit(1000);if(pr.error){host.innerHTML='<p>Pencarian gagal: '+esc(pr.error.message)+'</p>';return;}const ids=(pr.data||[]).map(x=>x.id);if(!ids.length){host.innerHTML="<p>Peserta tidak ditemukan.</p>";return;}query=query.in("user_id",ids);}}
 if(sort==="oldest")query=query.order("created_at",{ascending:true});else if(sort==="newest")query=query.order("created_at",{ascending:false});
 const {data,error,count}=await query.range(page*size,(page+1)*size-1);if(error){host.innerHTML='<p>Daftar peserta gagal dimuat: '+esc(error.message)+'</p>';return;}
 const rows=data||[],ids=rows.map(x=>x.user_id).filter(Boolean);let profiles={};
 if(ids.length){const pr=await supabase.from("profiles").select("id,display_name,username,avatar_url").in("id",ids);if(!pr.error)for(const p of pr.data||[])profiles[p.id]=p;}
 if(sort==="az"||sort==="za")rows.sort((a,b)=>(profiles[a.user_id]?.display_name||"").localeCompare(profiles[b.user_id]?.display_name||"","id")*(sort==="az"?1:-1));
 host.innerHTML=rows.length?rows.map(row=>{const p=profiles[row.user_id]||{},name=p.display_name||"Peserta VELORA";return '<article class="event-participant-item"><div class="event-participant-avatar">'+(p.avatar_url?'<img src="'+esc(p.avatar_url)+'" alt="">':'<span>'+esc(name.trim().charAt(0).toUpperCase()||"V")+'</span>')+'</div><div class="event-participant-info"><b>'+esc(name)+'</b><small>'+(p.username?'@'+esc(p.username):"Anggota VELORA")+'</small><small>Daftar: '+(row.created_at?(()=>{const d=new Date(row.created_at);const date=[String(d.getDate()).padStart(2,"0"),String(d.getMonth()+1).padStart(2,"0"),d.getFullYear()].join("/");const time=[String(d.getHours()).padStart(2,"0"),String(d.getMinutes()).padStart(2,"0"),String(d.getSeconds()).padStart(2,"0")].join(".");return date+", "+time;})():"—")+'</small></div><button type="button" data-participant-remove="'+esc(eventId)+'" data-participant-user="'+esc(row.user_id)+'">Hapus</button><small class="event-participant-number">Peserta #'+Number(row.participant_number||0).toLocaleString("id-ID")+' · '+esc(({registered:"Terdaftar",attended:"Hadir",completed:"Selesai",absent:"Tidak hadir"})[row.attendance_status]||"Terdaftar")+'</small><select aria-label="Status peserta" data-participant-status-event="'+esc(eventId)+'" data-participant-status-user="'+esc(row.user_id)+'"><option value="registered" '+(row.attendance_status==="registered"?"selected":"")+' >Terdaftar</option><option value="attended" '+(row.attendance_status==="attended"?"selected":"")+' >Hadir</option><option value="completed" '+(row.attendance_status==="completed"?"selected":"")+' >Selesai</option><option value="absent" '+(row.attendance_status==="absent"?"selected":"")+' >Tidak hadir</option></select><input type="number" min="0" step="1" value="'+Number(row.points_awarded||0)+'" placeholder="Poin" aria-label="Poin peserta" data-award-points="'+esc(eventId)+'" data-award-user="'+esc(row.user_id)+'"><input type="text" maxlength="100" value="'+esc(row.award_label||"")+'" placeholder="Apresiasi / predikat" aria-label="Apresiasi peserta" data-award-label="'+esc(eventId)+'" data-award-label-user="'+esc(row.user_id)+'"><input type="url" maxlength="500" value="'+esc(row.certificate_url||"")+'" placeholder="URL sertifikat (opsional)" aria-label="URL sertifikat" data-award-certificate="'+esc(eventId)+'" data-award-certificate-user="'+esc(row.user_id)+'"><button type="button" data-award-save="'+esc(eventId)+'" data-award-save-user="'+esc(row.user_id)+'">Simpan apresiasi</button></article>';}).join(""):"<p>Belum ada peserta yang cocok.</p>";
 const total=count||0,pages=Math.ceil(total/size);pager.innerHTML='<span>Halaman '+(page+1)+' dari '+Math.max(1,pages)+' · '+total.toLocaleString("id-ID")+' peserta</span><div><button type="button" data-participant-page="'+esc(eventId)+'" data-page="'+Math.max(0,page-1)+'" '+(page===0?"disabled":"")+'>Sebelumnya</button><button type="button" data-participant-page="'+esc(eventId)+'" data-page="'+(page+1)+'" '+(page+1>=pages?"disabled":"")+'>Berikutnya</button></div>';
 participantPageState[eventId]={page,searchText,sort};
}
async function exportEventParticipants(eventId){
 const status=$("#eventsStatus");status.textContent="Menyiapkan ekspor peserta...";let rows=[],from=0,more=true;
 while(more){const r=await supabase.from("velora_event_registrations").select("user_id,created_at,participant_number,attendance_status,points_awarded,award_label").eq("event_id",eventId).order("created_at",{ascending:true}).range(from,from+999);if(r.error){status.textContent="Ekspor gagal: "+r.error.message;return;}const batch=r.data||[];rows.push(...batch);more=batch.length===1000;from+=1000;}
 const ids=[...new Set(rows.map(x=>x.user_id))],profiles={};for(let i=0;i<ids.length;i+=500){const r=await supabase.from("profiles").select("id,display_name,username").in("id",ids.slice(i,i+500));if(!r.error)for(const p of r.data||[])profiles[p.id]=p;}
 const csv=[["Nomor Peserta","Nama","Username","User ID","Tanggal Daftar","Status","Poin","Apresiasi"],...rows.map(r=>{const p=profiles[r.user_id]||{};return[r.participant_number||"",p.display_name||"Peserta VELORA",p.username||"",r.user_id,r.created_at||"",r.attendance_status||"registered",r.points_awarded||0,r.award_label||""];})].map(line=>line.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\r\n");
 const blob=new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8;"}),url=URL.createObjectURL(blob),link=document.createElement("a");link.href=url;link.download="velora-peserta-"+eventId+".csv";link.click();URL.revokeObjectURL(url);status.textContent=rows.length.toLocaleString("id-ID")+" peserta berhasil diekspor.";
}
$("#eventsList").addEventListener("input",event=>{const input=event.target.closest("[data-participant-search]");if(!input)return;const id=input.dataset.participantSearch;clearTimeout(participantPageState[id]?.timer);participantPageState[id]={...(participantPageState[id]||{}),timer:setTimeout(()=>loadEventParticipantPage(id,0,input.value,$("#eventsList").querySelector('[data-participant-sort="'+id+'"]')?.value||"newest"),300)};});
$("#eventsList").addEventListener("change",event=>{const select=event.target.closest("[data-participant-sort]");if(select){const id=select.dataset.participantSort;loadEventParticipantPage(id,0,$("#eventsList").querySelector('[data-participant-search="'+id+'"]')?.value||"",select.value);}});
$("#eventsList").addEventListener("change",async event=>{const select=event.target.closest("[data-participant-status-event]");if(!select)return;if(!isVeloraAdmin()){select.value="registered";return;}const statusValue=select.value;select.disabled=true;const patch={attendance_status:statusValue,checked_in_at:statusValue==="attended"||statusValue==="completed"?new Date().toISOString():null,completed_at:statusValue==="completed"?new Date().toISOString():null};const {error}=await supabase.from("velora_event_registrations").update(patch).eq("event_id",select.dataset.participantStatusEvent).eq("user_id",select.dataset.participantStatusUser);select.disabled=false;if(error){$("#eventsStatus").textContent="Status peserta gagal diperbarui: "+error.message;return;}const state=participantPageState[select.dataset.participantStatusEvent]||{};await loadEventParticipantPage(select.dataset.participantStatusEvent,state.page||0,state.searchText||"",state.sort||"newest");});
$("#eventsList").addEventListener("click",async event=>{
 const toggle=event.target.closest("[data-event-participants]");if(toggle){if(!isVeloraAdmin())return;const id=toggle.dataset.eventParticipants,panel=$("#eventsList").querySelector('[data-participant-list="'+id+'"]');if(panel){const opening=panel.hidden;panel.hidden=!opening;toggle.setAttribute("aria-expanded",String(opening));toggle.querySelector("span").textContent=opening?"−":"＋";if(opening)loadEventParticipantPage(id,0,"","newest");}return;}
 const page=event.target.closest("[data-participant-page]");if(page){const id=page.dataset.participantPage,state=participantPageState[id]||{};loadEventParticipantPage(id,Number(page.dataset.page),$("#eventsList").querySelector('[data-participant-search="'+id+'"]')?.value||"",state.sort||"newest");return;}
 const exp=event.target.closest("[data-participant-export]");if(exp){if(!isVeloraAdmin())return;exportEventParticipants(exp.dataset.participantExport);return;}
 const awardSave=event.target.closest("[data-award-save]");if(awardSave){if(!isVeloraAdmin())return;const id=awardSave.dataset.awardSave,user=awardSave.dataset.awardSaveUser,root=awardSave.closest(".event-participant-item"),points=Number(root.querySelector("[data-award-points]").value||0),label=root.querySelector("[data-award-label]").value.trim(),certificate=root.querySelector("[data-award-certificate]").value.trim();if(!Number.isInteger(points)||points<0){$("#eventsStatus").textContent="Poin harus berupa bilangan bulat nol atau lebih.";return;}if(certificate&&!/^https:\/\//i.test(certificate)){$("#eventsStatus").textContent="URL sertifikat harus menggunakan HTTPS.";return;}awardSave.disabled=true;const {error}=await supabase.from("velora_event_registrations").update({points_awarded:points,award_label:label||null,certificate_url:certificate||null}).eq("event_id",id).eq("user_id",user);awardSave.disabled=false;if(error){$("#eventsStatus").textContent="Apresiasi gagal disimpan: "+error.message;return;}$("#eventsStatus").textContent="Apresiasi peserta berhasil disimpan.";const state=participantPageState[id]||{};await loadEventParticipantPage(id,state.page||0,state.searchText||"",state.sort||"newest");return;}\n const remove=event.target.closest("[data-participant-remove]");if(remove){if(!isVeloraAdmin())return;if(!confirm("Hapus pendaftaran peserta ini dari event?"))return;remove.disabled=true;const r=await supabase.from("velora_event_registrations").delete().eq("event_id",remove.dataset.participantRemove).eq("user_id",remove.dataset.participantUser);if(r.error){$("#eventsStatus").textContent="Gagal menghapus peserta: "+r.error.message;remove.disabled=false;return;}await loadVeloraEvents();return;}
 const edit=event.target.closest("[data-event-edit]");
 if(edit){if(!isVeloraAdmin())return;const {data,error}=await supabase.from("velora_events").select("id,title,description,event_type,starts_at,ends_at,registration_enabled,status").eq("id",edit.dataset.eventEdit).single();if(error){$("#eventsStatus").textContent="Gagal membuka event: "+error.message;return;}fillEventAdminForm(data);return;}
 const end=event.target.closest("[data-event-end]");
 if(end){if(!isVeloraAdmin())return;end.disabled=true;const {error}=await supabase.from("velora_events").update({status:"ended",updated_at:new Date().toISOString()}).eq("id",end.dataset.eventEnd);if(error){$("#eventsStatus").textContent="Gagal mengakhiri event: "+error.message;end.disabled=false;return;}await loadVeloraEvents();return;}
 const cancel=event.target.closest("[data-event-cancel]");
 if(cancel){if(!session)return;cancel.disabled=true;const {error}=await supabase.from("velora_event_registrations").delete().eq("event_id",cancel.dataset.eventCancel).eq("user_id",session.user.id);if(error){$("#eventsStatus").textContent="Pembatalan gagal: "+error.message;cancel.disabled=false;return;}await loadVeloraEvents();return;}
 const button=event.target.closest("[data-event-register]");if(!button)return;
 if(!session){openAuth();return;}button.disabled=true;
 const {error}=await supabase.from("velora_event_registrations").insert({event_id:button.dataset.eventRegister,user_id:session.user.id});
 if(error){$("#eventsStatus").textContent=error.code==="23505"?"Kamu sudah terdaftar pada event ini.":"Pendaftaran gagal: "+error.message;button.disabled=false;return;}
 await loadVeloraEvents();
});

document.addEventListener("click",event=>{
 const button=event.target.closest("[data-event-calendar]");if(!button)return;
 const toIcsDate=value=>new Date(value).toISOString().replace(/[-:]/g,"").replace(/\\.\\d{3}/,"");
 const icsText=value=>String(value||"").replace(/\\\\/g,"\\\\\\\\").replace(/\\n/g,"\\\\n").replace(/,/g,"\\\\,").replace(/;/g,"\\\\;");
 const uid="velora-"+toIcsDate(button.dataset.eventStart)+"-"+Math.random().toString(36).slice(2)+"@velora";
 const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//VELORA//Event Calendar//ID","CALSCALE:GREGORIAN","BEGIN:VEVENT","UID:"+uid,"DTSTAMP:"+toIcsDate(new Date().toISOString()),"DTSTART:"+toIcsDate(button.dataset.eventStart),"DTEND:"+toIcsDate(button.dataset.eventEnd),"SUMMARY:"+icsText(button.dataset.eventTitle),"DESCRIPTION:"+icsText(button.dataset.eventDescription),"END:VEVENT","END:VCALENDAR"];
 const blob=new Blob([lines.join("\\r\\n")],{type:"text/calendar;charset=utf-8"}),url=URL.createObjectURL(blob),link=document.createElement("a");
 link.href=url;link.download="velora-event-"+String(button.dataset.eventTitle||"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")+".ics";document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
});

let veloraUniverseWorks=[];
async function loadUniversePage(){
 const status=$("#universeStatus"),host=$("#universeList");if(!status||!host)return;
 status.textContent="Memuat semesta cerita...";
 const {data,error}=await supabase.from("velora_universes").select("id,title,slug,description,creator_id,created_at,velora_universe_works(reading_order,works(id,title,kind,genre,cover_url,status))").eq("status","published").order("created_at",{ascending:false}).limit(60);
 if(error){status.textContent="Universe belum tersedia. Jalankan pembaruan database VELORA terlebih dahulu.";host.innerHTML='<div class="community-empty">'+esc(error.message)+'</div>';return;}
 let mine=[];
 if(session){const result=await supabase.from("works").select("id,title,kind,genre,cover_url").eq("creator_id",session.user.id).eq("status","published").order("title");if(!result.error)mine=result.data||[];}
 veloraUniverseWorks=data||[];
 status.textContent=veloraUniverseWorks.length?veloraUniverseWorks.length+" semesta cerita":"Belum ada semesta cerita yang diterbitkan.";
 host.innerHTML=veloraUniverseWorks.length?veloraUniverseWorks.map(universe=>{
 const works=(universe.velora_universe_works||[]).filter(link=>link.works?.status==="published").sort((a,b)=>a.reading_order-b.reading_order);
 const owner=session?.user?.id===universe.creator_id;
 return '<article class="universe-card"><div class="universe-card-top"><span class="universe-emblem">V.</span><div><span class="eyebrow muted">VELORA UNIVERSE</span><h3>'+esc(universe.title)+'</h3><p>'+esc(universe.description||"Sebuah semesta cerita VELORA.")+'</p></div></div><div class="universe-work-list">'+(works.length?works.map((link,index)=>'<button type="button" class="universe-work-item" data-universe-work="'+esc(link.works.id)+'"><span class="universe-order">'+(index+1)+'</span><span><b>'+esc(link.works.title)+'</b><small>'+(link.works.kind==="comic"?"Komik":"Novel")+' · '+esc(Array.isArray(link.works.genre)?link.works.genre.join(", "):"")+'</small></span><span class="universe-arrow">›</span></button>').join(""):'<p class="universe-empty">Belum ada karya yang ditambahkan.</p>')+'</div>'+(owner&&mine.length?'<div class="universe-add-work"><select aria-label="Pilih karya untuk ditambahkan" data-universe-select="'+esc(universe.id)+'"><option value="">Pilih karya terbit milikmu</option>'+mine.map(work=>'<option value="'+esc(work.id)+'">'+esc(work.title)+'</option>').join("")+'</select><button type="button" data-universe-add="'+esc(universe.id)+'">Tambahkan</button></div>':'')+'</article>';
 }).join(""):'<div class="community-empty">Belum ada Universe yang diterbitkan. Kreator dapat membangun semesta cerita pertamanya di sini.</div>';
 $("#universeCreatePanel").hidden=!session;
}
async function createVeloraUniverse(event){
 event.preventDefault();if(!session){openAuth();return;}
 const title=$("#universeTitle").value.trim(),description=$("#universeDescription").value.trim();
 if(title.length<3){$("#universeFormStatus").textContent="Nama Universe minimal 3 karakter.";return;}
 const button=$("#universeCreateButton");button.disabled=true;
 const {error}=await supabase.from("velora_universes").insert({creator_id:session.user.id,title,slug:slugify(title)+"-"+Date.now(),description,status:"published"});
 if(error){$("#universeFormStatus").textContent="Universe gagal dibuat: "+error.message;button.disabled=false;return;}
 $("#universeFormStatus").textContent="Universe berhasil diterbitkan. Tambahkan karya terbit milikmu dari daftar semesta.";
 $("#universeCreateForm").reset();button.disabled=false;await loadUniversePage();
}
$("#universeCreateForm").addEventListener("submit",createVeloraUniverse);
$("#universeList").addEventListener("click",async event=>{
 const workButton=event.target.closest("[data-universe-work]");
 if(workButton){let story=stories.find(item=>String(item.id)===String(workButton.dataset.universeWork));if(!story){await loadStories();story=stories.find(item=>String(item.id)===String(workButton.dataset.universeWork));}if(story)showDetail(story);return;}
 const addButton=event.target.closest("[data-universe-add]");if(!addButton)return;
 if(!session){openAuth();return;}
 const universeId=addButton.dataset.universeAdd,select=$("#universeList").querySelector('[data-universe-select="'+universeId+'"]'),workId=select?.value;
 if(!workId){$("#universeStatus").textContent="Pilih karya terlebih dahulu.";return;}
 addButton.disabled=true;
 const current=veloraUniverseWorks.find(item=>item.id===universeId);
 const order=(current?.velora_universe_works||[]).length+1;
 const {error}=await supabase.from("velora_universe_works").insert({universe_id:universeId,work_id:workId,reading_order:order});
 if(error){$("#universeStatus").textContent="Karya belum dapat ditambahkan: "+error.message;addButton.disabled=false;return;}
 await loadUniversePage();
});
async function loadCommunityFeed(){
 const host=$("#communityFeed"),status=$("#communityStatus");
 if(!supabase){status.textContent="Layanan komunitas belum terhubung.";host.innerHTML="";return;}
 status.textContent="Memuat diskusi terbaru...";
 const {data,error}=await supabase.from("work_comments").select("id,body,created_at,work_id,works(title,kind,status)").eq("status","visible").order("created_at",{ascending:false}).limit(30);
 if(error){status.textContent="Diskusi belum dapat dimuat: "+error.message;host.innerHTML="";return;}
 const rows=(data||[]).filter(row=>row.works?.status==="published");
 status.textContent=rows.length?rows.length+" percakapan terbaru":"Belum ada diskusi terbaru.";
 host.innerHTML=rows.length?rows.map(row=>'<article class="community-comment-card"><div class="community-comment-top"><span class="community-avatar">V</span><div><b>Pembaca VELORA</b><small>'+new Date(row.created_at).toLocaleString("id-ID")+'</small></div><span class="community-kind">'+(row.works.kind==="comic"?"Komik":"Novel")+'</span></div><p>'+esc(row.body)+'</p><button type="button" class="community-work-link" data-community-work="'+esc(row.work_id)+'">Diskusi pada: '+esc(row.works.title)+' <span>›</span></button></article>').join(""):'<div class="community-empty">Belum ada percakapan. Baca karya dan mulai diskusi bersama komunitas VELORA.</div>';
}
$("#communityFeed").addEventListener("click",async event=>{
 const button=event.target.closest("[data-community-work]");if(!button)return;
 let story=stories.find(item=>String(item.id)===String(button.dataset.communityWork));
 if(!story){await loadStories();story=stories.find(item=>String(item.id)===String(button.dataset.communityWork));}
 if(story)showDetail(story);
});
$("#openCreatorMilestones").addEventListener("click",()=>{
 document.querySelector('[data-tab="creator"]')?.click();
});
function openStandalonePage(page,title){
 document.body.classList.remove("creator-mode");
 document.body.classList.add("standalone-mode");
 document.body.dataset.page=page;
 $("#pageTopline").hidden=false;
 $("#pageTitle").textContent=title;
 $("#creatorStudio").hidden=true;$("#userProfile").hidden=true;$("#library").hidden=true;$("#detail").hidden=true;$("#notifications").hidden=true;$("#publicCreator").hidden=true;$("#communityPage").hidden=true;$("#rewardPage").hidden=true;$("#releaseCalendarPage").hidden=true;$("#eventsPage").hidden=true;$("#universePage").hidden=true;
 if(page==="home"){$("#pageTopline").hidden=true;document.body.classList.remove("standalone-mode");delete document.body.dataset.page;}
}
$("#pageBack").addEventListener("click",()=>{
 const current=document.body.dataset.page;
 if(current==="publicCreator"){openStandalonePage("detail","Detail Cerita");$("#detail").hidden=false;return;}
 if(current==="detail"){closeStoryDetail();return;}
 openStandalonePage("home","VELORA");
 document.querySelector('[data-tab="home"]')?.classList.add("active");
 document.querySelectorAll("[data-tab]:not([data-tab=home])").forEach(b=>b.classList.remove("active"));
 window.scrollTo({top:0,behavior:"smooth"});
});
$("#accountHub").addEventListener("click",async event=>{
 const actionButton=event.target.closest("[data-account-action]");
 const action=actionButton?.dataset.accountAction;
 if(!action)return;
 if(action==="profile"){$("#accountHub").hidden=true;$("#accountProfileEditor").hidden=false;if(session)await loadUserProfile();return;}
 if(action==="help"){$("#accountHub").hidden=true;$("#accountProfileEditor").hidden=true;$("#accountHelpCenter").hidden=false;return;}
 if(action==="settings"){toast("Pengaturan akun sedang disiapkan.");return;}
 if(action==="collection"){document.querySelector('[data-tab="library"]')?.click();return;}
 if(action==="reading"){document.querySelector('[data-tab="home"]')?.click();setTimeout(()=>document.querySelector("#continueSection")?.scrollIntoView({behavior:"smooth",block:"start"}),80);return;}
 $("#userProfile").hidden=true;$("#creatorStudio").hidden=false;
 document.body.classList.remove("standalone-mode");document.body.classList.add("creator-mode");
 delete document.body.dataset.page;$("#pageTopline").hidden=true;renderDrafts();
 const destination=actionButton?.dataset.creatorDestination||(action==="monetization"?"monetization":"dashboard");
 $("#creatorStudio").showCreatorView?.(destination);
 window.scrollTo({top:0,behavior:"instant"});
 if(session){
  await Promise.all([loadCreatorWorks(),loadCreatorProfile()]);
  $("#creatorStudio").refreshCreatorMetrics?.();
 }else{
  const note=$("#creatorStatus");if(note)note.textContent="Mode tamu: masuk untuk menyimpan dan menerbitkan karya.";
 }
});
$("#accountProfileBack").addEventListener("click",()=>{$("#accountProfileEditor").hidden=true;$("#accountHelpCenter").hidden=true;$("#accountHub").hidden=false;});
$("#accountHelpBack").addEventListener("click",()=>{$("#accountHelpCenter").hidden=true;$("#accountHub").hidden=false;});
$("#accountHubSignOut").addEventListener("click",()=>$("#signOut").click());
document.querySelectorAll("[data-tab]").forEach((button) => button.addEventListener("click", async () => {
 const tab=button.dataset.tab;
 document.querySelectorAll("[data-tab]").forEach(item=>item.classList.toggle("active",item===button));
 $("#auth").hidden=true;
 $("#detail").hidden=true;
 $("#library").hidden=true;
 $("#notifications").hidden=true;$("#communityPage").hidden=true;$("#rewardPage").hidden=true;
 $("#creatorStudio").hidden=true;
 document.body.classList.remove("creator-mode");
 $("#userProfile").hidden=true;
 if(tab==="account"){
  openStandalonePage("account","Akun Saya");
  $("#userProfile").hidden=false;
  $("#accountHub").hidden=false;$("#accountProfileEditor").hidden=true;$("#accountHelpCenter").hidden=true;
  if(session){
   $("#userProfileStatus").textContent="Memuat profil...";
   await loadUserProfile();
  }else{
   $("#profileEmail").textContent="Mode Tamu";
   $("#profileSince").textContent="Jelajahi VELORA tanpa login";
   $("#userProfileStatus").textContent="Profil dan sinkronisasi akun tersedia setelah masuk. Kamu tetap bisa menjelajahi VELORA sebagai tamu.";
   openAuth();
  }
  return;
 }
 if(tab==="write"){
  document.body.classList.remove("standalone-mode");
  delete document.body.dataset.page;
  $("#pageTopline").hidden=true;
  document.body.classList.add("creator-mode");
  $("#creatorStudio").hidden=false;
  renderDrafts();
  if(session){await loadCreatorWorks();await loadCreatorProfile();$("#creatorStudio").refreshCreatorMetrics?.();}
  else {const note=$("#creatorStatus");if(note)note.textContent="Mode tamu: masuk untuk menyimpan dan menerbitkan karya."}
  $("#creatorStudio").showCreatorView?.("write");
  window.scrollTo({top:0,behavior:"smooth"});
  return;
 }
 if(tab==="creator"){
  document.body.classList.remove("standalone-mode");
  delete document.body.dataset.page;
  $("#pageTopline").hidden=true;
  document.body.classList.add("creator-mode");
  $("#creatorStudio").hidden=false;
  renderDrafts();
  if(session){
   await loadCreatorWorks();await loadCreatorProfile();
   $("#creatorStudio").refreshCreatorMetrics?.();
  }else{
   const note=$("#creatorStatus");
   if(note)note.textContent="Mode tamu: dashboard dapat dilihat, masuk untuk menyimpan dan menerbitkan karya.";
  }
  $("#creatorStudio").showCreatorView?.("dashboard");
  return;
 }
 if(tab==="library"){
  openStandalonePage("library","Koleksi Saya");
  $("#library").hidden=false;
  if(!session){
   $("#libraryList").classList.remove("story-grid");
   $("#libraryList").innerHTML='<div class="empty-drafts"><b>Koleksimu siap diisi</b><br>Simpan cerita favorit saat menjelajah. Masuk akun untuk menyinkronkan koleksi di semua perangkat.</div>';
   return;
  }
  $("#libraryList").innerHTML="<p>Memuat koleksi...</p>";
  try{
   const {data,error}=await supabase.from("user_library").select("work_id,works(id,title,synopsis,kind,genre,cover_url,status)").eq("user_id",session.user.id).order("created_at",{ascending:false});
   if(error)throw error;
   const saved=(data||[]).map(row=>row.works).filter(Boolean);
   stories=[...stories.filter(s=>!saved.some(x=>x.id===s.id)),...saved];
   $("#libraryList").innerHTML=saved.length?saved.map(story=>'<article class="card" data-id="'+esc(story.id)+'"><img src="'+esc(story.cover_url||"")+'" alt=""><div><b>'+esc(story.title)+'</b><small>'+esc((story.genre||[]).map(genreIndonesia).join(" · ")||"Cerita")+' · '+esc(({novel:"Novel",comic:"Komik",video:"Video"}[story.kind]||"Cerita"))+'</small></div></article>').join("") :'<div class="empty-drafts"><b>Belum ada cerita di koleksimu</b><br>Simpan karya yang kamu sukai saat membaca, dan semuanya akan tersusun rapi di sini.</div>';
   $("#libraryList").classList.toggle("story-grid",saved.length>0);
  }catch(error){$("#libraryList").innerHTML='<p class="empty-drafts">Koleksi gagal dimuat: '+esc(error.message)+'</p>';}
  return;
 }
 if(tab==="explore"){
  openStandalonePage("explore","Jelajah Cerita");
  $("#searchBox").hidden=false;
  $("#searchInput").focus({preventScroll:true});
  return;
 }
 openStandalonePage("home","VELORA");
 $("#searchBox").hidden=true;
 await loadStories();
 window.scrollTo({top:0,behavior:"smooth"});
}));

/* Bottom navigation remains visible while the user scrolls. */
if ("serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js?v=14", { scope: "./" })
      .catch(error => console.warn("VELORA offline shell unavailable:", error));
  }, { once: true });
}

(async function init() {
  try {
    // Load network dependencies inside init so a blocked CDN never prevents local UI handlers.
    const config = await import("./supabase-config.js");
    SUPABASE_URL = config.SUPABASE_URL || "";
    SUPABASE_PUBLISHABLE_KEY = config.SUPABASE_PUBLISHABLE_KEY || "";
    if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) throw new Error("Konfigurasi Supabase belum lengkap.");
    const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
    supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: "pkce",
        storage: window.localStorage
      }
    });
    supabase.auth.onAuthStateChange((event, currentSession) => {
      if (["INITIAL_SESSION", "SIGNED_IN", "SIGNED_OUT", "TOKEN_REFRESHED", "USER_UPDATED"].includes(event)) {
        applySession(currentSession);
      }
    });
    await refreshSession();
  } catch (error) {
    console.error("VELORA init:", error);
    $("#status").textContent = "Mode pratinjau: " + (error.message || "konfigurasi belum siap");
    $("#themeBtn").setAttribute("aria-label","Masuk ke akun");
    $("#themeBtn").title="Masuk ke akun";
    document.body.classList.remove("logged-out");
    $("#appShell").hidden = false;
    $("#auth").hidden = true;
  }
  if (supabase) await loadStories();
  else { stories = demo; render(demo); }
})();
