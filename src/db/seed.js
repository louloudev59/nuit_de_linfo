export const INITIAL_ROOMS = [
  {
    slug: 'sciences-medecine',
    name: 'Sciences et médecine',
    subtitle: 'Du génome reprogrammé à la régénération cellulaire',
    description:
      'Cette aile explore les révolutions biologiques et médicales entre 2006 et 2046 : thérapies géniques, ARN messager et médecine régénérative.',
    accent_color: '#38bdf8',
    display_order: 1
  },
  {
    slug: 'informatique-ia',
    name: 'Informatique et intelligence artificielle',
    subtitle: 'Des architectures neuronales aux mémoires quantiques',
    description:
      'Plongez dans l’évolution du calcul et des intelligences artificielles, des modèles Transformers jusqu’au stockage holographique pérenne.',
    accent_color: '#a78bfa',
    display_order: 2
  },
  {
    slug: 'transports-espace',
    name: 'Transports et exploration spatiale',
    subtitle: 'S’affranchir de la gravité terrestre avec sobriété',
    description:
      'Des premiers lanceurs réutilisables aux ascenseurs orbitaux et voiliers photoniques ouvrant la voie aux étoiles.',
    accent_color: '#fbbf24',
    display_order: 3
  },
  {
    slug: 'energie-environnement',
    name: 'Énergie et environnement',
    subtitle: 'Produire proprement et régénérer les écosystèmes',
    description:
      'Innovations solaires, fusion nucléaire contrôlée et bio-ingénierie marine destinées à préserver l’habitabilité de la Terre.',
    accent_color: '#34d399',
    display_order: 4
  },
  {
    slug: 'communication-societe',
    name: 'Communication et société',
    subtitle: 'Relier les cultures et renforcer la confiance collective',
    description:
      'Registres vérifiables, traduction universelle et décodage inter-espèces pour tisser de nouveaux liens entre vivants.',
    accent_color: '#f472b6',
    display_order: 5
  },
  {
    slug: 'robotique-futur',
    name: 'Robotique et technologies du futur',
    subtitle: 'Assistants biomécaniques et boucliers planétaires',
    description:
      'De la rééducation humaine par exosquelettes aux essaims pollinisateurs et infrastructures orbitales protectrices.',
    accent_color: '#60a5fa',
    display_order: 6
  }
];

export const INITIAL_INVENTIONS = [
  {
    slug: 'cellules-souches-ips-2006',
    name: 'Cellules souches iPS',
    year: 2006,
    category_slug: 'sciences-medecine',
    summary: 'Reprogrammation de cellules adultes en cellules pluripotentes capables de régénérer tout tissu.',
    description:
      'En 2006, Shinya Yamanaka démontre qu’il suffit de quatre facteurs génétiques pour ramener une cellule adulte différenciée à un état pluripotent embryonnaire, ouvrant la médecine régénérative personnalisée sans enjeux éthiques embryonnaires.',
    inventor: 'Shinya Yamanaka (Université de Kyoto)',
    svg_motif: 'helix',
    alt_text: 'Double hélice schématique symbolisant la reprogrammation cellulaire iPS de 2006',
    impact: 'Révolution des greffes autologues, modélisation de maladies rares et recul des rejets immunitaires.',
    status: 'real',
    importance: 5,
    power: 78,
    innovation: 94,
    eco_impact: 72,
    rarity: 'Légendaire'
  },
  {
    slug: 'crispr-cas9-2012',
    name: 'Édition génomique CRISPR-Cas9',
    year: 2012,
    category_slug: 'sciences-medecine',
    summary: 'Ciseaux moléculaires programmables permettant de corriger avec précision des séquences d’ADN.',
    description:
      'Inspiré du système immunitaire bactérien, CRISPR-Cas9 transforme la biologie en permettant d’éditer le génome avec un ARN guide simple, rapide et peu coûteux.',
    inventor: 'Jennifer Doudna & Emmanuelle Charpentier',
    svg_motif: 'helix',
    alt_text: 'Brin d’ADN ciblé par les ciseaux moléculaires CRISPR-Cas9',
    impact: 'Premières thérapies curatives contre la drépanocytose et avancées agronomiques durables.',
    status: 'real',
    importance: 5,
    power: 88,
    innovation: 96,
    eco_impact: 76,
    rarity: 'Légendaire'
  },
  {
    slug: 'vaccins-arnm-2020',
    name: 'Vaccins à ARN messager',
    year: 2020,
    category_slug: 'sciences-medecine',
    summary: 'Instruction génétique transitoire délivrée en nanoparticules lipidiques pour armer le système immunitaire.',
    description:
      'Aboutissement de décennies de recherche sur la modification des nucléosides par Katalin Karikó et Drew Weissman, les vaccins à ARNm ont permis une réponse vaccinale en un temps record.',
    inventor: 'Katalin Karikó & Drew Weissman',
    svg_motif: 'helix',
    alt_text: 'Schéma d’ARN messager encapsulé pour immunisation rapide',
    impact: 'Millions de vies sauvées et essor d’immunothérapies ciblées contre certains cancers.',
    status: 'real',
    importance: 5,
    power: 84,
    innovation: 90,
    eco_impact: 70,
    rarity: 'Épique'
  },
  {
    slug: 'bio-imprimante-in-vivo-2034',
    name: 'Bio-imprimante tissulaire in vivo',
    year: 2034,
    category_slug: 'sciences-medecine',
    summary: 'Impression cellulaire guidée par ultrasons réparant des lésions organiques sans chirurgie lourde.',
    description:
      'Archive prospective 2034 : des bio-encres autologues activées par faisceaux acoustiques focalisés reconstituent des valves cardiaques et tissus hépatiques directement à l’intérieur du corps.',
    inventor: 'Consortium BioSynthèse Europe (Fictif)',
    svg_motif: 'helix',
    alt_text: 'Faisceaux acoustiques construisant un tissu cellulaire en 2034',
    impact: 'Suppression quasi totale des listes d’attente de greffes d’organes.',
    status: 'fictional',
    importance: 4,
    power: 82,
    innovation: 89,
    eco_impact: 79,
    rarity: 'Épique'
  },
  {
    slug: 'neuro-synthetiseur-memoriel-2043',
    name: 'Neuro-synthétiseur mémoriel',
    year: 2043,
    category_slug: 'sciences-medecine',
    summary: 'Stabilisateur synaptique non invasif restaurant les souvenirs altérés par les maladies neurodégénératives.',
    description:
      'Archive prospective 2043 : un bandeau photonique à basse énergie cartographie la plasticité hippocampique et renforce les traces mnésiques menacées d’effacement.',
    inventor: 'Institut Hippocampus-9 (Fictif)',
    svg_motif: 'neural',
    alt_text: 'Réseau synaptique illuminé et stabilisé par photonique',
    impact: 'Préservation de l’autonomie cognitive et recul historique d’Alzheimer.',
    status: 'fictional',
    importance: 5,
    power: 85,
    innovation: 95,
    eco_impact: 83,
    rarity: 'Légendaire'
  },
  {
    slug: 'architecture-transformer-2017',
    name: 'Architecture Transformer',
    year: 2017,
    category_slug: 'informatique-ia',
    summary: 'Mécanisme d’auto-attention parallèle ayant transformé le traitement du langage et des sciences.',
    description:
      'Publiée en 2017 dans « Attention Is All You Need », cette architecture abandonne la récurrence séquentielle pour modéliser des relations complexes à grande échelle.',
    inventor: 'Ashish Vaswani et al. (Google Research)',
    svg_motif: 'neural',
    alt_text: 'Graphe d’auto-attention reliant des nœuds neuronaux',
    impact: 'Essor des assistants scientifiques, repliement protéique et traduction universelle.',
    status: 'real',
    importance: 5,
    power: 92,
    innovation: 95,
    eco_impact: 54,
    rarity: 'Légendaire'
  },
  {
    slug: 'qubits-logiques-2023',
    name: 'Processeurs à qubits logiques corrigés',
    year: 2023,
    category_slug: 'informatique-ia',
    summary: 'Correction active d’erreurs quantiques démontrant la viabilité du calcul tolérant aux pannes.',
    description:
      'En encodant un qubit logique sur des dizaines de qubits physiques redondants, les chercheurs franchissent le seuil où l’erreur décroît avec la taille du système.',
    inventor: 'Consortiums Quantiques Internationaux',
    svg_motif: 'neural',
    alt_text: 'Réseau quantique intriqué avec correction d’erreurs',
    impact: 'Simulation exacte de catalyseurs pour engrais bas-carbone et nouveaux matériaux.',
    status: 'real',
    importance: 4,
    power: 86,
    innovation: 91,
    eco_impact: 68,
    rarity: 'Épique'
  },
  {
    slug: 'compilateur-sobre-2031',
    name: 'Compilateur sémantique ultra-sobre',
    year: 2031,
    category_slug: 'informatique-ia',
    summary: 'Synthèse formelle produisant des logiciels vérifiés consommant 90 % d’énergie en moins.',
    description:
      'Archive prospective 2031 : ce compilateur prouve mathématiquement l’absence de fuites mémoire et optimise chaque instruction selon l’empreinte carbone du processeur cible.',
    inventor: 'Laboratoire Ada-Lovelace (Fictif)',
    svg_motif: 'neural',
    alt_text: 'Flux algorithmique optimisé pour une empreinte énergétique minimale',
    impact: 'Divise par dix la consommation électrique des centres de calcul mondiaux.',
    status: 'fictional',
    importance: 4,
    power: 74,
    innovation: 88,
    eco_impact: 96,
    rarity: 'Rare'
  },
  {
    slug: 'memoire-holographique-2041',
    name: 'Mémoire holographique cristalline',
    year: 2041,
    category_slug: 'informatique-ia',
    summary: 'Stockage optique 5D en quartz capable de conserver les archives humaines pendant dix millénaires.',
    description:
      'Archive prospective 2041 : chaque cristal de la taille d’un prisme renferme pétaoctets de connaissances sans refroidissement actif ni réécriture magnétique.',
    inventor: 'Fondation Archiva-Q (Fictif)',
    svg_motif: 'neural',
    alt_text: 'Cristal holographique contenant les archives lumineuses de l’humanité',
    impact: 'Immunité du patrimoine numérique mondial contre l’effacement et les pannes solaires.',
    status: 'fictional',
    importance: 5,
    power: 80,
    innovation: 93,
    eco_impact: 92,
    rarity: 'Légendaire'
  },
  {
    slug: 'lanceur-reutilisable-2015',
    name: 'Lanceur orbital réutilisable',
    year: 2015,
    category_slug: 'transports-espace',
    summary: 'Premier atterrissage propulsé d’un étage orbital ouvrant l’accès spatial récurrent.',
    description:
      'Le retour vertical autonome d’un premier étage après mise en orbite a bouleversé l’économie spatiale en transformant les fusées jetables en vecteurs réutilisables.',
    inventor: 'Ingénieurs SpaceX (Falcon 9)',
    svg_motif: 'orbit',
    alt_text: 'Trajectoire orbitale et retour vertical d’un lanceur réutilisable',
    impact: 'Réduction drastique du coût par kilogramme en orbite et déploiement de sondes scientifiques.',
    status: 'real',
    importance: 5,
    power: 89,
    innovation: 86,
    eco_impact: 58,
    rarity: 'Épique'
  },
  {
    slug: 'telescope-james-webb-2021',
    name: 'Télescope spatial James-Webb',
    year: 2021,
    category_slug: 'transports-espace',
    summary: 'Observatoire infrarouge segmenté scrutant les premières galaxies et l’atmosphère d’exoplanètes.',
    description:
      'Déployé à 1,5 million de kilomètres au point L2 grâce à un miroir en béryllium doré de 6,5 mètres, le JWST révèle l’enfance de l’Univers.',
    inventor: 'NASA / ESA / ASC',
    svg_motif: 'orbit',
    alt_text: 'Miroir orbital et orbite du télescope James-Webb',
    impact: 'Détection spectroscopique de molécules prébiotiques sur des mondes lointains.',
    status: 'real',
    importance: 5,
    power: 83,
    innovation: 94,
    eco_impact: 75,
    rarity: 'Légendaire'
  },
  {
    slug: 'ascenseur-orbital-graphene-2035',
    name: 'Ascenseur orbital en graphène',
    year: 2035,
    category_slug: 'transports-espace',
    summary: 'Câble tendu entre l’équateur et l’orbite géostationnaire transportant charges propres par laser.',
    description:
      'Archive prospective 2035 : tissé de rubans de graphène monocristallin, le ruban spatial élève des modules scientifiques sans combustion chimique dans la haute atmosphère.',
    inventor: 'Alliance Orbitale Équatoriale (Fictif)',
    svg_motif: 'orbit',
    alt_text: 'Câble orbital reliant la Terre à une station géostationnaire',
    impact: 'Décarbonation totale de la logistique spatiale et essor de centrales solaires orbitales.',
    status: 'fictional',
    importance: 5,
    power: 91,
    innovation: 96,
    eco_impact: 90,
    rarity: 'Légendaire'
  },
  {
    slug: 'voilier-magneto-photonique-2045',
    name: 'Voilier magnéto-photonique interstellaire',
    year: 2045,
    category_slug: 'transports-espace',
    summary: 'Sonde propulsée par faisceaux solaires atteignant 12 % de la vitesse de la lumière.',
    description:
      'Archive prospective 2045 : voile ultra-fine métamatériau capable de traverser la distance vers Proxima Centauri en moins de quatre décennies.',
    inventor: 'Projet Icare-II (Fictif)',
    svg_motif: 'orbit',
    alt_text: 'Voile photonique propulsée vers les étoiles',
    impact: 'Premières images directes d’une exoplanète rocheuse voisine.',
    status: 'fictional',
    importance: 4,
    power: 95,
    innovation: 97,
    eco_impact: 84,
    rarity: 'Épique'
  },
  {
    slug: 'perovskites-tandem-2018',
    name: 'Cellules solaires pérovskites tandem',
    year: 2018,
    category_slug: 'energie-environnement',
    summary: 'Superposition silicium-pérovskite captant deux spectres lumineux pour dépasser 30 % de rendement.',
    description:
      'En empilant une couche mince cristalline sur le silicium traditionnel, les chercheurs ont brisé le plafond historique de rendement photovoltaïque tout en réduisant la matière requise.',
    inventor: 'Laboratoires photovoltaïques européens & asiatiques',
    svg_motif: 'fusion',
    alt_text: 'Capture solaire double spectre dans une cellule tandem',
    impact: 'Accélération de la parité réseau solaire sur surfaces urbaines réduites.',
    status: 'real',
    importance: 4,
    power: 72,
    innovation: 85,
    eco_impact: 93,
    rarity: 'Rare'
  },
  {
    slug: 'ignition-fusion-2022',
    name: 'Ignition par fusion inertielle',
    year: 2022,
    category_slug: 'energie-environnement',
    summary: 'Première réaction de fusion contrôlée produisant un gain énergétique net par rapport au laser.',
    description:
      'En décembre 2022, 192 faisceaux laser compriment une capsule de deutérium-tritium au point d’allumer une fusion générant davantage d’énergie thermique que l’impulsion laser reçue.',
    inventor: 'National Ignition Facility (LLNL)',
    svg_motif: 'fusion',
    alt_text: 'Cœur de fusion nucléaire à confinement inertiel',
    impact: 'Validation expérimentale décisive sur le chemin d’une énergie abondante sans gaz à effet de serre.',
    status: 'real',
    importance: 5,
    power: 94,
    innovation: 92,
    eco_impact: 88,
    rarity: 'Légendaire'
  },
  {
    slug: 'micro-tokamak-ia-2032',
    name: 'Micro-tokamak à confinement IA',
    year: 2032,
    category_slug: 'energie-environnement',
    summary: 'Réacteur de fusion compact piloté en temps réel pour alimenter des réseaux locaux propres.',
    description:
      'Archive prospective 2032 : des bobines supraconductrices à haute température et un pilotage magnétique prédictif stabilisent le plasma dans un volume de conteneur maritime.',
    inventor: 'Consortium Helios-Libre (Fictif)',
    svg_motif: 'fusion',
    alt_text: 'Anneau de plasma torique stabilisé par champ magnétique adaptatif',
    impact: 'Électrification propre des régions isolées et dessalement neutre en carbone.',
    status: 'fictional',
    importance: 5,
    power: 96,
    innovation: 94,
    eco_impact: 95,
    rarity: 'Légendaire'
  },
  {
    slug: 'reseau-mycelien-marins-2038',
    name: 'Réseau mycélien de dépollution marine',
    year: 2038,
    category_slug: 'energie-environnement',
    summary: 'Récifs bio-hybrides digérant microplastiques et séquestrant le carbone océanique.',
    description:
      'Archive prospective 2038 : des champignons halophiles associés à des algues minéralisantes transforment les polymères marins en biomasse non toxique.',
    inventor: 'Station Bleu-Vivant (Fictif)',
    svg_motif: 'fusion',
    alt_text: 'Récif symbiotique filtrant les microplastiques océaniques',
    impact: 'Restauration de la biodiversité pélagique et régénération des récifs côtiers.',
    status: 'fictional',
    importance: 4,
    power: 70,
    innovation: 86,
    eco_impact: 99,
    rarity: 'Épique'
  },
  {
    slug: 'registres-distribues-2008',
    name: 'Protocoles cryptographiques distribués',
    year: 2008,
    category_slug: 'communication-societe',
    summary: 'Mécanismes de consensus sans autorité centrale garantissant l’intégrité horodatée d’archives.',
    description:
      'En combinant arbres de Merkle et preuves cryptographiques asymétriques, ces protocoles permettent à des pairs distants de vérifier l’authenticité d’un document sans tiers de confiance unique.',
    inventor: 'Chercheurs en cryptographie distribuée',
    svg_motif: 'wave',
    alt_text: 'Chaîne vérifiable de blocs et de signatures cryptographiques',
    impact: 'Certification ouverte de diplômes, journaux scientifiques et archives publiques.',
    status: 'real',
    importance: 4,
    power: 75,
    innovation: 84,
    eco_impact: 60,
    rarity: 'Commune'
  },
  {
    slug: 'traduction-neuronale-multilingue-2019',
    name: 'Traduction neuronale universelle',
    year: 2019,
    category_slug: 'communication-societe',
    summary: 'Modèles multilingues ouverts traduisant instantanément des centaines de langues, même peu dotées.',
    description:
      'L’apprentissage par transfert interlingue a permis de briser la barrière de la traduction mot-à-mot et d’inclure des langues régionales et minoritaires.',
    inventor: 'Communauté Open-NLP internationale',
    svg_motif: 'wave',
    alt_text: 'Ondes linguistiques convergeant vers une compréhension partagée',
    impact: 'Accès universel aux savoirs scientifiques et préservation linguistique.',
    status: 'real',
    importance: 4,
    power: 73,
    innovation: 83,
    eco_impact: 74,
    rarity: 'Rare'
  },
  {
    slug: 'traducteur-cetace-2029',
    name: 'Traducteur bio-acoustique cétacé',
    year: 2029,
    category_slug: 'communication-societe',
    summary: 'Décodeur hydro-acoustique identifiant motifs grammaticaux et noms propres des cétacés.',
    description:
      'Archive prospective 2029 : bouées passives respectueuses interprétant les codas des cachalots et chants de baleines à bosse pour prévenir les collisions maritimes.',
    inventor: 'Observatoire Océan-Voix (Fictif)',
    svg_motif: 'wave',
    alt_text: 'Ondes sonores sous-marines décodées en dialogue inter-espèces',
    impact: 'Reconnaissance juridique des corridors marins et dialogue écologique inédit.',
    status: 'fictional',
    importance: 4,
    power: 68,
    innovation: 91,
    eco_impact: 94,
    rarity: 'Épique'
  },
  {
    slug: 'agora-consensus-2040',
    name: 'Agora citoyenne à preuve nulle',
    year: 2040,
    category_slug: 'communication-societe',
    summary: 'Système délibératif garantissant anonymat absolu des votants et vérifiabilité mathématique publique.',
    description:
      'Archive prospective 2040 : chaque citoyen peut vérifier que sa contribution est comptée sans jamais révéler son identité ni son choix.',
    inventor: 'Institut Civis (Fictif)',
    svg_motif: 'wave',
    alt_text: 'Nœuds citoyens reliés par preuves cryptographiques anonymes',
    impact: 'Confiance démocratique renforcée et budgets participatifs transparents.',
    status: 'fictional',
    importance: 3,
    power: 66,
    innovation: 82,
    eco_impact: 85,
    rarity: 'Commune'
  },
  {
    slug: 'exosquelette-autonome-2016',
    name: 'Exosquelette médical auto-équilibré',
    year: 2016,
    category_slug: 'robotique-futur',
    summary: 'Structure robotisée permettant à des patients paraplégiques de marcher sans béquilles.',
    description:
      'Grâce à des algorithmes d’équilibre dynamique temps réel et douze actionneurs articulés, ces exosquelettes restituent une locomotion naturelle en rééducation puis au quotidien.',
    inventor: 'Équipes bio-mécatroniques (Wandercraft & pairs)',
    svg_motif: 'cyber',
    alt_text: 'Châssis robotisé d’assistance à la marche humaine',
    impact: 'Autonomie physique retrouvée et prévention des complications d’immobilité.',
    status: 'real',
    importance: 4,
    power: 79,
    innovation: 87,
    eco_impact: 78,
    rarity: 'Rare'
  },
  {
    slug: 'essaims-pollinisateurs-2036',
    name: 'Essaims solaires pollinisateurs',
    year: 2036,
    category_slug: 'robotique-futur',
    summary: 'Micro-robots biomimétiques soutenant la pollinisation dans les zones agricoles fragilisées.',
    description:
      'Archive prospective 2036 : dotés d’ailes piézoélectriques silencieuses et de capteurs optiques, ces essaims épaulent les abeilles sans perturber les colonies naturelles.',
    inventor: 'Atelier Bio-Méca (Fictif)',
    svg_motif: 'cyber',
    alt_text: 'Micro-drones pollinisateurs guidés par lumière solaire',
    impact: 'Sécurité alimentaire mondiale durant la transition agro-écologique.',
    status: 'fictional',
    importance: 4,
    power: 71,
    innovation: 88,
    eco_impact: 95,
    rarity: 'Rare'
  },
  {
    slug: 'bouclier-magnetospherique-2046',
    name: 'Bouclier magnétosphérique orbital',
    year: 2046,
    category_slug: 'robotique-futur',
    summary: 'Constellation de satellites supraconducteurs déviant les tempêtes solaires majeures.',
    description:
      'Archive prospective 2046 : déployée au point L1 Soleil-Terre, cette constellation crée un déflecteur magnétique dynamique préservant réseaux électriques et satellites civils.',
    inventor: 'Initiative Terra-46 (Fictif)',
    svg_motif: 'cyber',
    alt_text: 'Constellation orbitale protégeant la Terre des éruptions solaires',
    impact: 'Protection durable de la civilisation technologique face aux événements de Carrington.',
    status: 'fictional',
    importance: 5,
    power: 98,
    innovation: 99,
    eco_impact: 91,
    rarity: 'Légendaire'
  }
];

export function seedDatabase(repo) {
  const { db } = repo;
  const existingCount = db.prepare('SELECT COUNT(*) AS cnt FROM rooms').get().cnt;
  if (existingCount === 0) {
    const insertRoom = db.prepare(`
      INSERT INTO rooms (slug, name, subtitle, description, accent_color, display_order)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const txRooms = db.transaction((rooms) => {
      for (const r of rooms) {
        insertRoom.run(r.slug, r.name, r.subtitle, r.description, r.accent_color, r.display_order);
      }
    });
    txRooms(INITIAL_ROOMS);
  }

  const invCount = db.prepare('SELECT COUNT(*) AS cnt FROM inventions').get().cnt;
  if (invCount === 0) {
    const insertInv = db.prepare(`
      INSERT INTO inventions (
        slug, name, year, category_slug, summary, description, inventor,
        svg_motif, alt_text, impact, status, importance, power, innovation, eco_impact, rarity, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'curator_seed')
    `);
    const txInvs = db.transaction((invs) => {
      for (const inv of invs) {
        insertInv.run(
          inv.slug,
          inv.name,
          inv.year,
          inv.category_slug,
          inv.summary,
          inv.description,
          inv.inventor,
          inv.svg_motif,
          inv.alt_text,
          inv.impact,
          inv.status,
          inv.importance,
          inv.power,
          inv.innovation,
          inv.eco_impact,
          inv.rarity
        );
      }
    });
    txInvs(INITIAL_INVENTIONS);
  }
}
