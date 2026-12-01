"use client";

import React from "react";
import { CalendarClock, Crown, Gavel, Sparkles, Users } from "lucide-react";
import {
  AgendamentoSessao,
  ParticipanteResolvido,
  ResumoSlot,
  SlotId,
  SugestaoHorario,
} from "@/tipos/agenda";
import {
  formatarCabecalhoDia,
  formatarHoraCurta,
} from "@/utilitarios/AgendaUtilitarios";
import styles from "./agenda.module.css";

interface PainelDetalhesHorarioProps {
  agendamento: AgendamentoSessao;
  resumoSlotFocado: ResumoSlot | null;
  melhoresHorarios: SugestaoHorario[];
  todosVotantes: ParticipanteResolvido[];
  ehMestre: boolean;
  onSelecionarSugestao: (slotId: SlotId) => void;
  onAbrirMarteloNoSlot: (slot: ResumoSlot) => void;
}

function AvatarParticipante({
  participante,
}: {
  participante: ParticipanteResolvido;
}) {
  if (participante.avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={participante.avatarUrl}
        alt={participante.nomeExibicao}
        className={styles.avatarParticipante}
      />
    );
  }

  const iniciais = participante.nomeExibicao
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  return (
    <div className={styles.avatarParticipanteFallback}>
      {iniciais || "?"}
    </div>
  );
}

export function PainelDetalhesHorario({
  agendamento,
  resumoSlotFocado,
  melhoresHorarios,
  todosVotantes,
  ehMestre,
  onSelecionarSugestao,
  onAbrirMarteloNoSlot,
}: PainelDetalhesHorarioProps) {
  const cabecalhoSlot = resumoSlotFocado
    ? formatarCabecalhoDia(resumoSlotFocado.dataIso)
    : null;

  return (
    <aside className={styles.painelLateral}>
      {/* Bloco 1: Horário em Foco */}
      <section className={`${styles.painelCard} t20-card`}>
        <div className={styles.painelBlocoTitulo}>
          <h2 className={styles.painelTituloTexto}>
            <CalendarClock className="w-4 h-4 text-amber-400" />
            Horário em Foco
          </h2>
          {resumoSlotFocado && (
            <span
              className={`t20-badge ${
                resumoSlotFocado.atingiuQuorum
                  ? "t20-badge-emerald"
                  : "t20-badge-amber"
              }`}
            >
              {resumoSlotFocado.quantidade}/{agendamento.quorumMinimo} quórum
            </span>
          )}
        </div>

        {resumoSlotFocado && cabecalhoSlot ? (
          <div className="space-y-3">
            <div>
              <p className="text-sm font-serif font-bold text-stone-100">
                {cabecalhoSlot.diaSemanaCompleto}, {cabecalhoSlot.diaMes}
              </p>
              <p className="text-xs font-mono text-amber-300">
                {formatarHoraCurta(resumoSlotFocado.hora)} –{" "}
                {formatarHoraCurta(resumoSlotFocado.hora + 1)} BRT
              </p>
            </div>

            {/* Heróis Disponíveis */}
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-emerald-300">
                Disponíveis ({resumoSlotFocado.disponiveis.length})
              </p>
              {resumoSlotFocado.disponiveis.length === 0 ? (
                <p className="text-xs text-stone-500">
                  Nenhum aventureiro marcado neste horário.
                </p>
              ) : (
                <ul className={styles.listaParticipantes}>
                  {resumoSlotFocado.disponiveis.map((p) => (
                    <li key={p.uid} className={styles.itemParticipante}>
                      <AvatarParticipante participante={p} />
                      <div className={styles.participanteInfo}>
                        <p className={styles.participanteNome}>
                          <span className="truncate">{p.nomeExibicao}</span>
                          {p.ehMestre && (
                            <span className="t20-badge t20-badge-amber">
                              <Crown className="w-2.5 h-2.5" />
                              Mestre
                            </span>
                          )}
                        </p>
                        {p.subtitulo && (
                          <p className={styles.participanteSubtitulo}>
                            {p.subtitulo}
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Indisponíveis */}
            {resumoSlotFocado.indisponiveis.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-stone-400">
                  Não marcados ({resumoSlotFocado.indisponiveis.length})
                </p>
                <ul className={styles.listaParticipantes}>
                  {resumoSlotFocado.indisponiveis.map((p) => (
                    <li key={p.uid} className={styles.itemParticipanteIndisponivel}>
                      <AvatarParticipante participante={p} />
                      <div className={styles.participanteInfo}>
                        <p className={styles.participanteNome}>
                          <span className="truncate">{p.nomeExibicao}</span>
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {ehMestre && agendamento.status === "aberta" && (
              <button
                type="button"
                onClick={() => onAbrirMarteloNoSlot(resumoSlotFocado)}
                className="t20-btn-primary w-full"
              >
                <Gavel className="w-4 h-4" />
                Bater o Martelo neste Horário
              </button>
            )}
          </div>
        ) : (
          <p className="text-xs text-stone-400">
            Selecione ou passe o mouse sobre uma célula da grade para inspecionar os heróis disponíveis.
          </p>
        )}
      </section>

      {/* Bloco 2: Melhores Horários */}
      <section className={`${styles.painelCard} t20-card`}>
        <div className={styles.painelBlocoTitulo}>
          <h2 className={styles.painelTituloTexto}>
            <Sparkles className="w-4 h-4 text-amber-400" />
            Melhores Horários
          </h2>
        </div>

        {melhoresHorarios.length === 0 ? (
          <p className="text-xs text-stone-400">
            Aguardando os primeiros votos da mesa.
          </p>
        ) : (
          <div className={styles.listaSugestoes}>
            {melhoresHorarios.map((sugestao) => {
              const cab = formatarCabecalhoDia(sugestao.dataIso);
              const ativo = resumoSlotFocado?.slotId === sugestao.slotId;
              return (
                <button
                  key={sugestao.slotId}
                  type="button"
                  onClick={() => onSelecionarSugestao(sugestao.slotId)}
                  className={`${styles.itemSugestao} ${
                    ativo ? styles.itemSugestaoAtiva : ""
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-serif font-bold text-stone-100 truncate">
                      {cab.diaSemanaCurto}, {cab.diaMes}
                    </p>
                    <p className="text-[11px] font-mono text-stone-400">
                      {formatarHoraCurta(sugestao.horaInicio)} –{" "}
                      {formatarHoraCurta(sugestao.horaFimSugerida)}
                    </p>
                  </div>

                  <span
                    className={`t20-badge ${
                      sugestao.atingiuQuorum
                        ? "t20-badge-emerald"
                        : "t20-badge-amber"
                    }`}
                  >
                    {sugestao.quantidade} heróis
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Bloco 3: Quem já respondeu */}
      <section className={`${styles.painelCard} t20-card`}>
        <div className={styles.painelBlocoTitulo}>
          <h2 className={styles.painelTituloTexto}>
            <Users className="w-4 h-4 text-amber-400" />
            Responderam
          </h2>
          <span className="t20-badge-counter">{todosVotantes.length}</span>
        </div>

        {todosVotantes.length === 0 ? (
          <p className="text-xs text-stone-400">Ninguém votou ainda.</p>
        ) : (
          <div className={styles.chipsVotantes}>
            {todosVotantes.map((p) => (
              <span key={p.uid} className={styles.chipVotante}>
                {p.avatarUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={p.avatarUrl}
                    alt={p.nomeExibicao}
                    className={styles.chipAvatar}
                  />
                )}
                <span>{p.nomeExibicao}</span>
              </span>
            ))}
          </div>
        )}
      </section>
    </aside>
  );
}
