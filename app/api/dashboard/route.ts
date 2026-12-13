import { NextResponse } from "next/server";
import { getDb, initSchema } from "@/lib/db";
import { obtenerSesionActual } from "@/lib/auth";

export async function GET() {
  try {
    const sesion = await obtenerSesionActual();
    if (!sesion || sesion.rol !== "admin") {
      return NextResponse.json({ error: "No autorizado." }, { status: 403 });
    }

    await initSchema();
    const db = getDb();

    // 1. KPIs globales de ventas y facturación
    const resumenVentasRes = await db.execute(
      `SELECT
         COUNT(CASE WHEN estado = 'completada' THEN 1 END) AS total_ventas,
         COALESCE(SUM(CASE WHEN estado = 'completada' THEN total_centavos ELSE 0 END), 0) AS ingresos_centavos,
         COALESCE(SUM(CASE WHEN estado = 'completada' THEN iva_centavos ELSE 0 END), 0) AS iva_recaudado_centavos,
         COALESCE(SUM(CASE WHEN estado = 'completada' THEN descuento_centavos ELSE 0 END), 0) AS descuentos_centavos,
         COUNT(CASE WHEN estado = 'anulada' THEN 1 END) AS ventas_anuladas
       FROM ventas`
    );

    // 2. Desglose por método de pago aprobado
    const metodosRes = await db.execute(
      `SELECT metodo, COUNT(*) AS cantidad, COALESCE(SUM(monto_centavos), 0) AS total_centavos
       FROM pagos
       WHERE estado = 'aprobado'
       GROUP BY metodo
       ORDER BY total_centavos DESC`
    );

    // 3. Top 5 productos más vendidos (solo ventas completadas)
    const topProductosRes = await db.execute(
      `SELECT d.producto_nombre,
              SUM(d.cantidad) AS unidades_vendidas,
              SUM(d.subtotal_centavos) AS recaudado_centavos
       FROM venta_detalles d
       INNER JOIN ventas v ON v.id = d.venta_id
       WHERE v.estado = 'completada'
       GROUP BY d.producto_nombre
       ORDER BY unidades_vendidas DESC, recaudado_centavos DESC
       LIMIT 5`
    );

    // 4. Últimas 6 facturas emitidas
    const ultimasVentasRes = await db.execute(
      `SELECT f.numero_secuencial, f.cliente_nombre, f.estado, f.fecha,
              v.total_centavos, u.nombre AS cajero_nombre, p.metodo AS metodo_pago
       FROM facturas f
       INNER JOIN ventas v ON v.id = f.venta_id
       INNER JOIN usuarios u ON u.id = v.usuario_id
       LEFT JOIN pagos p ON p.venta_id = v.id
       ORDER BY f.id DESC
       LIMIT 6`
    );

    // 5. Estado del catálogo e insumos con stock bajo
    const prodActivosRes = await db.execute(
      "SELECT COUNT(*) AS activos FROM productos WHERE activo = 1"
    );
    const insumosBajosRes = await db.execute(
      `SELECT id, nombre, unidad, stock_actual, stock_minimo
       FROM insumos
       WHERE stock_actual <= stock_minimo
       ORDER BY (stock_actual - stock_minimo) ASC`
    );

    // 6. Configuración de IVA actual
    const ivaRes = await db.execute({
      sql: "SELECT valor FROM configuracion WHERE clave = 'iva_porcentaje'",
      args: [],
    });

    const rowVentas = resumenVentasRes.rows[0];
    const totalVentas = Number(rowVentas?.total_ventas || 0);
    const ingresosCentavos = Number(rowVentas?.ingresos_centavos || 0);

    return NextResponse.json({
      kpis: {
        total_ventas: totalVentas,
        ingresos_centavos: ingresosCentavos,
        iva_recaudado_centavos: Number(rowVentas?.iva_recaudado_centavos || 0),
        descuentos_centavos: Number(rowVentas?.descuentos_centavos || 0),
        ventas_anuladas: Number(rowVentas?.ventas_anuladas || 0),
        ticket_promedio_centavos: totalVentas > 0 ? Math.round(ingresosCentavos / totalVentas) : 0,
        productos_activos: Number(prodActivosRes.rows[0]?.activos || 0),
      },
      metodos_pago: metodosRes.rows.map((r) => ({
        metodo: String(r.metodo),
        cantidad: Number(r.cantidad),
        total_centavos: Number(r.total_centavos),
      })),
      top_productos: topProductosRes.rows.map((r) => ({
        producto_nombre: String(r.producto_nombre),
        unidades_vendidas: Number(r.unidades_vendidas),
        recaudado_centavos: Number(r.recaudado_centavos),
      })),
      ultimas_ventas: ultimasVentasRes.rows.map((r) => ({
        numero_secuencial: String(r.numero_secuencial),
        cliente_nombre: String(r.cliente_nombre),
        estado: String(r.estado),
        fecha: String(r.fecha),
        total_centavos: Number(r.total_centavos),
        cajero_nombre: String(r.cajero_nombre),
        metodo_pago: r.metodo_pago ? String(r.metodo_pago) : "efectivo",
      })),
      insumos_bajos: insumosBajosRes.rows.map((r) => ({
        id: Number(r.id),
        nombre: String(r.nombre),
        unidad: String(r.unidad),
        stock_actual: Number(r.stock_actual),
        stock_minimo: Number(r.stock_minimo),
      })),
      iva_porcentaje: Number(ivaRes.rows[0]?.valor ?? 15),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error cargando panel gerencial." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const sesion = await obtenerSesionActual();
    if (!sesion || sesion.rol !== "admin") {
      return NextResponse.json({ error: "No autorizado." }, { status: 403 });
    }

    const { iva_porcentaje } = await request.json();
    const nuevoIva = Number(iva_porcentaje);

    if (isNaN(nuevoIva) || nuevoIva < 0 || nuevoIva > 30) {
      return NextResponse.json(
        { error: "Ingresa un porcentaje de IVA válido entre 0% y 30%." },
        { status: 400 }
      );
    }

    await initSchema();
    const db = getDb();
    await db.execute({
      sql: `INSERT INTO configuracion (clave, valor)
            VALUES ('iva_porcentaje', ?)
            ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor`,
      args: [String(nuevoIva)],
    });

    return NextResponse.json({ ok: true, iva_porcentaje: nuevoIva });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error guardando configuración." },
      { status: 500 }
    );
  }
}