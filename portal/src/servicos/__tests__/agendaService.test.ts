import { describe, it, expect, vi, beforeEach } from "vitest";

const mockDoc = vi.fn((...args: unknown[]): { id?: string; path: string } => ({
  path: args.slice(1).join("/"),
}));
const mockCollection = vi.fn((...args: unknown[]) => ({ path: args.slice(1).join("/") }));
const mockQuery = vi.fn((col: unknown, ...rest: unknown[]) => ({ col, rest }));
const mockOrderBy = vi.fn((campo: string, dir: string) => ({ campo, dir }));
const mockOnSnapshot = vi.fn();
const mockGetDocs = vi.fn();
const mockSetDoc = vi.fn();
const mockUpdateDoc = vi.fn();
const mockBatchSet = vi.fn();
const mockBatchUpdate = vi.fn();
const mockBatchDelete = vi.fn();
const mockBatchCommit = vi.fn();
const mockWriteBatch = vi.fn(() => ({
  set: mockBatchSet,
  update: mockBatchUpdate,
  delete: mockBatchDelete,
  commit: mockBatchCommit,
}));

vi.mock("@/lib/firebase", () => ({
  db: { __mockDb: true },
}));

vi.mock("firebase/firestore", () => ({
  collection: mockCollection,
  doc: mockDoc,
  getDocs: mockGetDocs,
  onSnapshot: mockOnSnapshot,
  orderBy: mockOrderBy,
  query: mockQuery,
  setDoc: mockSetDoc,
  updateDoc: mockUpdateDoc,
  writeBatch: mockWriteBatch,
}));

describe("agendaService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("criarAgendamento ordena datas, arquiva anterior e sincroniza Home no batch", async () => {
    const { criarAgendamento } = await import("@/servicos/agendaService");

    mockDoc.mockReturnValueOnce({ id: "ag_novo", path: "agendamentos/ag_novo" });
    mockDoc.mockReturnValueOnce({ path: "agendamentos/ag_antigo" });
    mockDoc.mockReturnValueOnce({ path: "configuracoes/campanha" });

    const id = await criarAgendamento({
      titulo: "  Sessão 12 — Yuvalin  ",
      descricao: "  ",
      datas: ["2026-12-06", "2026-12-05", "2026-12-05"],
      horaInicio: 18,
      horaFim: 23,
      quorumMinimo: 4,
      sincronizarComHome: true,
      criador: { uid: "u_mestre", nome: "Mestre" },
      agendamentoAbertoAnteriorId: "ag_antigo",
    });

    expect(id).toBe("ag_novo");
    expect(mockWriteBatch).toHaveBeenCalledTimes(1);
    expect(mockBatchUpdate).toHaveBeenCalledWith(
      { path: "agendamentos/ag_antigo" },
      expect.objectContaining({ status: "cancelada" })
    );
    expect(mockBatchSet).toHaveBeenCalledWith(
      { id: "ag_novo", path: "agendamentos/ag_novo" },
      expect.objectContaining({
        titulo: "Sessão 12 — Yuvalin",
        datas: ["2026-12-05", "2026-12-06"],
        status: "aberta",
        fusoHorario: "America/Sao_Paulo",
      })
    );
    expect(mockBatchSet).toHaveBeenCalledWith(
      { path: "configuracoes/campanha" },
      {
        proximaSessao: {
          titulo: "Sessão 12 — Yuvalin",
          data: "A Definir (Em Votação)",
          status: "Em Votação",
        },
      },
      { merge: true }
    );
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
  });

  it("salvarVotoUsuario usa nome/avatar do herói vinculado e ordena slots", async () => {
    const { salvarVotoUsuario } = await import("@/servicos/agendaService");

    await salvarVotoUsuario({
      agendamentoId: "ag_1",
      usuarioPerfil: {
        uid: "u1",
        nome: "Jogador 1",
        fotoUrl: "https://google.com/u1.png",
      },
      personagemVinculado: {
        id: "pers_1",
        nome: "Valeros",
        avatarUrl: "https://arton.rpg/valeros.png",
      },
      ehMestre: false,
      slots: ["2026-12-05T20:00", "2026-12-05T19:00", "2026-12-05T19:00"],
    });

    expect(mockSetDoc).toHaveBeenCalledTimes(1);
    expect(mockSetDoc).toHaveBeenCalledWith(
      { path: "agendamentos/ag_1/votos/u1" },
      expect.objectContaining({
        uid: "u1",
        nomeExibicao: "Valeros",
        avatarUrl: "https://arton.rpg/valeros.png",
        personagemId: "pers_1",
        personagemNome: "Valeros",
        ehMestre: false,
        slots: ["2026-12-05T19:00", "2026-12-05T20:00"],
      })
    );
  });

  it("confirmarAgendamento atualiza agendamento e configuracoes/campanha atomicamente", async () => {
    const { confirmarAgendamento } = await import("@/servicos/agendaService");

    await confirmarAgendamento({
      agendamentoId: "ag_1",
      dataIso: "2026-12-05",
      horaInicio: 19,
      horaFim: 22,
      tituloFinal: "Sessão 12 — A Batalha",
      mestreUid: "u_mestre",
    });

    expect(mockBatchUpdate).toHaveBeenCalledWith(
      { path: "agendamentos/ag_1" },
      expect.objectContaining({
        status: "confirmada",
        sincronizadoComHome: true,
        sessaoConfirmada: expect.objectContaining({
          dataIso: "2026-12-05",
          horaInicio: 19,
          horaFim: 22,
          dataFormatada: "Sábado, 05 de Dezembro - 19:00h às 22:00h",
          tituloFinal: "Sessão 12 — A Batalha",
          confirmadoPorUid: "u_mestre",
        }),
      })
    );
    expect(mockBatchSet).toHaveBeenCalledWith(
      { path: "configuracoes/campanha" },
      {
        proximaSessao: {
          titulo: "Sessão 12 — A Batalha",
          data: "Sábado, 05 de Dezembro - 19:00h às 22:00h",
          status: "Confirmada",
        },
      },
      { merge: true }
    );
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
  });

  it("reabrirAgendamento limpa sessaoConfirmada e retorna status para aberta", async () => {
    const { reabrirAgendamento } = await import("@/servicos/agendaService");

    await reabrirAgendamento({
      agendamentoId: "ag_1",
      titulo: "Sessão 12",
      sincronizarComHome: true,
    });

    expect(mockBatchUpdate).toHaveBeenCalledWith(
      { path: "agendamentos/ag_1" },
      expect.objectContaining({
        status: "aberta",
        sessaoConfirmada: null,
      })
    );
    expect(mockBatchSet).toHaveBeenCalledWith(
      { path: "configuracoes/campanha" },
      {
        proximaSessao: {
          titulo: "Sessão 12",
          data: "A Definir (Em Votação)",
          status: "Em Votação",
        },
      },
      { merge: true }
    );
  });

  it("excluirAgendamento remove todos os votos da subcoleção e o documento pai", async () => {
    const { excluirAgendamento } = await import("@/servicos/agendaService");

    mockGetDocs.mockResolvedValueOnce({
      docs: [{ ref: { id: "voto_1" } }, { ref: { id: "voto_2" } }],
    });

    await excluirAgendamento("ag_1");

    expect(mockBatchDelete).toHaveBeenCalledTimes(3);
    expect(mockBatchDelete).toHaveBeenCalledWith({ id: "voto_1" });
    expect(mockBatchDelete).toHaveBeenCalledWith({ id: "voto_2" });
    expect(mockBatchDelete).toHaveBeenCalledWith({ path: "agendamentos/ag_1" });
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
  });
});
