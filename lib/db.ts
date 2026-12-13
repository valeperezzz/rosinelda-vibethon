import { createClient, Client } from "@libsql/client";

let client: Client | null = null;

export function getDb(): Client {
  if (!client) {
    const url = process.env.TURSO_DATABASE_URL;
    const authToken = process.env.TURSO_AUTH_TOKEN;

    if (!url || !authToken) {
      throw new Error("Faltan TURSO_DATABASE_URL o TURSO_AUTH_TOKEN en las variables de entorno.");
    }

    client = createClient({ url, authToken });
  }
  return client;
}

export async function initSchema() {
  const db = getDb();

  await db.batch(
    [
      `CREATE TABLE IF NOT EXISTS usuarios (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        usuario TEXT NOT NULL UNIQUE,
        password TEXT NOT NULL,
        rol TEXT NOT NULL CHECK(rol IN ('admin', 'cajero')),
        activo INTEGER NOT NULL DEFAULT 1
      )`,
      `CREATE TABLE IF NOT EXISTS configuracion (
        clave TEXT PRIMARY KEY,
        valor TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS productos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        descripcion TEXT NOT NULL,
        categoria TEXT NOT NULL,
        precio_centavos INTEGER NOT NULL,
        imagen_url TEXT NOT NULL,
        activo INTEGER NOT NULL DEFAULT 1,
        creado_en DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,
      `CREATE TABLE IF NOT EXISTS insumos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        unidad TEXT NOT NULL,
        stock_actual REAL NOT NULL DEFAULT 0,
        stock_minimo REAL NOT NULL DEFAULT 0,
        creado_en DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,
      `CREATE TABLE IF NOT EXISTS recetas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        producto_id INTEGER NOT NULL,
        insumo_id INTEGER NOT NULL,
        cantidad_requerida REAL NOT NULL,
        UNIQUE(producto_id, insumo_id),
        FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE CASCADE,
        FOREIGN KEY (insumo_id) REFERENCES insumos(id) ON DELETE CASCADE
      )`,
      `CREATE TABLE IF NOT EXISTS movimientos_inventario (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        insumo_id INTEGER NOT NULL,
        tipo TEXT NOT NULL CHECK(tipo IN ('entrada', 'salida_venta', 'reversion_anulacion')),
        cantidad REAL NOT NULL,
        motivo TEXT NOT NULL,
        usuario_nombre TEXT NOT NULL DEFAULT 'Sistema',
        fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (insumo_id) REFERENCES insumos(id)
      )`,
      `CREATE TABLE IF NOT EXISTS ventas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        usuario_id INTEGER NOT NULL,
        subtotal_centavos INTEGER NOT NULL,
        descuento_centavos INTEGER NOT NULL DEFAULT 0,
        iva_porcentaje INTEGER NOT NULL DEFAULT 15,
        iva_centavos INTEGER NOT NULL,
        total_centavos INTEGER NOT NULL,
        estado TEXT NOT NULL DEFAULT 'completada' CHECK(estado IN ('completada', 'anulada')),
        fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
      )`,
      `CREATE TABLE IF NOT EXISTS venta_detalles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        venta_id INTEGER NOT NULL,
        producto_id INTEGER NOT NULL,
        producto_nombre TEXT NOT NULL,
        cantidad INTEGER NOT NULL,
        precio_unitario_centavos INTEGER NOT NULL,
        subtotal_centavos INTEGER NOT NULL,
        FOREIGN KEY (venta_id) REFERENCES ventas(id),
        FOREIGN KEY (producto_id) REFERENCES productos(id)
      )`,
      `CREATE TABLE IF NOT EXISTS pagos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        venta_id INTEGER REFERENCES ventas(id),
        metodo TEXT NOT NULL,
        monto_centavos INTEGER NOT NULL,
        monto_recibido_centavos INTEGER NOT NULL DEFAULT 0,
        vuelto_centavos INTEGER NOT NULL DEFAULT 0,
        referencia TEXT,
        estado TEXT NOT NULL CHECK (estado IN ('aprobado', 'rechazado', 'anulado')),
        detalle_estado TEXT,
        fecha TEXT NOT NULL DEFAULT (datetime('now', '-5 hours'))
      )`,
      `CREATE TABLE IF NOT EXISTS facturas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        numero_secuencial TEXT NOT NULL UNIQUE,
        venta_id INTEGER NOT NULL UNIQUE,
        cliente_nombre TEXT NOT NULL,
        cliente_identificacion TEXT NOT NULL,
        cliente_direccion TEXT NOT NULL DEFAULT 'Ibarra, Ecuador',
        estado TEXT NOT NULL DEFAULT 'emitida' CHECK(estado IN ('emitida', 'anulada')),
        motivo_anulacion TEXT,
        fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (venta_id) REFERENCES ventas(id)
      )`,
      `CREATE TABLE IF NOT EXISTS promociones (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        titulo TEXT NOT NULL,
        descripcion TEXT NOT NULL,
        descuento_porcentaje INTEGER NOT NULL DEFAULT 0,
        imagen_url TEXT NOT NULL,
        activa INTEGER NOT NULL DEFAULT 1
      )`,
    ],
    "write"
  );
  // Migrar restricción CHECK de pagos en bases existentes para permitir 'anulado'
  const tablaPagosRes = await db.execute(
    "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'pagos'"
  );
  const sqlPagos = String(tablaPagosRes.rows[0]?.sql || "");
  if (sqlPagos && !sqlPagos.includes("'anulado'")) {
    await db.batch(
      [
        `CREATE TABLE pagos_nueva (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          venta_id INTEGER REFERENCES ventas(id),
          metodo TEXT NOT NULL,
          monto_centavos INTEGER NOT NULL,
          monto_recibido_centavos INTEGER NOT NULL DEFAULT 0,
          vuelto_centavos INTEGER NOT NULL DEFAULT 0,
          referencia TEXT,
          estado TEXT NOT NULL CHECK (estado IN ('aprobado', 'rechazado', 'anulado')),
          detalle_estado TEXT,
          fecha TEXT NOT NULL DEFAULT (datetime('now', '-5 hours'))
        )`,
        `INSERT INTO pagos_nueva (id, venta_id, metodo, monto_centavos, monto_recibido_centavos, vuelto_centavos, referencia, estado, detalle_estado, fecha)
         SELECT id, venta_id, metodo, monto_centavos, monto_recibido_centavos, vuelto_centavos, referencia, estado, detalle_estado, fecha FROM pagos`,
        "DROP TABLE pagos",
        "ALTER TABLE pagos_nueva RENAME TO pagos",
      ],
      "write"
    );
  }
  // Renombrar categoría Sabores -> Helados y eliminar Conos
  await db.execute(
    "UPDATE productos SET categoria = 'Helados' WHERE LOWER(TRIM(categoria)) IN ('sabores', 'conos')"
  );
}

