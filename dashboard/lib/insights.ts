export type InsightAccent = "orange" | "emerald" | "blue" | "violet";

export interface InsightSection {
  title: string;
  paragraphs: string[];
  formulas?: string[];
  bullets?: string[];
  note?: string;
}

export interface InsightReference {
  title: string;
  publisher: string;
  url: string;
  description: string;
}

export interface InsightArticle {
  slug: string;
  order: number;
  category: string;
  title: string;
  shortTitle: string;
  summary: string;
  publishedAt: string;
  readingMinutes: number;
  accent: InsightAccent;
  metrics: string[];
  facts: Array<{ label: string; value: string }>;
  sections: InsightSection[];
  references: InsightReference[];
}

export const insightArticles: InsightArticle[] = [
  {
    slug: "individual-offensive-defensive-rating",
    order: 1,
    category: "Player efficiency",
    title: "Memahami Individual Offensive dan Defensive Rating",
    shortTitle: "Individual Ratings",
    summary:
      "Cara IBL Analytics mengestimasi efisiensi ofensif dan defensif pemain dari box score dengan metode Dean Oliver.",
    publishedAt: "10 Agustus 2026",
    readingMinutes: 7,
    accent: "orange",
    metrics: ["ORtg", "DRtg", "Floor%", "Stop%"],
    facts: [
      { label: "Basis data", value: "Box score pemain dan tim" },
      { label: "Unit", value: "Per 100 possession individu" },
      { label: "Arah nilai", value: "ORtg tinggi, DRtg rendah" },
    ],
    sections: [
      {
        title: "Apa yang diukur",
        paragraphs: [
          "Individual Offensive Rating mengestimasi jumlah poin yang diproduksi pemain untuk setiap 100 possession yang ia gunakan. Possession individu tidak sama dengan possession tim karena kredit tembakan, assist, free throw, offensive rebound, dan turnover dibagi menurut keterlibatan pemain.",
          "Individual Defensive Rating mengestimasi poin yang diizinkan untuk setiap 100 defensive possession yang dihadapi pemain. Karena box score tidak merekam seluruh forced miss, komunikasi, dan positioning, sebagian besar konteks pertahanan tetap berasal dari performa tim.",
        ],
        formulas: [
          "Individual ORtg = 100 × Points Produced / Individual Total Possessions",
          "Stops = Stops1 + Stops2",
          "Individual DRtg = Team DRtg + penyesuaian berdasarkan Stop%",
        ],
      },
      {
        title: "Komponen perhitungan",
        paragraphs: [
          "Total possession individu tersusun dari scoring possessions, field goal yang gagal, free throw yang gagal, dan turnover. Points Produced membagikan kredit poin kepada penembak, pemberi assist, dan offensive rebounder dalam konteks efisiensi tim.",
          "Defensive Stops memakai steal, block, dan defensive rebound yang tercatat, lalu mengestimasi forced turnover dan forced miss yang tidak tercatat. Personal foul juga masuk karena dapat memberi peluang poin kepada lawan.",
        ],
        bullets: [
          "Floor% mengestimasi peluang possession pemain menghasilkan setidaknya satu poin.",
          "Stop% mengestimasi bagian defensive possessions yang berakhir sebagai stop pemain.",
          "ORtg sebaiknya dibandingkan bersama usage atau besarnya peran serangan.",
        ],
      },
      {
        title: "Adaptasi yang dipakai IBL Analytics",
        paragraphs: [
          "Perhitungan memakai final box score hasil extractor. Pemain yang berganti tim dihitung per konteks tim lebih dahulu, kemudian rating musim digabung menggunakan individual possessions sebagai bobot ORtg dan defensive possessions sebagai bobot DRtg.",
          "Estimasi possession memakai formula dua tim Basketball Reference dengan bobot free throw 0,4. Ini berbeda dari estimator sederhana berbobot 0,44 yang dipakai beberapa metrik tim di pipeline.",
        ],
        note:
          "Dashboard menampilkan data valid dengan minimum 200 menit secara default. Sampel yang sangat kecil atau possession ofensif nol tetap disimpan dengan status needs_review.",
      },
      {
        title: "Cara membaca dan batasan",
        paragraphs: [
          "ORtg tinggi berarti pemain menghasilkan poin secara efisien pada possession yang dapat dikaitkan kepadanya. Nilai itu tidak otomatis berarti pemain mampu mempertahankan efisiensi yang sama pada usage lebih besar.",
          "DRtg rendah berarti estimasi poin lawan lebih sedikit. Namun, metrik ini cenderung menguntungkan pemain dengan block dan defensive rebound serta dapat meremehkan perimeter defender yang bekerja tanpa menghasilkan steal.",
        ],
        bullets: [
          "Bukan metrik on/off dan bukan pengukuran matchup langsung.",
          "Jangan mengurangi ORtg dengan DRtg untuk membuat net rating individu.",
          "Gunakan minimum menit dan status validasi sebelum membuat ranking.",
        ],
      },
    ],
    references: [
      {
        title: "Calculating Individual Offensive and Defensive Ratings",
        publisher: "Basketball Reference",
        url: "https://www.basketball-reference.com/about/ratings.html",
        description:
          "Panduan formula Individual Ratings yang dikembangkan Dean Oliver dan menjadi acuan implementasi proyek.",
      },
    ],
  },
  {
    slug: "four-factors-ibl",
    order: 2,
    category: "Team profile",
    title: "Four Factors: Empat Penggerak Efisiensi Tim",
    shortTitle: "Four Factors",
    summary:
      "Membaca shooting, turnover, rebound, dan free throw sebagai profil kekuatan offense dan defense tim IBL.",
    publishedAt: "10 Agustus 2026",
    readingMinutes: 6,
    accent: "emerald",
    metrics: ["eFG%", "TOV%", "ORB%", "FT/FGA"],
    facts: [
      { label: "Basis data", value: "Agregat box score tim" },
      { label: "Level analisis", value: "Tim, offense dan defense" },
      { label: "Prioritas", value: "40 / 25 / 20 / 15" },
    ],
    sections: [
      {
        title: "Empat faktor kemenangan",
        paragraphs: [
          "Dean Oliver mengelompokkan performa tim menjadi empat faktor: efektivitas shooting, menjaga possession, menguasai rebound, dan menghasilkan poin dari free throw. Empat angka ini membantu menjelaskan mengapa sebuah offense atau defense efisien tanpa berhenti pada total poin.",
          "Bobot interpretasi yang umum adalah 40% shooting, 25% turnover, 20% rebounding, dan 15% free throw. IBL Analytics menampilkan keempat faktor secara terpisah dan tidak membuat skor komposit buatan.",
        ],
      },
      {
        title: "Formula offense",
        paragraphs: [
          "Semua persentase dihitung dari total statistik musim, bukan rata-rata persentase setiap pertandingan. Dengan begitu, pertandingan dengan volume berbeda tetap memiliki bobot sesuai jumlah attempt-nya.",
        ],
        formulas: [
          "eFG% = 100 × (FGM + 0,5 × 3PM) / FGA",
          "TOV% = 100 × TOV / (FGA + 0,44 × FTA + TOV)",
          "ORB% = 100 × ORB / (ORB + opponent DRB)",
          "FT/FGA = 100 × FTM / FGA",
        ],
        note:
          "eFG%, ORB%, dan FT/FGA lebih tinggi lebih baik. TOV% offense lebih rendah lebih baik.",
      },
      {
        title: "Sisi pertahanan",
        paragraphs: [
          "Defense menggunakan statistik lawan untuk shooting dan free throw, serta mengukur turnover yang dipaksakan dan defensive rebound yang diamankan tim.",
        ],
        formulas: [
          "Opp eFG% = 100 × (Opp FGM + 0,5 × Opp 3PM) / Opp FGA",
          "Opp TOV% = 100 × Opp TOV / (Opp FGA + 0,44 × Opp FTA + Opp TOV)",
          "DRB% = 100 × DRB / (DRB + opponent ORB)",
          "Opp FT/FGA = 100 × Opp FTM / Opp FGA",
        ],
        note:
          "Opp eFG% dan Opp FT/FGA lebih rendah lebih baik. Opp TOV% dan DRB% lebih tinggi lebih baik.",
      },
      {
        title: "Aturan data IBL Analytics",
        paragraphs: [
          "Sumbernya adalah team game stats dan baris lawan dalam pertandingan yang sama. Hanya pertandingan dengan input lengkap untuk kedua tim yang masuk perhitungan faktor.",
          "Dashboard menampilkan jumlah game yang lengkap terhadap seluruh game tim. Kekurangan box score tidak diubah menjadi nol agar ranking tetap dapat diaudit.",
        ],
        bullets: [
          "Gunakan eFG% untuk memisahkan kualitas shooting dari volume poin.",
          "Baca faktor offense dan defense bersama, bukan hanya satu kolom.",
          "Perhatikan jumlah game valid sebelum membandingkan tim.",
        ],
      },
    ],
    references: [
      {
        title: "Four Factors",
        publisher: "Basketball Reference",
        url: "https://www.basketball-reference.com/about/factors.html",
        description:
          "Penjelasan Four Factors of Basketball Success yang diperkenalkan Dean Oliver.",
      },
    ],
  },
  {
    slug: "ibl-bpm-2-adaptation",
    order: 3,
    category: "Box score impact",
    title: "IBL BPM 2.0 Adaptation dan VORP",
    shortTitle: "IBL BPM 2.0",
    summary:
      "Bagaimana statistik box score, estimasi posisi, peran, dan performa tim digabung menjadi estimasi dampak per 100 possession.",
    publishedAt: "10 Agustus 2026",
    readingMinutes: 8,
    accent: "blue",
    metrics: ["BPM", "OBPM", "DBPM", "VORP"],
    facts: [
      { label: "Basis data", value: "Box score tradisional" },
      { label: "Unit", value: "Poin di atas rata-rata / 100 poss" },
      { label: "Versi proyek", value: "bpm-2.0-ibl-season-v2" },
    ],
    sections: [
      {
        title: "Apa yang dimaksud BPM",
        paragraphs: [
          "Box Plus/Minus 2.0 yang dikembangkan Daniel Myers mengestimasi kontribusi pemain terhadap performa tim dalam poin per 100 possession relatif terhadap rata-rata liga. BPM hanya memakai box score tradisional, sehingga kontribusi yang tidak tercatat tetap harus diperkirakan.",
          "BPM adalah rate statistic. Total menit tidak membuat BPM lebih tinggi, tetapi menit dipakai dalam VORP untuk mengubah rate menjadi estimasi kontribusi kumulatif di atas replacement level.",
        ],
        formulas: [
          "Final BPM = Raw BPM + Team Adjustment",
          "DBPM = BPM - OBPM",
          "VORP = (BPM + 2,0) × porsi menit musim",
        ],
      },
      {
        title: "Dari box score ke Raw BPM",
        paragraphs: [
          "Statistik pemain dinormalisasi per 100 estimated team possessions. Model mengestimasi position spectrum dari 1 sampai 5 dan offensive role dari creator sampai receiver. Koefisien assist, rebound, steal, block, attempt, dan statistik lain berubah sesuai position atau role.",
          "Poin pemain disesuaikan dengan konteks efisiensi shooting tim dan liga. Estimasi position dan role memakai prior 50 menit agar sampel kecil tidak langsung menghasilkan peran ekstrem.",
        ],
        bullets: [
          "Raw BPM menunjukkan keluaran formula sebelum diselaraskan ke performa tim.",
          "Raw OBPM memakai koefisien khusus offense.",
          "Raw DBPM adalah selisih Raw BPM dan Raw OBPM.",
        ],
      },
      {
        title: "Adaptasi IBL dan team adjustment",
        paragraphs: [
          "Rata-rata Raw BPM berbobot menit untuk setiap tim diselaraskan ke net rating tim. Raw OBPM diselaraskan ke offensive rating tim relatif terhadap rata-rata liga. Penyesuaian yang sama kemudian diberikan kepada setiap split pemain di tim tersebut.",
          "VORP memakai replacement level -2,0 dan durasi regulasi FIBA 40 menit. Pemain yang berganti tim dihitung per split tim lalu digabung berbobot menit.",
        ],
        note:
          "Angka dashboard adalah adaptasi season-level untuk IBL, bukan reproduksi identik nilai Basketball Reference.",
      },
      {
        title: "Batas interpretasi",
        paragraphs: [
          "BPM membantu membandingkan produksi box score dalam konteks tim, tetapi bukan ukuran langsung dampak on-court. Komponen defense lebih tidak pasti karena positioning, komunikasi, screen defense, dan matchup tidak tercatat di box score.",
        ],
        bullets: [
          "Belum ada strength-of-schedule adjustment.",
          "Belum ada average-lead correction.",
          "Possession memakai estimator box score, bukan possession ID aktual.",
          "Tidak ada shrinkage tambahan pada BPM akhir; minimum menit tetap penting.",
        ],
      },
    ],
    references: [
      {
        title: "About Box Plus/Minus (BPM)",
        publisher: "Basketball Reference",
        url: "https://www.basketball-reference.com/about/bpm2.html",
        description:
          "Spesifikasi BPM 2.0 oleh Daniel Myers yang menjadi dasar koefisien dan urutan perhitungan adaptasi IBL.",
      },
    ],
  },
  {
    slug: "rotation-rapm-estimate",
    order: 4,
    category: "On-court impact",
    title: "Rotation RAPM Estimate: Memisahkan Dampak Rekan dan Lawan",
    shortTitle: "Rotation RAPM",
    summary:
      "Metode weighted ridge regression dari interval lineup 5-lawan-5, beserta alasan hasilnya harus dibaca sebagai estimasi.",
    publishedAt: "10 Agustus 2026",
    readingMinutes: 8,
    accent: "violet",
    metrics: ["ORAPM", "DRAPM", "RAPM", "Ridge λ"],
    facts: [
      { label: "Basis data", value: "Rotation stint dan PBP" },
      { label: "Model", value: "Weighted ridge regression" },
      { label: "Versi proyek", value: "structured-rotations-v2" },
    ],
    sections: [
      {
        title: "Masalah yang ingin diselesaikan",
        paragraphs: [
          "Plus-minus biasa mencampur kontribusi seorang pemain dengan kualitas empat rekan dan lima lawan yang berada di lapangan. Adjusted Plus-Minus membentuk model dari banyak interval lineup untuk memisahkan pengaruh tersebut.",
          "RAPM menambahkan regularisasi ridge. Penalti ini menahan koefisien ekstrem ketika pemain sering tampil bersama atau sampelnya kecil, sehingga model lebih stabil daripada ordinary least squares.",
        ],
        formulas: [
          "Target stint = poin per 100 estimated possessions - offense liga",
          "Ridge objective = weighted error + λ × jumlah koefisien²",
          "RAPM = ORAPM + DRAPM",
        ],
      },
      {
        title: "Input Rotation RAPM IBL",
        paragraphs: [
          "Lineup berasal dari Rotation Summary yang diparsing menjadi timeline lima pemain. Timeline home dan away digabung menjadi interval 5-lawan-5, sedangkan perubahan skor berasal dari scoreboard kumulatif Play-by-Play.",
          "Jika perubahan skor dan substitusi memiliki clock yang sama, urutan event PBP menentukan apakah poin diberikan kepada lineup lama atau lineup baru. Skor semua pertandingan yang diterima harus sama dengan final box score.",
        ],
        bullets: [
          "Coverage rotation minimal 98%.",
          "Setiap interval harus tepat lima pemain melawan lima pemain.",
          "Pemain rotation yang belum terselesaikan membuat pertandingan dikeluarkan dari model strict.",
        ],
      },
      {
        title: "Regresi dan pemilihan lambda",
        paragraphs: [
          "Setiap stint menghasilkan dua observasi offense: satu untuk home dan satu untuk away. Pemain offense diberi koefisien +1 dan pemain defense -1 pada blok koefisien defense. Bobot observasi mengikuti estimated possessions stint.",
          "Nilai lambda dipilih dengan cross-validation tiga fold yang dipisahkan berdasarkan pertandingan. Seluruh stint dari satu pertandingan selalu berada di fold yang sama agar tidak terjadi kebocoran antara training dan validation.",
        ],
        note:
          "Semua pemain pada pertandingan valid masuk fitting. Minimum menit hanya menentukan siapa yang ditampilkan, bukan siapa yang membentuk model.",
      },
      {
        title: "Mengapa disebut Estimate",
        paragraphs: [
          "Possession pertandingan dihitung dari final box score, dirata-ratakan untuk kedua tim, lalu dialokasikan ke stint berdasarkan durasi. Karena belum menggunakan batas possession aktual, metadata menyimpan possession_exact: false.",
          "ORAPM memperkirakan dampak offense, DRAPM memperkirakan pencegahan poin, dan RAPM adalah jumlah keduanya. Angka satu musim tetap sensitif terhadap sampel lineup dan korelasi pemain yang sering bermain bersama.",
        ],
        bullets: [
          "Gunakan minimum menit dan reliability sebelum membuat ranking.",
          "Bandingkan RAPM dengan BPM dan konteks peran, bukan sebagai kebenaran tunggal.",
          "Pertandingan yang gagal validasi RAPM tetap valid untuk statistik box score dan BPM.",
        ],
      },
    ],
    references: [
      {
        title: "Improved NBA Adjusted Plus-Minus Using Regularization and Out-of-Sample Testing",
        publisher: "MIT Sloan Sports Analytics Conference",
        url: "https://www.sloansportsconference.com/research-papers/improved-nba-adjusted-using-regularization-and-out-of-sample-testing",
        description:
          "Paper Joe Sill tentang regularisasi ridge dan pengujian out-of-sample yang menjadi fondasi RAPM.",
      },
    ],
  },
];

export function getInsightArticle(slug: string): InsightArticle | undefined {
  return insightArticles.find((article) => article.slug === slug);
}
