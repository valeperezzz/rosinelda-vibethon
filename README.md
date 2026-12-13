# Heladería La Rosinelda — Plataforma Integral de Gestión y Sitio Promocional

Sistema web full-stack desarrollado para **Heladería La Rosinelda** (Ibarra, Imbabura — tradición artesanal desde 1988) en el marco del **VibeThon 2026 (IEEE Computer Society UTN SBC)**.

La plataforma unifica en una sola aplicación la **operación interna del local** (catálogo con fotografía real, inventario por recetas con kardex, punto de venta táctil, pasarela de pago simulada, facturación secuencial anulable, gestión de promociones y panel gerencial en vivo) con el **sitio promocional público**, sincronizado en tiempo real con la base de datos en la nube.

---

## Tabla de Contenidos

1. [Arquitectura y Stack Tecnológico](#1-arquitectura-y-stack-tecnológico)
2. [Estructura del Proyecto](#2-estructura-del-proyecto)
3. [Roles de Usuario y Control de Acceso](#3-roles-de-usuario-y-control-de-acceso)
4. [Funcionamiento Detallado por Módulo](#4-funcionamiento-detallado-por-módulo)
5. [Reglas de Negocio e Integridad Financiera](#5-reglas-de-negocio-e-integridad-financiera)
6. [Modelo Relacional de Base de Datos (Turso)](#6-modelo-relacional-de-base-de-datos-turso)
7. [Instalación y Ejecución Local](#7-instalación-y-ejecución-local)
8. [Guía de Pruebas y Credenciales de Demostración](#8-guía-de-pruebas-y-credenciales-de-demostración)
9. [Uso Responsable de Inteligencia Artificial](#9-uso-responsable-de-inteligencia-artificial)

---

## 1. Arquitectura y Stack Tecnológico

* **Framework Full-Stack:** Next.js (App Router) con React, TypeScript y Tailwind CSS.
* **Base de Datos Relacional en la Nube:** Turso (libSQL / SQLite distribuido) con ejecución de transacciones atómicas mediante `db.batch` y migración automática de esquema al iniciar (`initSchema`).
* **Almacenamiento Multimedia:** Vercel Blob para la subida y distribución CDN de fotografías reales de productos.
* **Autenticación y Seguridad:** Sesiones firmadas con cookies `HttpOnly` y validación de rol en servidor (`admin` / `cajero`) en cada endpoint protegido.
* **Identidad Visual (Vibe Pack):** Paleta institucional de 7 colores (`#61340E` cacao oscuro, `#875C38` canela, `#D9C090` crema barquillo, `#BB1F34` mora artesanal, `#FBD356` taxo dorado, `#7DCBE3` cielo ibarreño y `#FFFFFF`), logotipo vectorial SVG y diseño responsivo adaptable a escritorio, tablet y móvil.
* **Despliegue en Producción:** Vercel.

---

## 2. Estructura del Proyecto

```text
rosinelda-vibethon/
├── app/
│   ├── page.tsx                            # Módulo 8: Sitio promocional público (carta y promociones en vivo)
│   ├── login/page.tsx                      # Módulo 1: Inicio de sesión con acceso rápido por rol
│   ├── gestion/
│   │   ├── layout.tsx                      # Contenedor protegido con verificación de sesión
│   │   ├── page.tsx                        # Redirección / vista principal del Panel Gerencial
│   │   ├── dashboard/page.tsx              # Módulo 6: Panel gerencial en vivo (KPIs, rankings e IVA)
│   │   ├── catalogo/page.tsx               # Gestión de productos, precios en centavos y fotos en Vercel Blob
│   │   ├── inventario/page.tsx             # Módulo 5: Insumos, alertas de stock, recetas y kardex
│   │   ├── pos/page.tsx                    # Módulos 2 y 3: Punto de venta y cobro simulado
│   │   ├── facturas/
│   │   │   ├── page.tsx                    # Módulo 4: Consulta, impresión y anulación de facturas
│   │   │   └── pagos/page.tsx              # Submódulo: Auditoría de pagos (aprobados, rechazados y anulados)
│   │   └── promociones/page.tsx            # Módulo 7: Administración de promociones y ofertas vigentes
│   └── api/
│       ├── auth/                           # Login, logout y consulta de sesión actual (/me)
│       ├── productos/                      # CRUD de productos del catálogo
│       ├── upload/                         # Carga de imágenes a Vercel Blob
│       ├── insumos/                        # Gestión de materia prima, ingresos y movimientos kardex
│       ├── recetas/                        # Configuración de insumos consumidos por producto
│       ├── ventas/                         # Motor transaccional de cobro, validación de stock y facturación
│       ├── facturas/                       # Listado de comprobantes y endpoint de anulación atómica
│       ├── promociones/                    # CRUD y activación/pausa de promociones
│       └── dashboard/                      # Métricas consolidadas y actualización dinámica del IVA
├── components/
│   └── SidebarGestion.tsx                  # Menú lateral responsivo filtrado dinámicamente según rol
├── lib/
│   ├── db.ts                               # Conexión a Turso, creación de tablas, migraciones y datos semilla
│   └── auth.ts                             # Firma/verificación de tokens de sesión y cookies
└── public/
    └── rosinelda-logo.svg                  # Logotipo oficial de Heladería La Rosinelda
```

---

## 3. Roles de Usuario y Control de Acceso

El sistema cuenta con dos perfiles operativos diferenciados tanto en la interfaz de navegación como en las rutas de API:

| Rol | Módulos Habilitados | Permisos Clave |
| :--- | :--- | :--- |
| **Administrador (`admin`)** | Panel Gerencial, Catálogo, Inventario y Recetas, Punto de Venta, Facturación, Registro de Pagos y Promociones | Control total: crear/editar productos, subir fotos, registrar compras de insumos, configurar recetas, anular facturas, modificar el porcentaje de IVA y publicar/pausar promociones. |
| **Cajero (`cajero`)** | Punto de Venta, Facturación y Registro de Pagos | Operación de caja: consultar disponibilidad en vivo, armar pedidos, procesar cobros en efectivo/tarjeta/transferencia y consultar o imprimir comprobantes. |

---

## 4. Funcionamiento Detallado por Módulo

### Módulo 1: Autenticación y Control de Acceso (`/login`)
* Valida credenciales contra la tabla `usuarios` y emite una cookie de sesión `HttpOnly`.
* Si un usuario no autenticado intenta acceder a cualquier ruta bajo `/gestion/*`, es redirigido automáticamente a `/login`.
* Si un `cajero` intenta navegar por URL a rutas administrativas (`/gestion/dashboard`, `/gestion/catalogo`, `/gestion/inventario`, `/gestion/promociones`), el sistema lo redirige a `/gestion/pos`.

### Módulos 2 y 3: Punto de Venta y Cobro Simulado (`/gestion/pos`)
* **Disponibilidad preventiva en vivo (`Disp: X`):** Cada tarjeta de producto calcula en tiempo real cuántas unidades se pueden preparar cruzando el stock actual de los insumos (`insumos.stock_actual`) con los ingredientes definidos en su receta (`recetas.cantidad_requerida`). Si un insumo se agota, el producto se bloquea (`Sin Stock`) e impide agregar más unidades de las disponibles.
* **Tipo de comprobante:** Permite alternar entre **Consumidor Final** (sin requerir datos adicionales ni mostrar números de identificación innecesarios) y **Datos para Facturación** (despliega nombre completo y valida que la cédula tenga exactamente 10 dígitos numéricos).
* **Cálculo exacto:** Permite aplicar descuentos en dólares y calcula Subtotal, IVA configurable (15% por defecto) y Total.
* **Pasarela de pago simulada:**
  * **Efectivo:** Solicita el monto recibido y calcula automáticamente el vuelto a entregar.
  * **Tarjeta:** Simula autorización bancaria. Las tarjetas terminadas en `0000` se rechazan automáticamente, registran el intento fallido en la tabla `pagos` (`estado = 'rechazado'`) y mantienen abierto el carrito sin descontar inventario.
  * **Transferencia:** Exige un comprobante bancario válido de 6 a 12 dígitos o con prefijo `TRF-` (ej. `984512` o `TRF-984512`).

### Módulo 4: Facturación Secuencial y Registro de Pagos (`/gestion/facturas` y `/gestion/facturas/pagos`)
* **Numeración secuencial única:** Cada venta aprobada genera un comprobante con formato `001-001-0000001`.
* **Impresión limpia:** Vista previa de comprobante optimizada con reglas `@media print` para impresión directa sin elementos de navegación.
* **Anulación con reversión automática:** Un administrador puede anular una factura emitida ingresando un motivo obligatorio. El sistema ejecuta una transacción atómica que cambia la factura a `anulada`, actualiza el pago asociado a `anulado`, devuelve los insumos exactos al stock y registra la entrada en el kardex bajo el tipo `reversion_anulacion`.
* **Filtros, ordenamiento y subpágina de pagos:** Tanto la tabla de facturas como la subpágina **Registro de Pagos** (`/gestion/facturas/pagos`) permiten filtrar y ordenar por fecha, método de pago y estado (`Aprobado`, `Rechazado`, `Anulado`).

### Módulo 5: Inventario por Recetas, Alertas y Kardex (`/gestion/inventario`)
* **Stock e Insumos:** Lista materias primas en gramos (`g`), mililitros (`ml`) o `unidades`, destacando en rojo los insumos cuyo `stock_actual <= stock_minimo` con acceso rápido para reponer mercadería.
* **Recetas por Producto:** Permite vincular cada producto del catálogo con uno o varios insumos y definir la cantidad exacta consumida por unidad vendida.
* **Historial de Movimientos (Kardex):** Bitácora auditable con fecha, responsable, cantidad y motivo para cada entrada de compra, salida por venta o devolución por anulación.

### Módulo 6: Panel Gerencial en Vivo (`/gestion/dashboard`)
* Presenta indicadores financieros calculados en tiempo real: **Ingresos Netos**, **IVA Recaudado**, **Ventas Válidas**, **Facturas Anuladas**, **Ticket Promedio** y **Alertas de Inventario**.
* Muestra el **Top 5 de Productos Más Vendidos**, la distribución porcentual de ingresos por método de pago y un control para actualizar el **porcentaje de IVA** aplicado en caja.

### Módulo 7: Gestión de Promociones (`/gestion/promociones`)
* Permite al administrador crear, editar, eliminar y **activar o pausar** promociones con título, etiqueta destacada (ej. `2x1 Especial`, `Combo Familiar`), descripción y vigencia.
* Cualquier cambio de estado se refleja inmediatamente en la portada pública.

### Módulo 8: Sitio Promocional Público (`/`)
* Portada institucional de **Heladería La Rosinelda** conectada en tiempo real con Turso.
* Muestra únicamente los productos con estado **activo** (`activo = 1`), sus fotografías almacenadas en Vercel Blob, precios y filtros por categoría o búsqueda por nombre.
* Despliega automáticamente la sección **Ofertas Especiales de la Semana** cuando existen promociones activas en la base de datos, junto con la historia de tradición desde 1988, horarios y ubicación en Ibarra.

---

## 5. Reglas de Negocio e Integridad Financiera

1. **Aritmética en centavos enteros (`INTEGER`):** Todos los precios, subtotales, descuentos, impuestos, montos recibidos y vueltos se almacenan y operan en centavos enteros (`precio_centavos`) para eliminar errores de redondeo de punto flotante (`IEEE 754`), convirtiéndose a dólares únicamente al renderizar en pantalla.
2. **Transacciones atómicas (`db.batch`):** Al confirmar una venta o anular una factura, todas las escrituras (cabecera de venta, líneas de detalle, registro de pago, factura secuencial, actualización de stock e inserción en kardex) se ejecutan en un único lote transaccional: si una operación falla, ninguna se aplica.
3. **Sincronización catálogo ↔ operación:** Desactivar un producto en `/gestion/catalogo` lo oculta simultáneamente de la carta pública (`/`) y de los botones de venta del POS (`/gestion/pos`), preservando intacto el historial de facturas donde fue vendido anteriormente.

---

## 6. Modelo Relacional de Base de Datos (Turso)

El esquema relacional consta de **11 tablas** gestionadas en Turso:

```mermaid
erDiagram
    USUARIOS ||--o{ VENTAS : registra
    PRODUCTOS ||--o{ RECETAS : requiere
    INSUMOS ||--o{ RECETAS : compone
    INSUMOS ||--o{ MOVIMIENTOS_INVENTARIO : registra
    VENTAS ||--|{ VENTA_DETALLES : contiene
    PRODUCTOS ||--o{ VENTA_DETALLES : incluye
    VENTAS ||--o{ PAGOS : recibe
    VENTAS ||--|| FACTURAS : genera

    USUARIOS {
        int id PK
        string nombre
        string email UK
        string password_hash
        string rol
    }
    PRODUCTOS {
        int id PK
        string nombre
        string descripcion
        string categoria
        int precio_centavos
        string imagen_url
        int activo
    }
    INSUMOS {
        int id PK
        string nombre
        string unidad
        float stock_actual
        float stock_minimo
    }
    RECETAS {
        int id PK
        int producto_id FK
        int insumo_id FK
        float cantidad_requerida
    }
    MOVIMIENTOS_INVENTARIO {
        int id PK
        int insumo_id FK
        string tipo
        float cantidad
        string motivo
        string usuario_nombre
        string fecha
    }
    VENTAS {
        int id PK
        int usuario_id FK
        int subtotal_centavos
        int descuento_centavos
        float iva_porcentaje
        int iva_centavos
        int total_centavos
        string estado
        string fecha
    }
    VENTA_DETALLES {
        int id PK
        int venta_id FK
        int producto_id FK
        string producto_nombre
        int cantidad
        int precio_unitario_centavos
        int subtotal_centavos
    }
    PAGOS {
        int id PK
        int venta_id FK
        string metodo
        int monto_centavos
        int monto_recibido_centavos
        int vuelto_centavos
        string referencia
        string estado
        string detalle_estado
        string fecha
    }
    FACTURAS {
        int id PK
        string numero_secuencial UK
        int venta_id FK
        string cliente_nombre
        string cliente_identificacion
        string cliente_direccion
        string estado
        string motivo_anulacion
        string fecha
    }
    CONFIGURACION {
        string clave PK
        string valor
    }
    PROMOCIONES {
        int id PK
        string titulo
        string descripcion
        string etiqueta
        string vigencia
        int activa
    }
```

---

## 7. Instalación y Ejecución Local

### Requisitos previos
* Node.js 18.18 o superior.
* Una base de datos creada en [Turso](https://turso.tech/) con su URL (`libsql://...`) y token de autenticación.
* Un almacén [Vercel Blob](https://vercel.com/docs/storage/vercel-blob) con su token de lectura/escritura.

### Pasos de instalación

1. **Clonar el repositorio e instalar dependencias:**
   ```bash
   git clone <URL_DEL_REPOSITORIO>
   cd rosinelda-vibethon
   npm install
   ```

2. **Configurar variables de entorno:**
   Crea un archivo `.env.local` en la raíz del proyecto con las siguientes variables:
   ```env
   TURSO_DATABASE_URL="libsql://tu-base-de-datos.turso.io"
   TURSO_AUTH_TOKEN="tu_token_turso"
   BLOB_READ_WRITE_TOKEN="tu_token_vercel_blob"
   AUTH_SECRET="clave_secreta_para_firmar_cookies_de_sesion"
   ```

3. **Ejecutar en modo desarrollo:**
   ```bash
   npm run dev
   ```
   Abre [http://localhost:3000](http://localhost:3000) para ver el sitio público y [http://localhost:3000/login](http://localhost:3000/login) para ingresar al sistema de gestión.

4. **Verificar compilación de producción:**
   ```bash
   npm run build
   ```

---

## 8. Guía de Pruebas y Credenciales de Demostración

* **Acceso rápido en `/login`:** El formulario de inicio de sesión dispone de botones de autocompletado para probar ambos perfiles sin fricción:
  * **Ingresar como Administrador:** Acceso completo a todos los módulos del sistema.
  * **Ingresar como Cajero:** Acceso restringido exclusivamente a Punto de Venta, Facturación y Registro de Pagos.
* **Escenarios clave recomendados para evaluación:**
  1. **Rechazo de tarjeta:** En `/gestion/pos`, agrega productos al carrito, pulsa **Cobrar**, elige **Tarjeta** y selecciona **Tarjeta Inválida (0000)**. El sistema rechazará el pago, conservará el pedido abierto y registrará el intento fallido en `/gestion/facturas/pagos`.
  2. **Venta exitosa y descuento de stock:** Completa el cobro con **Efectivo**, **Tarjeta Válida** o **Transferencia** (`TRF-984512`), verifica la factura secuencial generada en `/gestion/facturas` y comprueba la reducción automática del stock y su asiento en el kardex en `/gestion/inventario`.
  3. **Anulación y reversión de inventario:** En `/gestion/facturas`, anula una factura emitida indicando un motivo; verifica que el stock regresa a `insumos` y que el pago cambia a estado `Anulado` en `/gestion/facturas/pagos`.
  4. **Sincronización con la web pública:** Crea o activa una promoción en `/gestion/promociones` y recarga `/` para visualizarla publicada al instante.

---

## 9. Uso Responsable de Inteligencia Artificial

Durante el desarrollo de este proyecto se emplearon herramientas de inteligencia artificial generativa como apoyo técnico para la estructuración modular en Next.js, diseño de transacciones atómicas en SQL (`db.batch`), validación de reglas de negocio (aritmética en centavos enteros, migración de restricciones `CHECK` en SQLite y reversión de inventario por recetas) y generación de activos fotográficos complementarios para productos del catálogo. Toda la arquitectura, lógica financiera, pruebas de integración y despliegue en Vercel fueron auditados y validados directamente por el equipo desarrollador.