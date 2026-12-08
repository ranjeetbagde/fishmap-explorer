import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { query } from "@/lib/db";
import fs from "fs/promises";
import path from "path";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_SIZE_BYTES = 8 * 1024 * 1024; // 8MB

// Per-user upload quota (disk-fill protection): 20 uploads per hour,
// at most 200 files / 500MB in total per user.
const UPLOAD_HOURLY_LIMIT = 20;
const UPLOAD_TOTAL_FILES_LIMIT = 200;
const UPLOAD_TOTAL_SIZE_LIMIT = 500 * 1024 * 1024;

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required to upload files" }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: "Invalid file type. Allowed formats: JPEG, PNG, WebP, GIF" },
        { status: 400 }
      );
    }

    if (file.size > MAX_SIZE_BYTES) {
      return NextResponse.json(
        { error: "File size exceeds 8MB limit" },
        { status: 400 }
      );
    }

    // Per-user quota: hourly count, total file count, total size.
    const hourly = await query<{ n: string }>(
      "SELECT COUNT(*) AS n FROM upload_logs WHERE user_id = $1 AND created_at > NOW() - INTERVAL '1 hour'",
      [user.id]
    );
    if (Number(hourly.rows[0]?.n || 0) >= UPLOAD_HOURLY_LIMIT) {
      return NextResponse.json(
        { error: "Upload limit reached. Please try again in an hour" },
        { status: 429 }
      );
    }
    const totals = await query<{ n: string; s: string }>(
      "SELECT COUNT(*) AS n, COALESCE(SUM(size_bytes), 0) AS s FROM upload_logs WHERE user_id = $1",
      [user.id]
    );
    const totalFiles = Number(totals.rows[0]?.n || 0);
    const totalSize = Number(totals.rows[0]?.s || 0);
    if (totalFiles >= UPLOAD_TOTAL_FILES_LIMIT || totalSize + file.size > UPLOAD_TOTAL_SIZE_LIMIT) {
      return NextResponse.json(
        { error: "Upload quota reached. Please delete older uploads or contact support" },
        { status: 429 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const uploadDir = path.resolve(process.cwd(), "public", "uploads");

    try {
      await fs.mkdir(uploadDir, { recursive: true });
    } catch {
      // directory exists or created
    }

    const ext = path.extname(file.name) || ".jpg";
    const cleanExt = [".jpg", ".jpeg", ".png", ".webp", ".gif"].includes(ext.toLowerCase())
      ? ext.toLowerCase()
      : ".jpg";

    const fileName = `${Date.now()}_${Math.random().toString(36).substring(2, 9)}${cleanExt}`;
    const filePath = path.join(uploadDir, fileName);

    await fs.writeFile(filePath, buffer);

    // Record the upload for quota accounting.
    await query(
      "INSERT INTO upload_logs (id, user_id, file_name, size_bytes) VALUES ($1, $2, $3, $4)",
      [`upl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, user.id, fileName, file.size]
    );

    const publicUrl = `/uploads/${fileName}`;

    return NextResponse.json({
      success: true,
      url: publicUrl,
      fileName,
      size: file.size,
      mimeType: file.type,
    });
  } catch (error: any) {
    console.error("Upload error:", error);
    return NextResponse.json({ error: "File upload failed" }, { status: 500 });
  }
}
