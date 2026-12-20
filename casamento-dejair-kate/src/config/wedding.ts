/**
 * ============================================================================
 *  CONFIGURAÇÃO CENTRAL DO SITE — Dejair & Kate
 * ============================================================================
 *  Todas as informações do evento ficam aqui. Para alterar textos, data,
 *  endereço, fotos ou presentes, edite SOMENTE este arquivo.
 *
 *  Campos marcados com  `PENDENTE`  não estavam disponíveis no site original
 *  (ou não puderam ser recuperados) e precisam ser preenchidos pelos noivos
 *  antes da publicação. Nenhum dado foi inventado.
 * ============================================================================
 */

export type Gift = {
  id: string;
  name: string;
  /** Valor em reais (R$). */
  price: number;
};

export type Photo = {
  src: string;
  alt: string;
  width: number;
  height: number;
  /** Posição de enquadramento (CSS object-position). */
  focus?: string;
};

export const wedding = {
  couple: {
    first: "Dejair",
    second: "Kate",
    monogram: "D & K",
  },

  /** Tipo de celebração, conforme o convite original. */
  occasion: "Renovação de votos",
  anniversaryYears: 25,

  /**
   * Data e hora oficiais da cerimônia, no fuso de São Paulo (UTC−03:00).
   * A contagem regressiva e o arquivo de agenda usam este valor.
   */
  date: {
    iso: "2027-03-26T15:30:00-03:00",
    timeZone: "America/Sao_Paulo",
    weekday: "Sexta-feira",
    long: "26 de março de 2027",
    short: "26 · 03 · 2027",
    time: "15h30",
  },

  /** Prazo para confirmar presença (fim do dia, horário de São Paulo). */
  rsvpDeadline: {
    iso: "2027-02-10T23:59:59-03:00",
    label: "10/02/2027",
    long: "10 de fevereiro de 2027",
  },

  venue: {
    name: "Estância Lopes",
    street: "Estr. Nossa Sr.a do Pilar, 1867",
    district: "Vital Brasil",
    city: "Mauá",
    state: "SP",
    /** Texto usado na busca do Google Maps / Waze. */
    mapsQuery: "Estância Lopes, Estr. Nossa Sr.a do Pilar, 1867 - Vital Brasil, Mauá - SP",
  },

  /**
   * Local de recepção separado. O site original não informa um local de
   * recepção diferente — deixe `null` enquanto não houver.
   */
  reception: null as null | { name: string; address: string; time?: string },

  /** Textos do convite (preservados do site original). */
  invitation: {
    paragraphs: [
      "Com muita alegria, convidamos você para celebrar conosco a renovação dos nossos votos, em comemoração aos nossos 25 anos de casamento!",
    ],
    rsvpRequest:
      "Pedimos, por gentileza, que confirme sua presença nesta mesma página até o dia 10/02/2027, para que seu nome seja incluído na lista de convidados.",
    entryNotice:
      "Atenção: a confirmação de presença é indispensável para a entrada no local da cerimônia. Não será permitida a entrada de convidados que não estiverem na lista.",
  },

  /**
   * Seção "Nossa história" (texto enviado pelos noivos em 15/12/2026).
   * Quando `paragraphs` fica vazio, a seção some do site.
   */
  story: {
    title: "Tudo se iniciou em uma troca de olhares à beira-mar.",
    paragraphs: [
      "São 32 anos construindo essa linda história, que resultou em uma família linda que Deus formou.",
    ],
    years: 32,
  },

  /** Traje (texto enviado pelos noivos). `null` esconde o bloco. */
  dressCode: {
    name: "Esporte fino",
    note: "Branco é da noiva, o resto capricha na elegância.",
  } as null | { name: string; note: string },

  /**
   * Música do site (vídeo do YouTube escolhido pelos noivos). O botão
   * flutuante toca só quando o convidado pede: navegadores bloqueiam som
   * automático. `null` esconde o botão.
   */
  music: {
    /** Arquivo de áudio próprio em /public/musica (toca nativo, inclusive no iPhone). */
    src: "/musica/stand-by-me.mp3" as string | null,
    /** Plano B enquanto não houver arquivo: vídeo do YouTube. */
    youtubeId: "BVGs1N1gDTk",
    title: "Stand by Me (instrumental, sax)",
  } as null | { src: string | null; youtubeId: string | null; title: string },

  /** Balãozinho ao lado do horário da cerimônia. */
  timeNote: "Sejam pontuais e respeitosos com o horário da cerimônia.",

  /**
   * PENDENTE (opcional) — contato dos noivos para quem não encontrar o
   * convite. Ex.: { label: "WhatsApp da Kate", whatsapp: "5511999999999" }.
   * Quando `null`, o site orienta a falar diretamente com os noivos.
   */
  contact: null as null | { label: string; whatsapp: string },

  photos: {
    /** Foto principal (nova foto enviada pelos noivos). */
    hero: {
      src: "/fotos/dejair-kate-praia-pb.jpg",
      alt: "Dejair e Kate dançando à beira-mar, em fotografia preto e branco",
      width: 1066,
      height: 1600,
      focus: "45% 40%",
    } satisfies Photo,
    /** Seção "O convite": o abraço sorridente, ao lado do texto do convite. */
    invitation: {
      src: "/fotos/dejair-kate-abraco.jpg",
      alt: "Kate abraça Dejair por trás e sorri para a câmera, na praia",
      width: 1066,
      height: 1600,
      focus: "60% 38%",
    } satisfies Photo,
    /** Seção "Nossa história": a família de mãos dadas na praia. */
    family: {
      src: "/fotos/dejair-kate-familia-praia.jpg",
      alt: "Dejair e Kate caminham de mãos dadas com a família pela beira da praia",
      width: 1280,
      height: 853,
      focus: "50% 40%",
    } satisfies Photo,
    /** Seção de confirmação: os dois caminhando de mãos dadas em direção a quem vê. */
    rsvp: {
      src: "/fotos/dejair-kate-caminhando.jpg",
      alt: "Dejair e Kate caminham de mãos dadas pela beira da praia, sorrindo",
      width: 1066,
      height: 1600,
      focus: "50% 45%",
    } satisfies Photo,
    /**
     * Galeria opcional ("Retratos"). Fica oculta enquanto vazia. Para usar,
     * coloque mais fotos em /public/fotos e liste-as aqui — a seção se
     * reorganiza sozinha (1 foto = destaque; 2+ = colagem) e volta ao menu.
     */
    gallery: [] as Photo[],
  },

  gifts: {
    title: "Lista de Presentes",
    /** Frase dos noivos logo abaixo do título. */
    lead: "O nosso maior presente é ter vocês com a gente neste dia, mas se quiserem nos presentear preparamos uma lista com muito carinho",
    intro: "Escolha um presente e pague por Cartão de Crédito ou Pix no app do seu banco.",
    /**
     * Agradecimento mostrado na tela depois do pagamento e enviado por e-mail
     * a quem presenteou (texto dos noivos). Pode usar {nome} e {presente}.
     */
    thanks:
      "Em nome de Kate e Dejair, agradecemos de coração pelo presente e pelo carinho neste momento tão especial. Que Deus os abençoe grandemente! Esperamos vocês nesse grande dia! ❤️",
    /**
     * PENDENTE — dados do Pix dos noivos (não estavam visíveis no site
     * original). Sem a chave, o botão "Presentear" informa que os dados de
     * pagamento ainda serão publicados.
     *
     *  key:          chave Pix (CPF, e-mail, telefone +55..., ou aleatória)
     *  receiverName: nome do titular, como aparece no banco (máx. 25 letras)
     *  city:         cidade do titular (máx. 15 letras)
     */
    pix: {
      key: "3b4169d9-bd5b-4a24-8c44-2557d9ee0490" as string | null,
      receiverName: "KATE DE J M SOUZA" as string | null,
      city: "SANTO ANDRE" as string | null,
    },
    items: [
      { id: "brinde", name: "Brinde à nossa história", price: 40 },
      { id: "sorvete", name: "Sorvete na segunda lua de mel", price: 45 },
      { id: "pregadores", name: "Pregadores novos para o varal", price: 50 },
      { id: "pipoca", name: "Pipoca para a maratona de séries", price: 55 },
      { id: "faxina", name: "Kit reforço para o dia da faxina", price: 60 },
      { id: "cafe-lua-de-mel", name: "Café da manhã na segunda lua de mel", price: 70 },
      { id: "pano-de-prato", name: "Pano de prato com muito amor", price: 75 },
      { id: "taxi", name: "Táxi de volta da festa", price: 80 },
      { id: "agua-de-coco", name: "Água de coco na praia", price: 90 },
      { id: "pizza", name: "Vale pizza para a noite sem louça", price: 100 },
      { id: "flores", name: "Flores para fazer as pazes", price: 120 },
      { id: "cinema", name: "Cinema a dois", price: 130 },
      { id: "controle-remoto", name: "Seguro contra briga pelo controle remoto", price: 150 },
      { id: "toalhas", name: "Kit de toalhas", price: 180 },
      { id: "cesta-cafe", name: "Cesta de café da manhã", price: 200 },
      { id: "travesseiros", name: "Travesseiros sem disputa", price: 220 },
      { id: "panelas", name: "Panelas novas para velhas receitas", price: 250 },
      { id: "liquidificador", name: "Liquidificador", price: 280 },
      { id: "jogo-de-cama", name: "Jogo de cama", price: 300 },
      { id: "jantar", name: "Jantar romântico", price: 350 },
      { id: "faqueiro", name: "Faqueiro para as visitas", price: 380 },
      { id: "cafeteira", name: "Cafeteira para acordar o casal", price: 400 },
      { id: "aparelho-jantar", name: "Aparelho de jantar", price: 450 },
      { id: "passeio", name: "Passeio na segunda lua de mel", price: 500 },
      { id: "spa", name: "Dia de spa para o casal", price: 550 },
      { id: "micro-ondas", name: "Micro-ondas", price: 600 },
      { id: "aspirador", name: "Aspirador de pó", price: 650 },
      { id: "air-fryer", name: "Air fryer da paz", price: 700 },
      { id: "ensaio", name: "Ensaio fotográfico do casal", price: 800 },
      { id: "cadeiras", name: "Cadeiras para a mesa de jantar", price: 900 },
      { id: "hotel", name: "Uma diária de hotel", price: 1000 },
      { id: "mesa", name: "Mesa de jantar", price: 1100 },
      { id: "televisao", name: "Televisão para a sala", price: 1200 },
      { id: "fogao", name: "Fogão novo", price: 1300 },
      { id: "maquina-lavar", name: "Máquina de lavar", price: 1400 },
      { id: "geladeira", name: "Ajuda com a geladeira", price: 1500 },
      { id: "sofa", name: "Sofá para o cochilo de domingo", price: 1600 },
      { id: "colchao", name: "Colchão dos sonhos", price: 1700 },
      { id: "hospedagem", name: "Hospedagem na segunda lua de mel", price: 1800 },
      { id: "passagens", name: "Passagens da segunda lua de mel", price: 2000 },
    ] satisfies Gift[],
  },
} as const;

export const venueFullAddress = `${wedding.venue.street} — ${wedding.venue.district}, ${wedding.venue.city} – ${wedding.venue.state}`;

export const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(wedding.venue.mapsQuery)}`;
export const wazeUrl = `https://waze.com/ul?q=${encodeURIComponent(wedding.venue.mapsQuery)}&navigate=yes`;
export const mapsEmbedUrl = `https://www.google.com/maps?q=${encodeURIComponent(wedding.venue.mapsQuery)}&output=embed`;

export const coupleNames = `${wedding.couple.first} & ${wedding.couple.second}`;
