"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Gavel, Loader2, X } from "lucide-react";
import { AgendamentoSessao, ResumoSlot, SlotId } from "@/tipos/agenda";
import {
  formatarCabecalhoDia,
  formatarDataSessaoConfirmada,
  formatarHoraCurta,
  gerarChaveSlot,
  gerarHorasDaGrade,
} from "@/utilitarios/AgendaUtilitarios";

interface ModalBaterMarteloProps {
  aberto: boolean;
  agendamento: AgendamentoSessao;
  mapaHeatmap: Record<SlotId, ResumoSlot>;
  dataInicial?: string;
  horaInicial?: number;
  salvando: boolean;
  onFechar: () => void;
  onConfirmar: (dados: {
    dataIso: string;
    horaInicio: number;
    horaFim: number;
    tituloFinal: string;
  }) => Promise<void>;
}

export function ModalBaterMartelo({
  aberto,
  agendamento,
  mapaHeatmap,
  dataInicial,
  horaInicial,
  salvando,
  onFechar,
  onConfirmar,
}: ModalBaterMarteloProps) {
  const primeiraData = dataInicial || agendamento.datas[0] || "";
  const primeiraHora =
    horaInicial !== undefined ? horaInicial : agendamento.horaInicio;

  const [dataIso, setDataIso] = useState(primeiraData);
  const [horaInicio, setHoraInicio] = useState(primeiraHora);
  const [horaFim, setHoraFim] = useState(
    Math.min(primeiraHora + 3, agendamento.horaFim)
  );
  const [tituloFinal, setTituloFinal] = useState(agendamento.titulo);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!aberto) return;
    const d = dataInicial || agendamento.datas[0] || "";
    const h = horaInicial !== undefined ? horaInicial : agendamento.horaInicio;
    setDataIso(d);
    setHoraInicio(h);
    setHoraFim(Math.min(h + 3, agendamento.horaFim));
    setTituloFinal(agendamento.titulo);
    setErro(null);
  }, [aberto, agendamento, dataInicial, horaInicial]);

  useEffect(() => {
    if (!aberto) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !salvando) {
        onFechar();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [aberto, salvando, onFechar]);

  const horasGrade = useMemo(
    () => gerarHorasDaGrade(agendamento.horaInicio, agendamento.horaFim),
    [agendamento.horaInicio, agendamento.horaFim]
  );

  const resumoInicio = useMemo(() => {
    if (!dataIso) return null;
    return mapaHeatmap[gerarChaveSlot(dataIso, horaInicio)] ?? null;
  }, [dataIso, horaInicio, mapaHeatmap]);

  if (!aberto) return null;

  const previaData = dataIso
    ? formatarDataSessaoConfirmada(dataIso, horaInicio, horaFim)
    : "";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);

    if (!tituloFinal.trim()) {
      setErro("Informe o título final da sessão.");
      return;
    }
    if (!dataIso) {
      setErro("Selecione uma data válida.");
      return;
    }
    if (horaFim <= horaInicio) {
      setErro("O horário de término deve ser posterior ao início.");
      return;
    }

    await onConfirmar({
      dataIso,
      horaInicio,
      horaFim,
      tituloFinal: tituloFinal.trim(),
    });
  };

  return (
    <div
      className="t20-modal-overlay"
      onClick={() => {
        if (!salvando) onFechar();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-martelo-titulo"
        className="t20-modal-container"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="t20-modal-header">
          <h2 id="modal-martelo-titulo" className="t20-section-title">
            <Gavel className="w-5 h-5 text-amber-400" />
            Bater o Martelo — Confirmar Sessão
          </h2>
          <button
            type="button"
            disabled={salvando}
            onClick={onFechar}
            className="t20-btn-ghost t20-btn-sm"
            aria-label="Fechar modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="t20-modal-body space-y-4">
          {erro && (
            <div className="t20-alert-error">
              <span>{erro}</span>
            </div>
          )}

          <div>
            <label htmlFor="martelo-titulo" className="t20-field-label">
              Título Final na Home
            </label>
            <input
              id="martelo-titulo"
              type="text"
              maxLength={160}
              required
              value={tituloFinal}
              onChange={(e) => setTituloFinal(e.target.value)}
              className="t20-input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="martelo-data" className="t20-field-label">
                Data Escolhida
              </label>
              <select
                id="martelo-data"
                value={dataIso}
                onChange={(e) => setDataIso(e.target.value)}
                className="t20-field-select"
              >
                {agendamento.datas.map((d) => {
                  const cab = formatarCabecalhoDia(d);
                  return (
                    <option key={d} value={d}>
                      {cab.diaSemanaCompleto} ({cab.diaMes})
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label htmlFor="martelo-inicio" className="t20-field-label">
                Início (BRT)
              </label>
              <select
                id="martelo-inicio"
                value={horaInicio}
                onChange={(e) => {
                  const novoInicio = Number(e.target.value);
                  setHoraInicio(novoInicio);
                  if (horaFim <= novoInicio) {
                    setHoraFim(Math.min(novoInicio + 1, 24));
                  }
                }}
                className="t20-field-select"
              >
                {horasGrade.map((h) => (
                  <option key={h} value={h}>
                    {formatarHoraCurta(h)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="martelo-fim" className="t20-field-label">
                Término Previsto (BRT)
              </label>
              <select
                id="martelo-fim"
                value={horaFim}
                onChange={(e) => setHoraFim(Number(e.target.value))}
                className="t20-field-select"
              >
                {Array.from(
                  { length: 24 - horaInicio },
                  (_, idx) => horaInicio + 1 + idx
                ).map((h) => (
                  <option key={h} value={h}>
                    {h === 24 ? "24:00" : formatarHoraCurta(h)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Prévia da Home e Confirmados */}
          <div className="t20-prose-box space-y-2">
            <p className="text-xs uppercase tracking-wider font-serif font-bold text-amber-400">
              Prévia na Home do Portal
            </p>
            <p className="text-sm font-serif font-bold text-stone-100">
              {tituloFinal || agendamento.titulo}
            </p>
            <p className="text-xs text-emerald-300 font-medium">{previaData}</p>
            {resumoInicio && (
              <p className="text-xs text-stone-400">
                Heróis livres no início ({resumoInicio.disponiveis.length}):{" "}
                {resumoInicio.disponiveis.length > 0
                  ? resumoInicio.disponiveis.map((p) => p.nomeExibicao).join(", ")
                  : "Nenhum marcado"}
              </p>
            )}
          </div>

          <div className="t20-form-actions">
            <button
              type="button"
              disabled={salvando}
              onClick={onFechar}
              className="t20-btn-cancel"
            >
              Cancelar
            </button>
            <button type="submit" disabled={salvando} className="t20-btn-primary">
              {salvando ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Confirmando...
                </>
              ) : (
                <>
                  <Gavel className="w-4 h-4" />
                  Confirmar Sessão e Atualizar Home
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
