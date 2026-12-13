import { NextResponse } from "next/server";
import { getDb, initSchema } from "@/lib/db";
import { obtenerSesionActual } from "@/lib/auth";

function obtenerFechaEcuadorHoy(): string {
  const ahoraEcuador = new Date(Date.now() - 5 * 60 * 60 * 1000);
  return ahoraEcuador.toISOString().slice(0, 10);
}

function sumarDias(fechaStr: string, dias: number): string {
  const base = new Date(`${fechaStr}T12:00:00Z`);
  base.setUTCDate(base.getUTCDate() + dias);
  return base.toISOString().slice(0, 10);
}

export async function GET(request: Request) {
  try {
    const sesion = await obtenerSesionActual();
    if (!sesion || sesion.rol !== "admin") {
      return NextResponse.json({ error: "No autorizado." }, { status: 403 });
    }

    await initSchema();
    const db = getDb();

    const fechaHoy = obtenerFechaEcuadorHoy();
    const { searchParams } = new URL(request.url);
    const fechaParam = searchParams.get("fecha") || "";
    const fechaDiaSeleccionado = /^\d{4}-\d{2}-\d{2}$/.test(fechaParam)
      ? fechaParam
      : fechaHoy;

    const intervaloParam = searchParams.get("intervalo");
    const intervalo: "dia" | "semana" | "mes" =
      intervaloParam === "semana" || intervaloParam === "mes" ? intervaloParam : "dia";

    // SECCIÓN 1: INFORMACIÓN DEL DÍA (usa fechaDiaSeleccionado)
    const fechaAyer = sumarDias(fechaDiaSeleccionado, -1);
    const fechaHace7Dias = sumarDias(fechaDiaSeleccionado, -7);

    const ingresosDiaRes = await db.execute({
      sql: `SELECT
              COUNT(*) AS ventas_dia,
              COALESCE(SUM(total_centavos), 0) AS ingresos_centavos,
              COALESCE(SUM(iva_centavos), 0) AS iva_centavos
            FROM ventas
            WHERE estado = 'completada' AND substr(fecha, 1, 10) = ?`,
      args: [fechaDiaSeleccionado],
    });

    const ingresosAyerRes = await db.execute({
      sql: `SELECT COALESCE(SUM(total_centavos), 0) AS ingresos_centavos
            FROM ventas
            WHERE estado = 'completada' AND substr(fecha, 1, 10) = ?`,
      args: [fechaAyer],
    });

    const ingresosSemanaAntRes = await db.execute({
      sql: `SELECT COALESCE(SUM(total_centavos), 0) AS ingresos_centavos
            FROM ventas
            WHERE estado = 'completada' AND substr(fecha, 1, 10) = ?`,
      args: [fechaHace7Dias],
    });

    const ingresosDiaCentavos = Number(ingresosDiaRes.rows[0]?.ingresos_centavos || 0);
    const ivaDiaCentavos = Number(ingresosDiaRes.rows[0]?.iva_centavos || 0);
    const ventasDiaCount = Number(ingresosDiaRes.rows[0]?.ventas_dia || 0);
    const ingresosAyerCentavos = Number(ingresosAyerRes.rows[0]?.ingresos_centavos || 0);
    const ingresosSemAntCentavos = Number(ingresosSemanaAntRes.rows[0]?.ingresos_centavos || 0);

    const calcularVariacionPct = (actual: number, previo: number): number => {
      if (previo <= 0) return actual > 0 ? 100 : 0;
      return Math.round(((actual - previo) / previo) * 1000) / 10;
    };

    const metodosRes = await db.execute({
      sql: `SELECT p.metodo, COUNT(*) AS cantidad, COALESCE(SUM(p.monto_centavos), 0) AS total_centavos
            FROM pagos p
            INNER JOIN ventas v ON v.id = p.venta_id
            WHERE p.estado = 'aprobado' AND v.estado = 'completada' AND substr(v.fecha, 1, 10) = ?
            GROUP BY p.metodo
            ORDER BY total_centavos DESC`,
      args: [fechaDiaSeleccionado],
    });

    // SECCIÓN 2: PANEL GENERAL (siempre anclado a fechaHoy)
    const fechaInicioSemanaHoy = sumarDias(fechaHoy, -6);
    const fechaInicioMesHoy = sumarDias(fechaHoy, -29);
    const fechaDesdeIntervalo =
      intervalo === "mes"
        ? fechaInicioMesHoy
        : intervalo === "semana"
          ? fechaInicioSemanaHoy
          : fechaHoy;

    const topProductosRes = await db.execute({
      sql: `SELECT d.producto_nombre,
                   SUM(d.cantidad) AS unidades_vendidas,
                   SUM(d.subtotal_centavos) AS recaudado_centavos
            FROM venta_detalles d
            INNER JOIN ventas v ON v.id = d.venta_id
            WHERE v.estado = 'completada'
              AND substr(v.fecha, 1, 10) BETWEEN ? AND ?
            GROUP BY d.producto_nombre
            ORDER BY unidades_vendidas DESC, recaudado_centavos DESC
            LIMIT 5`,
      args: [fechaDesdeIntervalo, fechaHoy],
    });

    const bajaRotacionRes = await db.execute({
      sql: `SELECT p.id, p.nombre, p.categoria, p.precio_centavos,
                   COALESCE(SUM(CASE WHEN v.estado = 'completada' AND substr(v.fecha, 1, 10) BETWEEN ? AND ? THEN d.cantidad ELSE 0 END), 0) AS unidades_30d
            FROM productos p
            LEFT JOIN venta_detalles d ON d.producto_id = p.id
            LEFT JOIN ventas v ON v.id = d.venta_id
            WHERE p.activo = 1
            GROUP BY p.id, p.nombre, p.categoria, p.precio_centavos
            ORDER BY unidades_30d ASC, p.precio_centavos DESC
            LIMIT 5`,
      args: [fechaInicioMesHoy, fechaHoy],
    });

    // Alertas de stock bajo + Sobrestock de fruta fresca basado únicamente en el consumo de HOY
    const insumosRes = await db.execute({
      sql: `SELECT i.id, i.nombre, i.unidad, i.stock_actual, i.stock_minimo,
                   COALESCE((
                     SELECT SUM(m.cantidad)
                     FROM movimientos_inventario m
                     WHERE m.insumo_id = i.id
                       AND m.tipo = 'salida_venta'
                       AND substr(m.fecha, 1, 10) = ?
                   ), 0) AS consumo_hoy
            FROM insumos i
            ORDER BY i.nombre ASC`,
      args: [fechaHoy],
    });

    const insumosBajos = [];
    const sobrestockFruta = [];
    const palabrasFruta = [
      "mora",
      "taxo",
      "naranjilla",
      "guanabana",
      "guanábana",
      "fruta",
      "pulpa",
      "fresa",
      "mango",
      "maracuya",
      "maracuyá",
      "coco",
      "piña",
      "limon",
      "limón",
    ];

    for (const r of insumosRes.rows) {
      const id = Number(r.id);
      const nombre = String(r.nombre);
      const unidad = String(r.unidad);
      const stockActual = Number(r.stock_actual);
      const stockMinimo = Number(r.stock_minimo);
      const consumoHoy = Number(r.consumo_hoy || 0);

      if (stockActual <= stockMinimo) {
        insumosBajos.push({
          id,
          nombre,
          unidad,
          stock_actual: stockActual,
          stock_minimo: stockMinimo,
        });
      }

      const nombreLower = nombre.toLowerCase();
      const esFrutaFresca = palabrasFruta.some((p) => nombreLower.includes(p));
      if (esFrutaFresca && stockActual > stockMinimo) {
        const diasCoberturaHoy =
          consumoHoy > 0 ? Math.round(stockActual / consumoHoy) : 999;

        if (consumoHoy === 0 || diasCoberturaHoy > 15) {
          sobrestockFruta.push({
            id,
            nombre,
            unidad,
            stock_actual: stockActual,
            stock_minimo: stockMinimo,
            consumo_hoy: consumoHoy,
            dias_cobertura: diasCoberturaHoy,
          });
        }
      }
    }

    const ivaRes = await db.execute({
      sql: "SELECT valor FROM configuracion WHERE clave = 'iva_porcentaje'",
      args: [],
    });

    return NextResponse.json({
      fecha_hoy: fechaHoy,
      fecha_seleccionada: fechaDiaSeleccionado,
      intervalo,
      ingresos: {
        hoy_centavos: ingresosDiaCentavos,
        iva_centavos: ivaDiaCentavos,
        ventas_count: ventasDiaCount,
        ticket_promedio_centavos:
          ventasDiaCount > 0 ? Math.round(ingresosDiaCentavos / ventasDiaCount) : 0,
        ayer_centavos: ingresosAyerCentavos,
        semana_anterior_centavos: ingresosSemAntCentavos,
        variacion_diaria_pct: calcularVariacionPct(ingresosDiaCentavos, ingresosAyerCentavos),
        variacion_semanal_pct: calcularVariacionPct(ingresosDiaCentavos, ingresosSemAntCentavos),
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
      baja_rotacion: bajaRotacionRes.rows.map((r) => ({
        id: Number(r.id),
        nombre: String(r.nombre),
        categoria: String(r.categoria),
        precio_centavos: Number(r.precio_centavos),
        unidades_30d: Number(r.unidades_30d),
      })),
      insumos_bajos: insumosBajos,
      sobrestock_fruta: sobrestockFruta,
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