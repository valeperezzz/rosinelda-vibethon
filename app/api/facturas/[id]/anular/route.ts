import { NextResponse } from "next/server";
import { getDb, initSchema } from "@/lib/db";
import { obtenerSesionActual } from "@/lib/auth";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sesion = await obtenerSesionActual();
    if (!sesion || sesion.rol !== "admin") {
      return NextResponse.json(
        { error: "Solo un administrador puede anular facturas." },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const facturaId = Number(id);
    const { motivo } = await request.json();
    const motivoLimpio = String(motivo || "").trim();

    if (!facturaId || !motivoLimpio) {
      return NextResponse.json(
        { error: "Debes escribir el motivo de anulación de la factura." },
        { status: 400 }
      );
    }

    await initSchema();
    const db = getDb();

    const facRes = await db.execute({
      sql: "SELECT id, numero_secuencial, venta_id, estado FROM facturas WHERE id = ?",
      args: [facturaId],
    });

    if (facRes.rows.length === 0) {
      return NextResponse.json({ error: "Factura no encontrada." }, { status: 404 });
    }

    const factura = facRes.rows[0];
    if (String(factura.estado) === "anulada") {
      return NextResponse.json({ error: "Esta factura ya está anulada." }, { status: 400 });
    }

    const ventaId = Number(factura.venta_id);
    const numeroSecuencial = String(factura.numero_secuencial);

    // Calcular insumos a devolver según los detalles vendidos y sus recetas
    const detRes = await db.execute({
      sql: "SELECT producto_id, cantidad FROM venta_detalles WHERE venta_id = ?",
      args: [ventaId],
    });

    const recetasRes = await db.execute(
      "SELECT producto_id, insumo_id, cantidad_requerida FROM recetas"
    );

    const devolucionPorInsumo = new Map<number, number>();
    for (const det of detRes.rows) {
      const prodId = Number(det.producto_id);
      const cantVendida = Number(det.cantidad);
      const recs = recetasRes.rows.filter((r) => Number(r.producto_id) === prodId);
      for (const rec of recs) {
        const insumoId = Number(rec.insumo_id);
        const devolver = Number(rec.cantidad_requerida) * cantVendida;
        const previo = devolucionPorInsumo.get(insumoId) || 0;
        devolucionPorInsumo.set(insumoId, Number((previo + devolver).toFixed(4)));
      }
    }

    const sentencias = [
    {
    sql: "UPDATE facturas SET estado = 'anulada', motivo_anulacion = ? WHERE id = ?",
    args: [motivoLimpio, facturaId],
    },
    {
        sql: "UPDATE ventas SET estado = 'anulada' WHERE id = ?",
        args: [ventaId],
    },
    {
        sql: "UPDATE pagos SET estado = 'anulado', detalle_estado = ? WHERE venta_id = ? AND estado = 'aprobado'",
        args: [`Pago anulado (Factura ${numeroSecuencial}: ${motivoLimpio})`, ventaId],
    },
      ...Array.from(devolucionPorInsumo.entries()).flatMap(([insumoId, cantDevolver]) => [
        {
          sql: "UPDATE insumos SET stock_actual = ROUND(stock_actual + ?, 4) WHERE id = ?",
          args: [cantDevolver, insumoId],
        },
        {
          sql: `INSERT INTO movimientos_inventario (insumo_id, tipo, cantidad, motivo, usuario_nombre)
                VALUES (?, 'reversion_anulacion', ?, ?, ?)`,
          args: [
            insumoId,
            cantDevolver,
            `Anulación Factura ${numeroSecuencial}: ${motivoLimpio}`,
            sesion.nombre,
          ],
        },
      ]),
    ];

    await db.batch(sentencias, "write");

    return NextResponse.json({
      ok: true,
      mensaje: `Factura ${numeroSecuencial} anulada y stock devuelto al inventario.`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error anulando factura." },
      { status: 500 }
    );
  }
}