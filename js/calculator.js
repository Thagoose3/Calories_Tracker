/**
 * NutriTrack AI - Calculator Module
 * Calculates BMR, TDEE, Calorie Targets, Macros, BMI, and Water Intake
 */

const Calculator = {
  // Activity Multipliers
  ACTIVITY_MULTIPLIERS: {
    sedentary: 1.2,       // นั่งทำงานอยู่กับที่ ไม่ออกกำลังกาย
    light: 1.375,         // ออกกำลังกายเบาๆ 1-3 วัน/สัปดาห์
    moderate: 1.55,       // ออกกำลังกายปานกลาง 3-5 วัน/สัปดาห์
    active: 1.725,        // ออกกำลังกายหนัก 6-7 วัน/สัปดาห์
    very_active: 1.9      // ออกกำลังกายหนักมาก / นักกีฬา / ใช้แรงงานทั้งวัน
  },

  // Goal Calorie Adjustments (kcal/day)
  GOAL_ADJUSTMENTS: {
    lose_slow: -300,      // ลดน้ำหนักช้าๆ ปลอดภัย (-0.3 กก./สัปดาห์)
    lose_standard: -500,  // ลดน้ำหนักมาตรฐาน (-0.5 กก./สัปดาห์)
    lose_fast: -750,      // ลดน้ำหนักแบบเร่งรัด (-0.75 กก./สัปดาห์)
    maintain: 0,          // รักษาน้ำหนัก
    gain_lean: 300,       // เพิ่มกล้ามเนื้อ/น้ำหนักแบบลีน (+0.3 กก./สัปดาห์)
    gain_fast: 500        // เพิ่มน้ำหนัก (+0.5 กก./สัปดาห์)
  },

  // Macro Splits (% Carbs / % Protein / % Fat) - อิงเกณฑ์โภชนาการจริง (โปรตีน ~1.5 - 2.0 เท่าของน้ำหนักตัว)
  MACRO_PRESETS: {
    balanced: { carbs: 50, protein: 20, fat: 30, name: 'สมดุลสุขภาพ (Carb 50% / Prot 20% / Fat 30%)' },
    lean_fit: { carbs: 45, protein: 25, fat: 30, name: 'ลดไขมัน / รูปร่างกระชับ (Carb 45% / Prot 25% / Fat 30%)' },
    high_protein: { carbs: 40, protein: 30, fat: 30, name: 'สร้างกล้ามเนื้อ / ฟิตเนส (Carb 40% / Prot 30% / Fat 30%)' },
    low_carb: { carbs: 25, protein: 30, fat: 45, name: 'คาร์โบไฮเดรตต่ำ (Carb 25% / Prot 30% / Fat 45%)' },
    keto: { carbs: 5, protein: 20, fat: 75, name: 'คีโตเจนิค (Carb 5% / Prot 20% / Fat 75%)' },
    endurance: { carbs: 60, protein: 18, fat: 22, name: 'นักกีฬา / ใช้พลังงานสูง (Carb 60% / Prot 18% / Fat 22%)' }
  },

  /**
   * คำนวณ BMR (Basal Metabolic Rate) ด้วยสูตร Mifflin-St Jeor
   * @param {string} gender 'male' | 'female'
   * @param {number} weight กิโลกรัม (kg)
   * @param {number} height เซนติเมตร (cm)
   * @param {number} age ปี (years)
   * @returns {number} BMR ในหน่วย kcal
   */
  calculateBMR(gender, weight, height, age) {
    if (!weight || !height || !age) return 0;
    // Mifflin-St Jeor:
    // ชาย: (10 × weight) + (6.25 × height) - (5 × age) + 5
    // หญิง: (10 × weight) + (6.25 × height) - (5 × age) - 161
    const base = (10 * weight) + (6.25 * height) - (5 * age);
    const bmr = gender === 'male' ? base + 5 : base - 161;
    return Math.round(Math.max(bmr, 800));
  },

  /**
   * คำนวณ TDEE (Total Daily Energy Expenditure)
   * @param {number} bmr
   * @param {string} activityLevel 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active'
   * @returns {number} TDEE ในหน่วย kcal
   */
  calculateTDEE(bmr, activityLevel) {
    const multiplier = this.ACTIVITY_MULTIPLIERS[activityLevel] || 1.2;
    return Math.round(bmr * multiplier);
  },

  /**
   * คำนวณเป้าหมายแคลลอรี่ต่อวัน (Target Daily Calories)
   * @param {number} tdee
   * @param {string} goal
   * @param {number} customTarget
   * @returns {number} Calorie target ในหน่วย kcal
   */
  calculateTargetCalories(tdee, goal, customTarget = null) {
    if (goal === 'custom' && customTarget && customTarget > 500) {
      return Math.round(customTarget);
    }
    const adjustment = this.GOAL_ADJUSTMENTS[goal] !== undefined ? this.GOAL_ADJUSTMENTS[goal] : 0;
    const target = tdee + adjustment;
    // ป้องกันไม่ให้แคลลอรี่ต่ำกว่าเกณฑ์อันตราย (อย่างน้อย 1,000 - 1,200 kcal)
    return Math.max(Math.round(target), 1100);
  },

  /**
   * คำนวณสัดส่วนสารอาหารหลัก (Macros) ในหน่วยกรัม
   * โปรตีน: 4 kcal/g, คาร์โบไฮเดรต: 4 kcal/g, ไขมัน: 9 kcal/g
   * @param {number} targetCalories
   * @param {string} preset 'balanced' | 'lean_fit' | 'high_protein' | 'low_carb' | 'keto' | 'endurance'
   * @param {number} weight น้ำหนักตัว (กก.) เพื่อคำนวณอัตราส่วน g/kg
   * @returns {Object} { protein: g, carbs: g, fat: g, proteinPerKg: string, presetName: string }
   */
  calculateMacros(targetCalories, preset = 'balanced', weight = 70) {
    const macroRatio = this.MACRO_PRESETS[preset] || this.MACRO_PRESETS.balanced;
    const carbKcal = targetCalories * (macroRatio.carbs / 100);
    const proteinKcal = targetCalories * (macroRatio.protein / 100);
    const fatKcal = targetCalories * (macroRatio.fat / 100);

    const proteinGrams = Math.round(proteinKcal / 4);
    const carbsGrams = Math.round(carbKcal / 4);
    const fatGrams = Math.round(fatKcal / 9);

    const proteinPerKg = weight && weight > 0 ? (proteinGrams / weight).toFixed(1) : '1.5';

    return {
      carbs: carbsGrams,
      protein: proteinGrams,
      fat: fatGrams,
      proteinPerKg: proteinPerKg,
      presetName: macroRatio.name
    };
  },

  /**
   * คำนวณ BMI และเกณฑ์สุขภาพ (อิงเกณฑ์เอเชีย/สากล)
   * @param {number} weight กก.
   * @param {number} height ซม.
   * @returns {Object} { bmi, status, statusColor, idealMinWeight, idealMaxWeight }
   */
  calculateBMI(weight, height) {
    if (!weight || !height) return { bmi: 0, status: '-', statusColor: 'text-gray-400', idealMinWeight: 0, idealMaxWeight: 0 };
    
    const heightInMeters = height / 100;
    const bmi = +(weight / (heightInMeters * heightInMeters)).toFixed(1);

    // เกณฑ์เอเชีย (Asian BMI criteria)
    let status = '';
    let statusColor = '';
    let statusBg = '';

    if (bmi < 18.5) {
      status = 'น้ำหนักต่ำกว่าเกณฑ์ (Underweight)';
      statusColor = 'text-blue-500';
      statusBg = 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300';
    } else if (bmi < 23.0) {
      status = 'น้ำหนักปกติ สมส่วน (Normal)';
      statusColor = 'text-emerald-500';
      statusBg = 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300';
    } else if (bmi < 25.0) {
      status = 'น้ำหนักเกิน / ท้วม (Overweight)';
      statusColor = 'text-amber-500';
      statusBg = 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300';
    } else if (bmi < 30.0) {
      status = 'อ้วนระดับ 1 (Obese Class 1)';
      statusColor = 'text-orange-500';
      statusBg = 'bg-orange-50 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300';
    } else {
      status = 'อ้วนระดับ 2 / อันตราย (Obese Class 2)';
      statusColor = 'text-rose-500';
      statusBg = 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300';
    }

    // น้ำหนักในอุดมคติ (BMI 18.5 - 22.9)
    const idealMinWeight = Math.round(18.5 * heightInMeters * heightInMeters);
    const idealMaxWeight = Math.round(22.9 * heightInMeters * heightInMeters);

    return {
      bmi,
      status,
      statusColor,
      statusBg,
      idealMinWeight,
      idealMaxWeight
    };
  },

  /**
   * คำนวณปริมาณน้ำดื่มที่แนะนำต่อวัน (มล.)
   * สูตรมาตรฐาน: น้ำหนัก (กก.) × 33 ถึง 35 มล.
   * @param {number} weight กก.
   * @returns {number} มิลลิลิตร (ml)
   */
  calculateDailyWater(weight) {
    if (!weight) return 2000;
    return Math.round(weight * 33);
  },

  /**
   * คำนวณงบประมาณแคลลอรี่คงเหลือ (Calorie Budget Summary)
   * @param {number} targetCalories เป้าหมายประจำวัน
   * @param {Array} meals รายการมื้ออาหารของวันนั้น
   * @returns {Object} { consumed, remaining, percentage, isOver, macros }
   */
  calculateDailyBudget(targetCalories, meals = []) {
    let consumed = 0;
    let carbs = 0;
    let protein = 0;
    let fat = 0;
    let fiber = 0;
    let sugar = 0;
    let sodium = 0;

    meals.forEach(meal => {
      consumed += Number(meal.calories) || 0;
      carbs += Number(meal.carbs) || 0;
      protein += Number(meal.protein) || 0;
      fat += Number(meal.fat) || 0;
      fiber += Number(meal.fiber) || 0;
      sugar += Number(meal.sugar) || 0;
      sodium += Number(meal.sodium) || 0;
    });

    consumed = Math.round(consumed);
    const remaining = targetCalories - consumed;
    const percentage = targetCalories > 0 ? Math.min(Math.round((consumed / targetCalories) * 100), 100) : 0;
    const rawPercentage = targetCalories > 0 ? Math.round((consumed / targetCalories) * 100) : 0;

    return {
      target: targetCalories,
      consumed,
      remaining,
      percentage,
      rawPercentage,
      isOver: remaining < 0,
      macros: {
        carbs: Math.round(carbs),
        protein: Math.round(protein),
        fat: Math.round(fat),
        fiber: Math.round(fiber),
        sugar: Math.round(sugar),
        sodium: Math.round(sodium)
      }
    };
  }
};

// Export สำหรับ browser
if (typeof window !== 'undefined') {
  window.Calculator = Calculator;
}
