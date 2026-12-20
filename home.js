(() => {
  const O=window.Outlier; if(!O) return;
  const target=document.querySelector("#home-featured");
  if(!target) return;
  const load=async()=>{
    if(!O.client){ target.innerHTML=`<div class="empty-state"><span class="eyebrow">PREVIEW MODE</span><h3>The exhibition begins here.</h3><p>Connect Supabase to display approved community artwork.</p></div>`; return; }
    const {data,error}=await O.client.from("public_artworks").select("id,title,artist_display_name,storage_path,category,is_featured,created_at").order("is_featured",{ascending:false}).order("created_at",{ascending:false}).limit(3);
    target.innerHTML=error?`<p class="inline-error">Could not load featured artwork. Check the database setup.</p>`:data?.length?data.map(x=>O.artworkCard(x)).join(""):`<div class="empty-state"><span class="eyebrow">FIRST EDITION</span><h3>Something new is taking shape.</h3><p>Approved submissions will appear here.</p></div>`;
  }; load();
})();
