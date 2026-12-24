// Datos que cambian. Edita solo este archivo.
// Mientras telefono, whatsapp y email estén vacíos, la web prepara el mensaje
// del cliente y le deja copiarlo, pero no muestra botones de contacto.
window.SOLANTER = {
  telefono: "",   // ejemplo: "968 000 000"
  whatsapp: "",   // solo cifras con prefijo, ejemplo: "34600000000"
  email: "",      // ejemplo: "hola@solanter.es"

  // Precios orientativos por placa, en euros sin IVA: [desde, hasta]
  precios: { vivienda: [5, 10], nave: [3, 5] },

  // Mínimo por visita, en euros sin IVA (0 = sin mínimo)
  minimo: { vivienda: 90, nave: 0 },

  // Supuestos de la calculadora
  kwpPorPlaca: 0.45,
  kwhPorKwp: 1600,
  precioLuz: { vivienda: 0.15, nave: 0.10, planta: 0.04 }
};
