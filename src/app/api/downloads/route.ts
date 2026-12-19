import { NextResponse } from "next/server";

import { getProduct } from "@/lib/catalog";
import { buildPlaceholderPdf, findDownload } from "@/lib/digital-files";
import { getStripe, stripeConfigured } from "@/lib/stripe";

export const runtime = "nodejs";

export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url);
  const sessionId = url.searchParams.get("session_id") ?? "";
  const fileId = url.searchParams.get("file") ?? "";

  if (!sessionId.startsWith("cs_") || fileId === "") {
    return NextResponse.json({ error: "Descarga no válida" }, { status: 400 });
  }

  if (!stripeConfigured()) {
    return NextResponse.json(
      { error: "Stripe no está configurado" },
      { status: 503 },
    );
  }

  try {
    const stripe = getStripe();
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const paid =
      session.payment_status === "paid" || session.status === "complete";
    if (!paid) {
      return NextResponse.json(
        { error: "Pago no confirmado" },
        { status: 402 },
      );
    }

    const productId = session.metadata?.["productId"] ?? "";
    const product = getProduct(productId);
    if (product?.type !== "digital") {
      return NextResponse.json({ error: "Sin descargas" }, { status: 403 });
    }

    const file = findDownload(productId, fileId);
    if (file === undefined) {
      return NextResponse.json(
        { error: "Archivo no encontrado" },
        { status: 404 },
      );
    }

    const pdf = buildPlaceholderPdf(file.label, product.name);
    return new NextResponse(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${file.filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Download failed", error);
    return NextResponse.json(
      { error: "No se ha podido preparar la descarga" },
      { status: 404 },
    );
  }
}
