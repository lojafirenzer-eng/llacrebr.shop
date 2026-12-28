import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  AMOR_PRODUCTS,
  BUNDLES,
  CATALOG_PRODUCTS,
  GIFT_PRODUCTS,
  KITS,
  NATAL_PRODUCTS,
  PANETONE_PRODUCTS,
  UGC_COLLECTION_PRODUCTS,
  findKit,
} from "@/lib/cart";
import { handleCatalogoShopify, montarCatalogoShopify, SHOPIFY_HEADERS } from "@/lib/catalogo-shopify";

function parseCsv(csv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < csv.length; i++) {
    const ch = csv[i]!;
    if (inQuotes) {
      if (ch === '"' && csv[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

describe("CSV de importação Shopify (/api/public/catalogo-shopify.csv)", () => {
  it("tem cabeçalho idêntico às 61 colunas do template anexado", () => {
    const template = fs.readFileSync(
      path.join(process.cwd(), "public", "assets", "aistudio", "product_template_f41b9562.csv"),
      "utf8",
    );
    const templateHeader = template.split(/\r?\n/)[0]!;
    const csv = montarCatalogoShopify();
    const lines = parseCsv(csv);

    expect(lines[0]!.join(",")).toBe(templateHeader);
    expect(lines[0]!).toHaveLength(SHOPIFY_HEADERS.length);
    expect(SHOPIFY_HEADERS).toHaveLength(61);

    for (const row of lines) {
      expect(row).toHaveLength(61);
    }
  });

  it("inclui todos os 61 produtos (51 ativos + 10 pré-lançamento) com preços e imagens reais", () => {
    const expectedTotal =
      KITS.length +
      BUNDLES.length +
      GIFT_PRODUCTS.length +
      NATAL_PRODUCTS.length +
      AMOR_PRODUCTS.length +
      PANETONE_PRODUCTS.length +
      UGC_COLLECTION_PRODUCTS.length +
      CATALOG_PRODUCTS.length;

    const csv = montarCatalogoShopify();
    const rows = parseCsv(csv).slice(1);
    const idxTitle = SHOPIFY_HEADERS.indexOf("Title");
    const idxHandle = SHOPIFY_HEADERS.indexOf("URL handle");
    const idxPublished = SHOPIFY_HEADERS.indexOf("Published on online store");
    const idxStatus = SHOPIFY_HEADERS.indexOf("Status");
    const idxSku = SHOPIFY_HEADERS.indexOf("SKU");
    const idxPrice = SHOPIFY_HEADERS.indexOf("Price");
    const idxImg = SHOPIFY_HEADERS.indexOf("Product image URL");

    const productRows = rows.filter((r) => r[idxTitle] !== "");
    expect(productRows).toHaveLength(expectedTotal);
    expect(productRows).toHaveLength(61);

    const handles = new Set(productRows.map((r) => r[idxHandle]));
    const skus = new Set(productRows.map((r) => r[idxSku]));
    expect(handles.size).toBe(61);
    expect(skus.size).toBe(61);

    const activeRows = productRows.filter((r) => r[idxStatus] === "Active" && r[idxPublished] === "TRUE");
    const draftRows = productRows.filter((r) => r[idxStatus] === "Draft" && r[idxPublished] === "FALSE");
    expect(activeRows).toHaveLength(51);
    expect(draftRows).toHaveLength(10);

    for (const r of productRows) {
      const kit = findKit(r[idxSku]!)!;
      expect(kit).toBeTruthy();
      expect(r[idxPrice]).toBe(Number(kit.price).toFixed(2));
    }

    for (const r of rows) {
      const imgUrl = r[idxImg]!;
      if (!imgUrl) continue;
      expect(imgUrl.startsWith("https://lacrebr.shop/")).toBe(true);
      const pathname = new URL(imgUrl).pathname;
      const diskPath = path.join(process.cwd(), "public", pathname.replace(/^\//, ""));
      expect(fs.existsSync(diskPath), `missing image: ${diskPath}`).toBe(true);
      expect(fs.statSync(diskPath).size).toBeGreaterThan(0);
    }
  });

  it("responde com header de download text/csv", async () => {
    const res = handleCatalogoShopify();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/csv");
    expect(res.headers.get("content-disposition")).toContain("catalogo-lacre-shopify.csv");
  });
});
