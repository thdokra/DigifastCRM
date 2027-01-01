/**
 * AS CATEGORIAS DE PERDA DO FUNIL (#4437) — a régua que a tela de Funis, o
 * filtro do quadro e o relatório "Perdas" passam a compartilhar.
 *
 * O defeito que estes casos trancam tem duas caras, e as duas aparecem no mesmo
 * funil instalado:
 *
 *   1. a lista era do PRODUTO (Cliente, Concorrência, Mérito, Nós, Ausência),
 *      fixa no código — a organização não criava "Risco"/"Operacional" nem
 *      escondia "Mérito";
 *   2. a categoria de cada motivo era indexada pelo TEXTO dele, então renomear
 *      o motivo ("Possível fraude" → "Fraude confirmada") apagava a categoria.
 *      O caso real do "Risco" gravado à mão antes da tela existir é o controle:
 *      ele tem de sobreviver ao rename e ao primeiro save, sem migration.
 */
import { describe, expect, it } from "vitest";

import { CATEGORIAS_DE_PERDA } from "@/lib/schemas/leads";

import {
  SEM_CATEGORIA,
  categoriasDeclaradasDoFunil,
  categoriasDoFunil,
  categoriasEditaveisDoFunil,
  categoriasUsadasPelosMotivos,
} from "./motivos-de-perda-do-funil";

/** O funil da issue: dois motivos administrativos sem categoria e o "Risco" à mão. */
const FUNIL_DA_ISSUE = {
  lost_reasons: [
    "É fornecedor",
    "Card duplicado",
    { label: "Possível fraude", categoria: "Risco" },
  ],
};

describe("catálogo de categorias do funil (#4437)", () => {
  it("funil que nunca declarou abre com as cinco de FÁBRICA", () => {
    expect(categoriasDeclaradasDoFunil({})).toBeNull();
    expect(categoriasDoFunil({})).toEqual([...CATEGORIAS_DE_PERDA]);
    expect(categoriasEditaveisDoFunil({})).toEqual([...CATEGORIAS_DE_PERDA]);
    // Sem settings nenhum também: a tela não pode abrir sem categoria.
    expect(categoriasDoFunil(null)).toEqual([...CATEGORIAS_DE_PERDA]);
    expect(categoriasEditaveisDoFunil(undefined)).toEqual([...CATEGORIAS_DE_PERDA]);
  });

  it("a categoria fora da fábrica, JÁ EM USO, entra na lista — o caso «Risco»", () => {
    expect(categoriasUsadasPelosMotivos(FUNIL_DA_ISSUE)).toEqual(["Risco"]);
    expect(categoriasDoFunil(FUNIL_DA_ISSUE)).toEqual([...CATEGORIAS_DE_PERDA, "Risco"]);
    // A tela edita esse mesmo catálogo na primeira abertura: é o primeiro save
    // que grava o "Risco" na lista do funil, sem tocar no motivo.
    expect(categoriasEditaveisDoFunil(FUNIL_DA_ISSUE)).toEqual([
      ...CATEGORIAS_DE_PERDA,
      "Risco",
    ]);
  });

  it("lista declarada manda, na ordem declarada, e não vira fábrica", () => {
    const settings = {
      lost_reason_categories: ["Risco", "Operacional", "Cliente"],
      lost_reasons: [{ label: "Possível fraude", categoria: "Risco" }],
    };
    expect(categoriasDeclaradasDoFunil(settings)).toEqual(["Risco", "Operacional", "Cliente"]);
    expect(categoriasEditaveisDoFunil(settings)).toEqual(["Risco", "Operacional", "Cliente"]);
    expect(categoriasDoFunil(settings)).toEqual(["Risco", "Operacional", "Cliente"]);
  });

  it("esconder é NÃO estar na lista declarada — e a categoria em uso não some do catálogo", () => {
    // "Mérito" foi escondida, mas um motivo ainda é "Mérito".
    const settings = {
      lost_reason_categories: ["Cliente", "Risco"],
      lost_reasons: [
        { label: "Sem perfil", categoria: "Mérito" },
        { label: "Possível fraude", categoria: "Risco" },
      ],
    };
    // A tela NÃO reoferece a escondida (senão esconder não esconderia nada)...
    expect(categoriasEditaveisDoFunil(settings)).toEqual(["Cliente", "Risco"]);
    // ...mas o filtro e o relatório continuam alcançando quem já é "Mérito".
    expect(categoriasDoFunil(settings)).toEqual(["Cliente", "Risco", "Mérito"]);
  });

  it("`[]` é decisão da organização, não «nunca declarou»: a fábrica não ressuscita", () => {
    expect(categoriasDeclaradasDoFunil({ lost_reason_categories: [] })).toEqual([]);
    expect(categoriasEditaveisDoFunil({ lost_reason_categories: [] })).toEqual([]);
    expect(categoriasDoFunil({ lost_reason_categories: [] })).toEqual([]);
    // Com motivo em uso ainda sobra o que agrupar — mas só isso.
    expect(
      categoriasDoFunil({
        lost_reason_categories: [],
        lost_reasons: [{ label: "Possível fraude", categoria: "Risco" }],
      }),
    ).toEqual(["Risco"]);
  });

  it("item sujo derruba só ele: cadastro à mão não devolve o funil ao padrão", () => {
    const settings = {
      lost_reason_categories: ["Risco", "   ", 42, "x".repeat(41), "Risco", " Operacional "],
    };
    expect(categoriasDeclaradasDoFunil(settings)).toEqual(["Risco", "Operacional"]);
  });

  it("teto: no máximo 30 categorias, na ordem em que vieram", () => {
    const muitas = Array.from({ length: 35 }, (_, i) => `Categoria ${i}`);
    expect(categoriasDeclaradasDoFunil({ lost_reason_categories: muitas })).toHaveLength(30);
    expect(categoriasDeclaradasDoFunil({ lost_reason_categories: muitas })?.[0]).toBe("Categoria 0");
  });
});

describe("o rótulo do que não tem categoria (#4437)", () => {
  it("é texto explícito, não string vazia", () => {
    expect(SEM_CATEGORIA).toBe("Sem categoria");
  });
});
