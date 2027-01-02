"use client";
import { useRef } from "react";

import {
  usePreenchimentoPorCep,
  type EstadoDaConsultaDeCep,
} from "@/hooks/contacts/usePreenchimentoPorCep";
import { enderecoDoCep, type EnderecoDoContato } from "@/lib/contacts/endereco-por-cep";

/**
 * O CAMPO de CEP de qualquer formulário de endereço (#7677): sair dele consulta
 * e entrega rua, bairro, cidade e UF para a tela preencher. O aviso ao lado é
 * `AvisoDoCep`.
 *
 * Só o CEP que MUDOU consulta: passar pelo campo (clicar e Tab) trocaria o
 * endereço que alguém corrigiu à mão. Nem depois de falha: "preencha à mão" é o
 * que a tela acabou de pedir.
 *
 * `cancelar` é de quem usa: mudar o texto, fechar o formulário, salvar ou receber
 * o endereço por outro caminho (a consulta de CNPJ) descarta a resposta pendente.
 */
export function useCampoDeCep({
  valor,
  consultar,
  aoEncontrar,
}: {
  valor: string;
  /** A BrasilAPI só conhece CEP: fora do Brasil o campo é texto livre. */
  consultar: boolean;
  aoEncontrar: (endereco: Partial<EnderecoDoContato>) => void;
}): {
  estado: EstadoDaConsultaDeCep;
  cancelar: () => void;
  aoEntrarESair: { onFocus: () => void; onBlur: () => void };
} {
  const { estado, buscar, cancelar } = usePreenchimentoPorCep();
  const valorAoEntrar = useRef("");

  async function aoSair(): Promise<void> {
    // Vazio não tem o que consultar nem o que avisar: só quem digitou um CEP
    // incompleto recebe a dica.
    if (!consultar || valor === valorAoEntrar.current || !valor.trim()) return;
    const resposta = await buscar(valor);
    if (resposta) aoEncontrar(enderecoDoCep(resposta));
  }

  return {
    estado,
    cancelar,
    aoEntrarESair: {
      onFocus: () => {
        valorAoEntrar.current = valor;
      },
      onBlur: () => void aoSair(),
    },
  };
}
