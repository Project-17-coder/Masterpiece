(() => {
  const O=window.Outlier;if(!O)return;
  const form=document.querySelector("#admin-login"),msg=document.querySelector("#login-message");if(!form)return;
  if(!O.client){O.showMessage(msg,"Connect Supabase first. Admin login is disabled until the project is configured.","error");return;}
  form.addEventListener("submit",async e=>{e.preventDefault();if(!form.reportValidity())return;const btn=form.querySelector("button[type=submit]");O.setBusy(btn,true,"Signing in…");O.hideMessage(msg);
    const fd=new FormData(form);try{const {data,error}=await O.client.auth.signInWithPassword({email:fd.get("email"),password:fd.get("password")});if(error)throw error;const {data:isAdmin,error:checkError}=await O.client.rpc("is_outlier_admin");if(checkError||!isAdmin){await O.client.auth.signOut();throw new Error("This account is not authorised to access the OUTLIER. dashboard.");}location.href="dashboard.html";}catch(err){O.showMessage(msg,err.message||"Could not sign in.","error");}finally{O.setBusy(btn,false);}
  });
})();
