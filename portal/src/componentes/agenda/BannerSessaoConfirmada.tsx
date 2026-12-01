"use client";

import React, { useState } from "react";
import { CalendarCheck2, Check, Copy, Plus, RotateCcw } from "lucide-react";
import { AgendamentoSessao, ParticipanteResolvido } from "@/tipos/agenda";
import { gerarTextoAnuncioSessao } from "@/utilitarios/AgendaUtilitarios";
import styles from "./agenda.module.css";

interface BannerSessaoConfirmadaProps {
  agendamento: AgendamentoSessao;
  disponiveisNoHorario: ParticipanteResolvido[];
  ehMestre: boolean;
  processando: boolean;
  onReabrir: () => Promise<void>;
  onAbrirNovaVotacao: () => void;
}

export function BannerSessaoConfirmada({
  agendamento,
  disponiveisNoHorario,
  ehMestre,
  processando,
  onReabrir,
  onAbrirNovaVotacao,
}: BannerSessaoConfirmadaProps) {
  const [copiado, setCopiado] = useState(false);
  const confirmada = agendamento.sessaoConfirmada;

  if (!confirmada) return null;

  const handleCopiarAnuncio = async () => {
    const urlPortal =
      typeof window !== "undefined" ? `${window.location.origin}/agenda` : undefined;
    const texto = gerarTextoAnuncioSessao({
      confirmada,
      disponiveis: disponiveisNoHorario,
      urlPortal,
    });

    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch (erro) {
      console.error("Erro ao copiar anúncio para área de transferência:", erro);
    }
  };

  return (
    <section className={`${styles.bannerConfirmada} t20-card`}>
      <div className="t20-stripe-gold" />

      <div className={styles.bannerGrid}>
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="t20-badge t20-badge-emerald">Sessão Confirmada</span>
            <span className="text-xs font-mono text-stone-400">
              Sincronizada com a Home
            </span>
          </div>

          <h2 className="text-xl sm:text-2xl font-serif font-black text-amber-100">
            {confirmada.tituloFinal}
          </h2>

          <p className={styles.bannerDataDestaque}>
            <CalendarCheck2 className="w-5 h-5 shrink-0" />
            <span>{confirmada.dataFormatada} (BRT)</span>
          </p>

          {disponiveisNoHorario.length > 0 && (
            <p className="text-xs text-stone-300">
              Confirmados ({disponiveisNoHorario.length}):{" "}
              <strong className="text-stone-100">
                {disponiveisNoHorario.map((p) => p.nomeExibicao).join(", ")}
              </strong>
            </p>
          )}
        </div>

        <div className={styles.bannerAcoes}>
          <button
            type="button"
            onClick={handleCopiarAnuncio}
            className="t20-btn-secondary"
          >
            {copiado ? (
              <>
                <Check className="w-4 h-4 text-emerald-400" />
                <span>Anúncio Copiado!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Copiar Anúncio (WhatsApp/Discord)</span>
              </>
            )}
          </button>

          {ehMestre && (
            <>
              <button
                type="button"
                disabled={processando}
                onClick={onReabrir}
                className="t20-btn-ghost t20-btn-sm"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                <span>Reabrir Votação</span>
              </button>

              <button
                type="button"
                disabled={processando}
                onClick={onAbrirNovaVotacao}
                className="t20-btn-primary t20-btn-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nova Votação</span>
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
