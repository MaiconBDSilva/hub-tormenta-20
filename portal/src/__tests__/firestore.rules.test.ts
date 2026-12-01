import fs from "node:fs";
import path from "node:path";
import {
  describe,
  it,
  beforeAll,
  afterAll,
  beforeEach,
} from "vitest";
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
  RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, deleteDoc } from "firebase/firestore";

let testEnv: RulesTestEnvironment;

function obterHostPortaEmulator(): { host: string; port: number } {
  const raw = process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";
  const [host, portStr] = raw.split(":");
  return { host, port: Number(portStr) || 8080 };
}

beforeAll(async () => {
  const { host, port } = obterHostPortaEmulator();
  const rulesPath = path.resolve(__dirname, "../../../firestore.rules");

  testEnv = await initializeTestEnvironment({
    projectId: "hub-tormenta-20",
    firestore: {
      rules: fs.readFileSync(rulesPath, "utf8"),
      host,
      port,
    },
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();

  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, "usuarios", "uid_mestre"), {
      uid: "uid_mestre",
      nome: "Mestre",
      email: "mestre@arton.rpg",
      role: "mestre",
      personagemId: null,
    });
    await setDoc(doc(db, "usuarios", "uid_jogador_1"), {
      uid: "uid_jogador_1",
      nome: "Jogador 1",
      email: "j1@arton.rpg",
      role: "jogador",
      personagemId: "pers_1",
    });
    await setDoc(doc(db, "usuarios", "uid_jogador_2"), {
      uid: "uid_jogador_2",
      nome: "Jogador 2",
      email: "j2@arton.rpg",
      role: "jogador",
      personagemId: null,
    });
    await setDoc(doc(db, "personagens", "pers_1"), {
      nome: "Valeros",
      nivel: 5,
      donoUid: "uid_jogador_1",
      pvAtual: 40,
      pmAtual: 10,
    });
    await setDoc(doc(db, "personagens", "pers_1/privado/segredos"), {
      conteudo: "Pacto secreto com Khalmyr",
    });
    await setDoc(doc(db, "configuracoes", "campanha"), {
      proximaSessao: "Sábado 19h",
    });
  });
});

describe("Regras de Segurança do Firestore (firestore.rules)", () => {
  it("permite leitura pública de configuracoes e personagens, mas bloqueia escrita de jogador", async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    const jogadorDb = testEnv.authenticatedContext("uid_jogador_1").firestore();
    const mestreDb = testEnv.authenticatedContext("uid_mestre").firestore();

    await assertSucceeds(getDoc(doc(anonDb, "configuracoes", "campanha")));
    await assertSucceeds(getDoc(doc(anonDb, "personagens", "pers_1")));

    await assertFails(
      setDoc(doc(jogadorDb, "configuracoes", "campanha"), { proximaSessao: "Hack" })
    );
    await assertSucceeds(
      setDoc(doc(mestreDb, "configuracoes", "campanha"), { proximaSessao: "Domingo 20h" })
    );
  });

  it("impede auto-promoção para mestre na criação ou atualização de usuário", async () => {
    const novoDb = testEnv.authenticatedContext("uid_novo").firestore();
    const jogadorDb = testEnv.authenticatedContext("uid_jogador_2").firestore();

    await assertFails(
      setDoc(doc(novoDb, "usuarios", "uid_novo"), {
        uid: "uid_novo",
        nome: "Invasor",
        email: "x@arton.rpg",
        role: "mestre",
        personagemId: null,
      })
    );

    await assertSucceeds(
      setDoc(doc(novoDb, "usuarios", "uid_novo"), {
        uid: "uid_novo",
        nome: "Novo Aventureiro",
        email: "novo@arton.rpg",
        role: "jogador",
        personagemId: null,
      })
    );

    await assertFails(
      updateDoc(doc(jogadorDb, "usuarios", "uid_jogador_2"), {
        role: "mestre",
      })
    );

    await assertFails(
      updateDoc(doc(jogadorDb, "usuarios", "uid_jogador_2"), {
        personagemId: "pers_1",
      })
    );
  });

  it("permite que dono edite apenas campos liberados do personagem e bloqueia campos protegidos", async () => {
    const donoDb = testEnv.authenticatedContext("uid_jogador_1").firestore();
    const outroDb = testEnv.authenticatedContext("uid_jogador_2").firestore();
    const mestreDb = testEnv.authenticatedContext("uid_mestre").firestore();

    // Dono pode atualizar pvAtual
    await assertSucceeds(
      updateDoc(doc(donoDb, "personagens", "pers_1"), { pvAtual: 32 })
    );

    // Dono não pode alterar nivel (campo protegido)
    await assertFails(
      updateDoc(doc(donoDb, "personagens", "pers_1"), { nivel: 20 })
    );

    // Outro jogador não pode alterar pvAtual
    await assertFails(
      updateDoc(doc(outroDb, "personagens", "pers_1"), { pvAtual: 1 })
    );

    // Mestre pode alterar nivel e excluir
    await assertSucceeds(
      updateDoc(doc(mestreDb, "personagens", "pers_1"), { nivel: 6 })
    );
    await assertFails(deleteDoc(doc(donoDb, "personagens", "pers_1")));
  });

  it("protege subcoleção privado/* apenas para dono e mestre", async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    const outroDb = testEnv.authenticatedContext("uid_jogador_2").firestore();
    const donoDb = testEnv.authenticatedContext("uid_jogador_1").firestore();
    const mestreDb = testEnv.authenticatedContext("uid_mestre").firestore();

    await assertFails(
      getDoc(doc(anonDb, "personagens", "pers_1/privado/segredos"))
    );
    await assertFails(
      getDoc(doc(outroDb, "personagens", "pers_1/privado/segredos"))
    );
    await assertSucceeds(
      getDoc(doc(donoDb, "personagens", "pers_1/privado/segredos"))
    );
    await assertSucceeds(
      getDoc(doc(mestreDb, "personagens", "pers_1/privado/segredos"))
    );
  });

  it("nega leitura e escrita em coleções não mapeadas", async () => {
    const mestreDb = testEnv.authenticatedContext("uid_mestre").firestore();
    await assertFails(getDoc(doc(mestreDb, "outraColecao", "doc1")));
    await assertFails(setDoc(doc(mestreDb, "outraColecao", "doc1"), { a: 1 }));
  });

  it("permite leitura pública de agendamentos e restringe criação/edição ao Mestre", async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    const jogadorDb = testEnv.authenticatedContext("uid_jogador_1").firestore();
    const mestreDb = testEnv.authenticatedContext("uid_mestre").firestore();

    const agendamentoValido = {
      titulo: "Sessão 12 — Yuvalin",
      status: "aberta",
      datas: ["2026-12-05", "2026-12-06"],
      horaInicio: 18,
      horaFim: 23,
      quorumMinimo: 4,
      fusoHorario: "America/Sao_Paulo",
      sincronizadoComHome: true,
      criadoPorUid: "uid_mestre",
      criadoPorNome: "Mestre",
      criadoEm: "2026-12-01T14:00:00.000Z",
      atualizadoEm: "2026-12-01T14:00:00.000Z",
    };

    await assertFails(setDoc(doc(anonDb, "agendamentos", "ag_1"), agendamentoValido));
    await assertFails(setDoc(doc(jogadorDb, "agendamentos", "ag_1"), agendamentoValido));
    await assertSucceeds(setDoc(doc(mestreDb, "agendamentos", "ag_1"), agendamentoValido));
    await assertSucceeds(getDoc(doc(anonDb, "agendamentos", "ag_1")));

    // Validação de limites: horaFim <= horaInicio deve falhar
    await assertFails(
      setDoc(doc(mestreDb, "agendamentos", "ag_invalido"), {
        ...agendamentoValido,
        horaInicio: 20,
        horaFim: 20,
      })
    );
  });

  it("controla votos na agenda por dono, status aberta e impede falsificação de ehMestre", async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    const j1Db = testEnv.authenticatedContext("uid_jogador_1").firestore();
    const j2Db = testEnv.authenticatedContext("uid_jogador_2").firestore();
    const mestreDb = testEnv.authenticatedContext("uid_mestre").firestore();

    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      await setDoc(doc(db, "agendamentos", "ag_aberta"), {
        titulo: "Sessão 12",
        status: "aberta",
        datas: ["2026-12-05"],
        horaInicio: 18,
        horaFim: 23,
        quorumMinimo: 3,
        fusoHorario: "America/Sao_Paulo",
        sincronizadoComHome: true,
        criadoPorUid: "uid_mestre",
        criadoPorNome: "Mestre",
        criadoEm: "2026-12-01T14:00:00.000Z",
        atualizadoEm: "2026-12-01T14:00:00.000Z",
      });
      await setDoc(doc(db, "agendamentos", "ag_fechada"), {
        titulo: "Sessão 11",
        status: "confirmada",
        datas: ["2026-11-28"],
        horaInicio: 18,
        horaFim: 23,
        quorumMinimo: 3,
        fusoHorario: "America/Sao_Paulo",
        sincronizadoComHome: true,
        criadoPorUid: "uid_mestre",
        criadoPorNome: "Mestre",
        criadoEm: "2026-11-20T14:00:00.000Z",
        atualizadoEm: "2026-11-21T14:00:00.000Z",
      });
    });

    const votoJ1 = {
      uid: "uid_jogador_1",
      nomeExibicao: "Valeros",
      personagemId: "pers_1",
      ehMestre: false,
      slots: ["2026-12-05T19:00"],
      atualizadoEm: "2026-12-01T14:10:00.000Z",
    };

    // Jogador 1 vota em si mesmo na votação aberta e leitura é pública
    await assertSucceeds(setDoc(doc(j1Db, "agendamentos", "ag_aberta/votos/uid_jogador_1"), votoJ1));
    await assertSucceeds(getDoc(doc(anonDb, "agendamentos", "ag_aberta/votos/uid_jogador_1")));

    // Jogador 2 não pode votar pelo Jogador 1
    await assertFails(setDoc(doc(j2Db, "agendamentos", "ag_aberta/votos/uid_jogador_1"), votoJ1));

    // Jogador 1 não pode falsificar ehMestre: true
    await assertFails(
      setDoc(doc(j1Db, "agendamentos", "ag_aberta/votos/uid_jogador_1"), {
        ...votoJ1,
        ehMestre: true,
      })
    );

    // Jogador 1 não pode votar em agendamento encerrado
    await assertFails(setDoc(doc(j1Db, "agendamentos", "ag_fechada/votos/uid_jogador_1"), votoJ1));

    // Mestre pode votar com ehMestre: true e pode excluir votos para limpeza
    await assertSucceeds(
      setDoc(doc(mestreDb, "agendamentos", "ag_aberta/votos/uid_mestre"), {
        uid: "uid_mestre",
        nomeExibicao: "Mestre",
        ehMestre: true,
        slots: ["2026-12-05T19:00"],
        atualizadoEm: "2026-12-01T14:12:00.000Z",
      })
    );
    await assertSucceeds(deleteDoc(doc(mestreDb, "agendamentos", "ag_aberta/votos/uid_jogador_1")));
  });
});
