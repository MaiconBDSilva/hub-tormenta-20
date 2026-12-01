import { describe, it, expect } from "vitest";
import {
  aplicarAlteracaoSlot,
  calcularMapaHeatmap,
  calcularNivelCalor,
  compararConjuntosSlots,
  formatarCabecalhoDia,
  formatarDataSessaoConfirmada,
  formatarHoraCurta,
  gerarChaveSlot,
  gerarGradeMesCalendario,
  gerarHorasDaGrade,
  gerarTextoAnuncioSessao,
  gerarTextoAnuncioVotacao,
  obterDataHojeBrt,
  obterMelhoresHorarios,
  parsearChaveSlot,
  resolverParticipantes,
} from "../AgendaUtilitarios";
import { AgendamentoSessao, VotoAgendamento } from "@/tipos/agenda";
import { PersonagemRPG } from "@/tipos/personagem";

const PERSONAGENS_MOCK: PersonagemRPG[] = [
  {
    id: "pers_1",
    nome: "Valeros",
    raca: "Humano",
    classe: "Guerreiro",
    origem: "Soldado",
    nivel: 5,
    divindade: "Khalmyr",
    pvAtual: 45,
    pvMaximo: 45,
    pmAtual: 15,
    pmMaximo: 15,
    defesa: 20,
    avatarUrl: "https://example.com/valeros.png",
    descricao: "",
    anotacoes: "",
  },
  {
    id: "pers_2",
    nome: "Lyra",
    raca: "Elfa",
    classe: "Arcanista",
    origem: "Estudiosa",
    nivel: 6,
    divindade: "Wynna",
    pvAtual: 28,
    pvMaximo: 28,
    pmAtual: 40,
    pmMaximo: 40,
    defesa: 14,
    avatarUrl: "https://example.com/lyra.png",
    descricao: "",
    anotacoes: "",
  },
];

const AGENDAMENTO_BASE: AgendamentoSessao = {
  id: "ag_1",
  titulo: "Sessão 12 — A Batalha de Yuvalin",
  status: "aberta",
  datas: ["2026-12-05", "2026-12-06"],
  horaInicio: 18,
  horaFim: 23,
  quorumMinimo: 3,
  fusoHorario: "America/Sao_Paulo",
  sincronizadoComHome: true,
  criadoPorUid: "uid_mestre",
  criadoPorNome: "Mestre",
  criadoEm: "2026-12-01T10:00:00.000Z",
  atualizadoEm: "2026-12-01T10:00:00.000Z",
};

describe("AgendaUtilitarios", () => {
  it("gera e faz parse determinístico de SlotId", () => {
    expect(gerarChaveSlot("2026-12-05", 0)).toBe("2026-12-05T00:00");
    expect(gerarChaveSlot("2026-12-05", 19)).toBe("2026-12-05T19:00");

    expect(parsearChaveSlot("2026-12-05T19:00")).toEqual({
      dataIso: "2026-12-05",
      hora: 19,
    });
    expect(parsearChaveSlot("2026-12-05T24:00")).toBeNull();
    expect(parsearChaveSlot("2026-02-30T19:00")).toBeNull();
    expect(parsearChaveSlot("invalido")).toBeNull();
  });

  it("gera horas da grade e formata horas corretamente", () => {
    expect(gerarHorasDaGrade(18, 23)).toEqual([18, 19, 20, 21, 22]);
    expect(formatarHoraCurta(8)).toBe("08:00");
    expect(formatarHoraCurta(24)).toBe("00:00");
  });

  it("formata cabeçalhos e sessão confirmada em pt-BR sem deslocamento de fuso", () => {
    expect(formatarCabecalhoDia("2026-12-05")).toEqual({
      diaSemanaCurto: "Sáb",
      diaMes: "05/12",
      diaSemanaCompleto: "Sábado",
      mesExtenso: "Dezembro",
    });

    expect(formatarDataSessaoConfirmada("2026-12-05", 19, 22)).toBe(
      "Sábado, 05 de Dezembro - 19:00h às 22:00h"
    );
  });

  it("gera grade mensal de calendário e obtém data atual em BRT", () => {
    // Dezembro de 2026 começa numa terça-feira (dia 1 -> índice 2)
    const celulas = gerarGradeMesCalendario(2026, 11);
    expect(celulas[0]).toEqual({ dataIso: null, dia: null });
    expect(celulas[1]).toEqual({ dataIso: null, dia: null });
    expect(celulas[2]).toEqual({ dataIso: "2026-12-01", dia: 1 });
    expect(celulas[celulas.length - 1]).toEqual({
      dataIso: "2026-12-31",
      dia: 31,
    });

    const dataBrt = obterDataHojeBrt(new Date("2026-12-05T02:30:00.000Z"));
    expect(dataBrt).toBe("2026-12-04");
  });

  it("enriquece participantes com ficha de herói atualizada e fallback Google/Mestre", () => {
    const votos: VotoAgendamento[] = [
      {
        uid: "u1",
        nomeExibicao: "Jogador 1",
        avatarUrl: "https://google.com/j1.png",
        personagemId: "pers_1",
        personagemNome: "Valeros Antigo",
        ehMestre: false,
        slots: [],
        atualizadoEm: "2026-12-01T12:00:00.000Z",
      },
      {
        uid: "u_mestre",
        nomeExibicao: "Maicon",
        avatarUrl: "https://google.com/mestre.png",
        personagemId: null,
        ehMestre: true,
        slots: [],
        atualizadoEm: "2026-12-01T12:00:00.000Z",
      },
    ];

    const resolvidos = resolverParticipantes(votos, PERSONAGENS_MOCK);
    expect(resolvidos["u1"]).toEqual({
      uid: "u1",
      nomeExibicao: "Valeros",
      avatarUrl: "https://example.com/valeros.png",
      personagemId: "pers_1",
      subtitulo: "Guerreiro • Nv. 5",
      ehMestre: false,
    });
    expect(resolvidos["u_mestre"]).toEqual({
      uid: "u_mestre",
      nomeExibicao: "Maicon",
      avatarUrl: "https://google.com/mestre.png",
      personagemId: null,
      subtitulo: "Mestre da Mesa",
      ehMestre: true,
    });
  });

  it("calcula níveis de calor (0..5) de acordo com quórum e total de votantes", () => {
    expect(calcularNivelCalor(0, 4, 4)).toBe(0);
    expect(calcularNivelCalor(1, 4, 4)).toBe(1);
    expect(calcularNivelCalor(2, 4, 4)).toBe(2);
    expect(calcularNivelCalor(3, 4, 4)).toBe(3);
    expect(calcularNivelCalor(4, 4, 5)).toBe(4);
    expect(calcularNivelCalor(5, 4, 5)).toBe(5);
  });

  it("calcula mapa heatmap e sugere melhores horários com janela contínua", () => {
    const votos: VotoAgendamento[] = [
      {
        uid: "u_mestre",
        nomeExibicao: "Mestre",
        ehMestre: true,
        slots: [
          "2026-12-05T19:00",
          "2026-12-05T20:00",
          "2026-12-05T21:00",
          "2026-12-06T18:00",
        ],
        atualizadoEm: "2026-12-01T12:00:00.000Z",
      },
      {
        uid: "u1",
        nomeExibicao: "Jogador 1",
        personagemId: "pers_1",
        ehMestre: false,
        slots: ["2026-12-05T19:00", "2026-12-05T20:00", "2026-12-05T21:00"],
        atualizadoEm: "2026-12-01T12:00:00.000Z",
      },
      {
        uid: "u2",
        nomeExibicao: "Jogador 2",
        personagemId: "pers_2",
        ehMestre: false,
        slots: ["2026-12-05T19:00", "2026-12-05T20:00", "2026-12-01T10:00"], // slot fora da grade ignorado
        atualizadoEm: "2026-12-01T12:00:00.000Z",
      },
    ];

    const heatmap = calcularMapaHeatmap(AGENDAMENTO_BASE, votos, PERSONAGENS_MOCK);

    expect(heatmap["2026-12-01T10:00"]).toBeUndefined();
    expect(heatmap["2026-12-05T19:00"].quantidade).toBe(3);
    expect(heatmap["2026-12-05T19:00"].atingiuQuorum).toBe(true);
    expect(heatmap["2026-12-05T19:00"].nivelCalor).toBe(5);
    expect(heatmap["2026-12-05T19:00"].disponiveis.map((p) => p.nomeExibicao)).toEqual([
      "Mestre",
      "Lyra",
      "Valeros",
    ]);
    expect(heatmap["2026-12-06T18:00"].indisponiveis).toHaveLength(2);

    const sugestoes = obterMelhoresHorarios(AGENDAMENTO_BASE, heatmap, 3);
    expect(sugestoes[0].slotId).toBe("2026-12-05T19:00");
    expect(sugestoes[0].horaFimSugerida).toBe(21);
  });

  it("aplica alteração de arraste e compara conjuntos de slots", () => {
    let slots: string[] = [];
    slots = aplicarAlteracaoSlot(slots, "2026-12-05T20:00", "marcar");
    slots = aplicarAlteracaoSlot(slots, "2026-12-05T19:00", "marcar");
    slots = aplicarAlteracaoSlot(slots, "2026-12-05T19:00", "marcar");

    expect(slots).toEqual(["2026-12-05T19:00", "2026-12-05T20:00"]);
    expect(
      compararConjuntosSlots(slots, ["2026-12-05T20:00", "2026-12-05T19:00"])
    ).toBe(true);

    slots = aplicarAlteracaoSlot(slots, "2026-12-05T19:00", "desmarcar");
    expect(slots).toEqual(["2026-12-05T20:00"]);
    expect(compararConjuntosSlots(slots, ["2026-12-05T19:00"])).toBe(false);
  });

  it("gera texto formatado de anúncio para WhatsApp/Discord", () => {
    const texto = gerarTextoAnuncioSessao({
      confirmada: {
        dataIso: "2026-12-05",
        horaInicio: 19,
        horaFim: 22,
        dataFormatada: "Sábado, 05 de Dezembro - 19:00h às 22:00h",
        tituloFinal: "Sessão 12 — A Batalha de Yuvalin",
        confirmadoEm: "2026-12-01T14:00:00.000Z",
        confirmadoPorUid: "uid_mestre",
      },
      disponiveis: [
        {
          uid: "u1",
          nomeExibicao: "Valeros",
          ehMestre: false,
        },
        {
          uid: "u2",
          nomeExibicao: "Lyra",
          ehMestre: false,
        },
      ],
      urlPortal: "https://hub-tormenta.vercel.app/agenda",
    });

    expect(texto).toContain("Sessão 12 — A Batalha de Yuvalin");
    expect(texto).toContain("Sábado, 05 de Dezembro - 19:00h às 22:00h");
    expect(texto).toContain("Aventureiros confirmados (2):* Valeros, Lyra");
    expect(texto).toContain("https://hub-tormenta.vercel.app/agenda");
  });

  it("gera texto formatado de convite para abertura de votação", () => {
    const texto = gerarTextoAnuncioVotacao({
      agendamento: {
        ...AGENDAMENTO_BASE,
        descricao: "Marquem janelas de pelo menos 3h.",
      },
      urlPortal: "https://hub-tormenta.vercel.app/agenda",
    });

    expect(texto).toContain("VOTAÇÃO ABERTA");
    expect(texto).toContain("Sessão 12 — A Batalha de Yuvalin");
    expect(texto).toContain("Marquem janelas de pelo menos 3h.");
    expect(texto).toContain("Sáb (05/12), Dom (06/12)");
    expect(texto).toContain("18:00h às 23:00h (Horário de Brasília)");
    expect(texto).toContain("Quórum mínimo:* 3 aventureiro(s)");
    expect(texto).toContain("https://hub-tormenta.vercel.app/agenda");
  });
});
