(() => {
  const O=window.Outlier; if(!O) return;
  const target=document.querySelector("#artwork-detail"); if(!target) return;
  const params=new URLSearchParams(location.search), id=params.get("id"), source=params.get("source");
  if(!id||!O.client){target.innerHTML=`<div class="empty-state"><h2>Artwork unavailable.</h2><p>Return to the collection and choose a published piece.</p></div>`;return;}
  const vault=source==="founder-vault", table=vault?"founder_artworks":"public_artworks",bucket=vault?"founder-vault":"public-artworks";
  (async()=>{
    const {data,error}=await O.client.from(table).select("id,title,artist_display_name,storage_path,category,description,tools,created_at").eq("id",id).maybeSingle();
    if(error||!data){target.innerHTML=`<div class="empty-state"><h2>Artwork unavailable.</h2><p>This work may have been removed.</p></div>`;return;}
    const url=O.publicImageUrl(bucket,data.storage_path);
    target.innerHTML=`<div class="detail-image">${url?`<img src="${O.escapeHTML(url)}" alt="${O.escapeHTML(data.title)}">`:`<div class="art-placeholder"><b>O.</b></div>`}</div><div class="detail-copy"><span class="eyebrow">${vault?"FOUNDER'S VAULT":"COMMUNITY EXHIBITION"}</span><h1>${O.escapeHTML(data.title)}</h1><p class="detail-artist">By ${O.escapeHTML(data.artist_display_name||"OUTLIER. Studio")}</p><div class="detail-meta"><span>${O.escapeHTML(data.category||"Uncategorised")}</span>${data.tools?`<span>${O.escapeHTML(data.tools)}</span>`:""}</div><p>${O.escapeHTML(data.description||"No description supplied.")}</p><a class="text-link" href="${O.root}/pages/${vault?"founders-vault":"community"}.html">← Back to collection</a></div>`;
    document.title=`${data.title} — OUTLIER.`;
  })();
})();
