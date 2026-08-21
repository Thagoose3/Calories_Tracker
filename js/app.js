/**
 * NutriTrack AI - Main Application Controller
 * Manages State, UI Transitions, Event Listeners, and Data Binding
 */

const App = {
  state: {
    currentTab: 'dashboard',
    selectedDate: '', // Initialized to local today in init()
    activeScannedResult: null,
    currentPortionMultiplier: 1.0,
    selectedImageFile: null,
    analyticsDays: 30,
    selectedHistoryIds: new Set(),
    pendingDeleteAction: null
  },

  // Local Date Formatter (YYYY-MM-DD) avoiding UTC timezone shifts
  formatLocalDate(dateObj) {
    const d = dateObj || new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  },

  getTodayDate() {
    return this.formatLocalDate(new Date());
  },

  // Initialize App on DOM Ready
  init() {
    this.state.selectedDate = this.getTodayDate();
    this.bindEvents();
    this.loadProfileToForm();
    this.refreshAll();

    if (window.lucide) {
      lucide.createIcons();
    }
  },

  // Bind All Event Listeners
  bindEvents() {
    // Nav Tabs
    document.querySelectorAll('.nav-tab').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const tab = btn.getAttribute('data-tab');
        this.switchTab(tab);
      });
    });

    // Date Picker Controls
    const datePicker = document.getElementById('selected-date-picker');
    if (datePicker) {
      datePicker.value = this.state.selectedDate;
      datePicker.addEventListener('change', (e) => {
        this.state.selectedDate = e.target.value || this.getTodayDate();
        this.renderDashboard();
      });
    }

    document.getElementById('btn-prev-day')?.addEventListener('click', () => this.shiftDate(-1));
    document.getElementById('btn-next-day')?.addEventListener('click', () => this.shiftDate(1));
    document.getElementById('btn-set-today')?.addEventListener('click', () => {
      this.state.selectedDate = this.getTodayDate();
      if (datePicker) datePicker.value = this.state.selectedDate;
      this.renderDashboard();
    });

    // Water Tracker
    document.getElementById('btn-water-plus')?.addEventListener('click', () => this.adjustWater(250));
    document.getElementById('btn-water-minus')?.addEventListener('click', () => this.adjustWater(-250));

    // Scanner Events
    this.bindScannerEvents();

    // Profile Calculator Form Events
    this.bindProfileEvents();

    // Modals
    this.bindModalEvents();

    // Demo Data Button
    document.getElementById('btn-seed-demo')?.addEventListener('click', () => {
      this.showConfirmDeleteModal(
        'à¸¢à¸·à¸™à¸¢à¸±à¸™à¸à¸²à¸£à¹‚à¸«à¸¥à¸”à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸•à¸±à¸§à¸­à¸¢à¹ˆà¸²à¸‡ (Demo)',
        'à¸„à¸¸à¸“à¸•à¹‰à¸­à¸‡à¸à¸²à¸£à¹‚à¸«à¸¥à¸”à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸•à¸±à¸§à¸­à¸¢à¹ˆà¸²à¸‡ 30 à¸§à¸±à¸™à¹€à¸žà¸·à¹ˆà¸­à¸—à¸”à¸¥à¸­à¸‡à¸”à¸¹à¸à¸£à¸²à¸Ÿà¹à¸¥à¸°à¸ªà¸–à¸´à¸•à¸´à¸«à¸£à¸·à¸­à¹„à¸¡à¹ˆ? (à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸šà¸±à¸™à¸—à¸¶à¸à¸›à¸±à¸ˆà¸ˆà¸¸à¸šà¸±à¸™à¸ˆà¸°à¸–à¸¹à¸à¹à¸—à¸™à¸—à¸µà¹ˆ)',
        () => {
          Storage.seedDemoData();
          this.state.selectedHistoryIds.clear();
          this.loadProfileToForm();
          this.refreshAll();
          this.showToast('à¹‚à¸«à¸¥à¸”à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸•à¸±à¸§à¸­à¸¢à¹ˆà¸²à¸‡ 30 à¸§à¸±à¸™à¹€à¸£à¸µà¸¢à¸šà¸£à¹‰à¸­à¸¢à¹à¸¥à¹‰à¸§!', 'success');
        }
      );
    });

    // Analytics Range Buttons
    document.querySelectorAll('.btn-analytics-range').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.btn-analytics-range').forEach(b => {
          b.classList.remove('active', 'bg-white', 'text-emerald-700', 'shadow-sm');
          b.classList.add('text-slate-600');
        });
        btn.classList.add('active', 'bg-white', 'text-emerald-700', 'shadow-sm');
        btn.classList.remove('text-slate-600');
        this.state.analyticsDays = parseInt(btn.getAttribute('data-days')) || 30;
        this.renderAnalytics();
      });
    });

    // Search History Table
    document.getElementById('input-search-history')?.addEventListener('input', (e) => {
      this.renderHistoryTable(e.target.value);
    });

    // Select All History Checkbox
    document.getElementById('check-select-all-history')?.addEventListener('change', (e) => {
      const isChecked = e.target.checked;
      const checkboxes = document.querySelectorAll('.check-history-item');
      checkboxes.forEach(cb => {
        cb.checked = isChecked;
        const id = cb.getAttribute('data-id');
        if (id) {
          if (isChecked) {
            this.state.selectedHistoryIds.add(id);
          } else {
            this.state.selectedHistoryIds.delete(id);
          }
        }
      });
      this.updateBatchActionsBar();
    });

    // Batch Delete Action Button
    document.getElementById('btn-batch-delete')?.addEventListener('click', () => {
      const count = this.state.selectedHistoryIds.size;
      if (count === 0) return;

      this.showConfirmDeleteModal(
        `à¸¢à¸·à¸™à¸¢à¸±à¸™à¸à¸²à¸£à¸¥à¸š ${count} à¸£à¸²à¸¢à¸à¸²à¸£à¸—à¸µà¹ˆà¹€à¸¥à¸·à¸­à¸`,
        `à¸„à¸¸à¸“à¸•à¹‰à¸­à¸‡à¸à¸²à¸£à¸¥à¸šà¸£à¸²à¸¢à¸à¸²à¸£à¸­à¸²à¸«à¸²à¸£à¸—à¸µà¹ˆà¹€à¸¥à¸·à¸­à¸à¸—à¸±à¹‰à¸‡à¸«à¸¡à¸” ${count} à¸£à¸²à¸¢à¸à¸²à¸£à¹ƒà¸Šà¹ˆà¸«à¸£à¸·à¸­à¹„à¸¡à¹ˆ? à¸à¸²à¸£à¸à¸£à¸°à¸—à¸³à¸™à¸µà¹‰à¹„à¸¡à¹ˆà¸ªà¸²à¸¡à¸²à¸£à¸–à¸¢à¹‰à¸­à¸™à¸à¸¥à¸±à¸šà¹„à¸”à¹‰`,
        () => {
          Storage.deleteMeals(Array.from(this.state.selectedHistoryIds));
          this.state.selectedHistoryIds.clear();
          this.refreshAll();
          this.showToast(`à¸¥à¸šà¸£à¸²à¸¢à¸à¸²à¸£à¸­à¸²à¸«à¸²à¸£ ${count} à¸£à¸²à¸¢à¸à¸²à¸£à¹€à¸£à¸µà¸¢à¸šà¸£à¹‰à¸­à¸¢à¹à¸¥à¹‰à¸§`, 'success');
        }
      );
    });

    // Confirm Delete Action Button inside Modal
    document.getElementById('btn-confirm-delete-action')?.addEventListener('click', () => {
      if (typeof this.state.pendingDeleteAction === 'function') {
        this.state.pendingDeleteAction();
        this.state.pendingDeleteAction = null;
      }
      document.getElementById('modal-confirm-delete')?.classList.add('hidden');
    });
  },

  // Switch Main Navigation Tab
  switchTab(tabName) {
    this.state.currentTab = tabName;

    // Update Nav buttons
    document.querySelectorAll('.nav-tab').forEach(btn => {
      const isTarget = btn.getAttribute('data-tab') === tabName;
      if (isTarget) {
        btn.classList.add('active', 'text-emerald-700', 'bg-emerald-50');
        btn.classList.remove('text-slate-600');
      } else {
        btn.classList.remove('active', 'text-emerald-700', 'bg-emerald-50');
        btn.classList.add('text-slate-600');
      }
    });

    // Toggle Section Views
    document.querySelectorAll('.tab-view').forEach(view => {
      view.classList.add('hidden');
    });

    const targetView = document.getElementById(`view-${tabName}`);
    if (targetView) {
      targetView.classList.remove('hidden');
    }

    // Refresh specific view
    if (tabName === 'dashboard') {
      this.renderDashboard();
    } else if (tabName === 'analytics') {
      this.renderAnalytics();
    } else if (tabName === 'profile') {
      this.loadProfileToForm();
      this.recalculateProfileForm();
    }

    if (window.lucide) {
      lucide.createIcons();
    }
  },

  // Shift selected date by delta days
  shiftDate(delta) {
    const parts = (this.state.selectedDate || this.getTodayDate()).split('-').map(Number);
    const curr = new Date(parts[0], parts[1] - 1, parts[2]);
    curr.setDate(curr.getDate() + delta);
    this.state.selectedDate = this.formatLocalDate(curr);
    const datePicker = document.getElementById('selected-date-picker');
    if (datePicker) datePicker.value = this.state.selectedDate;
    this.renderDashboard();
  },

  // Refresh All Application Views
  refreshAll() {
    this.renderDashboard();
    this.renderAnalytics();
    if (window.lucide) {
      lucide.createIcons();
    }
  },

  // =========================================================================
  // DASHBOARD RENDERING
  // =========================================================================
  renderDashboard() {
    const profile = Storage.getProfile();
    const bmr = Calculator.calculateBMR(profile.gender, profile.weight, profile.height, profile.age);
    const tdee = Calculator.calculateTDEE(bmr, profile.activityLevel);
    const targetCalories = Calculator.calculateTargetCalories(tdee, profile.goal, profile.customTarget);
    const targetMacros = Calculator.calculateMacros(targetCalories, profile.macroPreset, profile.weight);

    const meals = Storage.getMealsByDate(this.state.selectedDate);
    const budget = Calculator.calculateDailyBudget(targetCalories, meals);

    // Update Quick Profile Box
    document.getElementById('dash-weight').textContent = profile.weight.toFixed(1);
    const bmiData = Calculator.calculateBMI(profile.weight, profile.height);
    document.getElementById('dash-bmi').textContent = bmiData.bmi;
    document.getElementById('dash-bmr').textContent = bmr.toLocaleString();
    document.getElementById('dash-tdee').textContent = targetCalories.toLocaleString();

    // Update Hero Calorie Ring
    document.getElementById('val-target-kcal').textContent = targetCalories.toLocaleString();
    document.getElementById('val-consumed-kcal').textContent = budget.consumed.toLocaleString();
    document.getElementById('val-consumed-percent').textContent = `${budget.rawPercentage}%`;

    const remainingValEl = document.getElementById('val-remaining-kcal');
    const remainingLabelEl = document.getElementById('label-remaining-title');
    const budgetStatusBadge = document.getElementById('badge-budget-status');
    const adviceBox = document.getElementById('box-remaining-tip');
    const adviceText = document.getElementById('text-remaining-advice');
    const progressCircle = document.getElementById('calorie-progress-circle');

    const circumference = 251.2;
    const progressPct = Math.min(budget.rawPercentage, 100);
    const offset = circumference - (circumference * (progressPct / 100));
    progressCircle.style.strokeDashoffset = offset;

    if (budget.isOver) {
      const overAmount = Math.abs(budget.remaining);
      remainingLabelEl.textContent = 'à¹€à¸à¸´à¸™à¹€à¸›à¹‰à¸²à¸«à¸¡à¸²à¸¢à¹„à¸›';
      remainingLabelEl.className = 'text-xs font-semibold text-rose-500';
      remainingValEl.textContent = `+${overAmount.toLocaleString()}`;
      remainingValEl.className = 'text-3xl font-extrabold tracking-tight text-rose-600';
      progressCircle.setAttribute('stroke', '#ef4444');

      budgetStatusBadge.textContent = 'à¹€à¸à¸´à¸™à¹€à¸›à¹‰à¸²à¸«à¸¡à¸²à¸¢';
      budgetStatusBadge.className = 'px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200';

      adviceBox.className = 'p-3 rounded-2xl bg-rose-50/80 border border-rose-200 text-rose-950 text-xs flex items-start space-x-2';
      adviceText.textContent = `à¸§à¸±à¸™à¸™à¸µà¹‰à¸„à¸¸à¸“à¹„à¸”à¹‰à¸£à¸±à¸šà¸žà¸¥à¸±à¸‡à¸‡à¸²à¸™à¹€à¸à¸´à¸™à¹€à¸›à¹‰à¸²à¸«à¸¡à¸²à¸¢à¹„à¸› ${overAmount} kcal à¸¥à¸­à¸‡à¹€à¸žà¸´à¹ˆà¸¡à¸à¸²à¸£à¸‚à¸¢à¸±à¸šà¸£à¹ˆà¸²à¸‡à¸à¸²à¸¢à¸«à¸£à¸·à¸­à¹€à¸”à¸´à¸™à¹€à¸£à¹‡à¸§à¹€à¸žà¸·à¹ˆà¸­à¹€à¸œà¸²à¸œà¸¥à¸²à¸à¸ªà¹ˆà¸§à¸™à¹€à¸à¸´à¸™`;
    } else {
      remainingLabelEl.textContent = 'à¸—à¸²à¸™à¹„à¸”à¹‰à¸­à¸µà¸';
      remainingLabelEl.className = 'text-xs font-medium text-slate-500';
      remainingValEl.textContent = budget.remaining.toLocaleString();
      remainingValEl.className = 'text-3xl font-extrabold tracking-tight text-slate-800';
      progressCircle.setAttribute('stroke', '#10b981');

      budgetStatusBadge.textContent = budget.consumed === 0 ? 'à¸¢à¸±à¸‡à¹„à¸¡à¹ˆà¸¡à¸µà¸‚à¹‰à¸­à¸¡à¸¹à¸¥' : 'à¸„à¸§à¸šà¸„à¸¸à¸¡à¹„à¸”à¹‰à¸”à¸µ';
      budgetStatusBadge.className = 'px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200';

      adviceBox.className = 'p-3 rounded-2xl bg-emerald-50/80 border border-emerald-200 text-emerald-950 text-xs flex items-start space-x-2';
      if (budget.remaining > 500) {
        adviceText.textContent = `à¸„à¸¸à¸“à¸¢à¸±à¸‡à¸¡à¸µà¸žà¸¥à¸±à¸‡à¸‡à¸²à¸™à¹€à¸«à¸¥à¸·à¸­ ${budget.remaining} kcal à¸ªà¸³à¸«à¸£à¸±à¸šà¸¡à¸·à¹‰à¸­à¸•à¹ˆà¸­à¹„à¸› à¹€à¸¥à¸·à¸­à¸à¸­à¸²à¸«à¸²à¸£à¸—à¸µà¹ˆà¸¡à¸µà¹‚à¸›à¸£à¸•à¸µà¸™à¹à¸¥à¸°à¸œà¸±à¸à¹€à¸žà¸·à¹ˆà¸­à¸„à¸§à¸²à¸¡à¸­à¸´à¹ˆà¸¡`;
      } else if (budget.remaining > 0) {
        adviceText.textContent = `à¹€à¸«à¸¥à¸·à¸­à¸žà¸¥à¸±à¸‡à¸‡à¸²à¸™à¸­à¸µà¸ ${budget.remaining} kcal à¹ƒà¸à¸¥à¹‰à¸–à¸¶à¸‡à¹€à¸›à¹‰à¸²à¸«à¸¡à¸²à¸¢à¸›à¸£à¸°à¸ˆà¸³à¸§à¸±à¸™à¹à¸¥à¹‰à¸§`;
      } else {
        adviceText.textContent = `à¸¢à¸´à¸™à¸”à¸µà¸”à¹‰à¸§à¸¢! à¸„à¸¸à¸“à¸—à¸²à¸™à¹„à¸”à¹‰à¸„à¸£à¸šà¸•à¸²à¸¡à¹€à¸›à¹‰à¸²à¸«à¸¡à¸²à¸¢à¸žà¸­à¸”à¸µà¸­à¸¢à¹ˆà¸²à¸‡à¸ªà¸¡à¸”à¸¸à¸¥`;
      }
    }

    // Update Macro Progress Bars
    document.getElementById('macro-carbs-cur').textContent = budget.macros.carbs;
    document.getElementById('macro-carbs-target').textContent = targetMacros.carbs;
    const carbPct = Math.min(Math.round((budget.macros.carbs / targetMacros.carbs) * 100), 100);
    document.getElementById('bar-macro-carbs').style.width = `${carbPct}%`;

    document.getElementById('macro-protein-cur').textContent = budget.macros.protein;
    document.getElementById('macro-protein-target').textContent = targetMacros.protein;
    const proteinPct = Math.min(Math.round((budget.macros.protein / targetMacros.protein) * 100), 100);
    document.getElementById('bar-macro-protein').style.width = `${proteinPct}%`;

    document.getElementById('macro-fat-cur').textContent = budget.macros.fat;
    document.getElementById('macro-fat-target').textContent = targetMacros.fat;
    const fatPct = Math.min(Math.round((budget.macros.fat / targetMacros.fat) * 100), 100);
    document.getElementById('bar-macro-fat').style.width = `${fatPct}%`;

    // Render Water Tracker
    this.renderWaterWidget(profile.weight);

    // Render Meal Categories
    this.renderMealCategories(meals);

    if (window.lucide) {
      lucide.createIcons();
    }
  },

  // Render Meal Categories (Breakfast, Lunch, Dinner, Snack)
  renderMealCategories(meals) {
    const categories = ['breakfast', 'lunch', 'dinner', 'snack'];
    let totalCount = meals.length;
    document.getElementById('dash-total-items-count').textContent = `à¸£à¸§à¸¡ ${totalCount} à¸£à¸²à¸¢à¸à¸²à¸£`;

    categories.forEach(cat => {
      const catMeals = meals.filter(m => m.mealType === cat);
      const container = document.getElementById(`list-${cat}`);
      const kcalTotalEl = document.getElementById(`kcal-${cat}`);

      const totalKcal = catMeals.reduce((sum, m) => sum + (Number(m.calories) || 0), 0);
      if (kcalTotalEl) kcalTotalEl.textContent = totalKcal.toLocaleString();

      if (!container) return;

      if (catMeals.length === 0) {
        container.innerHTML = `
          <div class="text-center py-3 text-slate-300 text-xs">
            à¸¢à¸±à¸‡à¹„à¸¡à¹ˆà¸¡à¸µà¸£à¸²à¸¢à¸à¸²à¸£à¹ƒà¸™à¸¡à¸·à¹‰à¸­à¸™à¸µà¹‰
          </div>
        `;
      } else {
        container.innerHTML = catMeals.map(meal => `
          <div class="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100 hover:border-slate-200 transition group">
            <div class="flex items-center space-x-2.5 overflow-hidden">
              <div class="w-8 h-8 rounded-lg bg-emerald-100/60 text-emerald-700 flex items-center justify-center flex-shrink-0 text-xs font-bold">
                ${meal.portion ? `${meal.portion}x` : '1x'}
              </div>
              <div class="truncate">
                <p class="text-xs font-bold text-slate-800 truncate">${meal.foodName}</p>
                <p class="text-[10px] text-slate-400">
                  C: ${meal.carbs || 0}g â€¢ P: ${meal.protein || 0}g â€¢ F: ${meal.fat || 0}g
                </p>
              </div>
            </div>

            <div class="flex items-center space-x-2 flex-shrink-0">
              <span class="text-xs font-extrabold text-slate-700">${meal.calories} <span class="text-[10px] font-normal text-slate-400">kcal</span></span>
              <button onclick="App.deleteMeal('${meal.id}')" class="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 opacity-80 group-hover:opacity-100 transition" title="à¸¥à¸šà¸£à¸²à¸¢à¸à¸²à¸£">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              </button>
            </div>
          </div>
        `).join('');
      }
    });
  },

  // Render Water Tracker Widget
  renderWaterWidget(weight) {
    const targetWater = Calculator.calculateDailyWater(weight);
    const currentWater = Storage.getWaterByDate(this.state.selectedDate);

    document.getElementById('dash-water-target').textContent = targetWater.toLocaleString();
    document.getElementById('dash-water-cur').textContent = currentWater.toLocaleString();

    const glassCount = 8;
    const waterPerGlass = targetWater / glassCount;
    const filledGlasses = Math.floor(currentWater / 250);

    const iconsContainer = document.getElementById('water-glasses-icons');
    if (iconsContainer) {
      let html = '';
      for (let i = 0; i < glassCount; i++) {
        const isFilled = i < filledGlasses;
        html += `
          <div class="w-5 h-7 rounded-sm border ${isFilled ? 'bg-sky-400 border-sky-500 shadow-sm' : 'bg-slate-100 border-slate-200'} transition-all duration-300"></div>
        `;
      }
      iconsContainer.innerHTML = html;
    }
  },

  // Adjust Water (ml)
  adjustWater(deltaMl) {
    const current = Storage.getWaterByDate(this.state.selectedDate);
    const updated = Math.max(0, current + deltaMl);
    Storage.setWater(this.state.selectedDate, updated);
    this.renderWaterWidget(Storage.getProfile().weight);
  },

  // Show Modern Confirm Delete Modal
  showConfirmDeleteModal(title, desc, onConfirm) {
    this.state.pendingDeleteAction = onConfirm;
    const titleEl = document.getElementById('modal-confirm-title');
    const descEl = document.getElementById('modal-confirm-desc');
    if (titleEl) titleEl.textContent = title;
    if (descEl) descEl.textContent = desc;
    document.getElementById('modal-confirm-delete')?.classList.remove('hidden');
    if (window.lucide) lucide.createIcons();
  },

  // Update Batch Actions Toolbar & Select All state
  updateBatchActionsBar() {
    const count = this.state.selectedHistoryIds.size;
    const batchBox = document.getElementById('box-batch-actions');
    const batchCountEl = document.getElementById('val-batch-count');
    const selectAllCb = document.getElementById('check-select-all-history');

    if (batchCountEl) batchCountEl.textContent = count;

    if (count > 0) {
      batchBox?.classList.remove('hidden');
      batchBox?.classList.add('flex');
    } else {
      batchBox?.classList.add('hidden');
      batchBox?.classList.remove('flex');
    }

    // Update Select All Checkbox state
    const allItemCheckboxes = document.querySelectorAll('.check-history-item');
    if (allItemCheckboxes.length > 0 && selectAllCb) {
      const allChecked = Array.from(allItemCheckboxes).every(cb => cb.checked);
      selectAllCb.checked = allChecked;
      selectAllCb.indeterminate = !allChecked && count > 0;
    } else if (selectAllCb) {
      selectAllCb.checked = false;
      selectAllCb.indeterminate = false;
    }
  },

  // Delete Meal with confirmation popup
  deleteMeal(id) {
    const meals = Storage.getMeals();
    const target = meals.find(m => m.id === id);
    const name = target ? target.foodName : 'à¸£à¸²à¸¢à¸à¸²à¸£à¸­à¸²à¸«à¸²à¸£à¸™à¸µà¹‰';
    const cal = target ? ` (${target.calories} kcal)` : '';

    this.showConfirmDeleteModal(
      `à¸¢à¸·à¸™à¸¢à¸±à¸™à¸à¸²à¸£à¸¥à¸š "${name}"`,
      `à¸„à¸¸à¸“à¸•à¹‰à¸­à¸‡à¸à¸²à¸£à¸¥à¸šà¸£à¸²à¸¢à¸à¸²à¸£ "${name}"${cal} à¹ƒà¸Šà¹ˆà¸«à¸£à¸·à¸­à¹„à¸¡à¹ˆ? à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸ˆà¸°à¸–à¸¹à¸à¸¥à¸šà¸­à¸­à¸à¸ˆà¸²à¸à¸£à¸°à¸šà¸šà¹à¸¥à¸°à¹„à¸¡à¹ˆà¸ªà¸²à¸¡à¸²à¸£à¸–à¸¢à¹‰à¸­à¸™à¸à¸¥à¸±à¸šà¹„à¸”à¹‰`,
      () => {
        Storage.deleteMeal(id);
        this.state.selectedHistoryIds.delete(id);
        this.refreshAll();
        this.showToast(`à¸¥à¸šà¸£à¸²à¸¢à¸à¸²à¸£ "${name}" à¹à¸¥à¹‰à¸§`, 'info');
      }
    );
  },

  // =========================================================================
  // AI SCANNER & FOOD RECOGNITION
  // =========================================================================
  bindScannerEvents() {
    const fileInput = document.getElementById('file-input-food');
    const cameraInput = document.getElementById('camera-input-food');
    const dropzone = document.getElementById('dropzone');
    const btnTriggerUpload = document.getElementById('btn-trigger-upload');
    const btnTriggerCamera = document.getElementById('btn-trigger-camera');
    const btnClearImage = document.getElementById('btn-clear-image');
    const btnAnalyze = document.getElementById('btn-analyze-food');
    const btnSaveMeal = document.getElementById('btn-save-scanned-meal');

    btnTriggerUpload?.addEventListener('click', () => fileInput?.click());
    
    // Robust camera trigger with fallback across all mobile brands
    const openCamera = () => {
      if (cameraInput) {
        try {
          cameraInput.click();
        } catch (err) {
          fileInput?.click();
        }
      } else {
        fileInput?.click();
      }
    };

    btnTriggerCamera?.addEventListener('click', openCamera);

    // Global Clipboard Paste (Ctrl+V or mobile paste) for instant image scan
    window.addEventListener('paste', (e) => {
      const items = e.clipboardData?.items;
      if (items) {
        for (let i = 0; i < items.length; i++) {
          if (items[i].type.indexOf('image') !== -1) {
            const blob = items[i].getAsFile();
            if (blob) {
              this.handleImageSelected(blob);
              this.switchTab('scanner');
              this.showToast('à¹‚à¸«à¸¥à¸”à¸ à¸²à¸žà¸­à¸²à¸«à¸²à¸£à¸ˆà¸²à¸à¸„à¸¥à¸´à¸›à¸šà¸­à¸£à¹Œà¸”à¹à¸¥à¹‰à¸§!', 'info');
              break;
            }
          }
        }
      }
    });

    fileInput?.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        this.handleImageSelected(e.target.files[0]);
      }
    });

    cameraInput?.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        this.handleImageSelected(e.target.files[0]);
      }
    });

    // Drag & Drop
    dropzone?.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('dragover');
    });

    dropzone?.addEventListener('dragleave', () => {
      dropzone.classList.remove('dragover');
    });

    dropzone?.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        this.handleImageSelected(e.dataTransfer.files[0]);
      }
    });

    dropzone?.addEventListener('click', (e) => {
      if (e.target !== btnClearImage && !this.state.selectedImageFile) {
        fileInput?.click();
      }
    });

    btnClearImage?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.clearSelectedImage();
    });

    // Quick Sample Food Chips
    document.querySelectorAll('.btn-sample-food').forEach(btn => {
      btn.addEventListener('click', () => {
        const foodName = btn.getAttribute('data-name');
        document.getElementById('input-custom-note').value = foodName;
        this.executeAnalyze(foodName);
      });
    });

    // Analyze Button
    btnAnalyze?.addEventListener('click', () => {
      const note = document.getElementById('input-custom-note')?.value || '';
      this.executeAnalyze(note);
    });

    // Portion Size Multipliers
    document.querySelectorAll('.btn-portion').forEach(btn => {
      btn.addEventListener('click', () => {
        const mult = parseFloat(btn.getAttribute('data-mult')) || 1.0;
        this.setPortionMultiplier(mult);
      });
    });

    // Live Macro & Calorie Editing on AI Result Card
    const updateCardKcalFromMacros = () => {
      const carbs = parseFloat(document.getElementById('res-carbs-input')?.value) || 0;
      const protein = parseFloat(document.getElementById('res-protein-input')?.value) || 0;
      const fat = parseFloat(document.getElementById('res-fat-input')?.value) || 0;

      const carbKcal = carbs * 4;
      const protKcal = protein * 4;
      const fatKcal = fat * 9;
      const totalKcal = Math.round(carbKcal + protKcal + fatKcal);

      const carbEl = document.getElementById('res-carbs-kcal');
      if (carbEl) carbEl.textContent = `${carbKcal} kcal`;

      const protEl = document.getElementById('res-protein-kcal');
      if (protEl) protEl.textContent = `${protKcal} kcal`;

      const fatEl = document.getElementById('res-fat-kcal');
      if (fatEl) fatEl.textContent = `${fatKcal} kcal`;

      const calInput = document.getElementById('res-calories-input');
      if (calInput && totalKcal > 0) calInput.value = totalKcal;
    };

    document.getElementById('res-carbs-input')?.addEventListener('input', updateCardKcalFromMacros);
    document.getElementById('res-protein-input')?.addEventListener('input', updateCardKcalFromMacros);
    document.getElementById('res-fat-input')?.addEventListener('input', updateCardKcalFromMacros);

    // Save Scanned Meal
    btnSaveMeal?.addEventListener('click', () => {
      this.saveActiveScannedMeal();
    });
  },

  // Image Selected Handler
  handleImageSelected(file) {
    this.state.selectedImageFile = file;
    const previewContainer = document.getElementById('scanner-preview-container');
    const imagePreview = document.getElementById('scanner-image-preview');
    const placeholder = document.getElementById('scanner-placeholder');

    const reader = new FileReader();
    reader.onload = (e) => {
      imagePreview.src = e.target.result;
      previewContainer.classList.remove('hidden');
      placeholder.classList.add('hidden');
    };
    reader.readAsDataURL(file);
  },

  // Clear Selected Image
  clearSelectedImage() {
    this.state.selectedImageFile = null;
    const previewContainer = document.getElementById('scanner-preview-container');
    const placeholder = document.getElementById('scanner-placeholder');
    const fileInput = document.getElementById('file-input-food');
    const cameraInput = document.getElementById('camera-input-food');

    if (previewContainer) previewContainer.classList.add('hidden');
    if (placeholder) placeholder.classList.remove('hidden');
    if (fileInput) fileInput.value = '';
    if (cameraInput) cameraInput.value = '';
  },

  // Execute AI Analysis
  async executeAnalyze(customNote = '') {
    const emptyState = document.getElementById('analysis-empty-state');
    const loadingState = document.getElementById('analysis-loading-state');
    const resultCard = document.getElementById('analysis-result-card');
    const scannerLine = document.getElementById('scanner-line');

    emptyState.classList.add('hidden');
    resultCard.classList.add('hidden');
    loadingState.classList.remove('hidden');
    if (scannerLine) scannerLine.classList.remove('hidden');

    try {
      let imageInput = this.state.selectedImageFile;

      // If no file selected, create a dummy placeholder image for test
      if (!imageInput) {
        imageInput = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
      }

      const result = await GeminiService.analyzeFoodImage(imageInput, customNote);
      this.state.activeScannedResult = result;
      this.state.currentPortionMultiplier = 1.0;

      this.populateAnalysisResult(result);

      loadingState.classList.add('hidden');
      resultCard.classList.remove('hidden');
      if (scannerLine) scannerLine.classList.add('hidden');

      if (result.warning) {
        this.showToast(result.warning, 'info');
      } else {
        this.showToast(`à¸§à¸´à¹€à¸„à¸£à¸²à¸°à¸«à¹Œà¸­à¸²à¸«à¸²à¸£à¸ªà¸³à¹€à¸£à¹‡à¸ˆ: ${result.foodName}`, 'success');
      }

    } catch (err) {
      console.error(err);
      loadingState.classList.add('hidden');
      emptyState.classList.remove('hidden');
      if (scannerLine) scannerLine.classList.add('hidden');
      this.showToast('à¹€à¸à¸´à¸”à¸‚à¹‰à¸­à¸œà¸´à¸”à¸žà¸¥à¸²à¸”à¹ƒà¸™à¸à¸²à¸£à¸§à¸´à¹€à¸„à¸£à¸²à¸°à¸«à¹Œ: ' + err.message, 'error');
    }
  },

  // Populate Analysis Result to UI Card
  populateAnalysisResult(result) {
    const mult = this.state.currentPortionMultiplier;
    
    // Save ingredients breakdown to state
    this.state.currentIngredientsBreakdown = result.ingredientsBreakdown || [];

    const nameInput = document.getElementById('res-food-name-input');
    if (nameInput) nameInput.value = result.foodName || 'à¸­à¸²à¸«à¸²à¸£à¸—à¸µà¹ˆà¸•à¸£à¸§à¸ˆà¸žà¸š';
    
    const sourceBadge = document.getElementById('res-source-badge');
            if (result.source === 'gemini_api') {
      sourceBadge.textContent = result.model || 'Gemini 2.5 Flash';
      sourceBadge.className = 'text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold';
    } else {
      sourceBadge.textContent = result.userNoteApplied ? 'Smart AI (à¸„à¸³à¸™à¸§à¸“à¸•à¸²à¸¡à¹€à¸¡à¸™à¸¹à¸—à¸µà¹ˆà¸„à¸¸à¸“à¸£à¸°à¸šà¸¸)' : 'Smart AI Simulator';
      sourceBadge.className = 'text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-semibold';
    }

    // Detailed Per-Ingredient Breakdown Cards
    const breakdownContainer = document.getElementById('res-ingredients-breakdown-list');
    if (breakdownContainer) {
      if (this.state.currentIngredientsBreakdown && this.state.currentIngredientsBreakdown.length > 0) {
        breakdownContainer.innerHTML = this.state.currentIngredientsBreakdown.map(ing => {
          const itemCal = Math.round((ing.calories || 0) * mult);
          const itemC = Math.round((ing.carbs || 0) * mult * 10) / 10;
          const itemP = Math.round((ing.protein || 0) * mult * 10) / 10;
          const itemF = Math.round((ing.fat || 0) * mult * 10) / 10;
          const itemGrams = ing.grams ? `~${Math.round(ing.grams * mult)}g` : '';

          return `
            <div class="p-2.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between text-xs hover:border-emerald-200 transition">
              <div class="flex-1 pr-2">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="font-bold text-slate-800">${ing.name}</span>
                  <span class="text-[11px] text-slate-500 font-normal">${ing.portion || ''} ${itemGrams ? `(${itemGrams})` : ''}</span>
                </div>
                <div class="flex items-center gap-2 text-[10px] mt-1 flex-wrap">
                  <span class="px-1.5 py-0.5 rounded-md bg-emerald-100/80 text-emerald-800 font-semibold">à¸„à¸²à¸£à¹Œà¸š ${itemC}g</span>
                  <span class="px-1.5 py-0.5 rounded-md bg-blue-100/80 text-blue-800 font-semibold">à¹‚à¸›à¸£à¸•à¸µà¸™ ${itemP}g</span>
                  <span class="px-1.5 py-0.5 rounded-md bg-amber-100/80 text-amber-800 font-semibold">à¹„à¸‚à¸¡à¸±à¸™ ${itemF}g</span>
                </div>
              </div>
              <div class="text-right flex-shrink-0 bg-white px-2.5 py-1 rounded-xl border border-slate-200 shadow-2xs">
                <span class="font-extrabold text-emerald-700 text-sm">${itemCal}</span>
                <span class="text-[10px] text-slate-400 block font-medium">kcal</span>
              </div>
            </div>
          `;
        }).join('');
      } else {
        breakdownContainer.innerHTML = `<p class="text-[11px] text-slate-400 italic">à¸„à¸³à¸™à¸§à¸“à¹à¸šà¸šà¸£à¸§à¸¡à¹€à¸›à¹‡à¸™ 1 à¸¡à¸·à¹‰à¸­à¸¡à¸²à¸•à¸£à¸à¸²à¸™</p>`;
      }
    }

    // Ingredients
    const tagsContainer = document.getElementById('res-ingredients-container');
    if (tagsContainer) {
      if (Array.isArray(result.ingredients) && result.ingredients.length > 0) {
        tagsContainer.innerHTML = result.ingredients.map(ing => `
          <span class="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium">${ing}</span>
        `).join('');
      } else {
        tagsContainer.innerHTML = '<span class="text-xs text-slate-400">à¸£à¸°à¸šà¸¸à¸•à¸²à¸¡à¸ à¸²à¸žà¸­à¸²à¸«à¸²à¸£</span>';
      }
    }

    const calVal = Math.round((result.estimatedCalories || 0) * mult);
    const carbVal = Math.round((result.carbs || 0) * mult * 10) / 10;
    const protVal = Math.round((result.protein || 0) * mult * 10) / 10;
    const fatVal = Math.round((result.fat || 0) * mult * 10) / 10;

    const calInput = document.getElementById('res-calories-input');
    if (calInput) calInput.value = calVal;

    const carbInput = document.getElementById('res-carbs-input');
    if (carbInput) carbInput.value = carbVal;

    const protInput = document.getElementById('res-protein-input');
    if (protInput) protInput.value = protVal;

    const fatInput = document.getElementById('res-fat-input');
    if (fatInput) fatInput.value = fatVal;

    // Macro kcal labels
    const carbKcalEl = document.getElementById('res-carbs-kcal');
    if (carbKcalEl) carbKcalEl.textContent = `${Math.round(carbVal * 4)} kcal`;

    const protKcalEl = document.getElementById('res-protein-kcal');
    if (protKcalEl) protKcalEl.textContent = `${Math.round(protVal * 4)} kcal`;

    const fatKcalEl = document.getElementById('res-fat-kcal');
    if (fatKcalEl) fatKcalEl.textContent = `${fatVal * 9} kcal`;
    
    document.getElementById('res-fiber').textContent = Math.round((result.fiber || 0) * mult);
    document.getElementById('res-sugar').textContent = Math.round((result.sugar || 0) * mult);
    document.getElementById('res-sodium').textContent = Math.round((result.sodium || 0) * mult);

    document.getElementById('res-portion-desc').textContent = result.portionDescription || '1 à¸ˆà¸²à¸™';
    document.getElementById('res-nutrition-advice').textContent = result.nutritionAdvice || 'à¸„à¸§à¸£à¸£à¸±à¸šà¸›à¸£à¸°à¸—à¸²à¸™à¸­à¸²à¸«à¸²à¸£à¹ƒà¸«à¹‰à¸«à¸¥à¸²à¸à¸«à¸¥à¸²à¸¢à¸„à¸£à¸š 5 à¸«à¸¡à¸¹à¹ˆ';

    // Ingredients
    const tagsContainer = document.getElementById('res-ingredients-container');
    if (tagsContainer) {
      if (Array.isArray(result.ingredients) && result.ingredients.length > 0) {
        tagsContainer.innerHTML = result.ingredients.map(ing => `
          <span class="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium">${ing}</span>
        `).join('');
      } else {
        tagsContainer.innerHTML = '<span class="text-[11px] text-slate-400">à¹„à¸¡à¹ˆà¸£à¸°à¸šà¸¸à¸ªà¹ˆà¸§à¸™à¸›à¸£à¸°à¸à¸­à¸šà¸¢à¹ˆà¸­à¸¢</span>';
      }
    }

    // Reset portion button styles
    document.querySelectorAll('.btn-portion').forEach(b => {
      const val = parseFloat(b.getAttribute('data-mult'));
      if (val === mult) {
        b.className = 'btn-portion px-2 py-1 text-xs rounded-lg font-bold bg-emerald-500 text-white';
      } else {
        b.className = 'btn-portion px-2 py-1 text-xs rounded-lg font-medium text-slate-600 hover:bg-slate-100';
      }
    });
  },

  // Set Portion Multiplier (0.5x, 1x, 1.5x, 2x)
  setPortionMultiplier(mult) {
    this.state.currentPortionMultiplier = mult;
    if (this.state.activeScannedResult) {
      this.populateAnalysisResult(this.state.activeScannedResult);
    }
  },

  // Save Scanned Meal to Database
  saveActiveScannedMeal() {
    if (!this.state.activeScannedResult) return;

    const res = this.state.activeScannedResult;
    const mult = this.state.currentPortionMultiplier;
    const mealType = document.getElementById('select-meal-type')?.value || 'lunch';

    // Read directly from user-editable fields
    const foodName = document.getElementById('res-food-name-input')?.value.trim() || res.foodName || 'à¸­à¸²à¸«à¸²à¸£à¸ªà¹à¸à¸™ AI';
    const calories = parseFloat(document.getElementById('res-calories-input')?.value) || Math.round((res.estimatedCalories || 0) * mult);
    const carbs = parseFloat(document.getElementById('res-carbs-input')?.value) || Math.round((res.carbs || 0) * mult);
    const protein = parseFloat(document.getElementById('res-protein-input')?.value) || Math.round((res.protein || 0) * mult);
    const fat = parseFloat(document.getElementById('res-fat-input')?.value) || Math.round((res.fat || 0) * mult);

    const newMeal = {
      date: this.state.selectedDate,
      mealType: mealType,
      foodName: foodName,
      calories: Math.round(calories),
      carbs: Math.round(carbs),
      protein: Math.round(protein),
      fat: Math.round(fat),
      fiber: Math.round((res.fiber || 0) * mult),
      sugar: Math.round((res.sugar || 0) * mult),
      sodium: Math.round((res.sodium || 0) * mult),
      portion: mult,
      portionUnit: res.portionDescription || 'à¸ˆà¸²à¸™',
      ingredients: res.ingredients || [],
      healthScore: res.healthScore || 'à¸ªà¸¡à¸”à¸¸à¸¥',
      notes: res.nutritionAdvice || ''
    };

    Storage.addMeal(newMeal);
    this.showToast(`à¸šà¸±à¸™à¸—à¸¶à¸ ${newMeal.foodName} (${newMeal.calories} kcal) à¸¥à¸‡à¹ƒà¸™à¸¡à¸·à¹‰à¸­à¸­à¸²à¸«à¸²à¸£à¹à¸¥à¹‰à¸§!`, 'success');
    
    // Switch to dashboard to see updated remaining budget!
    this.switchTab('dashboard');
  },

  // =========================================================================
  // ANALYTICS & CHARTS
  // =========================================================================
  renderAnalytics() {
    const daysCount = this.state.analyticsDays || 30;
    const allMeals = Storage.getMeals();
    const weightLogs = Storage.getWeightLogs();
    const profile = Storage.getProfile();

    const bmr = Calculator.calculateBMR(profile.gender, profile.weight, profile.height, profile.age);
    const tdee = Calculator.calculateTDEE(bmr, profile.activityLevel);
    const targetCalories = Calculator.calculateTargetCalories(tdee, profile.goal, profile.customTarget);

    // Build day range points
    const calorieDataPoints = [];
    const today = new Date();
    let totalIntake = 0;
    let daysWithLogs = 0;
    let onTargetDays = 0;

    let macroSum = { carbs: 0, protein: 0, fat: 0 };

    for (let i = daysCount - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const dateStr = this.formatLocalDate(d);

      const dayMeals = allMeals.filter(m => m.date === dateStr);
      const dayCalories = dayMeals.reduce((sum, m) => sum + (Number(m.calories) || 0), 0);

      dayMeals.forEach(m => {
        macroSum.carbs += Number(m.carbs) || 0;
        macroSum.protein += Number(m.protein) || 0;
        macroSum.fat += Number(m.fat) || 0;
      });

      if (dayCalories > 0) {
        totalIntake += dayCalories;
        daysWithLogs++;
        if (dayCalories <= targetCalories * 1.05) {
          onTargetDays++;
        }
      }

      calorieDataPoints.push({
        date: dateStr,
        consumed: dayCalories,
        target: targetCalories
      });
    }

    // Summary Metric Cards
    const avgCal = daysWithLogs > 0 ? Math.round(totalIntake / daysWithLogs) : 0;
    document.getElementById('stat-avg-calories').textContent = avgCal.toLocaleString();
    const avgDiff = avgCal - targetCalories;
    const statAvgDiffEl = document.getElementById('stat-avg-diff');
    if (avgCal === 0) {
      statAvgDiffEl.textContent = 'à¸¢à¸±à¸‡à¹„à¸¡à¹ˆà¸¡à¸µà¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸Šà¹ˆà¸§à¸‡à¸™à¸µà¹‰';
    } else if (avgDiff <= 0) {
      statAvgDiffEl.textContent = `à¸•à¹ˆà¸³à¸à¸§à¹ˆà¸²à¹€à¸›à¹‰à¸²à¸«à¸¡à¸²à¸¢ ${Math.abs(avgDiff)} kcal (à¸¢à¸­à¸”à¹€à¸¢à¸µà¹ˆà¸¢à¸¡)`;
      statAvgDiffEl.className = 'text-[11px] text-emerald-600 font-medium';
    } else {
      statAvgDiffEl.textContent = `à¹€à¸à¸´à¸™à¹€à¸›à¹‰à¸²à¸«à¸¡à¸²à¸¢ +${avgDiff} kcal`;
      statAvgDiffEl.className = 'text-[11px] text-amber-600 font-medium';
    }

    const adherenceRate = daysWithLogs > 0 ? Math.round((onTargetDays / daysWithLogs) * 100) : 0;
    document.getElementById('stat-adherence-rate').textContent = adherenceRate;
    document.getElementById('stat-adherence-count').textContent = `${onTargetDays} / ${daysWithLogs} à¸§à¸±à¸™à¸—à¸µà¹ˆà¸šà¸±à¸™à¸—à¸¶à¸`;

    document.getElementById('stat-total-meals').textContent = allMeals.length.toLocaleString();

    // Weight difference in range
    const cutoffDate = new Date(today);
    cutoffDate.setDate(today.getDate() - daysCount);
    const filteredWeights = weightLogs.filter(w => new Date(w.date) >= cutoffDate);
    
    if (filteredWeights.length >= 2) {
      const firstW = filteredWeights[0].weight;
      const lastW = filteredWeights[filteredWeights.length - 1].weight;
      const diffW = (lastW - firstW).toFixed(1);
      const sign = diffW > 0 ? `+${diffW}` : diffW;
      document.getElementById('stat-weight-change').textContent = sign;
    } else if (filteredWeights.length === 1) {
      document.getElementById('stat-weight-change').textContent = '0.0';
    } else {
      document.getElementById('stat-weight-change').textContent = '-';
    }

    // Render Charts
    ChartsManager.renderCalorieChart('chart-calorie-history', calorieDataPoints);
    ChartsManager.renderMacroDoughnut('chart-macro-doughnut', macroSum);
    ChartsManager.renderWeightChart('chart-weight-history', filteredWeights.length > 0 ? filteredWeights : weightLogs, profile.targetWeight);

    // Render History Feed Table
    this.renderHistoryTable();
  },

  // Render Historical Meal Table with Checkboxes
  renderHistoryTable(searchTerm = '') {
    const tableBody = document.getElementById('table-history-body');
    if (!tableBody) return;

    let meals = Storage.getMeals();
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      meals = meals.filter(m => (m.foodName && m.foodName.toLowerCase().includes(q)) || (m.date && m.date.includes(q)));
    }

    if (meals.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="7" class="text-center py-6 text-slate-400">à¹„à¸¡à¹ˆà¸žà¸šà¸£à¸²à¸¢à¸à¸²à¸£à¸­à¸²à¸«à¸²à¸£</td>
        </tr>
      `;
      this.updateBatchActionsBar();
      return;
    }

    const mealTypeLabels = {
      breakfast: 'ðŸ³ à¸¡à¸·à¹‰à¸­à¹€à¸Šà¹‰à¸²',
      lunch: 'ðŸ² à¸¡à¸·à¹‰à¸­à¹€à¸—à¸µà¹ˆà¸¢à¸‡',
      dinner: 'ðŸ¥— à¸¡à¸·à¹‰à¸­à¹€à¸¢à¹‡à¸™',
      snack: 'â˜• à¸‚à¸­à¸‡à¸§à¹ˆà¸²à¸‡'
    };

    tableBody.innerHTML = meals.map(m => `
      <tr class="hover:bg-slate-50 transition ${this.state.selectedHistoryIds.has(m.id) ? 'bg-emerald-50/40' : ''}">
        <td class="py-2.5 px-3 w-8">
          <input type="checkbox" class="check-history-item w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300 cursor-pointer" data-id="${m.id}" ${this.state.selectedHistoryIds.has(m.id) ? 'checked' : ''}>
        </td>
        <td class="py-2.5 px-3 font-medium text-slate-600">${m.date}</td>
        <td class="py-2.5 px-3 font-medium text-slate-700">${mealTypeLabels[m.mealType] || m.mealType}</td>
        <td class="py-2.5 px-3 font-bold text-slate-800">${m.foodName} ${m.portion && m.portion !== 1 ? `<span class="text-xs text-emerald-600 font-normal">(${m.portion}x)</span>` : ''}</td>
        <td class="py-2.5 px-3 text-right font-extrabold text-emerald-700">${m.calories} <span class="text-[10px] text-slate-400 font-normal">kcal</span></td>
        <td class="py-2.5 px-3 text-center text-slate-500">${m.carbs || 0}g / ${m.protein || 0}g / ${m.fat || 0}g</td>
        <td class="py-2.5 px-3 text-right">
          <button onclick="App.deleteMeal('${m.id}')" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition" title="à¸¥à¸šà¸£à¸²à¸¢à¸à¸²à¸£à¸™à¸µà¹‰">
            <i data-lucide="trash-2" class="w-3.5 h-3.5 inline"></i>
          </button>
        </td>
      </tr>
    `).join('');

    // Bind individual row checkbox listeners
    document.querySelectorAll('.check-history-item').forEach(cb => {
      cb.addEventListener('change', (e) => {
        const id = cb.getAttribute('data-id');
        const row = cb.closest('tr');
        if (id) {
          if (e.target.checked) {
            this.state.selectedHistoryIds.add(id);
            row?.classList.add('bg-emerald-50/40');
          } else {
            this.state.selectedHistoryIds.delete(id);
            row?.classList.remove('bg-emerald-50/40');
          }
        }
        this.updateBatchActionsBar();
      });
    });

    this.updateBatchActionsBar();

    if (window.lucide) {
      lucide.createIcons();
    }
  },

  // =========================================================================
  // PROFILE & CALCULATOR
  // =========================================================================
  bindProfileEvents() {
    const form = document.getElementById('form-user-profile');
    const inputs = ['prof-age', 'prof-height', 'prof-weight', 'prof-activity', 'prof-goal', 'prof-target-weight', 'prof-macro-preset', 'prof-custom-kcal'];

    inputs.forEach(id => {
      const el = document.getElementById(id);
      el?.addEventListener('input', () => this.recalculateProfileForm());
      el?.addEventListener('change', () => this.recalculateProfileForm());
    });

    // Gender Switch buttons
    document.querySelectorAll('.btn-gender').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.btn-gender').forEach(b => {
          b.className = 'btn-gender py-2 px-3 rounded-xl border text-xs font-semibold transition flex items-center justify-center space-x-1 bg-white border-slate-200 text-slate-600';
        });
        btn.className = 'btn-gender py-2 px-3 rounded-xl border text-xs font-semibold transition flex items-center justify-center space-x-1 bg-emerald-50 border-emerald-500 text-emerald-700';
        this.recalculateProfileForm();
      });
    });

    // Goal change (toggle custom calorie field)
    document.getElementById('prof-goal')?.addEventListener('change', (e) => {
      const customBox = document.getElementById('box-custom-calories');
      if (e.target.value === 'custom') {
        customBox?.classList.remove('hidden');
      } else {
        customBox?.classList.add('hidden');
      }
    });

    // Save Profile Form Submit
    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveProfileFromForm();
    });

    // Log Weight Form Submit
    document.getElementById('form-log-weight')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const date = document.getElementById('input-weight-date').value || this.getTodayDate();
      const val = parseFloat(document.getElementById('input-weight-val').value);
      const notes = document.getElementById('input-weight-notes').value || '';

      if (!val || val < 20 || val > 300) {
        this.showToast('à¸à¸£à¸¸à¸“à¸²à¸à¸£à¸­à¸à¸™à¹‰à¸³à¸«à¸™à¸±à¸à¸—à¸µà¹ˆà¸–à¸¹à¸à¸•à¹‰à¸­à¸‡ (20 - 300 à¸à¸.)', 'error');
        return;
      }

      Storage.logWeight(date, val, notes);
      this.showToast(`à¸šà¸±à¸™à¸—à¸¶à¸à¸™à¹‰à¸³à¸«à¸™à¸±à¸ ${val} à¸à¸. à¸ªà¸³à¸«à¸£à¸±à¸šà¸§à¸±à¸™à¸—à¸µà¹ˆ ${date} à¹à¸¥à¹‰à¸§!`, 'success');
      document.getElementById('input-weight-val').value = '';
      this.refreshAll();
    });

    // Set default weight date to today
    const weightDateInput = document.getElementById('input-weight-date');
    if (weightDateInput) weightDateInput.value = this.getTodayDate();
  },

  // Load Saved Profile into Form
  loadProfileToForm() {
    const profile = Storage.getProfile();
    
    // Gender buttons
    document.querySelectorAll('.btn-gender').forEach(btn => {
      const g = btn.getAttribute('data-gender');
      if (g === profile.gender) {
        btn.className = 'btn-gender py-2 px-3 rounded-xl border text-xs font-semibold transition flex items-center justify-center space-x-1 bg-emerald-50 border-emerald-500 text-emerald-700';
      } else {
        btn.className = 'btn-gender py-2 px-3 rounded-xl border text-xs font-semibold transition flex items-center justify-center space-x-1 bg-white border-slate-200 text-slate-600';
      }
    });

    document.getElementById('prof-age').value = profile.age || 28;
    document.getElementById('prof-height').value = profile.height || 175;
    document.getElementById('prof-weight').value = profile.weight || 72;
    document.getElementById('prof-activity').value = profile.activityLevel || 'moderate';
    document.getElementById('prof-goal').value = profile.goal || 'lose_standard';
    document.getElementById('prof-target-weight').value = profile.targetWeight || 66;
    document.getElementById('prof-macro-preset').value = profile.macroPreset || 'high_protein';
    
    if (profile.customTarget) {
      document.getElementById('prof-custom-kcal').value = profile.customTarget;
    }

    if (profile.goal === 'custom') {
      document.getElementById('box-custom-calories')?.classList.remove('hidden');
    }
  },

  // Recalculate Live Formula on Form Inputs
  recalculateProfileForm() {
    const activeGenderBtn = document.querySelector('.btn-gender.bg-emerald-50');
    const gender = activeGenderBtn ? activeGenderBtn.getAttribute('data-gender') : 'male';
    const age = parseInt(document.getElementById('prof-age')?.value) || 28;
    const height = parseFloat(document.getElementById('prof-height')?.value) || 175;
    const weight = parseFloat(document.getElementById('prof-weight')?.value) || 72;
    const activity = document.getElementById('prof-activity')?.value || 'moderate';
    const goal = document.getElementById('prof-goal')?.value || 'lose_standard';
    const macroPreset = document.getElementById('prof-macro-preset')?.value || 'lean_fit';
    const customTarget = parseFloat(document.getElementById('prof-custom-kcal')?.value) || 0;

    const bmr = Calculator.calculateBMR(gender, weight, height, age);
    const tdee = Calculator.calculateTDEE(bmr, activity);
    const target = Calculator.calculateTargetCalories(tdee, goal, customTarget);
    const targetMacros = Calculator.calculateMacros(target, macroPreset, weight);
    const water = Calculator.calculateDailyWater(weight);
    const bmiData = Calculator.calculateBMI(weight, height);

    document.getElementById('calc-bmr').textContent = bmr.toLocaleString();
    document.getElementById('calc-tdee').textContent = tdee.toLocaleString();
    document.getElementById('calc-target').textContent = target.toLocaleString();
    document.getElementById('calc-water').textContent = water.toLocaleString();

    // Live Target Macros Breakdown
    const carbEl = document.getElementById('calc-carb-target');
    const protEl = document.getElementById('calc-protein-target');
    const protRatioEl = document.getElementById('calc-protein-ratio');
    const fatEl = document.getElementById('calc-fat-target');

    if (carbEl) carbEl.textContent = `${targetMacros.carbs}g`;
    if (protEl) protEl.textContent = `${targetMacros.protein}g`;
    if (protRatioEl) protRatioEl.textContent = `(${targetMacros.proteinPerKg}g/à¸à¸.)`;
    if (fatEl) fatEl.textContent = `${targetMacros.fat}g`;

    document.getElementById('calc-bmi').textContent = bmiData.bmi;
    const bmiStatusEl = document.getElementById('calc-bmi-status');
    bmiStatusEl.textContent = bmiData.status.split('(')[0].trim();
    bmiStatusEl.className = `px-2 py-0.5 ml-2 rounded-full font-semibold ${bmiData.statusBg}`;
    document.getElementById('calc-ideal-weight').textContent = `${bmiData.idealMinWeight} - ${bmiData.idealMaxWeight} à¸à¸.`;
  },

  // -------------------------------------------------------------
  // Edit Components & Grams Modal Implementation
  // -------------------------------------------------------------
  openEditComponentsModal() {
    if (!this.state.currentIngredientsBreakdown || this.state.currentIngredientsBreakdown.length === 0) {
      const res = this.state.currentScannedResult || {};
      this.state.tempEditingIngredients = [
        {
          id: 'ing_' + Math.random().toString(36).substr(2, 9),
          name: res.foodName || 'à¹€à¸¡à¸™à¸¹à¸«à¸¥à¸±à¸',
          portion: res.portionDescription || '1 à¸ˆà¸²à¸™',
          grams: 250,
          calories: res.estimatedCalories || 450,
          carbs: res.carbs || 50,
          protein: res.protein || 25,
          fat: res.fat || 15
        }
      ];
    } else {
      this.state.tempEditingIngredients = JSON.parse(JSON.stringify(this.state.currentIngredientsBreakdown));
    }

    this.renderEditComponentsList();
    document.getElementById('modal-edit-components')?.classList.remove('hidden');
  },

  renderEditComponentsList() {
    const container = document.getElementById('edit-components-list');
    if (!container) return;

    if (!this.state.tempEditingIngredients || this.state.tempEditingIngredients.length === 0) {
      container.innerHTML = '<p class="text-xs text-slate-400 text-center py-4">à¸¢à¸±à¸‡à¹„à¸¡à¹ˆà¸¡à¸µà¸ªà¹ˆà¸§à¸™à¸›à¸£à¸°à¸à¸­à¸š à¸à¸” "+ à¹€à¸žà¸´à¹ˆà¸¡à¸ªà¹ˆà¸§à¸™à¸›à¸£à¸°à¸à¸­à¸šà¹ƒà¸«à¸¡à¹ˆ" à¸”à¹‰à¸²à¸™à¸¥à¹ˆà¸²à¸‡</p>';
      return;
    }

    container.innerHTML = this.state.tempEditingIngredients.map((item, idx) => `
      <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5 ingredient-edit-row" data-idx="${idx}">
        <div class="flex items-center justify-between gap-2">
          <input type="text" class="edit-ing-name font-bold text-xs text-slate-800 bg-white px-2.5 py-1 rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500 flex-1" value="${item.name || ''}" placeholder="à¸Šà¸·à¹ˆà¸­à¸§à¸±à¸•à¸–à¸¸à¸”à¸´à¸š (à¹€à¸Šà¹ˆà¸™ à¸‚à¹‰à¸²à¸§à¸ªà¸§à¸¢, à¸«à¸¡à¸¹à¸—à¸­à¸”)">
          <div class="flex items-center space-x-1">
            <span class="text-[11px] text-slate-400">à¸™à¸™.</span>
            <input type="number" class="edit-ing-grams w-16 text-center text-xs font-semibold bg-white px-1.5 py-1 rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500" value="${item.grams || 0}" placeholder="à¸à¸£à¸±à¸¡">
            <span class="text-[11px] text-slate-500">g</span>
            <button type="button" onclick="App.deleteCustomIngredientRow(${idx})" class="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg ml-1" title="à¸¥à¸šà¸£à¸²à¸¢à¸à¸²à¸£à¸™à¸µà¹‰">
              <i data-lucide="trash-2" class="w-4 h-4 text-rose-500"></i>
            </button>
          </div>
        </div>

        <div class="grid grid-cols-4 gap-1.5 text-center text-[11px]">
          <div class="bg-white p-1.5 rounded-xl border border-slate-200">
            <span class="text-[10px] text-slate-400 block font-medium">à¸žà¸¥à¸±à¸‡à¸‡à¸²à¸™</span>
            <input type="number" class="edit-ing-cal w-full text-center font-bold text-emerald-700 focus:outline-none" value="${item.calories || 0}">
            <span class="text-[9px] text-slate-400">kcal</span>
          </div>
          <div class="bg-white p-1.5 rounded-xl border border-slate-200">
            <span class="text-[10px] text-emerald-600 block font-medium">à¸„à¸²à¸£à¹Œà¸š</span>
            <input type="number" class="edit-ing-carbs w-full text-center font-bold text-emerald-900 focus:outline-none" value="${item.carbs || 0}">
            <span class="text-[9px] text-slate-400">g</span>
          </div>
          <div class="bg-white p-1.5 rounded-xl border border-slate-200">
            <span class="text-[10px] text-blue-600 block font-medium">à¹‚à¸›à¸£à¸•à¸µà¸™</span>
            <input type="number" class="edit-ing-prot w-full text-center font-bold text-blue-900 focus:outline-none" value="${item.protein || 0}">
            <span class="text-[9px] text-slate-400">g</span>
          </div>
          <div class="bg-white p-1.5 rounded-xl border border-slate-200">
            <span class="text-[10px] text-amber-600 block font-medium">à¹„à¸‚à¸¡à¸±à¸™</span>
            <input type="number" class="edit-ing-fat w-full text-center font-bold text-amber-900 focus:outline-none" value="${item.fat || 0}">
            <span class="text-[9px] text-slate-400">g</span>
          </div>
        </div>
      </div>
    `).join('');

    if (window.lucide) lucide.createIcons();

    // Bind change listeners to update tempEditingIngredients
    container.querySelectorAll('.ingredient-edit-row').forEach(row => {
      const idx = parseInt(row.getAttribute('data-idx'));
      const nameInp = row.querySelector('.edit-ing-name');
      const gramsInp = row.querySelector('.edit-ing-grams');
      const calInp = row.querySelector('.edit-ing-cal');
      const carbsInp = row.querySelector('.edit-ing-carbs');
      const protInp = row.querySelector('.edit-ing-prot');
      const fatInp = row.querySelector('.edit-ing-fat');

      const updateRow = () => {
        if (this.state.tempEditingIngredients[idx]) {
          this.state.tempEditingIngredients[idx].name = nameInp.value;
          this.state.tempEditingIngredients[idx].grams = parseFloat(gramsInp.value) || 0;
          this.state.tempEditingIngredients[idx].calories = parseFloat(calInp.value) || 0;
          this.state.tempEditingIngredients[idx].carbs = parseFloat(carbsInp.value) || 0;
          this.state.tempEditingIngredients[idx].protein = parseFloat(protInp.value) || 0;
          this.state.tempEditingIngredients[idx].fat = parseFloat(fatInp.value) || 0;
        }
      };

      nameInp?.addEventListener('input', updateRow);
      gramsInp?.addEventListener('input', updateRow);
      calInp?.addEventListener('input', updateRow);
      carbsInp?.addEventListener('input', updateRow);
      protInp?.addEventListener('input', updateRow);
      fatInp?.addEventListener('input', updateRow);
    });
  },

  addCustomIngredientRow() {
    if (!this.state.tempEditingIngredients) this.state.tempEditingIngredients = [];
    this.state.tempEditingIngredients.push({
      id: 'ing_' + Math.random().toString(36).substr(2, 9),
      name: 'à¸ªà¹ˆà¸§à¸™à¸›à¸£à¸°à¸à¸­à¸šà¹ƒà¸«à¸¡à¹ˆ',
      portion: '1 à¸ªà¹ˆà¸§à¸™',
      grams: 50,
      calories: 80,
      carbs: 6,
      protein: 5,
      fat: 4
    });
    this.renderEditComponentsList();
  },

  deleteCustomIngredientRow(idx) {
    if (this.state.tempEditingIngredients && this.state.tempEditingIngredients[idx]) {
      this.state.tempEditingIngredients.splice(idx, 1);
      this.renderEditComponentsList();
    }
  },

  applyEditedComponents() {
    if (!this.state.tempEditingIngredients || this.state.tempEditingIngredients.length === 0) {
      this.showToast('à¸à¸£à¸¸à¸“à¸²à¸£à¸°à¸šà¸¸à¸­à¸¢à¹ˆà¸²à¸‡à¸™à¹‰à¸­à¸¢ 1 à¸ªà¹ˆà¸§à¸™à¸›à¸£à¸°à¸à¸­à¸š', 'error');
      return;
    }

    let sumCal = 0;
    let sumCarbs = 0;
    let sumProtein = 0;
    let sumFat = 0;
    const ingNames = [];

    this.state.tempEditingIngredients.forEach(item => {
      sumCal += (parseFloat(item.calories) || 0);
      sumCarbs += (parseFloat(item.carbs) || 0);
      sumProtein += (parseFloat(item.protein) || 0);
      sumFat += (parseFloat(item.fat) || 0);
      ingNames.push(`${item.name} (~${item.grams || 0}g)`);
    });

    this.state.currentIngredientsBreakdown = JSON.parse(JSON.stringify(this.state.tempEditingIngredients));

    if (!this.state.currentScannedResult) {
      this.state.currentScannedResult = {};
    }

    this.state.currentScannedResult.estimatedCalories = Math.round(sumCal);
    this.state.currentScannedResult.carbs = Math.round(sumCarbs * 10) / 10;
    this.state.currentScannedResult.protein = Math.round(sumProtein * 10) / 10;
    this.state.currentScannedResult.fat = Math.round(sumFat * 10) / 10;
    this.state.currentScannedResult.ingredientsBreakdown = this.state.currentIngredientsBreakdown;
    this.state.currentScannedResult.ingredients = ingNames;
    this.state.currentScannedResult.portionDescription = `1 à¸¡à¸·à¹‰à¸­ (${this.state.tempEditingIngredients.map(i => `${i.name} ${i.grams ? `${i.grams}g` : ''}`).join(' + ')})`;

    this.populateAnalysisResult(this.state.currentScannedResult);
    document.getElementById('modal-edit-components')?.classList.add('hidden');
    this.showToast('à¸›à¸£à¸±à¸šà¹à¸•à¹ˆà¸‡à¸ªà¹ˆà¸§à¸™à¸›à¸£à¸°à¸à¸­à¸šà¹à¸¥à¸°à¸„à¸³à¸™à¸§à¸“à¸ªà¸²à¸£à¸­à¸²à¸«à¸²à¸£à¹ƒà¸«à¸¡à¹ˆà¹€à¸£à¸µà¸¢à¸šà¸£à¹‰à¸­à¸¢à¹à¸¥à¹‰à¸§!', 'success');
  },

  // Save Profile From Form
  saveProfileFromForm() {
    const activeGenderBtn = document.querySelector('.btn-gender.bg-emerald-50');
    const gender = activeGenderBtn ? activeGenderBtn.getAttribute('data-gender') : 'male';
    const age = parseInt(document.getElementById('prof-age').value) || 28;
    const height = parseFloat(document.getElementById('prof-height').value) || 175;
    const weight = parseFloat(document.getElementById('prof-weight').value) || 72;
    const activityLevel = document.getElementById('prof-activity').value || 'moderate';
    const goal = document.getElementById('prof-goal').value || 'lose_standard';
    const targetWeight = parseFloat(document.getElementById('prof-target-weight').value) || 66;
    const macroPreset = document.getElementById('prof-macro-preset').value || 'high_protein';
    const customTarget = parseFloat(document.getElementById('prof-custom-kcal').value) || 0;

    const currentProfile = Storage.getProfile();
    const updated = {
      ...currentProfile,
      gender,
      age,
      height,
      weight,
      activityLevel,
      goal,
      targetWeight,
      macroPreset,
      customTarget
    };

    Storage.saveProfile(updated);
    this.showToast('à¸šà¸±à¸™à¸—à¸¶à¸à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¹‚à¸›à¸£à¹„à¸Ÿà¸¥à¹Œà¹à¸¥à¸°à¸›à¸£à¸±à¸šà¹€à¸›à¹‰à¸²à¸«à¸¡à¸²à¸¢à¸žà¸¥à¸±à¸‡à¸‡à¸²à¸™à¹€à¸£à¸µà¸¢à¸šà¸£à¹‰à¸­à¸¢à¹à¸¥à¹‰à¸§!', 'success');
    this.refreshAll();
  },

  // Open Weight Checkin Modal/View
  openWeightModal() {
    this.switchTab('profile');
    document.getElementById('input-weight-val')?.focus();
  },

  // =========================================================================
  // MODALS & ACTIONS
  // =========================================================================
  bindModalEvents() {
    // Open Settings Modal
    document.getElementById('btn-settings-modal')?.addEventListener('click', () => {
      const settings = Storage.getSettings();
      document.getElementById('input-api-key').value = settings.geminiApiKey || '';
      document.getElementById('select-gemini-model').value = settings.model || 'gemini-2.5-flash';
      document.getElementById('modal-settings').classList.remove('hidden');
    });

    // Save Settings
    document.getElementById('btn-save-settings')?.addEventListener('click', () => {
      const apiKey = document.getElementById('input-api-key').value.trim();
      const model = document.getElementById('select-gemini-model').value;
      Storage.saveSettings({ geminiApiKey: apiKey, model: model });
      document.getElementById('modal-settings').classList.add('hidden');
      this.showToast('à¸šà¸±à¸™à¸—à¸¶à¸à¸à¸²à¸£à¸•à¸±à¹‰à¸‡à¸„à¹ˆà¸² Gemini API à¹€à¸£à¸µà¸¢à¸šà¸£à¹‰à¸­à¸¢à¹à¸¥à¹‰à¸§', 'success');
    });

    // Open Backup Modal
    document.getElementById('btn-backup-modal')?.addEventListener('click', () => {
      document.getElementById('modal-backup').classList.remove('hidden');
    });

    // Export JSON
    document.getElementById('btn-export-json')?.addEventListener('click', () => {
      const jsonStr = Storage.exportDataJSON();
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `nutritrack_backup_${this.getTodayDate()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      this.showToast('à¸ªà¹ˆà¸‡à¸­à¸­à¸à¹„à¸Ÿà¸¥à¹Œà¸ªà¸³à¸£à¸­à¸‡à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸ªà¸³à¹€à¸£à¹‡à¸ˆ!', 'success');
    });

    // Import JSON
    const importInput = document.getElementById('input-import-file');
    document.getElementById('btn-trigger-import')?.addEventListener('click', () => importInput?.click());
    importInput?.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        const reader = new FileReader();
        reader.onload = (event) => {
          const res = Storage.importDataJSON(event.target.result);
          if (res.success) {
            document.getElementById('modal-backup').classList.add('hidden');
            this.loadProfileToForm();
            this.refreshAll();
            this.showToast(res.message, 'success');
          } else {
            this.showToast(res.message, 'error');
          }
        };
        reader.readAsText(e.target.files[0]);
      }
    });

    // Reset All Data
    document.getElementById('btn-reset-all-data')?.addEventListener('click', () => {
      document.getElementById('modal-backup')?.classList.add('hidden');
      this.showConfirmDeleteModal(
        'à¸¢à¸·à¸™à¸¢à¸±à¸™à¸à¸²à¸£à¸¥à¹‰à¸²à¸‡à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸—à¸±à¹‰à¸‡à¸«à¸¡à¸”',
        'à¸„à¸¸à¸“à¹à¸™à¹ˆà¹ƒà¸ˆà¸«à¸£à¸·à¸­à¹„à¸¡à¹ˆà¸§à¹ˆà¸²à¸•à¹‰à¸­à¸‡à¸à¸²à¸£à¸¥à¹‰à¸²à¸‡à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸šà¸±à¸™à¸—à¸¶à¸à¸—à¸±à¹‰à¸‡à¸«à¸¡à¸”à¹ƒà¸™à¸£à¸°à¸šà¸š? à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸›à¸£à¸°à¸§à¸±à¸•à¸´à¸à¸²à¸£à¸à¸´à¸™à¸—à¸±à¹‰à¸‡à¸«à¸¡à¸”à¸ˆà¸°à¸ªà¸¹à¸à¸«à¸²à¸¢à¹à¸¥à¸°à¹„à¸¡à¹ˆà¸ªà¸²à¸¡à¸²à¸£à¸–à¸à¸¹à¹‰à¸„à¸·à¸™à¹„à¸”à¹‰',
        () => {
          Storage.clearAll();
          this.state.selectedHistoryIds.clear();
          this.loadProfileToForm();
          this.refreshAll();
          this.showToast('à¸¥à¹‰à¸²à¸‡à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸—à¸±à¹‰à¸‡à¸«à¸¡à¸”à¹€à¸£à¸µà¸¢à¸šà¸£à¹‰à¸­à¸¢à¹à¸¥à¹‰à¸§', 'info');
        }
      );
    });

    // Close Modal Buttons
    document.querySelectorAll('.btn-close-modal').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.fixed.inset-0').forEach(m => m.classList.add('hidden'));
      });
    });

    // Manual Meal Entry Modal & AI Auto-Estimate
    document.getElementById('btn-manual-add-meal')?.addEventListener('click', () => {
      this.openAddMealModal('lunch');
    });

    // Auto-Estimate Button inside Manual Meal Entry Modal
    document.getElementById('btn-auto-estimate-manual')?.addEventListener('click', () => {
      const nameInput = document.getElementById('input-manual-name');
      const foodName = nameInput?.value ? nameInput.value.trim() : '';

      if (!foodName) {
        this.showToast('à¸à¸£à¸¸à¸“à¸²à¸à¸£à¸­à¸à¸Šà¸·à¹ˆà¸­à¸­à¸²à¸«à¸²à¸£à¸à¹ˆà¸­à¸™à¸à¸”à¸ˆà¸³à¸¥à¸­à¸‡à¸ªà¸²à¸£à¸­à¸²à¸«à¸²à¸£', 'error');
        nameInput?.focus();
        return;
      }

      const simResult = GeminiService.simulateAnalysis(foodName);

      document.getElementById('input-manual-calories').value = simResult.estimatedCalories || 0;
      document.getElementById('input-manual-portion').value = simResult.portionDescription || '1 à¸ˆà¸²à¸™';
      document.getElementById('input-manual-carbs').value = simResult.carbs || 0;
      document.getElementById('input-manual-protein').value = simResult.protein || 0;
      document.getElementById('input-manual-fat').value = simResult.fat || 0;

      const feedbackEl = document.getElementById('manual-estimate-feedback');
      if (feedbackEl) {
        feedbackEl.innerHTML = `
          <div class="flex items-center gap-1 font-bold text-emerald-800">
            <i data-lucide="sparkles" class="w-3.5 h-3.5 text-emerald-600"></i>
            <span>à¸ˆà¸³à¸¥à¸­à¸‡à¸ªà¸²à¸£à¸­à¸²à¸«à¸²à¸£à¸ªà¸³à¹€à¸£à¹‡à¸ˆ: ${simResult.estimatedCalories} kcal</span>
          </div>
          <div class="text-[10px] text-slate-600">
            à¸„à¸²à¸£à¹Œà¸š: ${simResult.carbs}g | à¹‚à¸›à¸£à¸•à¸µà¸™: ${simResult.protein}g | à¹„à¸‚à¸¡à¸±à¸™: ${simResult.fat}g (à¸›à¸£à¸±à¸šà¹à¸•à¹ˆà¸‡à¸•à¸±à¸§à¹€à¸¥à¸‚à¹„à¸”à¹‰à¸•à¸²à¸¡à¸•à¹‰à¸­à¸‡à¸à¸²à¸£)
          </div>
        `;
        feedbackEl.classList.remove('hidden');
        if (window.lucide) lucide.createIcons();
      }

      this.showToast(`à¸ˆà¸³à¸¥à¸­à¸‡à¸„à¹ˆà¸²à¸ªà¸²à¸£à¸­à¸²à¸«à¸²à¸£à¸ªà¸³à¸«à¸£à¸±à¸š "${foodName}" à¹à¸¥à¹‰à¸§`, 'success');
    });

    document.getElementById('form-manual-meal')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const date = document.getElementById('input-manual-date').value || this.state.selectedDate;
      const mealType = document.getElementById('input-manual-meal-type').value;
      const foodName = document.getElementById('input-manual-name').value;
      const calories = parseFloat(document.getElementById('input-manual-calories').value) || 0;
      const portion = document.getElementById('input-manual-portion').value || '1 à¸ˆà¸²à¸™';
      const carbs = parseFloat(document.getElementById('input-manual-carbs').value) || 0;
      const protein = parseFloat(document.getElementById('input-manual-protein').value) || 0;
      const fat = parseFloat(document.getElementById('input-manual-fat').value) || 0;

      Storage.addMeal({
        date,
        mealType,
        foodName,
        calories,
        portion: 1,
        portionUnit: portion,
        carbs,
        protein,
        fat
      });

      document.getElementById('modal-meal-entry').classList.add('hidden');
      this.showToast(`à¹€à¸žà¸´à¹ˆà¸¡ ${foodName} (${calories} kcal) à¹à¸¥à¹‰à¸§`, 'success');
      this.refreshAll();
    });
  },

  // Open Add Meal Modal with prefilled type
  openAddMealModal(mealType = 'lunch') {
    document.getElementById('input-manual-date').value = this.state.selectedDate;
    document.getElementById('input-manual-meal-type').value = mealType;
    document.getElementById('input-manual-name').value = '';
    document.getElementById('input-manual-calories').value = '';
    document.getElementById('input-manual-carbs').value = '';
    document.getElementById('input-manual-protein').value = '';
    document.getElementById('input-manual-fat').value = '';
    const feedbackEl = document.getElementById('manual-estimate-feedback');
    if (feedbackEl) feedbackEl.classList.add('hidden');
    document.getElementById('modal-meal-entry').classList.remove('hidden');
  },

  // Toast Notification Helper
  showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    const bg = type === 'success' ? 'bg-emerald-600' : type === 'error' ? 'bg-rose-600' : 'bg-slate-800';

    toast.className = `${bg} text-white text-xs font-semibold px-4 py-3 rounded-2xl shadow-xl flex items-center space-x-2 pointer-events-auto transform translate-y-2 opacity-0 transition duration-300`;
    toast.innerHTML = `
      <span>${message}</span>
    `;

    container.appendChild(toast);

    requestAnimationFrame(() => {
      toast.classList.remove('translate-y-2', 'opacity-0');
    });

    setTimeout(() => {
      toast.classList.add('opacity-0', 'translate-y-2');
      setTimeout(() => toast.remove(), 300);
    }, 3500);
  }
};

// Start application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});
