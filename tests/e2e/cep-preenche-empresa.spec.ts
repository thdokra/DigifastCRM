/**
 * O CEP PREENCHE O ENDEREÇO DA EMPRESA (#7677), PELA TELA E COM A BRASILAPI REAL.
 *
 * O que só isto responde: o clique fora do campo vira consulta ao serviço
 * público, volta ao formulário e é gravado, ao criar e ao editar. Fora do CI
 * porque depende de um serviço na internet; as regras (não consultar sem mudança,
 * país, resposta atrasada) são dos testes ao lado das telas.
 *
 *   pnpm e2e:env && pnpm e2e:build
 *   pnpm exec playwright test tests/e2e/cep-preenche-empresa.spec.ts
 */
import * as fs from "node:fs";
import * as path from "node:path";

import { createClient } from "@supabase/supabase-js";

import { lerCreds, loginComoAdmin } from "./helpers/login-admin";
import { expect, test } from "./helpers/test";
import { credenciaisSupabaseDeTeste } from "../../scripts/lib/env-de-teste";

const EVIDENCIA = path.join(process.cwd(), "evidence/cep-preenche-empresa");
const CHAVE_MODULO = "MODULO_CRM_B2B";
const NOME = `CEP E2E ${`${Date.now()}`.slice(-7)}`;
const { url, serviceRole } = credenciaisSupabaseDeTeste();
const db = createClient(url, serviceRole, { auth: { persistSession: false } });
let moduloAntes: string | null = null;

test.describe.configure({ timeout: 120_000 });

test.beforeAll(async () => {
  const antes = await db.from("platform_config").select("valor").eq("chave", CHAVE_MODULO).maybeSingle();
  moduloAntes = (antes.data as { valor: string } | null)?.valor ?? null;
  const { error } = await db
    .from("platform_config")
    .upsert(
      { chave: CHAVE_MODULO, valor: "ligado", eh_segredo: false, semeado_do_env: false },
      { onConflict: "chave" },
    );
  if (error) throw new Error(error.message);
});

test.afterAll(async () => {
  await db.from("companies").delete().like("legal_name", "CEP E2E %");
  if (moduloAntes === null) await db.from("platform_config").delete().eq("chave", CHAVE_MODULO);
  else await db.from("platform_config").update({ valor: moduloAntes }).eq("chave", CHAVE_MODULO);
});

const gravada = async () =>
  (
    await db
      .from("companies")
      .select("zip_code, street, number, complement, district, city, state")
      .eq("legal_name", NOME)
      .single()
  ).data;

test("o CEP preenche o endereço ao criar e ao editar a empresa", async ({ page }) => {
  fs.mkdirSync(EVIDENCIA, { recursive: true });
  const foto = (nome: string) => page.screenshot({ path: path.join(EVIDENCIA, `${nome}.png`) });
  await loginComoAdmin(page, lerCreds());

  // ── CRIAR ────────────────────────────────────────────────────────────────
  await page.goto("/app/companies");
  await page.getByRole("button", { name: "Nova empresa" }).first().click();
  const nova = page.getByRole("dialog");
  await nova.getByLabel("Razão social").fill(NOME);
  await nova.getByLabel("Número").fill("1578");
  await nova.getByLabel("CEP").fill("01310100");
  await nova.getByLabel("CEP").press("Tab");
  await expect(nova.getByText("Endereço preenchido pelo CEP.")).toBeVisible({ timeout: 15_000 });
  await expect(nova.getByLabel("Rua")).toHaveValue("Avenida Paulista");
  await expect(nova.getByLabel("Número")).toHaveValue("1578");
  await nova.getByLabel("CEP").scrollIntoViewIfNeeded();
  await foto("01-nova-empresa");
  await nova.getByRole("button", { name: "Criar" }).click();
  // O botão vira "Salvando…" antes de a linha existir: a espera é pelo banco.
  await expect.poll(gravada).toMatchObject({
    zip_code: "01310-100", street: "Avenida Paulista", number: "1578",
    district: "Bela Vista", city: "São Paulo", state: "SP",
  });
  await expect(nova.getByLabel("CEP")).toHaveCount(0);
  await page.keyboard.press("Escape");

  // ── EDITAR: inexistente só avisa; o novo CEP troca o endereço ────────────
  await expect(page).toHaveURL(/\/app\/companies\/[0-9a-f-]{36}$/);
  await page.getByRole("button", { name: "Editar empresa" }).click();
  const edicao = page.getByRole("dialog");
  await edicao.getByLabel("CEP").fill("00000000");
  await edicao.getByLabel("CEP").press("Tab");
  await expect(edicao.getByRole("alert")).toBeVisible({ timeout: 15_000 });
  await expect(edicao.getByLabel("Rua")).toHaveValue("Avenida Paulista");
  await page.setViewportSize({ width: 375, height: 812 });
  await edicao.getByLabel("CEP").scrollIntoViewIfNeeded();
  await foto("02-editar-cep-inexistente-celular");
  await page.setViewportSize({ width: 1280, height: 720 });

  await edicao.getByLabel("CEP").fill("20040-020");
  await edicao.getByLabel("CEP").press("Tab");
  await expect(edicao.getByLabel("Cidade")).toHaveValue("Rio de Janeiro", { timeout: 15_000 });
  await foto("03-editar-empresa");
  await edicao.getByRole("button", { name: "Salvar" }).click();
  await expect(edicao).toHaveCount(0);
  expect(await gravada()).toMatchObject({
    zip_code: "20040-020", number: "1578", city: "Rio de Janeiro", state: "RJ",
  });
});
