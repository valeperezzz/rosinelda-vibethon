# La Rosinelda — Plataforma Web Promocional y Sistema de Gestión POS

* **URL de producción en Vercel:** `https://rosinelda-vibethon-nu.vercel.app/`
* **Repositorio público en GitHub:** `https://github.com/valeperezzz/rosinelda-vibethon.git`

---

## 1. Descripción del Proyecto

**La Rosinelda** es una aplicación web integral desarrollada para la tradicional heladería, frutería y cafetería artesanal fundada en **Ibarra, Ecuador, en 1988**. El sistema conecta en una sola plataforma la vitrina digital interactiva para los visitantes con la operación interna de punto de venta (POS), facturación, recetas y control de inventario en tiempo real.

A través del portal público, los clientes pueden explorar el menú en formato revista, revisar promociones vigentes y armar su propio helado de paila paso a paso para obtener un código de ticket digital. En el panel administrativo, el personal de caja recibe esos tickets, los carga al punto de venta con vinculación automática de insumos, emite facturas y mantiene actualizado el stock de bodega sin procesos manuales duplicados.

---

## 2. Stack Tecnológico

* **Framework y Frontend:** Next.js 16 (App Router), React, TypeScript y Tailwind CSS.
* **Iconografía:** Lucide React.
* **Base de Datos en la Nube:** Turso (`@libsql/client` / SQLite distribuido) con inicialización automática de esquema y consultas transaccionales.
* **Almacenamiento Multimedia:** Vercel Blob para fotografías de productos cargadas desde el panel de administración y archivos estáticos optimizados en carpeta pública.
* **Autenticación y Seguridad:** Manejo de sesiones mediante cookies HTTP-only firmadas y control de acceso por roles (*Administrador* y *Cajero*).
* **Despliegue e Integración Continua:** GitHub y Vercel.

---

## 3. Funcionalidades Principales y Extras Implementadas

### A. Sitio Público para Clientes (`/`)
* **Carrusel Interactivo de Promociones:** Visualización individual (una promoción a la vez) con flechas de navegación anterior/siguiente, indicadores de posición y vigencias actualizadas desde Turso.
* **Menú Revista Interactivo:** Catálogo digital con animación de giro de página (*page-flip*), filtro dinámico por categorías, fotografías verticales de productos, precios y descripciones detalladas.
* **Configurador "Construye tu Propio Helado" Paso a Paso:** Experiencia interactiva dividida en 3 pasos navegables con flechas (*Paso 1: Envase o Base*, *Paso 2: Sabores de Paila* según capacidad del envase, *Paso 3: Toppings y Fruta*), cálculo automático del precio total y generación de un **Ticket Digital** con código único (`ROS-XXX`) listo para presentar en caja.

### B. Sistema Interno de Gestión y Punto de Venta (`/login` y `/gestion`)
* **Recepción de Tickets Web en POS con Vinculación Automática de Insumos:** Al pulsar **"Cargar en Caja"** sobre un ticket pendiente (`ROS-XXX`), el sistema descompone automáticamente el envase, los sabores de paila elegidos y los toppings, busca coincidencias en el catálogo de insumos, genera las filas correspondientes en la tabla de recetas y valida el stock real antes de facturar.
* **Punto de Venta (POS) y Facturación:** Selección de productos del catálogo o tickets web, cálculo automático de subtotal, descuentos e IVA, registro de pagos (efectivo, transferencia o tarjeta con cálculo de vuelto), emisión de factura con número secuencial y actualización automática del ticket a estado `facturado`.
* **Control de Inventario y Kardex:** Administración de insumos por unidad, gramos o mililitros, alertas visuales de stock bajo, descuento automático de ingredientes al facturar cualquier producto o ticket y registro histórico en movimientos de inventario.
* **Gestión de Catálogo, Recetas y Promociones:** Creación y edición de productos con carga directa de fotografías a Vercel Blob, definición de recetas por producto y activación o edición de promociones visibles en la web pública.

---

## 4. Mapa de la Base de Datos (Turso — 12 Tablas)

La base de datos relacional en Turso está compuesta por **12 tablas** que soportan la operación comercial, contable, de inventario y de pedidos web:

```mermaid
erDiagram
    USUARIOS ||--o{ VENTAS : "registra"
    VENTAS ||--o{ PAGOS : "recibe"
    VENTAS ||--o{ FACTURAS : "genera"
    VENTAS ||--o{ VENTA_DETALLES : "contiene"
    PRODUCTOS ||--o{ VENTA_DETALLES : "incluye"
    PRODUCTOS ||--o{ RECETAS : "requiere"
    INSUMOS ||--o{ RECETAS : "compone"
    INSUMOS ||--o{ MOVIMIENTOS_INVENTARIO : "registra"
    PRODUCTOS ||--o| TICKETS_WEB : "vincula_pos"

    USUARIOS {
        int id PK
        string nombre
        string email UK
        string password_hash
        string rol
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

    TICKETS_WEB {
        int id PK
        string codigo UK
        string cliente_nombre
        string base_nombre
        string sabores_json
        string toppings_json
        string descripcion_completa
        int total_centavos
        string estado
        int producto_pos_id FK
        string creado_en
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
```

### Resumen de Entidades y Relaciones
1. **`USUARIOS`**: Personal autenticado (`admin` | `cajero`). Relación `1:N` con `VENTAS`.
2. **`CONFIGURACION`**: Parámetros globales del sistema (como el porcentaje de IVA).
3. **`PROMOCIONES`**: Ofertas desplegadas en el carrusel interactivo público.
4. **`PRODUCTOS`**: Catálogo público e ítems generados dinámicamente desde tickets web (`1:N` con `VENTA_DETALLES` y `RECETAS`, `1:0..1` con `TICKETS_WEB`).
5. **`INSUMOS`**: Materias primas, bases, sabores y toppings medidos por unidad, gramos o mililitros (`1:N` con `RECETAS` y `MOVIMIENTOS_INVENTARIO`).
6. **`RECETAS`**: Relación entre `PRODUCTOS` e `INSUMOS` con la `cantidad_requerida` por venta.
7. **`MOVIMIENTOS_INVENTARIO`**: Kardex histórico de entradas, salidas por facturación y ajustes manuales.
8. **`TICKETS_WEB`**: Pedidos armados en la web pública (`ROS-XXX`) con sus sabores/toppings en JSON y vínculo directo al producto POS (`producto_pos_id`).
9. **`VENTAS`**: Cabecera transaccional en centavos con cálculo de subtotal, descuentos e IVA (`1:N` con `VENTA_DETALLES` y `PAGOS`, `1:1` con `FACTURAS`).
10. **`VENTA_DETALLES`**: Líneas facturadas por cada venta.
11. **`PAGOS`**: Registro de modalidad de cobro, vuelto y estado de aprobación/rechazo.
12. **`FACTURAS`**: Comprobantes secuenciales emitidos y su estado de vigencia o anulación.

---

## 5. Credenciales de Demostración

El sistema cuenta con **botones de autocompletado rápido implementados directamente dentro de la pantalla de inicio de sesión (`/login`)** para facilitar las pruebas de evaluación según cada rol sin necesidad de memorizar los datos. Al presionar dichos botones se cargan automáticamente las siguientes credenciales de prueba:

| Rol | Permisos en el Sistema | Usuario (autocompletado) | Contraseña (autocompletado) |
| :--- | :--- | :--- | :--- |
| **Administrador** | Acceso completo a POS, Tickets Web, Inventario, Recetas, Catálogo, Promociones y Reportes | `admin` | `rosinelda2026` |
| **Cajero** | Acceso operativo a Punto de Venta, Recepción de Tickets Web y Facturación | `cajero` | `caja2026` |

---

## 6. Guía de Pruebas (Flujo Completo de Extremos)

### Prueba 1: Experiencia del Cliente y Generación de Ticket Digital
1. Ingresar a la página principal (`/`).
2. Navegar por el carrusel de **Promociones Especiales** usando las flechas lateral izquierda y derecha.
3. Avanzar por las páginas del **Menú Revista** y filtrar por categorías.
4. Ir a la sección **"Construye tu Propio Helado"**:
   * **Paso 1:** Elegir un envase (por ejemplo, *Vaso Clásico*) y pulsar **Siguiente**.
   * **Paso 2:** Elegir sabores de paila (por ejemplo, *Mora Silvestre* y *Naranjilla Ibarreña*) y pulsar **Siguiente**.
   * **Paso 3:** Agregar toppings opcionales, ingresar un nombre de cliente y pulsar **Generar Ticket para Caja**.
5. Copiar el código generado (ejemplo: `ROS-105`).

### Prueba 2: Recepción del Ticket en Punto de Venta (POS) y Facturación
1. Hacer clic en el botón **Personal** en la esquina superior derecha (o ingresar a `/login`).
2. Presionar uno de los **botones de prueba integrados** en el formulario de acceso (por ejemplo, el perfil de *Administrador* o *Cajero*) e iniciar sesión.
3. Dentro de `/gestion`, abrir la sección de **Tickets Web** pendientes, localizar el código `ROS-105` y pulsar **Cargar en Caja**.
4. Verificar que el pedido se agregue al carrito del POS con su descripción completa y precio correcto.
5. Registrar el método de pago y pulsar **Emitir Factura**. Comprobar que se genere el comprobante secuencial y que el ticket pase a estado `facturado`.

### Prueba 3: Verificación de Descuento Automático de Stock
1. Ir al módulo de **Inventario** dentro de `/gestion`.
2. Comprobar que el `stock_actual` de los insumos vinculados al ticket (envase, sabores de helado y toppings) haya disminuido automáticamente tras la facturación.
3. Revisar el historial de **Movimientos de Inventario** para confirmar el registro de salida asociado a la venta.

### Prueba 4: Gestión de Catálogo y Promociones (Rol Administrador)
1. En `/gestion` (iniciando sesión con el botón de prueba de **Administrador**), entrar a **Catálogo** o **Promociones**.
2. Crear o editar una promoción activa y regresar a la página pública (`/`) para verificar su actualización inmediata en el carrusel.

---

## 7. Estructura de Carpetas del Proyecto

```text
rosinelda-web/
├── app/
│   ├── api/
│   │   ├── auth/              Endpoints de inicio y cierre de sesión
│   │   ├── inventario/        Consulta y ajuste de insumos y movimientos
│   │   ├── productos/         Gestión del catálogo público y POS
│   │   ├── promociones/       Administración de promociones activas
│   │   ├── tickets/           Creación de tickets web y vinculación POS/recetas
│   │   └── ventas/            Procesamiento de facturación, pagos y descuento de stock
│   ├── gestion/
│   │   └── page.tsx           Panel privado: POS, Tickets Web, Inventario, Catálogo y Promociones
│   ├── login/
│   │   └── page.tsx           Acceso autenticado con botones rápidos de credenciales de prueba
│   ├── globals.css            Estilos globales y tipografías de marca
│   ├── icon.png               Ícono de pestaña del navegador (favicon)
│   ├── layout.tsx             Configuración raíz, metadatos e íconos
│   └── page.tsx               Sitio web público promocional e interactivo
├── lib/
│   ├── auth.ts                Utilidades de sesión, tokens y verificación de roles
│   └── db.ts                  Conexión a Turso e inicialización de esquema SQL
├── public/
│   ├── videos/
│   │   └── video-horizontal.mp4   Video panorámico optimizado de La Rosinelda
│   └── rosinelda-logo.svg         Logotipo vectorial oficial de la marca
├── package.json               Dependencias y scripts de Next.js
└── README.md                  Documentación técnica y guía de evaluación
```

---

## 8. Uso de Herramientas de IA

Durante las 72 horas de desarrollo se utilizó **Gemini** como herramienta de asistencia técnica y arquitectura bajo un flujo de validación incremental:

* **Diseño de Interfaz y Experiencia de Usuario:** Estructuración de componentes responsivos en React y Tailwind CSS respetando la identidad cromática tradicional de La Rosinelda.
* **Modelado de Datos y Lógica de Negocio:** Diseño del esquema relacional de 12 tablas en Turso y desarrollo del algoritmo de descomposición automática de tickets web hacia recetas e insumos para mantener sincronizado el inventario.
* **Depuración y Optimización:** Resolución de conflictos de pre-renderizado en Next.js 16 (manejo de fechas dinámicas en cliente), optimización de peso y formato de video panorámico con HandBrake y verificación de flujos completos de extremo a extremo.
* **Documentación Técnica:** Estructuración del mapa de base de datos, guías de prueba y documentación del repositorio.