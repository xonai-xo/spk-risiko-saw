(() => {
  let appData = null;
  let editingCriterionIndex = null;
  let editingAlternativeIndex = null;

  function refreshAll() {
    const sawResult = SawModule.calculateSAW(appData);
    UIModule.renderDashboard(appData, sawResult);
    UIModule.renderCriteria(appData, sawResult);
    UIModule.renderAlternatives(appData);
    UIModule.renderSawProcess(appData, sawResult);

    const currentScores =
      editingAlternativeIndex !== null && appData.alternatives[editingAlternativeIndex]
        ? appData.alternatives[editingAlternativeIndex].scores
        : {};
    UIModule.renderScoreInputsForm(appData.criteria, currentScores);
  }

  function persistAndRefresh(message = 'Perubahan data berhasil disimpan.') {
    appData = StorageModule.saveToLocalStorage(appData);
    refreshAll();
    if (message) {
      UIModule.showToast(message, 'success');
    }
  }

  function resetCriterionForm() {
    editingCriterionIndex = null;
    document.getElementById('criterionForm').reset();
    document.getElementById('critWeight').value = '0.10';
    document.getElementById('saveCritBtn').textContent = 'Simpan Kriteria';
    document.getElementById('cancelEditCritBtn').classList.add('hidden');
  }

  function resetAlternativeForm() {
    editingAlternativeIndex = null;
    document.getElementById('alternativeForm').reset();
    document.getElementById('saveAltBtn').textContent = 'Simpan Alternatif';
    document.getElementById('cancelEditAltBtn').classList.add('hidden');
    UIModule.renderScoreInputsForm(appData.criteria, {});
  }

  function bindNavigationEvents() {
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        UIModule.setActiveView(btn.dataset.view);
        UIModule.toggleMobileSidebar(false);
      });
    });

    document.getElementById('openSidebarBtn')?.addEventListener('click', () => {
      UIModule.toggleMobileSidebar(true);
    });

    document.getElementById('closeSidebarBtn')?.addEventListener('click', () => {
      UIModule.toggleMobileSidebar(false);
    });

    document.getElementById('sidebarOverlay')?.addEventListener('click', () => {
      UIModule.toggleMobileSidebar(false);
    });
  }

  function bindCriteriaEvents() {
    const form = document.getElementById('criterionForm');
    form.addEventListener('submit', (e) => {
      e.preventDefault();

      const id = document.getElementById('critId').value.trim();
      const name = document.getElementById('critName').value.trim();
      const type = document.getElementById('critType').value === 'cost' ? 'cost' : 'benefit';
      const weight = Number(document.getElementById('critWeight').value);

      if (!id || !name) {
        UIModule.showToast('Kode dan nama kriteria wajib diisi.', 'error');
        return;
      }
      if (Number.isNaN(weight) || weight < 0) {
        UIModule.showToast('Bobot tidak boleh negatif atau bukan angka.', 'error');
        return;
      }

      const duplicateIdx = appData.criteria.findIndex(
        (c, idx) => c.id.toLowerCase() === id.toLowerCase() && idx !== editingCriterionIndex
      );
      if (duplicateIdx !== -1) {
        UIModule.showToast(`Kode kriteria "${id}" sudah digunakan.`, 'error');
        return;
      }

      if (editingCriterionIndex !== null) {
        const oldId = appData.criteria[editingCriterionIndex].id;
        appData.criteria[editingCriterionIndex] = { id, name, type, weight };

        if (oldId !== id) {
          appData.alternatives.forEach((alt) => {
            const prevScore = alt.scores[oldId] ?? 3;
            delete alt.scores[oldId];
            alt.scores[id] = prevScore;
          });
        }
        resetCriterionForm();
        persistAndRefresh('Kriteria berhasil diperbarui.');
      } else {
        appData.criteria.push({ id, name, type, weight });
        appData.alternatives.forEach((alt) => {
          alt.scores[id] = 3;
        });
        resetCriterionForm();
        persistAndRefresh('Kriteria baru ditambahkan. Silakan tinjau skor alternatif pada kriteria tersebut.');
      }
    });

    document.getElementById('cancelEditCritBtn').addEventListener('click', resetCriterionForm);

    document.getElementById('criteriaTableBody').addEventListener('click', (e) => {
      const editBtn = e.target.closest('.edit-crit-btn');
      if (editBtn) {
        const idx = Number(editBtn.dataset.index);
        const crit = appData.criteria[idx];
        if (!crit) return;

        editingCriterionIndex = idx;
        document.getElementById('critId').value = crit.id;
        document.getElementById('critName').value = crit.name;
        document.getElementById('critType').value = crit.type;
        document.getElementById('critWeight').value = crit.weight;
        document.getElementById('saveCritBtn').textContent = 'Perbarui Kriteria';
        document.getElementById('cancelEditCritBtn').classList.remove('hidden');
        return;
      }

      const delBtn = e.target.closest('.del-crit-btn');
      if (delBtn) {
        if (appData.criteria.length <= 1) {
          UIModule.showToast('Minimal harus ada 1 kriteria aktif.', 'error');
          return;
        }
        const idx = Number(delBtn.dataset.index);
        const removed = appData.criteria[idx];
        if (!removed) return;

        appData.criteria.splice(idx, 1);
        appData.alternatives.forEach((alt) => {
          delete alt.scores[removed.id];
        });
        if (editingCriterionIndex === idx) {
          resetCriterionForm();
        }
        persistAndRefresh(`Kriteria ${removed.id} berhasil dihapus.`);
      }
    });

    document.getElementById('criteriaTableBody').addEventListener('change', (e) => {
      const weightInput = e.target.closest('.inline-weight-input');
      if (!weightInput) return;

      const idx = Number(weightInput.dataset.index);
      const newWeight = Number(weightInput.value);
      if (Number.isNaN(newWeight) || newWeight < 0) {
        UIModule.showToast('Bobot harus berupa angka >= 0.', 'error');
        refreshAll();
        return;
      }

      appData.criteria[idx].weight = newWeight;
      persistAndRefresh('Bobot kriteria diperbarui.');
    });

    document.getElementById('normalizeWeightBtn').addEventListener('click', () => {
      const total = SawModule.getTotalRawWeight(appData.criteria);
      if (total <= 0) {
        UIModule.showToast('Tidak dapat menormalkan bobot karena seluruh bobot bernilai 0.', 'error');
        return;
      }

      let runningSum = 0;
      appData.criteria.forEach((c, idx) => {
        if (idx === appData.criteria.length - 1) {
          c.weight = Number(Math.max(0, 1 - runningSum).toFixed(4));
        } else {
          const norm = Number(((Number(c.weight) || 0) / total).toFixed(4));
          c.weight = norm;
          runningSum += norm;
        }
      });

      persistAndRefresh('Seluruh bobot berhasil dinormalisasi hingga total 1.0000.');
    });
  }

  function bindAlternativeEvents() {
    const form = document.getElementById('alternativeForm');
    form.addEventListener('submit', (e) => {
      e.preventDefault();

      const id = document.getElementById('altId').value.trim();
      const name = document.getElementById('altName').value.trim();
      const notes = document.getElementById('altNotes').value.trim();

      if (!id || !name) {
        UIModule.showToast('Kode dan nama alternatif wajib diisi.', 'error');
        return;
      }

      const duplicateIdx = appData.alternatives.findIndex(
        (a, idx) => a.id.toLowerCase() === id.toLowerCase() && idx !== editingAlternativeIndex
      );
      if (duplicateIdx !== -1) {
        UIModule.showToast(`Kode alternatif "${id}" sudah digunakan.`, 'error');
        return;
      }

      const scores = {};
      for (const c of appData.criteria) {
        const inputEl = document.getElementById(`score_${c.id}`);
        const val = Number(inputEl ? inputEl.value : 3);
        if (!Number.isInteger(val) || val < 1 || val > 5) {
          UIModule.showToast(`Skor ${c.id} harus bilangan bulat antara 1 sampai 5.`, 'error');
          return;
        }
        scores[c.id] = val;
      }

      if (editingAlternativeIndex !== null) {
        appData.alternatives[editingAlternativeIndex] = { id, name, scores, notes };
        resetAlternativeForm();
        persistAndRefresh('Data alternatif berhasil diperbarui.');
      } else {
        appData.alternatives.push({ id, name, scores, notes });
        resetAlternativeForm();
        persistAndRefresh('Alternatif baru berhasil ditambahkan.');
      }
    });

    document.getElementById('cancelEditAltBtn').addEventListener('click', resetAlternativeForm);

    document.getElementById('alternativesTableBody').addEventListener('click', (e) => {
      const editBtn = e.target.closest('.edit-alt-btn');
      if (editBtn) {
        const idx = Number(editBtn.dataset.index);
        const alt = appData.alternatives[idx];
        if (!alt) return;

        editingAlternativeIndex = idx;
        document.getElementById('altId').value = alt.id;
        document.getElementById('altName').value = alt.name;
        document.getElementById('altNotes').value = alt.notes || '';
        document.getElementById('saveAltBtn').textContent = 'Perbarui Alternatif';
        document.getElementById('cancelEditAltBtn').classList.remove('hidden');
        UIModule.renderScoreInputsForm(appData.criteria, alt.scores);
        return;
      }

      const delBtn = e.target.closest('.del-alt-btn');
      if (delBtn) {
        if (appData.alternatives.length <= 1) {
          UIModule.showToast('Minimal harus ada 1 alternatif.', 'error');
          return;
        }
        const idx = Number(delBtn.dataset.index);
        const removed = appData.alternatives[idx];
        if (!removed) return;

        appData.alternatives.splice(idx, 1);
        if (editingAlternativeIndex === idx) {
          resetAlternativeForm();
        }
        persistAndRefresh(`Alternatif ${removed.id} berhasil dihapus.`);
      }
    });

    document.getElementById('alternativesTableBody').addEventListener('change', (e) => {
      const scoreInput = e.target.closest('.inline-score-input');
      if (!scoreInput) return;

      const altIdx = Number(scoreInput.dataset.altIndex);
      const critId = scoreInput.dataset.critId;
      const val = Number(scoreInput.value);

      if (!Number.isInteger(val) || val < 1 || val > 5) {
        UIModule.showToast('Skor harus bilangan bulat antara 1 sampai 5.', 'error');
        refreshAll();
        return;
      }

      appData.alternatives[altIdx].scores[critId] = val;
      persistAndRefresh(`Skor ${appData.alternatives[altIdx].id} (${critId}) diperbarui.`);
    });
  }

  function bindThresholdAndStorageEvents() {
    document.getElementById('thresholdForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const ekstrem = Number(document.getElementById('thEkstrem').value);
      const tinggi = Number(document.getElementById('thTinggi').value);
      const sedang = Number(document.getElementById('thSedang').value);

      if (
        [ekstrem, tinggi, sedang].some((v) => Number.isNaN(v) || v < 0 || v > 1) ||
        !(ekstrem >= tinggi && tinggi >= sedang)
      ) {
        UIModule.showToast('Ambang batas harus 0–1 dan berurutan Ekstrem >= Tinggi >= Sedang.', 'error');
        return;
      }

      appData.thresholds = { ekstrem, tinggi, sedang };
      persistAndRefresh('Ambang batas kategori risiko berhasil disimpan.');
    });

    document.getElementById('resetDataBtn').addEventListener('click', async () => {
      const confirmed = window.confirm(
        'Yakin ingin mereset seluruh kriteria, bobot, alternatif, skor, catatan, dan ambang batas ke data awal?'
      );
      if (!confirmed) return;

      editingCriterionIndex = null;
      editingAlternativeIndex = null;
      appData = await StorageModule.resetToDefault();
      resetCriterionForm();
      resetAlternativeForm();
      refreshAll();
      UIModule.showToast('Seluruh data berhasil dikembalikan ke konfigurasi awal.', 'success');
    });
  }

  async function init() {
    appData = await StorageModule.loadData();
    bindNavigationEvents();
    bindCriteriaEvents();
    bindAlternativeEvents();
    bindThresholdAndStorageEvents();
    refreshAll();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
