import { NextResponse } from "next/server";
import { getDb, initSchema } from "@/lib/db";

export async function GET() {
  try {
    await initSchema();
    const db = getDb();

    const facRes = await db.execute(
      `SELECT f.id, f.numero_secuencial, f.venta_id, f.cliente_nombre,
              f.cliente_identificacion, f.cliente_direccion, f.estado,
              f.motivo_anulacion, f.fecha,
              v.subtotal_centavos, v.descuento_centavos, v.iva_porcentaje,
              v.iva_centavos, v.total_centavos,
              u.nombre AS cajero_nombre,
              p.metodo AS metodo_pago, p.referencia, p.monto_recibido_centavos, p.vuelto_centavos
       FROM facturas f
       INNER JOIN ventas v ON v.id = f.venta_id
       INNER JOIN usuarios u ON u.id = v.usuario_id
       LEFT JOIN pagos p ON p.venta_id = v.id AND p.estado IN ('aprobado', 'anulado')       ORDER BY f.id DESC`
    );

    const detRes = await db.execute(
      `SELECT venta_id, producto_nombre, cantidad, precio_unitario_centavos, subtotal_centavos
       FROM venta_detalles`
    );

    const detallesPorVenta = new Map<
      number,
      {
        producto_nombre: string;
        cantidad: number;
        precio_unitario_centavos: number;
        subtotal_centavos: number;
      }[]
    >();

    for (const d of detRes.rows) {
      const vId = Number(d.venta_id);
      const arr = detallesPorVenta.get(vId) || [];
      arr.push({
        producto_nombre: String(d.producto_nombre),
        cantidad: Number(d.cantidad),
        precio_unitario_centavos: Number(d.precio_unitario_centavos),
        subtotal_centavos: Number(d.subtotal_centavos),
      });
      detallesPorVenta.set(vId, arr);
    }

    const facturas = facRes.rows.map((r) => {
      const ventaId = Number(r.venta_id);
      return {
        id: Number(r.id),
        numero_secuencial: String(r.numero_secuencial),
        venta_id: ventaId,
        cliente_nombre: String(r.cliente_nombre),
        cliente_identificacion: String(r.cliente_identificacion),
        cliente_direccion: String(r.cliente_direccion),
        estado: String(r.estado),
        motivo_anulacion: r.motivo_anulacion ? String(r.motivo_anulacion) : null,
        fecha: String(r.fecha),
        subtotal_centavos: Number(r.subtotal_centavos),
        descuento_centavos: Number(r.descuento_centavos),
        iva_porcentaje: Number(r.iva_porcentaje),
        iva_centavos: Number(r.iva_centavos),
        total_centavos: Number(r.total_centavos),
        cajero_nombre: String(r.cajero_nombre),
        metodo_pago: r.metodo_pago ? String(r.metodo_pago) : "efectivo",
        referencia: r.referencia ? String(r.referencia) : null,
        monto_recibido_centavos: Number(r.monto_recibido_centavos || 0),
        vuelto_centavos: Number(r.vuelto_centavos || 0),
        items: detallesPorVenta.get(ventaId) || [],
      };
    });

    return NextResponse.json({ facturas });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error cargando facturas." },
      { status: 500 }
    );
  }
}