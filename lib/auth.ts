import { cookies } from "next/headers";
import crypto from "crypto";

export interface SesionUsuario {
  id: number;
  nombre: string;
  usuario: string;
  rol: "admin" | "cajero";
}

const COOKIE_NAME = "rosinelda_session";

function getSecret(): string {
  return process.env.TURSO_AUTH_TOKEN || "rosinelda-vibethon-secret-2026";
}

export function firmarSesion(sesion: SesionUsuario): string {
  const payload = Buffer.from(JSON.stringify(sesion)).toString("base64url");
  const firma = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${firma}`;
}

export function verificarSesion(token?: string): SesionUsuario | null {
  if (!token) return null;
  const partes = token.split(".");
  if (partes.length !== 2) return null;

  const [payload, firma] = partes;
  const firmaEsperada = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("base64url");

  if (firma !== firmaEsperada) return null;

  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as SesionUsuario;
  } catch {
    return null;
  }
}

export async function obtenerSesionActual(): Promise<SesionUsuario | null> {
  const cookieStore = await cookies();
  const cookie = cookieStore.get(COOKIE_NAME);
  return verificarSesion(cookie?.value);
}

export { COOKIE_NAME };