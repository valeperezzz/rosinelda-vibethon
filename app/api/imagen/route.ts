import { NextResponse } from "next/server";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const blobUrl = searchParams.get("url");

    if (!blobUrl) {
      return NextResponse.json({ error: "Falta el parámetro url." }, { status: 400 });
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(blobUrl);
    } catch {
      return NextResponse.json({ error: "URL inválida." }, { status: 400 });
    }

    // Validación estricta de seguridad: solo permite leer archivos de Vercel Blob
    if (
      parsedUrl.protocol !== "https:" ||
      !parsedUrl.hostname.endsWith(".blob.vercel-storage.com")
    ) {
      return NextResponse.json({ error: "Origen de imagen no permitido." }, { status: 403 });
    }

    const token = process.env.BLOB_READ_WRITE_TOKEN;
    if (!token) {
      return NextResponse.json(
        { error: "Falta configurar BLOB_READ_WRITE_TOKEN en el servidor." },
        { status: 500 }
      );
    }

    const blobRes = await fetch(parsedUrl.toString(), {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!blobRes.ok || !blobRes.body) {
      return NextResponse.json(
        { error: "No se pudo recuperar la imagen desde Vercel Blob." },
        { status: blobRes.status }
      );
    }

    const contentType = blobRes.headers.get("content-type") || "image/jpeg";

    return new NextResponse(blobRes.body, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error sirviendo imagen." },
      { status: 500 }
    );
  }
}