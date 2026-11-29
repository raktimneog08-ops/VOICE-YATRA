import { z } from 'zod';

/**
 * Editable pre-dialog test routes configuration.
 *
 * HOW TESTERS ADD A NEW ROUTE (1 line):
 * Add an object to `RAW_TEST_ROUTES` below with `{ id, from, fromCode, to, toCode, aliases?, modes?, fares? }`.
 * Example:
 *   { id: 'shimla-manali', from: 'Shimla', fromCode: 'SML', to: 'Manali', toCode: 'MNL', aliases: ['Shimla', 'Manali'], modes: ['train'], fares: { train: 950 } }
 */
export const testRouteSchema = z.object({
  id: z.string().min(1),
  from: z.string().min(1),
  fromCode: z.string().min(2).max(5),
  to: z.string().min(1),
  toCode: z.string().min(2).max(5),
  aliases: z.array(z.string().min(1)).optional(),
  modes: z.array(z.enum(['train', 'flight'])).min(1).optional(),
  fares: z
    .object({
      train: z.number().positive().optional(),
      flight: z.number().positive().optional()
    })
    .optional()
});

export type TestRoute = z.infer<typeof testRouteSchema>;

const RAW_TEST_ROUTES: TestRoute[] = [
  { id: 'rajasthan-mumbai', from: 'Rajasthan', fromCode: 'JP', to: 'Mumbai', toCode: 'CSMT', aliases: ['Rajasthan', 'Jaipur', 'Bombay'], modes: ['train', 'flight'], fares: { train: 1650, flight: 4200 } },
  { id: 'gagargaon-goa', from: 'Gagargaon', fromCode: 'GGR', to: 'Goa', toCode: 'GOA', aliases: ['Gagargaon', 'Goa', 'Panaji', 'Madgaon'], modes: ['train', 'flight'], fares: { train: 1150, flight: 3600 } },
  { id: 'delhi-jaipur', from: 'New Delhi', fromCode: 'NDLS', to: 'Jaipur', toCode: 'JP', aliases: ['Delhi', 'Jaipur', 'Pink City'], modes: ['train', 'flight'], fares: { train: 780, flight: 2850 } },
  { id: 'bengaluru-chennai', from: 'Bengaluru', fromCode: 'SBC', to: 'Chennai', toCode: 'MAS', aliases: ['Bangalore', 'Madras'], modes: ['train', 'flight'], fares: { train: 890, flight: 2950 } },
  { id: 'pune-hyderabad', from: 'Pune', fromCode: 'PUNE', to: 'Hyderabad', toCode: 'SC', aliases: ['Pune', 'Secunderabad', 'Hyderabad'], modes: ['train', 'flight'], fares: { train: 1050, flight: 3300 } },
  { id: 'kolkata-patna', from: 'Kolkata', fromCode: 'KOAA', to: 'Patna', toCode: 'PNBE', aliases: ['Calcutta', 'Howrah', 'Patna'], modes: ['train', 'flight'], fares: { train: 920, flight: 3150 } },
  { id: 'ahmedabad-surat', from: 'Ahmedabad', fromCode: 'ADI', to: 'Surat', toCode: 'ST', aliases: ['Ahmedabad', 'Amdavad', 'Surat'], modes: ['train', 'flight'], fares: { train: 640, flight: 2500 } },
  { id: 'lucknow-varanasi', from: 'Lucknow', fromCode: 'LKO', to: 'Varanasi', toCode: 'BSB', aliases: ['Lucknow', 'Varanasi', 'Benares', 'Kashi'], modes: ['train', 'flight'], fares: { train: 680, flight: 2700 } },
  { id: 'kochi-trivandrum', from: 'Kochi', fromCode: 'ERS', to: 'Thiruvananthapuram', toCode: 'TVC', aliases: ['Cochin', 'Ernakulam', 'Trivandrum'], modes: ['train', 'flight'], fares: { train: 520, flight: 2450 } },
  { id: 'mumbai-pune', from: 'Mumbai', fromCode: 'CSMT', to: 'Pune', toCode: 'PUNE', aliases: ['Bombay', 'Pune'], modes: ['train', 'flight'], fares: { train: 480, flight: 2300 } }
];

// Fail fast on malformed route configuration at startup
export const TEST_ROUTES: TestRoute[] = z.array(testRouteSchema).min(8).parse(RAW_TEST_ROUTES);

export const TEST_PLACE_ALIASES: Array<{ name: string; code: string; aliases: string[] }> = [
  { name: 'Rajasthan', code: 'JP', aliases: ['Rajasthan', 'Jaipur', 'Rajputana', 'Pink City', 'जयपुर', 'राजस्थान'] },
  { name: 'Gagargaon', code: 'GGR', aliases: ['Gagargaon', 'Gagar Gaon'] },
  { name: 'Goa', code: 'GOA', aliases: ['Goa', 'Panaji', 'Madgaon', 'गोवा'] },
  { name: 'Pune', code: 'PUNE', aliases: ['Pune', 'Poona', 'पुणे'] },
  { name: 'Ahmedabad', code: 'ADI', aliases: ['Ahmedabad', 'Amdavad', 'अहमदाबाद'] },
  { name: 'Surat', code: 'ST', aliases: ['Surat', 'सूरत'] },
  { name: 'Lucknow', code: 'LKO', aliases: ['Lucknow', 'Lakhnau', 'लखनऊ'] },
  { name: 'Varanasi', code: 'BSB', aliases: ['Varanasi', 'Benares', 'Banaras', 'Kashi', 'वाराणसी'] },
  { name: 'Kochi', code: 'ERS', aliases: ['Kochi', 'Cochin', 'Ernakulam', 'कोच्चि'] },
  { name: 'Thiruvananthapuram', code: 'TVC', aliases: ['Thiruvananthapuram', 'Trivandrum', 'तिरुवनंतपुरम'] }
];

export function findTestRouteById(routeId?: string | null): TestRoute | undefined {
  if (!routeId) return undefined;
  const normalized = routeId.trim().toLowerCase();
  return TEST_ROUTES.find(r => r.id.toLowerCase() === normalized);
}

function editDistance(a: string, b: string): number {
  const dp: number[][] = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

export function suggestClosestPlace(
  input: string,
  knownStations: Array<{ name: string; code: string; aliases: string[] }>
): string | undefined {
  const cleaned = input.trim().toLowerCase().replace(/[^a-z\s]/g, '').trim();
  if (cleaned.length < 3) return undefined;
  let bestName: string | undefined;
  let bestScore = Number.POSITIVE_INFINITY;
  for (const st of knownStations) {
    const candidates = [st.name, ...st.aliases].filter(a => /^[a-z\s]+$/i.test(a));
    for (const cand of candidates) {
      const lower = cand.toLowerCase();
      if (lower.includes(cleaned) || cleaned.includes(lower)) return st.name;
      const dist = editDistance(cleaned, lower);
      const threshold = Math.max(2, Math.floor(lower.length * 0.4));
      if (dist <= threshold && dist < bestScore) {
        bestScore = dist;
        bestName = st.name;
      }
    }
  }
  return bestName;
}

export function logVoiceDebug(tag: string, payload: Record<string, unknown>) {
  if (process.env.VOICE_DEBUG === 'true') {
    console.info(`[VOICE_DEBUG:${tag}]`, JSON.stringify(payload));
  }
}
