const SawModule = (() => {
  function getTotalRawWeight(criteria) {
    return criteria.reduce((acc, c) => acc + (Number(c.weight) || 0), 0);
  }

  function getNormalizedWeights(criteria) {
    const total = getTotalRawWeight(criteria);
    const weightsMap = {};

    if (!Array.isArray(criteria) || criteria.length === 0 || total <= 0) {
      criteria.forEach((c) => {
        weightsMap[c.id] = 0;
      });
      return { weightsMap, totalRaw: total, isZeroTotal: true };
    }

    criteria.forEach((c) => {
      weightsMap[c.id] = (Number(c.weight) || 0) / total;
    });

    return { weightsMap, totalRaw: total, isZeroTotal: false };
  }

  function calculateSAW(data) {
    const criteria = data.criteria || [];
    const alternatives = data.alternatives || [];
    const thresholds = data.thresholds || { ekstrem: 0.85, tinggi: 0.70, sedang: 0.50 };

    const { weightsMap, totalRaw, isZeroTotal } = getNormalizedWeights(criteria);

    const matrixX = alternatives.map((alt) => ({
      id: alt.id,
      name: alt.name,
      notes: alt.notes || '',
      scores: criteria.map((c) => {
        const val = Number(alt.scores?.[c.id]);
        return Number.isFinite(val) ? val : 0;
      })
    }));

    const statsPerCriterion = {};
    criteria.forEach((c, idx) => {
      const values = matrixX.map((row) => row.scores[idx]);
      const maxVal = values.length > 0 ? Math.max(...values) : 0;
      const minVal = values.length > 0 ? Math.min(...values) : 0;
      statsPerCriterion[c.id] = { max: maxVal, min: minVal, type: c.type };
    });

    const matrixR = matrixX.map((row) => {
      const rValues = criteria.map((c, idx) => {
        const xij = row.scores[idx];
        const stat = statsPerCriterion[c.id];

        if (c.type === 'cost') {
          if (xij === 0 || stat.min === 0) return 0;
          return stat.min / xij;
        } else {
          if (stat.max === 0) return 0;
          return xij / stat.max;
        }
      });

      return {
        id: row.id,
        name: row.name,
        rValues
      };
    });

    const rankings = alternatives.map((alt, rowIdx) => {
      const rRow = matrixR[rowIdx].rValues;
      let vScore = 0;

      if (!isZeroTotal) {
        criteria.forEach((c, colIdx) => {
          const wj = weightsMap[c.id] || 0;
          const rij = rRow[colIdx] || 0;
          vScore += wj * rij;
        });
      }

      return {
        id: alt.id,
        name: alt.name,
        score: vScore,
        level: classifyRisk(vScore, thresholds)
      };
    });

    rankings.sort((a, b) => {
      const diff = b.score - a.score;
      if (Math.abs(diff) > 1e-12) {
        return diff;
      }
      return String(a.id).localeCompare(String(b.id));
    });

    rankings.forEach((item, index) => {
      item.rank = index + 1;
    });

    return {
      totalRawWeight: totalRaw,
      isZeroTotal,
      weightsMap,
      matrixX,
      matrixR,
      rankings
    };
  }

  function classifyRisk(score, thresholds) {
    const val = Number(score) || 0;
    const ek = Number(thresholds.ekstrem);
    const ti = Number(thresholds.tinggi);
    const se = Number(thresholds.sedang);

    if (val >= ek) return 'Ekstrem';
    if (val >= ti) return 'Tinggi';
    if (val >= se) return 'Sedang';
    return 'Rendah';
  }

  return {
    getTotalRawWeight,
    getNormalizedWeights,
    calculateSAW,
    classifyRisk
  };
})();
