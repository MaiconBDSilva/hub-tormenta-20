"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Loader2,
  X,
} from "lucide-react";
import {
  formatarCabecalhoDia,
  formatarHoraCurta,
  gerarGradeMesCalendario,
  obterDataHojeBrt,
} from "@/utilitarios/AgendaUtilitarios";
import styles from "./agenda.module.css";

interface ModalCriarAgendamentoProps {
  aberto: boolean;
  existeVotacaoAberta: boolean;
  tituloSugerido?: string;
  salvando: boolean;
  onFechar: () => void;
  onConfirmar: (dados: {
    titulo: string;
    descricao?: string;
    datas: string[];
    horaInicio: number;
    horaFim: number;
    quorumMinimo: number;
    sincronizarComHome: boolean;
  }) => Promise<void>;
}

const DIAS_SEMANA_HEADER = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function ModalCriarAgendamento({
  aberto,
  existeVotacaoAberta,
  tituloSugerido = "",
  salvando,
  onFechar,
  onConfirmar,
}: ModalCriarAgendamentoProps) {
  const hojeBrt = useMemo(() => obterDataHojeBrt(), []);
  const [anoHoje, mesHoje] = useMemo(() => {
    const [a, m] = hojeBrt.split("-").map(Number);
    return [a, m - 1];
  }, [hojeBrt]);

  const [mesVisivel, setMesVisivel] = useState({ ano: anoHoje, mes: mesHoje });
  const [titulo, setTitulo] = useState(tituloSugerido);
  const [descricao, setDescricao] = useState("");
  const [datasSelecionadas, setDatasSelecionadas] = useState<string[]>([]);
  const [horaInicio, setHoraInicio] = useState(18);
  const [horaFim, setHoraFim] = useState(23);
  const [quorumMinimo, setQuorumMinimo] = useState(4);
  const [sincronizarComHome, setSincronizarComHome] = useState(true);
  const [erroValidacao, setErroValidacao] = useState<string | null>(null);

  useEffect(() => {
    if (!aberto) return;
    setTitulo(tituloSugerido);
    setErroValidacao(null);
  }, [aberto, tituloSugerido]);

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

  const celulasMes = useMemo(
    () => gerarGradeMesCalendario(mesVisivel.ano, mesVisivel.mes),
    [mesVisivel.ano, mesVisivel.mes]
  );

  const tituloMes = useMemo(() => {
    const dataRef = new Date(Date.UTC(mesVisivel.ano, mesVisivel.mes, 15));
    return new Intl.DateTimeFormat("pt-BR", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(dataRef);
  }, [mesVisivel.ano, mesVisivel.mes]);

  if (!aberto) return null;

  const avancarMes = (delta: number) => {
    setMesVisivel((prev) => {
      const novaData = new Date(Date.UTC(prev.ano, prev.mes + delta, 1));
      return {
        ano: novaData.getUTCFullYear(),
        mes: novaData.getUTCMonth(),
      };
    });
  };

  const alternarData = (dataIso: string) => {
    if (dataIso < hojeBrt) return;
    setErroValidacao(null);

    setDatasSelecionadas((prev) => {
      if (prev.includes(dataIso)) {
        return prev.filter((d) => d !== dataIso);
      }
      if (prev.length >= 14) {
        setErroValidacao("Selecione no máximo 14 datas por votação.");
        return prev;
      }
      return [...prev, dataIso].sort();
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErroValidacao(null);

    if (!titulo.trim()) {
      setErroValidacao("Informe o título da sessão ou votação.");
      return;
    }
    if (datasSelecionadas.length === 0) {
      setErroValidacao("Selecione pelo menos 1 data no calendário.");
      return;
    }
    if (horaInicio >= horaFim) {
      setErroValidacao("O horário de término deve ser maior que o de início.");
      return;
    }

    await onConfirmar({
      titulo: titulo.trim(),
      descricao: descricao.trim() || undefined,
      datas: datasSelecionadas,
      horaInicio,
      horaFim,
      quorumMinimo,
      sincronizarComHome,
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
        aria-labelledby="modal-criar-agenda-titulo"
        className="t20-modal-container"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="t20-modal-header">
          <h2 id="modal-criar-agenda-titulo" className="t20-section-title">
            <CalendarPlus className="w-5 h-5 text-amber-400" />
            Nova Votação de Agenda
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
          {existeVotacaoAberta && (
            <div className="t20-alert-warning">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                Já existe uma votação aberta. Ao criar uma nova, a anterior será
                arquivada como cancelada.
              </span>
            </div>
          )}

          {erroValidacao && (
            <div className="t20-alert-error">
              <span>{erroValidacao}</span>
            </div>
          )}

          <div>
            <label htmlFor="agenda-titulo" className="t20-field-label">
              Título da Sessão / Votação
            </label>
            <input
              id="agenda-titulo"
              type="text"
              maxLength={160}
              required
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ex: Sessão 12 — A Batalha de Yuvalin"
              className="t20-input"
            />
          </div>

          <div>
            <label htmlFor="agenda-descricao" className="t20-field-label">
              Recado do Mestre (opcional)
            </label>
            <input
              id="agenda-descricao"
              type="text"
              maxLength={500}
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Ex: Marquem os horários em que conseguem jogar pelo menos 3h."
              className="t20-input"
            />
          </div>

          {/* Mini-calendário mensal */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="t20-field-label mb-0">
                Datas Candidatas (1 a 14 dias)
              </span>
              <span className="t20-badge-counter">
                {datasSelecionadas.length}/14 selecionada(s)
              </span>
            </div>

            <div className={styles.calendarioContainer}>
              <div className={styles.calendarioNav}>
                <button
                  type="button"
                  onClick={() => avancarMes(-1)}
                  className="t20-btn-ghost t20-btn-sm"
                  aria-label="Mês anterior"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className={styles.calendarioMesTitulo}>{tituloMes}</span>
                <button
                  type="button"
                  onClick={() => avancarMes(1)}
                  className="t20-btn-ghost t20-btn-sm"
                  aria-label="Próximo mês"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className={styles.calendarioSemanaHeader}>
                {DIAS_SEMANA_HEADER.map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </div>

              <div className={styles.calendarioGrid}>
                {celulasMes.map((cel, idx) => {
                  if (!cel.dataIso || cel.dia === null) {
                    return <div key={`vazio-${idx}`} />;
                  }
                  const dataIso = cel.dataIso;
                  const ehPassado = dataIso < hojeBrt;
                  const selecionado = datasSelecionadas.includes(dataIso);
                  const ehHoje = dataIso === hojeBrt;

                  const classesDia = [
                    styles.diaCalendario,
                    ehPassado ? styles.diaPassado : "",
                    selecionado ? styles.diaSelecionado : "",
                    ehHoje && !selecionado ? styles.diaHoje : "",
                  ]
                    .filter(Boolean)
                    .join(" ");

                  return (
                    <button
                      key={dataIso}
                      type="button"
                      disabled={ehPassado}
                      onClick={() => alternarData(dataIso)}
                      className={classesDia}
                      aria-pressed={selecionado}
                    >
                      {cel.dia}
                    </button>
                  );
                })}
              </div>

              {datasSelecionadas.length > 0 && (
                <div className={styles.datasSelecionadasLista}>
                  {datasSelecionadas.map((dataIso) => {
                    const cab = formatarCabecalhoDia(dataIso);
                    return (
                      <button
                        key={dataIso}
                        type="button"
                        onClick={() => alternarData(dataIso)}
                        className={styles.dataPill}
                        title="Remover data"
                      >
                        <span>
                          {cab.diaSemanaCurto} {cab.diaMes}
                        </span>
                        <X className="w-3 h-3" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Faixa de horários + Quórum */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="agenda-hora-inicio" className="t20-field-label">
                Hora Inicial (BRT)
              </label>
              <select
                id="agenda-hora-inicio"
                value={horaInicio}
                onChange={(e) => setHoraInicio(Number(e.target.value))}
                className="t20-field-select"
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {formatarHoraCurta(h)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="agenda-hora-fim" className="t20-field-label">
                Hora Limite (BRT)
              </label>
              <select
                id="agenda-hora-fim"
                value={horaFim}
                onChange={(e) => setHoraFim(Number(e.target.value))}
                className="t20-field-select"
              >
                {Array.from({ length: 24 }, (_, idx) => idx + 1).map((h) => (
                  <option key={h} value={h}>
                    {h === 24 ? "24:00 (Meia-noite)" : formatarHoraCurta(h)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="agenda-quorum" className="t20-field-label">
                Quórum Mínimo
              </label>
              <input
                id="agenda-quorum"
                type="number"
                min={1}
                max={20}
                value={quorumMinimo}
                onChange={(e) =>
                  setQuorumMinimo(
                    Math.max(1, Math.min(20, Number(e.target.value) || 1))
                  )
                }
                className="t20-field-input"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-stone-300 cursor-pointer">
            <input
              type="checkbox"
              checked={sincronizarComHome}
              onChange={(e) => setSincronizarComHome(e.target.checked)}
              className="accent-amber-500"
            />
            <span>
              Atualizar card da Próxima Sessão na Home para &quot;Em Votação&quot;
            </span>
          </label>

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
                  Abrindo Votação...
                </>
              ) : (
                <>
                  <CalendarPlus className="w-4 h-4" />
                  Abrir Votação
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
