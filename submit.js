(() => {
  const O=window.Outlier; if(!O) return;
  const form=document.querySelector("#submission-form"); if(!form) return;
  const message=document.querySelector("#form-message"), button=form.querySelector("[type=submit]"), fileInput=form.querySelector("[name=artwork_file]");
  const maxBytes=12*1024*1024, allowed=["image/jpeg","image/png","image/webp"];
  let turnstileWidget=null, turnstileToken="";
  const cfg=window.OUTLIER_CONFIG||{};
  const renderCaptcha=()=>{
    if(!O.client){O.showMessage(message,"The submission service is not connected yet. Please try again after the site owner completes the setup.","error");button.disabled=true;return;}
    if(!cfg.TURNSTILE_SITE_KEY||cfg.TURNSTILE_SITE_KEY.includes("YOUR_CLOUDFLARE")||!window.turnstile){
      O.showMessage(message,"Spam protection is not configured yet. The site owner must finish the Turnstile setup before submissions can open.","error");button.disabled=true;return;
    }
    turnstileWidget=window.turnstile.render("#turnstile-widget",{
      sitekey:cfg.TURNSTILE_SITE_KEY,
      callback:token=>{turnstileToken=token;button.disabled=false;},
      "expired-callback":()=>{turnstileToken="";button.disabled=true;},
      "error-callback":()=>{turnstileToken="";button.disabled=true;O.showMessage(message,"Spam protection could not load. Refresh the page and try again.","error");}
    });
    button.disabled=true;
  };
  if(window.turnstile) renderCaptcha(); else window.addEventListener("load",renderCaptcha,{once:true});
  fileInput?.addEventListener("change",()=>{const f=fileInput.files?.[0];const note=document.querySelector("#file-note");if(note)note.textContent=f?`${f.name} · ${(f.size/1024/1024).toFixed(1)} MB`:"JPG, PNG or WEBP · maximum 12 MB";});
  form.addEventListener("submit",async event=>{
    event.preventDefault(); O.hideMessage(message);
    if(!O.client||!turnstileToken){O.showMessage(message,"Complete the spam-protection check before submitting.","error");return;}
    if(!form.reportValidity()) return;
    const file=fileInput?.files?.[0];
    if(!file){O.showMessage(message,"Please attach one artwork image.","error");return;}
    if(!allowed.includes(file.type)){O.showMessage(message,"Please use a JPG, PNG or WEBP image.","error");return;}
    if(file.size>maxBytes){O.showMessage(message,"This file is larger than 12 MB. Please choose a smaller image.","error");return;}
    const data=new FormData(form);
    O.setBusy(button,true,"Sending submission…");
    try{
      data.set("turnstile_token",turnstileToken);
      const url=`${cfg.SUPABASE_URL.replace(/\/$/,"")}/functions/v1/submit-artwork`;
      const response=await fetch(url,{method:"POST",headers:{"Authorization":`Bearer ${cfg.SUPABASE_ANON_KEY}`,"apikey":cfg.SUPABASE_ANON_KEY},body:data});
      const result=await response.json().catch(()=>({error:"The server returned an unreadable response."}));
      if(!response.ok) throw new Error(result.error||"Your submission could not be sent.");
      form.reset();const note=document.querySelector("#file-note");if(note)note.textContent="JPG, PNG or WEBP · maximum 12 MB";
      turnstileToken="";if(window.turnstile&&turnstileWidget!==null)window.turnstile.reset(turnstileWidget);
      O.showMessage(message,`Your work has been submitted. Reference: ${result.submission_id}. It will remain private until the OUTLIER. owner reviews it.`,"success");
    }catch(err){
      console.error("Submission error",err);
      O.showMessage(message,err?.message||"Something went wrong. Please try again.","error");
      turnstileToken="";if(window.turnstile&&turnstileWidget!==null)window.turnstile.reset(turnstileWidget);
    }finally{O.setBusy(button,false);button.disabled=!turnstileToken;}
  });
})();
