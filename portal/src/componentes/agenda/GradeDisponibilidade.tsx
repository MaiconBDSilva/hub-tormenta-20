"use client";

import React, { useEffect, useRef } from "react";
import { Check, Info } from "lucide-react";
import {
  AgendamentoSessao,
  ModoArrasteSlot,
  NivelCalorSlot,
  ResumoSlot,
  SlotId,
} from "@/tipos/agenda";
import {
  formatarCabecalhoDia,
  formatarHoraCurta,
  gerarChaveSlot,
  gerarHorasDaGrade,
} from "@/utilitarios/AgendaUtilitarios";
import styles from "./agenda.module.css";

interface GradeDisponibilidadeProps {
  agendamento: AgendamentoSessao;
  mapaHeatmap: Record<SlotId, ResumoSlot>;
  meusSlots: SlotId[];
  podeVotar: boolean;
  slotFocado: SlotId | null;
  onFocarSlot: (slotId: SlotId, travar?: boolean) => void;
  onAplicarSlot: (slotId: SlotId, modo: ModoArrasteSlot) => void;
}

const CLASSES_CALOR: Record<NivelCalorSlot, string> = {
  0: styles.celulaCalor0,
  1: styles.celulaCalor1,
  2: styles.celulaCalor2,
  3: styles.celulaCalor3,
  4: styles.celulaCalor4,
  5: styles.celulaCalor5,
};

export function GradeDisponibilidade({
  agendamento,
  mapaHeatmap,
  meusSlots,
  podeVotar,
  slotFocado,
  onFocarSlot,
  onAplicarSlot,
}: GradeDisponibilidadeProps) {
  const modoArrasteRef = useRef<ModoArrasteSlot | null>(null);
  const horas = gerarHorasDaGrade(agendamento.horaInicio, agendamento.horaFim);
  const meuSet = new Set(meusSlots);

  useEffect(() => {
    function encerrarArraste() {
      modoArrasteRef.current = null;
    }

    window.addEventListener("pointerup", encerrarArraste);
    window.addEventListener("pointercancel", encerrarArraste);
    return () => {
      window.removeEventListener("pointerup", encerrarArraste);
      window.removeEventListener("pointercancel", encerrarArraste);
    };
  }, []);

  const handlePointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    slotId: SlotId
  ) => {
    onFocarSlot(slotId, true);

    if (!podeVotar) return;

    const proximoModo: ModoArrasteSlot = meuSet.has(slotId)
      ? "desmarcar"
      : "marcar";

    if (e.pointerType !== "touch") {
      modoArrasteRef.current = proximoModo;
    }

    onAplicarSlot(slotId, proximoModo);
  };

  const handlePointerEnter = (slotId: SlotId) => {
    onFocarSlot(slotId, false);
    if (podeVotar && modoArrasteRef.current) {
      onAplicarSlot(slotId, modoArrasteRef.current);
    }
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    slotId: SlotId
  ) => {
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      onFocarSlot(slotId, true);
      if (podeVotar) {
        onAplicarSlot(slotId, meuSet.has(slotId) ? "desmarcar" : "marcar");
      }
    }
  };

  return (
    <section className={`${styles.gradeCard} t20-card`}>
      <div className="t20-stripe" />

      {/* Legenda do Heatmap */}
      <div className={styles.legendaHeatmap}>
        <div className={styles.legendaItens}>
          <span className={styles.legendaItem}>
            <span className={`${styles.legendaAmostra} ${styles.celulaCalor0}`} />
            <span>0</span>
          </span>
          <span className={styles.legendaItem}>
            <span className={`${styles.legendaAmostra} ${styles.celulaCalor2}`} />
            <span>Parcial</span>
          </span>
          <span className={styles.legendaItem}>
            <span className={`${styles.legendaAmostra} ${styles.celulaCalor4}`} />
            <span>Quórum ({agendamento.quorumMinimo}+)</span>
          </span>
          {podeVotar && (
            <span className={styles.legendaItem}>
              <span className={styles.legendaAmostraMeuVoto} />
              <span>Seu voto</span>
            </span>
          )}
        </div>
        <span className="font-mono text-[11px] text-stone-400">
          Fuso: Horário de Brasília (BRT)
        </span>
      </div>

      {/* Grade Matricial */}
      <div className={styles.gradeScrollWrapper}>
        <table className={styles.gradeTabela}>
          <thead>
            <tr>
              <th scope="col" className={styles.gradeThHora}>
                Hora
              </th>
              {agendamento.datas.map((dataIso) => {
                const cabecalho = formatarCabecalhoDia(dataIso);
                return (
                  <th key={dataIso} scope="col" className={styles.gradeThDia}>
                    <span className={styles.diaSemanaTexto}>
                      {cabecalho.diaSemanaCurto}
                    </span>
                    <span className={styles.diaMesTexto}>{cabecalho.diaMes}</span>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody>
            {horas.map((hora) => (
              <tr key={hora}>
                <th scope="row" className={styles.gradeTdHora}>
                  {formatarHoraCurta(hora)}
                </th>

                {agendamento.datas.map((dataIso) => {
                  const slotId = gerarChaveSlot(dataIso, hora);
                  const resumo = mapaHeatmap[slotId];
                  const quantidade = resumo?.quantidade ?? 0;
                  const nivelCalor = resumo?.nivelCalor ?? 0;
                  const marcadoPorMim = meuSet.has(slotId);
                  const estaFocado = slotFocado === slotId;
                  const cabecalho = formatarCabecalhoDia(dataIso);

                  const classesCelula = [
                    styles.celulaSlot,
                    CLASSES_CALOR[nivelCalor],
                    marcadoPorMim ? styles.celulaMeuVoto : "",
                    estaFocado ? styles.celulaSelecionada : "",
                  ]
                    .filter(Boolean)
                    .join(" ");

                  return (
                    <td key={slotId} className={styles.gradeCelulaTd}>
                      <button
                        type="button"
                        className={classesCelula}
                        aria-pressed={podeVotar ? marcadoPorMim : undefined}
                        aria-label={`${cabecalho.diaSemanaCompleto} ${cabecalho.diaMes} às ${formatarHoraCurta(hora)}: ${quantidade} disponíveis${marcadoPorMim ? " (você está disponível)" : ""}`}
                        onPointerDown={(e) => handlePointerDown(e, slotId)}
                        onPointerEnter={() => handlePointerEnter(slotId)}
                        onFocus={() => onFocarSlot(slotId, false)}
                        onKeyDown={(e) => handleKeyDown(e, slotId)}
                      >
                        <span className={styles.celulaContagem}>{quantidade}</span>
                        {marcadoPorMim && (
                          <Check className={`w-3 h-3 ${styles.celulaCheck}`} />
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Dica de interação */}
      <p className={styles.gradeDicaRodape}>
        <Info className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        {podeVotar
          ? "Clique ou arraste nas células para marcar seus horários livres e depois clique em \"Salvar Disponibilidade\"."
          : "Passe o mouse ou toque em qualquer horário para ver quais heróis estão disponíveis."}
      </p>
    </section>
  );
}
