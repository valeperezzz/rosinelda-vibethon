export interface InsumoSeed {
  nombre: string;
  unidad: string;
  stock: number;
  min: number;
}

export interface ProductoOficial {
  nombre: string;
  carpetaDrive: string;
  categoria: "Copas" | "Sabores" | "Conos" | "Toppings" | "Bebidas" | "Cafetería y Sal";
  descripcion: string;
  precio_centavos: number;
  receta: { insumo: string; cant: number }[];
}

export const INSUMOS_OFICIALES: InsumoSeed[] = [
  { nombre: "Pulpa Natural de Mora Silvestre", unidad: "g", stock: 5000, min: 1000 },
  { nombre: "Pulpa Natural de Guanábana", unidad: "g", stock: 4500, min: 1000 },
  { nombre: "Pulpa Natural de Naranjilla", unidad: "g", stock: 3800, min: 800 },
  { nombre: "Pulpa Natural de Fresa y Durazno", unidad: "g", stock: 4200, min: 900 },
  { nombre: "Leche Entera Fresca", unidad: "ml", stock: 12000, min: 2500 },
  { nombre: "Crema de Leche Artesanal", unidad: "ml", stock: 4500, min: 900 },
  { nombre: "Cono de Galleta Crocante", unidad: "unidades", stock: 150, min: 30 },
  { nombre: "Copa / Vaso Biodegradable", unidad: "unidades", stock: 250, min: 40 },
  { nombre: "Fruta Picada Fresca Mixta", unidad: "g", stock: 4000, min: 800 },
  { nombre: "Chispas de Chocolate & Maní", unidad: "g", stock: 450, min: 500 },
  { nombre: "Café Espresso Ibarreño", unidad: "ml", stock: 3500, min: 700 },
  { nombre: "Masa y Panadería Artesanal", unidad: "unidades", stock: 120, min: 25 },
];

export const CATALOGO_OFICIAL: ProductoOficial[] = [
  {
    nombre: "Copa Rosinelda",
    carpetaDrive: "01 copa rosinelda",
    categoria: "Copas",
    descripcion: "Copa insignia de la casa con tres bolas de helado artesanal, fruta fresca picada, crema batida y barquillos.",
    precio_centavos: 375,
    receta: [
      { insumo: "Pulpa Natural de Mora Silvestre", cant: 90 },
      { insumo: "Pulpa Natural de Guanábana", cant: 90 },
      { insumo: "Fruta Picada Fresca Mixta", cant: 70 },
      { insumo: "Crema de Leche Artesanal", cant: 50 },
      { insumo: "Copa / Vaso Biodegradable", cant: 1 },
    ],
  },
  {
    nombre: "Copa Tropical",
    carpetaDrive: "02 copa tropical",
    categoria: "Copas",
    descripcion: "Refrescante copa con helados frutales de temporada, trozos de fruta tropical, crema chantilly y barquillo crocante.",
    precio_centavos: 350,
    receta: [
      { insumo: "Pulpa Natural de Naranjilla", cant: 100 },
      { insumo: "Fruta Picada Fresca Mixta", cant: 90 },
      { insumo: "Crema de Leche Artesanal", cant: 45 },
      { insumo: "Copa / Vaso Biodegradable", cant: 1 },
    ],
  },
  {
    nombre: "Copa Amor",
    carpetaDrive: "03 copa amor",
    categoria: "Copas",
    descripcion: "Deliciosa copa con helado artesanal de mora y crema, fresas frescas seleccionadas, crema batida y salsa de frutos rojos.",
    precio_centavos: 375,
    receta: [
      { insumo: "Pulpa Natural de Mora Silvestre", cant: 100 },
      { insumo: "Pulpa Natural de Fresa y Durazno", cant: 80 },
      { insumo: "Crema de Leche Artesanal", cant: 50 },
      { insumo: "Copa / Vaso Biodegradable", cant: 1 },
    ],
  },
  {
    nombre: "Copa Mix",
    carpetaDrive: "04 copa mix",
    categoria: "Copas",
    descripcion: "Combinación equilibrada de helados artesanales de fruta y leche con mix de frutas frescas y barquillo.",
    precio_centavos: 375,
    receta: [
      { insumo: "Pulpa Natural de Guanábana", cant: 90 },
      { insumo: "Pulpa Natural de Mora Silvestre", cant: 90 },
      { insumo: "Fruta Picada Fresca Mixta", cant: 75 },
      { insumo: "Copa / Vaso Biodegradable", cant: 1 },
    ],
  },
  {
    nombre: "Copa Payaso",
    carpetaDrive: "05 copa payaso",
    categoria: "Copas",
    descripcion: "Divertida copa infantil con bola de helado artesanal, cono invertido decorado, crema batida y grageas de colores.",
    precio_centavos: 275,
    receta: [
      { insumo: "Pulpa Natural de Fresa y Durazno", cant: 100 },
      { insumo: "Cono de Galleta Crocante", cant: 1 },
      { insumo: "Crema de Leche Artesanal", cant: 35 },
    ],
  },
  {
    nombre: "Banana Split Clásico",
    carpetaDrive: "06 banana split",
    categoria: "Copas",
    descripcion: "Banano fresco acompañado de tres bolas de helado artesanal, crema batida, salsa de chocolate, maní y cereza.",
    precio_centavos: 425,
    receta: [
      { insumo: "Pulpa Natural de Mora Silvestre", cant: 80 },
      { insumo: "Pulpa Natural de Guanábana", cant: 80 },
      { insumo: "Fruta Picada Fresca Mixta", cant: 120 },
      { insumo: "Crema de Leche Artesanal", cant: 50 },
      { insumo: "Chispas de Chocolate & Maní", cant: 20 },
    ],
  },
  {
    nombre: "Fresas con Crema",
    carpetaDrive: "07 fresas con crema",
    categoria: "Copas",
    descripcion: "Fresas frescas seleccionadas bañadas en nuestra crema dulce artesanal de la casa con un toque de helado.",
    precio_centavos: 325,
    receta: [
      { insumo: "Pulpa Natural de Fresa y Durazno", cant: 140 },
      { insumo: "Crema de Leche Artesanal", cant: 70 },
      { insumo: "Copa / Vaso Biodegradable", cant: 1 },
    ],
  },
  {
    nombre: "Duraznos con Crema",
    carpetaDrive: "08 duraznos con crema",
    categoria: "Copas",
    descripcion: "Tiernos duraznos seleccionados cubiertos con crema batida artesanal de la casa y helado cremoso.",
    precio_centavos: 325,
    receta: [
      { insumo: "Pulpa Natural de Fresa y Durazno", cant: 140 },
      { insumo: "Crema de Leche Artesanal", cant: 70 },
      { insumo: "Copa / Vaso Biodegradable", cant: 1 },
    ],
  },
  {
    nombre: "Copa Ensalada de Frutas",
    carpetaDrive: "09 ensalada de frutas",
    categoria: "Copas",
    descripcion: "Selección fresca de frutas tropicales picadas bañadas en crema de la casa y bola de helado artesanal.",
    precio_centavos: 400,
    receta: [
      { insumo: "Fruta Picada Fresca Mixta", cant: 180 },
      { insumo: "Crema de Leche Artesanal", cant: 50 },
      { insumo: "Pulpa Natural de Guanábana", cant: 70 },
      { insumo: "Copa / Vaso Biodegradable", cant: 1 },
    ],
  },
  {
    nombre: "Copa Frisky Especial",
    carpetaDrive: "10 copa frisky",
    categoria: "Copas",
    descripcion: "Nuestra copa insignia desde 1988: tres sabores naturales, crema batida, fruta fresca y salsa artesanal.",
    precio_centavos: 450,
    receta: [
      { insumo: "Pulpa Natural de Mora Silvestre", cant: 100 },
      { insumo: "Pulpa Natural de Guanábana", cant: 100 },
      { insumo: "Crema de Leche Artesanal", cant: 60 },
      { insumo: "Fruta Picada Fresca Mixta", cant: 80 },
      { insumo: "Copa / Vaso Biodegradable", cant: 1 },
    ],
  },
  {
    nombre: "Frozen de Sabores",
    carpetaDrive: "11 Frozen de sabores",
    categoria: "Bebidas",
    descripcion: "Batido granizado ultra cremoso preparado al instante con pulpa 100% natural de fruta a elección.",
    precio_centavos: 275,
    receta: [
      { insumo: "Pulpa Natural de Mora Silvestre", cant: 140 },
      { insumo: "Leche Entera Fresca", cant: 100 },
      { insumo: "Copa / Vaso Biodegradable", cant: 1 },
    ],
  },
  {
    nombre: "Granizado de Sabores",
    carpetaDrive: "12 Granizados de sabores",
    categoria: "Bebidas",
    descripcion: "Hielo raspado artesanal bañado con esencias y jarabes frutales tradicionales de Ibarra.",
    precio_centavos: 200,
    receta: [
      { insumo: "Pulpa Natural de Fresa y Durazno", cant: 120 },
      { insumo: "Copa / Vaso Biodegradable", cant: 1 },
    ],
  },
  {
    nombre: "Granizado de Naranjilla Ibarreña",
    carpetaDrive: "13 Granizado natural",
    categoria: "Bebidas",
    descripcion: "Refrescante bebida helada preparada al instante con naranjilla natural recién exprimida.",
    precio_centavos: 225,
    receta: [
      { insumo: "Pulpa Natural de Naranjilla", cant: 150 },
      { insumo: "Copa / Vaso Biodegradable", cant: 1 },
    ],
  },
  {
    nombre: "Helados de Palo Artesanales",
    carpetaDrive: "14 Helados de palo",
    categoria: "Sabores",
    descripcion: "Tradicionales paletas heladas 100% fruta natural y crema, elaboradas con recetas familiares desde 1988.",
    precio_centavos: 150,
    receta: [
      { insumo: "Pulpa Natural de Mora Silvestre", cant: 95 },
      { insumo: "Leche Entera Fresca", cant: 50 },
    ],
  },
  {
    nombre: "Helado de Paila Guanábana",
    carpetaDrive: "Complemento de sabor",
    categoria: "Sabores",
    descripcion: "Cremoso helado natural de guanábana seleccionada, batido artesanalmente en paila de bronce.",
    precio_centavos: 200,
    receta: [
      { insumo: "Pulpa Natural de Guanábana", cant: 120 },
      { insumo: "Leche Entera Fresca", cant: 80 },
      { insumo: "Copa / Vaso Biodegradable", cant: 1 },
    ],
  },
  {
    nombre: "Cono Sencillo Tradicional",
    carpetaDrive: "Complemento de cono",
    categoria: "Conos",
    descripcion: "Una bola generosa de helado artesanal de fruta natural servida en cono de galleta crocante.",
    precio_centavos: 175,
    receta: [
      { insumo: "Pulpa Natural de Mora Silvestre", cant: 90 },
      { insumo: "Cono de Galleta Crocante", cant: 1 },
    ],
  },
  {
    nombre: "Topping Chispas de Chocolate & Maní",
    carpetaDrive: "Complemento topping",
    categoria: "Toppings",
    descripcion: "Porción extra crocante de chispas de cacao y maní tostado para acompañar tu helado o copa.",
    precio_centavos: 75,
    receta: [
      { insumo: "Chispas de Chocolate & Maní", cant: 35 },
    ],
  },
  {
    nombre: "Sánduche de la Casa",
    carpetaDrive: "15 sanduches",
    categoria: "Cafetería y Sal",
    descripcion: "Pan artesanal recién tostado relleno de jamón, queso fundido, vegetales frescos y salsa especial de la casa.",
    precio_centavos: 275,
    receta: [
      { insumo: "Masa y Panadería Artesanal", cant: 1 },
    ],
  },
  {
    nombre: "Crepes Dulces con Helado",
    carpetaDrive: "16 crepes",
    categoria: "Cafetería y Sal",
    descripcion: "Crepe dorado recién preparado relleno de fruta fresca, manjar o chocolate y acompañado de una bola de helado.",
    precio_centavos: 375,
    receta: [
      { insumo: "Masa y Panadería Artesanal", cant: 1 },
      { insumo: "Fruta Picada Fresca Mixta", cant: 60 },
      { insumo: "Pulpa Natural de Guanábana", cant: 70 },
    ],
  },
  {
    nombre: "Waffles con Helado y Frutas",
    carpetaDrive: "17 waffles",
    categoria: "Cafetería y Sal",
    descripcion: "Waffle crocante por fuera y esponjoso por dentro servido con helado artesanal, fruta picada y salsa dulce.",
    precio_centavos: 400,
    receta: [
      { insumo: "Masa y Panadería Artesanal", cant: 1 },
      { insumo: "Fruta Picada Fresca Mixta", cant: 70 },
      { insumo: "Crema de Leche Artesanal", cant: 40 },
    ],
  },
  {
    nombre: "Desayuno Tradicional Rosinelda",
    carpetaDrive: "18 desayuno",
    categoria: "Cafetería y Sal",
    descripcion: "Desayuno completo con café pasado o chocolate caliente, jugo de fruta natural, huevos al gusto y pan artesanal.",
    precio_centavos: 450,
    receta: [
      { insumo: "Masa y Panadería Artesanal", cant: 2 },
      { insumo: "Café Espresso Ibarreño", cant: 120 },
      { insumo: "Pulpa Natural de Naranjilla", cant: 100 },
    ],
  },
  {
    nombre: "Affogato Artesanal",
    carpetaDrive: "19 afogato",
    categoria: "Bebidas",
    descripcion: "Bola de helado cremoso artesanal sumergida en un shot de café espresso caliente recién pasado.",
    precio_centavos: 325,
    receta: [
      { insumo: "Pulpa Natural de Guanábana", cant: 90 },
      { insumo: "Café Espresso Ibarreño", cant: 60 },
      { insumo: "Copa / Vaso Biodegradable", cant: 1 },
    ],
  },
  {
    nombre: "Latte Frío Artesanal",
    carpetaDrive: "20 late frio",
    categoria: "Bebidas",
    descripcion: "Refrescante combinación de café espresso ibarreño con leche fría cremosa y hielo, ideal para acompañar postres.",
    precio_centavos: 275,
    receta: [
      { insumo: "Café Espresso Ibarreño", cant: 80 },
      { insumo: "Leche Entera Fresca", cant: 160 },
      { insumo: "Copa / Vaso Biodegradable", cant: 1 },
    ],
  },
];