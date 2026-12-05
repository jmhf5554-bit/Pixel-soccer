import { Club, HairStyle, KitStyle, League, PixelPlayer, Position, StadiumTier } from '../types/game';

const SKIN_TONES = ['#f5d0b5', '#e4b38d', '#c68b59', '#9b6238', '#683f22'];
const HAIR_STYLES: HairStyle[] = ['short', 'fade', 'mohawk', 'afro', 'curly', 'bald', 'long', 'spiky'];
const HAIR_COLORS = ['#18181b', '#3b2416', '#78350f', '#eab308', '#991b1b', '#e2e8f0'];
const BOOT_COLORS = ['#eab308', '#ef4444', '#38bdf8', '#f8fafc', '#22c55e', '#f97316'];

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const BR_NAMES = [
  'Cauã Almeida', 'Gabriel Silva', 'Lucas Moura', 'Matheus Cunha', 'Rafael Lima',
  'Bruno Guimarães', 'Igor Jesus', 'Luiz Henrique', 'Everton Ribeiro', 'Cauly Oliveira',
  'Pedro Rocha', 'Vitor Roque', 'Thiago Almada', 'Gerson Santos', 'Danilo Barbosa',
  'Bastos Silva', 'Murilo Cerqueira', 'Endrick Felipe', 'Estêvão Willian', 'Yuri Alberto',
  'Rodrigo Garro', 'Marcos Leonardo', 'Léo Ortiz', 'Arana Guilherme', 'Paulinho Souza',
  'Jhon Arias', 'Germán Cano', 'Rayan Vitor', 'Kaio Jorge', 'André Trindade'
];

const EU_NAMES = [
  'Vini Jr.', 'Jude Bellingham', 'Kylian Mbappé', 'Rodrygo Goes', 'Lautaro Martínez',
  'Federico Valverde', 'Nicolò Barella', 'Hakan Çalhanoğlu', 'Lamine Yamal', 'Pedri González',
  'Raphinha Dias', 'Robert Lewandowski', 'Mohamed Salah', 'Virgil van Dijk', 'Erling Haaland',
  'Bukayo Saka', 'Cole Palmer', 'Jamal Musiala', 'Harry Kane', 'Florian Wirtz',
  'Ousmane Dembélé', 'Achraf Hakimi', 'Julián Álvarez', 'Antoine Griezmann', 'Rafael Leão',
  'Khvicha Kvaratskhelia', 'Agustín Cáceres', 'Mateo Retegui', 'Martin Ødegaard', 'Declan Rice'
];

function createSquad(
  clubId: string,
  baseRating: number,
  country: string,
  seedOffset: number,
  starNames?: string[]
): PixelPlayer[] {
  const rand = seededRandom(seedOffset * 131 + clubId.charCodeAt(0) * 17);
  const positions: Position[] = ['GOL', 'ZAG', 'ZAG', 'VOL', 'MEI', 'PON', 'ATA', 'MEI', 'ZAG', 'ATA', 'GOL'];
  const numbers = [1, 4, 3, 5, 10, 7, 9, 8, 2, 11, 12];
  const pool = country === 'Brasil' || country === 'Argentina' ? BR_NAMES : EU_NAMES;

  return positions.map((pos, idx) => {
    const jitter = Math.floor(rand() * 7) - 3;
    const ovr = Math.max(58, Math.min(93, baseRating + jitter + (idx === 4 || idx === 6 ? 2 : 0)));
    const starName = starNames && starNames[idx];
    const name = starName || pool[Math.floor(rand() * pool.length)];

    const skinTone = SKIN_TONES[Math.floor(rand() * SKIN_TONES.length)];
    const hairStyle = HAIR_STYLES[Math.floor(rand() * HAIR_STYLES.length)];
    const hairColor = HAIR_COLORS[Math.floor(rand() * (rand() > 0.85 ? 6 : 3))];
    const bootColor = BOOT_COLORS[Math.floor(rand() * BOOT_COLORS.length)];

    const isDef = pos === 'GOL' || pos === 'ZAG';
    const isAtk = pos === 'ATA' || pos === 'PON';

    return {
      id: `${clubId}_p${idx + 1}`,
      name,
      nationality: country,
      age: 19 + Math.floor(rand() * 13),
      number: numbers[idx],
      position: pos,
      ovr,
      potential: Math.min(95, ovr + 3 + Math.floor(rand() * 5)),
      value: Math.round((ovr * ovr * 1.4) / 10),
      wage: Math.round(ovr * 1.8),
      appearance: {
        skinTone,
        hairStyle,
        hairColor,
        bootColor,
        beard: rand() > 0.65,
      },
      attributes: {
        pace: Math.min(96, Math.max(52, ovr + (isAtk ? 4 : -2) + Math.floor(rand() * 6 - 3))),
        shooting: Math.min(96, Math.max(45, ovr + (isAtk ? 6 : isDef ? -15 : 0))),
        passing: Math.min(96, Math.max(50, ovr + (pos === 'MEI' || pos === 'VOL' ? 6 : -3))),
        dribbling: Math.min(96, Math.max(48, ovr + (isAtk || pos === 'MEI' ? 5 : -6))),
        defending: Math.min(96, Math.max(38, ovr + (isDef ? 8 : -18))),
        physical: Math.min(96, Math.max(54, ovr + Math.floor(rand() * 8 - 4))),
      },
      goals: 0,
      assists: 0,
      matches: 0,
    };
  });
}

function makeClub(
  id: string,
  shortName: string,
  name: string,
  country: string,
  leagueId: string,
  stadiumName: string,
  stadiumTier: StadiumTier,
  rating: number,
  kit: KitStyle,
  seed: number,
  starNames?: string[]
): Club {
  return {
    id,
    shortName,
    name,
    country,
    leagueId,
    stadiumName,
    stadiumTier,
    rating,
    budget: Math.round(rating * rating * 18),
    kit,
    players: createSquad(id, rating, country, seed, starNames),
  };
}

export const CLUBS: Club[] = [
  // === BRASILEIRÃO SÉRIE A ===
  makeClub('bahia', 'BAH', 'Bahia', 'Brasil', 'br_a', 'Arena Fonte Nova', 'medium', 78, {
    primary: '#0055a5', secondary: '#ef4444', accent: '#ffffff', shorts: '#ffffff', socks: '#0055a5', pattern: 'half', gkColor: '#f59e0b'
  }, 101, ['Marcos Felipe', 'Kanu', 'Cuesta', 'Caio Alexandre', 'Everton Ribeiro', 'Cauly', 'Thaciano', 'Jean Lucas', 'Arias', 'Everaldo', 'Danilo']),
  makeClub('botafogo', 'BOT', 'Botafogo', 'Brasil', 'br_a', 'Nilton Santos', 'medium', 82, {
    primary: '#18181b', secondary: '#ffffff', accent: '#d4d4d8', shorts: '#18181b', socks: '#ffffff', pattern: 'stripes', gkColor: '#22c55e'
  }, 102, ['John Victor', 'Bastos', 'Barboza', 'Gregore', 'Thiago Almada', 'Luiz Henrique', 'Igor Jesus', 'Marlon Freitas', 'Vitinho', 'Savarino', 'Gatito']),
  makeClub('flamengo', 'FLA', 'Flamengo', 'Brasil', 'br_a', 'Maracanã', 'arena', 84, {
    primary: '#dc2626', secondary: '#111827', accent: '#ffffff', shorts: '#ffffff', socks: '#dc2626', pattern: 'hoops', gkColor: '#eab308'
  }, 103, ['Rossi', 'Léo Ortiz', 'Léo Pereira', 'Gerson', 'Arrascaeta', 'Bruno Henrique', 'Pedro', 'De la Cruz', 'Wesley', 'Plata', 'Matheus Cunha']),
  makeClub('palmeiras', 'PAL', 'Palmeiras', 'Brasil', 'br_a', 'Allianz Parque', 'arena', 83, {
    primary: '#15803d', secondary: '#ffffff', accent: '#dcfce7', shorts: '#ffffff', socks: '#15803d', pattern: 'solid', gkColor: '#38bdf8'
  }, 104, ['Weverton', 'Gustavo Gómez', 'Murilo', 'Richard Ríos', 'Raphael Veiga', 'Estêvão', 'Flaco López', 'Aníbal Moreno', 'Piquerez', 'Felipe Anderson', 'Lomba']),
  makeClub('corinthians', 'COR', 'Corinthians', 'Brasil', 'br_a', 'Neo Química Arena', 'arena', 79, {
    primary: '#f8fafc', secondary: '#18181b', accent: '#e2e8f0', shorts: '#18181b', socks: '#f8fafc', pattern: 'solid', gkColor: '#eab308'
  }, 105, ['Hugo Souza', 'André Ramalho', 'Cacá', 'Carrillo', 'Rodrigo Garro', 'Memphis', 'Yuri Alberto', 'Martínez', 'Matheuzinho', 'Talles Magno', 'Donelli']),
  makeClub('saopaulo', 'SAO', 'São Paulo', 'Brasil', 'br_a', 'Morumbis', 'arena', 80, {
    primary: '#ffffff', secondary: '#dc2626', accent: '#18181b', shorts: '#ffffff', socks: '#ffffff', pattern: 'hoops', gkColor: '#1e293b'
  }, 106, ['Rafael', 'Arboleda', 'Alan Franco', 'Alisson', 'Luciano', 'Lucas Moura', 'Calleri', 'Luiz Gustavo', 'Igor Vinícius', 'Ferreira', 'Jandrei']),
  makeClub('atleticomg', 'CAM', 'Atlético-MG', 'Brasil', 'br_a', 'Arena MRV', 'arena', 80, {
    primary: '#18181b', secondary: '#ffffff', accent: '#eab308', shorts: '#18181b', socks: '#18181b', pattern: 'stripes', gkColor: '#0284c7'
  }, 107, ['Everson', 'Lyanco', 'Alonso', 'Alan Franco', 'Gustavo Scarpa', 'Paulinho', 'Hulk', 'Battaglia', 'Arana', 'Deyverson', 'Matheus Mendes']),
  makeClub('internacional', 'INT', 'Internacional', 'Brasil', 'br_a', 'Beira-Rio', 'arena', 79, {
    primary: '#dc2626', secondary: '#ffffff', accent: '#fca5a5', shorts: '#ffffff', socks: '#dc2626', pattern: 'solid', gkColor: '#3b82f6'
  }, 108),

  // === CARIOCA / SÉRIE B & BASE (PENEIRA E CLUBES MENORES) ===
  makeClub('madureira', 'MAD', 'Madureira', 'Brasil', 'br_b', 'Conselheiro Galvão', 'varzea', 68, {
    primary: '#eab308', secondary: '#1d4ed8', accent: '#dc2626', shorts: '#1d4ed8', socks: '#eab308', pattern: 'sash', gkColor: '#22c55e'
  }, 201, ['Mota', 'Marcão', 'Arthur', 'Wagninho', 'Andreas', 'Patryck', 'Hugo Borges', 'Pablo', 'Dadinha', 'Celsinho', 'Douglas']),
  makeClub('bangu', 'BAN', 'Bangu', 'Brasil', 'br_b', 'Moça Bonita', 'varzea', 67, {
    primary: '#dc2626', secondary: '#ffffff', accent: '#18181b', shorts: '#ffffff', socks: '#dc2626', pattern: 'stripes', gkColor: '#f59e0b'
  }, 202, ['Gabriel Leite', 'Victor Oliveira', 'Felipe', 'Adsson', 'Walney', 'Cleyton', 'Anderson Lessa', 'Rochinha', 'Saulo', 'Lucas', 'Matheus']),
  makeClub('voltaredonda', 'VRE', 'Volta Redonda', 'Brasil', 'br_b', 'Raulino de Oliveira', 'varzea', 70, {
    primary: '#facc15', secondary: '#18181b', accent: '#ffffff', shorts: '#18181b', socks: '#facc15', pattern: 'hoops', gkColor: '#06b6d4'
  }, 203),
  makeClub('santos', 'SAN', 'Santos', 'Brasil', 'br_b', 'Vila Belmiro', 'medium', 77, {
    primary: '#ffffff', secondary: '#18181b', accent: '#eab308', shorts: '#ffffff', socks: '#ffffff', pattern: 'solid', gkColor: '#22c55e'
  }, 204),
  makeClub('sport', 'SPT', 'Sport Recife', 'Brasil', 'br_b', 'Ilha do Retiro', 'medium', 74, {
    primary: '#dc2626', secondary: '#18181b', accent: '#eab308', shorts: '#18181b', socks: '#dc2626', pattern: 'hoops', gkColor: '#38bdf8'
  }, 205),
  makeClub('remo', 'REM', 'Remo', 'Brasil', 'br_b', 'Baenão', 'varzea', 70, {
    primary: '#1e3a8a', secondary: '#ffffff', accent: '#60a5fa', shorts: '#1e3a8a', socks: '#1e3a8a', pattern: 'solid', gkColor: '#f97316'
  }, 206),
  makeClub('ceara', 'CEA', 'Ceará', 'Brasil', 'br_b', 'Castelão', 'medium', 73, {
    primary: '#18181b', secondary: '#ffffff', accent: '#a1a1aa', shorts: '#18181b', socks: '#ffffff', pattern: 'stripes', gkColor: '#eab308'
  }, 207),
  makeClub('itabaiana', 'ITA', 'Itabaiana', 'Brasil', 'br_b', 'Etelvino Mendonça', 'varzea', 68, {
    primary: '#dc2626', secondary: '#18181b', accent: '#ffffff', shorts: '#18181b', socks: '#dc2626', pattern: 'stripes', gkColor: '#f59e0b'
  }, 208, ['Cauã Almeida', 'Agustín Cáceres', 'Matheus Santos', 'Leo Bahia', 'Wendel', 'Cleiton', 'Tiago', 'Breno', 'Natan', 'Rafael', 'Kauan']),

  // === LA LIGA ===
  makeClub('realmadrid', 'RMA', 'Real Madrid', 'Espanha', 'laliga', 'Santiago Bernabéu', 'arena', 90, {
    primary: '#ffffff', secondary: '#eab308', accent: '#1e293b', shorts: '#ffffff', socks: '#ffffff', pattern: 'solid', gkColor: '#f97316'
  }, 301, ['Courtois', 'Militão', 'Rüdiger', 'Valverde', 'Bellingham', 'Rodrygo', 'Mbappé', 'Tchouaméni', 'Carvajal', 'Vini Jr.', 'Lunin']),
  makeClub('barcelona', 'BAR', 'Barcelona', 'Espanha', 'laliga', 'Camp Nou', 'arena', 88, {
    primary: '#1d4ed8', secondary: '#b91c1c', accent: '#facc15', shorts: '#1d4ed8', socks: '#b91c1c', pattern: 'stripes', gkColor: '#22c55e'
  }, 302, ['Ter Stegen', 'Araújo', 'Cubarsí', 'De Jong', 'Pedri', 'Lamine Yamal', 'Lewandowski', 'Gavi', 'Koundé', 'Raphinha', 'Iñaki Peña']),
  makeClub('atletico', 'ATM', 'Atlético de Madrid', 'Espanha', 'laliga', 'Metropolitano', 'arena', 85, {
    primary: '#dc2626', secondary: '#ffffff', accent: '#1e3a8a', shorts: '#1e3a8a', socks: '#dc2626', pattern: 'stripes', gkColor: '#eab308'
  }, 303),
  makeClub('sevilla', 'SEV', 'Sevilla', 'Espanha', 'laliga', 'Sánchez-Pizjuán', 'medium', 79, {
    primary: '#ffffff', secondary: '#dc2626', accent: '#eab308', shorts: '#ffffff', socks: '#18181b', pattern: 'solid', gkColor: '#38bdf8'
  }, 304),
  makeClub('bilbao', 'ATH', 'Athletic Bilbao', 'Espanha', 'laliga', 'San Mamés', 'arena', 81, {
    primary: '#dc2626', secondary: '#ffffff', accent: '#18181b', shorts: '#18181b', socks: '#18181b', pattern: 'stripes', gkColor: '#22c55e'
  }, 305),
  makeClub('sociedad', 'RSO', 'Real Sociedad', 'Espanha', 'laliga', 'Anoeta', 'medium', 80, {
    primary: '#2563eb', secondary: '#ffffff', accent: '#eab308', shorts: '#ffffff', socks: '#2563eb', pattern: 'stripes', gkColor: '#f59e0b'
  }, 306),

  // === PREMIER LEAGUE ===
  makeClub('liverpool', 'LIV', 'Liverpool', 'Inglaterra', 'premier', 'Anfield', 'arena', 88, {
    primary: '#dc2626', secondary: '#fef08a', accent: '#ffffff', shorts: '#dc2626', socks: '#dc2626', pattern: 'solid', gkColor: '#22c55e'
  }, 401, ['Alisson', 'Van Dijk', 'Konaté', 'Gravenberch', 'Mac Allister', 'Salah', 'Darwin Núñez', 'Szoboszlai', 'Alexander-Arnold', 'Luis Díaz', 'Kelleher']),
  makeClub('mancity', 'MCI', 'Manchester City', 'Inglaterra', 'premier', 'Etihad Stadium', 'arena', 89, {
    primary: '#38bdf8', secondary: '#ffffff', accent: '#0f172a', shorts: '#ffffff', socks: '#38bdf8', pattern: 'solid', gkColor: '#eab308'
  }, 402, ['Ederson', 'Rúben Dias', 'Gvardiol', 'Rodri', 'De Bruyne', 'Bernardo Silva', 'Haaland', 'Foden', 'Walker', 'Savinho', 'Ortega']),
  makeClub('arsenal', 'ARS', 'Arsenal', 'Inglaterra', 'premier', 'Emirates Stadium', 'arena', 87, {
    primary: '#dc2626', secondary: '#ffffff', accent: '#eab308', shorts: '#ffffff', socks: '#dc2626', pattern: 'half', gkColor: '#f97316'
  }, 403, ['Raya', 'Saliba', 'Gabriel Magalhães', 'Declan Rice', 'Ødegaard', 'Bukayo Saka', 'Havertz', 'Merino', 'White', 'Martinelli', 'Neto']),
  makeClub('chelsea', 'CHE', 'Chelsea', 'Inglaterra', 'premier', 'Stamford Bridge', 'arena', 84, {
    primary: '#1d4ed8', secondary: '#ffffff', accent: '#facc15', shorts: '#1d4ed8', socks: '#ffffff', pattern: 'solid', gkColor: '#22c55e'
  }, 404),
  makeClub('manutd', 'MUN', 'Manchester United', 'Inglaterra', 'premier', 'Old Trafford', 'arena', 83, {
    primary: '#b91c1c', secondary: '#ffffff', accent: '#18181b', shorts: '#ffffff', socks: '#18181b', pattern: 'solid', gkColor: '#eab308'
  }, 405),
  makeClub('tottenham', 'TOT', 'Tottenham', 'Inglaterra', 'premier', 'Tottenham Stadium', 'arena', 82, {
    primary: '#ffffff', secondary: '#1e293b', accent: '#38bdf8', shorts: '#1e293b', socks: '#ffffff', pattern: 'solid', gkColor: '#f59e0b'
  }, 406),

  // === SERIE A ITÁLIA ===
  makeClub('inter', 'INT', 'Inter de Milão', 'Itália', 'seriea', 'Giuseppe Meazza', 'arena', 87, {
    primary: '#1d4ed8', secondary: '#111827', accent: '#facc15', shorts: '#111827', socks: '#111827', pattern: 'stripes', gkColor: '#f97316'
  }, 501, ['Sommer', 'Bastoni', 'Acerbi', 'Çalhanoğlu', 'Barella', 'Dimarco', 'Lautaro Martínez', 'Mkhitaryan', 'Dumfries', 'Thuram', 'Martínez']),
  makeClub('milan', 'MIL', 'Milan', 'Itália', 'seriea', 'San Siro', 'arena', 84, {
    primary: '#dc2626', secondary: '#111827', accent: '#ffffff', shorts: '#ffffff', socks: '#111827', pattern: 'stripes', gkColor: '#22c55e'
  }, 502),
  makeClub('juventus', 'JUV', 'Juventus', 'Itália', 'seriea', 'Allianz Stadium', 'arena', 84, {
    primary: '#ffffff', secondary: '#111827', accent: '#eab308', shorts: '#ffffff', socks: '#ffffff', pattern: 'stripes', gkColor: '#38bdf8'
  }, 503),
  makeClub('napoli', 'NAP', 'Napoli', 'Itália', 'seriea', 'Diego Maradona', 'arena', 83, {
    primary: '#0ea5e9', secondary: '#ffffff', accent: '#0369a1', shorts: '#ffffff', socks: '#0ea5e9', pattern: 'solid', gkColor: '#eab308'
  }, 504),

  // === BUNDESLIGA / LIGUE 1 / CHAMPIONS ===
  makeClub('bayern', 'BAY', 'Bayern de Munique', 'Alemanha', 'europa', 'Allianz Arena', 'arena', 88, {
    primary: '#dc2626', secondary: '#b91c1c', accent: '#ffffff', shorts: '#dc2626', socks: '#dc2626', pattern: 'solid', gkColor: '#22c55e'
  }, 601, ['Neuer', 'Upamecano', 'Kim Min-jae', 'Kimmich', 'Musiala', 'Olise', 'Harry Kane', 'Pavlovic', 'Davies', 'Coman', 'Ulreich']),
  makeClub('psg', 'PSG', 'Paris Saint-Germain', 'França', 'europa', 'Parc des Princes', 'arena', 87, {
    primary: '#1e3a8a', secondary: '#dc2626', accent: '#ffffff', shorts: '#1e3a8a', socks: '#1e3a8a', pattern: 'sash', gkColor: '#eab308'
  }, 602, ['Donnarumma', 'Marquinhos', 'Pacho', 'Vitinha', 'João Neves', 'Dembélé', 'Barcola', 'Zaïre-Emery', 'Hakimi', 'Kolo Muani', 'Safonov']),
  makeClub('dortmund', 'BVB', 'Borussia Dortmund', 'Alemanha', 'europa', 'Signal Iduna Park', 'arena', 84, {
    primary: '#facc15', secondary: '#111827', accent: '#ffffff', shorts: '#111827', socks: '#facc15', pattern: 'half', gkColor: '#38bdf8'
  }, 603),
  makeClub('saprissa', 'SAP', 'Saprissa', 'Costa Rica', 'europa', 'Ricardo Saprissa', 'medium', 75, {
    primary: '#7f1d1d', secondary: '#ffffff', accent: '#facc15', shorts: '#ffffff', socks: '#7f1d1d', pattern: 'solid', gkColor: '#f59e0b'
  }, 604),

  // === SELEÇÕES (COPA DO MUNDO) ===
  makeClub('sel_bra', 'BRA', 'Brasil', 'Brasil', 'worldcup', 'Maracanã', 'arena', 88, {
    primary: '#facc15', secondary: '#15803d', accent: '#1d4ed8', shorts: '#1d4ed8', socks: '#ffffff', pattern: 'solid', gkColor: '#0284c7'
  }, 701, ['Alisson', 'Marquinhos', 'Gabriel Magalhães', 'Bruno Guimarães', 'Lucas Paquetá', 'Raphinha', 'Igor Jesus', 'Gerson', 'Danilo', 'Vini Jr.', 'Ederson']),
  makeClub('sel_arg', 'ARG', 'Argentina', 'Argentina', 'worldcup', 'Monumental', 'arena', 89, {
    primary: '#38bdf8', secondary: '#ffffff', accent: '#eab308', shorts: '#111827', socks: '#ffffff', pattern: 'stripes', gkColor: '#22c55e'
  }, 702, ['Dibu Martínez', 'Romero', 'Otamendi', 'Enzo Fernández', 'Messi', 'Mac Allister', 'Lautaro Martínez', 'De Paul', 'Molina', 'Julián Álvarez', 'Rulli']),
  makeClub('sel_fra', 'FRA', 'França', 'França', 'worldcup', 'Stade de France', 'arena', 88, {
    primary: '#1d4ed8', secondary: '#ffffff', accent: '#dc2626', shorts: '#ffffff', socks: '#dc2626', pattern: 'solid', gkColor: '#eab308'
  }, 703, ['Maignan', 'Saliba', 'Konaté', 'Tchouaméni', 'Griezmann', 'Dembélé', 'Mbappé', 'Camavinga', 'Koundé', 'Thuram', 'Samba']),
  makeClub('sel_esp', 'ESP', 'Espanha', 'Espanha', 'worldcup', 'Bernabéu', 'arena', 87, {
    primary: '#dc2626', secondary: '#facc15', accent: '#1e3a8a', shorts: '#1e3a8a', socks: '#dc2626', pattern: 'solid', gkColor: '#38bdf8'
  }, 704, ['Unai Simón', 'Le Normand', 'Laporte', 'Rodri', 'Pedri', 'Lamine Yamal', 'Morata', 'Fabián Ruiz', 'Carvajal', 'Nico Williams', 'Raya']),
  makeClub('sel_ing', 'ING', 'Inglaterra', 'Inglaterra', 'worldcup', 'Wembley', 'arena', 86, {
    primary: '#ffffff', secondary: '#1e3a8a', accent: '#dc2626', shorts: '#1e3a8a', socks: '#ffffff', pattern: 'solid', gkColor: '#22c55e'
  }, 705),
  makeClub('sel_ale', 'ALE', 'Alemanha', 'Alemanha', 'worldcup', 'Olympiastadion', 'arena', 86, {
    primary: '#ffffff', secondary: '#111827', accent: '#eab308', shorts: '#111827', socks: '#ffffff', pattern: 'sash', gkColor: '#f97316'
  }, 706),
  makeClub('sel_por', 'POR', 'Portugal', 'Portugal', 'worldcup', 'Estádio da Luz', 'arena', 85, {
    primary: '#b91c1c', secondary: '#15803d', accent: '#facc15', shorts: '#15803d', socks: '#b91c1c', pattern: 'half', gkColor: '#38bdf8'
  }, 707),
  makeClub('sel_ita', 'ITA', 'Itália', 'Itália', 'worldcup', 'Olimpico', 'arena', 84, {
    primary: '#2563eb', secondary: '#ffffff', accent: '#22c55e', shorts: '#ffffff', socks: '#2563eb', pattern: 'solid', gkColor: '#eab308'
  }, 708),
];

export const LEAGUES: League[] = [
  {
    id: 'br_a',
    name: 'Brasileirão Série A',
    country: 'Brasil',
    tier: 1,
    accentColor: '#22c55e',
    clubIds: ['bahia', 'botafogo', 'flamengo', 'palmeiras', 'corinthians', 'saopaulo', 'atleticomg', 'internacional'],
  },
  {
    id: 'br_b',
    name: 'Série B & Carioca',
    country: 'Brasil',
    tier: 2,
    accentColor: '#facc15',
    clubIds: ['madureira', 'bangu', 'voltaredonda', 'santos', 'sport', 'remo', 'ceara', 'itabaiana'],
  },
  {
    id: 'premier',
    name: 'Premier League',
    country: 'Inglaterra',
    tier: 1,
    accentColor: '#38bdf8',
    clubIds: ['liverpool', 'mancity', 'arsenal', 'chelsea', 'manutd', 'tottenham'],
  },
  {
    id: 'laliga',
    name: 'La Liga',
    country: 'Espanha',
    tier: 1,
    accentColor: '#f97316',
    clubIds: ['realmadrid', 'barcelona', 'atletico', 'sevilla', 'bilbao', 'sociedad'],
  },
  {
    id: 'seriea',
    name: 'Serie A Tim',
    country: 'Itália',
    tier: 1,
    accentColor: '#3b82f6',
    clubIds: ['inter', 'milan', 'juventus', 'napoli'],
  },
  {
    id: 'champions',
    name: 'Champions League',
    country: 'Europa',
    tier: 0,
    accentColor: '#60a5fa',
    clubIds: ['realmadrid', 'inter', 'liverpool', 'mancity', 'barcelona', 'bayern', 'psg', 'arsenal'],
  },
  {
    id: 'worldcup',
    name: 'Copa do Mundo',
    country: 'Mundial',
    tier: 0,
    accentColor: '#eab308',
    clubIds: ['sel_bra', 'sel_arg', 'sel_fra', 'sel_esp', 'sel_ing', 'sel_ale', 'sel_por', 'sel_ita'],
  },
];

export function getClubById(id: string): Club {
  return CLUBS.find((c) => c.id === id) || CLUBS[0];
}

export function getClubsByLeague(leagueId: string): Club[] {
  const league = LEAGUES.find((l) => l.id === leagueId);
  if (!league) return [];
  return league.clubIds.map((id) => getClubById(id));
}
