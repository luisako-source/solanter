// Datos que cambian. Edita solo este archivo.
// Mientras falten teléfono, WhatsApp y correo, la web avisa de que aún no ha abierto.
// Al rellenarlos sale sola la barra fija de abajo, con un botón por cada dato.
window.SOLANTER = {
  telefono: "",   // ejemplo: "968 000 000"
  whatsapp: "",   // solo cifras con prefijo, ejemplo: "34600000000"
  email: "",      // ejemplo: "hola@solanter.es"

  // Titular de la web. Con nombre, NIF, domicilio y correo rellenos aparecen
  // los enlaces al aviso legal y a la política de privacidad.
  titular: {
    nombre: "",     // nombre de la sociedad o de la persona titular
    nif: "",
    domicilio: "",  // dirección completa
    registro: ""    // ejemplo: "Registro Mercantil de Murcia, tomo 0, folio 0, hoja MU-0"
  },

  // Precios orientativos por placa, en euros sin IVA: [desde, hasta]
  precios: { vivienda: [5, 10], nave: [3, 5] },
  // Mínimo por visita, en euros sin IVA (0 = sin mínimo)
  minimo: { vivienda: 90, nave: 0 },
  // A particulares la ley obliga a enseñar el precio con IVA
  iva: { vivienda: 21 },

  // Supuestos de la calculadora
  kwpPorPlaca: 0.45,
  m2PorPlaca: 2.0,
  kwhPorKwp: 1600,
  precioLuz: { vivienda: 0.15, nave: 0.10, planta: 0.04 }
};
