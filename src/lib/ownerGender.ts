export type OwnerGender = 'female' | 'male' | 'neutral';

const FEMALE_NAMES = new Set<string>([
  'ada', 'agustina', 'aida', 'ainhoa', 'aiza', 'alba', 'albina', 'alexandra',
  'almudena', 'amparo', 'ana', 'andrea', 'angela', 'angeles', 'angels', 'aroa',
  'aya', 'barbara', 'beatrice', 'beatriz', 'belen', 'camila', 'carla', 'carmen',
  'carol', 'carolina', 'cata', 'celia', 'cintia', 'clara', 'claudia', 'conchin',
  'cova', 'cristina', 'dancy', 'daniela', 'elena', 'eliseth', 'elizabeth',
  'encarna', 'erika', 'estefania', 'estefi', 'estelle', 'esther', 'eva',
  'evelin', 'evgeniya', 'fabiola', 'fernanda', 'flor', 'gabriela', 'gardenia',
  'georgina', 'geraldin', 'giselle', 'gloria', 'greta', 'guenda', 'ines',
  'irene', 'irina', 'isa', 'isabel', 'italia', 'ivana', 'ivelin', 'ivon',
  'jazmin', 'jenly', 'jess', 'jessy', 'julianne', 'karem', 'karol', 'katty',
  'kira', 'kristina', 'ksenia', 'lana', 'laura', 'laure', 'liesbeth', 'liliana',
  'linda', 'lola', 'lorena', 'lourdes', 'lucia', 'ludovica', 'luisa', 'luz',
  'maholy', 'maimi', 'manuela', 'mapi', 'mar', 'mara', 'marcela', 'mari',
  'maria', 'marian', 'mariana', 'marina', 'marta', 'mary', 'maryuri', 'mercedes',
  'mia', 'mihaela', 'mila', 'milagros', 'mina', 'miriam', 'mirvianny', 'monica',
  'nasrin', 'natalia', 'nataly', 'nathalia', 'neus', 'nicole', 'nidia', 'nilda',
  'noelia', 'noemi', 'noly', 'oumaima', 'pam', 'paola', 'patricia', 'paula',
  'paz', 'pilar', 'pili', 'raquel', 'rebeca', 'rita', 'rosa', 'ruby', 'sahida',
  'sandra', 'silvia', 'simona', 'soraya', 'sori', 'susana', 'tania', 'tsari',
  'uma', 'ursula', 'valentina', 'veronica', 'victoria', 'waira', 'xiomara',
  'yenis', 'yessi', 'zara', 'zoryana', 'zuzana',
]);

const MALE_NAMES = new Set<string>([
  'aaron', 'abdel', 'abel', 'abelardo', 'adam', 'adams', 'adan', 'adrees',
  'adrian', 'aitor', 'alberto', 'alejandro', 'ali', 'alonso', 'alvaro',
  'andres', 'anselmo', 'antonio', 'antony', 'arshdeep', 'artur', 'bernardo',
  'borja', 'brian', 'carles', 'carlo', 'carlos', 'charles', 'cosmin', 'cristian',
  'damian', 'daniel', 'david', 'eddy', 'edgar', 'eduardo', 'efren', 'eliazar',
  'emanuel', 'emilian', 'emilio', 'enrique', 'erick', 'ernesto', 'ethan',
  'fabian', 'felip', 'fernando', 'francesco', 'francisco', 'franco', 'gabriel',
  'gerardo', 'german', 'guido', 'guilherme', 'guillem', 'gustavo', 'ignacio',
  'ismael', 'ivan', 'jaime', 'jairo', 'jashan', 'jasper', 'javier', 'jesus',
  'jhon', 'joao', 'joe', 'johan', 'john', 'jonathan', 'jordi', 'jorge', 'jose',
  'josue', 'juan', 'juanjo', 'juanma', 'jugraj', 'julian', 'kees', 'kevin',
  'kike', 'leonardo', 'lovepreet', 'luca', 'lucas', 'luis', 'maher', 'manel',
  'manolin', 'manolo', 'manu', 'manuel', 'marco', 'marcos', 'mariano', 'mario',
  'martin', 'matias', 'mauricio', 'mian', 'miguel', 'miguelangel', 'moises',
  'moussa', 'nico', 'oliver', 'olivier', 'omar', 'oscar', 'pablo', 'pedro',
  'philippe', 'rafa', 'rafael', 'ramiro', 'raul', 'reda', 'ricardo', 'robert',
  'roberto', 'samuel', 'santiago', 'sebastian', 'senor', 'sergio', 'steven',
  'stivens', 'thomas', 'tino', 'toni', 'valentin', 'vicente', 'victor', 'william',
  'youness',
]);

function normalizeNameToken(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function getOwnerGender(displayName?: string): OwnerGender {
  const cleaned = normalizeNameToken((displayName || '').trim());
  if (!cleaned) return 'neutral';

  // Generic owner labels stay neutral
  if (
    cleaned === 'propietario' ||
    cleaned === 'particular' ||
    cleaned === 'anunciante' ||
    cleaned === 'propietaria'
  ) {
    return cleaned === 'propietaria' ? 'female' : 'neutral';
  }

  // Handle common Spanish compound prefixes like "Mª Carmen" or "Ma Carmen"
  if (/^m[ªa]\s/.test(cleaned) || cleaned.startsWith('mª')) {
    return 'female';
  }

  // Handle concatenated known names like "andresvivancos", "emilianodemarchi", "soniaagomezz07"
  if (cleaned.startsWith('sonia')) return 'female';
  if (cleaned.startsWith('andres')) return 'male';
  if (cleaned.startsWith('emiliano')) return 'male';

  const firstToken = cleaned.split(/[\s,._\-/]+/)[0];
  if (!firstToken || firstToken.length < 2) return 'neutral';

  if (FEMALE_NAMES.has(firstToken)) return 'female';
  if (MALE_NAMES.has(firstToken)) return 'male';

  return 'neutral';
}
