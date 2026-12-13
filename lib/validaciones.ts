export type TipoIdentificacion = "cedula" | "ruc";

function validarModulo10(nueveDigitos: string, digitoVerificador: number): boolean {
  const coeficientes = [2, 1, 2, 1, 2, 1, 2, 1, 2];
  let suma = 0;

  for (let i = 0; i < 9; i++) {
    let valor = Number(nueveDigitos[i]) * coeficientes[i];
    if (valor >= 10) valor -= 9;
    suma += valor;
  }

  const calculado = (10 - (suma % 10)) % 10;
  return calculado === digitoVerificador;
}

function validarModulo11(
  digitos: string,
  coeficientes: number[],
  digitoVerificador: number
): boolean {
  let suma = 0;
  for (let i = 0; i < coeficientes.length; i++) {
    suma += Number(digitos[i]) * coeficientes[i];
  }
  const residuo = suma % 11;
  const calculado = residuo === 0 ? 0 : 11 - residuo;
  return calculado === digitoVerificador;
}

export function validarIdentificacionEcuador(
  valorRaw: string,
  tipo?: TipoIdentificacion
): { valido: boolean; tipoDetectado: TipoIdentificacion; error?: string } {
  const limpio = valorRaw.trim();

  if (!/^\d+$/.test(limpio)) {
    return {
      valido: false,
      tipoDetectado: tipo || "cedula",
      error: "La identificación debe contener únicamente números.",
    };
  }

  const tipoFinal: TipoIdentificacion =
    tipo || (limpio.length === 13 ? "ruc" : "cedula");

  if (tipoFinal === "cedula" && limpio.length !== 10) {
    return {
      valido: false,
      tipoDetectado: "cedula",
      error: "La cédula ecuatoriana debe tener exactamente 10 dígitos.",
    };
  }

  if (tipoFinal === "ruc" && limpio.length !== 13) {
    return {
      valido: false,
      tipoDetectado: "ruc",
      error: "El RUC ecuatoriano debe tener exactamente 13 dígitos.",
    };
  }

  const provincia = Number(limpio.slice(0, 2));
  if ((provincia < 1 || provincia > 24) && provincia !== 30) {
    return {
      valido: false,
      tipoDetectado: tipoFinal,
      error: "Código de provincia inválido en los dos primeros dígitos (01-24 o 30).",
    };
  }

  const tercerDigito = Number(limpio[2]);

  // Validación de Cédula (10 dígitos)
  if (tipoFinal === "cedula") {
    if (tercerDigito >= 6) {
      return {
        valido: false,
        tipoDetectado: "cedula",
        error: "El tercer dígito de una cédula debe ser menor a 6.",
      };
    }
    if (!validarModulo10(limpio.slice(0, 9), Number(limpio[9]))) {
      return {
        valido: false,
        tipoDetectado: "cedula",
        error: "El número de cédula no es válido (dígito verificador incorrecto).",
      };
    }
    return { valido: true, tipoDetectado: "cedula" };
  }

  // Validación de RUC (13 dígitos)
  if (tercerDigito >= 0 && tercerDigito <= 5) {
    // RUC Persona Natural: 10 primeros dígitos = cédula válida + establecimiento != 000
    const establecimiento = limpio.slice(10, 13);
    if (establecimiento === "000") {
      return {
        valido: false,
        tipoDetectado: "ruc",
        error: "Los últimos 3 dígitos del RUC no pueden ser 000 (ej. 001).",
      };
    }
    if (!validarModulo10(limpio.slice(0, 9), Number(limpio[9]))) {
      return {
        valido: false,
        tipoDetectado: "ruc",
        error: "El RUC de persona natural no es válido (dígito verificador incorrecto).",
      };
    }
    return { valido: true, tipoDetectado: "ruc" };
  }

  if (tercerDigito === 6) {
    // RUC Entidad Pública: módulo 11 en posición 9 + establecimiento != 0000
    const establecimiento = limpio.slice(9, 13);
    if (establecimiento === "0000") {
      return {
        valido: false,
        tipoDetectado: "ruc",
        error: "Los últimos 4 dígitos de un RUC público no pueden ser 0000.",
      };
    }
    if (!validarModulo11(limpio.slice(0, 8), [3, 2, 7, 6, 5, 4, 3, 2], Number(limpio[8]))) {
      return {
        valido: false,
        tipoDetectado: "ruc",
        error: "El RUC de entidad pública no es válido (dígito verificador incorrecto).",
      };
    }
    return { valido: true, tipoDetectado: "ruc" };
  }

  if (tercerDigito === 9) {
    // RUC Sociedad Privada / Extranjera: módulo 11 en posición 10 + establecimiento != 000
    const establecimiento = limpio.slice(10, 13);
    if (establecimiento === "000") {
      return {
        valido: false,
        tipoDetectado: "ruc",
        error: "Los últimos 3 dígitos del RUC societario no pueden ser 000 (ej. 001).",
      };
    }
    if (
      !validarModulo11(
        limpio.slice(0, 9),
        [4, 3, 2, 7, 6, 5, 4, 3, 2],
        Number(limpio[9])
      )
    ) {
      return {
        valido: false,
        tipoDetectado: "ruc",
        error: "El RUC de sociedad privada no es válido (dígito verificador incorrecto).",
      };
    }
    return { valido: true, tipoDetectado: "ruc" };
  }

  return {
    valido: false,
    tipoDetectado: "ruc",
    error: "El tercer dígito del RUC no corresponde a un contribuyente válido en Ecuador.",
  };
}