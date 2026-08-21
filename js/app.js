/**
 * NutriTrack AI - Main Application Controller (SPA)
 * Coordinates UI events, Tab Navigation, Gemini AI scanning,
 * Per-Ingredient Breakdown, Custom Grams & Components Editor,
 * Analytics charts, and LocalStorage data binding.
 */

const App = {
  // Application Reactive State
  state: {
    currentTab: 'dashboard',
    selectedDate: '',
    activeScannedResult: null,
    currentIngredientsBreakdown: [],
    tempEditingIngredients: [],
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
      btn.addEventListener('click', () => {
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

    // Modals & Pop-ups
    this.bindModalEvents();

    // Demo Data Button
    document.getElementById('btn-seed-demo')?.addEventListener('click', () => {
      this.showConfirmDeleteModal(
        'à¹‚à¸«à¸¥à¸”à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸•à¸±à¸§à¸­à¸¢à¹ˆà¸²à¸‡ (Demo)',
        'à¸„à¸¸à¸“à¸•à¹‰à¸­à¸‡à¸à¸²à¸£à¹‚à¸«à¸¥à¸”à¸Šà¸¸à¸”à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸ˆà¸³à¸¥à¸­à¸‡ 30 à¸§à¸±à¸™à¹€à¸žà¸·à¹ˆà¸­à¸—à¸”à¸¥à¸­à¸‡à¸”à¸¹à¸ªà¸–à¸´à¸•à¸´à¹à¸¥à¸°à¸à¸£à¸²à¸Ÿà¸«à¸£à¸·à¸­à¹„à¸¡à¹ˆ? (à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¹€à¸”à¸´à¸¡à¸‚à¸­à¸‡à¸„à¸¸à¸“à¸ˆà¸°à¸–à¸¹à¸à¸¥à¸šà¹à¸¥à¸°à¹à¸—à¸™à¸—à¸µà¹ˆ)',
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
        `à¸„à¸¸à¸“à¸•à¹‰à¸­à¸‡à¸à¸²à¸£à¸¥à¸šà¸£à¸²à¸¢à¸à¸²à¸£à¸­à¸²à¸«à¸²à¸£à¸—à¸µà¹ˆà¹€à¸¥à¸·à¸­à¸à¹„à¸§à¹‰à¸—à¸±à¹‰à¸‡à¸«à¸¡à¸” ${count} à¸£à¸²à¸¢à¸à¸²à¸£à¸™à¸µà¹‰à¹ƒà¸Šà¹ˆà¸«à¸£à¸·à¸­à¹„à¸¡à¹ˆ? à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸ˆà¸°à¹„à¸¡à¹ˆà¸ªà¸²à¸¡à¸²à¸£à¸–à¸à¸¹à¹‰à¸„à¸·à¸™à¹„à¸”à¹‰`,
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
        btn.classList.add('active', 'bg-emerald-500', 'text-white', 'shadow-sm', 'shadow-emerald-500/20');
        btn.classList.remove('text-slate-600', 'hover:bg-slate-100');
      } else {
        btn.classList.remove('active', 'bg-emerald-500', 'text-white', 'shadow-sm', 'shadow-emerald-500/20');
        btn.classList.add('text-slate-600', 'hover:bg-slate-100');
      }
    });

    // Toggle Section Views
    document.querySelectorAll('.tab-view').forEach(view => {
      view.classList.add('hidden');
    });

    const activeView = document.getElementById(`view-${tabName}`);
    if (activeView) {
      activeView.classList.remove('hidden');
    }

    if (tabName === 'dashboard') {
      this.renderDashboard();
    } else if (tabName === 'analytics') {
      this.renderAnalytics();
    } else if (tabName === 'profile') {
      this.loadProfileToForm();
    }

    if (window.lucide) {
      lucide.createIcons();
    }
  },

  // Shift Selected Date (+1 or -1 day)
  shiftDate(offsetDays) {
    const parts = this.state.selectedDate.split('-');
    const cur = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
    cur.setDate(cur.getDate() + offsetDays);

    this.state.selectedDate = this.formatLocalDate(cur);
    const datePicker = document.getElementById('selected-date-picker');
    if (datePicker) datePicker.value = this.state.selectedDate;

    this.renderDashboard();
  },

  // Refresh All Active Views
  refreshAll() {
    this.renderDashboard();
    if (this.state.currentTab === 'analytics') {
      this.renderAnalytics();
    }
    this.renderWaterWidget();
  },

  // Render Dashboard
  renderDashboard() {
    const profile = Storage.getProfile();
    const date = this.state.selectedDate;

    const bmr = Calculator.calculateBMR(profile.gender, profile.weight, profile.height, profile.age);
    const tdee = Calculator.calculateTDEE(bmr, profile.activityLevel);
    const targetCalories = Calculator.calculateTargetCalories(tdee, profile.goal, profile.customCaloriesTarget);
    const targetMacros = Calculator.calculateMacros(targetCalories, profile.macroPreset, profile.weight);

    const meals = Storage.getMealsByDate(date);
    const consumed = meals.reduce((acc, m) => {
      const p = m.portion || 1;
      return {
        calories: acc.calories + (m.calories * p),
        carbs: acc.carbs + ((m.carbs || 0) * p),
        protein: acc.protein + ((m.protein || 0) * p),
        fat: acc.fat + ((m.fat || 0) * p)
      };
    }, { calories: 0, carbs: 0, protein: 0, fat: 0 });

    const budget = Calculator.calculateBudget(targetCalories, consumed.calories);

    // Update Calorie Display Numbers
    document.getElementById('dash-target-cal').textContent = targetCalories.toLocaleString();
    document.getElementById('dash-consumed-cal').textContent = Math.round(consumed.calories).toLocaleString();

    const remainEl = document.getElementById('dash-remaining-cal');
    const remainDesc = document.getElementById('dash-remaining-label');

    if (budget.isOver) {
      remainEl.textContent = `+${Math.round(budget.overAmount).toLocaleString()}`;
      remainEl.className = 'text-3xl sm:text-4xl font-extrabold text-rose-600 tracking-tight';
      remainDesc.textContent = 'à¹€à¸à¸´à¸™à¸‡à¸šà¸›à¸£à¸°à¸¡à¸²à¸“ (kcal)';
      remainDesc.className = 'text-xs text-rose-500 font-semibold mt-1';
    } else {
      remainEl.textContent = Math.round(budget.remaining).toLocaleString();
      remainEl.className = 'text-3xl sm:text-4xl font-extrabold text-emerald-600 tracking-tight';
      remainDesc.textContent = 'à¸—à¸²à¸™à¹„à¸”à¹‰à¸­à¸µà¸ (kcal)';
      remainDesc.className = 'text-xs text-slate-500 font-semibold mt-1';
    }

    // Dynamic Ring SVG Circle
    const circle = document.getElementById('dash-ring-progress');
    if (circle) {
      const circumference = 2 * Math.PI * 80;
      const progressPercent = Math.min(100, budget.percentage);
      const offset = circumference - (progressPercent / 100 * circumference);
      circle.style.strokeDashoffset = offset;
      circle.style.stroke = budget.isOver ? '#f43f5e' : '#10b981';
    }

    // Advice text
    const adviceEl = document.getElementById('dash-nutrition-advice');
    if (adviceEl) {
      if (budget.isOver) {
        adviceEl.textContent = `à¸§à¸±à¸™à¸™à¸µà¹‰à¸„à¸¸à¸“à¸—à¸²à¸™à¹€à¸à¸´à¸™à¹€à¸›à¹‰à¸²à¸«à¸¡à¸²à¸¢à¹„à¸› ${Math.round(budget.overAmount)} kcal à¹à¸™à¸°à¸™à¸³à¹€à¸”à¸´à¸™à¸¢à¹ˆà¸­à¸¢à¸«à¸£à¸·à¸­à¸›à¸£à¸±à¸šà¸¥à¸”à¸‚à¸­à¸‡à¸«à¸§à¸²à¸™à¹ƒà¸™à¸¡à¸·à¹‰à¸­à¸–à¸±à¸”à¹„à¸›`;
      } else if (budget.remaining < 300) {
        adviceEl.textContent = `à¸¢à¸­à¸”à¹€à¸¢à¸µà¹ˆà¸¢à¸¡! à¸„à¸¸à¸“à¹ƒà¸à¸¥à¹‰à¸–à¸¶à¸‡à¹€à¸›à¹‰à¸²à¸«à¸¡à¸²à¸¢à¹à¸„à¸¥à¸¥à¸­à¸£à¸µà¹ˆà¸§à¸±à¸™à¸™à¸µà¹‰à¹à¸¥à¹‰à¸§ (à¹€à¸«à¸¥à¸·à¸­à¸­à¸µà¸ ${Math.round(budget.remaining)} kcal)`;
      } else {
        adviceEl.textContent = `à¸„à¸¸à¸“à¸¢à¸±à¸‡à¸¡à¸µà¸žà¸¥à¸±à¸‡à¸‡à¸²à¸™à¸„à¸‡à¹€à¸«à¸¥à¸·à¸­à¸­à¸µà¸ ${Math.round(budget.remaining)} kcal à¸­à¸¢à¹ˆà¸²à¸¥à¸·à¸¡à¸—à¸²à¸™à¹‚à¸›à¸£à¸•à¸µà¸™à¹à¸¥à¸°à¸”à¸·à¹ˆà¸¡à¸™à¹‰à¸³à¹ƒà¸«à¹‰à¹€à¸žà¸µà¸¢à¸‡à¸žà¸­`;
      }
    }

    // Macronutrient Bars
    this.updateMacroBar('carbs', consumed.carbs, targetMacros.carbs, 'bg-emerald-500');
    this.updateMacroBar('protein', consumed.protein, targetMacros.protein, 'bg-blue-500');
    this.updateMacroBar('fat', consumed.fat, targetMacros.fat, 'bg-amber-500');

    // Render Meals by Categories
    this.renderMealCategories(meals);
    this.renderWaterWidget();

    // Date header label
    const isToday = date === this.getTodayDate();
    const dateLabelEl = document.getElementById('dash-date-badge');
    if (dateLabelEl) {
      dateLabelEl.textContent = isToday ? 'à¸§à¸±à¸™à¸™à¸µà¹‰' : date;
    }
  },

  updateMacroBar(type, currentVal, targetVal, colorClass) {
    const valEl = document.getElementById(`dash-${type}-val`);
    const targetEl = document.getElementById(`dash-${type}-target`);
    const barEl = document.getElementById(`dash-${type}-bar`);

    const cur = Math.round(currentVal);
    const tgt = Math.round(targetVal);
    const pct = tgt > 0 ? Math.min(100, Math.round((cur / tgt) * 100)) : 0;

    if (valEl) valEl.textContent = `${cur}g`;
    if (targetEl) targetEl.textContent = `/ ${tgt}g (${pct}%)`;
    if (barEl) barEl.style.width = `${pct}%`;
  },

  // Render Categorized Meals in Dashboard
  renderMealCategories(meals) {
    const categories = ['breakfast', 'lunch', 'dinner', 'snack'];

    categories.forEach(cat => {
      const container = document.getElementById(`list-meals-${cat}`);
      const calBadge = document.getElementById(`cal-${cat}-badge`);
      if (!container) return;

      const catMeals = meals.filter(m => m.mealType === cat);
      const catCal = catMeals.reduce((sum, m) => sum + (m.calories * (m.portion || 1)), 0);

      if (calBadge) {
        calBadge.textContent = `${Math.round(catCal)} kcal`;
      }

      if (catMeals.length === 0) {
        container.innerHTML = `
          <div class="py-3 px-4 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center text-xs text-slate-400">
            à¸¢à¸±à¸‡à¹„à¸¡à¹ˆà¸¡à¸µà¸£à¸²à¸¢à¸à¸²à¸£à¸­à¸²à¸«à¸²à¸£à¹ƒà¸™à¸¡à¸·à¹‰à¸­à¸™à¸µà¹‰
          </div>
        `;
      } else {
        container.innerHTML = catMeals.map(meal => `
          <div class="p-3 rounded-2xl bg-white border border-slate-200/80 shadow-2xs flex items-center justify-between group hover:border-emerald-300 transition">
            <div class="flex-1 pr-3">
              <div class="flex items-center space-x-2">
                <span class="font-bold text-xs text-slate-800">${meal.foodName}</span>
                ${meal.portion && meal.portion !== 1 ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">${meal.portion}x</span>` : ''}
              </div>
              <div class="flex items-center space-x-2 text-[10px] text-slate-400 mt-0.5">
                <span>à¸„à¸²à¸£à¹Œà¸š: ${Math.round(meal.carbs || 0)}g</span>
                <span>â€¢</span>
                <span>à¹‚à¸›à¸£à¸•à¸µà¸™: ${Math.round(meal.protein || 0)}g</span>
                <span>â€¢</span>
                <span>à¹„à¸‚à¸¡à¸±à¸™: ${Math.round(meal.fat || 0)}g</span>
              </div>
            </div>
            <div class="flex items-center space-x-3">
              <span class="font-extrabold text-xs text-emerald-700">${Math.round(meal.calories * (meal.portion || 1))} kcal</span>
              <button onclick="App.deleteMeal('${meal.id}')" class="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 opacity-80 group-hover:opacity-100 transition" title="à¸¥à¸šà¸£à¸²à¸¢à¸à¸²à¸£à¸™à¸µà¹‰">
                <i data-lucide="trash-2" class="w-3.5 h-3.5 text-rose-500"></i>
              </button>
            </div>
          </div>
        `).join('');
      }
    });

    if (window.lucide) lucide.createIcons();
  },

  // Render Water Intake Widget
  renderWaterWidget() {
    const profile = Storage.getProfile();
    const targetWater = Calculator.calculateDailyWater(profile.weight);
    const currentWater = Storage.getWaterLog(this.state.selectedDate);

    const valEl = document.getElementById('dash-water-val');
    const targetEl = document.getElementById('dash-water-target');
    const barEl = document.getElementById('dash-water-bar');
    const glassesEl = document.getElementById('dash-water-glasses');

    if (valEl) valEl.textContent = `${currentWater.toLocaleString()} à¸¡à¸¥.`;
    if (targetEl) targetEl.textContent = `/ à¹€à¸›à¹‰à¸²à¸«à¸¡à¸²à¸¢ ${targetWater.toLocaleString()} à¸¡à¸¥.`;

    const pct = targetWater > 0 ? Math.min(100, Math.round((currentWater / targetWater) * 100)) : 0;
    if (barEl) barEl.style.width = `${pct}%`;

    const glasses = (currentWater / 250).toFixed(1);
    if (glassesEl) glassesEl.textContent = `(~${glasses} à¹à¸à¹‰à¸§)`;
  },

  adjustWater(delta) {
    const updated = Storage.adjustWater(this.state.selectedDate, delta);
    this.renderWaterWidget();
    this.showToast(`à¸šà¸±à¸™à¸—à¸¶à¸à¸™à¹‰à¸³à¸”à¸·à¹ˆà¸¡à¹à¸¥à¹‰à¸§ (${delta > 0 ? `+${delta}` : delta} à¸¡à¸¥.)`, 'info');
  },

  // Confirmation Delete Modal Helper
  showConfirmDeleteModal(title, description, onConfirmCallback) {
    const modal = document.getElementById('modal-confirm-delete');
    const titleEl = document.getElementById('modal-confirm-title');
    const descEl = document.getElementById('modal-confirm-desc');

    if (titleEl) titleEl.textContent = title;
    if (descEl) descEl.textContent = description;

    this.state.pendingDeleteAction = onConfirmCallback;
    if (modal) modal.classList.remove('hidden');
  },

  // Update Batch Actions Bar State
  updateBatchActionsBar() {
    const bar = document.getElementById('batch-actions-bar');
    const countEl = document.getElementById('batch-selected-count');
    const count = this.state.selectedHistoryIds.size;

    if (!bar) return;

    if (count > 0) {
      if (countEl) countEl.textContent = count;
      bar.classList.remove('hidden');
      bar.classList.add('flex');
    } else {
      bar.classList.add('hidden');
      bar.classList.remove('flex');
    }

    // Refresh history rows highlight
    document.querySelectorAll('.check-history-item').forEach(cb => {
      const id = cb.getAttribute('data-id');
      const row = cb.closest('tr');
      if (row && id) {
        if (this.state.selectedHistoryIds.has(id)) {
          row.classList.add('bg-emerald-50/40');
        } else {
          row.classList.remove('bg-emerald-50/40');
        }
      }
    });
  },

  // Delete Individual Meal
  deleteMeal(id) {
    const meals = Storage.getMeals();
    const targetMeal = meals.find(m => m.id === id);
    const name = targetMeal ? targetMeal.foodName : 'à¸£à¸²à¸¢à¸à¸²à¸£à¸­à¸²à¸«à¸²à¸£à¸™à¸µà¹‰';
    const cal = targetMeal ? ` (${Math.round(targetMeal.calories * (targetMeal.portion || 1))} kcal)` : '';

    this.showConfirmDeleteModal(
      `à¸¢à¸·à¸™à¸¢à¸±à¸™à¸à¸²à¸£à¸¥à¸š "${name}"`,
      `à¸„à¸¸à¸“à¸•à¹‰à¸­à¸‡à¸à¸²à¸£à¸¥à¸šà¸£à¸²à¸¢à¸à¸²à¸£ "${name}"${cal} à¹ƒà¸Šà¹ˆà¸«à¸£à¸·à¸­à¹„à¸¡à¹ˆ? à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸ˆà¸°à¸–à¸¹à¸à¸¥à¸šà¸­à¸­à¸à¸ˆà¸²à¸à¸£à¸°à¸šà¸šà¹à¸¥à¸°à¹„à¸¡à¹ˆà¸ªà¸²à¸¡à¸²à¸£à¸–à¸¢à¹‰à¸­à¸™à¸à¸¥à¸±à¸šà¹„à¸”à¹‰`,
      () => {
        Storage.deleteMeal(id);
        this.state.selectedHistoryIds.delete(id);
        this.refreshAll();
        this.showToast(`à¸¥à¸š "${name}" à¹à¸¥à¹‰à¸§`, 'info');
      }
    );
  },

  // Scanner UI Event Handlers
  bindScannerEvents() {
    const fileInput = document.getElementById('file-input-food');
    const cameraInput = document.getElementById('camera-input-food');
    const btnTriggerUpload = document.getElementById('btn-trigger-upload');
    const btnTriggerCamera = document.getElementById('btn-trigger-camera');
    const btnClearImage = document.getElementById('btn-clear-image');
    const btnAnalyze = document.getElementById('btn-analyze-food');
    const btnSaveMeal = document.getElementById('btn-save-scanned-meal');

    btnTriggerUpload?.addEventListener('click', () => fileInput?.click());
    
    // Robust camera trigger with fallback across mobile devices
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

    // Global Clipboard Paste (Ctrl+V or mobile paste)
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

    btnClearImage?.addEventListener('click', () => this.clearSelectedImage());

    // Portion Buttons (0.5x, 1x, 1.5x, 2x)
    document.querySelectorAll('.btn-portion').forEach(btn => {
      btn.addEventListener('click', () => {
        const mult = parseFloat(btn.getAttribute('data-mult')) || 1.0;
        this.setPortionMultiplier(mult);
      });
    });

    // Preset food suggestion chips
    document.querySelectorAll('.btn-quick-dish').forEach(chip => {
      chip.addEventListener('click', () => {
        const dishName = chip.getAttribute('data-dish');
        const noteInput = document.getElementById('input-custom-note');
        if (noteInput && dishName) {
          noteInput.value = dishName;
          this.showToast(`à¹€à¸¥à¸·à¸­à¸à¹€à¸¡à¸™à¸¹ "${dishName}" à¹à¸¥à¹‰à¸§`, 'info');
        }
      });
    });

    // Analyze Button
    btnAnalyze?.addEventListener('click', async () => {
      const note = document.getElementById('input-custom-note')?.value || '';
      
      const emptyState = document.getElementById('analysis-empty-state');
      const loadingState = document.getElementById('analysis-loading-state');
      const resultCard = document.getElementById('analysis-result-card');

      emptyState?.classList.add('hidden');
      resultCard?.classList.add('hidden');
      loadingState?.classList.remove('hidden');

      try {
        let analysisResult;
        if (this.state.selectedImageFile) {
          analysisResult = await GeminiService.analyzeFoodImage(this.state.selectedImageFile, note);
        } else {
          // No image provided: use Smart AI Simulator
          analysisResult = GeminiService.simulateAnalysis(note);
        }

        this.state.activeScannedResult = analysisResult;
        this.state.currentPortionMultiplier = 1.0;
        this.populateAnalysisResult(analysisResult);

        loadingState?.classList.add('hidden');
        resultCard?.classList.remove('hidden');
        this.showToast('à¸§à¸´à¹€à¸„à¸£à¸²à¸°à¸«à¹Œà¸­à¸²à¸«à¸²à¸£à¹à¸¥à¸°à¸„à¸³à¸™à¸§à¸“à¹à¸„à¸¥à¸¥à¸­à¸£à¸µà¹ˆà¸ªà¸³à¹€à¸£à¹‡à¸ˆ!', 'success');

      } catch (err) {
        console.error('Analysis error:', err);
        loadingState?.classList.add('hidden');
        emptyState?.classList.remove('hidden');
        this.showToast(`à¹€à¸à¸´à¸”à¸‚à¹‰à¸­à¸œà¸´à¸”à¸žà¸¥à¸²à¸”à¹ƒà¸™à¸à¸²à¸£à¸§à¸´à¹€à¸„à¸£à¸²à¸°à¸«à¹Œ: ${err.message}`, 'error');
      }
    });

    // Save Scanned Meal to Database
    btnSaveMeal?.addEventListener('click', () => this.saveActiveScannedMeal());

    // Open Edit Components Modal
    document.getElementById('btn-open-edit-components')?.addEventListener('click', () => {
      this.openEditComponentsModal();
    });

    document.getElementById('btn-add-custom-ingredient')?.addEventListener('click', () => {
      this.addCustomIngredientRow();
    });

    document.getElementById('btn-apply-edited-components')?.addEventListener('click', () => {
      this.applyEditedComponents();
    });

    // Inline edit listeners on result card to auto-recalc kcal
    const updateCardKcalFromMacros = () => {
      const c = parseFloat(document.getElementById('res-carbs-input')?.value) || 0;
      const p = parseFloat(document.getElementById('res-protein-input')?.value) || 0;
      const f = parseFloat(document.getElementById('res-fat-input')?.value) || 0;
      const computed = Math.round((c * 4) + (p * 4) + (f * 9));
      
      const calInput = document.getElementById('res-calories-input');
      if (calInput) calInput.value = computed;

      const carbKcalEl = document.getElementById('res-carbs-kcal');
      if (carbKcalEl) carbKcalEl.textContent = `${Math.round(c * 4)} kcal`;

      const protKcalEl = document.getElementById('res-protein-kcal');
      if (protKcalEl) protKcalEl.textContent = `${Math.round(p * 4)} kcal`;

      const fatKcalEl = document.getElementById('res-fat-kcal');
      if (fatKcalEl) fatKcalEl.textContent = `${Math.round(f * 9)} kcal`;
    };

    document.getElementById('res-carbs-input')?.addEventListener('input', updateCardKcalFromMacros);
    document.getElementById('res-protein-input')?.addEventListener('input', updateCardKcalFromMacros);
    document.getElementById('res-fat-input')?.addEventListener('input', updateCardKcalFromMacros);
  },

  // Image Selection Handler
  handleImageSelected(file) {
    this.state.selectedImageFile = file;
    const preview = document.getElementById('img-food-preview');
    const previewContainer = document.getElementById('image-preview-container');
    const uploadPlaceholder = document.getElementById('upload-placeholder');

    const reader = new FileReader();
    reader.onload = (e) => {
      if (preview) preview.src = e.target.result;
      previewContainer?.classList.remove('hidden');
      uploadPlaceholder?.classList.add('hidden');
    };
    reader.readAsDataURL(file);
  },

  // Clear Selected Image
  clearSelectedImage() {
    this.state.selectedImageFile = null;
    const fileInput = document.getElementById('file-input-food');
    const cameraInput = document.getElementById('camera-input-food');
    if (fileInput) fileInput.value = '';
    if (cameraInput) cameraInput.value = '';

    document.getElementById('image-preview-container')?.classList.add('hidden');
    document.getElementById('upload-placeholder')?.classList.remove('hidden');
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
    if (fatKcalEl) fatKcalEl.textContent = `${Math.round(fatVal * 9)} kcal`;
    
    document.getElementById('res-fiber').textContent = Math.round((result.fiber || 0) * mult);
    document.getElementById('res-sugar').textContent = Math.round((result.sugar || 0) * mult);
    document.getElementById('res-sodium').textContent = Math.round((result.sodium || 0) * mult);

    document.getElementById('res-portion-desc').textContent = result.portionDescription || '1 à¸ˆà¸²à¸™';
    document.getElementById('res-nutrition-advice').textContent = result.nutritionAdvice || 'à¸„à¸§à¸£à¸£à¸±à¸šà¸›à¸£à¸°à¸—à¸²à¸™à¸­à¸²à¸«à¸²à¸£à¹ƒà¸«à¹‰à¸«à¸¥à¸²à¸à¸«à¸¥à¸²à¸¢à¸„à¸£à¸š 5 à¸«à¸¡à¸¹à¹ˆ';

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

    // Ingredients Tags
    const tagsContainer = document.getElementById('res-ingredients-container');
    if (tagsContainer) {
      if (Array.isArray(result.ingredients) && result.ingredients.length > 0) {
        tagsContainer.innerHTML = result.ingredients.map(ing => `
          <span class="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium">${ing}</span>
        `).join('');
      } else {
        tagsContainer.innerHTML = '<span class="text-[11px] text-slate-400">à¸£à¸°à¸šà¸¸à¸•à¸²à¸¡à¸ à¸²à¸žà¸­à¸²à¸«à¸²à¸£</span>';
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

    // Allow user-edited values from inputs
    const foodName = document.getElementById('res-food-name-input')?.value.trim() || res.foodName || 'à¸­à¸²à¸«à¸²à¸£à¸—à¸µà¹ˆà¸ªà¹à¸à¸™à¸”à¹‰à¸§à¸¢ AI';
    const calories = parseFloat(document.getElementById('res-calories-input')?.value) || (res.estimatedCalories * mult);
    const carbs = parseFloat(document.getElementById('res-carbs-input')?.value) || ((res.carbs || 0) * mult);
    const protein = parseFloat(document.getElementById('res-protein-input')?.value) || ((res.protein || 0) * mult);
    const fat = parseFloat(document.getElementById('res-fat-input')?.value) || ((res.fat || 0) * mult);

    Storage.addMeal({
      date: this.state.selectedDate,
      mealType,
      foodName,
      foodNameEn: res.foodNameEn || '',
      calories,
      portion: 1.0,
      portionUnit: `${res.portionDescription || '1 à¸ˆà¸²à¸™'} (${mult}x)`,
      carbs,
      protein,
      fat,
      fiber: (res.fiber || 0) * mult,
      sugar: (res.sugar || 0) * mult,
      sodium: (res.sodium || 0) * mult,
      ingredients: res.ingredients || []
    });

    this.showToast(`à¸šà¸±à¸™à¸—à¸¶à¸ ${foodName} (${Math.round(calories)} kcal) à¸¥à¸‡à¹ƒà¸™${this.getMealTypeLabel(mealType)}à¹à¸¥à¹‰à¸§!`, 'success');
    this.switchTab('dashboard');
  },

  getMealTypeLabel(type) {
    switch (type) {
      case 'breakfast': return 'à¸¡à¸·à¹‰à¸­à¹€à¸Šà¹‰à¸²';
      case 'lunch': return 'à¸¡à¸·à¹‰à¸­à¹€à¸—à¸µà¹ˆà¸¢à¸‡';
      case 'dinner': return 'à¸¡à¸·à¹‰à¸­à¹€à¸¢à¹‡à¸™';
      case 'snack': return 'à¸‚à¸­à¸‡à¸§à¹ˆà¸²à¸‡';
      default: return 'à¸¡à¸·à¹‰à¸­à¸­à¸²à¸«à¸²à¸£';
    }
  },

  // Render Analytics Tab
  renderAnalytics() {
    const days = this.state.analyticsDays || 30;
    const summary = Storage.getAnalyticsSummary(days);
    const profile = Storage.getProfile();

    const bmr = Calculator.calculateBMR(profile.gender, profile.weight, profile.height, profile.age);
    const tdee = Calculator.calculateTDEE(bmr, profile.activityLevel);
    const targetCalories = Calculator.calculateTargetCalories(tdee, profile.goal, profile.customCaloriesTarget);

    document.getElementById('stat-avg-calories').textContent = summary.averageCalories.toLocaleString();
    const diff = summary.averageCalories - targetCalories;
    const diffEl = document.getElementById('stat-avg-diff');
    if (diffEl) {
      if (summary.averageCalories === 0) {
        diffEl.textContent = 'à¸¢à¸±à¸‡à¹„à¸¡à¹ˆà¸¡à¸µà¸šà¸±à¸™à¸—à¸¶à¸à¸­à¸²à¸«à¸²à¸£';
        diffEl.className = 'text-[11px] text-slate-400';
      } else if (diff > 0) {
        diffEl.textContent = `+${Math.round(diff)} kcal à¸ˆà¸²à¸à¹€à¸›à¹‰à¸²à¸«à¸¡à¸²à¸¢`;
        diffEl.className = 'text-[11px] text-rose-500 font-semibold';
      } else {
        diffEl.textContent = `${Math.round(diff)} kcal à¸•à¹ˆà¸³à¸à¸§à¹ˆà¸²à¹€à¸›à¹‰à¸²à¸«à¸¡à¸²à¸¢`;
        diffEl.className = 'text-[11px] text-emerald-600 font-semibold';
      }
    }

    // Adherence count
    let onTargetDays = 0;
    let daysWithLogs = 0;
    summary.labels.forEach((dateStr, i) => {
      const cal = summary.dailyCalories[i];
      if (cal > 0) {
        daysWithLogs++;
        if (Math.abs(cal - targetCalories) <= (targetCalories * 0.15)) {
          onTargetDays++;
        }
      }
    });

    document.getElementById('stat-adherence-count').textContent = `${onTargetDays} / ${daysWithLogs} à¸§à¸±à¸™à¸—à¸µà¹ˆà¸šà¸±à¸™à¸—à¸¶à¸`;

    // Weight progress metric
    const weights = Storage.getWeightHistory();
    if (weights.length >= 2) {
      const sorted = [...weights].sort((a, b) => a.date.localeCompare(b.date));
      const firstW = sorted[0].weight;
      const latestW = sorted[sorted.length - 1].weight;
      const change = (latestW - firstW).toFixed(1);

      document.getElementById('stat-weight-change').textContent = `${change > 0 ? `+${change}` : change} à¸à¸.`;
    } else if (weights.length === 1) {
      document.getElementById('stat-weight-change').textContent = '0.0 à¸à¸.';
    } else {
      document.getElementById('stat-weight-change').textContent = '-';
    }

    // Chart.js initialization
    ChartsManager.initCalorieChart(
      'chart-calorie-history',
      summary.labels,
      summary.dailyCalories,
      targetCalories
    );

    // Weight Progression Chart
    const weightDates = [];
    const weightVals = [];
    const sortedWeights = [...weights].sort((a, b) => a.date.localeCompare(b.date));
    sortedWeights.forEach(w => {
      weightDates.push(w.date);
      weightVals.push(w.weight);
    });

    ChartsManager.initWeightChart(
      'chart-weight-trend',
      weightDates,
      weightVals
    );

    // Macronutrient Distribution Doughnut
    ChartsManager.initMacroDoughnut(
      'chart-macro-doughnut',
      summary.totalCarbs,
      summary.totalProtein,
      summary.totalFat
    );

    // History Table
    this.renderHistoryTable();
  },

  // Render Meal History Table with Batch Selection
  renderHistoryTable(filterText = '') {
    const tableBody = document.getElementById('table-history-body');
    if (!tableBody) return;

    let meals = Storage.getMeals();
    if (filterText) {
      const q = filterText.toLowerCase();
      meals = meals.filter(m => m.foodName.toLowerCase().includes(q) || m.mealType.toLowerCase().includes(q) || m.date.includes(q));
    }

    if (meals.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="7" class="py-8 text-center text-xs text-slate-400">
            ${filterText ? 'à¹„à¸¡à¹ˆà¸žà¸šà¸£à¸²à¸¢à¸à¸²à¸£à¸—à¸µà¹ˆà¸„à¹‰à¸™à¸«à¸²' : 'à¸¢à¸±à¸‡à¹„à¸¡à¹ˆà¸¡à¸µà¸›à¸£à¸°à¸§à¸±à¸•à¸´à¸à¸²à¸£à¸šà¸±à¸™à¸—à¸¶à¸à¸­à¸²à¸«à¸²à¸£'}
          </td>
        </tr>
      `;
      this.updateBatchActionsBar();
      return;
    }

    tableBody.innerHTML = meals.map(m => `
      <tr class="hover:bg-slate-50 transition ${this.state.selectedHistoryIds.has(m.id) ? 'bg-emerald-50/40' : ''}">
        <td class="py-2.5 px-3 text-center">
          <input type="checkbox" class="check-history-item w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-300 cursor-pointer" data-id="${m.id}" ${this.state.selectedHistoryIds.has(m.id) ? 'checked' : ''}>
        </td>
        <td class="py-2.5 px-3 font-semibold text-slate-600">${m.date}</td>
        <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-semibold text-slate-700">${this.getMealTypeLabel(m.mealType)}</span></td>
        <td class="py-2.5 px-3 font-bold text-slate-800">${m.foodName} ${m.portion && m.portion !== 1 ? `<span class="text-xs text-emerald-600 font-normal">(${m.portion}x)</span>` : ''}</td>
        <td class="py-2.5 px-3 font-extrabold text-emerald-700">${Math.round(m.calories * (m.portion || 1))}</td>
        <td class="py-2.5 px-3 text-slate-500 text-[11px]">${Math.round((m.carbs || 0) * (m.portion || 1))} / ${Math.round((m.protein || 0) * (m.portion || 1))} / ${Math.round((m.fat || 0) * (m.portion || 1))}</td>
        <td class="py-2.5 px-3 text-right">
          <button onclick="App.deleteMeal('${m.id}')" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition" title="à¸¥à¸šà¸£à¸²à¸¢à¸à¸²à¸£à¸™à¸µà¹‰">
            <i data-lucide="trash-2" class="w-4 h-4 text-rose-500"></i>
          </button>
        </td>
      </tr>
    `).join('');

    // Bind individual checkboxes
    tableBody.querySelectorAll('.check-history-item').forEach(cb => {
      cb.addEventListener('change', (e) => {
        const id = cb.getAttribute('data-id');
        if (id) {
          if (e.target.checked) {
            this.state.selectedHistoryIds.add(id);
          } else {
            this.state.selectedHistoryIds.delete(id);
          }
          this.updateBatchActionsBar();
        }
      });
    });

    this.updateBatchActionsBar();
    if (window.lucide) lucide.createIcons();
  },

  // Bind Profile Form Events
  bindProfileEvents() {
    // Gender buttons
    document.querySelectorAll('.btn-gender').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.btn-gender').forEach(b => {
          b.classList.remove('active', 'bg-emerald-600', 'text-white', 'font-bold');
          b.classList.add('bg-slate-100', 'text-slate-700');
        });
        btn.classList.add('active', 'bg-emerald-600', 'text-white', 'font-bold');
        btn.classList.remove('bg-slate-100', 'text-slate-700');
        this.recalculateProfileForm();
      });
    });

    // Inputs on input change
    ['prof-age', 'prof-height', 'prof-weight', 'prof-activity', 'prof-goal', 'prof-macro-preset', 'prof-custom-kcal'].forEach(id => {
      const el = document.getElementById(id);
      el?.addEventListener('input', () => this.recalculateProfileForm());
      el?.addEventListener('change', () => this.recalculateProfileForm());
    });

    // Custom goal dropdown toggle
    document.getElementById('prof-goal')?.addEventListener('change', (e) => {
      const customBox = document.getElementById('box-custom-calories');
      if (e.target.value === 'custom') {
        customBox?.classList.remove('hidden');
      } else {
        customBox?.classList.add('hidden');
      }
      this.recalculateProfileForm();
    });

    // Save profile form
    document.getElementById('form-profile')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveProfileFromForm();
    });

    // Weight Logger Form
    document.getElementById('form-log-weight')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const weightVal = parseFloat(document.getElementById('input-weight-val').value);
      const dateVal = document.getElementById('input-weight-date').value || this.getTodayDate();
      const notes = document.getElementById('input-weight-notes').value || '';

      if (!weightVal || weightVal < 20 || weightVal > 300) {
        this.showToast('à¸à¸£à¸¸à¸“à¸²à¸à¸£à¸­à¸à¸™à¹‰à¸³à¸«à¸™à¸±à¸à¸—à¸µà¹ˆà¸–à¸¹à¸à¸•à¹‰à¸­à¸‡ (20 - 300 à¸à¸.)', 'error');
        return;
      }

      Storage.addWeightLog({ date: dateVal, weight: weightVal, notes });
      Storage.updateProfile({ weight: weightVal });

      document.getElementById('input-weight-val').value = '';
      document.getElementById('input-weight-notes').value = '';
      document.getElementById('modal-weight-logger').classList.add('hidden');

      this.showToast(`à¸šà¸±à¸™à¸—à¸¶à¸à¸™à¹‰à¸³à¸«à¸™à¸±à¸ ${weightVal} à¸à¸. à¹€à¸£à¸µà¸¢à¸šà¸£à¹‰à¸­à¸¢à¹à¸¥à¹‰à¸§!`, 'success');
      this.loadProfileToForm();
      this.refreshAll();
    });

    document.getElementById('btn-open-weight-modal')?.addEventListener('click', () => {
      this.openWeightModal();
    });
  },

  // Load Profile to Form
  loadProfileToForm() {
    const profile = Storage.getProfile();

    document.querySelectorAll('.btn-gender').forEach(btn => {
      if (btn.getAttribute('data-gender') === profile.gender) {
        btn.classList.add('active', 'bg-emerald-600', 'text-white', 'font-bold');
        btn.classList.remove('bg-slate-100', 'text-slate-700');
      } else {
        btn.classList.remove('active', 'bg-emerald-600', 'text-white', 'font-bold');
        btn.classList.add('bg-slate-100', 'text-slate-700');
      }
    });

    document.getElementById('prof-age').value = profile.age || 28;
    document.getElementById('prof-height').value = profile.height || 175;
    document.getElementById('prof-weight').value = profile.weight || 72;
    document.getElementById('prof-activity').value = profile.activityLevel || 'moderate';
    document.getElementById('prof-goal').value = profile.goal || 'lose_standard';
    document.getElementById('prof-custom-kcal').value = profile.customCaloriesTarget || 2000;
    document.getElementById('prof-macro-preset').value = profile.macroPreset || 'lean_fit';

    if (profile.goal === 'custom') {
      document.getElementById('box-custom-calories')?.classList.remove('hidden');
    } else {
      document.getElementById('box-custom-calories')?.classList.add('hidden');
    }

    this.recalculateProfileForm();
  },

  // Live Recalculate Profile Stats in UI
  recalculateProfileForm() {
    const activeGenderBtn = document.querySelector('.btn-gender.active');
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
      const res = this.state.activeScannedResult || {};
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

    if (!this.state.activeScannedResult) {
      this.state.activeScannedResult = {};
    }

    this.state.activeScannedResult.estimatedCalories = Math.round(sumCal);
    this.state.activeScannedResult.carbs = Math.round(sumCarbs * 10) / 10;
    this.state.activeScannedResult.protein = Math.round(sumProtein * 10) / 10;
    this.state.activeScannedResult.fat = Math.round(sumFat * 10) / 10;
    this.state.activeScannedResult.ingredientsBreakdown = this.state.currentIngredientsBreakdown;
    this.state.activeScannedResult.ingredients = ingNames;
    this.state.activeScannedResult.portionDescription = `1 à¸¡à¸·à¹‰à¸­ (${this.state.tempEditingIngredients.map(i => `${i.name} ${i.grams ? `${i.grams}g` : ''}`).join(' + ')})`;

    this.populateAnalysisResult(this.state.activeScannedResult);
    document.getElementById('modal-edit-components')?.classList.add('hidden');
    this.showToast('à¸›à¸£à¸±à¸šà¹à¸•à¹ˆà¸‡à¸ªà¹ˆà¸§à¸™à¸›à¸£à¸°à¸à¸­à¸šà¹à¸¥à¸°à¸„à¸³à¸™à¸§à¸“à¸ªà¸²à¸£à¸­à¸²à¸«à¸²à¸£à¹ƒà¸«à¸¡à¹ˆà¹€à¸£à¸µà¸¢à¸šà¸£à¹‰à¸­à¸¢à¹à¸¥à¹‰à¸§!', 'success');
  },

  // Save Profile From Form
  saveProfileFromForm() {
    const activeGenderBtn = document.querySelector('.btn-gender.active');
    const gender = activeGenderBtn ? activeGenderBtn.getAttribute('data-gender') : 'male';
    const age = parseInt(document.getElementById('prof-age').value) || 28;
    const height = parseFloat(document.getElementById('prof-height').value) || 175;
    const weight = parseFloat(document.getElementById('prof-weight').value) || 72;
    const activityLevel = document.getElementById('prof-activity').value || 'moderate';
    const goal = document.getElementById('prof-goal').value || 'lose_standard';
    const customCaloriesTarget = parseFloat(document.getElementById('prof-custom-kcal').value) || 2000;
    const macroPreset = document.getElementById('prof-macro-preset').value || 'lean_fit';

    Storage.updateProfile({
      gender,
      age,
      height,
      weight,
      activityLevel,
      goal,
      customCaloriesTarget,
      macroPreset
    });

    this.showToast('à¸šà¸±à¸™à¸—à¸¶à¸à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¹‚à¸›à¸£à¹„à¸Ÿà¸¥à¹Œà¹à¸¥à¸°à¹€à¸›à¹‰à¸²à¸«à¸¡à¸²à¸¢à¹ƒà¸«à¸¡à¹ˆà¹à¸¥à¹‰à¸§!', 'success');
    this.refreshAll();
  },

  // Open Weight Logger Modal
  openWeightModal() {
    const profile = Storage.getProfile();
    document.getElementById('input-weight-date').value = this.getTodayDate();
    document.getElementById('input-weight-val').value = profile.weight || '';
    document.getElementById('modal-weight-logger').classList.remove('hidden');
  },

  // Bind Common Modal Events & Backup
  bindModalEvents() {
    // Universal Modal Close Buttons
    document.querySelectorAll('.btn-close-modal').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.fixed.inset-0').forEach(m => m.classList.add('hidden'));
      });
    });

    // Settings Modal
    document.getElementById('btn-settings-modal')?.addEventListener('click', () => {
      const settings = Storage.getSettings();
      document.getElementById('input-api-key').value = settings.geminiApiKey || '';
      document.getElementById('select-gemini-model').value = settings.model || 'gemini-2.5-flash';
      document.getElementById('modal-settings').classList.remove('hidden');
    });

    document.getElementById('btn-save-settings')?.addEventListener('click', () => {
      const apiKey = document.getElementById('input-api-key').value.trim();
      const model = document.getElementById('select-gemini-model').value;
      Storage.updateSettings({ geminiApiKey: apiKey, model });
      document.getElementById('modal-settings').classList.add('hidden');
      this.showToast('à¸šà¸±à¸™à¸—à¸¶à¸à¸à¸²à¸£à¸•à¸±à¹‰à¸‡à¸„à¹ˆà¸² Gemini API à¹€à¸£à¸µà¸¢à¸šà¸£à¹‰à¸­à¸¢à¹à¸¥à¹‰à¸§', 'success');
    });

    // Backup & Restore Modal
    document.getElementById('btn-backup-modal')?.addEventListener('click', () => {
      document.getElementById('modal-backup').classList.remove('hidden');
    });

    // Export JSON
    document.getElementById('btn-export-json')?.addEventListener('click', () => {
      const jsonStr = Storage.exportAllData();
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `nutritrack_backup_${this.getTodayDate()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      this.showToast('à¸ªà¹ˆà¸‡à¸­à¸­à¸à¹„à¸Ÿà¸¥à¹Œà¸ªà¸³à¸£à¸­à¸‡à¸‚à¹‰à¸­à¸¡à¸¹à¸¥ (JSON) à¸ªà¸³à¹€à¸£à¹‡à¸ˆ!', 'success');
    });

    // Import JSON
    const importInput = document.getElementById('input-import-file');
    document.getElementById('btn-trigger-import')?.addEventListener('click', () => importInput?.click());

    importInput?.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        const file = e.target.files[0];
        const reader = new FileReader();
        reader.onload = (event) => {
          const success = Storage.importData(event.target.result);
          if (success) {
            document.getElementById('modal-backup').classList.add('hidden');
            this.state.selectedHistoryIds.clear();
            this.loadProfileToForm();
            this.refreshAll();
            this.showToast('à¸™à¸³à¹€à¸‚à¹‰à¸²à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸ªà¸³à¸£à¸­à¸‡à¹€à¸£à¸µà¸¢à¸šà¸£à¹‰à¸­à¸¢à¹à¸¥à¹‰à¸§!', 'success');
          } else {
            this.showToast('à¹„à¸Ÿà¸¥à¹Œ JSON à¹„à¸¡à¹ˆà¸–à¸¹à¸à¸•à¹‰à¸­à¸‡à¸«à¸£à¸·à¸­à¹„à¸¡à¹ˆà¸•à¸£à¸‡à¸•à¸²à¸¡à¸£à¸¹à¸›à¹à¸šà¸š', 'error');
          }
        };
        reader.readAsText(file);
      }
    });

    // Reset All Data
    document.getElementById('btn-reset-all-data')?.addEventListener('click', () => {
      document.getElementById('modal-backup')?.classList.add('hidden');
      this.showConfirmDeleteModal(
        'à¸¢à¸·à¸™à¸¢à¸±à¸™à¸à¸²à¸£à¸¥à¹‰à¸²à¸‡à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸—à¸±à¹‰à¸‡à¸«à¸¡à¸”',
        'à¸„à¸¸à¸“à¹à¸™à¹ˆà¹ƒà¸ˆà¸«à¸£à¸·à¸­à¹„à¸¡à¹ˆà¸§à¹ˆà¸²à¸•à¹‰à¸­à¸‡à¸à¸²à¸£à¸¥à¹‰à¸²à¸‡à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸­à¸²à¸«à¸²à¸£ à¸™à¹‰à¸³à¸«à¸™à¸±à¸ à¹à¸¥à¸°à¸à¸²à¸£à¸•à¸±à¹‰à¸‡à¸„à¹ˆà¸²à¸—à¸±à¹‰à¸‡à¸«à¸¡à¸”? à¸à¸²à¸£à¸à¸£à¸°à¸—à¸³à¸™à¸µà¹‰à¹„à¸¡à¹ˆà¸ªà¸²à¸¡à¸²à¸£à¸–à¸¢à¹‰à¸­à¸™à¸à¸¥à¸±à¸šà¹„à¸”à¹‰',
        () => {
          Storage.clearAllData();
          this.state.selectedHistoryIds.clear();
          this.loadProfileToForm();
          this.refreshAll();
          this.showToast('à¸¥à¹‰à¸²à¸‡à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸—à¸±à¹‰à¸‡à¸«à¸¡à¸”à¹€à¸£à¸µà¸¢à¸šà¸£à¹‰à¸­à¸¢à¹à¸¥à¹‰à¸§', 'info');
        }
      );
    });

    // Backdrop Click to Close
    document.querySelectorAll('.fixed.inset-0').forEach(backdrop => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) {
          backdrop.classList.add('hidden');
        }
      });
    });

    // Escape Key to Close Modals
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.fixed.inset-0').forEach(m => m.classList.add('hidden'));
      }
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
          <div class="text-[10px] text-slate-600 mt-0.5">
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
    toast.innerHTML = `<span>${message}</span>`;

    container.appendChild(toast);

    requestAnimationFrame(() => {
      toast.classList.remove('translate-y-2', 'opacity-0');
      toast.classList.add('translate-y-0', 'opacity-100');
    });

    setTimeout(() => {
      toast.classList.remove('translate-y-0', 'opacity-100');
      toast.classList.add('translate-y-2', 'opacity-0');
      setTimeout(() => toast.remove(), 300);
    }, 3200);
  }
};

// Auto-boot on DOM ready
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});

// Export to window for global access
if (typeof window !== 'undefined') {
  window.App = App;
}