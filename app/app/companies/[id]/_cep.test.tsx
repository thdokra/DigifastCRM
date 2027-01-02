/**
 * Editar empresa: o CEP preenche o endereço (#7677). Abrir a edição e passar pelo
 * campo não pode trocar o endereço já gravado; fora do Brasil não há consulta.
 */
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const pais = vi.hoisted(() => ({ valor: null as string | null }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (texto: string) => texto }));
vi.mock("@/hooks/auth/AuthProvider", () => ({
  useAuth: () => ({
    user: { id: "u-1", is_platform_admin: false },
    activeOrg: { orgId: "o-1", name: "Loja", role: "agent", country: pais.valor },
  }),
}));

import { CompanyDetailClient } from "./_client";

const consultas: string[] = [];
const gravacoes: Array<Record<string, unknown>> = [];

beforeEach(() => {
  pais.valor = null;
  consultas.length = 0;
  gravacoes.length = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (String(url).includes("/contacts/cep?")) {
        consultas.push(String(url));
        return Response.json({
          data: { cep: "01310-100", street: "Avenida Paulista", district: null, city: "São Paulo", state: "SP" },
        });
      }
      if (init?.method === "PATCH") gravacoes.push(JSON.parse(init.body as string));
      const company = {
        id: "e-1", legal_name: "Loja", zip_code: "80000-000", street: "Rua corrigida à mão",
        number: "10", complement: "fundos", district: "Centro", city: "Curitiba", state: "PR",
      };
      return Response.json({ data: { company, people: [], contacts: [] } });
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

async function abrir() {
  const user = userEvent.setup();
  render(<CompanyDetailClient id="e-1" />);
  await user.click(await screen.findByRole("button", { name: "Editar empresa" }));
  return user;
}

it("trocar o CEP grava o endereço novo; o que a resposta não trouxe fica como estava", async () => {
  const user = await abrir();
  await user.clear(screen.getByLabelText("CEP"));
  await user.type(screen.getByLabelText("CEP"), "01310100");
  await user.tab();
  await waitFor(() => expect(screen.getByLabelText("Rua")).toHaveValue("Avenida Paulista"));
  await user.click(screen.getByRole("button", { name: "Salvar" }));

  await waitFor(() => expect(gravacoes).toHaveLength(1));
  expect(gravacoes[0]).toMatchObject({
    zip_code: "01310-100", street: "Avenida Paulista", number: "10", complement: "fundos",
    district: "Centro", city: "São Paulo", state: "SP",
  });
});

it("passar pelo CEP gravado, sem mudar, não consulta", async () => {
  const user = await abrir();
  await user.click(screen.getByLabelText("CEP"));
  await user.tab();
  expect(consultas).toEqual([]);
  expect(screen.getByLabelText("Rua")).toHaveValue("Rua corrigida à mão");
});

it("fora do Brasil o código postal é texto livre", async () => {
  pais.valor = "PT";
  const user = await abrir();
  await user.clear(screen.getByLabelText("CEP"));
  await user.type(screen.getByLabelText("CEP"), "12345678");
  await user.tab();
  expect(consultas).toEqual([]);
});
