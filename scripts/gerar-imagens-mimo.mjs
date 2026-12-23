#!/usr/bin/env node
// Gera as fotos das páginas /mimo/* com o Imagen (API do Gemini) e salva em public/mimo/img/*.webp.
//
// Como usar (na pasta do projeto, com GEMINI_API_KEY no .env.local):
//   node scripts/gerar-imagens-mimo.mjs              -> gera só as que ainda não existem
//   node scripts/gerar-imagens-mimo.mjs --forcar     -> gera todas de novo
//   node scripts/gerar-imagens-mimo.mjs --so=encontro-hero,ritual-hero
// Depois: confira as imagens, faça commit de public/mimo/img/ e envie para o GitHub.
//
// Modelo: imagen-4.0-generate-001 (troque com IMAGEN_MODEL=... no .env.local).
// Se o Imagen não estiver liberado na conta, tenta o gemini-2.5-flash-image.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const PASTA = join(RAIZ, "public", "mimo", "img");

// Lê .env.local (e .env) sem depender de pacote extra.
for (const arquivo of [".env.local", ".env"]) {
  const p = join(RAIZ, arquivo);
  if (!existsSync(p)) continue;
  for (const linha of readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const CHAVE = (process.env.GEMINI_API_KEY || "").trim();
const MODELO = (process.env.IMAGEN_MODEL || "imagen-4.0-generate-001").trim();
const MODELO_RESERVA = "gemini-2.5-flash-image";
const API = "https://generativelanguage.googleapis.com/v1beta/models";

// Estilo comum: foto editorial natural, casa real, paleta Lacrê, sem texto.
const ESTILO =
  "Natural editorial lifestyle photograph, shot on a full-frame camera with a 50mm lens, soft natural window light, " +
  "real home interior, authentic textures (linen, ceramic, light wood), gentle depth of field, warm and cozy mood. " +
  "Color palette: warm cream (#FFFDF9), deep chocolate brown (#2E1A12), raspberry red (#B83254) and soft gold (#C88A36) accents. " +
  "The treats are whole freeze-dried strawberries coated in chocolate (round, bite-sized, glossy chocolate shell); " +
  "when broken in half they show a crisp, airy, bright red strawberry interior. " +
  "Candid and believable, not an advertisement, no studio look, no oversaturation. " +
  "Absolutely no text, no letters, no logos, no labels, no packaging, no watermark.";

const IMAGENS = [
  {
    arquivo: "anfitria-hero",
    formato: "16:9",
    cena: "Afternoon coffee table set at home, lit by sunlight from a window. Two handmade ceramic coffee cups, a minimalist white plate with chocolate-coated freeze-dried strawberries, a few broken in half showing the crisp red interior. Linen napkin, light wood table.",
  },
  {
    arquivo: "anfitria-mesa",
    formato: "4:3",
    cena: "Hands of a few women friends reaching for chocolate-coated freeze-dried strawberries on a light wooden serving board in a cozy living room. Spontaneous, relaxed and elegant moment, coffee cups and sparkling water glasses around, faces out of frame.",
  },
  {
    arquivo: "encontro-hero",
    formato: "16:9",
    cena: "Romantic evening at home in dim warm light, a few lit candles, two glasses of red wine and a ceramic bowl of chocolate-coated freeze-dried strawberries on a wooden table. Intimate and welcoming, no people visible.",
  },
  {
    arquivo: "encontro-jogo",
    formato: "4:3",
    cena: "Close-up of two hands breaking a chocolate-coated freeze-dried strawberry in half above a warm wooden table, showing the crisp, airy bright red interior and the chocolate shell. Shallow depth of field, warm evening light.",
  },
  {
    arquivo: "presente-hero",
    formato: "16:9",
    cena: "Hands tying a cream linen ribbon around a minimalist kraft gift box with a small dried flower sprig and a blank delicate card, on a light wooden table, next to a small plate of chocolate-coated freeze-dried strawberries. Soft daylight.",
  },
  {
    arquivo: "sem-culpa-hero",
    formato: "16:9",
    cena: "Bright home kitchen in the afternoon, an adult woman smiling naturally while holding a chocolate-coated freeze-dried strawberry broken in half, a glass of water and fresh fruit on the counter. Relaxed, genuine expression, everyday clothes.",
  },
  {
    arquivo: "ritual-hero",
    formato: "16:9",
    cena: "Adult woman relaxing by a sunny window, holding a steaming ceramic coffee mug with both hands, a small saucer of chocolate-coated freeze-dried strawberries and an open notebook beside her. Calm, peaceful afternoon pause.",
  },
];

function argumentos() {
  const a = process.argv.slice(2);
  const so = (a.find((x) => x.startsWith("--so=")) || "").slice(5).split(",").map((s) => s.trim()).filter(Boolean);
  return { forcar: a.includes("--forcar"), so };
}

async function imagen(prompt, formato) {
  const res = await fetch(`${API}/${MODELO}:predict`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": CHAVE },
    body: JSON.stringify({
      instances: [{ prompt }],
      parameters: { sampleCount: 1, aspectRatio: formato, personGeneration: "allow_adult" },
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${MODELO}: ${res.status} ${data?.error?.message || ""}`.trim());
  const b64 = data?.predictions?.[0]?.bytesBase64Encoded;
  if (!b64) throw new Error(`${MODELO}: resposta sem imagem (pode ter sido bloqueada pelo filtro de segurança).`);
  return Buffer.from(b64, "base64");
}

async function geminiImagem(prompt, formato) {
  const res = await fetch(`${API}/${MODELO_RESERVA}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": CHAVE },
    body: JSON.stringify({
      contents: [{ parts: [{ text: `${prompt} Aspect ratio ${formato}.` }] }],
      generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: formato } },
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${MODELO_RESERVA}: ${res.status} ${data?.error?.message || ""}`.trim());
  const parte = (data?.candidates?.[0]?.content?.parts || []).find((p) => p?.inlineData?.data);
  if (!parte) throw new Error(`${MODELO_RESERVA}: resposta sem imagem.`);
  return Buffer.from(parte.inlineData.data, "base64");
}

async function main() {
  if (!CHAVE) {
    console.error("Falta GEMINI_API_KEY. Coloque no arquivo .env.local da pasta do projeto: GEMINI_API_KEY=sua_chave");
    process.exit(1);
  }
  mkdirSync(PASTA, { recursive: true });
  const { forcar, so } = argumentos();
  const lista = IMAGENS.filter((i) => !so.length || so.includes(i.arquivo));
  let feitas = 0;
  let falhas = 0;
  for (const img of lista) {
    const destino = join(PASTA, `${img.arquivo}.webp`);
    if (existsSync(destino) && !forcar) {
      console.log(`• ${img.arquivo}.webp já existe (use --forcar para gerar de novo)`);
      continue;
    }
    const prompt = `${img.cena} ${ESTILO}`;
    process.stdout.write(`… gerando ${img.arquivo}.webp `);
    try {
      let bruto;
      try {
        bruto = await imagen(prompt, img.formato);
      } catch (e) {
        process.stdout.write(`(Imagen falhou: ${e.message}; tentando ${MODELO_RESERVA}) `);
        bruto = await geminiImagem(prompt, img.formato);
      }
      // WEBP com no máximo 1600 px de largura: leve para o celular.
      await sharp(bruto).resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 80 }).toFile(destino);
      feitas++;
      console.log("ok");
    } catch (e) {
      falhas++;
      console.log(`\n  ✗ ${img.arquivo}: ${e.message}`);
    }
  }
  console.log(`\nPronto: ${feitas} geradas, ${falhas} com erro. Pasta: public/mimo/img/`);
  if (feitas) console.log("Confira as fotos e depois: git add public/mimo/img && git commit -m \"Fotos dos guias /mimo\" && git push");
  if (falhas) process.exit(1);
}

main();
