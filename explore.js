(() => {
  const O=window.Outlier; if(!O) return;
  const grid=document.querySelector("#art-grid"), search=document.querySelector("#art-search"), filter=document.querySelector("#category-filter"), count=document.querySelector("#result-count");
  if(!grid) return;
  let items=[];
  const render=()=>{
    const q=(search?.value||"").trim().toLowerCase(), cat=filter?.value||"all";
    const found=items.filter(x=>(cat==="all"||x.category===cat)&&`${x.title} ${x.artist_display_name} ${x.description||""} ${x.category}`.toLowerCase().includes(q));
    grid.innerHTML=found.length?found.map(x=>O.artworkCard(x)).join(""):`<div class="empty-state"><h3>No artwork found.</h3><p>Try another search or category.</p></div>`;
    if(count) count.textContent=`${found.length} ${found.length===1?"work":"works"}`;
  };
  const load=async()=>{
    if(!O.client){ grid.innerHTML=`<div class="empty-state"><span class="eyebrow">DATABASE NOT CONNECTED</span><h3>Your discovery wall is ready.</h3><p>Connect Supabase and approved artwork will populate this page.</p></div>`; return; }
    const {data,error}=await O.client.from("public_artworks").select("id,title,artist_display_name,storage_path,category,description,created_at").order("created_at",{ascending:false});
    if(error){grid.innerHTML=`<p class="inline-error">Could not load artwork. Check your Supabase tables and policies.</p>`;return;}
    items = data || [];

// OUTLIER. categories
const categories = [
  "Digital art",
  "Illustration",
  "Photography",
  "Graphic design",
  "Painting",
  "3D / CGI",
  "Mixed media",
  "Typography",
  "Animation",
  "Motion graphics",
  "Pixel art",
  "Concept art",
  "Character design",
  "Web design",
  "UI/UX design",
  "Sculpture",
  "Traditional art",
  "Abstract art",
  "Collage",
  "Fashion design",
  "Architecture",
  "Street art",
  "Other"
];

// Add categories to the dropdown
if (filter) {
  filter.innerHTML =
    '<option value="all">All categories</option>' +
    categories.map(category =>
      `<option value="${O.escapeHTML(category)}">${O.escapeHTML(category)}</option>`
    ).join("");
}

render();
  };
  search?.addEventListener("input",render); filter?.addEventListener("change",render); load();
})();
