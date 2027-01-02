/**
 * CADASTRAR OS MOTIVOS DO FUNIL, UM POR LINHA (#7626), PELA TELA.
 *
 * O que só a tela responde: a lista que o administrador monta em Etapas do funil
 * chega ao banco, volta igual depois de recarregar e é aceita pelo trigger quando
 * alguém perde um negócio. O motivo com vírgula é o caso que a caixa antiga
 * partia em dois. A janela de perder em si é de `motivos-de-perda-do-funil.spec.ts`;
 * aquela spec semeia o cadastro pelo banco, esta o digita.
 *
 * O funil é próprio desta spec, semeado e apagado por ela.
 *
 *   pnpm e2e:env && pnpm e2e:build
 *   pnpm exec playwright test tests/e2e/motivos-um-por-linha.spec.ts
 */
import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";

import { loginComoAdmin, type CredsE2E } from "./helpers/login-admin";
import { expect, test, type Page } from "./helpers/test";
import { createClient } from "@supabase/supabase-js";

import { carregarEnvLocal } from "../../scripts/lib/env-de-teste";

const CREDS_PATH = path.join(process.cwd(), ".e2e-creds.json");
const EVIDENCIA =
  process.env.E2E_EVIDENCIA_MOTIVOS ?? path.join(process.cwd(), "evidence/motivos-um-por-linha");

const env = carregarEnvLocal();
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL!, env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { autoRefreshToken: false, persistSession: false },
});

let creds: CredsE2E & { org_id: string };
const SUFIXO = `${Date.now()}`.slice(-7);
const NOME_DO_FUNIL = `Motivos E2E ${SUFIXO}`;
const TITULO = `Motivos ${SUFIXO} card`;
const COM_VIRGULA = "Caro, sem verba";

let pipelineId = "";
let etapaAbertaId = "";
let leadId = "";

async function captura(page: Page, nome: string): Promise<void> {
  fs.mkdirSync(EVIDENCIA, { recursive: true });
  await page.screenshot({ path: path.join(EVIDENCIA, `${nome}.png`) });
}

async function limparFixtures(): Promise<void> {
  const { data } = await admin
    .from("crm_pipelines")
    .select("id")
    .eq("organization_id", creds.org_id)
    .like("name", "Motivos E2E %");
  const ids = ((data ?? []) as { id: string }[]).map((p) => p.id);
  if (ids.length === 0) return;
  await admin.from("crm_lead_activities").delete().in("pipeline_id", ids);
  await admin.from("crm_leads").delete().in("pipeline_id", ids);
  await admin.from("crm_stages").delete().in("pipeline_id", ids);
  await admin.from("crm_pipelines").delete().in("id", ids);
}

test.describe("Motivos do funil, um por linha", () => {
  test.describe.configure({ timeout: 240_000 });

  test.beforeAll(async () => {
    if (!fs.existsSync(CREDS_PATH)) {
      execFileSync("npx", ["tsx", "scripts/seed-e2e-credentials.ts"], { stdio: "inherit" });
    }
    creds = JSON.parse(fs.readFileSync(CREDS_PATH, "utf8")) as typeof creds;
    await limparFixtures();

    const { data: funil, error: erroFunil } = await admin
      .from("crm_pipelines")
      .insert({
        organization_id: creds.org_id,
        name: NOME_DO_FUNIL,
        slug: `motivos-e2e-${SUFIXO}`,
        settings: {
          lost_reasons: ["Achou longe", { label: "Possível fraude", categoria: "Ausência" }],
          won_reasons: ["Indicação"],
        },
      })
      .select("id")
      .single();
    if (erroFunil) throw new Error(`funil: ${erroFunil.message}`);
    pipelineId = (funil as { id: string }).id;

    for (const [nome, posicao, perda] of [
      ["Aberto", 1000, false],
      ["Perdido", 2000, true],
    ] as [string, number, boolean][]) {
      const { data, error } = await admin
        .from("crm_stages")
        .insert({
          organization_id: creds.org_id,
          pipeline_id: pipelineId,
          name: nome,
          slug: `${nome.toLowerCase()}-${SUFIXO}`,
          position: posicao,
          is_lost: perda,
        })
        .select("id")
        .single();
      if (error) throw new Error(`etapa ${nome}: ${error.message}`);
      if (nome === "Aberto") etapaAbertaId = (data as { id: string }).id;
    }

    const { data: lead, error: erroLead } = await admin
      .from("crm_leads")
      .insert({
        organization_id: creds.org_id,
        pipeline_id: pipelineId,
        stage_id: etapaAbertaId,
        title: TITULO,
        position_in_stage: 1000,
        source: "manual",
      })
      .select("id")
      .single();
    if (erroLead) throw new Error(`lead: ${erroLead.message}`);
    leadId = (lead as { id: string }).id;
  });

  test.afterAll(async () => {
    await limparFixtures();
  });

  test("o administrador cadastra, renomeia e remove, e o motivo com vírgula fecha um negócio", async ({
    page,
  }) => {
    await loginComoAdmin(page, creds);
    await page.goto("/app/settings/tenant/pipelines");
    await page.getByTestId(`abrir-editor-${pipelineId}`).click();
    const editor = page.getByTestId(`editor-${pipelineId}`);
    const perda = editor.getByTestId(`funil-${pipelineId}-motivos-de-perda`);
    const ganho = editor.getByTestId(`funil-${pipelineId}-motivos-de-ganho`);
    await expect(perda.getByLabel("Motivos de perda 2")).toHaveValue("Possível fraude");

    // ── 1. ACRESCENTAR: Enter num, botão no outro; o repetido é recusado ───
    const novo = perda.getByPlaceholder("Novo motivo");
    await novo.fill(COM_VIRGULA);
    await novo.press("Enter");
    await expect(perda.getByLabel("Motivos de perda 3")).toHaveValue(COM_VIRGULA);
    await novo.fill(COM_VIRGULA);
    await perda.getByRole("button", { name: "Acrescentar motivo de perda" }).click();
    await expect(perda.getByRole("alert")).toHaveText("Este motivo já existe neste funil.");
    await perda.scrollIntoViewIfNeeded();
    await captura(page, "01-repetido-recusado");

    // ── 2. CATEGORIA, RENOMEAR E REMOVER, cada um na própria linha ─────────
    await perda.getByLabel(`Categoria do motivo ${COM_VIRGULA}`).click();
    await page.getByRole("option", { name: "Nós", exact: true }).click();
    await perda.getByLabel("Motivos de perda 2").fill("Fraude confirmada");
    await perda.getByRole("button", { name: "Remover motivo Achou longe" }).click();
    await expect(novo, "o foco não pode voltar ao topo da página").toBeFocused();

    // ── 3. O DIGITADO E NÃO ACRESCENTADO vai junto no salvar ───────────────
    await novo.fill("Mudou de cidade");
    await ganho.getByPlaceholder("Novo motivo").fill("Prazo, preço");
    await editor.getByRole("button", { name: "Salvar vocabulário e campos" }).click();
    await expect(page.getByText(`${NOME_DO_FUNIL} atualizado.`)).toBeVisible();

    const { data: funil } = await admin
      .from("crm_pipelines")
      .select("settings")
      .eq("id", pipelineId)
      .single();
    expect((funil as { settings: unknown }).settings).toMatchObject({
      lost_reasons: [
        { label: "Fraude confirmada", categoria: "Ausência" },
        { label: COM_VIRGULA, categoria: "Nós" },
        "Mudou de cidade",
      ],
      won_reasons: ["Indicação", "Prazo, preço"],
    });

    await page.reload();
    await page.getByTestId(`abrir-editor-${pipelineId}`).click();
    await expect(perda.getByTestId(`funil-${pipelineId}-motivos-de-perda-linha`)).toHaveCount(3);
    await expect(perda.getByLabel("Motivos de perda 2")).toHaveValue(COM_VIRGULA);
    await perda.scrollIntoViewIfNeeded();
    await captura(page, "02-salvo-e-recarregado");

    // ── 4. CELULAR: a linha cabe inteira, sem rolagem lateral ──────────────
    await page.setViewportSize({ width: 375, height: 812 });
    const lixeira = perda.getByRole("button", { name: `Remover motivo ${COM_VIRGULA}` });
    await lixeira.scrollIntoViewIfNeeded();
    const caixa = (await lixeira.boundingBox())!;
    expect(caixa.x + caixa.width).toBeLessThanOrEqual(375);
    expect((await perda.getByLabel("Motivos de perda 2").boundingBox())!.width).toBeGreaterThan(180);
    const categoria = (await perda.getByLabel(`Categoria do motivo ${COM_VIRGULA}`).boundingBox())!;
    expect(Math.abs(caixa.y - categoria.y), "a lixeira fica na linha da categoria").toBeLessThan(10);
    await page.screenshot({ path: path.join(EVIDENCIA, "03-celular.png") });
    await page.setViewportSize({ width: 1280, height: 720 });

    // ── 5. O MOTIVO COM VÍRGULA PASSA PELO TRIGGER ─────────────────────────
    await page.goto(`/app/pipelines/${pipelineId}`);
    await expect(page.getByText(TITULO, { exact: true })).toBeVisible({ timeout: 30_000 });
    await page.getByRole("button", { name: "Ações do negócio" }).first().click();
    await page.getByRole("menuitem", { name: "Marcar como perdido" }).click();
    await page.locator(`input[name="lost-reason"][value="${COM_VIRGULA}"]`).check();
    await captura(page, "04-janela-de-perder");
    const resposta = page.waitForResponse(
      (r) => r.url().includes(`/leads/${leadId}/lose`) && r.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Confirmar" }).click();
    expect((await resposta).status()).toBe(200);
    const { data: lead } = await admin
      .from("crm_leads")
      .select("lost_reason, status")
      .eq("id", leadId)
      .single();
    expect(lead).toMatchObject({ lost_reason: COM_VIRGULA, status: "lost" });
  });
});
