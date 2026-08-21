/**
 * NutriTrack AI - Storage & Database Manager
 * Handles LocalStorage persistence, profile, meal history, weight tracking, and realistic demo seed data.
 */

const Storage = {
  KEYS: {
    PROFILE: 'nutritrack_profile',
    MEALS: 'nutritrack_meals',
    WEIGHTS: 'nutritrack_weights',
    WATER: 'nutritrack_water',
    SETTINGS: 'nutritrack_settings'
  },

  // Default User Profile
  getDefaultProfile() {
    return {
      name: 'ผู้ใช้งาน NutriTrack',
      gender: 'male',
      age: 28,
      weight: 72.0,      // kg
      height: 175.0,     // cm
      targetWeight: 66.0,// kg
      activityLevel: 'moderate', // moderate: 1.55
      goal: 'lose_standard',     // lose_standard: -500 kcal
      macroPreset: 'high_protein',
      customTarget: 0,
      createdAt: new Date().toISOString()
    };
  },

  // Get Profile
  getProfile() {
    try {
      const data = localStorage.getItem(this.KEYS.PROFILE);
      if (data) {
        return { ...this.getDefaultProfile(), ...JSON.parse(data) };
      }
    } catch (e) {
      console.error('Error reading profile:', e);
    }
    const defaultProf = this.getDefaultProfile();
    this.saveProfile(defaultProf);
    return defaultProf;
  },

  // Save Profile
  saveProfile(profile) {
    try {
      localStorage.setItem(this.KEYS.PROFILE, JSON.stringify(profile));
      return true;
    } catch (e) {
      console.error('Error saving profile:', e);
      return false;
    }
  },

  // Get Settings
  getSettings() {
    try {
      const data = localStorage.getItem(this.KEYS.SETTINGS);
      if (data) {
        return JSON.parse(data);
      }
    } catch (e) {
      console.error('Error reading settings:', e);
    }
    return {
      geminiApiKey: '',
      model: 'gemini-2.5-flash',
      theme: 'light'
    };
  },

  // Save Settings
  saveSettings(settings) {
    try {
      const current = this.getSettings();
      localStorage.setItem(this.KEYS.SETTINGS, JSON.stringify({ ...current, ...settings }));
      return true;
    } catch (e) {
      console.error('Error saving settings:', e);
      return false;
    }
  },

  // Get All Meal Logs
  getMeals() {
    try {
      const data = localStorage.getItem(this.KEYS.MEALS);
      if (data) {
        return JSON.parse(data);
      }
    } catch (e) {
      console.error('Error reading meals:', e);
    }
    return [];
  },

  // Save All Meal Logs
  saveMeals(meals) {
    try {
      localStorage.setItem(this.KEYS.MEALS, JSON.stringify(meals));
      return true;
    } catch (e) {
      console.error('Error saving meals:', e);
      return false;
    }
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

  // Add a Single Meal
  addMeal(meal) {
    const meals = this.getMeals();
    const newMeal = {
      id: 'meal_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6),
      date: meal.date || this.getTodayDate(), // YYYY-MM-DD
      mealType: meal.mealType || 'lunch', // 'breakfast', 'lunch', 'dinner', 'snack'
      foodName: meal.foodName || 'อาหารทั่วไป',
      calories: Number(meal.calories) || 0,
      carbs: Number(meal.carbs) || 0,
      protein: Number(meal.protein) || 0,
      fat: Number(meal.fat) || 0,
      fiber: Number(meal.fiber) || 0,
      sugar: Number(meal.sugar) || 0,
      sodium: Number(meal.sodium) || 0,
      portion: Number(meal.portion) || 1,
      portionUnit: meal.portionUnit || 'จาน',
      image: meal.image || null,
      notes: meal.notes || '',
      ingredients: meal.ingredients || [],
      healthScore: meal.healthScore || 'สมดุล',
      createdAt: new Date().toISOString()
    };
    meals.unshift(newMeal);
    this.saveMeals(meals);
    return newMeal;
  },

  // Delete Meal by ID
  deleteMeal(id) {
    let meals = this.getMeals();
    meals = meals.filter(m => m.id !== id);
    this.saveMeals(meals);
    return true;
  },

  // Delete Multiple Meals by array of IDs
  deleteMeals(ids) {
    const idSet = new Set(ids);
    let meals = this.getMeals();
    meals = meals.filter(m => !idSet.has(m.id));
    this.saveMeals(meals);
    return true;
  },

  // Update Meal by ID
  updateMeal(id, updatedFields) {
    let meals = this.getMeals();
    const index = meals.findIndex(m => m.id === id);
    if (index !== -1) {
      meals[index] = { ...meals[index], ...updatedFields };
      this.saveMeals(meals);
      return meals[index];
    }
    return null;
  },

  // Get Meals for a Specific Date (YYYY-MM-DD)
  getMealsByDate(dateStr) {
    const meals = this.getMeals();
    return meals.filter(m => m.date === dateStr);
  },

  // Get All Weight Logs
  getWeightLogs() {
    try {
      const data = localStorage.getItem(this.KEYS.WEIGHTS);
      if (data) {
        return JSON.parse(data).sort((a, b) => new Date(a.date) - new Date(b.date));
      }
    } catch (e) {
      console.error('Error reading weight logs:', e);
    }
    return [];
  },

  // Save Weight Logs
  saveWeightLogs(logs) {
    try {
      localStorage.setItem(this.KEYS.WEIGHTS, JSON.stringify(logs));
      return true;
    } catch (e) {
      console.error('Error saving weight logs:', e);
      return false;
    }
  },

  // Add / Update Weight for a specific date
  logWeight(dateStr, weight, notes = '') {
    let logs = this.getWeightLogs();
    const existingIndex = logs.findIndex(l => l.date === dateStr);
    const entry = {
      id: 'wt_' + dateStr,
      date: dateStr,
      weight: parseFloat(weight),
      notes: notes,
      updatedAt: new Date().toISOString()
    };

    if (existingIndex !== -1) {
      logs[existingIndex] = entry;
    } else {
      logs.push(entry);
    }

    logs.sort((a, b) => new Date(a.date) - new Date(b.date));
    this.saveWeightLogs(logs);

    // อัปเดตน้ำหนักปัจจุบันใน Profile
    const profile = this.getProfile();
    profile.weight = parseFloat(weight);
    this.saveProfile(profile);

    return entry;
  },

  // Get Water Intake by Date (ml)
  getWaterByDate(dateStr) {
    try {
      const data = localStorage.getItem(this.KEYS.WATER);
      if (data) {
        const parsed = JSON.parse(data);
        return parsed[dateStr] || 0;
      }
    } catch (e) {
      console.error('Error reading water:', e);
    }
    return 0;
  },

  // Add / Update Water Intake
  setWater(dateStr, amountInMl) {
    try {
      let data = {};
      const raw = localStorage.getItem(this.KEYS.WATER);
      if (raw) data = JSON.parse(raw);
      data[dateStr] = Math.max(0, amountInMl);
      localStorage.setItem(this.KEYS.WATER, JSON.stringify(data));
      return data[dateStr];
    } catch (e) {
      console.error('Error setting water:', e);
      return 0;
    }
  },

  // Export all user data as JSON
  exportDataJSON() {
    const data = {
      profile: this.getProfile(),
      meals: this.getMeals(),
      weights: this.getWeightLogs(),
      water: JSON.parse(localStorage.getItem(this.KEYS.WATER) || '{}'),
      settings: this.getSettings(),
      exportedAt: new Date().toISOString(),
      version: '1.0.0'
    };
    return JSON.stringify(data, null, 2);
  },

  // Import JSON backup
  importDataJSON(jsonString) {
    try {
      const parsed = JSON.parse(jsonString);
      if (parsed.profile) this.saveProfile(parsed.profile);
      if (Array.isArray(parsed.meals)) this.saveMeals(parsed.meals);
      if (Array.isArray(parsed.weights)) this.saveWeightLogs(parsed.weights);
      if (parsed.water) localStorage.setItem(this.KEYS.WATER, JSON.stringify(parsed.water));
      if (parsed.settings) this.saveSettings(parsed.settings);
      return { success: true, message: 'นำเข้าข้อมูลสำเร็จเรียบร้อยแล้ว' };
    } catch (e) {
      return { success: false, message: 'ไฟล์ข้อมูลไม่ถูกต้อง: ' + e.message };
    }
  },

  // Clear all data
  clearAll() {
    localStorage.removeItem(this.KEYS.PROFILE);
    localStorage.removeItem(this.KEYS.MEALS);
    localStorage.removeItem(this.KEYS.WEIGHTS);
    localStorage.removeItem(this.KEYS.WATER);
  },

  // Generate 30 days of realistic demo health data
  seedDemoData() {
    this.clearAll();

    // 1. Initial Profile
    const profile = {
      name: 'สมชาย รักสุขภาพ',
      gender: 'male',
      age: 29,
      weight: 70.4,       // Current weight
      height: 175.0,
      targetWeight: 67.0,
      activityLevel: 'moderate',
      goal: 'lose_standard', // -500 kcal
      macroPreset: 'high_protein',
      customTarget: 0,
      createdAt: new Date(Date.now() - 30 * 86400000).toISOString()
    };
    this.saveProfile(profile);

    // 2. 30-Day Weight Log (Trending down from 74.0 kg to 70.4 kg)
    const weightLogs = [];
    const today = new Date();
    let currWeight = 74.2;

    for (let i = 30; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const dateStr = this.formatLocalDate(d);

      // Realistic weight fluctuation with overall downward trend
      const dailyDrop = 0.12 + (Math.random() * 0.1 - 0.05);
      currWeight = Math.max(70.2, currWeight - dailyDrop + (Math.random() > 0.6 ? 0.2 : 0));
      
      weightLogs.push({
        id: 'wt_' + dateStr,
        date: dateStr,
        weight: +(currWeight).toFixed(1),
        notes: i % 7 === 0 ? 'ชั่งน้ำหนักตอนเช้าหลังตื่นนอน' : '',
        updatedAt: d.toISOString()
      });
    }
    this.saveWeightLogs(weightLogs);

    // 3. Realistic Meal Sample Database
    const sampleFoods = {
      breakfast: [
        { name: 'ข้าวต้มกุ้งไข่ลวก', cal: 350, c: 45, p: 22, f: 8, fb: 2, s: 2, na: 650, icon: '🥣' },
        { name: 'อกไก่ต้ม ข้าวกล้อง และผักลวก', cal: 420, c: 48, p: 38, f: 6, fb: 4, s: 1, na: 380, icon: '🍗' },
        { name: 'แซนวิชทูน่าโฮลวีต ไข่ดาวน้ำ', cal: 380, c: 36, p: 28, f: 12, fb: 5, s: 3, na: 520, icon: '🥪' },
        { name: 'ข้าวโอ๊ต กล้วยหอม และเวย์โปรตีน', cal: 390, c: 55, p: 30, f: 6, fb: 6, s: 14, na: 120, icon: '🍌' }
      ],
      lunch: [
        { name: 'กะเพราอกไก่ไข่ดาวไม่น้ำมัน ข้าวไรซ์เบอร์รี่', cal: 520, c: 62, p: 42, f: 12, fb: 4, s: 3, na: 780, icon: '🍛' },
        { name: 'ส้มตำไทย ไก่ย่างไม่ติดหนัง ข้าวเหนียวครึ่งห่อ', cal: 480, c: 54, p: 36, f: 14, fb: 5, s: 8, na: 950, icon: '🥗' },
        { name: 'ก๋วยเตี๋ยวเส้นหมี่ลูกชิ้นอกไก่น้ำใส', cal: 410, c: 50, p: 32, f: 8, fb: 3, s: 4, na: 890, icon: '🍜' },
        { name: 'สเต็กอกไก่ ซอสพริกไทยดำ สลัดผัก', cal: 460, c: 22, p: 46, f: 18, fb: 6, s: 4, na: 620, icon: '🥩' },
        { name: 'ข้าวมันไก่เนื้ออก (ไม่เอาหนัง)', cal: 560, c: 68, p: 34, f: 16, fb: 2, s: 2, na: 750, icon: '🍚' }
      ],
      dinner: [
        { name: 'สลัดแซลมอนย่าง อะโวคาโด น้ำสลัดงาญี่ปุ่น', cal: 450, c: 18, p: 35, f: 26, fb: 6, s: 5, na: 480, icon: '🥗' },
        { name: 'ต้มยำกุ้งน้ำใส ข้าวสวย 1 ทัพพี', cal: 360, c: 42, p: 28, f: 7, fb: 3, s: 4, na: 820, icon: '🍲' },
        { name: 'ยำวุ้นเส้นกุ้งและหมูสับ (หวานน้อย)', cal: 380, c: 45, p: 24, f: 10, fb: 3, s: 6, na: 880, icon: '🦐' },
        { name: 'แกงจืดเต้าหู้หมูสับ ผักกาดขาว', cal: 280, c: 14, p: 26, f: 12, fb: 4, s: 3, na: 640, icon: '🍲' }
      ],
      snack: [
        { name: 'กรีกโยเกิร์ตผสมเบอร์รี่สด', cal: 160, c: 18, p: 15, f: 3, fb: 3, s: 10, na: 60, icon: '🫐' },
        { name: 'แอปเปิ้ลเขียว 1 ผล + อัลมอนด์ 10 เม็ด', cal: 180, c: 22, p: 4, f: 9, fb: 5, s: 14, na: 5, icon: '🍏' },
        { name: 'อเมริกาโน่เย็น ไม่หวาน', cal: 15, c: 2, p: 1, f: 0, fb: 0, s: 0, na: 10, icon: '☕' },
        { name: 'โปรตีนเชค 1 สกู๊ป', cal: 140, c: 4, p: 27, f: 2, fb: 1, s: 1, na: 150, icon: '🥤' }
      ]
    };

    const mealLogs = [];
    const waterData = {};

    for (let i = 30; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const dateStr = this.formatLocalDate(d);

      // Pick meals for this day
      const bMeal = sampleFoods.breakfast[Math.floor(Math.random() * sampleFoods.breakfast.length)];
      const lMeal = sampleFoods.lunch[Math.floor(Math.random() * sampleFoods.lunch.length)];
      const dMeal = sampleFoods.dinner[Math.floor(Math.random() * sampleFoods.dinner.length)];
      const sMeal = Math.random() > 0.2 ? sampleFoods.snack[Math.floor(Math.random() * sampleFoods.snack.length)] : null;

      const dayMeals = [
        { ...bMeal, type: 'breakfast' },
        { ...lMeal, type: 'lunch' },
        { ...dMeal, type: 'dinner' }
      ];
      if (sMeal) dayMeals.push({ ...sMeal, type: 'snack' });

      dayMeals.forEach((item, idx) => {
        mealLogs.push({
          id: `seed_${dateStr}_${idx}`,
          date: dateStr,
          mealType: item.type,
          foodName: item.name,
          calories: item.cal,
          carbs: item.c,
          protein: item.p,
          fat: item.f,
          fiber: item.fb,
          sugar: item.s,
          sodium: item.na,
          portion: 1,
          portionUnit: 'จาน/ที่',
          image: null,
          notes: 'บันทึกอัตโนมัติ (Demo)',
          healthScore: 'ดีเยี่ยม',
          createdAt: new Date(d.getTime() + (idx * 4 + 7) * 3600000).toISOString()
        });
      });

      // Water intake ~ 2000 - 2750 ml
      waterData[dateStr] = Math.round(2000 + Math.random() * 750);
    }

    this.saveMeals(mealLogs);
    localStorage.setItem(this.KEYS.WATER, JSON.stringify(waterData));

    return { success: true, count: mealLogs.length };
  }
};

// Export to window
if (typeof window !== 'undefined') {
  window.Storage = Storage;
}
