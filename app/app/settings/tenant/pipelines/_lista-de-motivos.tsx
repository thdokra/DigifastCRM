"use client";

/**
 * OS MOTIVOS DO FUNIL, UM POR LINHA (#7626) — perda e ganho usam a mesma lista.
 *
 * Eram uma caixa de texto separada por vírgula. Além de um motivo não poder ter
 * vírgula, o nome e a categoria moravam em lugares diferentes, e renomear exigia
 * adivinhar qual pedaço do texto novo era qual motivo antigo. Aqui o nome e a
 * categoria são a mesma linha: renomear não desfaz o vínculo (#4437).
 *
 * O texto digitado em "novo" e não acrescentado fica no estado do PAI, porque
 * salvar o editor também o grava: quem digita e clica direto em salvar não pode
 * perder o motivo em silêncio.
 */
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useT } from "@/hooks/i18n/useT";
import { MAX_CARACTERES_DO_MOTIVO, MAX_MOTIVOS_DO_FUNIL } from "@/lib/schemas/settings";
import { cn } from "@/lib/utils";
import { Trash } from "@/lib/ui/icons";

export interface Motivo {
  label: string;
  categoria?: string;
}

export interface MotivosEmEdicao {
  itens: Motivo[];
  /** O que está no campo "novo motivo" e ainda não virou linha. */
  novo: string;
}

/** O que o salvar grava: as linhas mais o pendente, aparados, sem vazio nem repetido. */
export function motivosParaSalvar({ itens, novo }: MotivosEmEdicao): Motivo[] {
  const porRotulo = new Map<string, Motivo>();
  for (const motivo of [...itens, { label: novo }]) {
    const label = motivo.label.trim();
    if (label && !porRotulo.has(label)) porRotulo.set(label, { ...motivo, label });
  }
  return [...porRotulo.values()];
}

export function ListaDeMotivos({
  id,
  titulo,
  rotuloDoBotao,
  motivos,
  categorias,
  aoMudar,
}: {
  id: string;
  titulo: string;
  /** O nome acessível do botão: a tela tem três "Acrescentar". */
  rotuloDoBotao: string;
  motivos: MotivosEmEdicao;
  /** As categorias do funil; ausente = motivo sem categoria (ganho). */
  categorias?: string[];
  aoMudar: (proximos: MotivosEmEdicao) => void;
}) {
  const t = useT();
  const campoNovo = useRef<HTMLInputElement>(null);
  const [erro, setErro] = useState<string | null>(null);
  const { itens, novo } = motivos;

  const trocar = (indice: number, mudanca: Partial<Motivo>) =>
    aoMudar({ ...motivos, itens: itens.map((m, i) => (i === indice ? { ...m, ...mudanca } : m)) });

  const acrescentar = () => {
    const label = novo.trim();
    if (!label) return;
    if (itens.some((m) => m.label.trim() === label)) {
      setErro(t("Este motivo já existe neste funil."));
      return;
    }
    if (itens.length >= MAX_MOTIVOS_DO_FUNIL) {
      setErro(t("Limite de 50 motivos atingido."));
      return;
    }
    setErro(null);
    aoMudar({ itens: [...itens, { label }], novo: "" });
    campoNovo.current?.focus();
  };

  return (
    <div className="space-y-1" data-testid={id}>
      <Label className="text-xs" htmlFor={id}>
        {titulo}
      </Label>
      {itens.map((motivo, indice) => (
        // A chave é a posição: o rótulo muda a cada tecla e recriaria o campo em uso.
        <div
          key={indice}
          // No celular a categoria desce: ao lado, ela deixava 69px para o nome.
          className={cn("flex items-center gap-2", categorias && "flex-wrap sm:flex-nowrap")}
          data-testid={`${id}-linha`}
        >
          <Input
            aria-label={`${titulo} ${indice + 1}`}
            className={cn(
              "h-8 min-w-0 max-w-sm flex-1 text-xs",
              categorias && "basis-full sm:basis-0",
            )}
            maxLength={MAX_CARACTERES_DO_MOTIVO}
            value={motivo.label}
            onChange={(e) => trocar(indice, { label: e.target.value })}
          />
          {categorias ? (
            <Select
              // O Select recusa value="", daí o "__sem__".
              value={motivo.categoria ?? "__sem__"}
              onValueChange={(valor) =>
                trocar(indice, { categoria: valor === "__sem__" ? undefined : valor })
              }
            >
              <SelectTrigger
                className="h-8 w-auto min-w-0 flex-1 text-xs sm:w-56 sm:flex-none"
                aria-label={`${t("Categoria do motivo")} ${motivo.label}`}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__sem__">{t("Sem categoria")}</SelectItem>
                {/* A atual entra à parte: escondida do funil, ela ainda vale para quem já a usa (#4437). */}
                {[...new Set([...categorias, ...(motivo.categoria ? [motivo.categoria] : [])])].map(
                  (categoria) => (
                    <SelectItem key={categoria} value={categoria}>
                      {categoria}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 shrink-0 px-2"
            aria-label={`${t("Remover motivo")} ${motivo.label}`}
            onClick={() => {
              setErro(null);
              aoMudar({ ...motivos, itens: itens.filter((_, i) => i !== indice) });
              // O botão clicado some; sem isto o foco do teclado volta ao topo da página.
              campoNovo.current?.focus();
            }}
          >
            <Trash size={14} aria-hidden />
          </Button>
        </div>
      ))}
      <div className="flex items-center gap-2 pt-1">
        <Input
          ref={campoNovo}
          id={id}
          placeholder={t("Novo motivo")}
          className="h-8 min-w-0 max-w-sm flex-1 text-xs"
          maxLength={MAX_CARACTERES_DO_MOTIVO}
          value={novo}
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro ? `${id}-erro` : undefined}
          onChange={(e) => {
            setErro(null);
            aoMudar({ ...motivos, novo: e.target.value });
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              acrescentar();
            }
          }}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 shrink-0 text-xs"
          aria-label={rotuloDoBotao}
          onClick={acrescentar}
        >
          {t("Acrescentar")}
        </Button>
      </div>
      {erro ? (
        <p id={`${id}-erro`} role="alert" className="text-xs text-destructive">
          {erro}
        </p>
      ) : null}
    </div>
  );
}
