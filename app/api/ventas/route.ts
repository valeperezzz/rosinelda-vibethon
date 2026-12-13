import { NextResponse } from "next/server";
import { getDb, initSchema } from "@/lib/db";
import { obtenerSesionActual } from "@/lib/auth";

interface ItemCarritoInput {
  producto_id: number;
  cantidad: number;
}

export async function GET() {
  try {
    await initSchema();
    const db = getDb();

    const ivaRes = await db.execute({
      sql: "SELECT valor FROM configuracion WHERE clave = 'iva_porcentaje'",
      args: [],
    });
    const ivaPorcentaje = Number(ivaRes.rows[0]?.valor ?? 15);

    const pagosRes = await db.execute(
      `SELECT p.id, p.venta_id, f.numero_secuencial AS factura_numero,
              p.metodo, p.monto_centavos, p.monto_recibido_centavos,
              p.vuelto_centavos, p.referencia, p.estado, p.detalle_estado, p.fecha
       FROM pagos p
       LEFT JOIN facturas f ON f.venta_id = p.venta_id
       ORDER BY p.id DESC`
    );

    const pagos = pagosRes.rows.map((r) => ({
      id: Number(r.id),
      venta_id: r.venta_id ? Number(r.venta_id) : null,
      factura_numero: r.factura_numero ? String(r.factura_numero) : null,
      metodo: String(r.metodo),
      monto_centavos: Number(r.monto_centavos),
      monto_recibido_centavos: Number(r.monto_recibido_centavos),
      vuelto_centavos: Number(r.vuelto_centavos),
      referencia: r.referencia ? String(r.referencia) : null,
      estado: String(r.estado),
      detalle_estado: r.detalle_estado ? String(r.detalle_estado) : "",
      fecha: String(r.fecha),
    }));

    return NextResponse.json({ iva_porcentaje: ivaPorcentaje, pagos });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error cargando configuración de ventas." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const sesion = await obtenerSesionActual();
    if (!sesion) {
      return NextResponse.json({ error: "Debes iniciar sesión para vender." }, { status: 401 });
    }

    await initSchema();
    const db = getDb();
    const body = await request.json();

    const items: ItemCarritoInput[] = Array.isArray(body.items) ? body.items : [];
    const descuentoCentavos = Math.max(0, Math.round(Number(body.descuento_centavos) || 0));
    const metodoPago = String(body.metodo_pago || "") as "efectivo" | "tarjeta" | "transferencia";
    const montoRecibidoCentavos = Math.max(0, Math.round(Number(body.monto_recibido_centavos) || 0));
    const numeroTarjeta = String(body.numero_tarjeta || "").replace(/[\s-]/g, "");
    const referenciaTransferencia = String(body.referencia || "").trim();

    const tipoCliente = body.tipo_cliente === "datos" ? "datos" : "consumidor_final";
    let clienteNombre = "Consumidor final";
    let clienteIdentificacion = "";
    const clienteDireccion = String(body.cliente_direccion || "").trim() || "Ibarra, Ecuador";

    if (tipoCliente === "datos") {
      clienteNombre = String(body.cliente_nombre || "").trim();
      clienteIdentificacion = String(body.cliente_identificacion || "").trim();

      if (!clienteNombre) {
        return NextResponse.json(
          { error: "Ingresa el nombre del cliente para emitir factura con datos." },
          { status: 400 }
        );
      }
      if (!/^\d{10}$/.test(clienteIdentificacion) || /^(\d)\1{9}$/.test(clienteIdentificacion)) {
        return NextResponse.json(
          { error: "Ingresa un número de cédula válido de 10 dígitos." },
          { status: 400 }
        );
      }
    }

    if (items.length === 0) {
      return NextResponse.json({ error: "El carrito está vacío." }, { status: 400 });
    }

    if (!["efectivo", "tarjeta", "transferencia"].includes(metodoPago)) {
      return NextResponse.json({ error: "Selecciona una forma de pago válida." }, { status: 400 });
    }

    // 1. Obtener IVA configurable
    const ivaRes = await db.execute({
      sql: "SELECT valor FROM configuracion WHERE clave = 'iva_porcentaje'",
      args: [],
    });
    const ivaPorcentaje = Number(ivaRes.rows[0]?.valor ?? 15);

    // 2. Validar productos activos y calcular subtotal exacto en centavos
    const productosRes = await db.execute(
      "SELECT id, nombre, precio_centavos, activo FROM productos"
    );
    const mapaProductos = new Map<
      number,
      { id: number; nombre: string; precio_centavos: number; activo: boolean }
    >();
    for (const r of productosRes.rows) {
      mapaProductos.set(Number(r.id), {
        id: Number(r.id),
        nombre: String(r.nombre),
        precio_centavos: Number(r.precio_centavos),
        activo: Number(r.activo) === 1,
      });
    }

    let subtotalCentavos = 0;
    const lineasVenta: {
      producto_id: number;
      producto_nombre: string;
      cantidad: number;
      precio_unitario_centavos: number;
      subtotal_centavos: number;
    }[] = [];

    for (const item of items) {
      const cant = Math.floor(Number(item.cantidad));
      if (!item.producto_id || cant <= 0) {
        return NextResponse.json({ error: "Cantidad inválida en el carrito." }, { status: 400 });
      }
      const prod = mapaProductos.get(Number(item.producto_id));
      if (!prod || !prod.activo) {
        return NextResponse.json(
          { error: "Uno de los productos del carrito no existe o fue desactivado." },
          { status: 400 }
        );
      }

      const lineaSub = prod.precio_centavos * cant;
      subtotalCentavos += lineaSub;
      lineasVenta.push({
        producto_id: prod.id,
        producto_nombre: prod.nombre,
        cantidad: cant,
        precio_unitario_centavos: prod.precio_centavos,
        subtotal_centavos: lineaSub,
      });
    }

    if (descuentoCentavos > subtotalCentavos) {
      return NextResponse.json(
        { error: "El descuento no puede superar el subtotal de la venta." },
        { status: 400 }
      );
    }

    const baseImponible = subtotalCentavos - descuentoCentavos;
    const ivaCentavos = Math.round((baseImponible * ivaPorcentaje) / 100);
    const totalCentavos = baseImponible + ivaCentavos;

    // 3. Verificar stock suficiente según las recetas de los productos vendidos
    const recetasRes = await db.execute(
      `SELECT r.producto_id, r.insumo_id, r.cantidad_requerida,
              i.nombre AS insumo_nombre, i.unidad, i.stock_actual
       FROM recetas r
       INNER JOIN insumos i ON i.id = r.insumo_id`
    );

    const consumoPorInsumo = new Map<
      number,
      { insumo_id: number; nombre: string; unidad: string; stock_actual: number; requerido: number }
    >();

    for (const linea of lineasVenta) {
      const recetasProducto = recetasRes.rows.filter(
        (r) => Number(r.producto_id) === linea.producto_id
      );
      for (const rec of recetasProducto) {
        const insumoId = Number(rec.insumo_id);
        const cantReq = Number(rec.cantidad_requerida) * linea.cantidad;
        const actual = consumoPorInsumo.get(insumoId);
        if (actual) {
          actual.requerido = Number((actual.requerido + cantReq).toFixed(4));
        } else {
          consumoPorInsumo.set(insumoId, {
            insumo_id: insumoId,
            nombre: String(rec.insumo_nombre),
            unidad: String(rec.unidad),
            stock_actual: Number(rec.stock_actual),
            requerido: Number(cantReq.toFixed(4)),
          });
        }
      }
    }

    for (const ins of consumoPorInsumo.values()) {
      if (ins.stock_actual < ins.requerido) {
        return NextResponse.json(
          {
            error: `Stock insuficiente de "${ins.nombre}" (disponible: ${ins.stock_actual} ${ins.unidad}, requerido: ${ins.requerido} ${ins.unidad}).`,
          },
          { status: 400 }
        );
      }
    }

    // 4. Evaluar pago simulado (Efectivo, Tarjeta o Transferencia)
    let vueltoCentavos = 0;
    let recibidoFinalCentavos = totalCentavos;
    let referenciaFinal: string | null = null;

    if (metodoPago === "efectivo") {
      if (montoRecibidoCentavos < totalCentavos) {
        return NextResponse.json(
          { error: "El efectivo recibido es menor al total a pagar." },
          { status: 400 }
        );
      }
      recibidoFinalCentavos = montoRecibidoCentavos;
      vueltoCentavos = montoRecibidoCentavos - totalCentavos;
      referenciaFinal = "Pago en efectivo en caja";
    } else if (metodoPago === "tarjeta") {
      if (numeroTarjeta.length < 4 || !/^\d+$/.test(numeroTarjeta)) {
        return NextResponse.json(
          { error: "Ingresa un número de tarjeta válido (solo dígitos)." },
          { status: 400 }
        );
      }
      const ultimos4 = numeroTarjeta.slice(-4);
      referenciaFinal = `Tarjeta **** ${ultimos4}`;

      // Regla de prueba: tarjetas terminadas en 0000 son rechazadas
      if (ultimos4 === "0000") {
        await db.execute({
          sql: `INSERT INTO pagos (venta_id, metodo, monto_centavos, monto_recibido_centavos, vuelto_centavos, referencia, estado, detalle_estado)
                VALUES (NULL, 'tarjeta', ?, 0, 0, ?, 'rechazado', 'Pago rechazado: tarjeta inválida o declinada')`,
          args: [totalCentavos, referenciaFinal],
        });

        return NextResponse.json(
          {
            error: "Pago rechazado por tarjeta inválida o declinada. Verifica los datos o intenta con otro método de pago.",
            rechazado: true,
          },
          { status: 402 }
        );
      }
    } else if (metodoPago === "transferencia") {
   const refNormalizada = referenciaTransferencia.toUpperCase();
   if (!/^(?:TRF-)?\d{6,12}$/.test(refNormalizada) || /^(?:TRF-)?0+$/.test(refNormalizada)) {
     return NextResponse.json(
       {
         error:
           "Formato de transferencia inválido. Ingresa de 6 a 12 dígitos o el formato TRF-XXXXXX (ej. 984512 o TRF-984512).",
       },
       { status: 400 }
     );
   }
   referenciaFinal = refNormalizada.startsWith("TRF-")
     ? refNormalizada
     : `TRF-${refNormalizada}`;
 }

    // 5. Transacción atómica en Turso
    const maxIdsRes = await db.batch(
      [
        "SELECT COALESCE(MAX(id), 0) + 1 AS next_venta FROM ventas",
        "SELECT COALESCE(MAX(id), 0) + 1 AS next_factura FROM facturas",
      ],
      "read"
    );

    const nextVentaId = Number(maxIdsRes[0].rows[0]?.next_venta || 1);
    const nextFacturaId = Number(maxIdsRes[1].rows[0]?.next_factura || 1);
    const numeroSecuencial = `001-001-${String(nextFacturaId).padStart(7, "0")}`;

    const sentencias = [
      {
        sql: `INSERT INTO ventas (id, usuario_id, subtotal_centavos, descuento_centavos, iva_porcentaje, iva_centavos, total_centavos, estado)
              VALUES (?, ?, ?, ?, ?, ?, ?, 'completada')`,
        args: [
          nextVentaId,
          sesion.id,
          subtotalCentavos,
          descuentoCentavos,
          ivaPorcentaje,
          ivaCentavos,
          totalCentavos,
        ],
      },
      ...lineasVenta.map((l) => ({
        sql: `INSERT INTO venta_detalles (venta_id, producto_id, producto_nombre, cantidad, precio_unitario_centavos, subtotal_centavos)
              VALUES (?, ?, ?, ?, ?, ?)`,
        args: [
          nextVentaId,
          l.producto_id,
          l.producto_nombre,
          l.cantidad,
          l.precio_unitario_centavos,
          l.subtotal_centavos,
        ],
      })),
      {
        sql: `INSERT INTO pagos (venta_id, metodo, monto_centavos, monto_recibido_centavos, vuelto_centavos, referencia, estado, detalle_estado)
              VALUES (?, ?, ?, ?, ?, ?, 'aprobado', 'Pago aprobado correctamente')`,
        args: [
          nextVentaId,
          metodoPago,
          totalCentavos,
          recibidoFinalCentavos,
          vueltoCentavos,
          referenciaFinal,
        ],
      },
      {
        sql: `INSERT INTO facturas (id, numero_secuencial, venta_id, cliente_nombre, cliente_identificacion, cliente_direccion, estado)
              VALUES (?, ?, ?, ?, ?, ?, 'emitida')`,
        args: [
          nextFacturaId,
          numeroSecuencial,
          nextVentaId,
          clienteNombre,
          clienteIdentificacion,
          clienteDireccion,
        ],
      },
      ...Array.from(consumoPorInsumo.values()).flatMap((ins) => [
        {
          sql: "UPDATE insumos SET stock_actual = ROUND(stock_actual - ?, 4) WHERE id = ?",
          args: [ins.requerido, ins.insumo_id],
        },
        {
          sql: `INSERT INTO movimientos_inventario (insumo_id, tipo, cantidad, motivo, usuario_nombre)
                VALUES (?, 'salida_venta', ?, ?, ?)`,
          args: [
            ins.insumo_id,
            ins.requerido,
            `Venta #${nextVentaId} • Factura ${numeroSecuencial}`,
            sesion.nombre,
          ],
        },
      ]),
    ];

    await db.batch(sentencias, "write");

    return NextResponse.json({
      ok: true,
      venta_id: nextVentaId,
      factura: {
        id: nextFacturaId,
        numero_secuencial: numeroSecuencial,
        cliente_nombre: clienteNombre,
        cliente_identificacion: clienteIdentificacion,
        subtotal_centavos: subtotalCentavos,
        descuento_centavos: descuentoCentavos,
        iva_porcentaje: ivaPorcentaje,
        iva_centavos: ivaCentavos,
        total_centavos: totalCentavos,
        metodo_pago: metodoPago,
        referencia: referenciaFinal,
        monto_recibido_centavos: recibidoFinalCentavos,
        vuelto_centavos: vueltoCentavos,
        items: lineasVenta,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error procesando la venta." },
      { status: 500 }
    );
  }
}