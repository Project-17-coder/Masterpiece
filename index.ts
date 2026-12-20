import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json" },
});
const value = (form: FormData, key: string) => String(form.get(key) ?? "").trim();

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const turnstileSecret = Deno.env.get("TURNSTILE_SECRET_KEY");
  const allowedHosts = (Deno.env.get("OUTLIER_ALLOWED_HOSTNAMES") || "").split(",").map((x)=>x.trim().toLowerCase()).filter(Boolean);
  if (!url || !serviceKey || !turnstileSecret || allowedHosts.length === 0) return reply({ error: "Submission service is not fully configured" }, 500);

  let form: FormData;
  try { form = await req.formData(); } catch { return reply({ error: "Invalid form data" }, 400); }
  if (value(form, "website")) return reply({ error: "Submission rejected" }, 400); // honeypot

  const firstName = value(form,"first_name"), lastName = value(form,"last_name");
  const email = value(form,"email").toLowerCase(), country = value(form,"country");
  const artistName = value(form,"artist_name"), title = value(form,"title");
  const category = value(form,"category"), description = value(form,"description");
  if (value(form,"rights_confirmed") !== "on" || value(form,"privacy_confirmed") !== "on") return reply({ error: "Please confirm the submission permissions and privacy notice" }, 400);
  const tools = value(form,"tools"), token = value(form,"turnstile_token");
  const file = form.get("artwork_file");
  if (firstName.length < 1 || firstName.length > 80 || lastName.length < 1 || lastName.length > 80) return reply({ error: "Enter a valid name" }, 400);
  if (email.length < 5 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply({ error: "Enter a valid email address" }, 400);
  if (!country || country.length > 80 || !title || title.length > 120 || !category || category.length > 80 || !description || description.length > 1200) return reply({ error: "Please complete all required fields" }, 400);
  if (artistName.length > 100 || tools.length > 160) return reply({ error: "One of the optional fields is too long" }, 400);
  if (!(file instanceof File) || file.size < 1 || file.size > 12 * 1024 * 1024) return reply({ error: "Attach one image up to 12 MB" }, 400);
  if (!token) return reply({ error: "Complete the spam-protection check" }, 400);
  if (!["image/jpeg","image/png","image/webp"].includes(file.type)) return reply({ error: "Only JPG, PNG and WEBP images are accepted" }, 400);

  // Validate the CAPTCHA token with Cloudflare before saving the upload.
  const verifyData = new URLSearchParams({ secret: turnstileSecret, response: token });
  const remoteIp = req.headers.get("CF-Connecting-IP");
  if (remoteIp) verifyData.set("remoteip", remoteIp);
  const verifyResponse = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: verifyData });
  if (!verifyResponse.ok) return reply({ error: "Could not verify spam protection. Please try again" }, 502);
  const verification = await verifyResponse.json();
  if (!verification.success) return reply({ error: "Spam-protection check failed. Please try again" }, 400);
  if (!verification.hostname || !allowedHosts.includes(String(verification.hostname).toLowerCase())) return reply({ error: "Submission came from an unapproved website hostname" }, 403);

  // Validate the file signature rather than trusting only the browser-provided MIME type.
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isJpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng = bytes.length >= 8 && [0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a].every((v,i)=>bytes[i]===v);
  const isWebp = bytes.length >= 12 && String.fromCharCode(...bytes.slice(0,4)) === "RIFF" && String.fromCharCode(...bytes.slice(8,12)) === "WEBP";
  const signatureMatches = (file.type === "image/jpeg" && isJpeg) || (file.type === "image/png" && isPng) || (file.type === "image/webp" && isWebp);
  if (!signatureMatches) return reply({ error: "The file does not match a valid JPG, PNG or WEBP image" }, 400);

  const extension = ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as Record<string,string>)[file.type];
  const originalFilename = file.name.slice(0,255);
  const id = crypto.randomUUID();
  const storagePath = `incoming/${id}.${extension}`;
  const service = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { error: uploadError } = await service.storage.from("outlier-submissions").upload(storagePath, file, { contentType: file.type, upsert: false });
  if (uploadError) return reply({ error: "Could not store the private artwork file" }, 500);

  const { data: row, error: insertError } = await service.from("artwork_submissions").insert({
    id, first_name: firstName, last_name: lastName, email, country,
    artist_name: artistName || null, title, category, description, tools: tools || null,
    storage_path: storagePath, original_filename: originalFilename, mime_type: file.type,
  }).select("id").single();
  if (insertError || !row) {
    await service.storage.from("outlier-submissions").remove([storagePath]);
    return reply({ error: "Could not save your submission. Please try again" }, 500);
  }
  return reply({ success: true, submission_id: row.id });
});
