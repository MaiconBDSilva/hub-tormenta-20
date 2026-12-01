import { describe, it, expect } from "vitest";
import {
  ehHostPrivadoOuLocal,
  ehUrlFoundrySegura,
} from "@/utilitarios/ValidacaoFoundry";

describe("ValidacaoFoundry (Anti-SSRF)", () => {
  it("ehHostPrivadoOuLocal bloqueia loopback, redes privadas e domínios internos", () => {
    expect(ehHostPrivadoOuLocal("localhost")).toBe(true);
    expect(ehHostPrivadoOuLocal("127.0.0.1")).toBe(true);
    expect(ehHostPrivadoOuLocal("[::1]")).toBe(true);
    expect(ehHostPrivadoOuLocal("0.0.0.0")).toBe(true);
    expect(ehHostPrivadoOuLocal("10.0.0.5")).toBe(true);
    expect(ehHostPrivadoOuLocal("192.168.1.10")).toBe(true);
    expect(ehHostPrivadoOuLocal("172.16.0.1")).toBe(true);
    expect(ehHostPrivadoOuLocal("172.31.255.254")).toBe(true);
    expect(ehHostPrivadoOuLocal("169.254.169.254")).toBe(true);
    expect(ehHostPrivadoOuLocal("foundry.local")).toBe(true);
    expect(ehHostPrivadoOuLocal("metadata.google.internal")).toBe(true);

    expect(ehHostPrivadoOuLocal("rpgtormenta.servegame.com")).toBe(false);
    expect(ehHostPrivadoOuLocal("172.32.0.1")).toBe(false);
    expect(ehHostPrivadoOuLocal("8.8.8.8")).toBe(false);
  });

  it("ehUrlFoundrySegura aceita apenas http/https públicos válidos", () => {
    expect(ehUrlFoundrySegura("http://rpgtormenta.servegame.com:30000")).toBe(true);
    expect(ehUrlFoundrySegura("https://mesa.arton.rpg.br")).toBe(true);

    expect(ehUrlFoundrySegura("http://localhost:30000")).toBe(false);
    expect(ehUrlFoundrySegura("http://192.168.0.1:30000")).toBe(false);
    expect(ehUrlFoundrySegura("ftp://rpgtormenta.servegame.com")).toBe(false);
    expect(ehUrlFoundrySegura("file:///etc/passwd")).toBe(false);
    expect(ehUrlFoundrySegura("nao-eh-uma-url")).toBe(false);
  });
});
