import type { Metadata } from "next";
import { AgendaClient } from "@/componentes/agenda/AgendaClient";

export const metadata: Metadata = {
  title: "Agenda da Mesa | Invocação do Herói",
  description:
    "Coordene datas e horários disponíveis dos heróis para a próxima sessão de Tormenta 20.",
};

export default function AgendaPage() {
  return <AgendaClient />;
}
