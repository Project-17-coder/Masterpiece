(() => {
  const O=window.Outlier; if(!O) return;
  const grid=document.querySelector("#collection-grid"); if(!grid) return;
  const isVault=Boolean(document.querySelector("[data-collection=\"vault\"]"));
  const table=isVault?"founder_artworks":"public_artworks", bucket=isVault?"founder-vault":"public-artworks";
  const load=async()=>{
    if(!O.client){grid.innerHTML=`<div class="empty-state"><span class="eyebrow">PREVIEW MODE</span><h3>${isVault?"A collection in progress.":"The community wall is waiting."}</h3><p>Connect Supabase to display published work.</p></div>`;return;}
    const {data,error}=await O.client.from(table).select("id,title,artist_display_name,storage_path,category,description,created_at").order("created_at",{ascending:false});
    if(error){grid.innerHTML=`<p class="inline-error">Could not load this collection.</p>`;return;}
    grid.innerHTML=data?.length?data.map(x=>O.artworkCard(x,bucket,isVault?"Founder's Vault":"Community")).join(""):`<div class="empty-state"><h3>No pieces published yet.</h3><p>New work will appear here once it has been added.</p></div>`;
  }; load();
})();
