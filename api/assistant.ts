import type { VercelRequest, VercelResponse } from '@vercel/node';
import { requireAuth } from './_lib/auth.js';
import { getDatabase, type ProductItem } from './_lib/db.js';

interface EngineeringRule {
  id: string;
  domainTitle: string;
  keywords: string[];
  categories: string[];
  titleBoostKeywords: string[];
  advice: string;
}

const ENGINEERING_RULES: EngineeringRule[] = [
  {
    id: 'soft-soil-haul-road',
    domainTitle: 'Stabilisasi Tanah Lunak & Jalan Tambang / Akses',
    keywords: [
      'cbr', 'lunak', 'soft', 'gambut', 'peat', 'tambang', 'mining', 'hauling', 'haul',
      'subgrade', 'tanah dasar', 'stabilisasi', 'stabilization', 'agregat', 'aggregate',
      'base course', 'jalan akses', 'amblas', 'bearing capacity', 'daya dukung', 'beban berat',
    ],
    categories: ['geogrid', 'geotextile', 'presentasi'],
    titleBoostKeywords: ['interax', 'triax', 'biaxial', 'stabilisasi', 'pertambangan', 'geotextile'],
    advice:
      'Untuk tanah dasar lunak (CBR rendah / gambut) atau jalan angkut beban berat, kombinasikan **Geogrid Multi-aksial (Tensar InterAx / TriAx)** untuk mekanisme interlock agregat guna mengurangi tebal lapis pondasi dan mencegah rutting, ditambah **Geotextile Non-Woven** sebagai separator antara tanah lunak dan agregat.',
  },
  {
    id: 'retaining-wall-slope',
    domainTitle: 'Dinding Penahan Tanah (MSE Wall) & Perkuatan Lereng',
    keywords: [
      'retaining', 'dinding', 'penahan', 'mse', 'lereng', 'slope', 'curam', 'steep',
      'timbunan', 'embankment', 'abutment', 'jembatan', 'bridge', 'longsor', 'kelongsoran',
      'uniaxial', 'bodkin', 'multiblock', 'sierra', 'tw3',
    ],
    categories: ['retaining-wall', 'geogrid'],
    titleBoostKeywords: ['retaining', 'uniaxial', 'bodkin', 'multiblock', 'sierra', 'wall'],
    advice:
      'Untuk konstruksi dinding penahan tanah atau perkuatan lereng curam, sistem **Tensar Retaining Wall (MSE Wall)** dengan perkuatan **Uniaxial Geogrid** (dan konektor **Round Polymer Bodkin** bila diperlukan) memberikan stabilitas struktural tinggi, konstruksi cepat, serta fleksibel terhadap penurunan diferensial.',
  },
  {
    id: 'lining-waterproofing',
    domainTitle: 'Pelapisan Kedap Air (Lining) Kolam, Tambak & Landfill',
    keywords: [
      'kolam', 'limbah', 'tpa', 'landfill', 'tambak', 'udang', 'ikan', 'kedap', 'bocor',
      'air', 'lining', 'liner', 'geomembrane', 'geomembran', 'hdpe', 'reservoir', 'waduk',
      'embung', 'tailing', 'waterproofing', 'leachate', 'lindi',
    ],
    categories: ['geomembrane', 'geotextile', 'presentasi'],
    titleBoostKeywords: ['geomembrane', 'hdpe', 'geotextile'],
    advice:
      'Untuk aplikasi kedap air seperti kolam limbah, landfill/TPA, embung, atau tambak, gunakan **HDPE Geomembrane** yang tahan terhadap zat kimia dan sinar UV. Disarankan menambahkan lapisan **Geotextile Non-Woven** di bawah/atas geomembrane sebagai bantalan proteksi terhadap tusukan batuan tajam.',
  },
  {
    id: 'asphalt-reinforcement',
    domainTitle: 'Perkuatan Lapisan Aspal & Pencegahan Retak Refleksi',
    keywords: [
      'aspal', 'asphalt', 'overlay', 'retak', 'crack', 'reflective', 'perkerasan', 'pavement',
      'jalan raya', 'tol', 'bandara', 'runway', 'rutting', 'hx-ae', 'glasgrid',
    ],
    categories: ['asphalt'],
    titleBoostKeywords: ['asphalt', 'hx-ae', 'aspal'],
    advice:
      'Untuk memperpanjang umur layan perkerasan lentur dan mencegah *reflective cracking* pada pekerjaan overlay jalan atau runway, gunakan **Asphalt Reinforcement (HX-AE)** yang dipasang di antara lapisan aspal lama dan baru.',
  },
  {
    id: 'erosion-control',
    domainTitle: 'Pengendalian Erosi Lereng & Proteksi Vegetasi',
    keywords: [
      'erosi', 'erosion', 'gerusan', 'sungai', 'saluran', 'channel', 'vegetasi', 'rumput',
      'tebing', 'v-max', 'vmax', 'mat', 'geomat', 'geocell', 'permukaan',
    ],
    categories: ['erosion-control', 'geocell'],
    titleBoostKeywords: ['erosion', 'v-max', 'geocell'],
    advice:
      'Untuk perlindungan permukaan lereng terhadap gerusan air hujan maupun aliran saluran, gunakan **Erosion Control Mat (V-Max)** untuk memperkuat akar vegetasi, atau **Geocell** untuk mengungkung tanah/agregat pada kemiringan curam.',
  },
  {
    id: 'drainage-filtration',
    domainTitle: 'Sistem Drainase Bawah Permukaan & Filtrasi',
    keywords: [
      'drainase', 'drainage', 'stripdrain', 'air tanah', 'rembesan', 'seepage', 'filter',
      'filtrasi', 'genangan', 'subdrain', 'dewatering', 'pembuangan air',
    ],
    categories: ['drainage', 'geotextile'],
    titleBoostKeywords: ['stripdrain', 'drain', 'geotextile'],
    advice:
      'Untuk mengalirkan air bawah tanah secara efisien dan mengurangi tekanan air pori tanpa memerlukan lapisan agregat drainase tebal, gunakan **Stripdrain** (sistem drainase geosintetik) atau **Geotextile Non-Woven** sebagai lapisan filtrasi.',
  },
  {
    id: 'ground-monitoring',
    domainTitle: 'Monitoring Pergerakan Tanah & Deformasi Satelit',
    keywords: [
      'monitoring', 'insar', 'satelit', 'satellite', 'displacement', 'pergerakan', 'deformasi',
      'penurunan', 'settlement', 'pantau', 'deteksi dini', 'radar',
    ],
    categories: ['monitoring'],
    titleBoostKeywords: ['insar', 'monitoring', 'satelite'],
    advice:
      'Untuk pemantauan deformasi tanah, penurunan timbunan, atau potensi pergerakan lereng berskala luas secara presisi tanpa banyak instrumen lapangan, gunakan solusi **InSAR Satellite Monitoring**.',
  },
  {
    id: 'industrial-port',
    domainTitle: 'Kawasan Industri, Gudang, & Lapangan Penumpukan',
    keywords: [
      'industri', 'industrial', 'pabrik', 'gudang', 'warehouse', 'pelabuhan', 'port',
      'container', 'yard', 'kontainer', 'forklift', 'crane', 'working platform', 'piling',
    ],
    categories: ['presentasi', 'geogrid', 'geotextile'],
    titleBoostKeywords: ['industri', 'interax', 'triax', 'biaxial'],
    advice:
      'Untuk kawasan industri, lantai gudang beban berat, dan *working platform* alat berat/piling rig, **Tensar InterAx / TriAx Geogrid** membantu mendistribusikan beban roda secara merata serta menghemat biaya dan waktu konstruksi.',
  },
  {
    id: 'company-profile',
    domainTitle: 'Profil Perusahaan & Legalitas PT. Multibangun Rekatama Patria',
    keywords: [
      'profil', 'profile', 'perusahaan', 'company', 'multibangun', 'distributor', 'tensar',
      'tentang', 'kontak', 'sertifikasi', 'tkdn',
    ],
    categories: ['company-profile'],
    titleBoostKeywords: ['company profile', 'multibangun'],
    advice:
      'Berikut dokumen **Company Profile PT. Multibangun Rekatama Patria** (spesialis geosintetik dan distributor resmi Tensar International) yang siap Anda lampirkan untuk pengenalan perusahaan ke klien atau tender.',
  },
];

function scoreProductForPrompt(
  item: ProductItem,
  promptLower: string,
  promptTokens: string[],
  matchedRules: EngineeringRule[]
): { score: number; reasons: string[] } {
  let score = 0;
  const reasons: string[] = [];

  const titleLower = item.title.toLowerCase();
  const descLower = item.description.toLowerCase();
  const subLower = (item.subcategory || '').toLowerCase();
  const tagsLower = (item.tags || []).map((t) => t.toLowerCase());
  const filesLower = item.files.map((f) => f.name.toLowerCase()).join(' ');

  // 1. Score from matched engineering domain rules
  for (const rule of matchedRules) {
    if (rule.categories.includes(item.category)) {
      score += 32;
      if (!reasons.includes(rule.domainTitle)) reasons.push(rule.domainTitle);
    }
    for (const kw of rule.titleBoostKeywords) {
      if (titleLower.includes(kw) || subLower.includes(kw)) {
        score += 24;
      }
    }
  }

  // 2. Direct keyword matching against product metadata
  for (const token of promptTokens) {
    if (token.length < 3) continue;
    const pToken = token.replace(/ks/g, 'x');
    if (titleLower.includes(token) || titleLower.includes(pToken)) score += 28;
    if (subLower.includes(token) || subLower.includes(pToken)) score += 18;
    if (tagsLower.some((t) => t.includes(token) || t.includes(pToken))) score += 20;
    if (descLower.includes(token) || descLower.includes(pToken)) score += 10;
    if (filesLower.includes(token) || filesLower.includes(pToken)) score += 12;
  }

  // Prefer products with actual downloadable documentation & highlights
  if (item.files.length > 0) score += 6;
  if (item.highlight && score > 0) score += 5;

  // Special case: if prompt explicitly mentions "presentasi"
  if (promptLower.includes('presentasi') && item.category === 'presentasi') {
    score += 25;
  }

  return { score, reasons };
}

async function generateGeminiAdvice(
  prompt: string,
  recommended: ProductItem[],
  fallbackAnswer: string
): Promise<{ answer: string; poweredBy: 'gemini' | 'engine' }> {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return { answer: fallbackAnswer, poweredBy: 'engine' };
  }

  try {
    const catalogContext = recommended
      .map(
        (p, idx) =>
          `${idx + 1}. ${p.title} (Kategori: ${p.category}${p.subcategory ? ` / ${p.subcategory}` : ''})\n   Deskripsi: ${p.description}\n   Dokumen tersedia: ${p.files.map((f) => `${f.name} [${f.type}]`).join(', ') || 'Belum ada'}`
      )
      .join('\n');

    const systemInstruction =
      'Anda adalah Senior Geosynthetic Technical Engineer di PT. Multibangun Rekatama Patria (distributor resmi Tensar International). ' +
      'Jawab pertanyaan teknis lapangan secara ringkas, praktis, dan profesional dalam Bahasa Indonesia (maksimal 2-3 paragraf pendek dengan poin jelas). ' +
      'HANYA rekomendasikan produk yang ada pada daftar katalog berikut, jangan mengarang nama produk atau spesifikasi angka yang tidak ada di konteks.';

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `${systemInstruction}\n\nKatalog relevan dari database:\n${catalogContext}\n\nPertanyaan pengguna:\n${prompt}`,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 450,
          },
        }),
      }
    );

    if (!res.ok) {
      return { answer: fallbackAnswer, poweredBy: 'engine' };
    }

    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!text) return { answer: fallbackAnswer, poweredBy: 'engine' };

    return { answer: text, poweredBy: 'gemini' };
  } catch (err) {
    console.warn('Gemini API fallback to built-in engineering engine:', err);
    return { answer: fallbackAnswer, poweredBy: 'engine' };
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const user = requireAuth(req, res);
  if (!user) return;

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, message: 'Method not allowed.' });
  }

  try {
    const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {}) as {
      prompt?: string;
    };
    const prompt = (body.prompt || '').trim();
    if (prompt.length < 2) {
      return res.status(400).json({ success: false, message: 'Masukkan pertanyaan atau deskripsi proyek Anda.' });
    }

    const db = await getDatabase();
    const promptLower = prompt.toLowerCase();
    const promptTokens = promptLower
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean);

    // Match engineering problem domains
    const matchedRules = ENGINEERING_RULES.filter((rule) =>
      rule.keywords.some((kw) => promptLower.includes(kw))
    );

    // Rank catalog products
    const ranked = db.items
      .map((item) => {
        const { score, reasons } = scoreProductForPrompt(item, promptLower, promptTokens, matchedRules);
        return { item, score, reasons };
      })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);

    const recommendations = ranked.map((r) => r.item);

    let fallbackAnswer: string;
    if (matchedRules.length > 0 && recommendations.length > 0) {
      const primaryAdvice = matchedRules.slice(0, 2).map((r) => r.advice).join('\n\n');
      fallbackAnswer = `${primaryAdvice}\n\nDi bawah ini adalah **${recommendations.length} produk & dokumentasi** paling relevan dari database Multibangun yang bisa langsung Anda preview atau masukkan ke **Paket Kirim Klien**.`;
    } else if (recommendations.length > 0) {
      fallbackAnswer = `Berdasarkan kata kunci "${prompt}", ditemukan **${recommendations.length} produk geosintetik** yang relevan di katalog Multibangun. Anda dapat langsung meninjau brosur/spesifikasi atau memasukkannya ke Paket Kirim Klien di bawah ini.`;
    } else {
      fallbackAnswer =
        `Belum ditemukan kecocokan spesifik untuk "${prompt}". Coba jelaskan kondisi proyek Anda lebih detail — misalnya **jenis aplikasi** (*jalan tambang CBR rendah*, *dinding penahan tanah*, *kolam limbah HDPE*, *perkuatan aspal*, *kontrol erosi*, atau *drainase bawah tanah*).`;
    }

    const { answer, poweredBy } =
      recommendations.length > 0
        ? await generateGeminiAdvice(prompt, recommendations, fallbackAnswer)
        : { answer: fallbackAnswer, poweredBy: 'engine' as const };

    return res.status(200).json({
      success: true,
      data: {
        answer,
        poweredBy,
        matchedDomains: matchedRules.map((r) => r.domainTitle),
        recommendations,
      },
    });
  } catch (error) {
    console.error('Assistant API error:', error);
    return res.status(500).json({
      success: false,
      message: 'Asisten teknis sedang mengalami kendala. Silakan coba lagi.',
    });
  }
}
