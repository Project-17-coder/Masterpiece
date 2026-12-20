(() => {
  "use strict";
  const cfg = window.OUTLIER_CONFIG || {};
  const isConfigured = Boolean(
    cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY &&
    !cfg.SUPABASE_URL.includes("YOUR-PROJECT") &&
    !cfg.SUPABASE_ANON_KEY.includes("YOUR_SUPABASE") &&
    window.supabase?.createClient
  );
  const client = isConfigured ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
  const root = document.body.dataset.root || ".";

  const escapeHTML = (value = "") => String(value).replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));
  const slug = value => String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  const publicImageUrl = (bucket, path) => {
    if (!client || !path) return "";
    return client.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  };
  const showMessage = (target, message, type = "info") => {
    if (!target) return;
    target.textContent = message;
    target.className = `notice notice--${type}`;
    target.hidden = false;
  };
  const hideMessage = target => { if (target) target.hidden = true; };
  const setBusy = (button, busy, label = "Please wait…") => {
    if (!button) return;
    if (busy) {
      button.dataset.originalText = button.textContent;
      button.textContent = label;
      button.disabled = true;
    } else {
      button.textContent = button.dataset.originalText || button.textContent;
      button.disabled = false;
    }
  };
  const artworkCard = (item, bucket = "public-artworks", tag = "Community") => {
    const image = publicImageUrl(bucket, item.storage_path);
    const href = `${root}/pages/artwork.html?id=${encodeURIComponent(item.id)}&source=${bucket}`;
    return `<article class="art-card">
      <a class="art-card__image" href="${href}" aria-label="View ${escapeHTML(item.title)}">
        ${image ? `<img src="${escapeHTML(image)}" alt="${escapeHTML(item.title)}" loading="lazy">` : `<span class="art-placeholder"><b>O.</b><small>IMAGE PREVIEW</small></span>`}
        <span class="art-card__tag">${escapeHTML(tag)}</span>
      </a>
      <div class="art-card__body"><div><h3><a href="${href}">${escapeHTML(item.title)}</a></h3><p>${escapeHTML(item.artist_display_name || "OUTLIER. Studio")}</p></div><span class="arrow-mark">↗</span></div>
    </article>`;
  };

  const links = [
    ["Home", `${root}/index.html`], ["Explore", `${root}/pages/explore.html`],
    ["Community", `${root}/pages/community.html`], ["Founder's Vault", `${root}/pages/founders-vault.html`],
    ["Journal", `${root}/pages/journal.html`], ["Exhibitions", `${root}/pages/exhibitions.html`],
    ["About", `${root}/pages/about.html`]
  ];
  const currentPath = window.location.pathname;
  const active = href => currentPath.endsWith(href.split("/").pop()) || (href.endsWith("index.html") && currentPath.endsWith("/"));
  const header = document.querySelector("[data-site-header]");
  if (header) {
    header.innerHTML = `<div class="topline"><span>INDEPENDENT ART. UNCOMMON PERSPECTIVES.</span><span>GLOBAL CREATIVE PLATFORM · EST. 2026</span></div>
      <div class="nav-wrap"><a class="brand" href="${root}/index.html" aria-label="OUTLIER home"><span class="brand-mark">O.</span><span>OUTLIER<span class="brand-dot">.</span></span></a>
      <button class="menu-toggle" type="button" aria-expanded="false" aria-label="Open navigation"><span></span><span></span></button>
      <nav class="main-nav" aria-label="Main navigation">${links.map(([label,href]) => `<a href="${href}" class="${active(href) ? "is-active" : ""}">${label}</a>`).join("")}</nav>
      <a class="nav-submit" href="${root}/pages/submit.html">Submit work <span>↗</span></a></div>`;
    const toggle=header.querySelector(".menu-toggle");
    toggle?.addEventListener("click",()=>{ const open=toggle.getAttribute("aria-expanded")==="true"; toggle.setAttribute("aria-expanded",String(!open)); header.querySelector(".main-nav")?.classList.toggle("is-open",!open); });
  }
  const footer=document.querySelector("[data-site-footer]");
  if(footer) footer.innerHTML=`<div class="footer-top"><div><a class="brand brand--footer" href="${root}/index.html"><span class="brand-mark">O.</span><span>OUTLIER<span class="brand-dot">.</span></span></a><p>An independent space for work that refuses to blend in.</p></div><div class="footer-links"><a href="${root}/pages/explore.html">Explore</a><a href="${root}/pages/submit.html">Submit artwork</a><a href="${root}/pages/about.html">About</a><a href="${root}/pages/privacy.html">Privacy</a><a href="${root}/admin/login.html">Owner login</a></div></div><div class="footer-bottom"><span>© ${new Date().getFullYear()} OUTLIER. All rights reserved.</span><span>Made for the creatively curious.</span></div>`;

  window.Outlier = { client, isConfigured, root, escapeHTML, slug, publicImageUrl, showMessage, hideMessage, setBusy, artworkCard };
  document.documentElement.classList.add("js-ready");
})();
