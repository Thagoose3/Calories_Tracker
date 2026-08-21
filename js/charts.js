/**
 * NutriTrack AI - Chart & Analytics Visualizations
 * Utilizes Chart.js for smooth, interactive, responsive charts
 */

const ChartsManager = {
  instances: {},

  // Colors Palette
  THEME: {
    primary: '#10b981',      // Emerald 500
    primaryLight: 'rgba(16, 185, 129, 0.15)',
    primaryBorder: '#059669',
    secondary: '#3b82f6',    // Blue 500
    secondaryLight: 'rgba(59, 130, 246, 0.15)',
    warning: '#f59e0b',      // Amber 500
    danger: '#ef4444',       // Rose 500
    purple: '#8b5cf6',       // Purple 500
    grayLine: '#e2e8f0',
    grayText: '#64748b'
  },

  /**
   * สร้างหรืออัปเดตกราฟ Calorie Intake vs Goal
   * @param {string} canvasId
   * @param {Array<{date: string, consumed: number, target: number}>} dataPoints
   */
  renderCalorieChart(canvasId, dataPoints) {
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;

    if (this.instances[canvasId]) {
      this.instances[canvasId].destroy();
    }

    const labels = dataPoints.map(d => {
      const parts = d.date.split('-');
      return `${parseInt(parts[2])}/${parseInt(parts[1])}`; // DD/MM
    });

    const consumedData = dataPoints.map(d => d.consumed);
    const targetData = dataPoints.map(d => d.target);

    // Color bars depending on whether consumed <= target
    const barColors = dataPoints.map(d => {
      if (d.consumed === 0) return 'rgba(203, 213, 225, 0.4)';
      if (d.consumed <= d.target) return 'rgba(16, 185, 129, 0.85)'; // Emerald
      if (d.consumed <= d.target * 1.15) return 'rgba(245, 158, 11, 0.85)'; // Amber
      return 'rgba(239, 68, 68, 0.85)'; // Red
    });

    this.instances[canvasId] = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'พลังงานที่ทาน (kcal)',
            data: consumedData,
            backgroundColor: barColors,
            borderRadius: 6,
            order: 2
          },
          {
            label: 'เป้าหมายประจำวัน (kcal)',
            data: targetData,
            type: 'line',
            borderColor: '#6366f1',
            borderWidth: 2,
            borderDash: [5, 5],
            pointRadius: 0,
            fill: false,
            order: 1
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            labels: {
              font: { family: "'Prompt', sans-serif", size: 12 },
              usePointStyle: true
            }
          },
          tooltip: {
            callbacks: {
              afterLabel: function(context) {
                if (context.datasetIndex === 0) {
                  const idx = context.dataIndex;
                  const item = dataPoints[idx];
                  const diff = item.consumed - item.target;
                  if (item.consumed === 0) return 'ไม่มีข้อมูลการกิน';
                  if (diff <= 0) {
                    return `✅ ภายในเป้าหมาย (เหลือ ${Math.abs(diff)} kcal)`;
                  } else {
                    return `⚠️ เกินเป้าหมาย (+${diff} kcal)`;
                  }
                }
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { font: { family: "'Prompt', sans-serif", size: 11 } }
          },
          y: {
            beginAtZero: true,
            grid: { color: 'rgba(226, 232, 240, 0.6)' },
            ticks: {
              font: { family: "'Prompt', sans-serif", size: 11 },
              callback: val => val + ' kcal'
            }
          }
        }
      }
    });
  },

  /**
   * สร้างหรืออัปเดตกราฟพัฒนาการน้ำหนัก (Weight Progression)
   * @param {string} canvasId
   * @param {Array<{date: string, weight: number}>} weightPoints
   * @param {number} targetWeight
   */
  renderWeightChart(canvasId, weightPoints, targetWeight = null) {
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;

    if (this.instances[canvasId]) {
      this.instances[canvasId].destroy();
    }

    if (!weightPoints || weightPoints.length === 0) {
      return;
    }

    const labels = weightPoints.map(d => {
      const parts = d.date.split('-');
      return `${parseInt(parts[2])}/${parseInt(parts[1])}`; // DD/MM
    });

    const weights = weightPoints.map(d => d.weight);
    const datasets = [
      {
        label: 'น้ำหนักตัวจริง (กก.)',
        data: weights,
        borderColor: '#3b82f6',
        backgroundColor: 'rgba(59, 130, 246, 0.12)',
        borderWidth: 3,
        tension: 0.35,
        fill: true,
        pointBackgroundColor: '#3b82f6',
        pointBorderColor: '#ffffff',
        pointBorderWidth: 2,
        pointRadius: 4,
        pointHoverRadius: 6
      }
    ];

    if (targetWeight && targetWeight > 0) {
      datasets.push({
        label: `เป้าหมาย (${targetWeight} กก.)`,
        data: weightPoints.map(() => targetWeight),
        borderColor: '#10b981',
        borderWidth: 2,
        borderDash: [6, 6],
        pointRadius: 0,
        fill: false
      });
    }

    const minWeight = Math.min(...weights, targetWeight || 999) - 2;
    const maxWeight = Math.max(...weights, targetWeight || 0) + 2;

    this.instances[canvasId] = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: datasets
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            labels: {
              font: { family: "'Prompt', sans-serif", size: 12 },
              usePointStyle: true
            }
          },
          tooltip: {
            callbacks: {
              label: context => `${context.dataset.label}: ${context.raw} กก.`
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { font: { family: "'Prompt', sans-serif", size: 11 } }
          },
          y: {
            min: Math.floor(minWeight),
            max: Math.ceil(maxWeight),
            grid: { color: 'rgba(226, 232, 240, 0.6)' },
            ticks: {
              font: { family: "'Prompt', sans-serif", size: 11 },
              callback: val => val + ' kg'
            }
          }
        }
      }
    });
  },

  /**
   * สร้างหรืออัปเดตกราฟสัดส่วน Macronutrients (Doughnut Chart)
   * @param {string} canvasId
   * @param {{carbs: number, protein: number, fat: number}} macros
   */
  renderMacroDoughnut(canvasId, macros) {
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;

    if (this.instances[canvasId]) {
      this.instances[canvasId].destroy();
    }

    const carbs = macros.carbs || 0;
    const protein = macros.protein || 0;
    const fat = macros.fat || 0;

    const totalGrams = carbs + protein + fat;
    const isEmpty = totalGrams === 0;

    const dataValues = isEmpty ? [1, 1, 1] : [carbs, protein, fat];
    const bgColors = isEmpty
      ? ['#e2e8f0', '#cbd5e1', '#94a3b8']
      : ['#10b981', '#3b82f6', '#f59e0b'];

    this.instances[canvasId] = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['คาร์โบไฮเดรต', 'โปรตีน', 'ไขมัน'],
        datasets: [
          {
            data: dataValues,
            backgroundColor: bgColors,
            borderWidth: 2,
            borderColor: '#ffffff',
            hoverOffset: 4
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '70%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              font: { family: "'Prompt', sans-serif", size: 12 },
              usePointStyle: true,
              padding: 14
            }
          },
          tooltip: {
            enabled: !isEmpty,
            callbacks: {
              label: function(context) {
                const val = context.raw;
                const pct = totalGrams > 0 ? Math.round((val / totalGrams) * 100) : 0;
                return ` ${context.label}: ${val}g (${pct}%)`;
              }
            }
          }
        }
      }
    });
  }
};

// Export to window
if (typeof window !== 'undefined') {
  window.ChartsManager = ChartsManager;
}
