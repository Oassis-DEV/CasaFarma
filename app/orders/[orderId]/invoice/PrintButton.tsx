'use client';

// ==============================================================================
// CasaFarma - Botão de impressão do recibo/fatura da encomenda
// ==============================================================================

import React from 'react';
import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function PrintButton() {
  return (
    <Button
      variant="secondary"
      onClick={() => window.print()}
      className="gap-2 print:hidden"
    >
      <Printer size={16} aria-hidden />
      Imprimir / Guardar PDF
    </Button>
  );
}
