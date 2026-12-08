// ==============================================================================
// CasaFarma - Validadores de Entrada e Compliance Regulatório
// ==============================================================================

/**
 * Valida e normaliza telefone de Angola no formato internacional E.164 (+244...)
 * Redes móveis em Angola (Unitel, Africell, Movicel) iniciam com 9
 */
export function normalizeAngolaPhone(rawPhone: string): { isValid: boolean; normalized: string; error?: string } {
  const cleaned = rawPhone.replace(/\D/g, '');

  let nationalNumber = cleaned;
  if (cleaned.startsWith('00244')) {
    nationalNumber = cleaned.slice(5);
  } else if (cleaned.startsWith('244')) {
    nationalNumber = cleaned.slice(3);
  }

  // Número deve ter 9 dígitos e começar por 9 (ex: 923xxxxxx)
  if (!/^9\d{8}$/.test(nationalNumber)) {
    return {
      isValid: false,
      normalized: rawPhone,
      error: 'O número de telefone deve ser um terminal válido de Angola (+244 9XX XXX XXX).',
    };
  }

  return {
    isValid: true,
    normalized: `+244${nationalNumber}`,
  };
}

/**
 * Validação de NIF (Número de Identificação Fiscal em Angola - 10 dígitos)
 */
export function validateAngolaNIF(nif: string): { isValid: boolean; error?: string } {
  const cleaned = nif.trim();
  if (!/^\d{10}$/.test(cleaned)) {
    return {
      isValid: false,
      error: 'O NIF em Angola deve conter exatamente 10 dígitos numéricos.',
    };
  }
  return { isValid: true };
}

/**
 * Validação de senha forte (mínimo 8 caracteres, letra maiúscula, minúscula e número)
 */
export function validatePasswordStrength(password: string): { isValid: boolean; error?: string } {
  if (password.length < 8) {
    return { isValid: false, error: 'A senha deve conter pelo menos 8 caracteres.' };
  }
  if (!/[A-Z]/.test(password)) {
    return { isValid: false, error: 'A senha deve conter pelo menos uma letra maiúscula.' };
  }
  if (!/[a-z]/.test(password)) {
    return { isValid: false, error: 'A senha deve conter pelo menos uma letra minúscula.' };
  }
  if (!/[0-9]/.test(password)) {
    return { isValid: false, error: 'A senha deve conter pelo menos um dígito numérico.' };
  }
  return { isValid: true };
}

/**
 * Validador de cadastro regulatório de Farmácia (MINSA / ARMED / OFA)
 */
export interface PharmacyRegistrationInput {
  fullName: string; // Nome do administrador da conta
  email: string;
  phone: string;
  password: string;
  tradeName: string;
  legalName: string;
  nif: string;
  alvaraComercialNumber: string;
  alvaraComercialUrl: string;
  licencaMinsaNumber: string;
  licencaMinsaUrl: string;
  responsavelTecnico: string;
  carteiraProfissional: string;
  province: string;
  municipality: string;
  districtOrBairro: string;
  street: string;
  referencePoint: string;
}

export function validatePharmacyRegistration(data: PharmacyRegistrationInput): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!data.fullName.trim()) errors.push('Nome do titular/gestor é obrigatório.');
  if (!data.email.trim() || !/^\S+@\S+\.\S+$/.test(data.email)) errors.push('E-mail institucional inválido.');
  
  const phoneVal = normalizeAngolaPhone(data.phone);
  if (!phoneVal.isValid) errors.push(phoneVal.error || 'Telefone inválido.');

  const passVal = validatePasswordStrength(data.password);
  if (!passVal.isValid) errors.push(passVal.error || 'Senha fraca.');

  if (!data.tradeName.trim()) errors.push('Nome comercial da farmácia é obrigatório.');
  if (!data.legalName.trim()) errors.push('Denominação social da empresa é obrigatória.');

  const nifVal = validateAngolaNIF(data.nif);
  if (!nifVal.isValid) errors.push(nifVal.error || 'NIF da farmácia inválido.');

  if (!data.alvaraComercialNumber.trim()) errors.push('Número do Alvará Comercial é obrigatório.');
  if (!data.alvaraComercialUrl.trim()) errors.push('Upload/comprovativo do Alvará Comercial é obrigatório.');

  if (!data.licencaMinsaNumber.trim()) errors.push('Número da Licença de Funcionamento MINSA é obrigatório.');
  if (!data.licencaMinsaUrl.trim()) errors.push('Documento da Licença do Ministério da Saúde é obrigatório.');

  if (!data.responsavelTecnico.trim()) errors.push('Nome do Farmacêutico Responsável Técnico é obrigatório.');
  if (!data.carteiraProfissional.trim()) errors.push('Inscrição na Ordem dos Farmacêuticos de Angola (OFA) é obrigatória.');

  if (!data.province.trim()) errors.push('Província é obrigatória.');
  if (!data.municipality.trim()) errors.push('Município é obrigatório.');
  if (!data.districtOrBairro.trim()) errors.push('Bairro/Distrito é obrigatório.');
  if (!data.street.trim()) errors.push('Rua/Avenida é obrigatória.');
  if (!data.referencePoint.trim()) errors.push('Ponto de referência é obrigatório para localização em Angola.');

  return {
    isValid: errors.length === 0,
    errors,
  };
}

