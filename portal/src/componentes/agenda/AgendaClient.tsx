"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Gavel,
  Loader2,
  LogIn,
  RotateCcw,
  Save,
  Trash2,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/contextos/AuthContext";
import {
  AgendamentoSessao,
  ModoArrasteSlot,
  ResumoSlot,
  SlotId,
  VotoAgendamento,
} from "@/tipos/agenda";
import { PersonagemRPG } from "@/tipos/personagem";
import { listarPersonagens } from "@/servicos/personagensService";
import {
  assinarAgendamentos,
  assinarVotosAgendamento,
  cancelarAgendamento,
  confirmarAgendamento,
  criarAgendamento,
  excluirAgendamento,
  reabrirAgendamento,
  salvarVotoUsuario,
} from "@/servicos/agendaService";
import {
  aplicarAlteracaoSlot,
  calcularMapaHeatmap,
  compararConjuntosSlots,
  gerarChaveSlot,
  gerarHorasDaGrade,
  gerarTextoAnuncioVotacao,
  obterMelhoresHorarios,
  resolverParticipantes,
} from "@/utilitarios/AgendaUtilitarios";
import { GradeDisponibilidade } from "./GradeDisponibilidade";
import { PainelDetalhesHorario } from "./PainelDetalhesHorario";
import { BannerSessaoConfirmada } from "./BannerSessaoConfirmada";
import { HistoricoAgendamentos } from "./HistoricoAgendamentos";
import { ModalCriarAgendamento } from "./ModalCriarAgendamento";
import { ModalBaterMartelo } from "./ModalBaterMartelo";
import styles from "./agenda.module.css";

export function AgendaClient() {
  const { usuario, dadosPerfil, ehMestre, carregando: carregandoAuth } = useAuth();

  const [agendamentos, setAgendamentos] = useState<AgendamentoSessao[]>([]);
  const [carregandoAgenda, setCarregandoAgenda] = useState(true);
  const [personagens, setPersonagens] = useState<PersonagemRPG[]>([]);
  const [votos, setVotos] = useState<VotoAgendamento[]>([]);

  const [agendamentoSelecionadoId, setAgendamentoSelecionadoId] = useState<
    string | null
  >(null);
  const [slotFocado, setSlotFocado] = useState<SlotId | null>(null);
  const [slotTravado, setSlotTravado] = useState(false);

  const [meusSlotsSalvos, setMeusSlotsSalvos] = useState<SlotId[]>([]);
  const [meusSlotsRascunho, setMeusSlotsRascunho] = useState<SlotId[]>([]);
  const [idAgendaSincronizada, setIdAgendaSincronizada] = useState<
    string | null
  >(null);

  const [modalCriarAberto, setModalCriarAberto] = useState(false);
  const [modalMarteloAberto, setModalMarteloAberto] = useState(false);
  const [slotMartelo, setSlotMartelo] = useState<{
    dataIso: string;
    hora: number;
  } | null>(null);

  const [salvandoVoto, setSalvandoVoto] = useState(false);
  const [processandoMestre, setProcessandoMestre] = useState(false);
  const [conviteCopiado, setConviteCopiado] = useState(false);
  const [mensagemSucesso, setMensagemSucesso] = useState<string | null>(null);
  const [mensagemErro, setMensagemErro] = useState<string | null>(null);

  // Carrega personagens públicos uma vez para enriquecer avatares e nomes dos heróis
  useEffect(() => {
    let ativo = true;
    listarPersonagens()
      .then((lista) => {
        if (ativo) setPersonagens(lista);
      })
      .catch((erro) => {
        console.error("Erro ao carregar personagens para a agenda:", erro);
      });
    return () => {
      ativo = false;
    };
  }, []);

  // Assinatura em tempo real dos agendamentos
  useEffect(() => {
    const cancelar = assinarAgendamentos(
      (lista) => {
        setAgendamentos(lista);
        setCarregandoAgenda(false);
      },
      (erro) => {
        console.error("Erro ao assinar agendamentos:", erro);
        setMensagemErro("Não foi possível carregar a agenda da mesa.");
        setCarregandoAgenda(false);
      }
    );
    return () => cancelar();
  }, []);

  const votacaoAberta = useMemo(
    () => agendamentos.find((a) => a.status === "aberta") ?? null,
    [agendamentos]
  );

  const agendamentoPrincipal = useMemo(() => {
    if (votacaoAberta) return votacaoAberta;
    return agendamentos.find((a) => a.status === "confirmada") ?? agendamentos[0] ?? null;
  }, [agendamentos, votacaoAberta]);

  const agendamentoExibido = useMemo(() => {
    if (agendamentoSelecionadoId) {
      const encontrado = agendamentos.find(
        (a) => a.id === agendamentoSelecionadoId
      );
      if (encontrado) return encontrado;
    }
    return agendamentoPrincipal;
  }, [agendamentos, agendamentoSelecionadoId, agendamentoPrincipal]);

  // Assinatura em tempo real dos votos da votação exibida
  useEffect(() => {
    if (!agendamentoExibido) {
      setVotos([]);
      return;
    }

    const cancelar = assinarVotosAgendamento(
      agendamentoExibido.id,
      (listaVotos) => {
        setVotos(listaVotos);
      },
      (erro) => {
        console.error("Erro ao assinar votos da agenda:", erro);
      }
    );

    return () => cancelar();
  }, [agendamentoExibido?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const temAlteracoesPendentes = useMemo(
    () => !compararConjuntosSlots(meusSlotsSalvos, meusSlotsRascunho),
    [meusSlotsSalvos, meusSlotsRascunho]
  );

  // Sincroniza rascunho pessoal ao trocar de agendamento ou quando chega voto inicial
  useEffect(() => {
    if (!agendamentoExibido || !usuario) {
      setMeusSlotsSalvos([]);
      setMeusSlotsRascunho([]);
      setIdAgendaSincronizada(agendamentoExibido?.id ?? null);
      return;
    }

    const votoAtual = votos.find((v) => v.uid === usuario.uid);
    const slotsDoBanco = votoAtual?.slots ?? [];

    const trocouDeAgenda = idAgendaSincronizada !== agendamentoExibido.id;
    setMeusSlotsSalvos(slotsDoBanco);

    if (trocouDeAgenda || !temAlteracoesPendentes) {
      setMeusSlotsRascunho(slotsDoBanco);
      setIdAgendaSincronizada(agendamentoExibido.id);
    }
  }, [
    agendamentoExibido,
    usuario,
    votos,
    idAgendaSincronizada,
    temAlteracoesPendentes,
  ]);

  // Reseta slot focado ao trocar de agendamento
  useEffect(() => {
    if (!agendamentoExibido) {
      setSlotFocado(null);
      setSlotTravado(false);
      return;
    }
    setSlotTravado(false);
    if (agendamentoExibido.sessaoConfirmada) {
      setSlotFocado(
        gerarChaveSlot(
          agendamentoExibido.sessaoConfirmada.dataIso,
          agendamentoExibido.sessaoConfirmada.horaInicio
        )
      );
    } else if (agendamentoExibido.datas[0]) {
      setSlotFocado(
        gerarChaveSlot(agendamentoExibido.datas[0], agendamentoExibido.horaInicio)
      );
    }
  }, [agendamentoExibido?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const mapaHeatmap = useMemo(() => {
    if (!agendamentoExibido) return {};
    return calcularMapaHeatmap(agendamentoExibido, votos, personagens);
  }, [agendamentoExibido, votos, personagens]);

  const melhoresHorarios = useMemo(() => {
    if (!agendamentoExibido) return [];
    return obterMelhoresHorarios(agendamentoExibido, mapaHeatmap, 5);
  }, [agendamentoExibido, mapaHeatmap]);

  const todosVotantes = useMemo(() => {
    const mapa = resolverParticipantes(votos, personagens);
    return Object.values(mapa).sort((a, b) => {
      if (a.ehMestre !== b.ehMestre) return a.ehMestre ? -1 : 1;
      return a.nomeExibicao.localeCompare(b.nomeExibicao, "pt-BR", {
        sensitivity: "base",
      });
    });
  }, [votos, personagens]);

  const personagemVinculado = useMemo(() => {
    if (!usuario && !dadosPerfil) return null;
    return (
      personagens.find(
        (p) =>
          (dadosPerfil?.personagemId && p.id === dadosPerfil.personagemId) ||
          (usuario && p.donoUid === usuario.uid)
      ) ?? null
    );
  }, [personagens, dadosPerfil, usuario]);

  const podeVotar = Boolean(
    usuario && dadosPerfil && agendamentoExibido?.status === "aberta"
  );

  const resumoSlotFocado = slotFocado ? mapaHeatmap[slotFocado] ?? null : null;

  const disponiveisConfirmada = useMemo(() => {
    if (!agendamentoExibido?.sessaoConfirmada) return [];
    const slotId = gerarChaveSlot(
      agendamentoExibido.sessaoConfirmada.dataIso,
      agendamentoExibido.sessaoConfirmada.horaInicio
    );
    return mapaHeatmap[slotId]?.disponiveis ?? [];
  }, [agendamentoExibido, mapaHeatmap]);

  const handleFocarSlot = (slotId: SlotId, travar: boolean = false) => {
    if (travar) {
      setSlotFocado(slotId);
      setSlotTravado(true);
      return;
    }
    if (!slotTravado) {
      setSlotFocado(slotId);
    }
  };

  const handleAplicarSlot = (slotId: SlotId, modo: ModoArrasteSlot) => {
    setMensagemSucesso(null);
    setMensagemErro(null);
    setMeusSlotsRascunho((prev) => aplicarAlteracaoSlot(prev, slotId, modo));
  };

  const handleMarcarTodos = () => {
    if (!agendamentoExibido) return;
    const horas = gerarHorasDaGrade(
      agendamentoExibido.horaInicio,
      agendamentoExibido.horaFim
    );
    const todos: SlotId[] = [];
    for (const d of agendamentoExibido.datas) {
      for (const h of horas) {
        todos.push(gerarChaveSlot(d, h));
      }
    }
    setMeusSlotsRascunho(todos);
  };

  const handleLimparTodos = () => {
    setMeusSlotsRascunho([]);
  };

  const handleSalvarVoto = async () => {
    if (!agendamentoExibido || !dadosPerfil) return;
    setSalvandoVoto(true);
    setMensagemSucesso(null);
    setMensagemErro(null);

    try {
      await salvarVotoUsuario({
        agendamentoId: agendamentoExibido.id,
        usuarioPerfil: dadosPerfil,
        personagemVinculado,
        ehMestre,
        slots: meusSlotsRascunho,
      });
      setMeusSlotsSalvos([...meusSlotsRascunho]);
      setMensagemSucesso("Sua disponibilidade foi registrada na tabela da mesa!");
    } catch (erro) {
      console.error("Erro ao salvar voto:", erro);
      setMensagemErro(
        "Não foi possível salvar sua disponibilidade. Tente novamente."
      );
    } finally {
      setSalvandoVoto(false);
    }
  };

  const handleCriarAgendamento = async (dados: {
    titulo: string;
    descricao?: string;
    datas: string[];
    horaInicio: number;
    horaFim: number;
    quorumMinimo: number;
    sincronizarComHome: boolean;
  }) => {
    if (!dadosPerfil) return;
    setProcessandoMestre(true);
    setMensagemSucesso(null);
    setMensagemErro(null);

    try {
      const novoId = await criarAgendamento({
        ...dados,
        criador: dadosPerfil,
        agendamentoAbertoAnteriorId: votacaoAberta?.id ?? null,
      });
      setAgendamentoSelecionadoId(novoId);
      setModalCriarAberto(false);
      setMensagemSucesso("Nova votação de agenda aberta para os aventureiros!");
    } catch (erro) {
      console.error("Erro ao criar agendamento:", erro);
      setMensagemErro("Falha ao criar votação de agenda.");
    } finally {
      setProcessandoMestre(false);
    }
  };

  const handleAbrirMartelo = (slot?: ResumoSlot) => {
    if (slot) {
      setSlotMartelo({ dataIso: slot.dataIso, hora: slot.hora });
    } else if (melhoresHorarios[0]) {
      setSlotMartelo({
        dataIso: melhoresHorarios[0].dataIso,
        hora: melhoresHorarios[0].horaInicio,
      });
    } else {
      setSlotMartelo(null);
    }
    setModalMarteloAberto(true);
  };

  const handleConfirmarSessao = async (dados: {
    dataIso: string;
    horaInicio: number;
    horaFim: number;
    tituloFinal: string;
  }) => {
    if (!agendamentoExibido || !usuario) return;
    setProcessandoMestre(true);
    setMensagemSucesso(null);
    setMensagemErro(null);

    try {
      await confirmarAgendamento({
        agendamentoId: agendamentoExibido.id,
        ...dados,
        mestreUid: usuario.uid,
      });
      setModalMarteloAberto(false);
      setMensagemSucesso(
        "Martelo batido! Sessão confirmada e atualizada na Home do portal."
      );
    } catch (erro) {
      console.error("Erro ao confirmar sessão:", erro);
      setMensagemErro("Não foi possível confirmar a sessão.");
    } finally {
      setProcessandoMestre(false);
    }
  };

  const handleReabrir = async () => {
    if (!agendamentoExibido) return;
    setProcessandoMestre(true);
    setMensagemSucesso(null);
    setMensagemErro(null);

    try {
      await reabrirAgendamento({
        agendamentoId: agendamentoExibido.id,
        titulo: agendamentoExibido.titulo,
        sincronizarComHome: true,
        agendamentoAbertoAtualId: votacaoAberta?.id ?? null,
      });
      setMensagemSucesso("Votação reaberta e Home marcada como Em Votação.");
    } catch (erro) {
      console.error("Erro ao reabrir votação:", erro);
      setMensagemErro("Não foi possível reabrir a votação.");
    } finally {
      setProcessandoMestre(false);
    }
  };

  const handleCancelarVotacao = async () => {
    if (!agendamentoExibido) return;
    setProcessandoMestre(true);
    setMensagemSucesso(null);
    setMensagemErro(null);

    try {
      await cancelarAgendamento(agendamentoExibido.id);
      setMensagemSucesso("Votação encerrada como cancelada.");
    } catch (erro) {
      console.error("Erro ao cancelar votação:", erro);
      setMensagemErro("Não foi possível cancelar a votação.");
    } finally {
      setProcessandoMestre(false);
    }
  };

  const handleExcluirAgendamento = async (id: string) => {
    setMensagemSucesso(null);
    setMensagemErro(null);

    try {
      await excluirAgendamento(id);
      if (agendamentoSelecionadoId === id) {
        setAgendamentoSelecionadoId(null);
      }
      setMensagemSucesso("Registro de votação removido do histórico.");
    } catch (erro) {
      console.error("Erro ao excluir agendamento:", erro);
      setMensagemErro("Não foi possível excluir o registro da agenda.");
    }
  };

  const handleCopiarConviteVotacao = async () => {
    if (!agendamentoExibido) return;
    const urlPortal =
      typeof window !== "undefined" ? `${window.location.origin}/agenda` : undefined;
    const texto = gerarTextoAnuncioVotacao({
      agendamento: agendamentoExibido,
      urlPortal,
    });

    try {
      await navigator.clipboard.writeText(texto);
      setConviteCopiado(true);
      setTimeout(() => setConviteCopiado(false), 2500);
    } catch (erro) {
      console.error("Erro ao copiar convite da votação:", erro);
      setMensagemErro("Não foi possível copiar o texto para a área de transferência.");
    }
  };

  const historico = useMemo(() => {
    if (!agendamentoExibido) return agendamentos;
    return agendamentos.filter((a) => a.id !== agendamentoExibido.id);
  }, [agendamentos, agendamentoExibido]);

  const nomeExibicaoPessoal =
    personagemVinculado?.nome || dadosPerfil?.nome || "Aventureiro";
  const avatarPessoal =
    personagemVinculado?.avatarUrl || dadosPerfil?.fotoUrl || null;

  return (
    <main className={styles.agendaMain}>
      <div aria-hidden="true" className="t20-glow-ruby" />
      <div aria-hidden="true" className="t20-glow-amber" />

      <div className={styles.agendaContainer}>
        {/* Cabeçalho da Página */}
        <div className="t20-page-header">
          <div>
            <div className={styles.agendaHeaderTitleRow}>
              <Calendar className="w-8 h-8 text-amber-500 drop-shadow-[0_0_12px_rgba(245,158,11,0.4)]" />
              <h1 className={styles.agendaHeaderTitle}>Agenda da Mesa</h1>
            </div>
            <p className={styles.agendaHeaderSubtitle}>
              Marque os horários em que seu herói pode jogar (Horário de Brasília — BRT).
            </p>
          </div>

          <div className={styles.agendaHeaderActions}>
            {agendamentoPrincipal &&
              agendamentoExibido &&
              agendamentoExibido.id !== agendamentoPrincipal.id && (
                <button
                  type="button"
                  onClick={() => setAgendamentoSelecionadoId(null)}
                  className="t20-btn-secondary"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Voltar à Votação Atual
                </button>
              )}

            {ehMestre && (
              <button
                type="button"
                onClick={() => setModalCriarAberto(true)}
                className="t20-btn-primary t20-btn-sm"
              >
                <CalendarPlus className="w-4 h-4" />
                Nova Votação
              </button>
            )}

            <Link href="/" className="t20-btn-ghost t20-btn-sm">
              <ArrowLeft className="w-4 h-4 text-amber-400" />
              Voltar ao Hub
            </Link>
          </div>
        </div>

        {/* Feedbacks */}
        {mensagemSucesso && (
          <div className="t20-alert-success">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{mensagemSucesso}</span>
          </div>
        )}

        {mensagemErro && (
          <div className="t20-alert-error">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{mensagemErro}</span>
          </div>
        )}

        {/* Loading Inicial */}
        {carregandoAgenda || carregandoAuth ? (
          <div className="t20-loading-box">
            <Loader2 className="w-10 h-10 animate-spin text-amber-500 mb-3" />
            <p className="text-sm font-serif text-stone-400 uppercase tracking-wider">
              Consultando os Tomos da Agenda...
            </p>
          </div>
        ) : !agendamentoExibido ? (
          <div className="t20-empty-state max-w-xl mx-auto">
            <Calendar className="w-12 h-12 text-stone-600 mx-auto mb-3" />
            <h2 className="font-serif font-bold text-stone-200 mb-1">
              Nenhuma votação de sessão aberta
            </h2>
            <p className="text-xs text-stone-400 mb-4">
              {ehMestre
                ? "Crie a primeira enquete de datas e horários para o grupo marcar disponibilidade."
                : "O Mestre ainda não abriu uma votação para a próxima sessão."}
            </p>
            {ehMestre && (
              <button
                type="button"
                onClick={() => setModalCriarAberto(true)}
                className="t20-btn-primary t20-btn-sm"
              >
                <CalendarPlus className="w-4 h-4" />
                Criar Primeira Votação
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-6 animate-fade-in">
            {/* Banner de Sessão Confirmada */}
            {agendamentoExibido.status === "confirmada" && (
              <BannerSessaoConfirmada
                agendamento={agendamentoExibido}
                disponiveisNoHorario={disponiveisConfirmada}
                ehMestre={ehMestre}
                processando={processandoMestre}
                onReabrir={handleReabrir}
                onAbrirNovaVotacao={() => setModalCriarAberto(true)}
              />
            )}

            {/* Card de Resumo & Controles de Votação */}
            <section className={`${styles.votacaoCard} t20-card`}>
              <div className="t20-stripe" />

              <div className={styles.votacaoTopo}>
                <div>
                  <h2 className={styles.votacaoTitulo}>
                    {agendamentoExibido.titulo}
                  </h2>
                  {agendamentoExibido.descricao && (
                    <p className={styles.votacaoDescricao}>
                      {agendamentoExibido.descricao}
                    </p>
                  )}
                  <div className={styles.votacaoBadges}>
                    <span
                      className={`t20-badge ${
                        agendamentoExibido.status === "aberta"
                          ? "t20-badge-amber"
                          : agendamentoExibido.status === "confirmada"
                          ? "t20-badge-emerald"
                          : "t20-badge-stone"
                      }`}
                    >
                      {agendamentoExibido.status === "aberta"
                        ? "Em Votação"
                        : agendamentoExibido.status === "confirmada"
                        ? "Confirmada"
                        : "Cancelada"}
                    </span>
                    <span className="t20-badge t20-badge-stone">
                      Quórum: {agendamentoExibido.quorumMinimo} aventureiros
                    </span>
                    <span className="t20-badge-counter">
                      {todosVotantes.length} responderam
                    </span>
                  </div>
                </div>

                {agendamentoExibido.status === "aberta" && (
                  <div className={styles.votacaoAcoesMestre}>
                    <button
                      type="button"
                      onClick={handleCopiarConviteVotacao}
                      className="t20-btn-secondary"
                    >
                      {conviteCopiado ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Convite Copiado!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copiar Convite (WhatsApp/Discord)</span>
                        </>
                      )}
                    </button>

                    {ehMestre && (
                      <>
                        <button
                          type="button"
                          disabled={processandoMestre}
                          onClick={() => handleAbrirMartelo()}
                          className="t20-btn-primary t20-btn-sm"
                        >
                          <Gavel className="w-4 h-4" />
                          Bater o Martelo
                        </button>
                        <button
                          type="button"
                          disabled={processandoMestre}
                          onClick={handleCancelarVotacao}
                          className="t20-btn-danger"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Cancelar Votação
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Barra do Jogador Autenticado */}
              {agendamentoExibido.status === "aberta" && (
                <>
                  {usuario && dadosPerfil ? (
                    <div className={styles.barraJogador}>
                      <div className={styles.identidadeGrupo}>
                        {avatarPessoal ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={avatarPessoal}
                            alt={nomeExibicaoPessoal}
                            className={styles.identidadeAvatar}
                          />
                        ) : (
                          <div className={styles.identidadeAvatarFallback}>
                            {nomeExibicaoPessoal[0]?.toUpperCase() || "?"}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className={styles.identidadeNome}>
                            Votando como {nomeExibicaoPessoal}
                            {ehMestre && (
                              <span className="t20-badge t20-badge-amber ml-2">
                                <Crown className="w-2.5 h-2.5" />
                                Mestre
                              </span>
                            )}
                          </p>
                          <p className={styles.identidadeDica}>
                            {meusSlotsRascunho.length} horário(s) marcado(s)
                            {temAlteracoesPendentes
                              ? " • Alterações não salvas"
                              : " • Sincronizado"}
                          </p>
                        </div>
                      </div>

                      <div className={styles.controlesVoto}>
                        <button
                          type="button"
                          onClick={handleMarcarTodos}
                          className="t20-btn-ghost t20-btn-sm"
                        >
                          Marcar Todos
                        </button>
                        <button
                          type="button"
                          onClick={handleLimparTodos}
                          className="t20-btn-ghost t20-btn-sm"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Limpar
                        </button>
                        {temAlteracoesPendentes && (
                          <button
                            type="button"
                            onClick={() =>
                              setMeusSlotsRascunho([...meusSlotsSalvos])
                            }
                            className="t20-btn-cancel"
                          >
                            Descartar
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={!temAlteracoesPendentes || salvandoVoto}
                          onClick={handleSalvarVoto}
                          className="t20-btn-primary t20-btn-sm"
                        >
                          {salvandoVoto ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              Salvando...
                            </>
                          ) : (
                            <>
                              <Save className="w-3.5 h-3.5" />
                              Salvar Disponibilidade
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="t20-alert-warning justify-between flex-wrap">
                      <span>
                        Entre com sua conta Google para marcar os horários do seu
                        herói na grade.
                      </span>
                      <Link href="/login" className="t20-btn-secondary">
                        <LogIn className="w-3.5 h-3.5" />
                        Entrar para Votar
                      </Link>
                    </div>
                  )}
                </>
              )}
            </section>

            {/* Grade When2Meet + Painel Lateral */}
            <div className={styles.agendaGridLayout}>
              <GradeDisponibilidade
                agendamento={agendamentoExibido}
                mapaHeatmap={mapaHeatmap}
                meusSlots={meusSlotsRascunho}
                podeVotar={podeVotar}
                slotFocado={slotFocado}
                onFocarSlot={handleFocarSlot}
                onAplicarSlot={handleAplicarSlot}
              />

              <PainelDetalhesHorario
                agendamento={agendamentoExibido}
                resumoSlotFocado={resumoSlotFocado}
                melhoresHorarios={melhoresHorarios}
                todosVotantes={todosVotantes}
                ehMestre={ehMestre}
                onSelecionarSugestao={(id) => handleFocarSlot(id, true)}
                onAbrirMarteloNoSlot={handleAbrirMartelo}
              />
            </div>
          </div>
        )}

        {/* Histórico de Votações */}
        <HistoricoAgendamentos
          agendamentos={historico}
          agendamentoSelecionadoId={agendamentoExibido?.id ?? null}
          ehMestre={ehMestre}
          onSelecionar={(id) => setAgendamentoSelecionadoId(id)}
          onExcluir={handleExcluirAgendamento}
        />
      </div>

      {/* Modais do Mestre */}
      <ModalCriarAgendamento
        aberto={modalCriarAberto}
        existeVotacaoAberta={Boolean(votacaoAberta)}
        salvando={processandoMestre}
        onFechar={() => setModalCriarAberto(false)}
        onConfirmar={handleCriarAgendamento}
      />

      {agendamentoExibido && (
        <ModalBaterMartelo
          aberto={modalMarteloAberto}
          agendamento={agendamentoExibido}
          mapaHeatmap={mapaHeatmap}
          dataInicial={slotMartelo?.dataIso}
          horaInicial={slotMartelo?.hora}
          salvando={processandoMestre}
          onFechar={() => setModalMarteloAberto(false)}
          onConfirmar={handleConfirmarSessao}
        />
      )}
    </main>
  );
}
