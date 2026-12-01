"use client";

import React, { useState } from "react";
import { Eye, History, Trash2 } from "lucide-react";
import { AgendamentoSessao } from "@/tipos/agenda";
import styles from "./agenda.module.css";

interface HistoricoAgendamentosProps {
  agendamentos: AgendamentoSessao[];
  agendamentoSelecionadoId: string | null;
  ehMestre: boolean;
  onSelecionar: (agendamentoId: string) => void;
  onExcluir: (agendamentoId: string) => Promise<void>;
}

export function HistoricoAgendamentos({
  agendamentos,
  agendamentoSelecionadoId,
  ehMestre,
  onSelecionar,
  onExcluir,
}: HistoricoAgendamentosProps) {
  const [confirmandoExclusaoId, setConfirmandoExclusaoId] = useState<string | null>(
    null
  );
  const [excluindoId, setExcluindoId] = useState<string | null>(null);

  if (agendamentos.length === 0) return null;

  const handleConfirmarExclusao = async (id: string) => {
    try {
      setExcluindoId(id);
      await onExcluir(id);
      setConfirmandoExclusaoId(null);
    } finally {
      setExcluindoId(null);
    }
  };

  return (
    <section className={`${styles.historicoCard} t20-card`}>
      <div className="t20-section-header">
        <h2 className="t20-section-title">
          <History className="w-5 h-5 text-amber-400" />
          Histórico de Votações
        </h2>
        <span className="t20-badge-counter">{agendamentos.length}</span>
      </div>

      <div className={styles.historicoLista}>
        {agendamentos.map((item) => {
          const selecionado = item.id === agendamentoSelecionadoId;
          const badgeClasse =
            item.status === "confirmada"
              ? "t20-badge-emerald"
              : item.status === "aberta"
              ? "t20-badge-amber"
              : "t20-badge-stone";
          const statusTexto =
            item.status === "confirmada"
              ? "Confirmada"
              : item.status === "aberta"
              ? "Em Votação"
              : "Cancelada";

          return (
            <div
              key={item.id}
              className={`${styles.historicoItem} ${
                selecionado ? styles.historicoItemSelecionado : ""
              }`}
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-serif font-bold text-stone-100 truncate">
                    {item.titulo}
                  </h3>
                  <span className={`t20-badge ${badgeClasse}`}>
                    {statusTexto}
                  </span>
                </div>

                <p className="text-xs text-stone-400">
                  {item.sessaoConfirmada
                    ? item.sessaoConfirmada.dataFormatada
                    : `${item.datas.length} dia(s) avaliado(s) • Quórum ${item.quorumMinimo}`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onSelecionar(item.id)}
                  className={
                    selecionado
                      ? "t20-btn-secondary"
                      : "t20-btn-ghost t20-btn-sm"
                  }
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{selecionado ? "Visualizando" : "Inspecionar"}</span>
                </button>

                {ehMestre && item.status !== "aberta" && (
                  <>
                    {confirmandoExclusaoId === item.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={excluindoId === item.id}
                          onClick={() => handleConfirmarExclusao(item.id)}
                          className="t20-btn-danger"
                        >
                          Confirmar Exclusão
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmandoExclusaoId(null)}
                          className="t20-btn-cancel"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmandoExclusaoId(item.id)}
                        className="t20-btn-ghost t20-btn-sm"
                        aria-label={`Excluir votação ${item.titulo}`}
                      >
                        <Trash2 className="w-3.5 h-3.5 text-red-400" />
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
