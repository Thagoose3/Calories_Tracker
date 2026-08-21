/**
 * NutriTrack AI - Gemini AI Vision Nutrition Analysis Module
 * Analyzes food images using Google Gemini 2.5/3.7 Flash Multimodal API
 * and incorporates user custom descriptions as primary ground truth for high precision.
 */

const GeminiService = {
  // Models supported
  DEFAULT_MODEL: 'gemini-2.5-flash',

  /**
   * à¹à¸›à¸¥à¸‡ File Object à¹€à¸›à¹‡à¸™ Base64 string à¹à¸¥à¸° MIME type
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
   * à¸ªà¹ˆà¸‡à¸£à¸¹à¸›à¸ à¸²à¸žà¹„à¸›à¸¢à¸±à¸‡ Google Gemini API à¹€à¸žà¸·à¹ˆà¸­à¸§à¸´à¹€à¸„à¸£à¸²à¸°à¸«à¹Œà¸­à¸²à¸«à¸²à¸£à¹à¸¥à¸°à¸„à¸³à¸™à¸§à¸“à¹à¸„à¸¥à¸¥à¸­à¸£à¸µà¹ˆ
   * à¹‚à¸”à¸¢à¸™à¸³à¸‚à¹‰à¸­à¸„à¸§à¸²à¸¡à¸£à¸²à¸¢à¸¥à¸°à¹€à¸­à¸µà¸¢à¸”à¸‚à¸­à¸‡à¸œà¸¹à¹‰à¹ƒà¸Šà¹‰ (customNote) à¸¡à¸²à¹€à¸›à¹‡à¸™à¸•à¸±à¸§à¸à¸³à¸«à¸™à¸”à¸„à¸§à¸²à¸¡à¸–à¸¹à¸à¸•à¹‰à¸­à¸‡à¸«à¸¥à¸±à¸
   * @param {File|string} imageInput File object à¸«à¸£à¸·à¸­ base64 data url
   * @param {string} customNote à¸Šà¸·à¹ˆà¸­à¹€à¸¡à¸™à¸¹à¸«à¸£à¸·à¸­à¸£à¸²à¸¢à¸¥à¸°à¹€à¸­à¸µà¸¢à¸”à¹€à¸žà¸´à¹ˆà¸¡à¹€à¸•à¸´à¸¡à¸—à¸µà¹ˆà¸œà¸¹à¹‰à¹ƒà¸Šà¹‰à¸£à¸°à¸šà¸¸
   * @returns {Promise<Object>} à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸„à¸¸à¸“à¸„à¹ˆà¸²à¸—à¸²à¸‡à¹‚à¸ à¸Šà¸™à¸²à¸à¸²à¸£à¹à¸¥à¸°à¹à¸„à¸¥à¸¥à¸­à¸£à¸µà¹ˆ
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
      throw new Error('à¸£à¸¹à¸›à¹à¸šà¸šà¹„à¸Ÿà¸¥à¹Œà¸£à¸¹à¸›à¸ à¸²à¸žà¹„à¸¡à¹ˆà¸–à¸¹à¸à¸•à¹‰à¸­à¸‡');
    }

    // à¸«à¸²à¸à¹„à¸¡à¹ˆà¸¡à¸µ API Key à¹ƒà¸«à¹‰à¹ƒà¸Šà¹‰ Smart Simulator à¹à¸šà¸šà¸„à¸³à¸™à¸§à¸“à¸•à¸²à¸¡à¸‚à¹‰à¸­à¸„à¸§à¸²à¸¡à¸—à¸µà¹ˆà¸£à¸°à¸šà¸¸
    if (!apiKey) {
      console.warn('Gemini API Key not set. Using smart AI simulator with custom note priority.');
      await new Promise(r => setTimeout(r, 1200)); // Simulate AI delay
      return this.simulateAnalysis(customNote, imageInput);
    }

    const modelName = settings.model || this.DEFAULT_MODEL;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;

    const promptText = `
à¸„à¸¸à¸“à¸„à¸·à¸­à¸™à¸±à¸à¸à¸³à¸«à¸™à¸”à¸­à¸²à¸«à¸²à¸£à¸§à¸´à¸Šà¸²à¸Šà¸µà¸žà¹à¸¥à¸°à¸œà¸¹à¹‰à¹€à¸Šà¸µà¹ˆà¸¢à¸§à¸Šà¸²à¸à¸”à¹‰à¸²à¸™à¹‚à¸ à¸Šà¸™à¸²à¸à¸²à¸£à¸­à¸²à¸«à¸²à¸£à¹„à¸—à¸¢à¹à¸¥à¸°à¸ªà¸²à¸à¸¥à¸£à¸°à¸”à¸±à¸šà¸ªà¸¹à¸‡ (Senior Certified Clinical Dietitian)
à¸ à¸²à¸£à¸à¸´à¸ˆ: à¸§à¸´à¹€à¸„à¸£à¸²à¸°à¸«à¹Œà¸£à¸¹à¸›à¸ à¸²à¸žà¸­à¸²à¸«à¸²à¸£à¸£à¹ˆà¸§à¸¡à¸à¸±à¸šà¸‚à¹‰à¸­à¸„à¸§à¸²à¸¡à¸£à¸°à¸šà¸¸à¹€à¸¡à¸™à¸¹à¸‚à¸­à¸‡à¸œà¸¹à¹‰à¹ƒà¸Šà¹‰à¹€à¸žà¸·à¹ˆà¸­à¸›à¸£à¸°à¹€à¸¡à¸´à¸™à¹à¸„à¸¥à¸¥à¸­à¸£à¸µà¹ˆà¹à¸¥à¸°à¸ªà¸²à¸£à¸­à¸²à¸«à¸²à¸£à¸—à¸µà¹ˆà¸–à¸¹à¸à¸•à¹‰à¸­à¸‡à¹à¸¥à¸°à¹à¸¡à¹ˆà¸™à¸¢à¸³à¸—à¸µà¹ˆà¸ªà¸¸à¸” 100%

============================================================
[à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸ªà¸³à¸„à¸±à¸à¸ªà¸¹à¸‡à¸ªà¸¸à¸”à¸ˆà¸²à¸à¸œà¸¹à¹‰à¹ƒà¸Šà¹‰ (USER SPECIFICATION - GROUND TRUTH)]:
"${customNote ? customNote.trim() : 'à¸œà¸¹à¹‰à¹ƒà¸Šà¹‰à¹„à¸¡à¹ˆà¹„à¸”à¹‰à¸£à¸°à¸šà¸¸à¸‚à¹‰à¸­à¸„à¸§à¸²à¸¡à¹€à¸žà¸´à¹ˆà¸¡à¹€à¸•à¸´à¸¡ à¹ƒà¸«à¹‰à¸£à¸°à¸šà¸¸à¹€à¸¡à¸™à¸¹à¸ˆà¸²à¸à¸ à¸²à¸žà¹‚à¸”à¸¢à¸•à¸£à¸‡'}"
============================================================

à¸à¸Žà¹€à¸«à¸¥à¹‡à¸à¹ƒà¸™à¸à¸²à¸£à¸§à¸´à¹€à¸„à¸£à¸²à¸°à¸«à¹Œ (STRICT RULES):
1. **à¸„à¸§à¸²à¸¡à¸ªà¸³à¸„à¸±à¸à¸­à¸±à¸™à¸”à¸±à¸šà¸«à¸™à¸¶à¹ˆà¸‡à¸ªà¸¹à¸‡à¸ªà¸¸à¸” (Highest Priority Ground Truth)**: 
   - à¸«à¸²à¸à¸œà¸¹à¹‰à¹ƒà¸Šà¹‰à¸£à¸°à¸šà¸¸à¸Šà¸·à¹ˆà¸­à¹€à¸¡à¸™à¸¹à¸ˆà¸²à¸™à¹€à¸”à¸µà¸¢à¸§à¹à¸šà¸šà¸¡à¸µà¸‚à¹‰à¸²à¸§+à¸à¸±à¸šà¸‚à¹‰à¸²à¸§ (à¹€à¸Šà¹ˆà¸™ "à¸‚à¹‰à¸²à¸§à¸ªà¸§à¸¢à¸«à¸¡à¸¹à¸—à¸­à¸”à¸à¸£à¸°à¹€à¸—à¸µà¸¢à¸¡", "à¸‚à¹‰à¸²à¸§à¸«à¸¡à¸¹à¸à¸£à¸­à¸š", "à¸‚à¹‰à¸²à¸§à¸à¸°à¹€à¸žà¸£à¸²à¹„à¸à¹ˆ", "à¸‚à¹‰à¸²à¸§à¹„à¸‚à¹ˆà¹€à¸ˆà¸µà¸¢à¸§à¸«à¸¡à¸¹à¸ªà¸±à¸š") à¸«à¸£à¸·à¸­à¸¡à¸µà¸à¸²à¸£à¸šà¸§à¸à¹€à¸žà¸´à¹ˆà¸¡ (à¹€à¸Šà¹ˆà¸™ "à¸‚à¹‰à¸²à¸§à¸ªà¸§à¸¢+à¸›à¸µà¸à¸šà¸™à¹„à¸à¹ˆà¸—à¸­à¸”2 +à¸ªà¸°à¹‚à¸žà¸à¹„à¸à¹ˆà¸—à¸­à¸”1", "à¸‚à¹‰à¸²à¸§à¸«à¸¡à¸¹à¸—à¸­à¸”à¹„à¸‚à¹ˆà¸”à¸²à¸§", "à¸‚à¹‰à¸²à¸§à¹€à¸«à¸™à¸µà¸¢à¸§ 2 à¸«à¹ˆà¸­ + à¸«à¸¡à¸¹à¸›à¸´à¹‰à¸‡ 3 à¹„à¸¡à¹‰")
   - à¸„à¸¸à¸“à¸•à¹‰à¸­à¸‡à¹à¸ˆà¸à¹à¸ˆà¸‡à¸ªà¸²à¸£à¸­à¸²à¸«à¸²à¸£à¸‚à¸­à¸‡à¹à¸•à¹ˆà¸¥à¸°à¸ªà¹ˆà¸§à¸™à¸›à¸£à¸°à¸à¸­à¸šà¸­à¸¢à¹ˆà¸²à¸‡à¸¥à¸°à¹€à¸­à¸µà¸¢à¸” (à¸‚à¹‰à¸²à¸§, à¹€à¸™à¸·à¹‰à¸­à¸ªà¸±à¸•à¸§à¹Œà¹à¸•à¹ˆà¸¥à¸°à¸Šà¸´à¹‰à¸™à¸ªà¹ˆà¸§à¸™, à¸ˆà¸³à¸™à¸§à¸™à¸Šà¸´à¹‰à¸™/à¸Ÿà¸­à¸‡/à¹„à¸¡à¹‰, à¹€à¸„à¸£à¸·à¹ˆà¸­à¸‡à¹€à¸„à¸µà¸¢à¸‡) à¹ƒà¸™à¸­à¸²à¹€à¸£à¸¢à¹Œ "ingredientsBreakdown" à¹à¸¥à¸°à¸„à¸³à¸™à¸§à¸“à¹à¸„à¸¥à¸¥à¸­à¸£à¸µà¹ˆà¹à¸¥à¸°à¸ªà¸²à¸£à¸­à¸²à¸«à¸²à¸£à¸£à¸§à¸¡à¸‚à¸­à¸‡à¸—à¸¸à¸à¸£à¸²à¸¢à¸à¸²à¸£
2. **à¸à¸²à¸£à¸„à¸³à¸™à¸§à¸“à¸ªà¸²à¸£à¸­à¸²à¸«à¸²à¸£à¸•à¸²à¸¡à¸«à¸¥à¸±à¸à¸§à¸´à¸—à¸¢à¸²à¸¨à¸²à¸ªà¸•à¸£à¹Œ**:
   - à¸žà¸¥à¸±à¸‡à¸‡à¸²à¸™à¸£à¸§à¸¡ (kcal) = (Carbs Ã— 4) + (Protein Ã— 4) + (Fat Ã— 9)
   - à¸£à¸°à¸šà¸¸ Carbs, Protein, Fat, Fiber, Sugar, Sodium à¹ƒà¸«à¹‰à¸ªà¸¡à¸”à¸¸à¸¥à¸•à¸²à¸¡à¹€à¸¡à¸™à¸¹à¸ˆà¸£à¸´à¸‡

à¹‚à¸›à¸£à¸”à¸•à¸­à¸šà¸à¸¥à¸±à¸šà¹€à¸›à¹‡à¸™ Strict JSON Object à¹€à¸—à¹ˆà¸²à¸™à¸±à¹‰à¸™ (à¸«à¹‰à¸²à¸¡à¸¡à¸µ Markdown code block à¸„à¸£à¸­à¸š à¹à¸¥à¸°à¸«à¹‰à¸²à¸¡à¸¡à¸µà¸‚à¹‰à¸­à¸„à¸§à¸²à¸¡à¸­à¸·à¹ˆà¸™à¸™à¸­à¸à¹€à¸«à¸™à¸·à¸­à¸ˆà¸²à¸ JSON):
{
  "foodName": "à¸Šà¸·à¹ˆà¸­à¹€à¸¡à¸™à¸¹à¸•à¸²à¸¡à¸—à¸µà¹ˆà¸œà¸¹à¹‰à¹ƒà¸Šà¹‰à¸£à¸°à¸šà¸¸à¹à¸¥à¸°à¸ à¸²à¸ž (à¹€à¸Šà¹ˆà¸™ à¸‚à¹‰à¸²à¸§à¸ªà¸§à¸¢à¸«à¸¡à¸¹à¸—à¸­à¸”à¸à¸£à¸°à¹€à¸—à¸µà¸¢à¸¡ + à¹„à¸‚à¹ˆà¸”à¸²à¸§)",
  "foodNameEn": "Garlic Fried Pork on Rice with Fried Egg",
  "estimatedCalories": 640,
  "carbs": 48.5,
  "protein": 34.5,
  "fat": 32.5,
  "fiber": 2,
  "sugar": 1,
  "sodium": 750,
  "portionDescription": "1 à¸ˆà¸²à¸™ (à¸‚à¹‰à¸²à¸§à¸ªà¸§à¸¢ + à¸«à¸¡à¸¹à¸—à¸­à¸”à¸à¸£à¸°à¹€à¸—à¸µà¸¢à¸¡ + à¹„à¸‚à¹ˆà¸”à¸²à¸§ 1 à¸Ÿà¸­à¸‡)",
  "ingredientsBreakdown": [
    { "name": "à¸‚à¹‰à¸²à¸§à¸ªà¸§à¸¢", "portion": "1 à¸ˆà¸²à¸™ (~150g)", "grams": 150, "calories": 200, "carbs": 44, "protein": 4, "fat": 0.5 },
    { "name": "à¸«à¸¡à¸¹à¸—à¸­à¸”à¸à¸£à¸°à¹€à¸—à¸µà¸¢à¸¡", "portion": "1 à¸—à¸µà¹ˆ (~120g)", "grams": 120, "calories": 330, "carbs": 4, "protein": 24, "fat": 23 },
    { "name": "à¹„à¸‚à¹ˆà¸”à¸²à¸§", "portion": "1 à¸Ÿà¸­à¸‡ (~50g)", "grams": 50, "calories": 110, "carbs": 0.5, "protein": 6.5, "fat": 9 }
  ],
  "ingredients": ["à¸‚à¹‰à¸²à¸§à¸ªà¸§à¸¢ 1 à¸ˆà¸²à¸™ (200 kcal)", "à¸«à¸¡à¸¹à¸—à¸­à¸”à¸à¸£à¸°à¹€à¸—à¸µà¸¢à¸¡ (330 kcal)", "à¹„à¸‚à¹ˆà¸”à¸²à¸§ (110 kcal)"],
  "healthScore": "à¹‚à¸›à¸£à¸•à¸µà¸™à¸ªà¸¹à¸‡ / à¸­à¸´à¹ˆà¸¡à¸™à¸²à¸™",
  "nutritionAdvice": "à¸¡à¸µà¹‚à¸›à¸£à¸•à¸µà¸™à¸„à¸¸à¸“à¸ à¸²à¸žà¸”à¸µ à¸„à¸§à¸£à¸£à¸±à¸šà¸›à¸£à¸°à¸—à¸²à¸™à¸£à¹ˆà¸§à¸¡à¸à¸±à¸šà¸œà¸±à¸à¸ªà¸”à¹€à¸žà¸·à¹ˆà¸­à¹€à¸žà¸´à¹ˆà¸¡à¹ƒà¸¢à¸­à¸²à¸«à¸²à¸£à¹à¸¥à¸°à¸§à¸´à¸•à¸²à¸¡à¸´à¸™",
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
        throw new Error('à¹„à¸¡à¹ˆà¹„à¸”à¹‰à¸£à¸±à¸šà¸à¸²à¸£à¸•à¸­à¸šà¸à¸¥à¸±à¸šà¸ˆà¸²à¸ Gemini AI');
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
      fallbackResult.warning = `à¹„à¸¡à¹ˆà¸ªà¸²à¸¡à¸²à¸£à¸–à¹€à¸£à¸µà¸¢à¸ Gemini API à¹„à¸”à¹‰ (${err.message}) à¸ˆà¸¶à¸‡à¹ƒà¸Šà¹‰à¸£à¸°à¸šà¸šà¸„à¸³à¸™à¸§à¸“à¸­à¸±à¸•à¹‚à¸™à¸¡à¸±à¸•à¸´à¸•à¸²à¸¡à¸£à¸²à¸¢à¸¥à¸°à¹€à¸­à¸µà¸¢à¸”à¸—à¸µà¹ˆà¸£à¸°à¸šà¸¸à¹à¸—à¸™`;
      return fallbackResult;
    }
  },

  /**
   * Smart AI Food Simulator & Dynamic Nutrition Estimator
   * à¸„à¸³à¸™à¸§à¸“à¸ªà¸²à¸£à¸­à¸²à¸«à¸²à¸£à¹à¸¥à¸°à¸£à¸°à¸šà¸¸à¹€à¸¡à¸™à¸¹à¸­à¸¢à¹ˆà¸²à¸‡à¸Šà¸²à¸à¸‰à¸¥à¸²à¸”à¹‚à¸”à¸¢à¸•à¸£à¸‡à¸•à¸²à¸¡à¸Šà¸·à¹ˆà¸­à¹€à¸¡à¸™à¸¹à¹à¸¥à¸°à¸‚à¹‰à¸­à¸„à¸§à¸²à¸¡à¸—à¸µà¹ˆà¸œà¸¹à¹‰à¹ƒà¸Šà¹‰à¸›à¹‰à¸­à¸™
   */
  simulateAnalysis(customNote = '', imageInput = null) {
    const rawNote = customNote ? customNote.trim() : '';

    if (rawNote.length > 0) {
      return this.computeDynamicNutritionFromNote(rawNote);
    }

    // Default curated presets à¹€à¸¡à¸·à¹ˆà¸­à¹„à¸¡à¹ˆà¹„à¸”à¹‰à¸žà¸´à¸¡à¸žà¹Œà¸‚à¹‰à¸­à¸„à¸§à¸²à¸¡
    const defaultDatabase = [
      {
        foodName: 'à¸‚à¹‰à¸²à¸§à¸à¸°à¹€à¸žà¸£à¸²à¸­à¸à¹„à¸à¹ˆà¹„à¸‚à¹ˆà¸”à¸²à¸§',
        foodNameEn: 'Thai Basil Chicken with Rice & Fried Egg',
        estimatedCalories: 520,
        carbs: 58,
        protein: 34,
        fat: 16,
        fiber: 3,
        sugar: 2,
        sodium: 740,
        portionDescription: '1 à¸ˆà¸²à¸™à¸¡à¸²à¸•à¸£à¸à¸²à¸™ (~350 à¸à¸£à¸±à¸¡)',
        ingredientsBreakdown: [
          { name: 'à¸‚à¹‰à¸²à¸§à¸ªà¸§à¸¢', portion: '1 à¸ˆà¸²à¸™ (~150g)', grams: 150, calories: 200, carbs: 44, protein: 4, fat: 0.5 },
          { name: 'à¸à¸°à¹€à¸žà¸£à¸²à¸­à¸à¹„à¸à¹ˆ', portion: '1 à¸—à¸µà¹ˆ (~150g)', grams: 150, calories: 210, carbs: 13.5, protein: 23.5, fat: 6.5 },
          { name: 'à¹„à¸‚à¹ˆà¸”à¸²à¸§', portion: '1 à¸Ÿà¸­à¸‡ (~50g)', grams: 50, calories: 110, carbs: 0.5, protein: 6.5, fat: 9 }
        ],
        ingredients: ['à¸‚à¹‰à¸²à¸§à¸«à¸­à¸¡à¸¡à¸°à¸¥à¸´ 1 à¸ˆà¸²à¸™ (~200 kcal)', 'à¸­à¸à¹„à¸à¹ˆà¸œà¸±à¸”à¸à¸°à¹€à¸žà¸£à¸² (~210 kcal)', 'à¹„à¸‚à¹ˆà¸”à¸²à¸§à¸—à¸­à¸” 1 à¸Ÿà¸­à¸‡ (~110 kcal)'],
        healthScore: 'à¸”à¸µà¹€à¸¢à¸µà¹ˆà¸¢à¸¡ (High Protein)',
        nutritionAdvice: 'à¹‚à¸›à¸£à¸•à¸µà¸™à¸ªà¸¹à¸‡ à¸­à¸´à¹ˆà¸¡à¸™à¸²à¸™ à¹€à¸«à¸¡à¸²à¸°à¸ªà¸³à¸«à¸£à¸±à¸šà¸à¸²à¸£à¸ªà¸£à¹‰à¸²à¸‡à¸à¸¥à¹‰à¸²à¸¡à¹€à¸™à¸·à¹‰à¸­à¹à¸¥à¸°à¸„à¸§à¸šà¸„à¸¸à¸¡à¸™à¹‰à¸³à¸«à¸™à¸±à¸',
        confidence: 'high'
      },
      {
        foodName: 'à¸œà¸±à¸”à¹„à¸—à¸¢à¸à¸¸à¹‰à¸‡à¸ªà¸”',
        foodNameEn: 'Pad Thai with Fresh Shrimp',
        estimatedCalories: 560,
        carbs: 68,
        protein: 22,
        fat: 22,
        fiber: 4,
        sugar: 10,
        sodium: 920,
        portionDescription: '1 à¸ˆà¸²à¸™ (~350 à¸à¸£à¸±à¸¡)',
        ingredientsBreakdown: [
          { name: 'à¹€à¸ªà¹‰à¸™à¸ˆà¸±à¸™à¸—à¹Œà¸œà¸±à¸”à¸‹à¸­à¸ª', portion: '1 à¸—à¸µà¹ˆ (~200g)', grams: 200, calories: 340, carbs: 58, protein: 6, fat: 10 },
          { name: 'à¸à¸¸à¹‰à¸‡à¸ªà¸”à¹à¸¥à¸°à¹€à¸•à¹‰à¸²à¸«à¸¹à¹‰', portion: '1 à¸—à¸µà¹ˆ (~100g)', grams: 100, calories: 140, carbs: 4, protein: 14, fat: 6 },
          { name: 'à¹„à¸‚à¹ˆà¹„à¸à¹ˆà¹à¸¥à¸°à¸œà¸±à¸à¹€à¸„à¸µà¸¢à¸‡', portion: '1 à¸Šà¸¸à¸”', grams: 50, calories: 80, carbs: 6, protein: 2, fat: 6 }
        ],
        ingredients: ['à¹€à¸ªà¹‰à¸™à¸ˆà¸±à¸™à¸—à¹Œà¸œà¸±à¸”à¸‹à¸­à¸ª', 'à¸à¸¸à¹‰à¸‡à¸ªà¸” 4-5 à¸•à¸±à¸§', 'à¹€à¸•à¹‰à¸²à¸«à¸¹à¹‰à¹€à¸«à¸¥à¸·à¸­à¸‡à¹à¸¥à¸°à¹„à¸‚à¹ˆà¹„à¸à¹ˆ', 'à¸–à¸±à¹ˆà¸§à¸‡à¸­à¸à¸à¸¸à¸¢à¸Šà¹ˆà¸²à¸¢'],
        healthScore: 'à¸›à¸²à¸™à¸à¸¥à¸²à¸‡ (à¸„à¸²à¸£à¹Œà¹‚à¸šà¹„à¸®à¹€à¸”à¸£à¸•à¸ªà¸¹à¸‡)',
        nutritionAdvice: 'à¹à¸™à¸°à¸™à¸³à¸¥à¸”à¸à¸²à¸£à¹ƒà¸ªà¹ˆà¸™à¹‰à¸³à¸•à¸²à¸¥à¹€à¸žà¸´à¹ˆà¸¡ à¹à¸¥à¸°à¹€à¸žà¸´à¹ˆà¸¡à¸œà¸±à¸à¹€à¸„à¸µà¸¢à¸‡à¸ªà¸”à¹€à¸žà¸·à¹ˆà¸­à¸Šà¸°à¸¥à¸­à¸à¸²à¸£à¸”à¸¹à¸”à¸‹à¸¶à¸¡à¸™à¹‰à¸³à¸•à¸²à¸¥',
        confidence: 'high'
      },
      {
        foodName: 'à¸ªà¸¥à¸±à¸”à¹à¸‹à¸¥à¸¡à¸­à¸™à¸¢à¹ˆà¸²à¸‡ à¸­à¸°à¹‚à¸§à¸„à¸²à¹‚à¸”',
        foodNameEn: 'Grilled Salmon Avocado Salad',
        estimatedCalories: 450,
        carbs: 18,
        protein: 32,
        fat: 28,
        fiber: 7,
        sugar: 3,
        sodium: 420,
        portionDescription: '1 à¸Šà¸²à¸¡à¸ªà¸¥à¸±à¸” (~320 à¸à¸£à¸±à¸¡)',
        ingredientsBreakdown: [
          { name: 'à¸ªà¹€à¸•à¹‡à¸à¹à¸‹à¸¥à¸¡à¸­à¸™à¸¢à¹ˆà¸²à¸‡', portion: '1 à¸Šà¸´à¹‰à¸™ (~120g)', grams: 120, calories: 240, carbs: 0, protein: 26, fat: 15 },
          { name: 'à¸­à¸°à¹‚à¸§à¸„à¸²à¹‚à¸”', portion: 'à¸„à¸£à¸¶à¹ˆà¸‡à¸œà¸¥ (~70g)', grams: 70, calories: 110, carbs: 6, protein: 1.5, fat: 10 },
          { name: 'à¸œà¸±à¸à¸ªà¸¥à¸±à¸”à¹à¸¥à¸°à¸™à¹‰à¸³à¸ªà¸¥à¸±à¸”', portion: '1 à¸Šà¸¸à¸”', grams: 130, calories: 100, carbs: 12, protein: 4.5, fat: 3 }
        ],
        ingredients: ['à¸ªà¹€à¸•à¹‡à¸à¹à¸‹à¸¥à¸¡à¸­à¸™à¸™à¸­à¸£à¹Œà¹€à¸§à¸¢à¹Œ 120g', 'à¸­à¸°à¹‚à¸§à¸„à¸²à¹‚à¸”à¸ªà¸¸à¸à¸„à¸£à¸¶à¹ˆà¸‡à¸œà¸¥', 'à¸œà¸±à¸à¸ªà¸¥à¸±à¸”à¹„à¸®à¹‚à¸”à¸£à¹‚à¸›à¸™à¸´à¸à¸ªà¹Œà¸£à¸§à¸¡', 'à¸™à¹‰à¸³à¸ªà¸¥à¸±à¸”à¸šà¸±à¸¥à¸‹à¸²à¸¡à¸´à¸'],
        healthScore: 'à¸”à¸µà¹€à¸¢à¸µà¹ˆà¸¢à¸¡ (Good Healthy Fats)',
        nutritionAdvice: 'à¸­à¸¸à¸”à¸¡à¸”à¹‰à¸§à¸¢à¹‚à¸­à¹€à¸¡à¸à¹‰à¸² 3 à¹à¸¥à¸°à¹„à¸‚à¸¡à¸±à¸™à¸”à¸µà¸ˆà¸²à¸à¸­à¸°à¹‚à¸§à¸„à¸²à¹‚à¸” à¸Šà¹ˆà¸§à¸¢à¸šà¸³à¸£à¸¸à¸‡à¸ªà¸¡à¸­à¸‡à¹à¸¥à¸°à¸«à¸±à¸§à¹ƒà¸ˆ',
        confidence: 'high'
      },
      {
        foodName: 'à¸ªà¹‰à¸¡à¸•à¸³à¹„à¸—à¸¢ à¹„à¸à¹ˆà¸¢à¹ˆà¸²à¸‡ à¸‚à¹‰à¸²à¸§à¹€à¸«à¸™à¸µà¸¢à¸§',
        foodNameEn: 'Papaya Salad with Grilled Chicken & Sticky Rice',
        estimatedCalories: 480,
        carbs: 52,
        protein: 32,
        fat: 14,
        fiber: 5,
        sugar: 8,
        sodium: 890,
        portionDescription: '1 à¹€à¸‹à¹‡à¸•à¸¡à¸²à¸•à¸£à¸à¸²à¸™',
        ingredientsBreakdown: [
          { name: 'à¸ªà¹‰à¸¡à¸•à¸³à¹„à¸—à¸¢', portion: '1 à¸ˆà¸²à¸™ (~150g)', grams: 150, calories: 120, carbs: 24, protein: 4, fat: 2 },
          { name: 'à¸™à¹ˆà¸­à¸‡à¸ªà¸°à¹‚à¸žà¸à¹„à¸à¹ˆà¸¢à¹ˆà¸²à¸‡', portion: '1 à¸Šà¸´à¹‰à¸™ (~130g)', grams: 130, calories: 200, carbs: 1, protein: 24, fat: 11.5 },
          { name: 'à¸‚à¹‰à¸²à¸§à¹€à¸«à¸™à¸µà¸¢à¸§à¸™à¸¶à¹ˆà¸‡', portion: '1 à¸«à¹ˆà¸­ (~80g)', grams: 80, calories: 160, carbs: 27, protein: 4, fat: 0.5 }
        ],
        ingredients: ['à¸ªà¹‰à¸¡à¸•à¸³à¹„à¸—à¸¢ 1 à¸ˆà¸²à¸™ (~120 kcal)', 'à¸™à¹ˆà¸­à¸‡à¸ªà¸°à¹‚à¸žà¸à¹„à¸à¹ˆà¸¢à¹ˆà¸²à¸‡ (~200 kcal)', 'à¸‚à¹‰à¸²à¸§à¹€à¸«à¸™à¸µà¸¢à¸§à¸™à¸¶à¹ˆà¸‡ 1 à¸«à¹ˆà¸­ (~160 kcal)'],
        healthScore: 'à¸ªà¸¡à¸”à¸¸à¸¥ (à¹à¸„à¸¥à¸¥à¸­à¸£à¸µà¹ˆà¸à¸³à¸¥à¸±à¸‡à¸”à¸µ)',
        nutritionAdvice: 'à¸¡à¸µà¹„à¸Ÿà¹€à¸šà¸­à¸£à¹Œà¸ªà¸¹à¸‡à¹à¸¥à¸°à¹‚à¸›à¸£à¸•à¸µà¸™à¹à¸™à¹ˆà¸™ à¹à¸™à¸°à¸™à¸³à¸—à¸²à¸™à¸‚à¹‰à¸²à¸§à¹€à¸«à¸™à¸µà¸¢à¸§à¹ƒà¸™à¸›à¸£à¸´à¸¡à¸²à¸“à¸žà¸­à¹€à¸«à¸¡à¸²à¸°',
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
   * à¸„à¸³à¸™à¸§à¸“à¸ªà¸²à¸£à¸­à¸²à¸«à¸²à¸£à¹à¸šà¸š Multi-Component Break-down à¸žà¸£à¹‰à¸­à¸¡à¹à¸ˆà¸à¹à¸ˆà¸‡à¸£à¸²à¸¢à¸ªà¹ˆà¸§à¸™à¸›à¸£à¸°à¸à¸­à¸š (Per-Ingredient Breakdown)
   * à¸£à¸­à¸‡à¸£à¸±à¸šà¸—à¸±à¹‰à¸‡à¹à¸šà¸šà¹€à¸¡à¸™à¸¹à¸ˆà¸²à¸™à¹€à¸”à¸µà¸¢à¸§ (à¸‚à¹‰à¸²à¸§à¸«à¸¡à¸¹à¸—à¸­à¸”à¹„à¸‚à¹ˆà¸”à¸²à¸§) à¹à¸¥à¸°à¹à¸šà¸šà¸šà¸§à¸à¹€à¸žà¸´à¹ˆà¸¡ (+ à¸›à¸µà¸à¸šà¸™à¹„à¸à¹ˆà¸—à¸­à¸”2 + à¸ªà¸°à¹‚à¸žà¸à¹„à¸à¹ˆà¸—à¸­à¸”1)
   */
  computeDynamicNutritionFromNote(note) {
    const rawText = note.trim();
    
    // à¹à¸¢à¸à¸ªà¹ˆà¸§à¸™à¸›à¸£à¸°à¸à¸­à¸šà¸”à¹‰à¸§à¸¢à¹€à¸„à¸£à¸·à¹ˆà¸­à¸‡à¸«à¸¡à¸²à¸¢ +, &, ,, à¸à¸±à¸š, à¹à¸¥à¸°, à¸£à¸§à¸¡, à¸žà¸£à¹‰à¸­à¸¡, \n
    const subParts = rawText.split(/[+&,\n]|(?:\s+à¸à¸±à¸š\s+)|(?:\s+à¹à¸¥à¸°\s+)|(?:\s+à¸£à¸§à¸¡\s+)|(?:\s+à¸žà¸£à¹‰à¸­à¸¡\s+)/)
      .map(p => p.trim())
      .filter(p => p.length > 0);

    let totalCalories = 0;
    let totalCarbs = 0;
    let totalProtein = 0;
    let totalFat = 0;
    let totalFiber = 0;
    let totalSugar = 0;
    let totalSodium = 0;
    
    const ingredientsBreakdown = [];
    const ingredientsList = [];

    // Helper: à¸”à¸¶à¸‡à¸ˆà¸³à¸™à¸§à¸™à¸Šà¸´à¹‰à¸™ / à¸à¸£à¸±à¸¡ / à¸•à¸±à¸§à¹€à¸¥à¸‚à¸•à¸´à¸”à¸—à¹‰à¸²à¸¢à¸„à¸³ à¹€à¸Šà¹ˆà¸™ "à¸›à¸µà¸à¸šà¸™à¹„à¸à¹ˆà¸—à¸­à¸”2", "à¸ªà¸°à¹‚à¸žà¸à¹„à¸à¹ˆà¸—à¸­à¸” 1", "à¸‚à¹‰à¸²à¸§ 150g"
    const extractQuantityAndGrams = (str) => {
      // 1. Grams: e.g. "à¸‚à¹‰à¸²à¸§ 150g", "à¸«à¸¡à¸¹ 100 à¸à¸£à¸±à¸¡", "200 à¸à¸£à¸±à¸¡"
      const matchGrams = str.match(/(\d+)\s*(?:g|à¸à¸£à¸±à¸¡|gram)/i);
      const grams = matchGrams ? parseInt(matchGrams[1]) : null;

      // 2. Explicit unit: e.g. "2 à¸Šà¸´à¹‰à¸™", "3 à¹„à¸¡à¹‰", "2 à¸Ÿà¸­à¸‡", "1 à¸«à¹ˆà¸­", "2 à¸ˆà¸²à¸™"
      const matchUnit = str.match(/(\d+)\s*(?:à¸Šà¸´à¹‰à¸™|à¹„à¸¡à¹‰|à¸Ÿà¸­à¸‡|à¸«à¹ˆà¸­|à¸ˆà¸²à¸™|à¸–à¹‰à¸§à¸¢|à¹à¸à¹‰à¸§|à¸¥à¸¹à¸|à¸à¹‰à¸­à¸™|à¸—à¸µà¹ˆ|à¸à¸¥à¹ˆà¸­à¸‡|à¸•à¸±à¸§)/i);
      if (matchUnit) {
        return { qty: Math.max(1, Math.min(parseInt(matchUnit[1]), 20)), grams, unitText: matchUnit[0] };
      }

      // 3. Trailing number without unit: e.g. "à¸›à¸µà¸à¸šà¸™à¹„à¸à¹ˆà¸—à¸­à¸”2", "à¸ªà¸°à¹‚à¸žà¸à¹„à¸à¹ˆà¸—à¸­à¸” 1", "à¸«à¸¡à¸¹à¸›à¸´à¹‰à¸‡3"
      const matchTrailing = str.match(/(?:[^\d]|^)(\d+)\s*$/);
      if (matchTrailing && !grams) {
        const q = Math.max(1, Math.min(parseInt(matchTrailing[1]), 20));
        return { qty: q, grams: null, unitText: `${q} à¸Šà¸´à¹‰à¸™` };
      }

      // 4. Leading number: e.g. "2 à¸›à¸µà¸à¸šà¸™à¹„à¸à¹ˆà¸—à¸­à¸”"
      const matchLeading = str.match(/^\s*(\d+)\s+/);
      if (matchLeading && !grams) {
        const q = Math.max(1, Math.min(parseInt(matchLeading[1]), 20));
        return { qty: q, grams: null, unitText: `${q} à¸Šà¸´à¹‰à¸™` };
      }

      return { qty: 1, grams, unitText: grams ? `${grams} à¸à¸£à¸±à¸¡` : '1 à¸—à¸µà¹ˆ' };
    };

    // Helper: à¸šà¸±à¸™à¸—à¸¶à¸à¸ªà¹ˆà¸§à¸™à¸›à¸£à¸°à¸à¸­à¸šà¸¢à¹ˆà¸­à¸¢à¸žà¸£à¹‰à¸­à¸¡à¸„à¸³à¸™à¸§à¸“à¸ªà¸°à¸ªà¸¡
    const addComponent = (name, portion, grams, cal, c, p, f, na = 0, fib = 0, sug = 0) => {
      const item = {
        id: 'ing_' + Math.random().toString(36).substr(2, 9),
        name,
        portion,
        grams: grams || (portion.includes('à¸ˆà¸²à¸™') ? 150 : portion.includes('à¸Šà¸´à¹‰à¸™') ? 80 : 100),
        calories: Math.round(cal),
        carbs: Math.round(c * 10) / 10,
        protein: Math.round(p * 10) / 10,
        fat: Math.round(f * 10) / 10,
        sodium: Math.round(na),
        fiber: Math.round(fib),
        sugar: Math.round(sug)
      };

      ingredientsBreakdown.push(item);
      ingredientsList.push(`${name} (${portion}) - ${item.calories} kcal`);

      totalCalories += item.calories;
      totalCarbs += item.carbs;
      totalProtein += item.protein;
      totalFat += item.fat;
      totalSodium += item.sodium;
      totalFiber += item.fiber;
      totalSugar += item.sugar;
    };

    // à¸›à¸£à¸°à¸¡à¸§à¸¥à¸œà¸¥à¹à¸•à¹ˆà¸¥à¸°à¸ªà¹ˆà¸§à¸™à¸›à¸£à¸°à¸à¸­à¸š (Sub-component)
    subParts.forEach(part => {
      const lower = part.toLowerCase();
      const parsed = extractQuantityAndGrams(part);
      const qty = parsed.qty;
      const grams = parsed.grams;

      let hasRiceOrStarch = false;
      let hasDishOrMeat = false;

      // -------------------------------------------------------------
      // 1. à¸•à¸£à¸§à¸ˆà¸ˆà¸±à¸šà¸‚à¹‰à¸²à¸§ / à¹à¸›à¹‰à¸‡ / à¹€à¸ªà¹‰à¸™ (Rice & Starch Detection)
      // -------------------------------------------------------------
      if (lower.includes('à¸‚à¹‰à¸²à¸§à¹€à¸«à¸™à¸µà¸¢à¸§')) {
        const pGrams = grams || (80 * qty);
        const ratio = grams ? grams / 80 : qty;
        addComponent('à¸‚à¹‰à¸²à¸§à¹€à¸«à¸™à¸µà¸¢à¸§à¸™à¸¶à¹ˆà¸‡', `${qty} à¸«à¹ˆà¸­ (~${pGrams}g)`, pGrams, 160 * ratio, 36 * ratio, 3.5 * ratio, 0.5 * ratio);
        hasRiceOrStarch = true;
      } else if (lower.includes('à¸‚à¹‰à¸²à¸§à¸¡à¸±à¸™')) {
        const pGrams = grams || (180 * qty);
        const ratio = grams ? grams / 180 : qty;
        addComponent('à¸‚à¹‰à¸²à¸§à¸¡à¸±à¸™à¸«à¸¸à¸‡à¸™à¹‰à¸³à¸‹à¸¸à¸›', `${qty} à¸ˆà¸²à¸™ (~${pGrams}g)`, pGrams, 280 * ratio, 42 * ratio, 4.5 * ratio, 10 * ratio, 180 * ratio);
        hasRiceOrStarch = true;
      } else if (lower.includes('à¸‚à¹‰à¸²à¸§à¸œà¸±à¸”')) {
        const pGrams = grams || (220 * qty);
        const ratio = grams ? grams / 220 : qty;
        addComponent('à¸‚à¹‰à¸²à¸§à¸œà¸±à¸”à¸›à¸£à¸¸à¸‡à¸£à¸ª', `${qty} à¸ˆà¸²à¸™ (~${pGrams}g)`, pGrams, 360 * ratio, 52 * ratio, 7 * ratio, 14 * ratio, 450 * ratio);
        hasRiceOrStarch = true;
      } else if (lower.startsWith('à¸‚à¹‰à¸²à¸§à¸ªà¸§à¸¢') || lower.startsWith('à¸‚à¹‰à¸²à¸§à¹€à¸›à¸¥à¹ˆà¸²') || lower.startsWith('à¸‚à¹‰à¸²à¸§à¸à¸¥à¹‰à¸­à¸‡') || lower.startsWith('à¸‚à¹‰à¸²à¸§à¹„à¸£à¸‹à¹Œà¹€à¸šà¸­à¸£à¹Œà¸£à¸µà¹ˆ') || lower.startsWith('à¸‚à¹‰à¸²à¸§') || lower.includes('à¸‚à¹‰à¸²à¸§à¸ªà¸§à¸¢') || lower.includes('à¸‚à¹‰à¸²à¸§à¹€à¸›à¸¥à¹ˆà¸²') || lower.includes('à¸‚à¹‰à¸²à¸§à¸à¸¥à¹‰à¸­à¸‡') || lower.includes('à¸‚à¹‰à¸²à¸§à¹„à¸£à¸‹à¹Œà¹€à¸šà¸­à¸£à¹Œà¸£à¸µà¹ˆ')) {
        const pGrams = grams || (150 * qty);
        const ratio = grams ? grams / 150 : qty;
        const riceName = lower.includes('à¸‚à¹‰à¸²à¸§à¸à¸¥à¹‰à¸­à¸‡') ? 'à¸‚à¹‰à¸²à¸§à¸à¸¥à¹‰à¸­à¸‡' : lower.includes('à¸‚à¹‰à¸²à¸§à¹„à¸£à¸‹à¹Œà¹€à¸šà¸­à¸£à¹Œà¸£à¸µà¹ˆ') ? 'à¸‚à¹‰à¸²à¸§à¹„à¸£à¸‹à¹Œà¹€à¸šà¸­à¸£à¹Œà¸£à¸µà¹ˆ' : 'à¸‚à¹‰à¸²à¸§à¸ªà¸§à¸¢';
        addComponent(riceName, `${qty} à¸ˆà¸²à¸™/à¸—à¸±à¸žà¸žà¸µ (~${pGrams}g)`, pGrams, 200 * ratio, 44 * ratio, 4 * ratio, 0.5 * ratio);
        hasRiceOrStarch = true;
      } else if (lower.includes('à¹€à¸ªà¹‰à¸™à¸à¹‹à¸§à¸¢à¹€à¸•à¸µà¹‹à¸¢à¸§') || lower.includes('à¸šà¸°à¸«à¸¡à¸µà¹ˆ') || lower.includes('à¹€à¸ªà¹‰à¸™à¹€à¸¥à¹‡à¸') || lower.includes('à¹€à¸ªà¹‰à¸™à¹ƒà¸«à¸à¹ˆ') || lower.includes('à¸§à¸¸à¹‰à¸™à¹€à¸ªà¹‰à¸™')) {
        const pGrams = grams || (140 * qty);
        const ratio = grams ? grams / 140 : qty;
        addComponent('à¹€à¸ªà¹‰à¸™à¸à¹‹à¸§à¸¢à¹€à¸•à¸µà¹‹à¸¢à¸§/à¸šà¸°à¸«à¸¡à¸µà¹ˆ', `${qty} à¸Šà¸²à¸¡ (~${pGrams}g)`, pGrams, 180 * ratio, 40 * ratio, 3 * ratio, 1 * ratio);
        hasRiceOrStarch = true;
      }

      // -------------------------------------------------------------
      // 2. à¸•à¸£à¸§à¸ˆà¸ˆà¸±à¸šà¸à¸±à¸šà¸‚à¹‰à¸²à¸§ / à¹€à¸™à¸·à¹‰à¸­à¸ªà¸±à¸•à¸§à¹Œ / à¹€à¸¡à¸™à¸¹à¸ˆà¸²à¸™à¸«à¸¥à¸±à¸ (Dish & Meat Detection)
      // -------------------------------------------------------------
      // 2.1 à¹€à¸¡à¸™à¸¹à¸à¸£à¸°à¹€à¸—à¸µà¸¢à¸¡ / à¸«à¸¡à¸¹à¸—à¸­à¸” / à¹„à¸à¹ˆà¸—à¸­à¸”à¸à¸£à¸°à¹€à¸—à¸µà¸¢à¸¡
      if (lower.includes('à¸«à¸¡à¸¹à¸—à¸­à¸”à¸à¸£à¸°à¹€à¸—à¸µà¸¢à¸¡') || lower.includes('à¸«à¸¡à¸¹à¸à¸£à¸°à¹€à¸—à¸µà¸¢à¸¡') || lower.includes('à¸«à¸¡à¸¹à¸œà¸±à¸”à¸à¸£à¸°à¹€à¸—à¸µà¸¢à¸¡')) {
        addComponent('à¸«à¸¡à¸¹à¸—à¸­à¸”à¸à¸£à¸°à¹€à¸—à¸µà¸¢à¸¡', `${qty} à¸—à¸µà¹ˆ (~${120 * qty}g)`, 120 * qty, 330 * qty, 4 * qty, 24 * qty, 23 * qty, 520 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¹„à¸à¹ˆà¸—à¸­à¸”à¸à¸£à¸°à¹€à¸—à¸µà¸¢à¸¡') || lower.includes('à¹„à¸à¹ˆà¸à¸£à¸°à¹€à¸—à¸µà¸¢à¸¡') || lower.includes('à¹„à¸à¹ˆà¸œà¸±à¸”à¸à¸£à¸°à¹€à¸—à¸µà¸¢à¸¡')) {
        addComponent('à¹„à¸à¹ˆà¸—à¸­à¸”à¸à¸£à¸°à¹€à¸—à¸µà¸¢à¸¡', `${qty} à¸—à¸µà¹ˆ (~${120 * qty}g)`, 120 * qty, 260 * qty, 4 * qty, 26 * qty, 15 * qty, 460 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¸«à¸¡à¸¹à¸—à¸­à¸”') && !lower.includes('à¸à¸£à¸°à¹€à¸—à¸µà¸¢à¸¡')) {
        addComponent('à¸«à¸¡à¸¹à¸—à¸­à¸”', `${qty} à¸—à¸µà¹ˆ (~${120 * qty}g)`, 120 * qty, 300 * qty, 4 * qty, 22 * qty, 22 * qty, 420 * qty);
        hasDishOrMeat = true;
      }

      // 2.2 à¸Šà¸´à¹‰à¸™à¸ªà¹ˆà¸§à¸™à¹„à¸à¹ˆ (Chicken Cuts & Prep)
      if (lower.includes('à¸ªà¸°à¹‚à¸žà¸') && (lower.includes('à¸—à¸­à¸”') || lower.includes('à¹„à¸à¹ˆà¸—à¸­à¸”'))) {
        addComponent('à¸ªà¸°à¹‚à¸žà¸à¹„à¸à¹ˆà¸—à¸­à¸”', `${qty} à¸Šà¸´à¹‰à¸™ (~${130 * qty}g)`, 130 * qty, 270 * qty, 6 * qty, 20 * qty, 19 * qty, 280 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¸ªà¸°à¹‚à¸žà¸') && (lower.includes('à¸¢à¹ˆà¸²à¸‡') || lower.includes('à¸­à¸š') || lower.includes('à¸•à¹‰à¸¡'))) {
        addComponent('à¸ªà¸°à¹‚à¸žà¸à¹„à¸à¹ˆà¸¢à¹ˆà¸²à¸‡/à¸­à¸š', `${qty} à¸Šà¸´à¹‰à¸™ (~${120 * qty}g)`, 120 * qty, 180 * qty, 1 * qty, 22 * qty, 10 * qty, 220 * qty);
        hasDishOrMeat = true;
      } else if ((lower.includes('à¸›à¸µà¸à¸šà¸™') || lower.includes('à¸›à¸µà¸à¹„à¸à¹ˆ') || lower.includes('à¸›à¸µà¸à¸à¸¥à¸²à¸‡')) && (lower.includes('à¸—à¸­à¸”') || lower.includes('à¹„à¸à¹ˆà¸—à¸­à¸”'))) {
        addComponent('à¸›à¸µà¸à¸šà¸™à¹„à¸à¹ˆà¸—à¸­à¸”', `${qty} à¸Šà¸´à¹‰à¸™ (~${50 * qty}g)`, 50 * qty, 100 * qty, 2 * qty, 8 * qty, 7 * qty, 150 * qty);
        hasDishOrMeat = true;
      } else if ((lower.includes('à¸›à¸µà¸à¸šà¸™') || lower.includes('à¸›à¸µà¸à¹„à¸à¹ˆ') || lower.includes('à¸›à¸µà¸à¸à¸¥à¸²à¸‡')) && (lower.includes('à¸¢à¹ˆà¸²à¸‡') || lower.includes('à¸•à¹‰à¸¡'))) {
        addComponent('à¸›à¸µà¸à¹„à¸à¹ˆà¸¢à¹ˆà¸²à¸‡', `${qty} à¸Šà¸´à¹‰à¸™ (~${45 * qty}g)`, 45 * qty, 75 * qty, 0 * qty, 8 * qty, 4.5 * qty, 120 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¸™à¹ˆà¸­à¸‡') && (lower.includes('à¸—à¸­à¸”') || lower.includes('à¹„à¸à¹ˆà¸—à¸­à¸”'))) {
        addComponent('à¸™à¹ˆà¸­à¸‡à¹„à¸à¹ˆà¸—à¸­à¸”', `${qty} à¸Šà¸´à¹‰à¸™ (~${90 * qty}g)`, 90 * qty, 180 * qty, 5 * qty, 14 * qty, 11 * qty, 240 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¸™à¹ˆà¸­à¸‡') && (lower.includes('à¸¢à¹ˆà¸²à¸‡') || lower.includes('à¸•à¹‰à¸¡') || lower.includes('à¸­à¸š'))) {
        addComponent('à¸™à¹ˆà¸­à¸‡à¹„à¸à¹ˆà¸¢à¹ˆà¸²à¸‡/à¸•à¹‰à¸¡', `${qty} à¸Šà¸´à¹‰à¸™ (~${80 * qty}g)`, 80 * qty, 120 * qty, 0 * qty, 16 * qty, 6 * qty, 180 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¸­à¸à¹„à¸à¹ˆ') && (lower.includes('à¸•à¹‰à¸¡') || lower.includes('à¸™à¸¶à¹ˆà¸‡') || lower.includes('à¸¢à¹ˆà¸²à¸‡') || lower.includes('à¸„à¸¥à¸µà¸™'))) {
        addComponent('à¸­à¸à¹„à¸à¹ˆà¸„à¸¥à¸µà¸™ (à¸•à¹‰à¸¡/à¸¢à¹ˆà¸²à¸‡)', `${qty} à¸Šà¸´à¹‰à¸™ (~${120 * qty}g)`, 120 * qty, 165 * qty, 0 * qty, 33 * qty, 3 * qty, 90 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¸­à¸à¹„à¸à¹ˆà¸—à¸­à¸”') || lower.includes('à¹„à¸à¹ˆà¸›à¹Šà¸­à¸›') || lower.includes('à¸™à¸±à¸à¹€à¸à¹‡à¸•')) {
        addComponent('à¸­à¸à¹„à¸à¹ˆà¸—à¸­à¸”/à¸™à¸±à¸à¹€à¸à¹‡à¸•', `${qty} à¸Šà¸´à¹‰à¸™ (~${100 * qty}g)`, 100 * qty, 240 * qty, 10 * qty, 24 * qty, 11 * qty, 320 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¹„à¸à¹ˆà¸—à¸­à¸”') && !hasDishOrMeat) {
        addComponent('à¹„à¸à¹ˆà¸—à¸­à¸”', `${qty} à¸Šà¸´à¹‰à¸™ (~${100 * qty}g)`, 100 * qty, 220 * qty, 5 * qty, 18 * qty, 14 * qty, 280 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¹„à¸à¹ˆà¸¢à¹ˆà¸²à¸‡') && !hasDishOrMeat) {
        addComponent('à¹„à¸à¹ˆà¸¢à¹ˆà¸²à¸‡', `${qty} à¸Šà¸´à¹‰à¸™ (~${100 * qty}g)`, 100 * qty, 140 * qty, 1 * qty, 18 * qty, 7 * qty, 220 * qty);
        hasDishOrMeat = true;
      }

      // 2.3 à¸«à¸¡à¸¹ / à¹€à¸™à¸·à¹‰à¸­ / à¸‹à¸µà¸Ÿà¸¹à¹‰à¸” / à¹„à¸‚à¹ˆ
      if (lower.includes('à¸«à¸¡à¸¹à¸›à¸´à¹‰à¸‡')) {
        addComponent('à¸«à¸¡à¸¹à¸›à¸´à¹‰à¸‡', `${qty} à¹„à¸¡à¹‰ (~${40 * qty}g)`, 40 * qty, 130 * qty, 4 * qty, 8 * qty, 9 * qty, 200 * qty, 0, 3 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¸«à¸¡à¸¹à¸à¸£à¸­à¸š') && !lower.includes('à¸à¸°à¹€à¸žà¸£à¸²') && !lower.includes('à¸„à¸°à¸™à¹‰à¸²') && !lower.includes('à¸žà¸£à¸´à¸à¹à¸à¸‡')) {
        addComponent('à¸«à¸¡à¸¹à¸à¸£à¸­à¸š', `${qty} à¸ªà¹ˆà¸§à¸™ (~${100 * qty}g)`, 100 * qty, 360 * qty, 4 * qty, 16 * qty, 32 * qty, 380 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¸„à¸­à¸«à¸¡à¸¹à¸¢à¹ˆà¸²à¸‡')) {
        addComponent('à¸„à¸­à¸«à¸¡à¸¹à¸¢à¹ˆà¸²à¸‡', `${qty} à¸ªà¹ˆà¸§à¸™ (~${100 * qty}g)`, 100 * qty, 260 * qty, 2 * qty, 18 * qty, 20 * qty, 300 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¸«à¸¡à¸¹à¹à¸”à¸‡') || lower.includes('à¸«à¸¡à¸¹à¸­à¸š')) {
        addComponent('à¸«à¸¡à¸¹à¹à¸”à¸‡/à¸«à¸¡à¸¹à¸­à¸š', `${qty} à¸ªà¹ˆà¸§à¸™ (~${100 * qty}g)`, 100 * qty, 200 * qty, 6 * qty, 22 * qty, 9 * qty, 280 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¸‚à¸²à¸«à¸¡à¸¹')) {
        addComponent('à¸‚à¸²à¸«à¸¡à¸¹à¸žà¸°à¹‚à¸¥à¹‰', `${qty} à¸—à¸µà¹ˆ (~${150 * qty}g)`, 150 * qty, 350 * qty, 4 * qty, 22 * qty, 28 * qty, 550 * qty);
        hasDishOrMeat = true;
      }

      // 2.4 à¹€à¸¡à¸™à¸¹à¸œà¸±à¸”à¸à¸°à¹€à¸žà¸£à¸² & à¸œà¸±à¸”à¸œà¸±à¸
      if (lower.includes('à¸à¸°à¹€à¸žà¸£à¸²à¸«à¸¡à¸¹à¸à¸£à¸­à¸š')) {
        addComponent('à¸œà¸±à¸”à¸à¸°à¹€à¸žà¸£à¸²à¸«à¸¡à¸¹à¸à¸£à¸­à¸š', `${qty} à¸—à¸µà¹ˆ (~${150 * qty}g)`, 150 * qty, 380 * qty, 8 * qty, 18 * qty, 32 * qty, 650 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¸à¸°à¹€à¸žà¸£à¸²à¸«à¸¡à¸¹') || lower.includes('à¸à¸°à¹€à¸žà¸£à¸²à¸«à¸¡à¸¹à¸ªà¸±à¸š') || lower.includes('à¸à¸°à¹€à¸žà¸£à¸²à¸«à¸¡à¸¹à¸Šà¸´à¹‰à¸™')) {
        addComponent('à¸œà¸±à¸”à¸à¸°à¹€à¸žà¸£à¸²à¸«à¸¡à¸¹', `${qty} à¸—à¸µà¹ˆ (~${150 * qty}g)`, 150 * qty, 260 * qty, 8 * qty, 22 * qty, 16 * qty, 620 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¸à¸°à¹€à¸žà¸£à¸²à¹„à¸à¹ˆ') || lower.includes('à¸à¸°à¹€à¸žà¸£à¸²à¸­à¸à¹„à¸à¹ˆ')) {
        addComponent('à¸œà¸±à¸”à¸à¸°à¹€à¸žà¸£à¸²à¹„à¸à¹ˆ', `${qty} à¸—à¸µà¹ˆ (~${150 * qty}g)`, 150 * qty, 210 * qty, 8 * qty, 26 * qty, 9 * qty, 580 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¸à¸°à¹€à¸žà¸£à¸²à¹€à¸™à¸·à¹‰à¸­')) {
        addComponent('à¸œà¸±à¸”à¸à¸°à¹€à¸žà¸£à¸²à¹€à¸™à¸·à¹‰à¸­', `${qty} à¸—à¸µà¹ˆ (~${150 * qty}g)`, 150 * qty, 280 * qty, 8 * qty, 24 * qty, 17 * qty, 640 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¸à¸°à¹€à¸žà¸£à¸²à¸à¸¸à¹‰à¸‡') || lower.includes('à¸à¸°à¹€à¸žà¸£à¸²à¸«à¸¡à¸¶à¸') || lower.includes('à¸à¸°à¹€à¸žà¸£à¸²à¸—à¸°à¹€à¸¥') || lower.includes('à¸à¸°à¹€à¸žà¸£à¸²à¸‹à¸µà¸Ÿà¸¹à¹‰à¸”')) {
        addComponent('à¸œà¸±à¸”à¸à¸°à¹€à¸žà¸£à¸²à¸—à¸°à¹€à¸¥', `${qty} à¸—à¸µà¹ˆ (~${140 * qty}g)`, 140 * qty, 180 * qty, 8 * qty, 20 * qty, 7 * qty, 590 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¸à¸°à¹€à¸žà¸£à¸²') && !hasDishOrMeat) {
        addComponent('à¸œà¸±à¸”à¸à¸°à¹€à¸žà¸£à¸²', `${qty} à¸—à¸µà¹ˆ (~${150 * qty}g)`, 150 * qty, 240 * qty, 8 * qty, 22 * qty, 14 * qty, 620 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¸„à¸°à¸™à¹‰à¸²à¸«à¸¡à¸¹à¸à¸£à¸­à¸š') || lower.includes('à¹à¸‚à¸™à¸‡à¸«à¸¡à¸¹à¸à¸£à¸­à¸š')) {
        addComponent('à¸œà¸±à¸”à¸„à¸°à¸™à¹‰à¸²à¸«à¸¡à¸¹à¸à¸£à¸­à¸š', `${qty} à¸—à¸µà¹ˆ (~${160 * qty}g)`, 160 * qty, 340 * qty, 10 * qty, 16 * qty, 28 * qty, 580 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¸žà¸£à¸´à¸à¹à¸à¸‡à¸«à¸¡à¸¹à¸à¸£à¸­à¸š')) {
        addComponent('à¸œà¸±à¸”à¸žà¸£à¸´à¸à¹à¸à¸‡à¸«à¸¡à¸¹à¸à¸£à¸­à¸š', `${qty} à¸—à¸µà¹ˆ (~${160 * qty}g)`, 160 * qty, 380 * qty, 10 * qty, 16 * qty, 32 * qty, 620 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¸žà¸£à¸´à¸à¹à¸à¸‡à¸«à¸¡à¸¹') || lower.includes('à¸žà¸£à¸´à¸à¹à¸à¸‡à¹„à¸à¹ˆ') || lower.includes('à¸œà¸±à¸”à¸žà¸£à¸´à¸à¹à¸à¸‡')) {
        addComponent('à¸œà¸±à¸”à¸žà¸£à¸´à¸à¹à¸à¸‡', `${qty} à¸—à¸µà¹ˆ (~${150 * qty}g)`, 150 * qty, 260 * qty, 10 * qty, 20 * qty, 16 * qty, 580 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¸œà¸±à¸”à¸œà¸±à¸à¸£à¸§à¸¡') || lower.includes('à¸œà¸±à¸”à¸œà¸±à¸à¸šà¸¸à¹‰à¸‡') || lower.includes('à¸œà¸±à¸”à¸à¸°à¸«à¸¥à¹ˆà¸³')) {
        addComponent('à¸œà¸±à¸”à¸œà¸±à¸', `${qty} à¸—à¸µà¹ˆ (~${150 * qty}g)`, 150 * qty, 140 * qty, 10 * qty, 4 * qty, 10 * qty, 450 * qty);
        hasDishOrMeat = true;
      }

      // 2.5 à¹€à¸¡à¸™à¸¹à¹„à¸‚à¹ˆ
      if (lower.includes('à¹„à¸‚à¹ˆà¸”à¸²à¸§')) {
        addComponent('à¹„à¸‚à¹ˆà¸”à¸²à¸§', `${qty} à¸Ÿà¸­à¸‡ (~${50 * qty}g)`, 50 * qty, 110 * qty, 0.5 * qty, 6.5 * qty, 9 * qty, 70 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¹„à¸‚à¹ˆà¹€à¸ˆà¸µà¸¢à¸§à¸«à¸¡à¸¹à¸ªà¸±à¸š')) {
        addComponent('à¹„à¸‚à¹ˆà¹€à¸ˆà¸µà¸¢à¸§à¸«à¸¡à¸¹à¸ªà¸±à¸š', `${qty} à¸Ÿà¸­à¸‡ (~${80 * qty}g)`, 80 * qty, 240 * qty, 2 * qty, 14 * qty, 20 * qty, 280 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¹„à¸‚à¹ˆà¹€à¸ˆà¸µà¸¢à¸§')) {
        addComponent('à¹„à¸‚à¹ˆà¹€à¸ˆà¸µà¸¢à¸§', `${qty} à¸Ÿà¸­à¸‡ (~${60 * qty}g)`, 60 * qty, 160 * qty, 1 * qty, 6.5 * qty, 14 * qty, 150 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¹„à¸‚à¹ˆà¸•à¹‰à¸¡') || lower.includes('à¹„à¸‚à¹ˆà¸¥à¸§à¸') || lower.includes('à¹„à¸‚à¹ˆà¸­à¸­à¸™à¹€à¸‹à¹‡à¸™')) {
        addComponent('à¹„à¸‚à¹ˆà¸•à¹‰à¸¡/à¸¥à¸§à¸', `${qty} à¸Ÿà¸­à¸‡ (~${50 * qty}g)`, 50 * qty, 75 * qty, 0.5 * qty, 6.5 * qty, 5 * qty, 60 * qty);
        hasDishOrMeat = true;
      }

      // 2.6 à¹€à¸¡à¸™à¸¹à¹à¸à¸‡ / à¸‹à¸¸à¸› / à¸•à¹‰à¸¡ / à¸ªà¹‰à¸¡à¸•à¸³
      if (lower.includes('à¸ªà¹‰à¸¡à¸•à¸³') || lower.includes('à¸•à¸³à¹„à¸—à¸¢') || lower.includes('à¸•à¸³à¸›à¸¥à¸²à¸£à¹‰à¸²')) {
        addComponent('à¸ªà¹‰à¸¡à¸•à¸³', `${qty} à¸ˆà¸²à¸™ (~${160 * qty}g)`, 160 * qty, 120 * qty, 24 * qty, 4 * qty, 2 * qty, 850 * qty, 4 * qty, 8 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¸¥à¸²à¸š') || lower.includes('à¸™à¹‰à¸³à¸•à¸')) {
        addComponent('à¸¥à¸²à¸š/à¸™à¹‰à¸³à¸•à¸', `${qty} à¸ˆà¸²à¸™ (~${130 * qty}g)`, 130 * qty, 180 * qty, 6 * qty, 20 * qty, 9 * qty, 620 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¸•à¹‰à¸¡à¸¢à¸³')) {
        addComponent('à¸•à¹‰à¸¡à¸¢à¸³', `${qty} à¸–à¹‰à¸§à¸¢ (~${200 * qty}g)`, 200 * qty, 140 * qty, 8 * qty, 18 * qty, 4 * qty, 750 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¹à¸à¸‡à¸ˆà¸·à¸”') || lower.includes('à¸•à¹‰à¸¡à¸ˆà¸·à¸”')) {
        addComponent('à¹à¸à¸‡à¸ˆà¸·à¸”à¹€à¸•à¹‰à¸²à¸«à¸¹à¹‰à¸«à¸¡à¸¹à¸ªà¸±à¸š', `${qty} à¸–à¹‰à¸§à¸¢ (~${200 * qty}g)`, 200 * qty, 120 * qty, 4 * qty, 14 * qty, 5 * qty, 580 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¹à¸à¸‡à¹€à¸‚à¸µà¸¢à¸§à¸«à¸§à¸²à¸™') || lower.includes('à¸žà¸°à¹à¸™à¸‡') || lower.includes('à¸¡à¸±à¸ªà¸¡à¸±à¹ˆà¸™') || lower.includes('à¹à¸à¸‡à¸à¸°à¸—à¸´')) {
        addComponent('à¹à¸à¸‡à¸à¸°à¸—à¸´', `${qty} à¸–à¹‰à¸§à¸¢ (~${200 * qty}g)`, 200 * qty, 320 * qty, 14 * qty, 18 * qty, 22 * qty, 680 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¸œà¸±à¸”à¹„à¸—à¸¢')) {
        addComponent('à¸œà¸±à¸”à¹„à¸—à¸¢', `${qty} à¸ˆà¸²à¸™ (~${300 * qty}g)`, 300 * qty, 520 * qty, 65 * qty, 20 * qty, 20 * qty, 820 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¸œà¸±à¸”à¸‹à¸µà¸­à¸´à¹Šà¸§')) {
        addComponent('à¸œà¸±à¸”à¸‹à¸µà¸­à¸´à¹Šà¸§', `${qty} à¸ˆà¸²à¸™ (~${300 * qty}g)`, 300 * qty, 540 * qty, 62 * qty, 22 * qty, 22 * qty, 850 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¸£à¸²à¸”à¸«à¸™à¹‰à¸²')) {
        addComponent('à¸£à¸²à¸”à¸«à¸™à¹‰à¸²', `${qty} à¸ˆà¸²à¸™ (~${350 * qty}g)`, 350 * qty, 440 * qty, 54 * qty, 20 * qty, 16 * qty, 890 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¸ªà¹€à¸•à¹‡à¸')) {
        addComponent('à¸ªà¹€à¸•à¹‡à¸', `${qty} à¸ˆà¸²à¸™ (~${250 * qty}g)`, 250 * qty, 380 * qty, 12 * qty, 38 * qty, 20 * qty, 520 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¸ªà¸¥à¸±à¸”')) {
        addComponent('à¸ªà¸¥à¸±à¸”à¸œà¸±à¸', `${qty} à¸ˆà¸²à¸™ (~${180 * qty}g)`, 180 * qty, 180 * qty, 12 * qty, 14 * qty, 10 * qty, 280 * qty, 4 * qty);
        hasDishOrMeat = true;
      } else if (lower.includes('à¸à¸²à¹à¸Ÿ') || lower.includes('à¸¥à¸²à¹€à¸•à¹‰') || lower.includes('à¸Šà¸²à¹€à¸‚à¸µà¸¢à¸§') || lower.includes('à¸Šà¸²à¸™à¸¡')) {
        addComponent('à¹€à¸„à¸£à¸·à¹ˆà¸­à¸‡à¸”à¸·à¹ˆà¸¡', `${qty} à¹à¸à¹‰à¸§ (~${250 * qty}ml)`, 250 * qty, 160 * qty, 24 * qty, 4 * qty, 5 * qty, 0, 0, 18 * qty);
        hasDishOrMeat = true;
      }

      // -------------------------------------------------------------
      // 2.7 à¸à¸£à¸“à¸µà¹„à¸¡à¹ˆà¸•à¸£à¸‡à¸à¸±à¸šà¸­à¸°à¹„à¸£à¹€à¸¥à¸¢
      // -------------------------------------------------------------
      if (!hasRiceOrStarch && !hasDishOrMeat) {
        addComponent(part, `${qty} à¸—à¸µà¹ˆ`, 100 * qty, 250 * qty, 25 * qty, 15 * qty, 10 * qty, 350 * qty);
      }
    });

    // Option à¹€à¸ªà¸£à¸´à¸¡: à¸¥à¸”à¸«à¸§à¸²à¸™
    const lowerFull = rawText.toLowerCase();
    if (lowerFull.includes('à¹„à¸¡à¹ˆà¸«à¸§à¸²à¸™') || lowerFull.includes('à¸«à¸§à¸²à¸™ 0%') || lowerFull.includes('à¹„à¸¡à¹ˆà¹ƒà¸ªà¹ˆà¸™à¹‰à¸³à¸•à¸²à¸¥')) {
      totalSugar = Math.max(0, totalSugar - 14);
      totalCalories = Math.max(50, totalCalories - 55);
      totalCarbs = Math.max(5, totalCarbs - 14);
    } else if (lowerFull.includes('à¸«à¸§à¸²à¸™à¸™à¹‰à¸­à¸¢') || lowerFull.includes('à¸«à¸§à¸²à¸™ 25%') || lowerFull.includes('à¸«à¸§à¸²à¸™ 50%')) {
      totalSugar = Math.max(2, Math.round(totalSugar * 0.5));
      totalCalories = Math.max(50, totalCalories - 30);
      totalCarbs = Math.max(5, totalCarbs - 8);
    }

    if (lowerFull.includes('à¹„à¸¡à¹ˆà¸™à¹‰à¸³à¸¡à¸±à¸™') || lowerFull.includes('à¸„à¸¥à¸µà¸™') || lowerFull.includes('à¸œà¸±à¸”à¸™à¹‰à¸³')) {
      totalFat = Math.max(4, Math.round(totalFat * 0.65));
      totalCalories = Math.max(100, Math.round(totalCalories * 0.85));
    }

    // à¸ªà¸£à¸¸à¸› Health Score & Advice
    let healthScore = 'à¸ªà¸¡à¸”à¸¸à¸¥';
    let advice = 'à¸ªà¸²à¸£à¸­à¸²à¸«à¸²à¸£à¸„à¸£à¸šà¸–à¹‰à¸§à¸™à¸•à¸²à¸¡à¸£à¸²à¸¢à¸à¸²à¸£à¸—à¸µà¹ˆà¸£à¸°à¸šà¸¸ à¸„à¸§à¸£à¸”à¸·à¹ˆà¸¡à¸™à¹‰à¸³à¹ƒà¸«à¹‰à¹€à¸žà¸µà¸¢à¸‡à¸žà¸­à¸£à¸°à¸«à¸§à¹ˆà¸²à¸‡à¸§à¸±à¸™';

    if (totalProtein >= 30) {
      healthScore = 'à¹‚à¸›à¸£à¸•à¸µà¸™à¸ªà¸¹à¸‡ (High Protein)';
      advice = `à¹‚à¸›à¸£à¸•à¸µà¸™à¸ªà¸¹à¸‡à¸–à¸¶à¸‡ ${Math.round(totalProtein)}g à¹€à¸«à¸¡à¸²à¸°à¸ªà¸³à¸«à¸£à¸±à¸šà¹€à¸ªà¸£à¸´à¸¡à¸ªà¸£à¹‰à¸²à¸‡à¸à¸¥à¹‰à¸²à¸¡à¹€à¸™à¸·à¹‰à¸­à¹à¸¥à¸°à¸—à¸³à¹ƒà¸«à¹‰à¸­à¸´à¹ˆà¸¡à¸™à¸²à¸™`;
    } else if (totalFat >= 30) {
      healthScore = 'à¸žà¸¥à¸±à¸‡à¸‡à¸²à¸™à¹à¸™à¹ˆà¸™ / à¹„à¸‚à¸¡à¸±à¸™à¸ªà¸¹à¸‡';
      advice = 'à¸¡à¸µà¸›à¸£à¸´à¸¡à¸²à¸“à¹„à¸‚à¸¡à¸±à¸™à¸ªà¸¹à¸‡ à¹à¸™à¸°à¸™à¸³à¸—à¸²à¸™à¸£à¹ˆà¸§à¸¡à¸à¸±à¸šà¸œà¸±à¸à¸ªà¸”à¹€à¸žà¸·à¹ˆà¸­à¸Šà¹ˆà¸§à¸¢à¸à¸²à¸£à¸¢à¹ˆà¸­à¸¢à¹à¸¥à¸°à¸”à¸¹à¸”à¸‹à¸¶à¸¡';
    }

    const portionSummary = ingredientsBreakdown.length > 0
      ? `1 à¸¡à¸·à¹‰à¸­ (${ingredientsBreakdown.map(i => `${i.name} ${i.portion}`).join(' + ')})`
      : `1 à¸ˆà¸²à¸™ (${rawText})`;

    return {
      foodName: rawText,
      foodNameEn: `Custom: ${rawText}`,
      estimatedCalories: Math.round(totalCalories),
      carbs: Math.round(totalCarbs * 10) / 10,
      protein: Math.round(totalProtein * 10) / 10,
      fat: Math.round(totalFat * 10) / 10,
      fiber: Math.round(totalFiber || 2),
      sugar: Math.round(totalSugar || 2),
      sodium: Math.round(totalSodium || 600),
      portionDescription: portionSummary,
      ingredientsBreakdown: ingredientsBreakdown,
      ingredients: ingredientsList,
      healthScore: healthScore,
      nutritionAdvice: advice,
      confidence: 'high',
      source: 'smart_simulator',
      userNoteApplied: true
    };
  }
};

// Export to window
if (typeof window !== 'undefined') {
  window.GeminiService = GeminiService;
}