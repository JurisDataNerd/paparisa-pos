import { mkdir, writeFile } from "fs/promises";
import path from "path";

/**
 * Upload an image to Supabase Storage if configured; otherwise fall back to local public/uploads.
 */
export async function saveUploadedImage(file: File, prefix = "img"): Promise<string> {
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const filename = `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/+$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || "paparisa-media";

  if (supabaseUrl && serviceKey && !serviceKey.startsWith("[")) {
    const objectPath = `${prefix}/${filename}`;
    const headers: Record<string, string> = {
      apikey: serviceKey,
      "Content-Type": file.type || "application/octet-stream",
      "x-upsert": "true",
    };
    // Legacy service_role JWTs use Authorization: Bearer; new sb_secret_ keys only use apikey
    if (!serviceKey.startsWith("sb_secret_")) {
      headers.Authorization = `Bearer ${serviceKey}`;
    }
    const res = await fetch(`${supabaseUrl}/storage/v1/object/${bucket}/${objectPath}`, {
      method: "POST",
      headers,
      body: new Uint8Array(buffer),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`Upload Supabase Storage gagal (${res.status}): ${detail}`);
    }
    return `${supabaseUrl}/storage/v1/object/public/${bucket}/${objectPath}`;
  }

  const dir = path.join(process.cwd(), "public", "uploads");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, filename), buffer);
  return `/uploads/${filename}`;
}
