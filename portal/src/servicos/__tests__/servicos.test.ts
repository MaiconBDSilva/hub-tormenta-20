import { describe, it, expect, vi, beforeEach } from "vitest";

const mockDoc = vi.fn((_db: unknown, col: string, id: string) => ({ col, id }));
const mockCollection = vi.fn((_db: unknown, col: string) => ({ col }));
const mockGetDoc = vi.fn();
const mockGetDocs = vi.fn();
const mockSetDoc = vi.fn();
const mockUpdateDoc = vi.fn();
const mockBatchUpdate = vi.fn();
const mockBatchCommit = vi.fn();
const mockWriteBatch = vi.fn(() => ({
  update: mockBatchUpdate,
  commit: mockBatchCommit,
}));

vi.mock("@/lib/firebase", () => ({
  db: { __mockDb: true },
}));

vi.mock("firebase/firestore", () => ({
  doc: mockDoc,
  collection: mockCollection,
  getDoc: mockGetDoc,
  getDocs: mockGetDocs,
  setDoc: mockSetDoc,
  updateDoc: mockUpdateDoc,
  writeBatch: mockWriteBatch,
}));

describe("Camada de Serviços Firestore", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("ehDonoDePersonagem valida donoUid ou perfilPersonagemId", async () => {
    const { ehDonoDePersonagem } = await import("@/servicos/personagensService");

    expect(ehDonoDePersonagem(null, "u1", "p1")).toBe(false);
    expect(ehDonoDePersonagem({ id: "p1", donoUid: "u1" }, "u1", null)).toBe(true);
    expect(ehDonoDePersonagem({ id: "p1", donoUid: "u2" }, "u1", "p1")).toBe(true);
    expect(ehDonoDePersonagem({ id: "p1", donoUid: "u2" }, "u1", "p2")).toBe(false);
  });

  it("buscarPersonagemPorId retorna null quando inexistente e objeto com id quando existe", async () => {
    const { buscarPersonagemPorId } = await import("@/servicos/personagensService");

    mockGetDoc.mockResolvedValueOnce({ exists: () => false });
    expect(await buscarPersonagemPorId("inexistente")).toBeNull();

    mockGetDoc.mockResolvedValueOnce({
      exists: () => true,
      id: "pers_1",
      data: () => ({ nome: "Valeros", nivel: 5 }),
    });
    expect(await buscarPersonagemPorId("pers_1")).toEqual({
      id: "pers_1",
      nome: "Valeros",
      nivel: 5,
    });
  });

  it("atualizarPersonagem sanitiza undefined antes de chamar updateDoc", async () => {
    const { atualizarPersonagem } = await import("@/servicos/personagensService");

    await atualizarPersonagem("pers_1", {
      nome: "Valeros",
      subtipo: undefined,
      pvAtual: 30,
    });

    expect(mockUpdateDoc).toHaveBeenCalledTimes(1);
    expect(mockUpdateDoc).toHaveBeenCalledWith(
      { col: "personagens", id: "pers_1" },
      { nome: "Valeros", pvAtual: 30 }
    );
  });

  it("buscarOuCriarPerfilUsuario retorna perfil existente sem sobrescrever", async () => {
    const { buscarOuCriarPerfilUsuario } = await import("@/servicos/usuariosService");

    const perfilExistente = {
      uid: "u1",
      nome: "Maicon",
      email: "m@example.com",
      role: "mestre",
      personagemId: null,
    };

    mockGetDoc.mockResolvedValueOnce({
      exists: () => true,
      data: () => perfilExistente,
    });

    const resultado = await buscarOuCriarPerfilUsuario({
      uid: "u1",
      displayName: "Outro",
      email: "m@example.com",
      photoURL: null,
    } as never);

    expect(resultado).toEqual(perfilExistente);
    expect(mockSetDoc).not.toHaveBeenCalled();
  });

  it("buscarOuCriarPerfilUsuario cria novo perfil jogador quando não existe", async () => {
    const { buscarOuCriarPerfilUsuario } = await import("@/servicos/usuariosService");

    mockGetDoc.mockResolvedValueOnce({ exists: () => false });

    const resultado = await buscarOuCriarPerfilUsuario({
      uid: "u2",
      displayName: "Lia",
      email: "lia@example.com",
      photoURL: "https://example.com/lia.png",
    } as never);

    expect(resultado).toEqual({
      uid: "u2",
      nome: "Lia",
      email: "lia@example.com",
      fotoUrl: "https://example.com/lia.png",
      role: "jogador",
      personagemId: null,
    });
    expect(mockSetDoc).toHaveBeenCalledTimes(1);
  });

  it("vincularUsuarioPersonagem atualiza usuário, desvincula antigo e vincula novo em batch", async () => {
    const { vincularUsuarioPersonagem } = await import("@/servicos/usuariosService");

    await vincularUsuarioPersonagem({
      usuario: {
        uid: "u1",
        nome: "Jogador 1",
        email: "j1@example.com",
        role: "jogador",
        personagemId: "pers_antigo",
      },
      novoPersonagemId: "pers_novo",
    });

    expect(mockWriteBatch).toHaveBeenCalledTimes(1);
    expect(mockBatchUpdate).toHaveBeenCalledTimes(3);
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
  });

  it("vincularUsuarioPersonagem não executa batch se o personagem já for o mesmo", async () => {
    const { vincularUsuarioPersonagem } = await import("@/servicos/usuariosService");

    await vincularUsuarioPersonagem({
      usuario: {
        uid: "u1",
        nome: "Jogador 1",
        email: "j1@example.com",
        role: "jogador",
        personagemId: "pers_1",
      },
      novoPersonagemId: "pers_1",
    });

    expect(mockWriteBatch).not.toHaveBeenCalled();
  });
});
