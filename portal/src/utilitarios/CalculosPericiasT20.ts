import {
  AtributoChaveSigla,
  AtributosT20,
  ItemPericia,
} from "@/tipos/personagem";

export const OPCOES_ATRIBUTOS: AtributoChaveSigla[] = [
  "FOR",
  "DES",
  "CON",
  "INT",
  "SAB",
  "CAR",
];

// Lista canônica das 29 perícias padrão de Tormenta 20
export const PERICIAS_PADRAO_T20: Omit<ItemPericia, "treinada" | "total">[] = [
  { id: "acrobacia", nome: "Acrobacia", atributoChave: "DES" },
  { id: "adestramento", nome: "Adestramento", atributoChave: "CAR" },
  { id: "atletismo", nome: "Atletismo", atributoChave: "FOR" },
  { id: "atuacao", nome: "Atuação", atributoChave: "CAR" },
  { id: "cavalgar", nome: "Cavalgar", atributoChave: "DES" },
  { id: "conhecimento", nome: "Conhecimento", atributoChave: "INT" },
  { id: "cura", nome: "Cura", atributoChave: "SAB" },
  { id: "diplomacia", nome: "Diplomacia", atributoChave: "CAR" },
  { id: "enganacao", nome: "Enganação", atributoChave: "CAR" },
  { id: "fortitude", nome: "Fortitude", atributoChave: "CON" },
  { id: "furtividade", nome: "Furtividade", atributoChave: "DES" },
  { id: "guerra", nome: "Guerra", atributoChave: "INT" },
  { id: "iniciativa", nome: "Iniciativa", atributoChave: "DES" },
  { id: "intimidacao", nome: "Intimidação", atributoChave: "CAR" },
  { id: "intuicao", nome: "Intuição", atributoChave: "SAB" },
  { id: "investigacao", nome: "Investigação", atributoChave: "INT" },
  { id: "jogatina", nome: "Jogatina", atributoChave: "CAR" },
  { id: "ladinagem", nome: "Ladinagem", atributoChave: "DES" },
  { id: "luta", nome: "Luta", atributoChave: "FOR" },
  { id: "misticismo", nome: "Misticismo", atributoChave: "INT" },
  { id: "nobreza", nome: "Nobreza", atributoChave: "INT" },
  { id: "oficio_principal", nome: "Ofício (Geral)", atributoChave: "INT" },
  { id: "percepcao", nome: "Percepção", atributoChave: "SAB" },
  { id: "pilotagem", nome: "Pilotagem", atributoChave: "DES" },
  { id: "pontaria", nome: "Pontaria", atributoChave: "DES" },
  { id: "reflexos", nome: "Reflexos", atributoChave: "DES" },
  { id: "religiao", nome: "Religião", atributoChave: "SAB" },
  { id: "sobrevivencia", nome: "Sobrevivência", atributoChave: "SAB" },
  { id: "vontade", nome: "Vontade", atributoChave: "SAB" },
];

/**
 * Mescla as perícias salvas com a lista canônica do T20 e preserva ofícios customizados.
 */
export function construirListaPericias(
  periciasSalvas: ItemPericia[] = []
): ItemPericia[] {
  const mapaSalvas = new Map(periciasSalvas.map((p) => [p.id, p]));

  const lista = PERICIAS_PADRAO_T20.map((padrao) => {
    const existente = mapaSalvas.get(padrao.id);
    return {
      id: padrao.id,
      nome: padrao.nome,
      atributoChave: existente?.atributoChave || padrao.atributoChave,
      treinada: Boolean(existente?.treinada),
      total: existente?.total ?? 0,
      ehOficioPersonalizado: false,
    };
  });

  periciasSalvas.forEach((p) => {
    if (p.ehOficioPersonalizado) {
      lista.push({
        id: p.id,
        nome: p.nome,
        atributoChave: p.atributoChave || "INT",
        treinada: Boolean(p.treinada),
        total: p.total ?? 0,
        ehOficioPersonalizado: true,
      });
    }
  });

  return lista;
}

/**
 * Retorna o bônus de treino conforme a tabela oficial de Tormenta 20 Jogo do Ano:
 * - Níveis 1 a 6: +2
 * - Níveis 7 a 14: +4
 * - Níveis 15+: +6
 */
export function calcularBonusTreinoT20(
  nivel: number,
  treinada: boolean
): number {
  if (!treinada) return 0;
  if (nivel >= 15) return 6;
  if (nivel >= 7) return 4;
  return 2;
}

/**
 * Obtém o modificador numérico correspondente à sigla do atributo em Tormenta 20.
 */
export function obterValorAtributoT20(
  atributos: Partial<AtributosT20> | undefined,
  sigla: AtributoChaveSigla
): number {
  if (!atributos) return 0;
  const mapa: Record<AtributoChaveSigla, number | undefined> = {
    FOR: atributos.forca,
    DES: atributos.destreza,
    CON: atributos.constituicao,
    INT: atributos.inteligencia,
    SAB: atributos.sabedoria,
    CAR: atributos.carisma,
  };
  return mapa[sigla] ?? 0;
}

/**
 * Calcula o bônus total de uma perícia em Tormenta 20:
 * `floor(nivel / 2) + modificador do atributo + bônus de treino + outros`.
 */
export function calcularTotalPericiaT20(params: {
  nivel: number;
  atributos?: Partial<AtributosT20>;
  atributoChave: AtributoChaveSigla;
  treinada: boolean;
  outros?: number;
}): number {
  const metadeNivel = Math.floor(Math.max(1, params.nivel) / 2);
  const modAtributo = obterValorAtributoT20(
    params.atributos,
    params.atributoChave
  );
  const bonusTreino = calcularBonusTreinoT20(params.nivel, params.treinada);
  return metadeNivel + modAtributo + bonusTreino + (params.outros ?? 0);
}
