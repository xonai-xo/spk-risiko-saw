const UIModule = (() => {
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.25s ease';
      setTimeout(() => toast.remove(), 260);
    }, 3200);
  }

  function setActiveView(viewName) {
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });

    document.querySelectorAll('.view-section').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `view-${viewName}`);
    });
  }

  function toggleMobileSidebar(forceOpen = null) {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    if (!sidebar || !overlay) return;

    const shouldOpen = forceOpen !== null ? forceOpen : !sidebar.classList.contains('open');
    sidebar.classList.toggle('open', shouldOpen);
    overlay.classList.toggle('active', shouldOpen);
  }

  function getRiskBadgeClass(level) {
    switch (level) {
      case 'Ekstrem':
        return 'risk-ekstrem';
      case 'Tinggi':
        return 'risk-tinggi';
      case 'Sedang':
        return 'risk-sedang';
      default:
        return 'risk-rendah';
    }
  }

  function renderDashboard(data, sawResult) {
    const totalAlt = data.alternatives.length;
    const totalCrit = data.criteria.length;
    const totalWeight = sawResult.totalRawWeight;
    const topItem = sawResult.rankings[0] || null;

    document.getElementById('kpiTotalAlt').textContent = String(totalAlt);
    document.getElementById('kpiTotalCrit').textContent = String(totalCrit);
    document.getElementById('kpiTotalWeight').textContent = totalWeight.toFixed(4);

    const weightHint = document.getElementById('kpiWeightHint');
    if (sawResult.isZeroTotal) {
      weightHint.textContent = 'Peringatan: Total bobot bernilai 0';
    } else if (Math.abs(totalWeight - 1) < 1e-6) {
      weightHint.textContent = 'Bobot ternormalisasi (1.0000)';
    } else {
      weightHint.textContent = 'Gunakan "Normalkan Bobot" agar total 1.0000';
    }

    if (topItem) {
      document.getElementById('kpiTopAsset').textContent = `${topItem.id} — ${topItem.name}`;
      document.getElementById('kpiTopScore').textContent = `Skor Preferensi (V): ${topItem.score.toFixed(4)}`;
    } else {
      document.getElementById('kpiTopAsset').textContent = '-';
      document.getElementById('kpiTopScore').textContent = 'Skor Preferensi (V): 0.0000';
    }

    const tbody = document.getElementById('rankingTableBody');
    tbody.innerHTML = sawResult.rankings
      .map((item) => {
        const pct = Math.max(0, Math.min(100, item.score * 100));
        return `
          <tr>
            <td class="text-center"><strong>#${item.rank}</strong></td>
            <td><strong>${escapeHtml(item.id)}</strong></td>
            <td>${escapeHtml(item.name)}</td>
            <td class="text-right"><strong>${item.score.toFixed(4)}</strong></td>
            <td>
              <div class="progress-track">
                <div class="progress-fill" style="width: ${pct.toFixed(2)}%;"></div>
              </div>
            </td>
            <td class="text-center">
              <span class="badge ${getRiskBadgeClass(item.level)}">${escapeHtml(item.level)}</span>
            </td>
          </tr>
        `;
      })
      .join('');

    document.getElementById('thEkstrem').value = data.thresholds.ekstrem;
    document.getElementById('thTinggi').value = data.thresholds.tinggi;
    document.getElementById('thSedang').value = data.thresholds.sedang;
  }

  function renderCriteria(data, sawResult) {
    const tbody = document.getElementById('criteriaTableBody');
    const summary = document.getElementById('criteriaTotalSummary');
    summary.textContent = `Total Bobot Saat Ini: ${sawResult.totalRawWeight.toFixed(4)}`;

    tbody.innerHTML = data.criteria
      .map((c, idx) => {
        const normW = sawResult.weightsMap[c.id] || 0;
        const badgeClass = c.type === 'cost' ? 'badge-cost' : 'badge-benefit';
        const typeLabel = c.type === 'cost' ? 'Cost' : 'Benefit';

        return `
          <tr>
            <td><strong>${escapeHtml(c.id)}</strong></td>
            <td>${escapeHtml(c.name)}</td>
            <td class="text-center"><span class="badge ${badgeClass}">${typeLabel}</span></td>
            <td class="text-center">
              <input
                type="number"
                step="0.01"
                min="0"
                class="inline-input-sm inline-weight-input"
                data-index="${idx}"
                value="${escapeHtml(c.weight)}"
                aria-label="Bobot ${escapeHtml(c.id)}"
              />
            </td>
            <td class="text-center">${normW.toFixed(4)}</td>
            <td class="text-center">
              <div class="action-group">
                <button type="button" class="btn btn-sm btn-edit edit-crit-btn" data-index="${idx}">Edit</button>
                <button type="button" class="btn btn-sm btn-delete del-crit-btn" data-index="${idx}">Hapus</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function renderScoreInputsForm(criteria, currentScores = {}) {
    const container = document.getElementById('dynamicScoreInputs');
    if (!container) return;

    container.innerHTML = criteria
      .map((c) => {
        const val = currentScores[c.id] ?? 3;
        return `
          <div class="form-group">
            <label for="score_${escapeHtml(c.id)}">${escapeHtml(c.id)} (${escapeHtml(c.name)})</label>
            <select id="score_${escapeHtml(c.id)}" data-crit-id="${escapeHtml(c.id)}">
              <option value="1" ${val === 1 ? 'selected' : ''}>1 - Sangat Rendah</option>
              <option value="2" ${val === 2 ? 'selected' : ''}>2 - Rendah</option>
              <option value="3" ${val === 3 ? 'selected' : ''}>3 - Sedang</option>
              <option value="4" ${val === 4 ? 'selected' : ''}>4 - Tinggi</option>
              <option value="5" ${val === 5 ? 'selected' : ''}>5 - Sangat Tinggi</option>
            </select>
          </div>
        `;
      })
      .join('');
  }

  function renderAlternatives(data) {
    const thead = document.getElementById('alternativesTableHead');
    const tbody = document.getElementById('alternativesTableBody');

    const critHeaders = data.criteria
      .map((c) => `<th class="text-center">${escapeHtml(c.id)}</th>`)
      .join('');

    thead.innerHTML = `
      <tr>
        <th>Kode</th>
        <th>Nama Aset / Risiko</th>
        ${critHeaders}
        <th>Catatan Penilaian</th>
        <th class="text-center">Aksi</th>
      </tr>
    `;

    tbody.innerHTML = data.alternatives
      .map((alt, altIdx) => {
        const scoreCells = data.criteria
          .map((c) => {
            const val = alt.scores[c.id] ?? 3;
            return `
              <td class="text-center">
                <input
                  type="number"
                  min="1"
                  max="5"
                  step="1"
                  class="inline-input-sm inline-score-input"
                  data-alt-index="${altIdx}"
                  data-crit-id="${escapeHtml(c.id)}"
                  value="${val}"
                  aria-label="Skor ${escapeHtml(alt.id)} kriteria ${escapeHtml(c.id)}"
                />
              </td>
            `;
          })
          .join('');

        return `
          <tr>
            <td><strong>${escapeHtml(alt.id)}</strong></td>
            <td>${escapeHtml(alt.name)}</td>
            ${scoreCells}
            <td>${escapeHtml(alt.notes || '-')}</td>
            <td class="text-center">
              <div class="action-group">
                <button type="button" class="btn btn-sm btn-edit edit-alt-btn" data-index="${altIdx}">Edit</button>
                <button type="button" class="btn btn-sm btn-delete del-alt-btn" data-index="${altIdx}">Hapus</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function renderSawProcess(data, sawResult) {
    const xHead = document.getElementById('matrixXHead');
    const xBody = document.getElementById('matrixXBody');

    xHead.innerHTML = `
      <tr>
        <th>Kode</th>
        <th>Nama Alternatif</th>
        ${data.criteria
          .map((c) => {
            const w = sawResult.weightsMap[c.id] || 0;
            return `<th class="text-center">${escapeHtml(c.id)}<br><small>(w=${w.toFixed(4)})</small></th>`;
          })
          .join('')}
      </tr>
    `;

    xBody.innerHTML = sawResult.matrixX
      .map(
        (row) => `
        <tr>
          <td><strong>${escapeHtml(row.id)}</strong></td>
          <td>${escapeHtml(row.name)}</td>
          ${row.scores.map((s) => `<td class="text-center">${s}</td>`).join('')}
        </tr>
      `
      )
      .join('');

    const rHead = document.getElementById('matrixRHead');
    const rBody = document.getElementById('matrixRBody');

    rHead.innerHTML = `
      <tr>
        <th>Kode</th>
        <th>Nama Alternatif</th>
        ${data.criteria
          .map((c) => `<th class="text-center">r<sub>i,${escapeHtml(c.id)}</sub> (${c.type === 'cost' ? 'Cost' : 'Benefit'})</th>`)
          .join('')}
      </tr>
    `;

    rBody.innerHTML = sawResult.matrixR
      .map(
        (row) => `
        <tr>
          <td><strong>${escapeHtml(row.id)}</strong></td>
          <td>${escapeHtml(row.name)}</td>
          ${row.rValues.map((r) => `<td class="text-center">${Number(r).toFixed(4)}</td>`).join('')}
        </tr>
      `
      )
      .join('');

    const pBody = document.getElementById('processRankingBody');
    pBody.innerHTML = sawResult.rankings
      .map(
        (item) => `
        <tr>
          <td class="text-center"><strong>#${item.rank}</strong></td>
          <td><strong>${escapeHtml(item.id)}</strong></td>
          <td>${escapeHtml(item.name)}</td>
          <td class="text-right"><strong>${item.score.toFixed(4)}</strong></td>
          <td class="text-center">
            <span class="badge ${getRiskBadgeClass(item.level)}">${escapeHtml(item.level)}</span>
          </td>
        </tr>
      `
      )
      .join('');
  }

  return {
    showToast,
    setActiveView,
    toggleMobileSidebar,
    renderDashboard,
    renderCriteria,
    renderScoreInputsForm,
    renderAlternatives,
    renderSawProcess
  };
})();
