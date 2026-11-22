// Registro de visitas a la demo (identificador pseudónimo `r`, sin IP ni cookies).
// Avisa por email a Airam: "Visita a la demo · {r}" para que el vigilante lo lea.
import { NextResponse } from "next/server";
import { Resend } from "resend";
import { rateLimit, getIP } from "@/lib/rateLimit";

export const runtime = "nodejs";

const resend = new Resend(process.env.RESEND_API_KEY);
const FROM = "VitalSoft <notificaciones@vitalsoft.pro>";
const TO = process.env.DEMO_VISIT_TO || "airam@vitalsoft.pro";
const BOT = /bot|crawl|spider|preview|scan|headless|curl|wget|python|http-client|facebookexternalhit|slack|whatsapp|google-?safe|proofpoint|mimecast|barracuda/i;
const seen = new Map<string, number>();

export async function POST(req: Request) {
  try {
    const ua = req.headers.get("user-agent") || "";
    if (!ua || BOT.test(ua)) return NextResponse.json({ ok: true });

    const ip = getIP(req);
    if (!rateLimit(`demo-visit:${ip}`, { windowMs: 60 * 60 * 1000, max: 20 }).allowed) {
      return NextResponse.json({ ok: true });
    }

    const body = await req.json().catch(() => ({}));
    const r = String(body.r || "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 60);
    const demo = body.demo === "documentacion" ? "documentacion" : "reservas";
    if (!r) return NextResponse.json({ ok: true });

    // Un aviso por negocio y demo cada 6 h (la métrica de visitas repetidas la da el contador del asunto)
    const key = `${r}:${demo}`;
    const now = Date.now();
    if (now - (seen.get(key) || 0) < 6 * 60 * 60 * 1000) return NextResponse.json({ ok: true });
    seen.set(key, now);

    const hora = new Date(now).toLocaleString("es-ES", { timeZone: "Atlantic/Canary" });
    await resend.emails.send({
      from: FROM,
      to: TO,
      subject: `Visita a la demo · ${r}`,
      text: `Alguien ha abierto la demo.\nNegocio (id): ${r}\nDemo: ${demo}\nHora (Canarias): ${hora}`,
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: true });
  }
}
