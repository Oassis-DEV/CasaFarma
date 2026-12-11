'use client';

// ==============================================================================
// CasaFarma - Registo Regulatório de Farmácia / Distribuidor Credenciado
// ==============================================================================

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Building2, Scale, ShieldCheck } from 'lucide-react';
import { registerPharmacyAction } from '@/app/actions/auth';
import { ANGOLA_PROVINCES } from '@/lib/auth/constants';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';
import { AuthShell } from '@/components/auth/AuthShell';

export default function RegisterPharmacyPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorList, setErrorList] = useState<string[]>([]);

  // Estados dos campos
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+244 9');
  const [password, setPassword] = useState('');

  const [tradeName, setTradeName] = useState('');
  const [legalName, setLegalName] = useState('');
  const [nif, setNif] = useState('');

  const [alvaraComercialNumber, setAlvaraComercialNumber] = useState('');
  const [alvaraComercialUrl, setAlvaraComercialUrl] = useState('');

  const [licencaMinsaNumber, setLicencaMinsaNumber] = useState('');
  const [licencaMinsaUrl, setLicencaMinsaUrl] = useState('');

  const [responsavelTecnico, setResponsavelTecnico] = useState('');
  const [carteiraProfissional, setCarteiraProfissional] = useState('');

  const [province, setProvince] = useState<string>('Luanda');
  const [municipality, setMunicipality] = useState('');
  const [districtOrBairro, setDistrictOrBairro] = useState('');
  const [street, setStreet] = useState('');
  const [referencePoint, setReferencePoint] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage(null);
    setErrorList([]);

    const formData = new FormData();
    formData.append('fullName', fullName);
    formData.append('email', email);
    formData.append('phone', phone);
    formData.append('password', password);

    formData.append('tradeName', tradeName);
    formData.append('legalName', legalName);
    formData.append('nif', nif);

    formData.append('alvaraComercialNumber', alvaraComercialNumber);
    formData.append('alvaraComercialUrl', alvaraComercialUrl);

    formData.append('licencaMinsaNumber', licencaMinsaNumber);
    formData.append('licencaMinsaUrl', licencaMinsaUrl);

    formData.append('responsavelTecnico', responsavelTecnico);
    formData.append('carteiraProfissional', carteiraProfissional);

    formData.append('province', province);
    formData.append('municipality', municipality);
    formData.append('districtOrBairro', districtOrBairro);
    formData.append('street', street);
    formData.append('referencePoint', referencePoint);
    formData.append('termsAccepted', acceptedTerms ? 'true' : 'false');

    try {
      const result = await registerPharmacyAction(formData);
      if (!result.success) {
        setErrorMessage(result.message || 'Falha no registo regulatório.');
        if (result.errors) setErrorList(result.errors);
        setLoading(false);
        return;
      }

      router.push(result.redirectUrl || '/dashboard/pharmacy/pending-approval');
      router.refresh();
    } catch {
      setErrorMessage('Erro de comunicação com o servidor regulatório.');
      setLoading(false);
    }
  };

  return (
    <AuthShell
      width="3xl"
      eyebrow={
        <span className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-brand">
          <Building2 size={14} aria-hidden />
          Credenciamento sanitário
        </span>
      }
      title="Credenciamento de farmácia"
      subtitle="Adesão ao marketplace regulado CasaFarma em conformidade com as diretrizes do Ministério da Saúde de Angola (MINSA) e ARMED."
      footer={
        <p>
          Já possui farmácia credenciada?{' '}
          <Link href="/auth/login" className="font-medium text-brand hover:underline">
            Aceder ao portal de farmácias
          </Link>
        </p>
      }
    >
      <Alert
        tone="warning"
        icon={<Scale size={20} aria-hidden />}
        title="Aviso legal e sanitário obrigatório"
        className="mb-6"
      >
        Ao concluir o registo, a sua conta entra automaticamente{' '}
        <strong className="text-ink">em análise</strong>. As funcionalidades de venda,
        catálogo de medicamentos e gestão de stock permanecem bloqueadas até que a equipa de
        auditoria e inspeção farmacêutica valide a autenticidade do alvará comercial e da
        licença MINSA.
      </Alert>

      {errorMessage && (
        <Alert
          tone="danger"
          icon={<AlertTriangle size={18} aria-hidden />}
          title={errorMessage}
          className="mb-6"
        >
          {errorList.length > 0 && (
            <ul className="list-inside list-disc space-y-0.5">
              {errorList.map((err, idx) => (
                <li key={idx}>{err}</li>
              ))}
            </ul>
          )}
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="space-y-8">
        <Section title="Identificação da sociedade comercial" step={1}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Nome comercial / fantasia"
              required
              placeholder="ex.: Farmácia Benguela Saúde"
              value={tradeName}
              onChange={(e) => setTradeName(e.target.value)}
            />
            <Input
              label="Denominação social (razão social)"
              required
              placeholder="ex.: Benguela Medicamentos & Cosméticos Lda."
              value={legalName}
              onChange={(e) => setLegalName(e.target.value)}
            />
            <div className="sm:col-span-2">
              <Input
                label="NIF da sociedade comercial (Angola)"
                required
                inputMode="numeric"
                maxLength={10}
                placeholder="10 dígitos numéricos (ex.: 5412345678)"
                value={nif}
                onChange={(e) => setNif(e.target.value)}
              />
            </div>
          </div>
        </Section>

        <Section title="Conformidade sanitária e licenças (MINSA / ARMED / OFA)" step={2}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Número do alvará comercial"
              required
              placeholder="ex.: ALV-LUA-2025-4491"
              value={alvaraComercialNumber}
              onChange={(e) => setAlvaraComercialNumber(e.target.value)}
            />
            <Input
              label="URL / arquivo do alvará comercial"
              type="url"
              required
              placeholder="https://armazenamento.ao/docs/alvara.pdf"
              value={alvaraComercialUrl}
              onChange={(e) => setAlvaraComercialUrl(e.target.value)}
              hint="PDF ou imagem do documento oficial."
            />
            <Input
              label="Nº da licença de funcionamento MINSA / ARMED"
              required
              placeholder="ex.: MINSA-ARMED-2024-890"
              value={licencaMinsaNumber}
              onChange={(e) => setLicencaMinsaNumber(e.target.value)}
            />
            <Input
              label="URL / arquivo da licença MINSA"
              type="url"
              required
              placeholder="https://armazenamento.ao/docs/licenca_minsa.pdf"
              value={licencaMinsaUrl}
              onChange={(e) => setLicencaMinsaUrl(e.target.value)}
              hint="PDF ou imagem do documento oficial."
            />
            <Input
              label="Farmacêutico responsável técnico (RT)"
              required
              placeholder="Nome completo do farmacêutico"
              value={responsavelTecnico}
              onChange={(e) => setResponsavelTecnico(e.target.value)}
            />
            <Input
              label="Inscrição na Ordem dos Farmacêuticos (OFA)"
              required
              placeholder="ex.: OFA-8921-AO"
              value={carteiraProfissional}
              onChange={(e) => setCarteiraProfissional(e.target.value)}
            />
          </div>
        </Section>

        <Section title="Localização física do estabelecimento" step={3}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Select
              label="Província"
              required
              value={province}
              onChange={(e) => setProvince(e.target.value)}
            >
              {ANGOLA_PROVINCES.map((prov) => (
                <option key={prov} value={prov}>
                  {prov}
                </option>
              ))}
            </Select>
            <Input
              label="Município"
              required
              placeholder="ex.: Talatona, Belas, Luanda"
              value={municipality}
              onChange={(e) => setMunicipality(e.target.value)}
            />
            <Input
              label="Bairro / distrito urbano"
              required
              placeholder="ex.: Morro Bento, Alvalade"
              value={districtOrBairro}
              onChange={(e) => setDistrictOrBairro(e.target.value)}
            />
            <div className="sm:col-span-2">
              <Input
                label="Rua / avenida"
                required
                placeholder="ex.: Rua 21 de Janeiro, Prédio 4"
                value={street}
                onChange={(e) => setStreet(e.target.value)}
              />
            </div>
            <Input
              label="Ponto de referência"
              required
              placeholder="ex.: Próximo à Clínica Multiperfil"
              value={referencePoint}
              onChange={(e) => setReferencePoint(e.target.value)}
            />
          </div>
        </Section>

        <Section title="Conta do gestor da farmácia" step={4}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Nome do gestor / titular"
              required
              autoComplete="name"
              placeholder="Nome do administrador da conta"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
            <Input
              label="E-mail corporativo de acesso"
              type="email"
              required
              autoComplete="email"
              placeholder="gerencia@farmacia.ao"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              label="Telefone de contacto (+244)"
              type="tel"
              required
              autoComplete="tel"
              placeholder="+244 923 000 000"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <Input
              label="Palavra-passe corporativa"
              type="password"
              required
              autoComplete="new-password"
              placeholder="Mínimo 8 caracteres (A-Z, a-z, 0-9)"
              hint="Use pelo menos 8 caracteres, com letras e números."
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
        </Section>

        <div className="space-y-3 border-t border-border pt-4">
          <label className="flex items-start gap-2.5 rounded-md border border-border bg-surface-alt p-3 text-xs leading-relaxed text-text-secondary">
            <input
              type="checkbox"
              name="termsAccepted"
              required
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-brand"
            />
            <span>
              Em nome da farmácia, li e aceito os{' '}
              <Link href="/legal/terms" className="font-medium text-brand hover:underline">
                Termos e Condições
              </Link>
              , a{' '}
              <Link href="/legal/privacy" className="font-medium text-brand hover:underline">
                Política de Privacidade
              </Link>{' '}
              e a{' '}
              <Link href="/legal/cookies" className="font-medium text-brand hover:underline">
                Política de Cookies
              </Link>
              .
            </span>
          </label>

          <Button type="submit" size="lg" disabled={loading} className="w-full gap-2">
            {loading && <Spinner size={18} />}
            Enviar
          </Button>
          <p className="text-center text-xs text-text-muted">
            Ao submeter, declara sob compromisso de honra a veracidade dos documentos
            farmacêuticos apresentados.
          </p>
        </div>
      </form>
    </AuthShell>
  );
}

function Section({
  title,
  step,
  children,
}: {
  title: string;
  step: number;
  children: React.ReactNode;
}) {
  return (
    <Card className="space-y-4 p-5 sm:p-6">
      <div className="flex items-center gap-2 border-b border-border pb-3">
        <Badge tone="brand" size="sm" icon={<ShieldCheck size={12} aria-hidden />}>
          {step}
        </Badge>
        <h2 className="text-sm font-bold text-ink">{title}</h2>
      </div>
      {children}
    </Card>
  );
}
