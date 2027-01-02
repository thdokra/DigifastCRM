"use client";
import { useT } from "@/hooks/i18n/useT";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AvisoDoCep } from "@/components/contacts/AvisoDoCep";
import { useCampoDeCep } from "@/hooks/contacts/useCampoDeCep";
import type { CampoDoEndereco, EnderecoDoContato } from "@/lib/contacts/endereco-por-cep";
import {
  camposDoFormularioDeContato,
  perfilDoPais,
  type PerfilDoPais,
} from "@/lib/legal/perfil-do-pais";

interface Props {
  /**
   * Prefixo dos `id`/`htmlFor` — a ficha usa `ec` e o cadastro `nc`. Sem ele os
   * dois diálogos abertos ao mesmo tempo (o cadastro abre por cima da ficha em
   * vários fluxos) teriam `id="zip"` duplicado, e o `<label>` do segundo
   * apontaria para o campo do primeiro.
   */
  idPrefix: string;
  valores: EnderecoDoContato;
  /** Grava um campo no formulário dono — RHF na ficha, estado local no cadastro. */
  onCampo: (campo: CampoDoEndereco, valor: string) => void;
  /**
   * A consulta de CEP é coisa do Brasil: a BrasilAPI não conhece código postal
   * de outro país, e o aviso de 8 dígitos seria falso. `false` deixa o campo como
   * texto livre.
   */
  consultarCep: boolean;
  /**
   * O perfil do país da organização. Decide se CEP e UF aparecem: país fora de
   * Brasil e Portugal não tem esses campos fixos (issue #5285). Omitido =
   * perfil brasileiro, para quem renderiza sem ele.
   */
  perfil?: PerfilDoPais;
  disabled?: boolean;
}

/**
 * Os sete campos do endereço da pessoa física, com o CEP preenchendo o resto
 * (#3494, fatia 2).
 *
 * ─── Por que um componente, e não o bloco copiado ──────────────────────────
 *
 * A ficha ganhou estes campos no #3670 e o cadastro não tinha nenhum: duas
 * listas iguais seriam duas telas para corrigir a cada campo novo. O componente
 * é dono do comportamento (CEP → logradouro/bairro/cidade/UF) e recebe os
 * valores por prop, então cada formulário continua com a sua fonte de verdade.
 *
 * ─── O que o CEP NÃO toca ──────────────────────────────────────────────────
 *
 * `number` e `complement` nunca vêm da BrasilAPI: número é do imóvel e o
 * complemento é de quem entrega. A regra mora em `comEnderecoDoCep`
 * (`lib/contacts/endereco-por-cep.ts`), testada sem dublê.
 *
 * ─── CEP inválido não impede salvar ────────────────────────────────────────
 *
 * Campo vazio, 7 dígitos ou letra só NÃO consultam: nada aqui bloqueia o
 * botão de salvar nem valida o campo. O produto atende fora do Brasil e a
 * coluna é texto livre — CEP é erro de preenchimento, não de cadastro.
 *
 * Quando consulta e quando não: `hooks/contacts/useCampoDeCep.ts`, o mesmo campo
 * de Empresas e do paciente da Amigo.
 */
export function CamposDeEndereco({
  idPrefix,
  valores,
  onCampo,
  consultarCep,
  perfil,
  disabled = false,
}: Props) {
  const t = useT();
  const { usaCep, usaUf } = camposDoFormularioDeContato(perfil ?? perfilDoPais(null));
  const { estado, cancelar, aoEntrarESair } = useCampoDeCep({
    valor: valores.zip_code,
    consultar: usaCep && consultarCep,
    aoEncontrar: (endereco) => {
      for (const [campo, valor] of Object.entries(endereco)) {
        onCampo(campo as CampoDoEndereco, valor);
      }
    },
  });

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {usaCep && (
          <div className="space-y-2">
            <Label htmlFor={`${idPrefix}-zip`}>{t("CEP")}</Label>
            <Input
              id={`${idPrefix}-zip`}
              inputMode="numeric"
              autoComplete="postal-code"
              disabled={disabled}
              value={valores.zip_code}
              onChange={(e) => {
                cancelar();
                onCampo("zip_code", e.target.value);
              }}
              {...aoEntrarESair}
            />
          </div>
        )}
        {usaUf && (
          <div className="space-y-2">
            <Label htmlFor={`${idPrefix}-state`}>{t("UF")}</Label>
            <Input
              id={`${idPrefix}-state`}
              disabled={disabled}
              value={valores.state}
              onChange={(e) => onCampo("state", e.target.value)}
            />
          </div>
        )}
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor={`${idPrefix}-street`}>{t("Logradouro")}</Label>
          <Input
            id={`${idPrefix}-street`}
            autoComplete="address-line1"
            disabled={disabled}
            value={valores.street}
            onChange={(e) => onCampo("street", e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-number`}>{t("Número")}</Label>
          <Input
            id={`${idPrefix}-number`}
            autoComplete="address-line2"
            disabled={disabled}
            value={valores.number}
            onChange={(e) => onCampo("number", e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-complement`}>{t("Complemento")}</Label>
          <Input
            id={`${idPrefix}-complement`}
            disabled={disabled}
            value={valores.complement}
            onChange={(e) => onCampo("complement", e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-district`}>{t("Bairro")}</Label>
          <Input
            id={`${idPrefix}-district`}
            disabled={disabled}
            value={valores.district}
            onChange={(e) => onCampo("district", e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-city`}>{t("Cidade")}</Label>
          <Input
            id={`${idPrefix}-city`}
            autoComplete="address-level2"
            disabled={disabled}
            value={valores.city}
            onChange={(e) => onCampo("city", e.target.value)}
          />
        </div>
      </div>
      {usaCep && <AvisoDoCep estado={estado} />}
    </div>
  );
}
