import { describe, it, expect } from "vitest";
import { sanitizarTextoFoundry } from "@/utilitarios/SanitizadorFoundry";
import { converterItemFoundryParaMagia } from "@/utilitarios/FormatadorMagiasT20";
import { converterItemFoundryParaPoder } from "@/utilitarios/FormatadorPoderesT20";
import { converterItemFoundryParaEquipamento } from "@/utilitarios/FormatadorEquipamentosT20";
import { sanitizarPayload } from "@/servicos/firestoreHelpers";

describe("Conversores de Compêndio Foundry T20", () => {
  it("sanitizarTextoFoundry remove tags, UUIDs, rolagens inline e decodifica entidades", () => {
    const bruto =
      "<p>&ldquo;Aura&rdquo; com @UUID[Compendium.t20.poderes.abc]{M&atilde;o} e [[/r 2+(@Tormenta2*2)]] &bull; 90&deg;</p><p>Linha 2</p>";
    const limpo = sanitizarTextoFoundry(bruto);

    expect(limpo).toBe('"Aura" com Mão e 2+(@Tormenta2*2) • 90°\n\nLinha 2');
  });

  it("converterItemFoundryParaMagia traduz action, self e round corretamente", () => {
    const magia = converterItemFoundryParaMagia({
      _id: "mag_1",
      name: "Bola de Fogo",
      system: {
        circulo: 2,
        tipo: "arc",
        escola: "evo",
        alcance: "medium",
        ativacao: { execucao: "action", custo: 3 },
        duracao: { units: "round", value: 3 },
        description: { value: "<p>Causa dano &agrave; dist&acirc;ncia.</p>" },
      },
    });

    expect(magia.execucao).toBe("Padrão");
    expect(magia.alcance).toBe("Médio (30m)");
    expect(magia.duracao).toBe("3 rodadas");

    const magiaPessoal = converterItemFoundryParaMagia({
      _id: "mag_2",
      name: "Armadura Arcana",
      system: {
        circulo: 1,
        tipo: "arc",
        escola: "abj",
        alcance: "self",
        ativacao: { execucao: "action" },
        duracao: { units: "scene" },
      },
    });

    expect(magiaPessoal.alcance).toBe("Pessoal");
  });

  it("converterItemFoundryParaPoder mapeia ability para Classe, normaliza subtipo e detecta Tormenta", () => {
    const poderClasse = converterItemFoundryParaPoder({
      _id: "pod_1",
      name: "Engenhosidade",
      system: {
        tipo: "ability",
        subtipo: "inventor",
        ativacao: { execucao: "action", custo: 2 },
      },
    });

    expect(poderClasse.tipo).toBe("Classe");
    expect(poderClasse.subtipo).toBe("Inventor");
    expect(poderClasse.tipoAcao).toBe("Padrão");
    expect(poderClasse.custoPm).toBe("2 PM");

    const poderTormenta = converterItemFoundryParaPoder({
      _id: "pod_2",
      name: "Pele Corrompida",
      system: {
        tipo: "geral",
        subtipo: "Tormenta",
        ativacao: { execucao: "passive" },
      },
    });

    expect(poderTormenta.tipo).toBe("Tormenta");
    expect(poderTormenta.tipoAcao).toBe("Passiva");
  });

  it("converterItemFoundryParaEquipamento trata alcance '-' como Corpo a corpo e armadura pesada", () => {
    const arma = converterItemFoundryParaEquipamento({
      _id: "eq_1",
      name: "Espada Longa",
      type: "arma",
      system: {
        alcance: "-",
        criticoM: 19,
        criticoX: 2,
        rolls: [{ type: "dano", parts: [["1d8", "corte"]] }],
      },
    });

    expect(arma.categoria).toBe("Arma");
    expect(arma.alcance).toBe("Corpo a corpo");
    expect(arma.dano).toBe("1d8");
    expect(arma.tipoDano).toBe("Corte");
    expect(arma.critico).toBe("19/x2");

    const armadura = converterItemFoundryParaEquipamento({
      _id: "eq_2",
      name: "Armadura Completa",
      type: "equipamento",
      system: {
        tipo: "pesada",
        armadura: { value: 10, penalidade: -5 },
      },
    });

    expect(armadura.categoria).toBe("Armadura");
    expect(armadura.bonusDefesa).toBe(10);
    expect(armadura.penalidadeArmadura).toBe(-5);
  });

  it("sanitizarPayload remove campos undefined mantendo null, numeros e textos", () => {
    const resultado = sanitizarPayload({
      nome: "Damascus",
      nivel: 5,
      donoUid: null,
      subtipo: undefined,
      itens: [{ id: "1", obs: undefined, qtd: 2 }],
    });

    expect(resultado).toEqual({
      nome: "Damascus",
      nivel: 5,
      donoUid: null,
      itens: [{ id: "1", qtd: 2 }],
    });
  });
});
