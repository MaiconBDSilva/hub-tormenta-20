import { describe, it, expect } from "vitest";
import {
  PERICIAS_PADRAO_T20,
  construirListaPericias,
  calcularBonusTreinoT20,
  obterValorAtributoT20,
  calcularTotalPericiaT20,
} from "@/utilitarios/CalculosPericiasT20";

describe("CalculosPericiasT20", () => {
  it("construirListaPericias mescla lista canônica com salvas e preserva ofícios customizados", () => {
    const lista = construirListaPericias([
      {
        id: "luta",
        nome: "Luta",
        atributoChave: "DES",
        treinada: true,
        total: 12,
      },
      {
        id: "oficio_ferreiro",
        nome: "Ofício (Ferreiro)",
        atributoChave: "INT",
        treinada: true,
        total: 8,
        ehOficioPersonalizado: true,
      },
    ]);

    expect(lista).toHaveLength(PERICIAS_PADRAO_T20.length + 1);

    const luta = lista.find((p) => p.id === "luta");
    expect(luta).toEqual({
      id: "luta",
      nome: "Luta",
      atributoChave: "DES",
      treinada: true,
      total: 12,
      ehOficioPersonalizado: false,
    });

    const acrobacia = lista.find((p) => p.id === "acrobacia");
    expect(acrobacia?.treinada).toBe(false);
    expect(acrobacia?.total).toBe(0);

    const oficio = lista.find((p) => p.id === "oficio_ferreiro");
    expect(oficio?.ehOficioPersonalizado).toBe(true);
    expect(oficio?.nome).toBe("Ofício (Ferreiro)");
  });

  it("calcularBonusTreinoT20 aplica corretamente faixas de nível 1-6 (+2), 7-14 (+4) e 15+ (+6)", () => {
    expect(calcularBonusTreinoT20(1, false)).toBe(0);
    expect(calcularBonusTreinoT20(20, false)).toBe(0);

    expect(calcularBonusTreinoT20(1, true)).toBe(2);
    expect(calcularBonusTreinoT20(6, true)).toBe(2);
    expect(calcularBonusTreinoT20(7, true)).toBe(4);
    expect(calcularBonusTreinoT20(14, true)).toBe(4);
    expect(calcularBonusTreinoT20(15, true)).toBe(6);
    expect(calcularBonusTreinoT20(20, true)).toBe(6);
  });

  it("obterValorAtributoT20 retorna o modificador correto ou 0 quando ausente", () => {
    const atributos = {
      forca: 4,
      destreza: 2,
      constituicao: 1,
      inteligencia: -1,
      sabedoria: 0,
      carisma: 3,
    };

    expect(obterValorAtributoT20(atributos, "FOR")).toBe(4);
    expect(obterValorAtributoT20(atributos, "INT")).toBe(-1);
    expect(obterValorAtributoT20(undefined, "FOR")).toBe(0);
  });

  it("calcularTotalPericiaT20 soma metade do nível + atributo + treino + outros", () => {
    const atributos = { forca: 4, destreza: 2 };

    // Nível 7: metade = 3, FOR = 4, treinada (+4) => 11
    expect(
      calcularTotalPericiaT20({
        nivel: 7,
        atributos,
        atributoChave: "FOR",
        treinada: true,
      })
    ).toBe(11);

    // Nível 5: metade = 2, DES = 2, não treinada (0), outros +2 => 6
    expect(
      calcularTotalPericiaT20({
        nivel: 5,
        atributos,
        atributoChave: "DES",
        treinada: false,
        outros: 2,
      })
    ).toBe(6);
  });
});
