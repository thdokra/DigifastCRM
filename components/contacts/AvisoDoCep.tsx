"use client";
import { useT } from "@/hooks/i18n/useT";
import type { EstadoDaConsultaDeCep } from "@/hooks/contacts/usePreenchimentoPorCep";

/** O que a consulta de CEP tem a dizer (`useCampoDeCep`). Nunca impede salvar. */
export function AvisoDoCep({ estado }: { estado: EstadoDaConsultaDeCep }) {
  const t = useT();
  const aviso =
    estado === "buscando"
      ? t("Buscando o CEP…")
      : estado === "invalido"
        ? t("CEP deve ter 8 dígitos.")
        : estado === "nao_encontrado"
          ? t("CEP não encontrado.")
          : estado === "falhou"
            ? t("Não foi possível consultar o CEP agora. Preencha o endereço à mão.")
            : estado === "preenchido"
              ? t("Endereço preenchido pelo CEP.")
              : null;
  if (!aviso) return null;
  const ehErro = estado === "nao_encontrado" || estado === "falhou";
  return (
    <p
      role={ehErro ? "alert" : "status"}
      className={ehErro ? "text-sm text-error-fg" : "text-sm text-text-muted"}
    >
      {aviso}
    </p>
  );
}
