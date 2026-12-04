import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

/**
 * Profile photo upload to Supabase Storage (free tier) via its REST API.
 * Env-gated: needs SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY
 * (+ optional SUPABASE_AVATARS_BUCKET, default "avatars"). Without them
 * this returns an honest 501 — the client then falls back to storing a
 * small compressed data-URL avatar (never a fake save).
 */

function storageConfigured(): boolean {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB (client already compresses to ~400px WebP)

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  if (!storageConfigured()) {
    return NextResponse.json(
      { error: "Photo storage is not configured yet." },
      { status: 501 }
    );
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Expected a file upload." }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided." }, { status: 400 });
  }
  if (!file.type.startsWith("image/")) {
    return NextResponse.json({ error: "Only image files are accepted." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "Image is too large (max 2 MB)." }, { status: 400 });
  }

  const base = (process.env.SUPABASE_URL as string).replace(/\/$/, "");
  const bucket = process.env.SUPABASE_AVATARS_BUCKET || "avatars";
  const ext = (file.name.split(".").pop() || "webp").toLowerCase().replace(/[^a-z0-9]/g, "") || "webp";
  const path = `${userId}-${Date.now()}.${ext}`;

  const uploadRes = await fetch(`${base}/storage/v1/object/${bucket}/${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": file.type,
      "x-upsert": "true",
    },
    body: await file.arrayBuffer(),
  });
  if (!uploadRes.ok) {
    return NextResponse.json({ error: "Upload failed. Please try again." }, { status: 502 });
  }
  return NextResponse.json({ url: `${base}/storage/v1/object/public/${bucket}/${path}` });
}
