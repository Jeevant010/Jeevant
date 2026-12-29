import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { whatsappNumber } from "../lib/phone";

const root = path.join(process.cwd(), "app/api/mobile");

test("every mobile route answers the phone app's preflight request", () => {
  const routes = readdirSync(root, { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith("route.ts"));
  assert.ok(routes.length > 10);
  for (const route of routes) {
    assert.match(readFileSync(path.join(root, route), "utf8"), /export async function OPTIONS/, route);
  }
});

test("WhatsApp numbers always carry a country code", () => {
  assert.equal(whatsappNumber("98765 43210"), "919876543210");
  assert.equal(whatsappNumber("09876543210"), "919876543210");
  assert.equal(whatsappNumber("+91 98765-43210"), "919876543210");
  assert.equal(whatsappNumber("919876543210"), "919876543210");
  assert.equal(whatsappNumber("+1 (415) 555-0100"), "14155550100");
  assert.equal(whatsappNumber("0044 7700 900123"), "447700900123");
});
