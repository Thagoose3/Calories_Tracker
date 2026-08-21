/**
 * NutriTrack AI - Gemini AI Vision Nutrition Analysis Module
 * Analyzes food images using Google Gemini 2.5/3.7 Flash Multimodal API
 * and incorporates user custom descriptions as primary ground truth for high precision.
 */

const GeminiService = {
  // Models supported
  DEFAULT_MODEL: 'gemini-2.5-flash',

  /**
   * แปลง File Object เป็น Base64 string และ MIME type
   * @param {File} file
   * @returns {Promise<{base64Data: string, mimeType: string}>}
   */
  async fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result;
        const mimeType = result.split(',')[0].split(':')[1].split(';')[0];
        const base64Data = result.split(',')[1];
        resolve({ base64Data, mimeType });
      };
      reader.onerror = error => reject(error);
      reader.readAsDataURL(file);
    });
  },

  /**
   * ส่งรูปภาพไปยัง Google Gemini API เพื่อวิเคราะห์อาหารและคำนวณแคลลอรี่
   * โดยนำข้อความรายละเอียดของผู้ใช้ (customNote) มาเป็นตัวกำหนดความถูกต้องหลัก
   * @param {File|string} imageInput File object หรือ base64 data url
   * @param {string} customNote ชื่อเมนูหรือรายละเอียดเพิ่มเติมที่ผู้ใช้ระบุ
   * @returns {Promise<Object>} ข้อมูลคุณค่าทางโภชนาการและแคลลอรี่
   */
  async analyzeFoodImage(imageInput, customNote = '') {
    const settings = Storage.getSettings();
    const apiKey = settings.geminiApiKey ? settings.geminiApiKey.trim() : '';

    let base64Data = '';
    let mimeType = 'image/jpeg';

    if (imageInput instanceof File) {
      const converted = await this.fileToBase64(imageInput);
      base64Data = converted.base64Data;
      mimeType = converted.mimeType;
    } else if (typeof imageInput === 'string' && imageInput.startsWith('data:')) {
      mimeType = imageInput.split(',')[0].split(':')[1].split(';')[0];
      base64Data = imageInput.split(',')[1];
    } else {
      throw new Error('รูปแบบไฟล์รูปภาพไม่ถูกต้อง');
    }

    // หากไม่มี API Key ให้ใช้ Smart Simulator แบบคำนวณตามข้อความที่ระบุ
    if (!apiKey) {
      console.warn('Gemini API Key not set. Using smart AI simulator with custom note priority.');
      await new Promise(r => setTimeout(r, 1200)); // Simulate AI delay
      return this.simulateAnalysis(customNote, imageInput);
    }

    const modelName = settings.model || this.DEFAULT_MODEL;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;

    const promptText = `
คุณคือนักกำหนดอาหารวิชาชีพและผู้เชี่ยวชาญด้านโภชนาการอาหารไทยและสากลระดับสูง (Senior Certified Clinical Dietitian)
ภารกิจ: วิเคราะห์รูปภาพอาหารร่วมกับข้อความระบุเมนูของผู้ใช้เพื่อประเมินแคลลอรี่และสารอาหารที่ถูกต้องและแม่นยำที่สุด 100%

============================================================
[ข้อมูลสำคัญสูงสุดจากผู้ใช้ (USER SPECIFICATION - GROUND TRUTH)]:
"${customNote ? customNote.trim() : 'ผู้ใช้ไม่ได้ระบุข้อความเพิ่มเติม ให้ระบุเมนูจากภาพโดยตรง'}"
============================================================

กฎเหล็กในการวิเคราะห์ (STRICT RULES):
1. **ความสำคัญอันดับหนึ่งสูงสุด (Highest Priority Ground Truth)**: 
   - หากผู้ใช้ระบุชื่อเมนูจานเดียวแบบมีข้าว+กับข้าว (เช่น "ข้าวสวยหมูทอดกระเทียม", "ข้าวหมูกรอบ", "ข้าวกะเพราไก่", "ข้าวไข่เจียวหมูสับ") คุณต้องคำนวณทั้งพลังงานจากข้าวสวย และพลังงานจากกับข้าว/เนื้อสัตว์ที่ระบุรวมกันเป็น 1 มื้อ (เช่น ข้าวสวย 200 kcal + หมูทอดกระเทียม 320 kcal = ~520 kcal) **ห้ามคำนวณเฉพาะข้าวสวยอย่างเดียวเด็ดขาด**
   - หากมีรายการที่ระบุเครื่องหมาย + หรือบวกเพิ่ม (เช่น "ข้าวสวยหมูทอดกระเทียม + ไข่ดาว 1 ฟอง + ต้มยำกุ้ง", "ข้าวสะโพกไก่ทอด + ปีกบน 2 ชิ้น") ให้แยกคำนวณแต่ละส่วนประกอบแล้วนำมารวมกันเป็นแคลลอรี่และสารอาหารรวมที่แท้จริง
2. **การใช้ภาพร่วมประเมิน**: ใช้ภาพเพื่อดูขนาดจาน ลักษณะการปรุง (ทอดกรอบ, ผัดน้ำมัน, นึ่ง, ย่าง) และตรวจจับส่วนประกอบอื่นที่อาจมีในจาน
3. **การคำนวณสารอาหารตามหลักวิทยาศาสตร์**:
   - พลังงานรวม (kcal) = (Carbs × 4) + (Protein × 4) + (Fat × 9)
   - ระบุ Carbs, Protein, Fat, Fiber, Sugar, Sodium ให้สมดุลตามเมนูจริง

โปรดตอบกลับเป็น Strict JSON Object เท่านั้น (ห้ามมี Markdown code block ครอบ และห้ามมีข้อความอื่นนอกเหนือจาก JSON):
{
  "foodName": "ชื่อเมนูตามที่ผู้ใช้ระบุและภาพ (เช่น ข้าวสวยหมูทอดกระเทียม หรือ ข้าวสะโพกไก่ทอด + ปีกบน 2 ชิ้น)",
  "foodNameEn": "English Dish Name with components",
  "estimatedCalories": 540,
  "carbs": 48,
  "protein": 28,
  "fat": 24,
  "fiber": 2,
  "sugar": 1,
  "sodium": 680,
  "portionDescription": "1 จานมาตรฐาน (ข้าวสวย + หมูทอดกระเทียม)",
  "ingredients": ["ข้าวสวย 1 จาน (~200 kcal)", "หมูทอดกระเทียม 1 ที่ (~320-340 kcal)"],
  "healthScore": "โปรตีนสูง / อิ่มนาน",
  "nutritionAdvice": "มีโปรตีนคุณภาพดี ควรรับประทานร่วมกับผักเคียงสดเพื่อเพิ่มใยอาหารและช่วยการย่อย",
  "confidence": "high"
}
`;

    const requestBody = {
      contents: [
        {
          role: 'user',
          parts: [
            { text: promptText },
            {
              inline_data: {
                mime_type: mimeType,
                data: base64Data
              }
            }
          ]
        }
      ],
      generationConfig: {
        response_mime_type: 'application/json',
        temperature: 0.1
      }
    };

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errMsg = errorData.error ? errorData.error.message : `HTTP Error ${response.status}`;
        throw new Error(`Gemini API Error: ${errMsg}`);
      }

      const data = await response.json();
      const textOutput = data.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!textOutput) {
        throw new Error('ไม่ได้รับการตอบกลับจาก Gemini AI');
      }

      // Parse JSON safely
      let cleanedJson = textOutput.trim();
      if (cleanedJson.startsWith('```json')) {
        cleanedJson = cleanedJson.replace(/^```json\s*/, '').replace(/\s*```$/, '');
      } else if (cleanedJson.startsWith('```')) {
        cleanedJson = cleanedJson.replace(/^```\s*/, '').replace(/\s*```$/, '');
      }

      const parsed = JSON.parse(cleanedJson);
      return {
        ...parsed,
        source: 'gemini_api',
        model: modelName,
        userNoteApplied: !!customNote
      };

    } catch (err) {
      console.error('Gemini Vision Analysis Error:', err);
      const fallbackResult = this.simulateAnalysis(customNote, imageInput);
      fallbackResult.warning = `ไม่สามารถเรียก Gemini API ได้ (${err.message}) จึงใช้ระบบคำนวณอัตโนมัติตามรายละเอียดที่ระบุแทน`;
      return fallbackResult;
    }
  },

  /**
   * Smart AI Food Simulator & Dynamic Nutrition Estimator
   * คำนวณสารอาหารและระบุเมนูอย่างชาญฉลาดโดยตรงตามชื่อเมนูและข้อความที่ผู้ใช้ป้อน
   */
  simulateAnalysis(customNote = '', imageInput = null) {
    const rawNote = customNote ? customNote.trim() : '';

    if (rawNote.length > 0) {
      return this.computeDynamicNutritionFromNote(rawNote);
    }

    // Default curated presets เมื่อไม่ได้พิมพ์ข้อความ
    const defaultDatabase = [
      {
        foodName: 'ข้าวกะเพราอกไก่ไข่ดาว',
        foodNameEn: 'Thai Basil Chicken with Rice & Fried Egg',
        estimatedCalories: 520,
        carbs: 58,
        protein: 34,
        fat: 16,
        fiber: 3,
        sugar: 2,
        sodium: 740,
        portionDescription: '1 จานมาตรฐาน (~350 กรัม)',
        ingredients: ['ข้าวหอมมะลิ 1 จาน (~200 kcal)', 'อกไก่ผัดกะเพรา (~210 kcal)', 'ไข่ดาวทอด 1 ฟอง (~110 kcal)'],
        healthScore: 'ดีเยี่ยม (High Protein)',
        nutritionAdvice: 'โปรตีนสูง อิ่มนาน เหมาะสำหรับการสร้างกล้ามเนื้อและควบคุมน้ำหนัก',
        confidence: 'high'
      },
      {
        foodName: 'ผัดไทยกุ้งสด',
        foodNameEn: 'Pad Thai with Fresh Shrimp',
        estimatedCalories: 560,
        carbs: 68,
        protein: 22,
        fat: 22,
        fiber: 4,
        sugar: 10,
        sodium: 920,
        portionDescription: '1 จาน (~350 กรัม)',
        ingredients: ['เส้นจันท์ผัดซอส', 'กุ้งสด 4-5 ตัว', 'เต้าหู้เหลืองและไข่ไก่', 'ถั่วงอกกุยช่าย'],
        healthScore: 'ปานกลาง (คาร์โบไฮเดรตสูง)',
        nutritionAdvice: 'แนะนำลดการใส่น้ำตาลเพิ่ม และเพิ่มผักเคียงสดเพื่อชะลอการดูดซึมน้ำตาล',
        confidence: 'high'
      },
      {
        foodName: 'สลัดแซลมอนย่าง อะโวคาโด',
        foodNameEn: 'Grilled Salmon Avocado Salad',
        estimatedCalories: 450,
        carbs: 18,
        protein: 32,
        fat: 28,
        fiber: 7,
        sugar: 3,
        sodium: 420,
        portionDescription: '1 ชามสลัด (~320 กรัม)',
        ingredients: ['สเต็กแซลมอนนอร์เวย์ 120g', 'อะโวคาโดสุกครึ่งผล', 'ผักสลัดไฮโดรโปนิกส์รวม', 'น้ำสลัดบัลซามิก'],
        healthScore: 'ดีเยี่ยม (Good Healthy Fats)',
        nutritionAdvice: 'อุดมด้วยโอเมก้า 3 และไขมันดีจากอะโวคาโด ช่วยบำรุงสมองและหัวใจ',
        confidence: 'high'
      },
      {
        foodName: 'ส้มตำไทย ไก่ย่าง ข้าวเหนียว',
        foodNameEn: 'Papaya Salad with Grilled Chicken & Sticky Rice',
        estimatedCalories: 480,
        carbs: 52,
        protein: 32,
        fat: 14,
        fiber: 5,
        sugar: 8,
        sodium: 890,
        portionDescription: '1 เซ็ตมาตรฐาน',
        ingredients: ['ส้มตำไทย 1 จาน (~120 kcal)', 'น่องสะโพกไก่ย่าง (~200 kcal)', 'ข้าวเหนียวนึ่ง 1 ห่อ (~160 kcal)'],
        healthScore: 'สมดุล (แคลลอรี่กำลังดี)',
        nutritionAdvice: 'มีไฟเบอร์สูงและโปรตีนแน่น แนะนำทานข้าวเหนียวในปริมาณพอเหมาะ',
        confidence: 'high'
      }
    ];

    const selected = defaultDatabase[Math.floor(Math.random() * defaultDatabase.length)];
    return {
      ...selected,
      source: 'smart_simulator',
      userNoteApplied: false
    };
  },

  /**
   * คำนวณสารอาหารแบบ Multi-Component Break-down ตามชื่อเมนูและส่วนประกอบในข้อความ
   * รองรับทั้งแบบเมนูจานเดียว (ข้าวสวยหมูทอดกระเทียม) และแบบบวกเพิ่ม (+ ไข่ดาว + ไก่ทอด 2 ชิ้น)
   */
  computeDynamicNutritionFromNote(note) {
    const rawText = note.trim();
    
    // แยกส่วนประกอบด้วยเครื่องหมาย +, &, ,, กับ, และ, รวม, พร้อม, \n
    const subParts = rawText.split(/[+&,\n]|(?:\s+กับ\s+)|(?:\s+และ\s+)|(?:\s+รวม\s+)|(?:\s+พร้อม\s+)/)
      .map(p => p.trim())
      .filter(p => p.length > 0);

    let totalCalories = 0;
    let totalCarbs = 0;
    let totalProtein = 0;
    let totalFat = 0;
    let totalFiber = 0;
    let totalSugar = 0;
    let totalSodium = 0;
    let ingredientsList = [];

    // Helper: ดึงจำนวนชิ้น / ไม้ / ฟอง / ห่อ / จาน / ถ้วย
    const extractQuantity = (str) => {
      const match = str.match(/(\d+)\s*(?:ชิ้น|ไม้|ฟอง|ห่อ|จาน|ถ้วย|แก้ว|ลูก|ก้อน|ที่|กล่อง|ตัว)/i);
      return match ? parseInt(match[1]) : 1;
    };

    // ประมวลผลแต่ละส่วนประกอบ (Sub-component)
    subParts.forEach(part => {
      const lower = part.toLowerCase();
      const qty = Math.max(1, Math.min(extractQuantity(part), 10)); // Clamp 1-10

      let hasRiceOrStarch = false;
      let hasDishOrMeat = false;

      // -------------------------------------------------------------
      // 1. ตรวจจับข้าว / แป้ง / เส้น (Rice & Starch Detection)
      // -------------------------------------------------------------
      if (lower.includes('ข้าวเหนียว')) {
        totalCalories += 160 * qty; totalCarbs += 36 * qty; totalProtein += 3.5 * qty; totalFat += 0.5 * qty;
        ingredientsList.push(`ข้าวเหนียวนึ่ง (${qty} ห่อ)`);
        hasRiceOrStarch = true;
      } else if (lower.includes('ข้าวมัน')) {
        totalCalories += 280 * qty; totalCarbs += 42 * qty; totalProtein += 4.5 * qty; totalFat += 10 * qty; totalSodium += 180 * qty;
        ingredientsList.push(`ข้าวมันหุงน้ำซุป (${qty} จาน)`);
        hasRiceOrStarch = true;
      } else if (lower.includes('ข้าวผัด')) {
        totalCalories += 360 * qty; totalCarbs += 52 * qty; totalProtein += 7 * qty; totalFat += 14 * qty; totalSodium += 450 * qty;
        ingredientsList.push(`ข้าวผัดปรุงรส (${qty} จาน)`);
        hasRiceOrStarch = true;
      } else if (lower.startsWith('ข้าวสวย') || lower.startsWith('ข้าวเปล่า') || lower.startsWith('ข้าวกล้อง') || lower.startsWith('ข้าวไรซ์เบอร์รี่') || lower.startsWith('ข้าว') || lower.includes('ข้าวสวย') || lower.includes('ข้าวเปล่า')) {
        totalCalories += 200 * qty; totalCarbs += 44 * qty; totalProtein += 4 * qty; totalFat += 0.5 * qty;
        ingredientsList.push(`ข้าวสวย (${qty} จาน/ทัพพี)`);
        hasRiceOrStarch = true;
      } else if (lower.includes('เส้นก๋วยเตี๋ยว') || lower.includes('บะหมี่') || lower.includes('เส้นเล็ก') || lower.includes('เส้นใหญ่') || lower.includes('วุ้นเส้น')) {
        totalCalories += 180 * qty; totalCarbs += 40 * qty; totalProtein += 3 * qty; totalFat += 1 * qty;
        ingredientsList.push(`เส้น (${qty} ชาม)`);
        hasRiceOrStarch = true;
      }

      // -------------------------------------------------------------
      // 2. ตรวจจับกับข้าว / เนื้อสัตว์ / เมนูจานหลัก (Dish & Meat Detection)
      // -------------------------------------------------------------
      // 2.1 เมนูกระเทียม / หมูทอด / ไก่ทอดกระเทียม
      if (lower.includes('หมูทอดกระเทียม') || lower.includes('หมูกระเทียม') || lower.includes('หมูผัดกระเทียม')) {
        totalCalories += 330 * qty; totalCarbs += 4 * qty; totalProtein += 24 * qty; totalFat += 23 * qty; totalSodium += 520 * qty;
        ingredientsList.push(`หมูทอดกระเทียม (${qty} ที่)`);
        hasDishOrMeat = true;
      } else if (lower.includes('ไก่ทอดกระเทียม') || lower.includes('ไก่กระเทียม') || lower.includes('ไก่ผัดกระเทียม')) {
        totalCalories += 260 * qty; totalCarbs += 4 * qty; totalProtein += 26 * qty; totalFat += 15 * qty; totalSodium += 460 * qty;
        ingredientsList.push(`ไก่ทอดกระเทียม (${qty} ที่)`);
        hasDishOrMeat = true;
      } else if (lower.includes('หมูทอด') && !lower.includes('กระเทียม')) {
        totalCalories += 300 * qty; totalCarbs += 4 * qty; totalProtein += 22 * qty; totalFat += 22 * qty; totalSodium += 420 * qty;
        ingredientsList.push(`หมูทอด (${qty} ที่)`);
        hasDishOrMeat = true;
      }

      // 2.2 ชิ้นส่วนไก่ (Chicken Cuts & Prep)
      if (lower.includes('สะโพก') && (lower.includes('ทอด') || lower.includes('ไก่ทอด'))) {
        totalCalories += 270 * qty; totalCarbs += 6 * qty; totalProtein += 20 * qty; totalFat += 19 * qty; totalSodium += 280 * qty;
        ingredientsList.push(`สะโพกไก่ทอด (${qty} ชิ้น)`);
        hasDishOrMeat = true;
      } else if (lower.includes('สะโพก') && (lower.includes('ย่าง') || lower.includes('อบ') || lower.includes('ต้ม'))) {
        totalCalories += 180 * qty; totalCarbs += 1 * qty; totalProtein += 22 * qty; totalFat += 10 * qty; totalSodium += 220 * qty;
        ingredientsList.push(`สะโพกไก่ย่าง (${qty} ชิ้น)`);
        hasDishOrMeat = true;
      } else if ((lower.includes('ปีกบน') || lower.includes('ปีกไก่') || lower.includes('ปีกกลาง')) && (lower.includes('ทอด') || lower.includes('ไก่ทอด'))) {
        totalCalories += 100 * qty; totalCarbs += 2 * qty; totalProtein += 8 * qty; totalFat += 7 * qty; totalSodium += 150 * qty;
        ingredientsList.push(`ปีกบนไก่ทอด (${qty} ชิ้น)`);
        hasDishOrMeat = true;
      } else if ((lower.includes('ปีกบน') || lower.includes('ปีกไก่') || lower.includes('ปีกกลาง')) && (lower.includes('ย่าง') || lower.includes('ต้ม'))) {
        totalCalories += 75 * qty; totalCarbs += 0 * qty; totalProtein += 8 * qty; totalFat += 4.5 * qty; totalSodium += 120 * qty;
        ingredientsList.push(`ปีกไก่ย่าง (${qty} ชิ้น)`);
        hasDishOrMeat = true;
      } else if (lower.includes('น่อง') && (lower.includes('ทอด') || lower.includes('ไก่ทอด'))) {
        totalCalories += 180 * qty; totalCarbs += 5 * qty; totalProtein += 14 * qty; totalFat += 11 * qty; totalSodium += 240 * qty;
        ingredientsList.push(`น่องไก่ทอด (${qty} ชิ้น)`);
        hasDishOrMeat = true;
      } else if (lower.includes('น่อง') && (lower.includes('ย่าง') || lower.includes('ต้ม') || lower.includes('อบ'))) {
        totalCalories += 120 * qty; totalCarbs += 0 * qty; totalProtein += 16 * qty; totalFat += 6 * qty; totalSodium += 180 * qty;
        ingredientsList.push(`น่องไก่ย่าง (${qty} ชิ้น)`);
        hasDishOrMeat = true;
      } else if (lower.includes('อกไก่') && (lower.includes('ต้ม') || lower.includes('นึ่ง') || lower.includes('ย่าง') || lower.includes('คลีน'))) {
        totalCalories += 165 * qty; totalCarbs += 0 * qty; totalProtein += 33 * qty; totalFat += 3 * qty; totalSodium += 90 * qty;
        ingredientsList.push(`อกไก่ต้ม/ย่าง (${qty} ชิ้น)`);
        hasDishOrMeat = true;
      } else if (lower.includes('อกไก่ทอด') || lower.includes('ไก่ป๊อป') || lower.includes('นักเก็ต')) {
        totalCalories += 240 * qty; totalCarbs += 10 * qty; totalProtein += 24 * qty; totalFat += 11 * qty; totalSodium += 320 * qty;
        ingredientsList.push(`อกไก่ทอด (${qty} ชิ้น)`);
        hasDishOrMeat = true;
      } else if (lower.includes('ไก่ทอด') && !hasDishOrMeat) {
        totalCalories += 220 * qty; totalCarbs += 5 * qty; totalProtein += 18 * qty; totalFat += 14 * qty; totalSodium += 280 * qty;
        ingredientsList.push(`ไก่ทอด (${qty} ชิ้น)`);
        hasDishOrMeat = true;
      } else if (lower.includes('ไก่ย่าง') && !hasDishOrMeat) {
        totalCalories += 140 * qty; totalCarbs += 1 * qty; totalProtein += 18 * qty; totalFat += 7 * qty; totalSodium += 220 * qty;
        ingredientsList.push(`ไก่ย่าง (${qty} ชิ้น)`);
        hasDishOrMeat = true;
      }

      // 2.3 หมู / เนื้อ / ซีฟู้ด / ไข่
      if (lower.includes('หมูปิ้ง')) {
        totalCalories += 130 * qty; totalCarbs += 4 * qty; totalProtein += 8 * qty; totalFat += 9 * qty; totalSodium += 200 * qty; totalSugar += 3 * qty;
        ingredientsList.push(`หมูปิ้ง (${qty} ไม้)`);
        hasDishOrMeat = true;
      } else if (lower.includes('หมูกรอบ') && !lower.includes('กะเพรา') && !lower.includes('คะน้า')) {
        totalCalories += 360 * qty; totalCarbs += 4 * qty; totalProtein += 16 * qty; totalFat += 32 * qty; totalSodium += 380 * qty;
        ingredientsList.push(`หมูกรอบ (${qty} ส่วน)`);
        hasDishOrMeat = true;
      } else if (lower.includes('คอหมูย่าง')) {
        totalCalories += 260 * qty; totalCarbs += 2 * qty; totalProtein += 18 * qty; totalFat += 20 * qty; totalSodium += 300 * qty;
        ingredientsList.push(`คอหมูย่าง (${qty} ส่วน)`);
        hasDishOrMeat = true;
      } else if (lower.includes('หมูแดง') || lower.includes('หมูอบ')) {
        totalCalories += 200 * qty; totalCarbs += 6 * qty; totalProtein += 22 * qty; totalFat += 9 * qty; totalSodium += 280 * qty;
        ingredientsList.push(`หมูแดง (${qty} ส่วน)`);
        hasDishOrMeat = true;
      } else if (lower.includes('ขาหมู')) {
        totalCalories += 350 * qty; totalCarbs += 4 * qty; totalProtein += 22 * qty; totalFat += 28 * qty; totalSodium += 550 * qty;
        ingredientsList.push(`ขาหมูพะโล้ (${qty} ที่)`);
        hasDishOrMeat = true;
      }

      // 2.4 เมนูผัดกะเพรา & ผัดผัก
      if (lower.includes('กะเพราหมูกรอบ')) {
        totalCalories += 380 * qty; totalCarbs += 8 * qty; totalProtein += 18 * qty; totalFat += 32 * qty; totalSodium += 650 * qty;
        ingredientsList.push(`ผัดกะเพราหมูกรอบ (${qty} ที่)`);
        hasDishOrMeat = true;
      } else if (lower.includes('กะเพราหมู') || lower.includes('กะเพราหมูสับ') || lower.includes('กะเพราหมูชิ้น')) {
        totalCalories += 260 * qty; totalCarbs += 8 * qty; totalProtein += 22 * qty; totalFat += 16 * qty; totalSodium += 620 * qty;
        ingredientsList.push(`ผัดกะเพราหมู (${qty} ที่)`);
        hasDishOrMeat = true;
      } else if (lower.includes('กะเพราไก่') || lower.includes('กะเพราอกไก่')) {
        totalCalories += 210 * qty; totalCarbs += 8 * qty; totalProtein += 26 * qty; totalFat += 9 * qty; totalSodium += 580 * qty;
        ingredientsList.push(`ผัดกะเพราไก่ (${qty} ที่)`);
        hasDishOrMeat = true;
      } else if (lower.includes('กะเพราเนื้อ')) {
        totalCalories += 280 * qty; totalCarbs += 8 * qty; totalProtein += 24 * qty; totalFat += 17 * qty; totalSodium += 640 * qty;
        ingredientsList.push(`ผัดกะเพราเนื้อ (${qty} ที่)`);
        hasDishOrMeat = true;
      } else if (lower.includes('กะเพรากุ้ง') || lower.includes('กะเพราหมึก') || lower.includes('กะเพราทะเล') || lower.includes('กะเพราซีฟู้ด')) {
        totalCalories += 180 * qty; totalCarbs += 8 * qty; totalProtein += 20 * qty; totalFat += 7 * qty; totalSodium += 590 * qty;
        ingredientsList.push(`ผัดกะเพราทะเล (${qty} ที่)`);
        hasDishOrMeat = true;
      } else if (lower.includes('กะเพรา') && !hasDishOrMeat) {
        totalCalories += 240 * qty; totalCarbs += 8 * qty; totalProtein += 22 * qty; totalFat += 14 * qty; totalSodium += 620 * qty;
        ingredientsList.push(`ผัดกะเพรา (${qty} ที่)`);
        hasDishOrMeat = true;
      } else if (lower.includes('คะน้าหมูกรอบ') || lower.includes('แขนงหมูกรอบ')) {
        totalCalories += 340 * qty; totalCarbs += 10 * qty; totalProtein += 16 * qty; totalFat += 28 * qty; totalSodium += 580 * qty;
        ingredientsList.push(`ผัดคะน้าหมูกรอบ (${qty} ที่)`);
        hasDishOrMeat = true;
      } else if (lower.includes('พริกแกงหมูกรอบ')) {
        totalCalories += 380 * qty; totalCarbs += 10 * qty; totalProtein += 16 * qty; totalFat += 32 * qty; totalSodium += 620 * qty;
        ingredientsList.push(`ผัดพริกแกงหมูกรอบ (${qty} ที่)`);
        hasDishOrMeat = true;
      } else if (lower.includes('พริกแกงหมู') || lower.includes('พริกแกงไก่') || lower.includes('ผัดพริกแกง')) {
        totalCalories += 260 * qty; totalCarbs += 10 * qty; totalProtein += 20 * qty; totalFat += 16 * qty; totalSodium += 580 * qty;
        ingredientsList.push(`ผัดพริกแกง (${qty} ที่)`);
        hasDishOrMeat = true;
      } else if (lower.includes('ผัดผักรวม') || lower.includes('ผัดผักบุ้ง') || lower.includes('ผัดกะหล่ำ')) {
        totalCalories += 140 * qty; totalCarbs += 10 * qty; totalProtein += 4 * qty; totalFat += 10 * qty; totalSodium += 450 * qty;
        ingredientsList.push(`ผัดผัก (${qty} ที่)`);
        hasDishOrMeat = true;
      }

      // 2.5 เมนูไข่
      if (lower.includes('ไข่ดาว')) {
        totalCalories += 110 * qty; totalCarbs += 0.5 * qty; totalProtein += 6.5 * qty; totalFat += 9 * qty; totalSodium += 70 * qty;
        ingredientsList.push(`ไข่ดาว (${qty} ฟอง)`);
        hasDishOrMeat = true;
      } else if (lower.includes('ไข่เจียวหมูสับ')) {
        totalCalories += 240 * qty; totalCarbs += 2 * qty; totalProtein += 14 * qty; totalFat += 20 * qty; totalSodium += 280 * qty;
        ingredientsList.push(`ไข่เจียวหมูสับ (${qty} ฟอง)`);
        hasDishOrMeat = true;
      } else if (lower.includes('ไข่เจียว')) {
        totalCalories += 160 * qty; totalCarbs += 1 * qty; totalProtein += 6.5 * qty; totalFat += 14 * qty; totalSodium += 150 * qty;
        ingredientsList.push(`ไข่เจียว (${qty} ฟอง)`);
        hasDishOrMeat = true;
      } else if (lower.includes('ไข่ต้ม') || lower.includes('ไข่ลวก') || lower.includes('ไข่ออนเซ็น')) {
        totalCalories += 75 * qty; totalCarbs += 0.5 * qty; totalProtein += 6.5 * qty; totalFat += 5 * qty; totalSodium += 60 * qty;
        ingredientsList.push(`ไข่ต้ม (${qty} ฟอง)`);
        hasDishOrMeat = true;
      }

      // 2.6 เมนูแกง / ซุป / ต้ม / ส้มตำ
      if (lower.includes('ส้มตำ') || lower.includes('ตำไทย') || lower.includes('ตำปลาร้า')) {
        totalCalories += 120 * qty; totalCarbs += 24 * qty; totalProtein += 4 * qty; totalFat += 2 * qty; totalFiber += 4 * qty; totalSugar += 8 * qty; totalSodium += 850 * qty;
        ingredientsList.push(`ส้มตำ (${qty} จาน)`);
        hasDishOrMeat = true;
      } else if (lower.includes('ลาบ') || lower.includes('น้ำตก')) {
        totalCalories += 180 * qty; totalCarbs += 6 * qty; totalProtein += 20 * qty; totalFat += 9 * qty; totalSodium += 620 * qty;
        ingredientsList.push(`ลาบ/น้ำตก (${qty} จาน)`);
        hasDishOrMeat = true;
      } else if (lower.includes('ต้มยำ')) {
        totalCalories += 140 * qty; totalCarbs += 8 * qty; totalProtein += 18 * qty; totalFat += 4 * qty; totalSodium += 750 * qty;
        ingredientsList.push(`ต้มยำ (${qty} ถ้วย)`);
        hasDishOrMeat = true;
      } else if (lower.includes('แกงจืด') || lower.includes('ต้มจืด')) {
        totalCalories += 120 * qty; totalCarbs += 4 * qty; totalProtein += 14 * qty; totalFat += 5 * qty; totalSodium += 580 * qty;
        ingredientsList.push(`แกงจืดเต้าหู้หมูสับ (${qty} ถ้วย)`);
        hasDishOrMeat = true;
      } else if (lower.includes('แกงเขียวหวาน') || lower.includes('พะแนง') || lower.includes('มัสมั่น') || lower.includes('แกงกะทิ')) {
        totalCalories += 320 * qty; totalCarbs += 14 * qty; totalProtein += 18 * qty; totalFat += 22 * qty; totalSodium += 680 * qty;
        ingredientsList.push(`แกงกะทิ (${qty} ถ้วย)`);
        hasDishOrMeat = true;
      } else if (lower.includes('ผัดไทย')) {
        totalCalories += 520 * qty; totalCarbs += 65 * qty; totalProtein += 20 * qty; totalFat += 20 * qty; totalSodium += 820 * qty;
        ingredientsList.push(`ผัดไทย (${qty} จาน)`);
        hasDishOrMeat = true;
      } else if (lower.includes('ผัดซีอิ๊ว')) {
        totalCalories += 540 * qty; totalCarbs += 62 * qty; totalProtein += 22 * qty; totalFat += 22 * qty; totalSodium += 850 * qty;
        ingredientsList.push(`ผัดซีอิ๊ว (${qty} จาน)`);
        hasDishOrMeat = true;
      } else if (lower.includes('ราดหน้า')) {
        totalCalories += 440 * qty; totalCarbs += 54 * qty; totalProtein += 20 * qty; totalFat += 16 * qty; totalSodium += 890 * qty;
        ingredientsList.push(`ราดหน้า (${qty} จาน)`);
        hasDishOrMeat = true;
      } else if (lower.includes('สเต็ก')) {
        totalCalories += 380 * qty; totalCarbs += 12 * qty; totalProtein += 38 * qty; totalFat += 20 * qty; totalSodium += 520 * qty;
        ingredientsList.push(`สเต็ก (${qty} จาน)`);
        hasDishOrMeat = true;
      } else if (lower.includes('สลัด')) {
        totalCalories += 180 * qty; totalCarbs += 12 * qty; totalProtein += 14 * qty; totalFat += 10 * qty; totalFiber += 4 * qty; totalSodium += 280 * qty;
        ingredientsList.push(`สลัดผัก (${qty} จาน)`);
        hasDishOrMeat = true;
      } else if (lower.includes('กาแฟ') || lower.includes('ลาเต้') || lower.includes('ชาเขียว') || lower.includes('ชานม')) {
        totalCalories += 160 * qty; totalCarbs += 24 * qty; totalProtein += 4 * qty; totalFat += 5 * qty; totalSugar += 18 * qty;
        ingredientsList.push(`เครื่องดื่ม (${qty} แก้ว)`);
        hasDishOrMeat = true;
      }

      // -------------------------------------------------------------
      // 2.7 กรณีไม่ตรงกับอะไรเลย
      // -------------------------------------------------------------
      if (!hasRiceOrStarch && !hasDishOrMeat) {
        totalCalories += 250 * qty;
        totalCarbs += 25 * qty;
        totalProtein += 15 * qty;
        totalFat += 10 * qty;
        totalSodium += 350 * qty;
        ingredientsList.push(`${part} (${qty} ที่)`);
      }
    });

    // Option เสริม: ลดหวาน
    const lowerFull = rawText.toLowerCase();
    if (lowerFull.includes('ไม่หวาน') || lowerFull.includes('หวาน 0%') || lowerFull.includes('ไม่ใส่น้ำตาล')) {
      totalSugar = Math.max(0, totalSugar - 14);
      totalCalories = Math.max(50, totalCalories - 55);
      totalCarbs = Math.max(5, totalCarbs - 14);
    } else if (lowerFull.includes('หวานน้อย') || lowerFull.includes('หวาน 25%') || lowerFull.includes('หวาน 50%')) {
      totalSugar = Math.max(2, Math.round(totalSugar * 0.5));
      totalCalories = Math.max(50, totalCalories - 30);
      totalCarbs = Math.max(5, totalCarbs - 8);
    }

    if (lowerFull.includes('ไม่น้ำมัน') || lowerFull.includes('คลีน') || lowerFull.includes('ผัดน้ำ')) {
      totalFat = Math.max(4, Math.round(totalFat * 0.65));
      totalCalories = Math.max(100, Math.round(totalCalories * 0.85));
    }

    // สรุป Health Score & Advice
    let healthScore = 'สมดุล';
    let advice = 'สารอาหารครบถ้วนตามรายการที่ระบุ ควรดื่มน้ำให้เพียงพอระหว่างวัน';

    if (totalProtein >= 30) {
      healthScore = 'โปรตีนสูง (High Protein)';
      advice = `โปรตีนสูงถึง ${Math.round(totalProtein)}g เหมาะสำหรับเสริมสร้างกล้ามเนื้อและทำให้อิ่มนาน`;
    } else if (totalFat >= 30) {
      healthScore = 'พลังงานแน่น / ไขมันสูง';
      advice = 'มีปริมาณไขมันสูง แนะนำทานร่วมกับผักสดเพื่อช่วยการย่อยและดูดซึม';
    }

    return {
      foodName: rawText,
      foodNameEn: `Custom: ${rawText}`,
      estimatedCalories: Math.round(totalCalories),
      carbs: Math.round(totalCarbs),
      protein: Math.round(totalProtein),
      fat: Math.round(totalFat),
      fiber: Math.round(totalFiber || 2),
      sugar: Math.round(totalSugar || 2),
      sodium: Math.round(totalSodium || 600),
      portionDescription: `1 มื้อ (${ingredientsList.join(' + ')})`,
      ingredients: ingredientsList,
      healthScore: healthScore,
      nutritionAdvice: advice,
      source: 'smart_simulator',
      userNoteApplied: true
    };
  }
};

// Export to window
if (typeof window !== 'undefined') {
  window.GeminiService = GeminiService;
}
