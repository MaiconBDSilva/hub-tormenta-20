import {
  AgendamentoSessao,
  ModoArrasteSlot,
  NivelCalorSlot,
  ParticipanteResolvido,
  ResumoSlot,
  SessaoConfirmadaAgenda,
  SlotId,
  SugestaoHorario,
  VotoAgendamento,
} from "@/tipos/agenda";
import { PersonagemRPG } from "@/tipos/personagem";

const DIAS_SEMANA_CURTOS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const DIAS_SEMANA_COMPLETOS = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
];
const MESES_EXTENSO = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

const REGEX_DATA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const REGEX_SLOT_ID = /^(\d{4}-\d{2}-\d{2})T(\d{2}):00$/;

function parsearDataIsoPartes(
  dataIso: string
): { ano: number; mes: number; dia: number } | null {
  const match = REGEX_DATA_ISO.exec(dataIso);
  if (!match) return null;

  const ano = Number(match[1]);
  const mes = Number(match[2]);
  const dia = Number(match[3]);

  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;

  const dataUtc = new Date(Date.UTC(ano, mes - 1, dia));
  if (
    dataUtc.getUTCFullYear() !== ano ||
    dataUtc.getUTCMonth() !== mes - 1 ||
    dataUtc.getUTCDate() !== dia
  ) {
    return null;
  }

  return { ano, mes, dia };
}

/**
 * Gera chave determinística de slot em horário civil BRT ("YYYY-MM-DDTHH:00").
 */
export function gerarChaveSlot(dataIso: string, hora: number): SlotId {
  const horaInt = Math.trunc(hora);
  const horaFormatada = String(horaInt).padStart(2, "0");
  return `${dataIso}T${horaFormatada}:00`;
}

/**
 * Faz o parse de um SlotId válido, retornando dataIso e hora (0..23), ou null.
 */
export function parsearChaveSlot(
  slotId: string
): { dataIso: string; hora: number } | null {
  const match = REGEX_SLOT_ID.exec(slotId);
  if (!match) return null;

  const dataIso = match[1];
  const hora = Number(match[2]);
  if (!parsearDataIsoPartes(dataIso) || hora < 0 || hora > 23) {
    return null;
  }

  return { dataIso, hora };
}

/**
 * Gera a lista sequencial de horas inteiras de uma grade [horaInicio, horaFim).
 */
export function gerarHorasDaGrade(
  horaInicio: number,
  horaFim: number
): number[] {
  const inicio = Math.max(0, Math.min(23, Math.trunc(horaInicio)));
  const fim = Math.max(inicio + 1, Math.min(24, Math.trunc(horaFim)));
  const horas: number[] = [];
  for (let h = inicio; h < fim; h += 1) {
    horas.push(h);
  }
  return horas;
}

/**
 * Formata uma hora inteira (0..24) para exibição curta ("19:00", "00:00" para 24).
 */
export function formatarHoraCurta(hora: number): string {
  const normalizada = Math.trunc(hora) === 24 ? 0 : Math.trunc(hora);
  return `${String(normalizada).padStart(2, "0")}:00`;
}

/**
 * Formata o cabeçalho de uma data ISO ("YYYY-MM-DD") sem deslocamento de fuso UTC.
 */
export function formatarCabecalhoDia(dataIso: string): {
  diaSemanaCurto: string;
  diaMes: string;
  diaSemanaCompleto: string;
  mesExtenso: string;
} {
  const partes = parsearDataIsoPartes(dataIso);
  if (!partes) {
    return {
      diaSemanaCurto: "---",
      diaMes: dataIso,
      diaSemanaCompleto: dataIso,
      mesExtenso: "",
    };
  }

  const dataUtc = new Date(Date.UTC(partes.ano, partes.mes - 1, partes.dia));
  const diaSemanaIdx = dataUtc.getUTCDay();
  const diaStr = String(partes.dia).padStart(2, "0");
  const mesStr = String(partes.mes).padStart(2, "0");

  return {
    diaSemanaCurto: DIAS_SEMANA_CURTOS[diaSemanaIdx],
    diaMes: `${diaStr}/${mesStr}`,
    diaSemanaCompleto: DIAS_SEMANA_COMPLETOS[diaSemanaIdx],
    mesExtenso: MESES_EXTENSO[partes.mes - 1],
  };
}

/**
 * Formata a string da sessão confirmada para exibição no card da Home e na Agenda.
 * Ex: "Sábado, 05 de Dezembro - 19:00h às 22:00h"
 */
export function formatarDataSessaoConfirmada(
  dataIso: string,
  horaInicio: number,
  horaFim: number
): string {
  const partes = parsearDataIsoPartes(dataIso);
  const cabecalho = formatarCabecalhoDia(dataIso);
  const diaStr = partes ? String(partes.dia).padStart(2, "0") : dataIso;

  return `${cabecalho.diaSemanaCompleto}, ${diaStr} de ${cabecalho.mesExtenso} - ${formatarHoraCurta(horaInicio)}h às ${formatarHoraCurta(horaFim)}h`;
}

export interface CelulaCalendario {
  dataIso: string | null;
  dia: number | null;
}

/**
 * Gera a grade de células de um mês (Domingo a Sábado) para o mini-calendário de seleção.
 */
export function gerarGradeMesCalendario(
  ano: number,
  mesZeroBased: number
): CelulaCalendario[] {
  const primeiroDia = new Date(Date.UTC(ano, mesZeroBased, 1));
  const ultimoDia = new Date(Date.UTC(ano, mesZeroBased + 1, 0)).getUTCDate();
  const offsetInicio = primeiroDia.getUTCDay();

  const celulas: CelulaCalendario[] = [];
  for (let i = 0; i < offsetInicio; i += 1) {
    celulas.push({ dataIso: null, dia: null });
  }

  const mesStr = String(mesZeroBased + 1).padStart(2, "0");
  for (let dia = 1; dia <= ultimoDia; dia += 1) {
    const diaStr = String(dia).padStart(2, "0");
    celulas.push({
      dataIso: `${ano}-${mesStr}-${diaStr}`,
      dia,
    });
  }

  return celulas;
}

/**
 * Retorna a data civil atual ("YYYY-MM-DD") no fuso Horário de Brasília.
 */
export function obterDataHojeBrt(referencia: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(referencia);
}

/**
 * Enriquece os votos com dados públicos atualizados da ficha de personagem vinculada.
 */
export function resolverParticipantes(
  votos: VotoAgendamento[],
  personagens: PersonagemRPG[]
): Record<string, ParticipanteResolvido> {
  const mapaPersonagens = new Map<string, PersonagemRPG>();
  for (const p of personagens) {
    mapaPersonagens.set(p.id, p);
  }

  const resultado: Record<string, ParticipanteResolvido> = {};

  for (const voto of votos) {
    const personagem = voto.personagemId
      ? mapaPersonagens.get(voto.personagemId)
      : undefined;

    const nomeExibicao =
      personagem?.nome || voto.personagemNome || voto.nomeExibicao;
    const avatarUrl = personagem?.avatarUrl || voto.avatarUrl || null;

    let subtitulo: string | null = null;
    if (personagem) {
      subtitulo = `${personagem.classe} • Nv. ${personagem.nivel}`;
    } else if (voto.ehMestre) {
      subtitulo = "Mestre da Mesa";
    } else {
      subtitulo = "Aventureiro";
    }

    resultado[voto.uid] = {
      uid: voto.uid,
      nomeExibicao,
      avatarUrl,
      personagemId: voto.personagemId ?? null,
      subtitulo,
      ehMestre: voto.ehMestre,
    };
  }

  return resultado;
}

/**
 * Calcula o nível discreto de calor (0..5) de um slot com base no quórum mínimo.
 */
export function calcularNivelCalor(
  quantidade: number,
  quorumMinimo: number,
  totalVotantes: number
): NivelCalorSlot {
  if (quantidade <= 0) return 0;

  const quorumSeguro = Math.max(1, quorumMinimo);
  if (quantidade >= quorumSeguro) {
    if (totalVotantes > 0 && quantidade >= totalVotantes) {
      return 5;
    }
    return 4;
  }

  const razao = quantidade / quorumSeguro;
  if (razao <= 0.34) return 1;
  if (razao <= 0.67) return 2;
  return 3;
}

function ordenarParticipantes(
  lista: ParticipanteResolvido[]
): ParticipanteResolvido[] {
  return [...lista].sort((a, b) => {
    if (a.ehMestre !== b.ehMestre) return a.ehMestre ? -1 : 1;
    return a.nomeExibicao.localeCompare(b.nomeExibicao, "pt-BR", {
      sensitivity: "base",
    });
  });
}

/**
 * Calcula o mapa completo de resumo e heatmap para todos os slots válidos da grade.
 */
export function calcularMapaHeatmap(
  agendamento: Pick<
    AgendamentoSessao,
    "datas" | "horaInicio" | "horaFim" | "quorumMinimo"
  >,
  votos: VotoAgendamento[],
  personagens: PersonagemRPG[]
): Record<SlotId, ResumoSlot> {
  const participantesPorUid = resolverParticipantes(votos, personagens);
  const todosParticipantes = ordenarParticipantes(
    Object.values(participantesPorUid)
  );
  const totalVotantes = todosParticipantes.length;

  const votosPorSlot = new Map<SlotId, Set<string>>();
  for (const voto of votos) {
    for (const slotId of voto.slots) {
      let conjunto = votosPorSlot.get(slotId);
      if (!conjunto) {
        conjunto = new Set<string>();
        votosPorSlot.set(slotId, conjunto);
      }
      conjunto.add(voto.uid);
    }
  }

  const horas = gerarHorasDaGrade(agendamento.horaInicio, agendamento.horaFim);
  const mapa: Record<SlotId, ResumoSlot> = {};

  for (const dataIso of agendamento.datas) {
    for (const hora of horas) {
      const slotId = gerarChaveSlot(dataIso, hora);
      const uidsDisponiveis = votosPorSlot.get(slotId) ?? new Set<string>();

      const disponiveis: ParticipanteResolvido[] = [];
      const indisponiveis: ParticipanteResolvido[] = [];

      for (const participante of todosParticipantes) {
        if (uidsDisponiveis.has(participante.uid)) {
          disponiveis.push(participante);
        } else {
          indisponiveis.push(participante);
        }
      }

      const quantidade = disponiveis.length;
      mapa[slotId] = {
        slotId,
        dataIso,
        hora,
        quantidade,
        atingiuQuorum: quantidade >= agendamento.quorumMinimo,
        nivelCalor: calcularNivelCalor(
          quantidade,
          agendamento.quorumMinimo,
          totalVotantes
        ),
        disponiveis,
        indisponiveis,
      };
    }
  }

  return mapa;
}

/**
 * Retorna os melhores horários da grade ordenados por quórum e quantidade,
 * calculando também a extensão contínua sugerida no mesmo dia.
 */
export function obterMelhoresHorarios(
  agendamento: Pick<
    AgendamentoSessao,
    "datas" | "horaInicio" | "horaFim" | "quorumMinimo"
  >,
  mapaHeatmap: Record<SlotId, ResumoSlot>,
  limite: number = 5
): SugestaoHorario[] {
  const candidatos = Object.values(mapaHeatmap)
    .filter((slot) => slot.quantidade > 0)
    .sort((a, b) => {
      if (a.atingiuQuorum !== b.atingiuQuorum) {
        return a.atingiuQuorum ? -1 : 1;
      }
      if (a.quantidade !== b.quantidade) {
        return b.quantidade - a.quantidade;
      }
      return a.slotId.localeCompare(b.slotId);
    })
    .slice(0, Math.max(0, limite));

  return candidatos.map((slot) => {
    let horaFimSugerida = slot.hora + 1;
    while (horaFimSugerida < agendamento.horaFim) {
      const proximoId = gerarChaveSlot(slot.dataIso, horaFimSugerida);
      const proximo = mapaHeatmap[proximoId];
      if (!proximo) break;

      const mantemNivel = slot.atingiuQuorum
        ? proximo.atingiuQuorum
        : proximo.quantidade >= slot.quantidade;

      if (!mantemNivel) break;
      horaFimSugerida += 1;
    }

    return {
      slotId: slot.slotId,
      dataIso: slot.dataIso,
      horaInicio: slot.hora,
      horaFimSugerida,
      quantidade: slot.quantidade,
      atingiuQuorum: slot.atingiuQuorum,
      disponiveis: slot.disponiveis,
    };
  });
}

/**
 * Aplica alteração idempotente de marcação/desmarcação durante clique-e-arraste.
 */
export function aplicarAlteracaoSlot(
  slotsAtuais: SlotId[],
  slotId: SlotId,
  modo: ModoArrasteSlot
): SlotId[] {
  const existe = slotsAtuais.includes(slotId);
  if (modo === "marcar") {
    if (existe) return slotsAtuais;
    return [...slotsAtuais, slotId].sort();
  }
  if (!existe) return slotsAtuais;
  return slotsAtuais.filter((id) => id !== slotId);
}

/**
 * Compara dois conjuntos de slots independentemente da ordem.
 */
export function compararConjuntosSlots(a: SlotId[], b: SlotId[]): boolean {
  const setA = new Set(a);
  const setB = new Set(b);
  if (setA.size !== setB.size) return false;
  for (const item of setA) {
    if (!setB.has(item)) return false;
  }
  return true;
}

/**
 * Gera texto formatado para compartilhamento da sessão confirmada no WhatsApp ou Discord.
 */
export function gerarTextoAnuncioSessao(params: {
  confirmada: SessaoConfirmadaAgenda;
  disponiveis: ParticipanteResolvido[];
  urlPortal?: string;
}): string {
  const { confirmada, disponiveis, urlPortal } = params;
  const nomes =
    disponiveis.length > 0
      ? disponiveis.map((p) => p.nomeExibicao).join(", ")
      : "A confirmar";

  const linhas = [
    "⚔️ *PRÓXIMA SESSÃO CONFIRMADA — TORMENTA 20* 🎲",
    "",
    `📜 *Sessão:* ${confirmada.tituloFinal}`,
    `📅 *Data:* ${confirmada.dataFormatada} (Horário de Brasília)`,
    `🛡️ *Aventureiros confirmados (${disponiveis.length}):* ${nomes}`,
  ];

  if (urlPortal) {
    linhas.push("", `🔗 Acesse o Hub: ${urlPortal}`);
  }

  return linhas.join("\n");
}

/**
 * Gera texto formatado para divulgação de abertura de votação no WhatsApp ou Discord.
 */
export function gerarTextoAnuncioVotacao(params: {
  agendamento: Pick<
    AgendamentoSessao,
    "titulo" | "descricao" | "datas" | "horaInicio" | "horaFim" | "quorumMinimo"
  >;
  urlPortal?: string;
}): string {
  const { agendamento, urlPortal } = params;
  const datasFormatadas = agendamento.datas
    .map((d) => {
      const cab = formatarCabecalhoDia(d);
      return `${cab.diaSemanaCurto} (${cab.diaMes})`;
    })
    .join(", ");

  const linhas = [
    "🗓️ *VOTAÇÃO ABERTA — PRÓXIMA SESSÃO (TORMENTA 20)* 🎲",
    "",
    `📜 *Sessão:* ${agendamento.titulo}`,
  ];

  if (agendamento.descricao) {
    linhas.push(`💬 *Recado do Mestre:* ${agendamento.descricao}`);
  }

  linhas.push(
    `📅 *Datas candidatas:* ${datasFormatadas}`,
    `⏰ *Horários:* ${formatarHoraCurta(agendamento.horaInicio)}h às ${formatarHoraCurta(agendamento.horaFim)}h (Horário de Brasília)`,
    `🛡️ *Quórum mínimo:* ${agendamento.quorumMinimo} aventureiro(s)`
  );

  if (urlPortal) {
    linhas.push("", `🔗 Marque sua disponibilidade: ${urlPortal}`);
  }

  return linhas.join("\n");
}
