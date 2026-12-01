export type StatusAgendamento = "aberta" | "confirmada" | "cancelada";

/** Formato determinístico em horário civil BRT: "YYYY-MM-DDTHH:00" (ex: "2026-12-05T19:00") */
export type SlotId = string;

export interface SessaoConfirmadaAgenda {
  dataIso: string;            // "YYYY-MM-DD"
  horaInicio: number;         // 0..23
  horaFim: number;            // 1..24 (> horaInicio)
  dataFormatada: string;      // Ex: "Sábado, 05 de Dezembro - 19:00h às 22:00h"
  tituloFinal: string;        // Título gravado em configuracoes/campanha
  confirmadoEm: string;       // ISO string
  confirmadoPorUid: string;
}

export interface AgendamentoSessao {
  id: string;
  titulo: string;
  descricao?: string;
  status: StatusAgendamento;
  datas: string[];            // 1..14 datas "YYYY-MM-DD", únicas e ordenadas
  horaInicio: number;         // 0..23 (padrão 18)
  horaFim: number;            // 1..24 (padrão 23, > horaInicio)
  quorumMinimo: number;       // 1..20 (padrão 4)
  fusoHorario: "America/Sao_Paulo";
  sincronizadoComHome: boolean;
  sessaoConfirmada?: SessaoConfirmadaAgenda | null;
  criadoPorUid: string;
  criadoPorNome: string;
  criadoEm: string;
  atualizadoEm: string;
}

export interface VotoAgendamento {
  uid: string;
  nomeExibicao: string;       // Nome do herói (se vinculado) ou nome Google
  avatarUrl?: string | null;  // Avatar do herói ou fotoUrl Google
  personagemId?: string | null;
  personagemNome?: string | null;
  ehMestre: boolean;
  slots: SlotId[];            // Lista única e ordenada de SlotId
  atualizadoEm: string;
}

/** Votante enriquecido em memória com dados públicos atuais de personagens/{id} */
export interface ParticipanteResolvido {
  uid: string;
  nomeExibicao: string;
  avatarUrl?: string | null;
  personagemId?: string | null;
  subtitulo?: string | null;  // Ex: "Paladino • Nv. 5" ou "Mestre da Mesa"
  ehMestre: boolean;
}

export type NivelCalorSlot = 0 | 1 | 2 | 3 | 4 | 5;

export interface ResumoSlot {
  slotId: SlotId;
  dataIso: string;
  hora: number;
  quantidade: number;
  atingiuQuorum: boolean;
  nivelCalor: NivelCalorSlot;
  disponiveis: ParticipanteResolvido[];
  indisponiveis: ParticipanteResolvido[];
}

export interface SugestaoHorario {
  slotId: SlotId;
  dataIso: string;
  horaInicio: number;
  horaFimSugerida: number;
  quantidade: number;
  atingiuQuorum: boolean;
  disponiveis: ParticipanteResolvido[];
}

export type ModoArrasteSlot = "marcar" | "desmarcar";
