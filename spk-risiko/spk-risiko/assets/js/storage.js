const StorageModule = (() => {
  const STORAGE_KEY = 'spk_risk_analyzer_data';
  const DEFAULT_DATA_PATH = 'data/default_data.json';

  const FALLBACK_DATA = {
    criteria: [
      { id: 'C1', name: 'Kerahasiaan', type: 'benefit', weight: 0.16 },
      { id: 'C2', name: 'Integritas', type: 'benefit', weight: 0.14 },
      { id: 'C3', name: 'Ketersediaan', type: 'benefit', weight: 0.10 },
      { id: 'C4', name: 'Kemungkinan', type: 'benefit', weight: 0.30 },
      { id: 'C5', name: 'Dampak', type: 'benefit', weight: 0.30 }
    ],
    alternatives: [
      {
        id: 'A1',
        name: 'Data Transaksi Finansial',
        scores: { C1: 5, C2: 5, C3: 4, C4: 4, C5: 5 },
        notes: 'Memuat data pembayaran sensitif; dampak kebocoran atau manipulasi sangat tinggi.'
      },
      {
        id: 'A2',
        name: 'Konfigurasi Server',
        scores: { C1: 4, C2: 4, C3: 5, C4: 3, C5: 4 },
        notes: 'Kesalahan konfigurasi port atau layanan dapat memengaruhi ketersediaan dan keamanan sistem.'
      },
      {
        id: 'A3',
        name: 'Database Pelanggan',
        scores: { C1: 5, C2: 4, C3: 4, C4: 4, C5: 4 },
        notes: 'Menyimpan data pribadi pengguna yang menjadi target utama serangan akses tidak sah.'
      },
      {
        id: 'A4',
        name: 'API Publik',
        scores: { C1: 4, C2: 4, C3: 5, C4: 5, C5: 3 },
        notes: 'Terekspos ke jaringan eksternal sehingga peluang eksploitasi dan lonjakan trafik relatif tinggi.'
      },
      {
        id: 'A5',
        name: 'Data Laporan Internal',
        scores: { C1: 3, C2: 3, C3: 3, C4: 2, C5: 3 },
        notes: 'Bersifat operasional internal dengan tingkat eksposur dan dampak risiko lebih moderat.'
      }
    ],
    thresholds: {
      ekstrem: 0.85,
      tinggi: 0.70,
      sedang: 0.50
    }
  };

  function cloneData(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function validateAndNormalizeData(raw) {
    if (!raw || typeof raw !== 'object') {
      throw new Error('Struktur data tidak valid.');
    }
    if (!Array.isArray(raw.criteria) || raw.criteria.length === 0) {
      throw new Error('Daftar kriteria tidak boleh kosong.');
    }
    if (!Array.isArray(raw.alternatives) || raw.alternatives.length === 0) {
      throw new Error('Daftar alternatif tidak boleh kosong.');
    }

    const criteria = raw.criteria.map((c, index) => {
      const id = String(c.id || `C${index + 1}`).trim();
      const name = String(c.name || `Kriteria ${index + 1}`).trim();
      const type = c.type === 'cost' ? 'cost' : 'benefit';
      const weight = Number(c.weight);
      if (!id || !name || Number.isNaN(weight) || weight < 0) {
        throw new Error(`Data kriteria pada indeks ${index} tidak valid.`);
      }
      return { id, name, type, weight };
    });

    const critIds = criteria.map((c) => c.id);

    const alternatives = raw.alternatives.map((a, index) => {
      const id = String(a.id || `A${index + 1}`).trim();
      const name = String(a.name || `Alternatif ${index + 1}`).trim();
      const notes = String(a.notes || '').trim();
      const scores = {};

      critIds.forEach((cid) => {
        const rawScore = a.scores && Object.prototype.hasOwnProperty.call(a.scores, cid)
          ? Number(a.scores[cid])
          : 3;
        if (!Number.isInteger(rawScore) || rawScore < 1 || rawScore > 5) {
          throw new Error(`Skor alternatif ${id} pada kriteria ${cid} harus bilangan bulat 1–5.`);
        }
        scores[cid] = rawScore;
      });

      return { id, name, scores, notes };
    });

    const th = raw.thresholds || FALLBACK_DATA.thresholds;
    const ekstrem = Number(th.ekstrem);
    const tinggi = Number(th.tinggi);
    const sedang = Number(th.sedang);

    if (
      [ekstrem, tinggi, sedang].some((n) => Number.isNaN(n) || n < 0 || n > 1) ||
      !(ekstrem >= tinggi && tinggi >= sedang)
    ) {
      throw new Error('Ambang batas kategori risiko harus berada di rentang 0–1 dengan urutan Ekstrem >= Tinggi >= Sedang.');
    }

    return {
      criteria,
      alternatives,
      thresholds: { ekstrem, tinggi, sedang }
    };
  }

  async function fetchDefaultData() {
    try {
      const response = await fetch(DEFAULT_DATA_PATH, { cache: 'no-store' });
      if (!response.ok) {
        return cloneData(FALLBACK_DATA);
      }
      const json = await response.json();
      return validateAndNormalizeData(json);
    } catch (_) {
      return cloneData(FALLBACK_DATA);
    }
  }

  function saveToLocalStorage(data) {
    const validated = validateAndNormalizeData(data);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(validated));
    return cloneData(validated);
  }

  async function loadData() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored || stored.trim() === '') {
      const defaults = await fetchDefaultData();
      return saveToLocalStorage(defaults);
    }

    try {
      const parsed = JSON.parse(stored);
      return validateAndNormalizeData(parsed);
    } catch (_) {
      const defaults = await fetchDefaultData();
      return saveToLocalStorage(defaults);
    }
  }

  async function resetToDefault() {
    const defaults = await fetchDefaultData();
    return saveToLocalStorage(defaults);
  }

  return {
    loadData,
    saveToLocalStorage,
    resetToDefault,
    validateAndNormalizeData
  };
})();
