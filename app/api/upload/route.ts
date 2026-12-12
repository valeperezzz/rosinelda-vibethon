import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { obtenerSesionActual } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const sesion = await obtenerSesionActual();
    if (!sesion || sesion.rol !== "admin") {
      return NextResponse.json(
        { error: "Acceso denegado. Solo administradores pueden subir imágenes." },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const archivo = formData.get("file") as File | null;

    if (!archivo || archivo.size === 0) {
      return NextResponse.json(
        { error: "Selecciona un archivo de imagen válido." },
        { status: 400 }
      );
    }

    if (archivo.size > 4.5 * 1024 * 1024) {
      return NextResponse.json(
        { error: "La imagen supera el límite de 4.5 MB." },
        { status: 400 }
      );
    }

    const nombreLimpio = archivo.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const blob = await put(`rosinelda/productos/${Date.now()}-${nombreLimpio}`, archivo, {
      access: "private",
      addRandomSuffix: true,
    });

    const urlSegura = `/api/imagen?url=${encodeURIComponent(blob.url)}`;
    return NextResponse.json({ ok: true, url: urlSegura });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error subiendo imagen a Vercel Blob." },
      { status: 500 }
    );
  }
}