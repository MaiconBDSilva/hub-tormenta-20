import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  AgendamentoSessao,
  SlotId,
  VotoAgendamento,
} from "@/tipos/agenda";
import { DadosUsuario, PersonagemRPG } from "@/tipos/personagem";
import { formatarDataSessaoConfirmada } from "@/utilitarios/AgendaUtilitarios";
import { sanitizarPayload } from "./firestoreHelpers";

export function assinarAgendamentos(
  onData: (agendamentos: AgendamentoSessao[]) => void,
  onError?: (erro: Error) => void
): () => void {
  const q = query(collection(db, "agendamentos"), orderBy("criadoEm", "desc"));
  return onSnapshot(
    q,
    (snapshot) => {
      const lista = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<AgendamentoSessao, "id">),
      }));
      onData(lista);
    },
    (erro) => {
      if (onError) onError(erro);
    }
  );
}

export function assinarVotosAgendamento(
  agendamentoId: string,
  onData: (votos: VotoAgendamento[]) => void,
  onError?: (erro: Error) => void
): () => void {
  const votosRef = collection(db, "agendamentos", agendamentoId, "votos");
  return onSnapshot(
    votosRef,
    (snapshot) => {
      const lista = snapshot.docs.map((d) => d.data() as VotoAgendamento);
      onData(lista);
    },
    (erro) => {
      if (onError) onError(erro);
    }
  );
}

export interface CriarAgendamentoParams {
  titulo: string;
  descricao?: string;
  datas: string[];
  horaInicio: number;
  horaFim: number;
  quorumMinimo: number;
  sincronizarComHome: boolean;
  criador: Pick<DadosUsuario, "uid" | "nome">;
  agendamentoAbertoAnteriorId?: string | null;
}

export async function criarAgendamento(
  params: CriarAgendamentoParams
): Promise<string> {
  const datasUnicas = Array.from(new Set(params.datas)).sort();
  if (datasUnicas.length === 0 || datasUnicas.length > 14) {
    throw new Error("Selecione entre 1 e 14 datas para a votação.");
  }

  const agoraIso = new Date().toISOString();
  const novoRef = doc(collection(db, "agendamentos"));
  const tituloLimpo = params.titulo.trim();
  const descricaoLimpa = params.descricao?.trim() || undefined;

  const novoAgendamento: Omit<AgendamentoSessao, "id"> = {
    titulo: tituloLimpo,
    ...(descricaoLimpa ? { descricao: descricaoLimpa } : {}),
    status: "aberta",
    datas: datasUnicas,
    horaInicio: Math.trunc(params.horaInicio),
    horaFim: Math.trunc(params.horaFim),
    quorumMinimo: Math.trunc(params.quorumMinimo),
    fusoHorario: "America/Sao_Paulo",
    sincronizadoComHome: params.sincronizarComHome,
    sessaoConfirmada: null,
    criadoPorUid: params.criador.uid,
    criadoPorNome: params.criador.nome,
    criadoEm: agoraIso,
    atualizadoEm: agoraIso,
  };

  const batch = writeBatch(db);

  if (params.agendamentoAbertoAnteriorId) {
    const anteriorRef = doc(
      db,
      "agendamentos",
      params.agendamentoAbertoAnteriorId
    );
    batch.update(anteriorRef, {
      status: "cancelada",
      atualizadoEm: agoraIso,
    });
  }

  batch.set(novoRef, sanitizarPayload(novoAgendamento));

  if (params.sincronizarComHome) {
    const campanhaRef = doc(db, "configuracoes", "campanha");
    batch.set(
      campanhaRef,
      {
        proximaSessao: {
          titulo: tituloLimpo,
          data: "A Definir (Em Votação)",
          status: "Em Votação",
        },
      },
      { merge: true }
    );
  }

  await batch.commit();
  return novoRef.id;
}

export interface SalvarVotoParams {
  agendamentoId: string;
  usuarioPerfil: Pick<DadosUsuario, "uid" | "nome" | "fotoUrl">;
  personagemVinculado?: Pick<
    PersonagemRPG,
    "id" | "nome" | "avatarUrl"
  > | null;
  ehMestre: boolean;
  slots: SlotId[];
}

export async function salvarVotoUsuario(params: SalvarVotoParams): Promise<void> {
  const { agendamentoId, usuarioPerfil, personagemVinculado, ehMestre, slots } =
    params;

  const slotsUnicos = Array.from(new Set(slots)).sort();
  const voto: VotoAgendamento = {
    uid: usuarioPerfil.uid,
    nomeExibicao: personagemVinculado?.nome || usuarioPerfil.nome,
    avatarUrl:
      personagemVinculado?.avatarUrl || usuarioPerfil.fotoUrl || null,
    personagemId: personagemVinculado?.id || null,
    personagemNome: personagemVinculado?.nome || null,
    ehMestre,
    slots: slotsUnicos,
    atualizadoEm: new Date().toISOString(),
  };

  const votoRef = doc(
    db,
    "agendamentos",
    agendamentoId,
    "votos",
    usuarioPerfil.uid
  );
  await setDoc(votoRef, sanitizarPayload(voto));
}

export interface ConfirmarAgendamentoParams {
  agendamentoId: string;
  dataIso: string;
  horaInicio: number;
  horaFim: number;
  tituloFinal: string;
  mestreUid: string;
}

export async function confirmarAgendamento(
  params: ConfirmarAgendamentoParams
): Promise<void> {
  const agoraIso = new Date().toISOString();
  const tituloFinal = params.tituloFinal.trim();
  const dataFormatada = formatarDataSessaoConfirmada(
    params.dataIso,
    params.horaInicio,
    params.horaFim
  );

  const batch = writeBatch(db);

  const agendamentoRef = doc(db, "agendamentos", params.agendamentoId);
  batch.update(
    agendamentoRef,
    sanitizarPayload({
      status: "confirmada",
      sincronizadoComHome: true,
      sessaoConfirmada: {
        dataIso: params.dataIso,
        horaInicio: Math.trunc(params.horaInicio),
        horaFim: Math.trunc(params.horaFim),
        dataFormatada,
        tituloFinal,
        confirmadoEm: agoraIso,
        confirmadoPorUid: params.mestreUid,
      },
      atualizadoEm: agoraIso,
    })
  );

  const campanhaRef = doc(db, "configuracoes", "campanha");
  batch.set(
    campanhaRef,
    {
      proximaSessao: {
        titulo: tituloFinal,
        data: dataFormatada,
        status: "Confirmada",
      },
    },
    { merge: true }
  );

  await batch.commit();
}

export interface ReabrirAgendamentoParams {
  agendamentoId: string;
  titulo: string;
  sincronizarComHome: boolean;
  agendamentoAbertoAtualId?: string | null;
}

export async function reabrirAgendamento(
  params: ReabrirAgendamentoParams
): Promise<void> {
  const agoraIso = new Date().toISOString();
  const batch = writeBatch(db);

  if (
    params.agendamentoAbertoAtualId &&
    params.agendamentoAbertoAtualId !== params.agendamentoId
  ) {
    const outroRef = doc(db, "agendamentos", params.agendamentoAbertoAtualId);
    batch.update(outroRef, {
      status: "cancelada",
      atualizadoEm: agoraIso,
    });
  }

  const agendamentoRef = doc(db, "agendamentos", params.agendamentoId);
  batch.update(
    agendamentoRef,
    sanitizarPayload({
      status: "aberta",
      sessaoConfirmada: null,
      atualizadoEm: agoraIso,
    })
  );

  if (params.sincronizarComHome) {
    const campanhaRef = doc(db, "configuracoes", "campanha");
    batch.set(
      campanhaRef,
      {
        proximaSessao: {
          titulo: params.titulo.trim(),
          data: "A Definir (Em Votação)",
          status: "Em Votação",
        },
      },
      { merge: true }
    );
  }

  await batch.commit();
}

export async function cancelarAgendamento(
  agendamentoId: string
): Promise<void> {
  const agendamentoRef = doc(db, "agendamentos", agendamentoId);
  await updateDoc(
    agendamentoRef,
    sanitizarPayload({
      status: "cancelada",
      atualizadoEm: new Date().toISOString(),
    })
  );
}

export async function excluirAgendamento(
  agendamentoId: string
): Promise<void> {
  const votosSnap = await getDocs(
    collection(db, "agendamentos", agendamentoId, "votos")
  );
  const batch = writeBatch(db);

  votosSnap.docs.forEach((votoDoc) => {
    batch.delete(votoDoc.ref);
  });

  batch.delete(doc(db, "agendamentos", agendamentoId));
  await batch.commit();
}
