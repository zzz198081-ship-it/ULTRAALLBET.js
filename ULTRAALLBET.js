const TelegramBot = require('node-telegram-bot-api');
const axios = require('axios');
const crypto = require('crypto');
const fs = require('fs').promises;
const https = require('https');
const { setTimeout } = require('timers/promises');
const path = require('path');
const { createCanvas, loadImage } = require('canvas');
const { SocksProxyAgent } = require('socks-proxy-agent');
const puppeteer = require('puppeteer');


// ADMIN_ID အောက်မှာ ထည့်
const ADMIN_ID = 7912925660;
const BOT_TOKEN = "8704418298:AAGFtFxVwuVOt_4KUs3DIsfTTbADkpJDTYw";
const IGNORE_SSL = true;

const EMOJI = {
  WIN: '🪀', LOSS: '☎️', RESULT: '📇', SKIP: '⏭️', BET: '🎯',
  BALANCE: '💰', PROFIT: '📈', LOSS_ICON: '📉', START: '🚀', STOP: '🛑',
  SETTINGS: '⚙️', STATS: '📊', LOGIN: '🔐', LOGOUT: '🚪', BACK: '🔙',
  MENU: '📋', GAME: '🎮', STRATEGY: '🧠', RISK: '🛡️', TARGET: '🎯',
  LAYER: '🏗️', MODE: '🔄', INFO: 'ℹ️', ADMIN: '👑', USER: '👤',  // ← ဒီတစ်ခုပဲထား
  ADD: '➕', REMOVE: '➖', BROADCAST: '📢', CHECK: '🔍', ENABLE: '✅',
  DISABLE: '❌', WARNING: '⚠️', ERROR: '❌', LOADING: '⏳', SUCCESS: '🎉',
  WAIT: '⏰', VIRTUAL: '🖥️', REAL: '💵', TREND: '📊', ALTERNATE: '🔄',
  PATTERN: '🔢', COLOR: '🎨', GREEN: '🟢', VIOLET: '🟣', RED: '🔴'
};

// ============================================
// 🤖 APICODE STRATEGY - RULE CODE BASED PREDICTION (ဒီနေရာမှာစထည့်)
// ============================================
// 🧠 AI BASE CLASS - ဒါကို အရင်ဆုံးထည့်ပါ
// ============================================

class AIBase {
  constructor(userId, requiredHistory = 20) {
    this.userId = userId;
    this.requiredHistory = requiredHistory;
    this.numberHistory = [];
    this.resultHistory = [];
    this.predictions = [];
    this.accuracy = 0.5;
    this.patterns = {};
    this.lastNumber = null;
    this.lastResult = null;
  }

  addToHistory(number, result) {
    this.numberHistory.push(number);
    this.resultHistory.push(result);
    
    const maxHistory = this.requiredHistory * 2;
    if (this.numberHistory.length > maxHistory) {
      this.numberHistory.shift();
      this.resultHistory.shift();
    }
    
    this.lastNumber = number;
    this.lastResult = result;
    this.updatePatterns();
  }

  updatePatterns() {
    if (this.numberHistory.length < 3) return;
    
    for (let i = 0; i <= this.numberHistory.length - 3; i++) {
      const pattern = this.numberHistory.slice(i, i + 3).join('');
      const nextNumber = this.numberHistory[i + 3];
      if (nextNumber !== undefined) {
        if (!this.patterns[pattern]) this.patterns[pattern] = [];
        this.patterns[pattern].push(nextNumber);
      }
    }
    
    for (let i = 0; i <= this.numberHistory.length - 2; i++) {
      const pattern = this.numberHistory.slice(i, i + 2).join('');
      const nextNumber = this.numberHistory[i + 2];
      if (nextNumber !== undefined) {
        const key = `2d_${pattern}`;
        if (!this.patterns[key]) this.patterns[key] = [];
        this.patterns[key].push(nextNumber);
      }
    }
  }

  predictFromPattern(lastDigits) {
    if (!lastDigits || lastDigits.length === 0) return null;
    
    if (lastDigits.length >= 3) {
      const pattern3 = lastDigits.slice(-3).join('');
      if (this.patterns[pattern3] && this.patterns[pattern3].length > 0) {
        const nextNumbers = this.patterns[pattern3];
        const freq = {};
        nextNumbers.forEach(n => freq[n] = (freq[n] || 0) + 1);
        let maxNum = null, maxCount = 0;
        for (const [num, count] of Object.entries(freq)) {
          if (count > maxCount) {
            maxCount = count;
            maxNum = parseInt(num);
          }
        }
        return { number: maxNum, confidence: Math.min(95, 60 + maxCount * 5), pattern: pattern3 };
      }
    }
    
    if (lastDigits.length >= 2) {
      const pattern2 = lastDigits.slice(-2).join('');
      const key = `2d_${pattern2}`;
      if (this.patterns[key] && this.patterns[key].length > 0) {
        const nextNumbers = this.patterns[key];
        const freq = {};
        nextNumbers.forEach(n => freq[n] = (freq[n] || 0) + 1);
        let maxNum = null, maxCount = 0;
        for (const [num, count] of Object.entries(freq)) {
          if (count > maxCount) {
            maxCount = count;
            maxNum = parseInt(num);
          }
        }
        return { number: maxNum, confidence: Math.min(90, 50 + maxCount * 5), pattern: pattern2 };
      }
    }
    
    return null;
  }

  frequencyAnalysis() {
    if (this.numberHistory.length === 0) return null;
    
    const freq = Array(10).fill(0);
    this.numberHistory.forEach(n => freq[n]++);
    
    let maxNum = 0, maxFreq = 0;
    for (let i = 0; i < 10; i++) {
      if (freq[i] > maxFreq) {
        maxFreq = freq[i];
        maxNum = i;
      }
    }
    
    const confidence = Math.min(85, 40 + (maxFreq / this.numberHistory.length) * 50);
    return { number: maxNum, confidence: Math.round(confidence) };
  }

  trendAnalysis() {
    if (this.resultHistory.length < 3) return null;
    
    const last3 = this.resultHistory.slice(-3);
    const allSame = last3.every(r => r === last3[0]);
    
    if (allSame) {
      const opposite = last3[0] === 'B' ? 'S' : 'B';
      return { result: opposite, confidence: 70 };
    }
    return null;
  }

  getHistoryCount() { return this.numberHistory.length; }
  hasEnoughHistory() { return this.numberHistory.length >= this.requiredHistory; }
  getProgress() { return Math.min(100, Math.floor((this.numberHistory.length / this.requiredHistory) * 100)); }
}
// ============================================
// 🇺🇸 US AI - History 20 ပွဲ
// ============================================

let userUSAIPredictor = {};

class USAIPredictor extends AIBase {
  constructor(userId) {
    super(userId, 20);
    this.name = '🇺🇸 US AI';
  }

  predict(lastNumber = null) {
    if (this.numberHistory.length === 0) {
      return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 30, method: 'Random - No data', historyCount: 0, progress: 0 };
    }
    
    let prediction = null;
    let confidence = 50;
    let method = 'Random';
    
    const lastDigits = this.numberHistory.slice(-5);
    const patternMatch = this.predictFromPattern(lastDigits);
    
    if (patternMatch && patternMatch.confidence > 60) {
      const predictedNumber = patternMatch.number;
      prediction = predictedNumber >= 5 ? 'B' : 'S';
      confidence = patternMatch.confidence;
      method = `Pattern: ${patternMatch.pattern} → ${predictedNumber}`;
    }
    
    if (!prediction && this.hasEnoughHistory()) {
      const freqAnalysis = this.frequencyAnalysis();
      if (freqAnalysis) {
        const predictedNumber = freqAnalysis.number;
        prediction = predictedNumber >= 5 ? 'B' : 'S';
        confidence = freqAnalysis.confidence;
        method = `Frequency: ${predictedNumber} appears most often`;
      }
    }
    
    if (!prediction) {
      const trend = this.trendAnalysis();
      if (trend) {
        prediction = trend.result;
        confidence = trend.confidence;
        method = `Trend: ${this.resultHistory.slice(-3).join('')} → opposite`;
      }
    }
    
    if (!prediction && this.lastNumber !== null) {
      const usMap = { 0: 'B', 1: 'S', 2: 'B', 3: 'S', 4: 'B', 5: 'S', 6: 'B', 7: 'S', 8: 'B', 9: 'S' };
      prediction = usMap[this.lastNumber];
      confidence = 45;
      method = `US Map: ${this.lastNumber} → ${prediction}`;
    }
    
    if (!prediction) {
      prediction = Math.random() < 0.5 ? 'B' : 'S';
      confidence = 35;
      method = 'Random';
    }
    
    const progress = this.getProgress();
    confidence = Math.min(95, confidence + Math.floor(progress / 10));
    
    return {
      result: prediction,
      confidence: confidence,
      method: method,
      historyCount: this.numberHistory.length,
      requiredHistory: this.requiredHistory,
      progress: progress
    };
  }
}

const getUSAIPrediction = async (userId, platform, gameType = "TRX") => {
  try {
    const session = userSessions[userId];
    if (!session) return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };

    if (!userUSAIPredictor[userId]) userUSAIPredictor[userId] = new USAIPredictor(userId);
    
    const predictor = userUSAIPredictor[userId];
    let lastNumber, currentResult;
    
    if (gameType === "TRX") {
      const currentData = await getCurrentTRXData(session, platform, userId);
      if (!currentData.success) return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };
      lastNumber = currentData.number;
      currentResult = currentData.bigSmall;
    } else {
      const history = await getGameHistory(session, platform, gameType, userId);
      if (!history || history.length === 0) return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };
      lastNumber = parseInt(history[0].number.toString(), 10) % 10;
      currentResult = lastNumber >= 5 ? 'B' : 'S';
    }
    
    predictor.addToHistory(lastNumber, currentResult);
    const prediction = predictor.predict(lastNumber);
    
    log('INFO', `🇺🇸 US AI: ${gameType} - History ${predictor.getHistoryCount()}/${predictor.requiredHistory} (${predictor.getProgress()}%) → ${prediction.result} [${prediction.confidence}%] (${prediction.method})`);
    
    return { result: prediction.result, confidence: prediction.confidence, method: prediction.method, historyCount: predictor.getHistoryCount() };
  } catch (error) {
    log('ERROR', `🇺🇸 US AI ERROR: ${error.message}`);
    return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };
  }
};
// ============================================
// 🔥 TRX အတွက် လက်ရှိထွက်နေတဲ့ ဂဏန်းနဲ့ Rule Code ကိုယူရန်
// ============================================
const getCurrentTRXData = async (session, platform, userId) => {
  try {
    const config = getPlatformConfig(platform);
    
    // TRX အတွက် GetGameIssue ကိုသုံးမယ်
    const body = {
      typeID: 13, // TRX type ID
      language: 0,
      random: crypto.randomBytes(16).toString('hex'),
      timestamp: Math.floor(Date.now() / 1000)
    };
    
    if (platform === '6LOTTERY') {
      body.signature = generateSignature6Lottery(body);
    } else {
      body.signature = signMd5Original(body).toUpperCase();
    }
    
    const response = await session.post(config.BASE_URL + "GetTrxGameIssue", body, { timeout: 15000 });
    
    if (response.data && response.data.code === 0 && response.data.data) {
      const data = response.data.data;
      
      // လက်ရှိ ထွက်ပြီးသား ဂဏန်းကိုရှာမယ် (settled)
      if (data.settled && data.settled.number) {
        const number = parseInt(data.settled.number.toString().slice(-1), 10);
        const issueNumber = data.settled.issueNumber || "N/A";
        const bigSmall = number >= 5 ? 'B' : 'S';
        
        // Rule Code ထုတ်မယ် (issue number နဲ့ number ကိုသုံး)
        const ruleCode = generateRuleCodeFromIssue(issueNumber, number);
        
        log('INFO', `✅ TRX Data: Issue ${issueNumber} = ${number} (${bigSmall}) | Rule: ${ruleCode}`);
        
        return {
          success: true,
          number: number,
          bigSmall: bigSmall,
          issueNumber: issueNumber,
          ruleCode: ruleCode
        };
      }
      
      // မရှိသေးရင် predraw ကိုယူ (နောက်ပွဲအချက်အလက်)
      if (data.predraw && data.predraw.issueNumber) {
        return {
          success: false,
          issueNumber: data.predraw.issueNumber,
          message: "ပွဲအသစ်စောင့်ဆိုင်းနေဆဲ"
        };
      }
    }
    
    return { success: false, message: "ဂဏန်းမရှိသေးပါ" };
    
  } catch (error) {
    log('ERROR', `❌ getCurrentTRXData error: ${error.message}`);
    return { success: false, error: error.message };
  }
};
// ============================================
// 🇬🇧 UK AI - History 30 ပွဲ
// ============================================

let userUKAIPredictor = {};

class UKAIPredictor extends AIBase {
  constructor(userId) {
    super(userId, 30);
    this.name = '🇬🇧 UK AI';
    this.statistics = { mean: 0, std: 0, median: 0 };
  }

  calculateStatistics() {
    if (this.numberHistory.length === 0) return;
    const sum = this.numberHistory.reduce((a, b) => a + b, 0);
    this.statistics.mean = sum / this.numberHistory.length;
    const variance = this.numberHistory.reduce((a, b) => a + Math.pow(b - this.statistics.mean, 2), 0) / this.numberHistory.length;
    this.statistics.std = Math.sqrt(variance);
    const sorted = [...this.numberHistory].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    this.statistics.median = sorted.length % 2 === 0 ? (sorted[mid-1] + sorted[mid]) / 2 : sorted[mid];
  }

  predict(lastNumber = null) {
    if (this.numberHistory.length === 0) {
      return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 30, method: 'Random - No data', historyCount: 0, progress: 0 };
    }
    
    this.calculateStatistics();
    
    let prediction = null;
    let confidence = 50;
    let method = 'Random';
    
    if (this.hasEnoughHistory()) {
      const predictedNumber = Math.round(this.statistics.mean + (Math.random() - 0.5) * this.statistics.std);
      const boundedNumber = Math.min(9, Math.max(0, predictedNumber));
      prediction = boundedNumber >= 5 ? 'B' : 'S';
      confidence = Math.min(85, 55 + Math.floor(this.statistics.std * 5));
      method = `Statistical: μ=${this.statistics.mean.toFixed(1)}, σ=${this.statistics.std.toFixed(1)} → ${boundedNumber}`;
    }
    
    if (!prediction) {
      const lastDigits = this.numberHistory.slice(-5);
      const patternMatch = this.predictFromPattern(lastDigits);
      if (patternMatch && patternMatch.confidence > 55) {
        prediction = patternMatch.number >= 5 ? 'B' : 'S';
        confidence = patternMatch.confidence;
        method = `Pattern: ${patternMatch.pattern} → ${patternMatch.number}`;
      }
    }
    
    if (!prediction && this.numberHistory.length >= 5) {
      const lastNum = this.numberHistory[this.numberHistory.length - 1];
      const transitions = {};
      for (let i = 0; i < this.numberHistory.length - 1; i++) {
        if (this.numberHistory[i] === lastNum) {
          const next = this.numberHistory[i + 1];
          transitions[next] = (transitions[next] || 0) + 1;
        }
      }
      if (Object.keys(transitions).length > 0) {
        let maxNext = null, maxCount = 0;
        for (const [num, count] of Object.entries(transitions)) {
          if (count > maxCount) {
            maxCount = count;
            maxNext = parseInt(num);
          }
        }
        if (maxNext !== null) {
          prediction = maxNext >= 5 ? 'B' : 'S';
          confidence = Math.min(80, 50 + maxCount * 10);
          method = `Markov: ${lastNum} → ${maxNext}`;
        }
      }
    }
    
    if (!prediction && this.hasEnoughHistory()) {
      const freqAnalysis = this.frequencyAnalysis();
      if (freqAnalysis) {
        prediction = freqAnalysis.number >= 5 ? 'B' : 'S';
        confidence = freqAnalysis.confidence;
        method = `Frequency: ${freqAnalysis.number} appears most often`;
      }
    }
    
    if (!prediction && this.lastNumber !== null) {
      const ukMap = { 0: 'S', 1: 'B', 2: 'S', 3: 'B', 4: 'S', 5: 'B', 6: 'S', 7: 'B', 8: 'S', 9: 'B' };
      prediction = ukMap[this.lastNumber];
      confidence = 45;
      method = `UK Map: ${this.lastNumber} → ${prediction}`;
    }
    
    if (!prediction) {
      prediction = Math.random() < 0.5 ? 'B' : 'S';
      confidence = 35;
      method = 'Random';
    }
    
    const progress = this.getProgress();
    confidence = Math.min(95, confidence + Math.floor(progress / 8));
    
    return {
      result: prediction,
      confidence: confidence,
      method: method,
      historyCount: this.numberHistory.length,
      requiredHistory: this.requiredHistory,
      progress: progress
    };
  }
}

const getUKAIPrediction = async (userId, platform, gameType = "TRX") => {
  try {
    const session = userSessions[userId];
    if (!session) return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };

    if (!userUKAIPredictor[userId]) userUKAIPredictor[userId] = new UKAIPredictor(userId);
    
    const predictor = userUKAIPredictor[userId];
    let lastNumber, currentResult;
    
    if (gameType === "TRX") {
      const currentData = await getCurrentTRXData(session, platform, userId);
      if (!currentData.success) return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };
      lastNumber = currentData.number;
      currentResult = currentData.bigSmall;
    } else {
      const history = await getGameHistory(session, platform, gameType, userId);
      if (!history || history.length === 0) return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };
      lastNumber = parseInt(history[0].number.toString(), 10) % 10;
      currentResult = lastNumber >= 5 ? 'B' : 'S';
    }
    
    predictor.addToHistory(lastNumber, currentResult);
    const prediction = predictor.predict(lastNumber);
    
    log('INFO', `🇬🇧 UK AI: ${gameType} - History ${predictor.getHistoryCount()}/${predictor.requiredHistory} (${predictor.getProgress()}%) → ${prediction.result} [${prediction.confidence}%]`);
    
    return { result: prediction.result, confidence: prediction.confidence, method: prediction.method, historyCount: predictor.getHistoryCount() };
  } catch (error) {
    log('ERROR', `🇬🇧 UK AI ERROR: ${error.message}`);
    return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };
  }
};

// ============================================
// 🇯🇵 JAPAN AI - History 25 ပွဲ
// ============================================

let userJapanAIPredictor = {};

class JapanAIPredictor extends AIBase {
  constructor(userId) {
    super(userId, 25);
    this.name = '🇯🇵 Japan AI';
    this.fibonacci = [0, 1, 1, 2, 3, 5, 8, 13, 21, 34];
  }

  predict(lastNumber = null) {
    if (this.numberHistory.length === 0) {
      return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 30, method: 'Random - No data', historyCount: 0, progress: 0 };
    }
    
    let prediction = null;
    let confidence = 50;
    let method = 'Random';
    
    if (this.numberHistory.length >= 5) {
      const last5 = this.numberHistory.slice(-5);
      const fibPattern = last5.map((n, i) => {
        const fibIdx = i % this.fibonacci.length;
        return n === this.fibonacci[fibIdx] ? 1 : 0;
      }).reduce((a, b) => a + b, 0);
      
      if (fibPattern >= 3) {
        const nextFib = this.fibonacci[last5.length % this.fibonacci.length];
        if (nextFib <= 9) {
          prediction = nextFib >= 5 ? 'B' : 'S';
          confidence = 70 + fibPattern * 5;
          method = `Fibonacci pattern → ${nextFib}`;
        }
      }
    }
    
    if (!prediction) {
      const lastDigits = this.numberHistory.slice(-5);
      const patternMatch = this.predictFromPattern(lastDigits);
      if (patternMatch && patternMatch.confidence > 55) {
        prediction = patternMatch.number >= 5 ? 'B' : 'S';
        confidence = patternMatch.confidence;
        method = `Pattern: ${patternMatch.pattern} → ${patternMatch.number}`;
      }
    }
    
    if (!prediction && this.numberHistory.length >= 9) {
      const tenkan = this.numberHistory.slice(-9);
      const tenkanHigh = Math.max(...tenkan);
      const tenkanLow = Math.min(...tenkan);
      const tenkanLine = (tenkanHigh + tenkanLow) / 2;
      const lastPrice = this.lastNumber;
      
      if (lastPrice > tenkanLine) {
        prediction = 'B';
        confidence = 65;
        method = 'Ichimoku: Price above Tenkan → BIG';
      } else if (lastPrice < tenkanLine) {
        prediction = 'S';
        confidence = 65;
        method = 'Ichimoku: Price below Tenkan → SMALL';
      }
    }
    
    if (!prediction && this.lastNumber !== null) {
      const japanMap = { 0: 'B', 1: 'B', 2: 'S', 3: 'S', 4: 'B', 5: 'B', 6: 'S', 7: 'S', 8: 'B', 9: 'S' };
      prediction = japanMap[this.lastNumber];
      confidence = 45;
      method = `Japan Map: ${this.lastNumber} → ${prediction}`;
    }
    
    if (!prediction) {
      prediction = Math.random() < 0.5 ? 'B' : 'S';
      confidence = 35;
      method = 'Random';
    }
    
    const progress = this.getProgress();
    confidence = Math.min(95, confidence + Math.floor(progress / 9));
    
    return {
      result: prediction,
      confidence: confidence,
      method: method,
      historyCount: this.numberHistory.length,
      requiredHistory: this.requiredHistory,
      progress: progress
    };
  }
}

const getJapanAIPrediction = async (userId, platform, gameType = "TRX") => {
  try {
    const session = userSessions[userId];
    if (!session) return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };

    if (!userJapanAIPredictor[userId]) userJapanAIPredictor[userId] = new JapanAIPredictor(userId);
    
    const predictor = userJapanAIPredictor[userId];
    let lastNumber, currentResult;
    
    if (gameType === "TRX") {
      const currentData = await getCurrentTRXData(session, platform, userId);
      if (!currentData.success) return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };
      lastNumber = currentData.number;
      currentResult = currentData.bigSmall;
    } else {
      const history = await getGameHistory(session, platform, gameType, userId);
      if (!history || history.length === 0) return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };
      lastNumber = parseInt(history[0].number.toString(), 10) % 10;
      currentResult = lastNumber >= 5 ? 'B' : 'S';
    }
    
    predictor.addToHistory(lastNumber, currentResult);
    const prediction = predictor.predict(lastNumber);
    
    log('INFO', `🇯🇵 Japan AI: ${gameType} - History ${predictor.getHistoryCount()}/${predictor.requiredHistory} (${predictor.getProgress()}%) → ${prediction.result} [${prediction.confidence}%]`);
    
    return { result: prediction.result, confidence: prediction.confidence, method: prediction.method, historyCount: predictor.getHistoryCount() };
  } catch (error) {
    log('ERROR', `🇯🇵 Japan AI ERROR: ${error.message}`);
    return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };
  }
};

// ============================================
// 🇩🇪 GERMANY AI - History 25 ပွဲ
// ============================================

let userGermanyAIPredictor = {};

class GermanyAIPredictor extends AIBase {
  constructor(userId) {
    super(userId, 25);
    this.name = '🇩🇪 Germany AI';
  }

  gaussianProcess() {
    if (this.numberHistory.length < 5) return null;
    const mean = this.numberHistory.reduce((a, b) => a + b, 0) / this.numberHistory.length;
    const variance = this.numberHistory.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / this.numberHistory.length;
    const std = Math.sqrt(variance);
    return { mean, std };
  }

  predict(lastNumber = null) {
    if (this.numberHistory.length === 0) {
      return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 30, method: 'Random - No data', historyCount: 0, progress: 0 };
    }
    
    let prediction = null;
    let confidence = 50;
    let method = 'Random';
    
    const gaussian = this.gaussianProcess();
    if (gaussian && this.hasEnoughHistory()) {
      const predictedNumber = Math.round(gaussian.mean + (Math.random() - 0.5) * gaussian.std);
      const boundedNumber = Math.min(9, Math.max(0, predictedNumber));
      prediction = boundedNumber >= 5 ? 'B' : 'S';
      confidence = Math.min(85, 60 + Math.floor(gaussian.std * 3));
      method = `Gaussian: μ=${gaussian.mean.toFixed(1)}, σ=${gaussian.std.toFixed(1)} → ${boundedNumber}`;
    }
    
    if (!prediction) {
      const lastDigits = this.numberHistory.slice(-5);
      const patternMatch = this.predictFromPattern(lastDigits);
      if (patternMatch && patternMatch.confidence > 60) {
        prediction = patternMatch.number >= 5 ? 'B' : 'S';
        confidence = patternMatch.confidence;
        method = `Pattern: ${patternMatch.pattern} → ${patternMatch.number}`;
      }
    }
    
    if (!prediction && this.numberHistory.length >= 5) {
      const last5 = this.numberHistory.slice(-5);
      const avg = last5.reduce((a, b) => a + b, 0) / 5;
      const predictedNumber = Math.round(avg);
      prediction = predictedNumber >= 5 ? 'B' : 'S';
      confidence = 60;
      method = `Precision: last5 avg=${avg.toFixed(1)} → ${predictedNumber}`;
    }
    
    if (!prediction && this.lastNumber !== null) {
      const germanyMap = { 0: 'S', 1: 'S', 2: 'B', 3: 'B', 4: 'S', 5: 'S', 6: 'B', 7: 'B', 8: 'S', 9: 'B' };
      prediction = germanyMap[this.lastNumber];
      confidence = 45;
      method = `Germany Map: ${this.lastNumber} → ${prediction}`;
    }
    
    if (!prediction) {
      prediction = Math.random() < 0.5 ? 'B' : 'S';
      confidence = 35;
      method = 'Random';
    }
    
    const progress = this.getProgress();
    confidence = Math.min(95, confidence + Math.floor(progress / 9));
    
    return {
      result: prediction,
      confidence: confidence,
      method: method,
      historyCount: this.numberHistory.length,
      requiredHistory: this.requiredHistory,
      progress: progress
    };
  }
}

const getGermanyAIPrediction = async (userId, platform, gameType = "TRX") => {
  try {
    const session = userSessions[userId];
    if (!session) return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };

    if (!userGermanyAIPredictor[userId]) userGermanyAIPredictor[userId] = new GermanyAIPredictor(userId);
    
    const predictor = userGermanyAIPredictor[userId];
    let lastNumber, currentResult;
    
    if (gameType === "TRX") {
      const currentData = await getCurrentTRXData(session, platform, userId);
      if (!currentData.success) return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };
      lastNumber = currentData.number;
      currentResult = currentData.bigSmall;
    } else {
      const history = await getGameHistory(session, platform, gameType, userId);
      if (!history || history.length === 0) return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };
      lastNumber = parseInt(history[0].number.toString(), 10) % 10;
      currentResult = lastNumber >= 5 ? 'B' : 'S';
    }
    
    predictor.addToHistory(lastNumber, currentResult);
    const prediction = predictor.predict(lastNumber);
    
    log('INFO', `🇩🇪 Germany AI: ${gameType} - History ${predictor.getHistoryCount()}/${predictor.requiredHistory} (${predictor.getProgress()}%) → ${prediction.result} [${prediction.confidence}%]`);
    
    return { result: prediction.result, confidence: prediction.confidence, method: prediction.method, historyCount: predictor.getHistoryCount() };
  } catch (error) {
    log('ERROR', `🇩🇪 Germany AI ERROR: ${error.message}`);
    return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };
  }
};

// ============================================
// 🇷🇺 RUSSIA AI - History 20 ပွဲ
// ============================================

let userRussiaAIPredictor = {};

class RussiaAIPredictor extends AIBase {
  constructor(userId) {
    super(userId, 20);
    this.name = '🇷🇺 Russia AI';
  }

  kalmanFilter() {
    if (this.numberHistory.length < 5) return null;
    let x = this.numberHistory[this.numberHistory.length - 1];
    let p = 1;
    const q = 0.1, r = 0.1;
    for (let i = 1; i < Math.min(10, this.numberHistory.length); i++) {
      const z = this.numberHistory[this.numberHistory.length - 1 - i];
      p = p + q;
      const k = p / (p + r);
      x = x + k * (z - x);
      p = (1 - k) * p;
    }
    return Math.round(x);
  }

  predict(lastNumber = null) {
    if (this.numberHistory.length === 0) {
      return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 30, method: 'Random - No data', historyCount: 0, progress: 0 };
    }
    
    let prediction = null;
    let confidence = 50;
    let method = 'Random';
    
    const kalman = this.kalmanFilter();
    if (kalman !== null && this.hasEnoughHistory()) {
      prediction = kalman >= 5 ? 'B' : 'S';
      confidence = 70;
      method = `Kalman filter → ${kalman}`;
    }
    
    if (!prediction) {
      const lastDigits = this.numberHistory.slice(-5);
      const patternMatch = this.predictFromPattern(lastDigits);
      if (patternMatch && patternMatch.confidence > 60) {
        prediction = patternMatch.number >= 5 ? 'B' : 'S';
        confidence = patternMatch.confidence;
        method = `Pattern: ${patternMatch.pattern} → ${patternMatch.number}`;
      }
    }
    
    if (!prediction && this.numberHistory.length >= 5) {
      const returns = [];
      for (let i = 1; i < this.numberHistory.length; i++) {
        returns.push(this.numberHistory[i] - this.numberHistory[i-1]);
      }
      const meanReturn = returns.reduce((a, b) => a + b, 0) / returns.length;
      const predictedNumber = Math.round(this.lastNumber + meanReturn);
      const boundedNumber = Math.min(9, Math.max(0, predictedNumber));
      prediction = boundedNumber >= 5 ? 'B' : 'S';
      confidence = 60;
      method = `Stochastic: last=${this.lastNumber}, mean return=${meanReturn.toFixed(2)} → ${boundedNumber}`;
    }
    
    if (!prediction && this.lastNumber !== null) {
      const russiaMap = { 0: 'B', 1: 'B', 2: 'S', 3: 'S', 4: 'B', 5: 'S', 6: 'B', 7: 'S', 8: 'B', 9: 'S' };
      prediction = russiaMap[this.lastNumber];
      confidence = 45;
      method = `Russia Map: ${this.lastNumber} → ${prediction}`;
    }
    
    if (!prediction) {
      prediction = Math.random() < 0.5 ? 'B' : 'S';
      confidence = 35;
      method = 'Random';
    }
    
    const progress = this.getProgress();
    confidence = Math.min(95, confidence + Math.floor(progress / 10));
    
    return {
      result: prediction,
      confidence: confidence,
      method: method,
      historyCount: this.numberHistory.length,
      requiredHistory: this.requiredHistory,
      progress: progress
    };
  }
}

const getRussiaAIPrediction = async (userId, platform, gameType = "TRX") => {
  try {
    const session = userSessions[userId];
    if (!session) return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };

    if (!userRussiaAIPredictor[userId]) userRussiaAIPredictor[userId] = new RussiaAIPredictor(userId);
    
    const predictor = userRussiaAIPredictor[userId];
    let lastNumber, currentResult;
    
    if (gameType === "TRX") {
      const currentData = await getCurrentTRXData(session, platform, userId);
      if (!currentData.success) return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };
      lastNumber = currentData.number;
      currentResult = currentData.bigSmall;
    } else {
      const history = await getGameHistory(session, platform, gameType, userId);
      if (!history || history.length === 0) return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };
      lastNumber = parseInt(history[0].number.toString(), 10) % 10;
      currentResult = lastNumber >= 5 ? 'B' : 'S';
    }
    
    predictor.addToHistory(lastNumber, currentResult);
    const prediction = predictor.predict(lastNumber);
    
    log('INFO', `🇷🇺 Russia AI: ${gameType} - History ${predictor.getHistoryCount()}/${predictor.requiredHistory} (${predictor.getProgress()}%) → ${prediction.result} [${prediction.confidence}%]`);
    
    return { result: prediction.result, confidence: prediction.confidence, method: prediction.method, historyCount: predictor.getHistoryCount() };
  } catch (error) {
    log('ERROR', `🇷🇺 Russia AI ERROR: ${error.message}`);
    return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };
  }
};

// ============================================
// 🇮🇱 ISRAEL AI - History 30 ပွဲ
// ============================================

let userIsraelAIPredictor = {};

class IsraelAIPredictor extends AIBase {
  constructor(userId) {
    super(userId, 30);
    this.name = '🇮🇱 Israel AI';
  }

  anomalyDetection() {
    if (this.numberHistory.length < 10) return null;
    const mean = this.numberHistory.reduce((a, b) => a + b, 0) / this.numberHistory.length;
    const std = Math.sqrt(this.numberHistory.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / this.numberHistory.length);
    const zScore = Math.abs(this.lastNumber - mean) / std;
    return { zScore, mean, std, isAnomaly: zScore > 2 };
  }

  predict(lastNumber = null) {
    if (this.numberHistory.length === 0) {
      return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 30, method: 'Random - No data', historyCount: 0, progress: 0 };
    }
    
    let prediction = null;
    let confidence = 50;
    let method = 'Random';
    
    const anomaly = this.anomalyDetection();
    if (anomaly && anomaly.isAnomaly && this.hasEnoughHistory()) {
      const opposite = this.lastResult === 'B' ? 'S' : 'B';
      prediction = opposite;
      confidence = 75;
      method = `Anomaly detected (z=${anomaly.zScore.toFixed(1)}) → opposite`;
    }
    
    if (!prediction) {
      const lastDigits = this.numberHistory.slice(-5);
      const patternMatch = this.predictFromPattern(lastDigits);
      if (patternMatch && patternMatch.confidence > 60) {
        prediction = patternMatch.number >= 5 ? 'B' : 'S';
        confidence = patternMatch.confidence;
        method = `Pattern: ${patternMatch.pattern} → ${patternMatch.number}`;
      }
    }
    
    if (!prediction && this.numberHistory.length >= 10) {
      const volatility = [];
      for (let i = 1; i < this.numberHistory.length; i++) {
        volatility.push(Math.abs(this.numberHistory[i] - this.numberHistory[i-1]));
      }
      const avgVolatility = volatility.reduce((a, b) => a + b, 0) / volatility.length;
      
      if (avgVolatility > 3) {
        prediction = Math.random() < 0.5 ? 'B' : 'S';
        confidence = 55;
        method = `High volatility (${avgVolatility.toFixed(1)}) → random`;
      } else {
        const freqAnalysis = this.frequencyAnalysis();
        if (freqAnalysis) {
          prediction = freqAnalysis.number >= 5 ? 'B' : 'S';
          confidence = freqAnalysis.confidence;
          method = `Low volatility → frequency: ${freqAnalysis.number}`;
        }
      }
    }
    
    if (!prediction && this.lastNumber !== null) {
      const israelMap = { 0: 'S', 1: 'B', 2: 'S', 3: 'B', 4: 'S', 5: 'B', 6: 'S', 7: 'B', 8: 'S', 9: 'B' };
      prediction = israelMap[this.lastNumber];
      confidence = 45;
      method = `Israel Map: ${this.lastNumber} → ${prediction}`;
    }
    
    if (!prediction) {
      prediction = Math.random() < 0.5 ? 'B' : 'S';
      confidence = 35;
      method = 'Random';
    }
    
    const progress = this.getProgress();
    confidence = Math.min(95, confidence + Math.floor(progress / 8));
    
    return {
      result: prediction,
      confidence: confidence,
      method: method,
      historyCount: this.numberHistory.length,
      requiredHistory: this.requiredHistory,
      progress: progress
    };
  }
}

const getIsraelAIPrediction = async (userId, platform, gameType = "TRX") => {
  try {
    const session = userSessions[userId];
    if (!session) return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };

    if (!userIsraelAIPredictor[userId]) userIsraelAIPredictor[userId] = new IsraelAIPredictor(userId);
    
    const predictor = userIsraelAIPredictor[userId];
    let lastNumber, currentResult;
    
    if (gameType === "TRX") {
      const currentData = await getCurrentTRXData(session, platform, userId);
      if (!currentData.success) return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };
      lastNumber = currentData.number;
      currentResult = currentData.bigSmall;
    } else {
      const history = await getGameHistory(session, platform, gameType, userId);
      if (!history || history.length === 0) return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };
      lastNumber = parseInt(history[0].number.toString(), 10) % 10;
      currentResult = lastNumber >= 5 ? 'B' : 'S';
    }
    
    predictor.addToHistory(lastNumber, currentResult);
    const prediction = predictor.predict(lastNumber);
    
    log('INFO', `🇮🇱 Israel AI: ${gameType} - History ${predictor.getHistoryCount()}/${predictor.requiredHistory} (${predictor.getProgress()}%) → ${prediction.result} [${prediction.confidence}%]`);
    
    return { result: prediction.result, confidence: prediction.confidence, method: prediction.method, historyCount: predictor.getHistoryCount() };
  } catch (error) {
    log('ERROR', `🇮🇱 Israel AI ERROR: ${error.message}`);
    return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };
  }
};

// ============================================
// 🇨🇳 CHINA AI - History 30 ပွဲ (အသစ်)
// ============================================

let userChinaAIPredictor = {};

class ChinaAIPredictor extends AIBase {
  constructor(userId) {
    super(userId, 30);
    this.name = '🇨🇳 China AI';
    this.yinYangBalance = 0.5;
  }

  updateYinYang() {
    if (this.resultHistory.length === 0) return;
    const yin = this.resultHistory.filter(r => r === 'S').length;
    const yang = this.resultHistory.filter(r => r === 'B').length;
    this.yinYangBalance = yin / (yin + yang);
  }

  quantumSuperposition() {
    if (this.numberHistory.length < 10) return null;
    const freq = Array(10).fill(0);
    this.numberHistory.slice(-20).forEach(n => freq[n]++);
    const total = freq.reduce((a, b) => a + b, 0);
    const probabilities = freq.map(s => s / total);
    const quantumStates = probabilities.map(p => Math.sqrt(p));
    const sumSquares = quantumStates.reduce((a, b) => a + b * b, 0);
    const normalized = quantumStates.map(q => (q * q) / sumSquares);
    let maxIdx = 0;
    for (let i = 1; i < 10; i++) {
      if (normalized[i] > normalized[maxIdx]) maxIdx = i;
    }
    return { number: maxIdx, confidence: Math.round(normalized[maxIdx] * 100) };
  }

  predict(lastNumber = null) {
    if (this.numberHistory.length === 0) {
      return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 30, method: 'Random - No data', historyCount: 0, progress: 0 };
    }
    
    this.updateYinYang();
    
    let prediction = null;
    let confidence = 50;
    let method = 'Random';
    
    const quantum = this.quantumSuperposition();
    if (quantum && this.hasEnoughHistory()) {
      prediction = quantum.number >= 5 ? 'B' : 'S';
      confidence = quantum.confidence;
      method = `Quantum superposition → ${quantum.number}`;
    }
    
    if (!prediction && this.resultHistory.length >= 5) {
      if (this.yinYangBalance > 0.7) {
        prediction = 'B';
        confidence = 70;
        method = `Yin Yang: Balance ${this.yinYangBalance.toFixed(2)} (Yang dominant) → BIG`;
      } else if (this.yinYangBalance < 0.3) {
        prediction = 'S';
        confidence = 70;
        method = `Yin Yang: Balance ${this.yinYangBalance.toFixed(2)} (Yin dominant) → SMALL`;
      }
    }
    
    if (!prediction) {
      const lastDigits = this.numberHistory.slice(-5);
      const patternMatch = this.predictFromPattern(lastDigits);
      if (patternMatch && patternMatch.confidence > 55) {
        prediction = patternMatch.number >= 5 ? 'B' : 'S';
        confidence = patternMatch.confidence;
        method = `Pattern: ${patternMatch.pattern} → ${patternMatch.number}`;
      }
    }
    
    if (!prediction && this.lastNumber !== null) {
      const chinaMap = { 0: 'B', 1: 'S', 2: 'B', 3: 'S', 4: 'B', 5: 'S', 6: 'B', 7: 'S', 8: 'B', 9: 'S' };
      prediction = chinaMap[this.lastNumber];
      confidence = 45;
      method = `China Map: ${this.lastNumber} → ${prediction}`;
    }
    
    if (!prediction) {
      prediction = Math.random() < 0.5 ? 'B' : 'S';
      confidence = 35;
      method = 'Random';
    }
    
    const progress = this.getProgress();
    confidence = Math.min(95, confidence + Math.floor(progress / 8));
    
    return {
      result: prediction,
      confidence: confidence,
      method: method,
      historyCount: this.numberHistory.length,
      requiredHistory: this.requiredHistory,
      progress: progress,
      yinYangBalance: this.yinYangBalance
    };
  }
}

const getChinaAIPrediction = async (userId, platform, gameType = "TRX") => {
  try {
    const session = userSessions[userId];
    if (!session) return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };

    if (!userChinaAIPredictor[userId]) userChinaAIPredictor[userId] = new ChinaAIPredictor(userId);
    
    const predictor = userChinaAIPredictor[userId];
    let lastNumber, currentResult;
    
    if (gameType === "TRX") {
      const currentData = await getCurrentTRXData(session, platform, userId);
      if (!currentData.success) return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };
      lastNumber = currentData.number;
      currentResult = currentData.bigSmall;
    } else {
      const history = await getGameHistory(session, platform, gameType, userId);
      if (!history || history.length === 0) return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };
      lastNumber = parseInt(history[0].number.toString(), 10) % 10;
      currentResult = lastNumber >= 5 ? 'B' : 'S';
    }
    
    predictor.addToHistory(lastNumber, currentResult);
    const prediction = predictor.predict(lastNumber);
    
    log('INFO', `🇨🇳 China AI: ${gameType} - History ${predictor.getHistoryCount()}/${predictor.requiredHistory} (${predictor.getProgress()}%) → ${prediction.result} [${prediction.confidence}%]`);
    
    return { result: prediction.result, confidence: prediction.confidence, method: prediction.method, historyCount: predictor.getHistoryCount() };
  } catch (error) {
    log('ERROR', `🇨🇳 China AI ERROR: ${error.message}`);
    return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };
  }
};
// ============================================
// 🤖 ADAPTIVE AI - History 15 ပွဲ (Self-Learning)
// ============================================

let userAdaptiveAIPredictor = {};

class AdaptiveAIPredictor extends AIBase {
  constructor(userId) {
    super(userId, 15);
    this.name = '🤖 Adaptive AI';
    this.successfulPatterns = {};
    this.failedPatterns = {};
    this.lastPatternUsed = null;
  }

  getBestPattern(lastDigits) {
    if (!lastDigits || lastDigits.length < 2) return null;
    const pattern2 = lastDigits.slice(-2).join('');
    const pattern3 = lastDigits.length >= 3 ? lastDigits.slice(-3).join('') : null;
    let bestPattern = null;
    let bestScore = -1;
    
    if (pattern3 && (this.successfulPatterns[pattern3] || this.failedPatterns[pattern3])) {
      const success = this.successfulPatterns[pattern3] || 0;
      const fail = this.failedPatterns[pattern3] || 0;
      const score = success - fail;
      if (score > bestScore) { bestScore = score; bestPattern = pattern3; }
    }
    
    if (pattern2 && (this.successfulPatterns[pattern2] || this.failedPatterns[pattern2])) {
      const success = this.successfulPatterns[pattern2] || 0;
      const fail = this.failedPatterns[pattern2] || 0;
      const score = success - fail;
      if (score > bestScore) { bestScore = score; bestPattern = pattern2; }
    }
    
    return bestPattern;
  }

  predict(lastNumber = null) {
    if (this.numberHistory.length === 0) {
      return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 30, method: 'Random - No data', historyCount: 0, progress: 0 };
    }
    
    let prediction = null;
    let confidence = 50;
    let method = 'Random';
    let patternUsed = null;
    
    const lastDigits = this.numberHistory.slice(-5);
    const bestPattern = this.getBestPattern(lastDigits);
    
    if (bestPattern) {
      const patternMatch = this.predictFromPattern(lastDigits);
      if (patternMatch && patternMatch.number !== undefined) {
        prediction = patternMatch.number >= 5 ? 'B' : 'S';
        confidence = Math.min(85, 60 + (this.successfulPatterns[bestPattern] || 0) * 5);
        method = `Learned pattern: ${bestPattern} → ${patternMatch.number}`;
        patternUsed = bestPattern;
      }
    }
    
    if (!prediction) {
      const patternMatch = this.predictFromPattern(lastDigits);
      if (patternMatch && patternMatch.confidence > 55) {
        prediction = patternMatch.number >= 5 ? 'B' : 'S';
        confidence = patternMatch.confidence;
        method = `Pattern: ${patternMatch.pattern} → ${patternMatch.number}`;
        patternUsed = patternMatch.pattern;
      }
    }
    
    if (!prediction) {
      const trend = this.trendAnalysis();
      if (trend) {
        prediction = trend.result;
        confidence = trend.confidence;
        method = `Trend: ${this.resultHistory.slice(-3).join('')} → opposite`;
      }
    }
    
    if (!prediction && this.hasEnoughHistory()) {
      const freqAnalysis = this.frequencyAnalysis();
      if (freqAnalysis) {
        prediction = freqAnalysis.number >= 5 ? 'B' : 'S';
        confidence = freqAnalysis.confidence;
        method = `Frequency: ${freqAnalysis.number} appears most often`;
      }
    }
    
    if (!prediction && this.lastNumber !== null) {
      const lastNum = this.lastNumber;
      if (lastNum >= 5) {
        prediction = 'S';
        method = `Last number ${lastNum} (BIG) → opposite SMALL`;
      } else {
        prediction = 'B';
        method = `Last number ${lastNum} (SMALL) → opposite BIG`;
      }
      confidence = 45;
    }
    
    if (!prediction) {
      prediction = Math.random() < 0.5 ? 'B' : 'S';
      confidence = 35;
      method = 'Random';
    }
    
    const progress = this.getProgress();
    confidence = Math.min(95, confidence + Math.floor(progress / 10));
    
    this.lastPatternUsed = patternUsed;
    
    return {
      result: prediction,
      confidence: confidence,
      method: method,
      patternUsed: patternUsed,
      historyCount: this.numberHistory.length,
      requiredHistory: this.requiredHistory,
      progress: progress
    };
  }
}

const getAdaptiveAIPrediction = async (userId, platform, gameType = "TRX") => {
  try {
    const session = userSessions[userId];
    if (!session) return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };

    if (!userAdaptiveAIPredictor[userId]) userAdaptiveAIPredictor[userId] = new AdaptiveAIPredictor(userId);
    
    const predictor = userAdaptiveAIPredictor[userId];
    let lastNumber, currentResult;
    
    if (gameType === "TRX") {
      const currentData = await getCurrentTRXData(session, platform, userId);
      if (!currentData.success) return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };
      lastNumber = currentData.number;
      currentResult = currentData.bigSmall;
    } else {
      const history = await getGameHistory(session, platform, gameType, userId);
      if (!history || history.length === 0) return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };
      lastNumber = parseInt(history[0].number.toString(), 10) % 10;
      currentResult = lastNumber >= 5 ? 'B' : 'S';
    }
    
    predictor.addToHistory(lastNumber, currentResult);
    const prediction = predictor.predict(lastNumber);
    
    log('INFO', `🤖 Adaptive AI: ${gameType} - History ${predictor.getHistoryCount()}/${predictor.requiredHistory} (${predictor.getProgress()}%) → ${prediction.result} [${prediction.confidence}%] (${prediction.method})`);
    
    return {
      result: prediction.result,
      confidence: prediction.confidence,
      method: prediction.method,
      patternUsed: prediction.patternUsed,
      historyCount: predictor.getHistoryCount()
    };

  } catch (error) {
    log('ERROR', `🤖 Adaptive AI ERROR: ${error.message}`);
    return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };
  }
};

const resetChinaAIPredictor = (userId) => {
  if (userChinaAIPredictor && userChinaAIPredictor[userId]) {
    userChinaAIPredictor[userId].reset();
    log('INFO', `🇨🇳 China AI predictor reset for user ${userId}`);
  }
};  // ← ဒီမှာ function ပိတ်

class WingoTRXLivePredictor {
  constructor() {
    this.last_results = [];
    this.pattern_history = [];
    this.api_data = [];
    this.rule_history = [];
  }

  // API response ထဲက rule code ကိုထုတ်ယူခြင်း
  extractRuleCode(apiResponse) {
    try {
      if (typeof apiResponse === 'string') {
        const parts = apiResponse.trim().split(/\s+/);
        if (parts.length >= 2) {
          return parts[1]; // E1A56 ကိုယူခြင်း
        }
      }
      return null;
    } catch (error) {
      log('ERROR', `❌ extractRuleCode error: ${error.message}`);
      return null;
    }
  }

  // API response ထဲက result (Big/Small) ကိုထုတ်ယူခြင်း
  extractResult(apiResponse) {
    try {
      if (typeof apiResponse === 'string') {
        const parts = apiResponse.trim().split(/\s+/);
        if (parts.length >= 4) {
          const result = parts[3]; // Small or Big
          return result.toLowerCase() === 'small' ? 'S' : 
                 result.toLowerCase() === 'big' ? 'B' : null;
        }
      }
      return null;
    } catch (error) {
      log('ERROR', `❌ extractResult error: ${error.message}`);
      return null;
    }
  }

  // Rule code (E1A56) ကိုခွဲခြမ်းစိတ်ဖြာပြီး pattern ရှာဖွေခြင်း
  analyzeRulePattern(ruleCode) {
    if (!ruleCode) return null;
    
    const patternData = {
      firstChar: ruleCode[0] || '',
      lastChar: ruleCode[ruleCode.length - 1] || '',
      numbers: [],
      letters: [],
      sumValue: 0
    };
    
    for (let i = 0; i < ruleCode.length; i++) {
      const char = ruleCode[i];
      if (char >= '0' && char <= '9') {
        const num = parseInt(char, 10);
        patternData.numbers.push(num);
        patternData.sumValue += num;
      } else if (char.match(/[A-Za-z]/)) {
        // A=1, B=2, ... Z=26
        const letterValue = char.toUpperCase().charCodeAt(0) - 'A'.charCodeAt(0) + 1;
        patternData.letters.push(letterValue);
        patternData.sumValue += letterValue;
      }
    }
    
    return patternData;
  }

  // သမိုင်းထဲက အလားတူ pattern များကိုရှာဖွေခြင်း
  findSimilarPatterns(currentRule, historyData) {
    const similarResults = [];
    
    for (const history of historyData) {
      if (history.ruleCode === currentRule && history.result) {
        similarResults.push(history.result);
      }
    }
    
    return similarResults;
  }

  // နောက်ဆုံးထွက်စဉ်ကိုကြည့်ပြီး ခန့်မှန်းခြင်း
  predictFromLastSequence(lastSequence) {
    if (!lastSequence || lastSequence.length < 3) {
      return { prediction: null, reason: "Data လုံလုံလောက်လောက်မရှိသေးပါ" };
    }
    
    // Pattern အမျိုးအစားများကိုရှာဖွေခြင်း
    const last3 = lastSequence.slice(-3);
    const last5 = lastSequence.length >= 5 ? lastSequence.slice(-5) : lastSequence;
    
    // 1. Alternating pattern (B,S,B,S)
    if (last3.length >= 3) {
      if (last3[0] !== last3[1] && last3[1] !== last3[2]) {
        if (last3[0] === last3[2]) { // B,S,B or S,B,S
          const prediction = last3[last3.length - 1] === 'B' ? 'S' : 'B';
          return { prediction, reason: "Alternating pattern တွေ့ရှိ" };
        }
      }
    }
    
    // 2. Consecutive pattern (BBB, SSS)
    if (last3.length >= 3) {
      if (last3.every(x => x === 'B')) {
        return { prediction: 'S', reason: "BBB ပြီးနောက် S ထွက်နိုင်ခြေများ" };
      } else if (last3.every(x => x === 'S')) {
        return { prediction: 'B', reason: "SSS ပြီးနောက် B ထွက်နိုင်ခြေများ" };
      }
    }
    
    // 3. Double pattern (BB, SS)
    if (last3.length >= 2) {
      if (last3[last3.length - 2] === last3[last3.length - 1]) { // နောက်ဆုံး ၂လုံးတူ
        const prediction = last3[last3.length - 1] === 'B' ? 'S' : 'B';
        return { prediction, reason: `Double ${last3[last3.length - 1]} တွေ့ရှိ` };
      }
    }
    
    // 4. Fibonacci pattern လိုမျိုး ရေတွက်ခြင်း
    const bCount = last5.filter(x => x === 'B').length;
    const sCount = last5.filter(x => x === 'S').length;
    
    if (bCount > sCount * 1.5) {
      return { prediction: 'S', reason: `B များနေ (B:${bCount}, S:${sCount})` };
    } else if (sCount > bCount * 1.5) {
      return { prediction: 'B', reason: `S များနေ (S:${sCount}, B:${bCount})` };
    }
    
    // 5. Default - နောက်ဆုံးရလဒ်နဲ့ဆန့်ကျင်ဘက်
    if (lastSequence.length > 0) {
      const prediction = lastSequence[lastSequence.length - 1] === 'B' ? 'S' : 'B';
      return { prediction, reason: "Default prediction - နောက်ဆုံးနဲ့ဆန့်ကျင်ဘက်" };
    }
    
    return { prediction: null, reason: "ခန့်မှန်းလို့မရပါ" };
  }

  // Rule code အလိုက် trend ကိုခွဲခြမ်းစိတ်ဖြာခြင်း
  analyzeRuleTrend(ruleCode, lastResultsWithRules) {
    if (!ruleCode) return { prediction: null, reason: "Rule code မရှိပါ" };
    
    const ruleResults = [];
    for (const item of lastResultsWithRules) {
      if (item.ruleCode === ruleCode && item.result) {
        ruleResults.push(item.result);
      }
    }
    
    if (ruleResults.length >= 3) {
      const last3 = ruleResults.slice(-3);
      if (last3.every(r => r === 'B')) {
        return { prediction: 'S', reason: `Rule ${ruleCode} အတွက် 3B ပြီးနောက် S` };
      } else if (last3.every(r => r === 'S')) {
        return { prediction: 'B', reason: `Rule ${ruleCode} အတွက် 3S ပြီးနောက် B` };
      }
    }
    
    return { prediction: null, reason: "Rule trend မတွေ့ရှိပါ" };
  }

  // Live API response ကိုလက်ခံပြီး ခန့်မှန်းချက်ပေးခြင်း
  livePrediction(apiResponse, history = []) {
    try {
      // API ထဲက rule code နဲ့ result ကိုထုတ်ယူခြင်း
      const currentRule = this.extractRuleCode(apiResponse);
      const currentResult = this.extractResult(apiResponse);
      
      if (currentResult) {
        // Result ကို history ထဲထည့်ခြင်း
        this.last_results.push(currentResult);
        this.api_data.push({
          ruleCode: currentRule,
          result: currentResult,
          timestamp: new Date().toLocaleTimeString()
        });
        
        // Rule history ကိုလည်းသိမ်း
        if (currentRule) {
          this.rule_history.push({
            ruleCode: currentRule,
            result: currentResult,
            timestamp: new Date().toLocaleTimeString()
          });
        }
      }
      
      // ခန့်မှန်းချက်များပြုလုပ်ခြင်း
      const predictions = [];
      const confidenceScores = [];
      let reasons = [];
      
      // 1. Sequence based prediction
      const seqResult = this.predictFromLastSequence(this.last_results);
      if (seqResult.prediction) {
        predictions.push(seqResult.prediction);
        confidenceScores.push(0.7);
        reasons.push(seqResult.reason);
      }
      
      // 2. Rule based prediction
      if (currentRule) {
        const ruleResult = this.analyzeRuleTrend(currentRule, this.rule_history);
        if (ruleResult.prediction) {
          predictions.push(ruleResult.prediction);
          confidenceScores.push(0.8);
          reasons.push(ruleResult.reason);
        }
      }
      
      // 3. Pattern analysis
      if (this.last_results.length >= 5) {
        const pattern = this.last_results.slice(-5);
        if (pattern.filter(x => x === 'B').length > pattern.filter(x => x === 'S').length) {
          predictions.push('S');
          confidenceScores.push(0.6);
          reasons.push('Pattern analysis: B များနေ');
        } else {
          predictions.push('B');
          confidenceScores.push(0.6);
          reasons.push('Pattern analysis: S များနေ');
        }
      }
      
      // 4. Rule code pattern analysis
      if (currentRule) {
        const rulePattern = this.analyzeRulePattern(currentRule);
        if (rulePattern) {
          // Rule code sum value ကိုသုံးပြီး ခန့်မှန်း
          if (rulePattern.sumValue % 2 === 0) {
            predictions.push('B');
            confidenceScores.push(0.65);
            reasons.push(`Rule code sum: ${rulePattern.sumValue} (even → B)`);
          } else {
            predictions.push('S');
            confidenceScores.push(0.65);
            reasons.push(`Rule code sum: ${rulePattern.sumValue} (odd → S)`);
          }
        }
      }
      
      // Final prediction
      if (predictions.length > 0) {
        // အများဆုံးထွက်တဲ့ prediction ကိုယူခြင်း
        const counts = {};
        predictions.forEach(p => {
          counts[p] = (counts[p] || 0) + 1;
        });
        
        let finalPred = 'B';
        let maxCount = 0;
        for (const [pred, count] of Object.entries(counts)) {
          if (count > maxCount) {
            maxCount = count;
            finalPred = pred;
          }
        }
        
        const avgConfidence = confidenceScores.reduce((a, b) => a + b, 0) / confidenceScores.length;
        
        // ထူးခြားတဲ့ reason ကိုရွေး
        const uniqueReasons = [...new Set(reasons)];
        
        return {
          currentRule: currentRule,
          currentResult: currentResult,
          prediction: finalPred,
          confidence: Math.round(avgConfidence * 100),
          last5Results: this.last_results.length >= 5 ? this.last_results.slice(-5) : this.last_results,
          totalHistory: this.last_results.length,
          timestamp: new Date().toLocaleString(),
          predictionText: finalPred === 'B' ? 'အပြာ (BIG)' : 'အနီ (SMALL)',
          reasons: uniqueReasons.slice(0, 3),
          rulePattern: currentRule ? this.analyzeRulePattern(currentRule) : null
        };
      } else {
        return {
          currentRule: currentRule,
          currentResult: currentResult,
          prediction: null,
          message: 'ခန့်မှန်းရန် data မလုံလောက်သေးပါ',
          lastResults: this.last_results,
          timestamp: new Date().toLocaleString()
        };
      }
    } catch (error) {
      log('ERROR', `❌ APICODE livePrediction error: ${error.message}`);
      return {
        prediction: Math.random() < 0.5 ? 'B' : 'S',
        confidence: 50,
        error: error.message
      };
    }
  }

  // Manual prediction function
  manualPrediction(ruleCode, lastResults) {
    this.last_results = lastResults || [];
    
    // API response format အတိုင်းပြုလုပ်ခြင်း
    const apiResponse = `1000344332   ${ruleCode}   3   Unknown`;
    
    return this.livePrediction(apiResponse);
  }

  // Reset predictor data
  reset() {
    this.last_results = [];
    this.pattern_history = [];
    this.api_data = [];
    this.rule_history = [];
  }
}
// Store predictors per user
let userAPICodePredictor = {};

// Helper function to generate rule code from issue number
const generateRuleCodeFromIssue = (issueNumber, lastNumber) => {
  // Generate a rule code like E1A56 based on issue number
  const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 
                   'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'];
  
  // Use issue number to generate consistent rule code
  let hash = 0;
  if (issueNumber && issueNumber !== 'N/A') {
    for (let i = 0; i < issueNumber.length; i++) {
      hash = ((hash << 5) - hash) + issueNumber.charCodeAt(i);
      hash |= 0; // Convert to 32-bit integer
    }
  } else {
    hash = Math.floor(Math.random() * 10000);
  }
  
  const absHash = Math.abs(hash);
  
  const letter1 = letters[absHash % 26];
  const num1 = (absHash % 9) + 1;
  const letter2 = letters[(absHash + 7) % 26];
  const num2 = lastNumber !== undefined ? lastNumber : (absHash % 10);
  const num3 = (absHash + 3) % 10;
  
  return `${letter1}${num1}${letter2}${num2}${num3}`;
};

// Reset APICODE predictor for a user
const resetAPICodePredictor = (userId) => {
  if (userAPICodePredictor && userAPICodePredictor[userId]) {
    userAPICodePredictor[userId].reset();
    log('INFO', `🤖 APICODE predictor reset for user ${userId}`);
  }
};

// Helper function to get confidence stars
const getConfidenceStars = (confidence) => {
  if (confidence >= 80) return '🌟🌟🌟🌟🌟';
  if (confidence >= 70) return '🌟🌟🌟🌟';
  if (confidence >= 60) return '🌟🌟🌟';
  if (confidence >= 50) return '🌟🌟';
  return '🌟';
};

// ============================================
// 🤖 APICODE STRATEGY - RULE CODE BASED PREDICTION (TRX)
// ============================================

const getAPICodePrediction = async (userId, platform, gameType = "TRX") => {
  try {
    const session = userSessions[userId];
    if (!session) {
      log('ERROR', `🤖 APICODE: ❌ Session မရှိပါ user ${userId}`);
      return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };
    }

    // Create predictor instance for this user
    if (!userAPICodePredictor) {
      userAPICodePredictor = {};
    }
    
    if (!userAPICodePredictor[userId]) {
      userAPICodePredictor[userId] = new WingoTRXLivePredictor();
    }
    
    const predictor = userAPICodePredictor[userId];
    
    // TRX အတွက် လက်ရှိဂဏန်းနဲ့ rule code ကိုယူမယ်
    const currentData = await getCurrentTRXData(session, platform, userId);
    
    if (!currentData.success) {
      log('INFO', `🤖 APICODE: ⏭️ ${gameType} - လက်ရှိဂဏန်းမရှိသေး`);
      return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };
    }

    // Simulate API response
    const simulatedAPIResponse = `1000344332   ${currentData.ruleCode}   ${currentData.number}   ${currentData.bigSmall === 'B' ? 'Big' : 'Small'}`;
    
    // Get prediction
    const predictionResult = predictor.livePrediction(simulatedAPIResponse);
    
    if (!predictionResult || !predictionResult.prediction) {
      log('INFO', `🤖 APICODE: ⏭️ ${gameType} - No prediction possible, using random`);
      return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };
    }
    
    const resultText = predictionResult.prediction === 'B' ? 'BIG' : 'SMALL';
    
    log('INFO', `🤖 APICODE: ✅ ${gameType} - Rule:${currentData.ruleCode}, Last:${currentData.bigSmall}(${currentData.number}) → Next:${predictionResult.prediction} (${resultText}) [${predictionResult.confidence}%]`);
    
    return {
      result: predictionResult.prediction,
      confidence: predictionResult.confidence || 50,
      ruleCode: currentData.ruleCode,
      lastNumber: currentData.number,
      lastBigSmall: currentData.bigSmall,
      reasons: predictionResult.reasons
    };

  } catch (error) {
    log('ERROR', `🤖 APICODE ERROR: ${error.message}`);
    return { result: Math.random() < 0.5 ? 'B' : 'S', confidence: 50 };
  }
};

// ============================================
// 🔑 KEY SYSTEM FUNCTIONS (အသစ်ထည့်ရန်)
// ============================================

const KEY_SYSTEM_FILE = 'key_system.json';
const KEY_MAP_FILE = 'key_map.json';
const USER_KEY_FILE = 'user_keys.json';
let keyMode = 'CLOSE'; // Default: CLOSE
let generatedKeys = [];
let userKeys = {};

// Load key mode
const loadKeyMode = async () => {
  try {
    const data = await fs.readFile(KEY_SYSTEM_FILE, 'utf8');
    const parsed = JSON.parse(data);
    keyMode = parsed.mode || 'CLOSE';
    log('INFO', `🔑 Key Mode Loaded: ${keyMode}`);
  } catch (error) {
    if (error.code === 'ENOENT') {
      log('WARNING', `${KEY_SYSTEM_FILE} not found. Starting with CLOSE mode`);
      keyMode = 'CLOSE';
      await saveKeyMode('CLOSE');
    } else {
      log('ERROR', `🧨 ERROR loading key mode: ${error.message}`);
      keyMode = 'CLOSE';
    }
  }
};

// Save key mode
const saveKeyMode = async (mode) => {
  try {
    keyMode = mode;
    await fs.writeFile(
      KEY_SYSTEM_FILE,
      JSON.stringify({ mode: keyMode }, null, 2)
    );
    log('INFO', `💾 Key Mode Saved: ${keyMode}`);
  } catch (error) {
    log('ERROR', `🧨 ERROR saving key mode: ${error.message}`);
  }
};

// Load key map
const loadKeyMap = async () => {
  try {
    const data = await fs.readFile(KEY_MAP_FILE, 'utf8');
    const parsed = JSON.parse(data);
    generatedKeys = parsed.keys || [];
    log('INFO', `🗺️ Loaded ${generatedKeys.length} keys from key map`);
  } catch (error) {
    if (error.code === 'ENOENT') {
      log('WARNING', `${KEY_MAP_FILE} not found. Starting fresh`);
      generatedKeys = [];
    } else {
      log('ERROR', `🧨 ERROR loading key map: ${error.message}`);
      generatedKeys = [];
    }
  }
};

// Save key map
const saveKeyMap = async () => {
  try {
    await fs.writeFile(
      KEY_MAP_FILE,
      JSON.stringify({ keys: generatedKeys }, null, 2)
    );
    log('INFO', `💾 Saved ${generatedKeys.length} keys to key map`);
  } catch (error) {
    log('ERROR', `🧨 ERROR saving key map: ${error.message}`);
  }
};

// Load user keys
const loadUserKeys = async () => {
  try {
    const data = await fs.readFile(USER_KEY_FILE, 'utf8');
    const parsed = JSON.parse(data);
    userKeys = parsed.users || {};
    log('INFO', `👥 Loaded ${Object.keys(userKeys).length} active key users`);
  } catch (error) {
    if (error.code === 'ENOENT') {
      log('WARNING', `${USER_KEY_FILE} not found. Starting fresh`);
      userKeys = {};
    } else {
      log('ERROR', `🧨 ERROR loading user keys: ${error.message}`);
      userKeys = {};
    }
  }
};

// Save user keys
const saveUserKeys = async () => {
  try {
    await fs.writeFile(
      USER_KEY_FILE,
      JSON.stringify({ users: userKeys }, null, 2)
    );
    log('INFO', `💾 Saved ${Object.keys(userKeys).length} active key users`);
  } catch (error) {
    log('ERROR', `🧨 ERROR saving user keys: ${error.message}`);
  }
};

// ============================================
// 🔑 KEY SYSTEM SETTINGS (UPDATED - 1 hour to 999 days)
// ============================================

// Key သက်တမ်း သတ်မှတ်ချက်များ (စက္ကန့်ဖြင့်)
const SECONDS_IN_HOUR = 60 * 60;
const SECONDS_IN_DAY = 24 * 60 * 60;

// Key စျေးနှုန်းများ (အခြေခံအနေနဲ့ 1 day = 800 Ks)
const BASE_PRICE_PER_DAY = 800;

// Key ထုတ်လုပ်ရန် (duration ကို ရက်အရေအတွက်အနေနဲ့လက်ခံမယ်)
const generateKey = () => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let key = '';
  for (let i = 0; i < 10; i++) {
    key += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return key;
};

// Key သက်တမ်းကို စက္ကန့်ပြောင်းရန်
const convertToSeconds = (value, unit) => {
  switch(unit) {
    case 'hour':
    case 'hours':
      return value * SECONDS_IN_HOUR;
    case 'day':
    case 'days':
    default:
      return value * SECONDS_IN_DAY;
  }
};

// Admin က Key အသစ်ထုတ်ရန် (duration text ကိုလက်ခံမယ်)
const createNewKey = async (durationText) => {
  // durationText format: "1hour", "3days", "15days", "999days" စသည်ဖြင့်
  const match = durationText.match(/^(\d+)\s*(hour|hours|day|days)$/i);
  
  if (!match) {
    throw new Error('Invalid duration format. Use: 1hour, 3days, 15days, 999days');
  }
  
  const value = parseInt(match[1]);
  const unit = match[2].toLowerCase();
  
  // Validate range
  let maxValue, unitName;
  if (unit.startsWith('hour')) {
    maxValue = 24; // Max 24 hours
    unitName = 'hour';
    if (value < 1 || value > 24) {
      throw new Error('Hours must be between 1 and 24');
    }
  } else {
    maxValue = 999; // Max 999 days
    unitName = 'day';
    if (value < 1 || value > 999) {
      throw new Error('Days must be between 1 and 999');
    }
  }
  
  const newKey = generateKey();
  const now = Math.floor(Date.now() / 1000);
  const durationSeconds = convertToSeconds(value, unit);
  
  const keyObject = {
    key: newKey,
    duration: durationText,
    durationSeconds: durationSeconds,
    value: value,
    unit: unitName,
    createdAt: now,
    expiresAt: now + durationSeconds,
    used: false,
    usedBy: null,
    usedAt: null,
    username: null
  };
  
  generatedKeys.push(keyObject);
  await saveKeyMap();
  
  return keyObject;
};

// Admin က Key ဖျက်ရန်
const deleteKey = async (keyValue) => {
  const index = generatedKeys.findIndex(k => k.key === keyValue);
  if (index === -1) {
    return { success: false, message: 'Key not found' };
  }
  
  // Key သုံးပြီးသားလားစစ်
  if (generatedKeys[index].used) {
    return { success: false, message: 'Cannot delete used key' };
  }
  
  generatedKeys.splice(index, 1);
  await saveKeyMap();
  
  return { success: true, message: 'Key deleted successfully' };
};

// User က Key ကိုစစ်ဆေးရန်
const validateUserKey = async (userId, key) => {
  const now = Math.floor(Date.now() / 1000);
  
  // Key ရှိလားစစ်
  const keyIndex = generatedKeys.findIndex(k => k.key === key);
  
  if (keyIndex === -1) {
    return { valid: false, message: '🗿 မင်း Key မှားနေတယ် 🤌\n\n🔐 Please check your key and try again.' };
  }
  
  const keyData = generatedKeys[keyIndex];
  
  if (keyData.used) {
    return { valid: false, message: '🗿 ဒီ Key ကို သုံးပြီးသွားပြီ 🤌\n\n🔐 This key has already been used.' };
  }
  if (keyData.expiresAt < now) {
    return { valid: false, message: '🗿 ဒီ Key က သက်တမ်းကုန်သွားပြီ 🤌\n\n🔐 This key has expired.' };
  }
  if (userKeys[userId]) {
    const userKeyData = userKeys[userId];
    if (userKeyData.expiresAt > now) {
      return { valid: false, message: '🗿 မင်းမှာ Key ရှိပြီးသား 🤌\n\n🔐 You already have an active key.' };
    }
  }
  
  return { valid: true, keyData, keyIndex };
};

// User အတွက် Key ကိုအသုံးပြုရန်
const activateUserKey = async (userId, username, keyData, keyIndex) => {
  const now = Math.floor(Date.now() / 1000);
  
  // Key ကို used အဖြစ်မှတ် (1 key 1 user အတွက်)
  generatedKeys[keyIndex].used = true;
  generatedKeys[keyIndex].usedBy = userId;
  generatedKeys[keyIndex].usedAt = now;
  generatedKeys[keyIndex].username = username;
  
  // User key သိမ်း
  userKeys[userId] = {
    key: keyData.key,
    activatedAt: now,
    expiresAt: keyData.expiresAt,
    duration: keyData.duration,
    durationSeconds: keyData.durationSeconds,
    value: keyData.value,
    unit: keyData.unit,
    username: username
  };
  
  await saveKeyMap();
  await saveUserKeys();
  
  return userKeys[userId];
};

// User က Key ရှိလားစစ်ဆေးရန်
const checkUserHasValidKey = (userId) => {
  const now = Math.floor(Date.now() / 1000);
  
  if (!userKeys[userId]) {
    return false;
  }
  
  const userKey = userKeys[userId];
  return userKey.expiresAt > now;
};

// User ရဲ့ Key သက်တမ်းရယူရန်
const getUserKeyExpiryText = (userId) => {
  if (!userKeys[userId]) {
    return null;
  }
  
  const now = Math.floor(Date.now() / 1000);
  const userKey = userKeys[userId];
  
  if (userKey.expiresAt < now) {
    return null;
  }
  
  const remainingSeconds = userKey.expiresAt - now;
  
  if (userKey.unit === 'hour') {
    const remainingHours = Math.ceil(remainingSeconds / SECONDS_IN_HOUR);
    return `${remainingHours} hour(s)`;
  } else {
    const remainingDays = Math.ceil(remainingSeconds / SECONDS_IN_DAY);
    return `${remainingDays} day(s)`;
  }
};

const WIN_LOSE_CHECK_INTERVAL = 2;
const MAX_RESULT_WAIT_TIME = 60;

// ⚡ BALANCE CHECK SETTINGS - IMPROVED
const MAX_BALANCE_RETRIES = 10;
const BALANCE_RETRY_DELAY = 5;
const BALANCE_API_TIMEOUT = 20000;
const BET_API_TIMEOUT = 29000;
const MAX_BET_RETRIES = 5;
const BET_RETRY_DELAY = 5;
const MAX_CONSECUTIVE_ERRORS = 10;
const MESSAGE_RATE_LIMIT_SECONDS = 10;
const MAX_TELEGRAM_RETRIES = 3;
const TELEGRAM_RETRY_DELAY = 1000;

// ⚡ FAST MODE SETTINGS - IMPROVED
const FAST_MODE = true;
const QUICK_BALANCE_CHECK = true;
const SKIP_TELEGRAM_CONFIRMATION = false;

// ============================================
// VIRTUAL MODE FUNCTIONS
// ============================================

// Virtual Balance ရယူရန်
const getVirtualBalance = (userId) => {
  return (userVirtualBalance && userVirtualBalance[userId]) ? userVirtualBalance[userId] : 0;
};

// Virtual Balance သတ်မှတ်ရန်
const setVirtualBalance = (userId, amount) => {
  if (amount < 1000) {
    return { success: false, message: "အနည်းဆုံး 1000 Ks ထည့်ရပါမယ်" };
  }
  
  userVirtualBalance[userId] = amount;
  userVirtualMode[userId] = true;
  
  log('INFO', `🎮 Virtual Mode activated for user ${userId} with balance ${amount} Ks`);
  
  return { 
  success: true, 
  message: `🖥️━━━━━━━━━━━━━━━━━━━━━━🖥️
     VIRTUAL MODE ACTIVATED
🖥️━━━━━━━━━━━━━━━━━━━━━━🖥️

💰 Virtual Balance: ${amount.toFixed(2)} Ks
🎮 You can now practice with virtual money

🖥️━━━━━━━━━━━━━━━━━━━━━━🖥️` 
};
};

// Virtual Balance ထည့်ရန်
const addVirtualBalance = (userId, amount) => {
  if (!userVirtualBalance) userVirtualBalance = {};
  if (!userVirtualBalance[userId]) userVirtualBalance[userId] = 0;
  userVirtualBalance[userId] += amount;
  return userVirtualBalance[userId];
};

// Virtual Balance နုတ်ရန်
const subtractVirtualBalance = (userId, amount) => {
  if (!userVirtualBalance || !userVirtualBalance[userId]) return false;
  if (userVirtualBalance[userId] < amount) return false;
  userVirtualBalance[userId] -= amount;
  return true;
};

// Virtual Mode ပိတ်ရန်
const deactivateVirtualMode = (userId) => {
  if (userVirtualMode) delete userVirtualMode[userId];
  if (userVirtualBalance) delete userVirtualBalance[userId];
  log('INFO', `🎮 Virtual Mode deactivated for user ${userId}`);
};

// Virtual Mode ဖြစ်မဖြစ်စစ်ရန်
const isVirtualMode = (userId) => {
  return userVirtualMode && userVirtualMode[userId] === true;
};

// ⚡ Game type အလိုက် မတူတဲ့ delay
const GAME_DELAYS = {
  'TRX': 3000,        // TRX က 3 စက္ကန့်
  'WINGO30S': 2000,   // 2 စက္ကန့် (ပွဲပြီးတာနဲ့ ချက်ချင်းစစ်)
  'WINGO1MIN': 3000,  // 3 စက္ကန့်
  'WINGO3MIN': 5000,  // 5 စက္ကန့်
  'WINGO5MIN': 7000   // 7 စက္ကန့်
};

// ============================================
// ✅ UPDATED: PLATFORM_CONFIGS with multiple endpoints
// ============================================
const PLATFORM_CONFIGS = {
  '777BIGWIN': {
    BASE_URL: "https://api.bigwinqaz.com/api/webapi/", // Default
    ALLOWED_USERS_FILE: 'users_777bigwin.json',
    USER_SET_KEY: 'allowed777bigwinIds',
    GAME_NAME: "777 BIGWIN",
    LOGIN_PREFIX: "95"
  },
  'CKLOTTERY': {
    BASE_URL: "https://ckygjf6r.com/api/webapi/", // Default
    ALLOWED_USERS_FILE: 'users_cklottery.json',
    USER_SET_KEY: 'allowedcklotteryIds',
    GAME_NAME: "CK LOTTERY",
    LOGIN_PREFIX: ""
  },
  '6LOTTERY': {
    BASE_URL: "https://6lotteryapi.com/api/webapi/", // Default
    ALLOWED_USERS_FILE: 'users_6lottery.json',
    USER_SET_KEY: 'allowed6lotteryIds',
    GAME_NAME: "6 LOTTERY",
    LOGIN_PREFIX: "95"
  }
};
// ============================================
// 🖼️ PLATFORM BACKGROUND IMAGES
// ============================================
const PLATFORM_BG_IMAGES = {
  '777BIGWIN': 'https://repgyetdcodkynrbxocg.supabase.co/storage/v1/object/public/images/telegram-1774331270201-4c0ce7c8.jpg',
  'CKLOTTERY': 'https://repgyetdcodkynrbxocg.supabase.co/storage/v1/object/public/images/telegram-1774331667172-eaa3a45a.jpg',
  '6LOTTERY': 'https://repgyetdcodkynrbxocg.supabase.co/storage/v1/object/public/images/telegram-1774331696517-c6a665ce.jpg'
};

// System Mode - FREE or PREMIUM
const SYSTEM_MODE_FILE = 'system_mode.json';
let SYSTEM_MODE = 'FREE';

// User Management
const BANNED_USERS_FILE = 'banned_users.json';
let bannedUsers = new Set();

// Time Settings Storage (Updated to TIME START system)
const TIME_START_FILE = 'time_start_settings.json';
let userTimeStarts = {};

// Channel Configuration
const CHANNEL_CONFIG_FILE = 'channel_config.json';
let requiredChannels = [
  { id: "@Evildemonjabo", name: "EVil Demon နေ့စဥ်၀င်ငွေရှာမယ်။။💵" },
  { id: "@EvilDemoon", name: "Evil Demon. CHAT, GP" }
];

// Load system mode
const loadSystemMode = async () => {
  try {
    const data = await fs.readFile(SYSTEM_MODE_FILE, 'utf8');
    const parsed = JSON.parse(data);
    SYSTEM_MODE = parsed.mode || 'FREE';
    log('INFO', `📊 System Mode Loaded: ${SYSTEM_MODE} MODE`);
  } catch (error) {
    if (error.code === 'ENOENT') {
      log('WARNING', `${SYSTEM_MODE_FILE} not found. Starting in FREE MODE`);
      SYSTEM_MODE = 'FREE';
      await saveSystemMode('FREE');
    } else {
      log('ERROR', `🧨 ERROR loading system mode: ${error.message}`);
      SYSTEM_MODE = 'FREE';
    }
  }
};

// Save system mode
const saveSystemMode = async (mode) => {
  try {
    SYSTEM_MODE = mode;
    await fs.writeFile(
      SYSTEM_MODE_FILE,
      JSON.stringify({ mode: SYSTEM_MODE }, null, 2)
    );
    log('INFO', `💾 System Mode Saved: ${SYSTEM_MODE} MODE`);
  } catch (error) {
    log('ERROR', `🧨 ERROR saving system mode: ${error.message}`);
  }
};

// Load banned users
const loadBannedUsers = async () => {
  try {
    const data = await fs.readFile(BANNED_USERS_FILE, 'utf8');
    const parsed = JSON.parse(data);
    bannedUsers = new Set(parsed.banned_ids || []);
    log('INFO', `📂 Loaded ${bannedUsers.size} banned users`);
  } catch (error) {
    if (error.code === 'ENOENT') {
      log('WARNING', `${BANNED_USERS_FILE} not found. Starting fresh`);
      bannedUsers = new Set();
      await saveBannedUsers();
    } else {
      log('ERROR', `🧨 ERROR loading ${BANNED_USERS_FILE}: ${error.message}`);
      bannedUsers = new Set();
    }
  }
};

// Save banned users
const saveBannedUsers = async () => {
  try {
    await fs.writeFile(
      BANNED_USERS_FILE,
      JSON.stringify({ banned_ids: Array.from(bannedUsers) }, null, 2)
    );
    log('INFO', `💾 Saved ${bannedUsers.size} banned users`);
  } catch (error) {
    log('ERROR', `🧨 ERROR saving banned users: ${error.message}`);
  }
};

// Load time start settings
const loadTimeStartSettings = async () => {
  try {
    const data = await fs.readFile(TIME_START_FILE, 'utf8');
    const parsed = JSON.parse(data);
    for (const [userId, starts] of Object.entries(parsed)) {
      userTimeStarts[userId] = starts;
    }
    log('INFO', `📂 Loaded time start settings for ${Object.keys(userTimeStarts).length} users`);
  } catch (error) {
    if (error.code === 'ENOENT') {
      log('WARNING', `${TIME_START_FILE} not found. Starting fresh`);
      await saveTimeStartSettings();
    } else {
      log('ERROR', `🧨 ERROR loading time start settings: ${error.message}`);
    }
  }
};

// Save time start settings
const saveTimeStartSettings = async () => {
  try {
    await fs.writeFile(
      TIME_START_FILE,
      JSON.stringify(userTimeStarts, null, 2)
    );
    log('INFO', `💾 Saved time start settings for ${Object.keys(userTimeStarts).length} users`);
  } catch (error) {
    log('ERROR', `🧨 ERROR saving time start settings: ${error.message}`);
  }
};

// Load channel config
const loadChannelConfig = async () => {
  try {
    const data = await fs.readFile(CHANNEL_CONFIG_FILE, 'utf8');
    const parsed = JSON.parse(data);
    requiredChannels = parsed.channels || requiredChannels;
    log('INFO', `📢 Loaded ${requiredChannels.length} required channels from config`);
  } catch (error) {
    if (error.code === 'ENOENT') {
      log('WARNING', `${CHANNEL_CONFIG_FILE} not found. Using default channels`);
      await saveChannelConfig();
    } else {
      log('ERROR', `🧨 ERROR loading channel config: ${error.message}`);
    }
  }
};

// Save channel config
const saveChannelConfig = async () => {
  try {
    await fs.writeFile(
      CHANNEL_CONFIG_FILE,
      JSON.stringify({ channels: requiredChannels }, null, 2)
    );
    log('INFO', `💾 Saved ${requiredChannels.length} channels to config`);
  } catch (error) {
    log('ERROR', `🧨 ERROR saving channel config: ${error.message}`);
  }
};


// Ban user
const banUser = async (userId, username = '') => {
  bannedUsers.add(userId);
  await saveBannedUsers();
  
  if (userSettings[userId] && userSettings[userId].running) {
    userSettings[userId].running = false;
    if (userSettings[userId] && userSettings[userId].task) {
      if (userSettings[userId].task && typeof userSettings[userId].task === 'object' && userSettings[userId].task.cancel && typeof userSettings[userId].task.cancel === 'function') {
        userSettings[userId].task.cancel();
      }
      userSettings[userId].task = null;
    }
  }
  
  // Key ရှိရင်လည်း ဖျက်မယ်
  if (userKeys[userId]) {
    delete userKeys[userId];
    await saveUserKeys();
  }
  
  log('INFO', `🚫 User ${userId} (${username}) has been banned`);
};

// Unban user
const unbanUser = async (userId) => {
  bannedUsers.delete(userId);
  await saveBannedUsers();
  log('INFO', `🎄 User ${userId} has been unbanned`);
};

// Check if user is banned
const isUserBanned = (userId) => {
  return bannedUsers.has(userId);
};

// User data structures
const userState = {};
const userTemp = {};
const userSessions = {};
const userSettings = {};
const userPendingBets = {};
const userWaitingForResult = {};
const userStats = {};
const userGameInfo = {};
const userLastResult = {};
const userResultHistory = {};
const userSkippedBets = {};
const userShouldSkipNext = {};
const userBalanceWarnings = {};
const userSkipResultWait = {};
const userSLSkipWaitingForWin = {};
const userStopInitiated = {};
const userCommandLocks = {};

// ============================================
// ⚡ INFO CACHE SYSTEM - မြန်အောင်လုပ်ဖို့
// ============================================
const userInfoCache = {};
const userBalanceCache = {};
const CACHE_DURATION = 10000; // 10 စက္ကန့်

// User Processed Results (for duplicate prevention)
const userProcessedResults = {};

// Silent Mode အတွက်
const userSilentMode = {};
const userProfitMessageId = {};
const userLastProfit = {};

// Virtual Mode အတွက်
const userVirtualBalance = {};
const userVirtualMode = {};

// Session refresh tracking
const userSessionRefreshCount = {};
const userLastSessionRefresh = {};

// Platform-specific allowed user sets
let allowed777bigwinIds = new Set();
let allowedcklotteryIds = new Set();
let allowed6lotteryIds = new Set();
let nextBetTime = null;
let nextBetIssue = null;
let streakBetCount = 0;

const bot = new TelegramBot(BOT_TOKEN, { polling: true });
const httpsAgent = new https.Agent({
  rejectUnauthorized: !IGNORE_SSL,
  keepAlive: true,
  maxSockets: 50,
  timeout: 30000
});

const log = (level, message) => {
  const timestamp = new Date().toLocaleTimeString();
  console.log(`${timestamp} - ${level} - ${message}`);
};

// ============================================
// FIXED: BALANCE CHECK WITH PROXY FOR CKLOTTERY (Real Browser Headers)
// ============================================
const getBalance = async (session, platform, userId) => {
  const config = getPlatformConfig(platform);
  
  // Platform အလိုက် body ဆောက်
  let body = {};
  
  if (platform === '6LOTTERY') {
    body = {};
  } else {
    body = {
      language: platform === 'CKLOTTERY' ? 0 : 0,
      random: crypto.randomBytes(16).toString('hex')
    };
  }
  
  // Signature တွက်
  if (platform === '6LOTTERY') {
    body.signature = generateSignature6Lottery(body);
  } else {
    body.signature = signMd5Original(body).toUpperCase();
  }
  
  body.timestamp = Math.floor(Date.now() / 1000);
  
  let axiosConfig = {
    httpsAgent: httpsAgent,
    timeout: BALANCE_API_TIMEOUT,
    headers: {
      "Content-Type": "application/json; charset=UTF-8",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
      ...(platform === '6LOTTERY' ? { "Ar-Origin": "https://www.6win577.com" } : {}),
      ...(session.defaults.headers.common.Authorization ? 
        { Authorization: session.defaults.headers.common.Authorization } : {})
    }
  };
  
  // CKLOTTERY အတွက်
  if (platform === 'CKLOTTERY') {
    // Real browser headers
    axiosConfig.headers = {
      "Accept": "application/json, text/plain, */*",
      "Accept-Encoding": "gzip, deflate, br",
      "Accept-Language": "en-US,en;q=0.9",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
      "Content-Type": "application/json; charset=UTF-8",
      "Host": "ckygjf6r.com",
      "Origin": "https://ckygjf6r.com",
      "Referer": "https://ckygjf6r.com/",
      "Sec-Ch-Ua": '"Chromium";v="122", "Not(A:Brand";v="24", "Google Chrome";v="122"',
      "Sec-Ch-Ua-Mobile": "?0",
      "Sec-Ch-Ua-Platform": '"Windows"',
      "Sec-Fetch-Dest": "empty",
      "Sec-Fetch-Mode": "cors",
      "Sec-Fetch-Site": "same-origin",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
      "X-Requested-With": "XMLHttpRequest"
    };
    
    if (session.defaults.headers.common.Authorization) {
      axiosConfig.headers.Authorization = session.defaults.headers.common.Authorization;
    }
    
    // Proxy မထည့်ပါနဲ့ - Cloudflare က proxy တွေကို detect လုပ်တတ်တယ်
    // axiosConfig.proxy ကိုဖြုတ်ထားပါ
  }
  
  const axiosInstance = axios.create(axiosConfig);
  
  try {
    const response = await axiosInstance.post(config.BASE_URL + "GetBalance", body);
    const res = response.data;
    
    if (res.code === 0 && res.data) {
      let amount;
      if (platform === '6LOTTERY') {
        amount = res.data.balance || res.data.amount || 0;
      } else {
        amount = res.data.Amount || res.data.amount || res.data.balance;
      }
      
      if (amount !== undefined) {
        const balanceAmount = parseFloat(amount);
        
        if (userGameInfo[userId]) {
          userGameInfo[userId].balance = balanceAmount;
        }
        
        if (!userStats[userId]) {
          userStats[userId] = { start_balance: balanceAmount, profit: 0.0 };
        }
        
        log('INFO', `💰 Balance for ${userId}: ${balanceAmount.toFixed(2)} Ks`);
        return balanceAmount;
      }
      
      log('WARNING', `⚠️ No balance amount found for user ${userId}: ${JSON.stringify(res)}`);
    } else {
      log('ERROR', `❌ Get balance failed for user ${userId}: ${res.msg || 'Unknown error'}, code: ${res.code}`);
    }
  } catch (error) {
    if (error.code === 'ECONNABORTED') {
      log('ERROR', `⌛ Balance check timeout for user ${userId} (${config.GAME_NAME})`);
    } else if (error.response) {
      log('ERROR', `❌ Balance API error ${error.response.status} for user ${userId}: ${error.message}`);
    } else if (error.request) {
      log('ERROR', `❌ No response for balance check (${userId}): ${error.message}`);
    } else {
      log('ERROR', `❌ Balance check error for user ${userId}: ${error.message}`);
    }
  }
  
  return null;
};

// ============================================
// IMPROVED: BALANCE CHECK WITH RETRY
// ============================================

const getBalanceWithRetry = async (session, platform, userId, retryCount = 0) => {
  if (retryCount >= MAX_BALANCE_RETRIES) {
    log('ERROR', `❌ Max balance retries reached for user ${userId}`);
    return null;
  }
  
  const balance = await getBalance(session, platform, userId);
  
  if (balance !== null) {
    return balance;
  }
  
  // If balance check failed, try to refresh session
  if (retryCount > 2) {
    log('WARNING', `⚠️ Balance check failed ${retryCount + 1} times, refreshing session for ${userId}`);
    const newSession = await refreshUserSession(userId);
    if (newSession) {
      return await getBalanceWithRetry(newSession, platform, userId, retryCount + 1);
    }
  }
  
  // Wait before retry
  if (retryCount < MAX_BALANCE_RETRIES - 1) {
    const delay = Math.min(BALANCE_RETRY_DELAY * (retryCount + 1), 5000);
    log('WARNING', `⚠️ Balance retry ${retryCount + 1}/${MAX_BALANCE_RETRIES} for ${userId} in ${delay}ms`);
    await setTimeout(delay * 1000);
    return await getBalanceWithRetry(session, platform, userId, retryCount + 1);
  }
  
  return null;
};



// ============================================
// FIXED: SESSION REFRESH FUNCTION (ဒါအသစ်)
// ============================================
const refreshUserSession = async (userId) => {
  // ============================================
  // 🔥 FIX: Platform ကို ဦးစားပေးယူမယ်
  // ============================================
  
  // 1. userSettings ကနေ platform ကို အရင်ယူမယ် (အရေးကြီးဆုံး)
  let platform = userSettings[userId]?.platform;
  let phone = userSettings[userId]?.phone;
  let password = userSettings[userId]?.password;
  
  // 2. userTemp ထဲမှာ platform ရှိရင် override လုပ်မယ်
  if (userTemp[userId]?.platform) {
    platform = userTemp[userId].platform;
  }
  
  // 3. userTemp ထဲက originalLoginData ကနေယူမယ်
  if (userTemp[userId]?.originalLoginData) {
    phone = userTemp[userId].originalLoginData.phone;
    password = userTemp[userId].originalLoginData.password;
    if (!platform) {
      platform = userTemp[userId].originalLoginData.platform;
    }
  }
  
  // 4. userTemp ထဲက phone/password ကိုယူမယ်
  if ((!phone || !password) && userTemp[userId]) {
    phone = userTemp[userId].phone || phone;
    password = userTemp[userId].password || password;
  }
  
  // 5. platform မရှိသေးရင် userSettings ကနေထပ်ယူမယ်
  if (!platform && userSettings[userId]) {
    platform = userSettings[userId].platform;
  }
  
  // ============================================
  // ✅ အားလုံးပြီးရင် စစ်ဆေးမယ်
  // ============================================
  if (!phone || !password || !platform) {
    log('ERROR', `❌ Cannot refresh session for user ${userId}: Missing credentials`);
    log('ERROR', `   phone: ${phone ? '✅' : '❌'}, password: ${password ? '✅' : '❌'}, platform: ${platform ? '✅' : '❌'}`);
    
    // User ကို ပြန် login ခိုင်းမယ်
    try {
      await bot.sendMessage(userId, 
        `🔐 Session Expired\n\n` +
        `သင်၏ Login Session သက်တမ်းကုန်သွားပါပြီ။\n` +
        `ကျေးဇူးပြု၍ ပြန်လည်ဝင်ရောက်ပါ။\n\n` +
        `👉 /start ကိုနှိပ်ပြီး ပြန် Login လုပ်ပါ။`
      );
    } catch (e) {}
    
    return null;
  }
  
  log('INFO', `🔄 Refreshing session for user ${userId} on ${platform}`);
  
  // Retry 2 ကြိမ်အထိလုပ်
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      // ✅ FIXED: ဒီမှာ loginRequest ကိုခေါ်တယ်
      const [res, session] = await loginRequest(platform, phone, password);
      
      if (session) {
        userSessions[userId] = session;
        userLastSessionRefresh[userId] = Date.now();
        
        // ဒေတာကိုပြန်သိမ်း
        if (!userTemp[userId]) userTemp[userId] = {};
        userTemp[userId].phone = phone;
        userTemp[userId].password = password;
        userTemp[userId].platform = platform;
        
        // userSettings ထဲမှာလည်း သိမ်းထား
        if (!userSettings[userId]) userSettings[userId] = {};
        userSettings[userId].platform = platform;
        userSettings[userId].phone = phone;
        userSettings[userId].password = password;
        
        log('INFO', `✅ Session refreshed for user ${userId} (attempt ${attempt})`);
        return session;
      } else {
        log('WARNING', `⚠️ Session refresh failed attempt ${attempt}: ${res?.msg || 'Unknown'}`);
      }
    } catch (error) {
      log('ERROR', `❌ Session refresh error attempt ${attempt}: ${error.message}`);
    }
    
    if (attempt < 2) {
      await setTimeout(2000);
    }
  }
  
  log('ERROR', `❌ Failed to refresh session for user ${userId} after 2 attempts`);
  return null;
};
// ============================================
// CHANNEL VERIFICATION FUNCTIONS
// ============================================


// ============================================
// 🎨 ULTRA STYLE KEYBOARD FUNCTIONS
// (Strategy Logic က JACK.JS အတိုင်းပဲခေါ်မယ်)
// ============================================

// 1. Platform Selection Keyboard
const makePlatformKeyboard = () => {
  return {
    reply_markup: {
      keyboard: [
        ['🔴 6LOTTERY', '🟢 777BIGWIN', '🔵 CKLOTTERY'],
        ['🔙 Back']
      ],
      resize_keyboard: true,
      one_time_keyboard: false
    }
  };
};

// 2. Main Menu Keyboard
const makeMainKeyboard = (loggedIn = false, isAdmin = false) => {
  if (!loggedIn) {
    return {
      reply_markup: {
        keyboard: [['🔐 Login']],
        resize_keyboard: true,
        one_time_keyboard: false
      }
    };
  }
  
  let keyboard = [
    ['🚀 Start Bot', '🛑 Stop Bot'],
    ['💰 Bet Size', '🎮 Game Mode'],
    ['🎯 Game Type', '🎨 Bet Type', '🧠 Strategy'],
    ['⚙️ Betting Settings', '🛡️ Risk Management'],
    ['ℹ️ Account Info', '🚪 Re-Login']
  ];
  
  // ✅ isAdmin ကို သုံးပါ
  if (isAdmin) {
    keyboard.push(['👑 Admin Panel']);
  }
  
  return {
    reply_markup: {
      keyboard: keyboard,
      resize_keyboard: true,
      one_time_keyboard: false
    }
  };
};

// 3. Risk Management Submenu
const makeRiskManagementSubmenu = () => {
  return {
    reply_markup: {
      keyboard: [
        ['🎯 Profit Target', '🛑 Stop Loss'],
        ['🏗️ Entry Layer', '⚠️ Bet SL'],
        ['🔙 Back']
      ],
      resize_keyboard: true,
      one_time_keyboard: false
    }
  };
};

// 4. Strategy Keyboard (Inline) - JACK.JS Strategy ကိုပဲခေါ်မယ်
const makeStrategyKeyboard = () => {
  return {
    reply_markup: {
      inline_keyboard: [
        [
          { text: '🧠 QUANTUM BRAIN', callback_data: 'strategy:QUANTUM_BRAIN' },
          { text: '🌌 HYPER DIMENSIONAL', callback_data: 'strategy:HYPER_DIMENSIONAL' }
        ],
        [
          { text: '📟 API RULE', callback_data: 'strategy:API_RULE' },
          { text: '📟 RULEJACK', callback_data: 'strategy:RULEJACK' }
        ],
        [
          { text: '🤖 RNG SYSTEM', callback_data: 'strategy:RNG_SYSTEM' },
          { text: '🤖 APICODE', callback_data: 'strategy:APICODE' }
        ],
        [
          { text: '🇺🇸 US AI', callback_data: 'strategy:US_AI' },
          { text: '🇬🇧 UK AI', callback_data: 'strategy:UK_AI' }
        ],
        [
          { text: '🇯🇵 JAPAN AI', callback_data: 'strategy:JAPAN_AI' },
          { text: '🇩🇪 GERMANY AI', callback_data: 'strategy:GERMANY_AI' }
        ],
        [
          { text: '🇷🇺 RUSSIA AI', callback_data: 'strategy:RUSSIA_AI' },
          { text: '🇮🇱 ISRAEL AI', callback_data: 'strategy:ISRAEL_AI' }
        ],
        [
          { text: '🇨🇳 CHINA AI', callback_data: 'strategy:CHINA_AI' },
          { text: '🎯 SNIPER', callback_data: 'strategy:SNIPER' }
        ],
        [
          { text: '🔫 SNIPER V1', callback_data: 'strategy:SNIPER_V1' },
          { text: '🔫 SNIPER V2', callback_data: 'strategy:SNIPER_V2' }
        ],
        [
          { text: '☠️ EVILDEMON', callback_data: 'strategy:EVILDEMON' },
          { text: '⏳ WAIT2356', callback_data: 'strategy:WAIT2356' }
        ],
        [
          { text: '📊 BS ORDER', callback_data: 'strategy:BS_ORDER' },
          { text: '📈 TREND FOLLOWER', callback_data: 'strategy:TREND_FOLLOWER' }
        ],
        [
          { text: '🎯 PATTERN MATCHER', callback_data: 'strategy:PATTERN_MATCHER' },
          { text: '🧠 ENSEMBLE', callback_data: 'strategy:ENSEMBLE' }
        ],
        [
          { text: '🤖 ADAPTIVE AI', callback_data: 'strategy:ADAPTIVE_AI' },
          { text: '📊 MACHINE LEARNING', callback_data: 'strategy:ML' }
        ],
        [
          { text: '🧠 AI PRO+', callback_data: 'strategy:AI_PRO_PLUS' }
        ]
      ]
    }
  };
};

// 5. Bet Type Keyboard
const makeBetTypeKeyboard = () => {
  return {
    reply_markup: {
      inline_keyboard: [
        [{ text: 'Big/Small', callback_data: 'bet_type:BS' }],
        [{ text: 'Color', callback_data: 'bet_type:COLOR' }]
      ]
    }
  };
};

// 6. Betting Strategy Keyboard
const makeBettingStrategyKeyboard = () => {
  return {
    reply_markup: {
      inline_keyboard: [
        [{ text: '📈 ANTI-MARTINGALE', callback_data: 'betting_strategy:ANTI-MARTINGALE' }],
        [{ text: '📉 MARTINGALE', callback_data: 'betting_strategy:MARTINGALE' }],
        [{ text: '⚖️ D\'ALEMBERT', callback_data: 'betting_strategy:D\'ALEMBERT' }]
      ]
    }
  };
};

// 7. Game Type Keyboard
const makeGameTypeKeyboard = () => {
  return {
    reply_markup: {
      inline_keyboard: [
        [{ text: '🎰 TRX', callback_data: 'game_type:TRX' }],
        [{ text: '⚡ WINGO30S', callback_data: 'game_type:WINGO30S' }],
        [{ text: '⏱️ WINGO1MIN', callback_data: 'game_type:WINGO1MIN' }],
        [{ text: '🕒 WINGO3MIN', callback_data: 'game_type:WINGO3MIN' }],
        [{ text: '⌛ WINGO5MIN', callback_data: 'game_type:WINGO5MIN' }]
      ]
    }
  };
};

// 8. Entry Layer Keyboard
const makeEntryLayerKeyboard = () => {
  return {
    reply_markup: {
      inline_keyboard: [
        [{ text: '❌ 0 - Disabled', callback_data: 'entry_layer:0' }],
        [
          { text: '1 - Direct BET', callback_data: 'entry_layer:1' },
          { text: '2 - Wait for 1 Lose', callback_data: 'entry_layer:2' },
          { text: '3 - Wait for 2 Loses', callback_data: 'entry_layer:3' }
        ],
        [
          { text: '4 - Wait for 3 Loses', callback_data: 'entry_layer:4' },
          { text: '5 - Wait for 4 Loses', callback_data: 'entry_layer:5' },
          { text: '6 - Wait for 5 Loses', callback_data: 'entry_layer:6' }
        ],
        [
          { text: '7 - Wait for 6 Loses', callback_data: 'entry_layer:7' },
          { text: '8 - Wait for 7 Loses', callback_data: 'entry_layer:8' },
          { text: '9 - Wait for 8 Loses', callback_data: 'entry_layer:9' }
        ]
      ]
    }
  };
};

// 9. SL Layer Keyboard
const makeSLLayerKeyboard = () => {
  return {
    reply_markup: {
      inline_keyboard: [
        [{ text: '❌ 0 - Disabled', callback_data: 'sl_layer:0' }],
        [
          { text: '1', callback_data: 'sl_layer:1' },
          { text: '2', callback_data: 'sl_layer:2' },
          { text: '3', callback_data: 'sl_layer:3' }
        ],
        [
          { text: '4', callback_data: 'sl_layer:4' },
          { text: '5', callback_data: 'sl_layer:5' },
          { text: '6', callback_data: 'sl_layer:6' }
        ],
        [
          { text: '7', callback_data: 'sl_layer:7' },
          { text: '8', callback_data: 'sl_layer:8' },
          { text: '9', callback_data: 'sl_layer:9' }
        ]
      ]
    }
  };
};

// 10. Mode Selection Keyboard
const makeModeSelectionKeyboard = () => {
  return {
    reply_markup: {
      inline_keyboard: [
        [{ text: '🖥️ Virtual Mode', callback_data: 'mode:virtual' }],
        [{ text: '💵 Real Mode', callback_data: 'mode:real' }]
      ]
    }
  };
};

// 11. Admin Panel Keyboard
const makeAdminKeyboard = () => {
  return {
    reply_markup: {
      keyboard: [
        ['➕ Add User', '➖ Remove User'],
        ['📊 User Stats', '📋 Allowed IDs'],
        ['✅ Enable Free', '❌ Disable Free'],
        ['📢 Broadcast', '🔍 Check Free Mode'],
        ['🔑 CREATE KEY', '🗺️ KEY MAP'],
        ['🔓 KEY MODE OPEN', '🔐 KEY MODE CLOSE'],
        ['📋 Main Menu']
      ],
      resize_keyboard: true,
      one_time_keyboard: false
    }
  };
};

// 12. Key Buy Keyboard
const makeKeyBuyKeyboard = () => {
  return {
    reply_markup: {
      keyboard: [['🔙 BACK']],
      resize_keyboard: true,
      one_time_keyboard: false
    }
  };
};

// 13. User Key Mode Keyboard
const makeUserKeyModeKeyboard = () => {
  return Markup.keyboard([
    [`🔑 Key Buy`, `🔐 Key ထည့်ရန်`]
  ]).resize().oneTime(false);
};

// 14. Virtual Mode Keyboard
// ✅ မှန်ကန်တဲ့ format
const makeVirtualModeKeyboard = () => {
  return {
    reply_markup: {
      keyboard: [
        ['💰 SET VIRTUAL BALANCE'],
        ['🎮 START VIRTUAL GAME'],
        ['🔙 Back']
      ],
      resize_keyboard: true,
      one_time_keyboard: false
    }
  };
};

// 15. Time Start Keyboard (Inline)
const makeTimeStartKeyboard = () => {
  return {
    reply_markup: {
      inline_keyboard: [
        [{ text: '⏰ ADD TIME START', callback_data: 'time_start:add' }],
        [{ text: '📋 VIEW TIME STARTS', callback_data: 'time_start:view' }],
        [{ text: '🗑️ CLEAR ALL', callback_data: 'time_start:clear' }],
        [{ text: '🔙 BACK', callback_data: 'time_start:back' }]
      ]
    }
  };
};

// 16. Channel Management Keyboard (Inline)
const makeChannelManagementKeyboard = () => {
  return {
    reply_markup: {
      inline_keyboard: [
        [{ text: '➕ ADD CHANNEL', callback_data: 'channel:add' }],
        [{ text: '🗑️ REMOVE CHANNEL', callback_data: 'channel:remove' }],
        [{ text: '📋 LIST CHANNELS', callback_data: 'channel:list' }],
        [{ text: '🔙 BACK', callback_data: 'admin:back' }]
      ]
    }
  };
};

// 17. WINGO Selection Keyboard (Inline)
const makeWINGOSelectionKeyboard = () => {
  return {
    reply_markup: {
      inline_keyboard: [
        [
          { text: '⚡ WINGO 30s', callback_data: 'game_type:WINGO_30S' },
          { text: '⏱️ WINGO 1min', callback_data: 'game_type:WINGO_1MIN' }
        ],
        [
          { text: '🕒 WINGO 3min', callback_data: 'game_type:WINGO_3MIN' },
          { text: '⌛ WINGO 5min', callback_data: 'game_type:WINGO_5MIN' }
        ],
        [{ text: '🔙 Back', callback_data: 'game_type:back' }]
      ]
    }
  };
};

// 18. BS Wait Count Keyboard (Inline)
const makeBSWaitCountKeyboard = () => {
  return {
    reply_markup: {
      inline_keyboard: [
        [
          { text: '1', callback_data: 'bs_wait_count:1' },
          { text: '2', callback_data: 'bs_wait_count:2' },
          { text: '3', callback_data: 'bs_wait_count:3' }
        ],
        [
          { text: '4', callback_data: 'bs_wait_count:4' },
          { text: '5', callback_data: 'bs_wait_count:5' },
          { text: '6', callback_data: 'bs_wait_count:6' }
        ],
        [{ text: '❌ 0 (Disable)', callback_data: 'bs_wait_count:0' }]
      ]
    }
  };
};

// 19. BB Wait Count Keyboard (Inline)
const makeBBWaitCountKeyboard = () => {
  return {
    reply_markup: {
      inline_keyboard: [
        [
          { text: '1', callback_data: 'bb_wait_count:1' },
          { text: '2', callback_data: 'bb_wait_count:2' },
          { text: '3', callback_data: 'bb_wait_count:3' }
        ],
        [
          { text: '4', callback_data: 'bb_wait_count:4' },
          { text: '5', callback_data: 'bb_wait_count:5' },
          { text: '6', callback_data: 'bb_wait_count:6' }
        ],
        [{ text: '❌ 0 (Disable)', callback_data: 'bb_wait_count:0' }]
      ]
    }
  };
};
// ============================================
// 🔐 LOGIN KEYBOARD (ပျောက်နေတာ)
// ============================================
const makeLoginKeyboard = () => {
  return {
    reply_markup: {
      keyboard: [['🔐 Login']],
      resize_keyboard: true,
      one_time_keyboard: false
    }
  };
};
// ============================================
// 👑 ADMIN KEYBOARD (Admin Panel အတွက်)
// ============================================
const makeAdminPanelKeyboard = () => {
  return {
    reply_markup: {
      keyboard: [
        ['➕ Add User', '➖ Remove User'],
        ['📊 User Stats', '📋 Allowed IDs'],
        ['✅ Enable Free', '❌ Disable Free'],
        ['📢 Broadcast', '🔍 Check Free Mode'],
        ['🔑 CREATE KEY', '🗺️ KEY MAP'],
        ['🔓 KEY MODE OPEN', '🔐 KEY MODE CLOSE'],
        ['📋 Main Menu']
      ],
      resize_keyboard: true,
      one_time_keyboard: false
    }
  };
};
// ============================================
// 🛡️ RISK CONTROL KEYBOARD
// ============================================
const makeRiskControlKeyboard = () => {
  return {
    reply_markup: {
      keyboard: [
        ['📊 BS ORDER', '📟 RULEJACK'],
        ['🔙 Back']
      ],
      resize_keyboard: true,
      one_time_keyboard: false
    }
  };
};
// ============================================
// 📊 SHOW USER STATS (Account Info)
// ============================================
const showUserStats = async (chatId, userId) => {
  const settings = userSettings[userId] || {};
  const platform = settings.platform || '777BIGWIN';
  const config = getPlatformConfig(platform);
  const userInfo = userGameInfo[userId] || {};
  const gameType = settings.game_type || "TRX";
  
  let currentBalance = 0;
  if (userVirtualMode && userVirtualMode[userId]) {
    currentBalance = getVirtualBalance(userId) || 0;
  } else {
    currentBalance = userGameInfo[userId]?.balance || userBalanceCache[userId] || 0;
  }
  
  const message = formatInfoMessage(config, userInfo, settings, currentBalance, gameType, userId);
  
  // ✅ keyboard ပါအောင်ထည့်ပါ
  await bot.sendMessage(chatId, message, makeMainKeyboard(true, userId === ADMIN_ID));
};
// ============================================
// GAME TYPE CONFIGURATION
// ============================================

const GAME_TYPE_IDS = {
  '777BIGWIN': {
    'TRX': 13,
    'WINGO30S': 30,
    'WINGO1MIN': 1,
    'WINGO3MIN': 2,
    'WINGO5MIN': 3
  },
  'CKLOTTERY': {
    'TRX': 13,
    'WINGO30S': 30,
    'WINGO1MIN': 1,
    'WINGO3MIN': 2,
    'WINGO5MIN': 3
  },
  '6LOTTERY': {
    'TRX': 13,
    'WINGO30S': 30,
    'WINGO1MIN': 1,
    'WINGO3MIN': 2,
    'WINGO5MIN': 3
  }
};

const getGameTypeId = (platform, gameType) => {
  const platformConfig = GAME_TYPE_IDS[platform] || GAME_TYPE_IDS['777BIGWIN'];
  return platformConfig[gameType] || (gameType === 'TRX' ? 13 : 30);
};

// ============================================
// 📁 HTML TEMPLATES (အကွက်မပါ - စာသားသက်သက်)
// ============================================

const PROFIT_HTML_TEMPLATE = `<!DOCTYPE html>
<html lang="my">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Profit Target</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            min-height: 100vh;
            display: flex;
            justify-content: center;
            align-items: center;
            background: #f0f2f5;
            font-family: 'Arial', 'Pyidaungsu', sans-serif;
        }
        
        .container {
            width: 800px;
            height: 600px;
            position: relative;
            overflow: hidden;
            border-radius: 20px;
            box-shadow: 0 10px 30px rgba(0,0,0,0.2);
        }
        
        /* Background Image */
        .bg-image {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: url('BACKGROUND_URL_HERE') center/cover no-repeat;
            filter: brightness(0.7);
        }
        
        /* Content Overlay */
        .content {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            padding: 0 40px;
            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: flex-end;
            color: white;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.5);
            z-index: 2;
        }
        
        /* စာသားတစ်ခုချင်းစီ */
        .text-line {
            width: 380px;
            text-align: right;
            margin: 12px 0;
            animation: slideInRight 0.8s ease;
        }
        
        .text-line .label {
            font-size: 20px;
            font-weight: bold;
            color: #ffffff;
            letter-spacing: 0.5px;
            margin-right: 15px;
        }
        
        .text-line .value {
            font-size: 28px;
            font-weight: 900;
            color: #ffd700;
            letter-spacing: 1px;
        }
        
        /* အကွက်တွေနဲ့ညီအောင် အပေါ်အောက်နေရာ */
        .text-line:nth-child(1) {
            margin-bottom: 20px;
            margin-right: 20px;
        }
        
        .text-line:nth-child(2) {
            margin-bottom: 20px;
            margin-right: 10px;
        }
        
        .text-line:nth-child(3) {
            margin-bottom: 30px;
            margin-right: 0;
        }
        
        /* အချိန်နဲ့ User ID */
        .footer {
            width: 380px;
            text-align: right;
            font-size: 14px;
            color: rgba(255,255,255,0.8);
            border-top: 1px solid rgba(255,255,255,0.3);
            padding-top: 15px;
            margin-top: 20px;
            margin-right: 0;
        }
        
        .footer .time {
            margin-bottom: 5px;
        }
        
        /* Animations */
        @keyframes slideInRight {
            from {
                opacity: 0;
                transform: translateX(50px);
            }
            to {
                opacity: 1;
                transform: translateX(0);
            }
        }
    </style>
</head>
<body>
    <div class="container">
        <!-- Background Image -->
        <div class="bg-image" style="background-image: url('BACKGROUND_URL_HERE');"></div>
        
        <!-- Content -->
        <div class="content">
            <!-- START AMOUNT -->
            <div class="text-line">
                <span class="label">START AMOUNT:</span>
                <span class="value">START_AMOUNT_HERE Ks</span>
            </div>
            
            <!-- TOTAL PROFIT -->
            <div class="text-line">
                <span class="label">TOTAL PROFIT :</span>
                <span class="value">PROFIT_HERE</span>
            </div>
            
            <!-- FINAL BALANCE -->
            <div class="text-line">
                <span class="label">FINAL BALANCE :</span>
                <span class="value">BALANCE_HERE Ks</span>
            </div>
            
            <!-- Footer -->
            <div class="footer">
                <div class="time">🕐 TIME_HERE</div>
                <div>🆔 User ID: USER_ID_HERE</div>
            </div>
        </div>
    </div>
</body>
</html>`;

const STOPLOSS_HTML_TEMPLATE = `<!DOCTYPE html>
<html lang="my">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Stop Loss</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            min-height: 100vh;
            display: flex;
            justify-content: center;
            align-items: center;
            background: #f0f2f5;
            font-family: 'Arial', 'Pyidaungsu', sans-serif;
        }
        
        .container {
            width: 800px;
            height: 600px;
            position: relative;
            overflow: hidden;
            border-radius: 20px;
            box-shadow: 0 10px 30px rgba(0,0,0,0.2);
        }
        
        /* Background Image */
        .bg-image {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: url('BACKGROUND_URL_HERE') center/cover no-repeat;
            filter: brightness(0.6);
        }
        
        /* Content Overlay */
        .content {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            padding: 0 40px;
            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: flex-end;
            color: white;
            text-shadow: 2px 2px 4px rgba(0,0,0,0.5);
            z-index: 2;
        }
        
        /* စာသားတစ်ခုချင်းစီ */
        .text-line {
            width: 380px;
            text-align: right;
            margin: 12px 0;
            animation: slideInRight 0.8s ease;
        }
        
        .text-line .label {
            font-size: 20px;
            font-weight: bold;
            color: #ffffff;
            letter-spacing: 0.5px;
            margin-right: 15px;
        }
        
        .text-line .value {
            font-size: 28px;
            font-weight: 900;
            color: #ff6b6b;
            letter-spacing: 1px;
        }
        
        /* အကွက်တွေနဲ့ညီအောင် အပေါ်အောက်နေရာ */
        .text-line:nth-child(1) {
            margin-bottom: 20px;
            margin-right: 20px;
        }
        
        .text-line:nth-child(2) {
            margin-bottom: 20px;
            margin-right: 10px;
        }
        
        .text-line:nth-child(3) {
            margin-bottom: 30px;
            margin-right: 0;
        }
        
        /* အချိန်နဲ့ User ID */
        .footer {
            width: 380px;
            text-align: right;
            font-size: 14px;
            color: rgba(255,255,255,0.8);
            border-top: 1px solid rgba(255,255,255,0.3);
            padding-top: 15px;
            margin-top: 20px;
            margin-right: 0;
        }
        
        .footer .time {
            margin-bottom: 5px;
        }
        
        /* Animations */
        @keyframes slideInRight {
            from {
                opacity: 0;
                transform: translateX(50px);
            }
            to {
                opacity: 1;
                transform: translateX(0);
            }
        }
    </style>
</head>
<body>
    <div class="container">
        <!-- Background Image -->
        <div class="bg-image" style="background-image: url('BACKGROUND_URL_HERE');"></div>
        
        <!-- Content -->
        <div class="content">
            <!-- START AMOUNT -->
            <div class="text-line">
                <span class="label">START AMOUNT:</span>
                <span class="value">START_AMOUNT_HERE Ks</span>
            </div>
            
            <!-- TOTAL PROFIT -->
            <div class="text-line">
                <span class="label">TOTAL PROFIT :</span>
                <span class="value">PROFIT_HERE</span>
            </div>
            
            <!-- FINAL BALANCE -->
            <div class="text-line">
                <span class="label">FINAL BALANCE :</span>
                <span class="value">BALANCE_HERE Ks</span>
            </div>
            
            <!-- Footer -->
            <div class="footer">
                <div class="time">🕐 TIME_HERE</div>
                <div>🆔 User ID: USER_ID_HERE</div>
            </div>
        </div>
    </div>
</body>
</html>`;

// ============================================
// 🎯 PROFIT TARGET IMAGE GENERATOR (IMPROVED)
// ============================================
const generateProfitTargetImage = async (targetProfit, totalProfit, finalBalance, startedAmount, userId, backgroundUrl) => {
  let browser = null;
  try {
    let html = PROFIT_HTML_TEMPLATE;
    
    // Background URL (သင်ပေးလိုက်တဲ့ပုံ)
    const bgUrl = backgroundUrl || 'https://repgyetdcodkynrbxocg.supabase.co/storage/v1/object/public/images/telegram-1773813967443-d3f42a3b.jpg';
    
    // Profit ကို + နဲ့ပြရန်
    const profitDisplay = `${totalProfit >= 0 ? '+' : ''}${totalProfit.toFixed(2)} Ks`;
    
    // HTML ထဲက placeholder တွေကို အစားထိုး
    html = html.replace(/BACKGROUND_URL_HERE/g, bgUrl)
               .replace('START_AMOUNT_HERE', startedAmount.toFixed(0))
               .replace('PROFIT_HERE', profitDisplay)
               .replace('BALANCE_HERE', finalBalance.toFixed(2))
               .replace('TIME_HERE', new Date().toLocaleString())
               .replace('USER_ID_HERE', userId.toString());
    
    // Puppeteer နဲ့ screenshot ရိုက်မယ်
    browser = await puppeteer.launch({
      headless: 'new',
      args: [
        '--no-sandbox', 
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--disable-gpu'
      ]
    });
    
    const page = await browser.newPage();
    await page.setViewport({ width: 800, height: 600 });
    await page.setContent(html, { waitUntil: 'networkidle0' });
    
    // ပုံထုတ်ဖို့ ခဏစောင့်
    await setTimeout(500);
    
    // Screenshot
    const screenshotBuffer = await page.screenshot({
      type: 'png',
      fullPage: false,
      clip: { x: 0, y: 0, width: 800, height: 600 }
    });
    
    await browser.close();
    browser = null;
    
    // ဖိုင်သိမ်း
    const fileName = `profit_${Date.now()}.png`;
    const filePath = path.join(__dirname, fileName);
    await fs.writeFile(filePath, screenshotBuffer);
    
    // ဖိုင်ရှိမရှိ စစ်ဆေး
    const fileExists = await fs.access(filePath).then(() => true).catch(() => false);
    if (!fileExists) {
      throw new Error('File was not created successfully');
    }
    
    log('INFO', `✅ Profit target image generated: ${fileName} (${screenshotBuffer.length} bytes)`);
    return filePath;
    
  } catch (error) {
    log('ERROR', `❌ Profit target image error: ${error.message}`);
    if (browser) {
      try { await browser.close(); } catch (e) {}
    }
    throw error;
  }
};

// ============================================
// 🛑 STOP LOSS IMAGE GENERATOR
// ============================================
const generateStopLossImage = async (stopLoss, totalProfit, finalBalance, startedAmount, userId, backgroundUrl) => {
  try {
    let html = STOPLOSS_HTML_TEMPLATE;
    
    // Background URL (သင်ပေးလိုက်တဲ့ပုံ)
    const bgUrl = backgroundUrl || 'https://repgyetdcodkynrbxocg.supabase.co/storage/v1/object/public/images/telegram-1773813958293-1ee04ddd.jpg';
    
    // Profit/Loss ကိုပြရန်
    const profitDisplay = `${totalProfit >= 0 ? '+' : ''}${totalProfit.toFixed(2)} Ks`;
    
    // HTML ထဲက placeholder တွေကို အစားထိုး
    html = html.replace(/BACKGROUND_URL_HERE/g, bgUrl)
               .replace('START_AMOUNT_HERE', startedAmount.toFixed(0))
               .replace('PROFIT_HERE', profitDisplay)
               .replace('BALANCE_HERE', finalBalance.toFixed(2))
               .replace('TIME_HERE', new Date().toLocaleString())
               .replace('USER_ID_HERE', userId.toString());
    
    // Puppeteer နဲ့ screenshot ရိုက်မယ်
    const browser = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    
    const page = await browser.newPage();
    await page.setViewport({ width: 800, height: 600 });
    await page.setContent(html, { waitUntil: 'networkidle0' });
    
    // Screenshot
    const screenshotBuffer = await page.screenshot({
      type: 'png',
      fullPage: false,
      clip: { x: 0, y: 0, width: 800, height: 600 }
    });
    
    await browser.close();
    
    // ဖိုင်သိမ်း
    const fileName = `stoploss_${Date.now()}.png`;
    const filePath = path.join(__dirname, fileName);
    await fs.writeFile(filePath, screenshotBuffer);
    
    log('INFO', `✅ Stop loss image generated: ${fileName}`);
    return filePath;
    
  } catch (error) {
    log('ERROR', `❌ Stop loss image error: ${error.message}`);
    throw error;
  }
};

// ============================================
// 🎯 PROFIT TARGET IMAGE ပို့ရန် FUNCTION (FIXED)
// ============================================
const sendProfitTargetImage = async (userId, targetProfit, totalProfit, finalBalance, startedAmount, backgroundUrl) => {
  try {
    const imagePath = await generateProfitTargetImage(
      targetProfit, 
      totalProfit, 
      finalBalance, 
      startedAmount, 
      userId, 
      backgroundUrl
    );
    
    if (imagePath && await fs.access(imagePath).then(() => true).catch(() => false)) {
      const caption = 
`🎯 PROFIT TARGET REACHED

Start Amount: ${startedAmount.toFixed(0)} Ks
Profit: +${totalProfit.toFixed(2)} Ks
Final Balance: ${finalBalance.toFixed(2)} Ks

Bot Deactivated`;

      try {
        await bot.sendPhoto(userId, imagePath, {
          caption: caption,
          parse_mode: 'HTML'
        });
        
        log('INFO', `📸 Profit target image sent to user ${userId}`);
      } catch (sendError) {
        log('ERROR', `❌ Failed to send photo: ${sendError.message}`);
        
        // Image မပို့နိုင်ရင် Text နဲ့အစားထိုး
        const fallbackMessage = 
`🎯 PROFIT TARGET REACHED

Start Amount: ${startedAmount.toFixed(0)} Ks
Profit: +${totalProfit.toFixed(2)} Ks
Final Balance: ${finalBalance.toFixed(2)} Ks

Bot Deactivated`;

        await bot.sendMessage(userId, fallbackMessage, { parse_mode: 'HTML' });
      }
      
      // ပို့ပြီးရင် ဖိုင်ကိုဖျက် (ဖိုင်ရှိမှသာ ဖျက်ပါ)
      try {
        await fs.unlink(imagePath);
        log('INFO', `✅ Deleted temporary image: ${imagePath}`);
      } catch (unlinkError) {
        log('ERROR', `❌ Failed to delete image: ${unlinkError.message}`);
      }
    } else {
      // Image file မရှိရင် Text နဲ့ပဲပို့
      const fallbackMessage = 
`🎯 PROFIT TARGET REACHED

Start Amount: ${startedAmount.toFixed(0)} Ks
Profit: +${totalProfit.toFixed(2)} Ks
Final Balance: ${finalBalance.toFixed(2)} Ks

Bot Deactivated`;

      await bot.sendMessage(userId, fallbackMessage, { parse_mode: 'HTML' });
      log('INFO', `📨 Sent fallback text message for profit target to user ${userId}`);
    }
  } catch (error) {
    log('ERROR', `❌ Failed to send profit target image: ${error.message}`);
    
    // Image မပို့နိုင်ရင် Text နဲ့အစားထိုး
    const fallbackMessage = 
`🎯 PROFIT TARGET REACHED

Start Amount: ${startedAmount.toFixed(0)} Ks
Profit: +${totalProfit.toFixed(2)} Ks
Final Balance: ${finalBalance.toFixed(2)} Ks

Bot Deactivated`;

    await bot.sendMessage(userId, fallbackMessage, { parse_mode: 'HTML' });
  }
};

// ============================================
// 🛑 STOP LOSS IMAGE ပို့ရန် FUNCTION (FIXED)
// ============================================
const sendStopLossImage = async (userId, stopLoss, totalProfit, finalBalance, startedAmount, backgroundUrl) => {
  try {
    const imagePath = await generateStopLossImage(
      stopLoss, 
      totalProfit, 
      finalBalance, 
      startedAmount, 
      userId, 
      backgroundUrl
    );
    
    if (imagePath && await fs.access(imagePath).then(() => true).catch(() => false)) {
      const caption = 
`🛑 STOP LOSS HIT

Start Amount: ${startedAmount.toFixed(0)} Ks
Loss: ${totalProfit.toFixed(2)} Ks
Final Balance: ${finalBalance.toFixed(2)} Ks

Bot Deactivated`;

      try {
        await bot.sendPhoto(userId, imagePath, {
          caption: caption,
          parse_mode: 'HTML'
        });
        
        log('INFO', `📸 Stop loss image sent to user ${userId}`);
      } catch (sendError) {
        log('ERROR', `❌ Failed to send photo: ${sendError.message}`);
        
        // Image မပို့နိုင်ရင် Text နဲ့အစားထိုး
        const fallbackMessage = 
`🛑 STOP LOSS HIT

Start Amount: ${startedAmount.toFixed(0)} Ks
Loss: ${totalProfit.toFixed(2)} Ks
Final Balance: ${finalBalance.toFixed(2)} Ks

Bot Deactivated`;

        await bot.sendMessage(userId, fallbackMessage, { parse_mode: 'HTML' });
      }
      
      // ပို့ပြီးရင် ဖိုင်ကိုဖျက် (ဖိုင်ရှိမှသာ ဖျက်ပါ)
      try {
        await fs.unlink(imagePath);
        log('INFO', `✅ Deleted temporary image: ${imagePath}`);
      } catch (unlinkError) {
        log('ERROR', `❌ Failed to delete image: ${unlinkError.message}`);
      }
    } else {
      // Image file မရှိရင် Text နဲ့ပဲပို့
      const fallbackMessage = 
`🛑 STOP LOSS HIT

Start Amount: ${startedAmount.toFixed(0)} Ks
Loss: ${totalProfit.toFixed(2)} Ks
Final Balance: ${finalBalance.toFixed(2)} Ks

Bot Deactivated`;

      await bot.sendMessage(userId, fallbackMessage, { parse_mode: 'HTML' });
      log('INFO', `📨 Sent fallback text message for stop loss to user ${userId}`);
    }
  } catch (error) {
    log('ERROR', `❌ Failed to send stop loss image: ${error.message}`);
    
    // Image မပို့နိုင်ရင် Text နဲ့အစားထိုး
    const fallbackMessage = 
`🛑 STOP LOSS HIT

Start Amount: ${startedAmount.toFixed(0)} Ks
Loss: ${totalProfit.toFixed(2)} Ks
Final Balance: ${finalBalance.toFixed(2)} Ks

Bot Deactivated`;

    await bot.sendMessage(userId, fallbackMessage, { parse_mode: 'HTML' });
  }
};
// ============================================
// SILENT MODE PROFIT UPDATE FUNCTION
// ============================================

const updateProfitMessage = async (userId, chatId, currentBalance, currentProfit) => {
  try {
    const silentMode = userSilentMode[userId] ? true : false;
    
    // Silent mode မှာပဲ auto-edit လုပ်မယ်
    if (!silentMode) return;
    
    const settings = userSettings[userId] ? userSettings[userId] : {};
    const platform = settings.platform || '777BIGWIN';
    const config = getPlatformConfig(platform);
    const gameType = settings.game_type || "TRX";
    
    const updateMessage = `
📊 LIVE PROFIT UPDATE
════════════════════════
🎮 Platform: ${config.GAME_NAME}
🎯 Game: ${gameType}
🧩 Current Balance: ${(currentBalance).toFixed(2)} Ks
📈 Current Profit: ${currentProfit >= 0 ? '+' : ''}${currentProfit.toFixed(2)} Ks
════════════════════════
🔄 Updated: ${new Date().toLocaleTimeString()}
`;
    
    if (userProfitMessageId[userId] !== undefined && userProfitMessageId[userId] !== null) {
      // ✅ ဒီမှာ check ထည့်ပါ - message အတူတူဆိုရင် edit မလုပ်ပါနဲ့
      const lastProfit = userLastProfit[userId];
      
      // Profit ပြောင်းမှသာ edit လုပ်မယ် (ဒါမှမဟုတ် first time ဆိုရင်)
      if (lastProfit === undefined || Math.abs(lastProfit - currentProfit) > 0.01) {
        try {
          await bot.editMessageText(updateMessage, {
            chat_id: chatId,
            message_id: userProfitMessageId[userId],
            parse_mode: 'HTML'
          });
          
          userLastProfit[userId] = currentProfit;
          log('INFO', `📊 Updated profit message for user ${userId}: ${currentProfit.toFixed(2)} Ks`);
        } catch (error) {
          // error 400 (message not modified) ဆိုရင် လျစ်လျူရှုလိုက်
          if (error.response && error.response.statusCode === 400 && 
              error.response.description && 
              error.response.description.includes('message is not modified')) {
            log('DEBUG', `📊 Profit unchanged for user ${userId}, skipping edit`);
          } else {
            log('ERROR', `🧨 ERROR updating profit message: ${error.message}`);
          }
        }
      } else {
        log('DEBUG', `📊 Profit unchanged for user ${userId} (${currentProfit.toFixed(2)} Ks), skipping edit`);
      }
    } else {
      // New message စတင်ဖန်တီးမယ်
      try {
        const sentMessage = await bot.sendMessage(chatId, updateMessage, { parse_mode: 'HTML' });
        userProfitMessageId[userId] = sentMessage.message_id;
        userLastProfit[userId] = currentProfit;
        log('INFO', `📊 Created profit message for user ${userId}`);
      } catch (error) {
        log('ERROR', `🧨 ERROR creating profit message: ${error.message}`);
      }
    }
  } catch (error) {
    log('ERROR', `🧨 ERROR in updateProfitMessage: ${error.message}`);
  }
};

// ============================================
// TIME START SETTINGS FUNCTIONS
// ============================================

const parseTime = (timeStr) => {
  const match = timeStr.match(/(\d{1,2}):(\d{2})\s*([ap]m)?/i);
  if (!match) return null;
  
  let hours = parseInt(match[1]);
  const minutes = parseInt(match[2]);
  const period = match[3] ? match[3].toLowerCase() : '';
  
  if (period === 'pm' && hours < 12) hours += 12;
  if (period === 'am' && hours === 12) hours = 0;
  
  return { hours, minutes };
};

const formatTime = (hours, minutes) => {
  const period = hours >= 12 ? 'p.m.' : 'a.m.';
  const displayHours = hours % 12 || 12;
  return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`;
};

const isWithinTimeStart = (userId) => {
  const timeStarts = userTimeStarts[userId] ? userTimeStarts[userId] : [];
  if (timeStarts.length === 0) return true; // No time restrictions
  
  const now = new Date();
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();
  const currentTime = currentHour * 60 + currentMinute;
  
  // Check each start time
  for (const startTime of timeStarts) {
    const parsed = parseTime(startTime);
    if (!parsed) continue;
    
    const startMinutes = parsed.hours * 60 + parsed.minutes;
    
    // Bot will run for 1 hour after each start time
    const endMinutes = startMinutes + 60; // 1 hour window
    
    if (currentTime >= startMinutes && currentTime <= endMinutes) {
      return true;
    }
    
    // Handle overnight window
    if (endMinutes > 1440) {
      if (currentTime >= startMinutes || currentTime <= (endMinutes % 1440)) {
        return true;
      }
    }
  }
  
  return false;
};

const addTimeStart = (userId, startTime) => {
  if (!userTimeStarts[userId]) {
    userTimeStarts[userId] = [];
  }
  
  const parsed = parseTime(startTime);
  
  if (!parsed) {
    return { success: false, message: 'Invalid time format. Use format: 9:00am or 14:30' };
  }
  
  // Check if already exists
  if (userTimeStarts[userId].includes(startTime)) {
    return { success: false, message: 'Time start already exists' };
  }
  
  userTimeStarts[userId].push(startTime);
  
  // Sort by time
  userTimeStarts[userId].sort((a, b) => {
    const timeA = parseTime(a);
    const timeB = parseTime(b);
    return (timeA.hours * 60 + timeA.minutes) - (timeB.hours * 60 + timeB.minutes);
  });
  
  saveTimeStartSettings();
  
  return { 
    success: true, 
    message: `⏰ Time Start added: ${formatTime(parsed.hours, parsed.minutes)}\n\n🎯 Bot will run for 1 hour from this time` 
  };
};

const getTimeStartDisplay = (userId) => {
  const starts = userTimeStarts[userId] || [];
  if (starts.length === 0) {
    return '🕒 No time starts set. Bot will run 24/7.';
  }
  
  let display = '⏰ Time Starts:\n\n';
  starts.forEach((start, index) => {
    const parsed = parseTime(start);
    if (parsed) {
      display += `${index + 1}. ${formatTime(parsed.hours, parsed.minutes)}\n`;
      display += `   🎯 Runs: ${formatTime(parsed.hours, parsed.minutes)} - ${formatTime((parsed.hours + 1) % 24, parsed.minutes)}\n\n`;
    }
  });
  
  display += `📊 Total: ${starts.length} start time(s)`;
  return display;
};

const clearTimeStarts = (userId) => {
  if (userTimeStarts[userId]) {
    delete userTimeStarts[userId];
    saveTimeStartSettings();
    return { success: true, message: '🎄 All time starts cleared.' };
  }
  return { success: false, message: '⚠️ No time starts to clear.' };
};

// ============================================
// HELPER FUNCTIONS
// ============================================

const getPlatformConfig = (platform) => {
  return PLATFORM_CONFIGS[platform] || PLATFORM_CONFIGS['777BIGWIN'];
};

const getAllowedUsersSet = (platform) => {
  if (platform === '777BIGWIN') return allowed777bigwinIds;
  if (platform === 'CKLOTTERY') return allowedcklotteryIds;
  if (platform === '6LOTTERY') return allowed6lotteryIds;
  return new Set();
};

const setAllowedUsersSet = (platform, set) => {
  if (platform === '777BIGWIN') allowed777bigwinIds = set;
  if (platform === 'CKLOTTERY') allowedcklotteryIds = set;
  if (platform === '6LOTTERY') allowed6lotteryIds = set;
};

const loadAllowedUsers = async (platform) => {
  const config = getPlatformConfig(platform);
  try {
    const data = await fs.readFile(config.ALLOWED_USERS_FILE, 'utf8');
    const parsed = JSON.parse(data);
    setAllowedUsersSet(platform, new Set(parsed.allowed_ids || []));
    log('INFO', `📂 Loaded ${getAllowedUsersSet(platform).size} users for ${config.GAME_NAME}`);
  } catch (error) {
    if (error.code === 'ENOENT') {
      log('WARNING', `${config.ALLOWED_USERS_FILE} not found. Starting fresh`);
      setAllowedUsersSet(platform, new Set());
      await saveAllowedUsers(platform);
    } else {
      log('ERROR', `🧨 ERROR loading ${config.ALLOWED_USERS_FILE}: ${error.message}`);
      setAllowedUsersSet(platform, new Set());
    }
  }
};

const saveAllowedUsers = async (platform) => {
  const config = getPlatformConfig(platform);
  try {
    await fs.writeFile(
      config.ALLOWED_USERS_FILE,
      JSON.stringify({ allowed_ids: Array.from(getAllowedUsersSet(platform)) }, null, 2)
    );
    log('INFO', `💾 Saved ${getAllowedUsersSet(platform).size} users for ${config.GAME_NAME}`);
  } catch (error) {
    log('ERROR', `🧨 ERROR saving user list for ${platform}: ${error.message}`);
  }
};

const normalizeText = (text) => {
  return text.normalize('NFKC').trim();
};

// ============================================
// ✅ generateSignature (RN_RISK style)
// ============================================
const generateSignature = (data) => {
  // signature နဲ့ timestamp ကိုဖယ်
  const f = {};
  const exclude = ["signature", "timestamp"];
  
  // keys တွေကို sort လုပ်ပြီး JSON string ဆောက်
  Object.keys(data).sort().forEach(function(k) {
    const v = data[k];
    if (v !== null && v !== '' && !exclude.includes(k)) {
      f[k] = v;
    }
  });
  
  const jstr = JSON.stringify(f);
  
  // MD5 hash တွက်ပြီး UPPERCASE အဖြစ်ပြောင်း
  return crypto.createHash('md5').update(jstr).digest('hex').toUpperCase();
};

// ============================================
// ✅ FIXED: signMd5Original for 777BIGWIN
// ============================================
const signMd5Original = (data) => {
  // signature နဲ့ timestamp ကိုဖယ်ထုတ်
  const dataCopy = { ...data };
  delete dataCopy.signature;
  delete dataCopy.timestamp;
  
  // keys တွေကို အက္ခရာစဉ်လိုက် sort လုပ်ပါ
  const sortedKeys = Object.keys(dataCopy).sort();
  
  // sorted object တည်ဆောက်ပါ
  const sortedObj = {};
  sortedKeys.forEach(key => {
    sortedObj[key] = dataCopy[key];
  });
  
  // JSON string အဖြစ်ပြောင်းပါ (spaces မပါဘဲ)
  const jsonStr = JSON.stringify(sortedObj);
  
  // MD5 hash တွက်ပြီး UPPERCASE အဖြစ်ပြောင်းပါ
  return crypto.createHash('md5').update(jsonStr).digest('hex').toUpperCase();
};

const computeUnitAmount = (amt) => {
  if (amt <= 0) return 1;
  
  const amtStr = amt.toString();
  const trailingZeros = amtStr.length - amtStr.replace(/0+$/, '').length;
  
  if (trailingZeros === 4) return 10000;
  if (trailingZeros === 3) return 1000;
  if (trailingZeros === 2) return 100;
  if (trailingZeros === 1) return 10;
  
  return Math.pow(10, amtStr.length - 1);
};

const getSelectMap = () => {
  return { "B": 13, "S": 14 };
};

const sendMessageWithRetry = async (chatId, text, replyMarkup = null, disableNotification = false) => {
  // Silent Mode စစ်ဆေးခြင်း
  const silentMode = userSilentMode[chatId] || false;
  const settings = userSettings[chatId] || {};
  
  // Silent Mode ဖြစ်နေရင် အချို့ message တွေ skip လုပ်မယ်
  if (silentMode) {
    const silentKeywords = ["🏆 WIN", "⛔ LOSE", "🟢 WIN", "🔴 LOSE", "🎮", "BET:"];
    const isSilentMessage = silentKeywords.some(keyword => text.includes(keyword));
    
    if (isSilentMessage && !settings.running) {
      log('INFO', `🔇 Silent Mode: Skipping message to ${chatId}: ${text.substring(0, 50)}...`);
      return true;
    }
  }
  
  if (FAST_MODE && (text.includes("🎮") || text.includes("BET:") || text.includes("WIN") || text.includes("LOSE"))) {
    try {
      await bot.sendMessage(chatId, text, { 
        reply_markup: replyMarkup,
        parse_mode: 'HTML',
        disable_notification: silentMode || disableNotification
      });
      log('INFO', `📨 Fast message sent to ${chatId} (Silent: ${silentMode})`);
      return true;
    } catch (error) {
      // ⚠️ 403 error ဆိုရင် user က bot ကို block ထားတာ
      if (error.response && error.response.statusCode === 403) {
        log('WARNING', `🚫 User ${chatId} has blocked the bot. Removing from system...`);
        
        // User data တွေကိုဖျက်မယ်
        delete userSessions[chatId];
        delete userSettings[chatId];
        delete userTemp[chatId];
        delete userStats[chatId];
        delete userPendingBets[chatId];
        delete userWaitingForResult[chatId];
        delete userSilentMode[chatId];
        delete userVirtualMode[chatId];
        delete userVirtualBalance[chatId];
        delete userProfitMessageId[chatId];
        delete userLastProfit[chatId];
        delete userCommandLocks[chatId];
        delete userStopInitiated[chatId];
        
        // Key ရှိရင်လည်းဖျက်မယ်
        if (userKeys && userKeys[chatId]) {
          delete userKeys[chatId];
        }
        
        // Banned list ထဲထည့်မယ်
        bannedUsers.add(chatId);
        
        log('INFO', `✅ User ${chatId} removed from system (blocked bot)`);
      }
      return false;
    }
  }
  
  for (let attempt = 0; attempt < MAX_TELEGRAM_RETRIES; attempt++) {
    try {
      await bot.sendMessage(chatId, text, { 
        reply_markup: replyMarkup,
        parse_mode: 'HTML',
        disable_notification: silentMode || disableNotification
      });
      log('INFO', `📨 Message sent to ${chatId} (Silent: ${silentMode})`);
      return true;
    } catch (error) {
      log('ERROR', `❌ Failed to send message to ${chatId}, attempt ${attempt + 1}/${MAX_TELEGRAM_RETRIES}: ${error.message}`);
      
      // ⚠️ 403 error ဆိုရင် user က bot ကို block ထားတာ
      if (error.response && error.response.statusCode === 403) {
        log('WARNING', `🚫 User ${chatId} has blocked the bot. Removing from system...`);
        
        // User data တွေကိုဖျက်မယ်
        delete userSessions[chatId];
        delete userSettings[chatId];
        delete userTemp[chatId];
        delete userStats[chatId];
        delete userPendingBets[chatId];
        delete userWaitingForResult[chatId];
        delete userSilentMode[chatId];
        delete userVirtualMode[chatId];
        delete userVirtualBalance[chatId];
        delete userProfitMessageId[chatId];
        delete userLastProfit[chatId];
        delete userCommandLocks[chatId];
        delete userStopInitiated[chatId];
        
        // Key ရှိရင်လည်းဖျက်မယ်
        if (userKeys && userKeys[chatId]) {
          delete userKeys[chatId];
        }
        
        // Banned list ထဲထည့်မယ်
        bannedUsers.add(chatId);
        
        log('INFO', `✅ User ${chatId} removed from system (blocked bot)`);
        return false;
      }
      
      if (attempt < MAX_TELEGRAM_RETRIES - 1) {
        await setTimeout(TELEGRAM_RETRY_DELAY);
        continue;
      }
      
      return false;
    }
  }
  
  return false;
};

const checkUserAuthorization = (platform, gameUserId) => {
  const allowedSet = getAllowedUsersSet(platform);
  
  if (SYSTEM_MODE === 'FREE') {
    return true;
  }
  
  if (SYSTEM_MODE === 'PREMIUM') {
    return allowedSet.has(gameUserId);
  }
  
  return true;
};

const broadcastMessage = async (message, adminId) => {
  const allUsers = Object.keys(userSessions);
  let successCount = 0;
  let failCount = 0;
  
  log('INFO', `📢 Starting broadcast to ${allUsers.length} users`);
  
  for (const userId of allUsers) {
    try {
      await sendMessageWithRetry(userId, `📢 Broadcast Message:\n\n${message}`);
      successCount++;
      log('INFO', `📨 Broadcast sent to user ${userId}`);
    } catch (error) {
      log('ERROR', `❌ Failed to broadcast to user ${userId}: ${error.message}`);
      failCount++;
    }
    
    await setTimeout(100);
  }

  const report = `📢 Broadcast Report\n\n🎄 Sent: ${successCount} users\n❌ Failed: ${failCount} users\n\nTotal: ${allUsers.length} users`;
  await sendMessageWithRetry(adminId, report);
};

// ============================================
// MESSAGE FORMATTING
// ============================================

const formatLoginMessage = (platform, gameName) => {
  const modeInfo = SYSTEM_MODE === 'FREE' ? 
    "🔓 FREE MODE - All users welcome!" : 
    "🔒 PREMIUM MODE - Authorized users only";
  
  return `🎰 Selected: ${gameName}\n${modeInfo}\n\nNow please login with:\n\nLOGIN\nYourPhoneNumber\nYourPassword`;
};

const formatWelcomeMessage = () => {
  const modeLine = SYSTEM_MODE === 'FREE' ? 
    "🔓 FREE MODE" : 
    "🔒 PREMIUM MODE";

  return `🌟 HELLO WELCOME ALL USER

🎰 ALL LOTTERY BET BOT

⚡️ AUTO SYSTEM

${modeLine} 
├─ 🎯 Auto Bet
├─ 🤖 B&S Algorithm
└─ ⏳ 24/7 Active
├─ 👑 Admin: @EvilDenom
 
   🚀 START: Click 🔐 LOGIN 🔐`;
};

// ============================================
// 🔥 UPDATED: LOGIN SUCCESS FORMAT
// ============================================
const formatLoginSuccess = (config, userInfo, balance) => {
  const userNickname = userInfo.nickname || userInfo.username || 'User';
  const userIdDisplay = userInfo.user_id || 'N/A';
  const usernameDisplay = userInfo.username || 'N/A';
  const loginDate = userInfo.login_date ? new Date(userInfo.login_date).toLocaleString() : new Date().toLocaleString();
  const allowWithdraw = userInfo.is_allow_withdraw ? '✅ Yes' : '❌ No';
  
  let platformEmoji = '🎮';
  let siteName = config.GAME_NAME;
  
  if (config.GAME_NAME.includes('777')) {
    platformEmoji = '🟢';
  } else if (config.GAME_NAME.includes('CK')) {
    platformEmoji = '🔵';
  } else if (config.GAME_NAME.includes('6')) {
    platformEmoji = '🔴';
  }
  
  const message = 
`${platformEmoji}✅ LOGIN SUCCESSFUL! ${platformEmoji}

🌐 Site: ${siteName}
👤 User Information:
├─ 🆔 User ID: ${userIdDisplay}
├─ 📱 Username: ${usernameDisplay}
├─ 👤 Nickname: ${userNickname}
├─ 💰 Balance: ${(balance).toFixed(2)} Ks
├─ 📅 Login Date: ${loginDate}
└─ 🔓 Allow Withdraw: ${allowWithdraw}

${platformEmoji} Select your betting mode:
`;
  
  return message;
};
// ============================================
// 📸 SEND LOGIN SUCCESS WITH PLATFORM IMAGE
// ============================================
const sendLoginSuccessWithImage = async (chatId, config, userInfo, balance) => {
  try {
    const platform = config.GAME_NAME.includes('777') ? '777BIGWIN' : 
                     config.GAME_NAME.includes('CK') ? 'CKLOTTERY' : '6LOTTERY';
    
    const imageUrl = PLATFORM_BG_IMAGES[platform] || PLATFORM_BG_IMAGES['777BIGWIN'];
    const messageText = formatLoginSuccess(config, userInfo, balance);
    
    try {
      await bot.sendPhoto(chatId, imageUrl, {
        caption: messageText,
        parse_mode: 'HTML'
      });
      log('INFO', `📸 Login success image sent to user ${chatId} for ${platform}`);
    } catch (photoError) {
      log('WARNING', `⚠️ Could not send photo: ${photoError.message}`);
      await bot.sendMessage(chatId, messageText, { parse_mode: 'HTML' });
    }
    
    return true;
  } catch (error) {
    log('ERROR', `❌ sendLoginSuccessWithImage error: ${error.message}`);
    const messageText = formatLoginSuccess(config, userInfo, balance);
    await bot.sendMessage(chatId, messageText, { parse_mode: 'HTML' });
    return false;
  }
};

// ✅ ဒီအောက်က code ကိုထည့်ပါ
const formatBetMessage = (config, gameType, currentIssue, ch, amount, skipBetting) => {
  const betType = ch === 'B' ? 'BIG' : 'SMALL';
  const amountText = skipBetting ? '0' : (amount).toFixed(2);
  
  return `🎲 BET PLACED 🎲
🎮 ${gameType} : ${currentIssue}
📌 Bet: ${betType} ${amountText} KS
💸 Platform: ${config.GAME_NAME}`;
};

const formatWinMessage = (amount, bigSmall, number, balance, profit) => {
  return `├─💰 WIN +${(amount).toFixed(2)} KS
│
├─📠 Result: ${bigSmall} (${number})
├─💵 Balance: ${(balance).toFixed(2)} KS
└─🏆 Total Profit: ${profit >= 0 ? '+' : ''}${profit.toFixed(2)} KS`;
};

const formatLoseMessage = (amount, bigSmall, number, balance, profit) => {
  return `├─⛔ LOSE -${(amount).toFixed(2)} KS
│
├─📠 Result: ${bigSmall} (${number})
├─💵 Balance: ${(balance).toFixed(2)} KS
└─🏆 Total Profit: ${profit >= 0 ? '+' : ''}${profit.toFixed(2)} KS`;
};

// ============================================
// 📊 UPDATED: ACCOUNT INFO MESSAGE (WITH VIRTUAL MODE)
// ============================================
const formatInfoMessage = (config, userInfo, settings, currentBalance, gameType, userId) => {
  // Strategy Display
  let strategyDisplay = "❌ NOT SELECTED";
  const strategy = settings.strategy;
  
  if (!strategy) {
    strategyDisplay = "❌ NOT SELECTED";
  } else if (strategy === "QUANTUM_BRAIN") {
    strategyDisplay = "🧠 QUANTUM BRAIN";
  } else if (strategy === "HYPER_DIMENSIONAL") {
    strategyDisplay = "🌌 HYPER DIMENSIONAL";
  } else if (strategy === "API_RULE") {
    strategyDisplay = "📟 API RULE";
  } else if (strategy === "RULEJACK") {
    strategyDisplay = "📟 RULEJACK";
  } else if (strategy === "RNG_SYSTEM") {
    strategyDisplay = "🤖 RNG SYSTEM";
  } else if (strategy === "APICODE") {
    strategyDisplay = "🤖 APICODE";
  } else if (strategy === "US_AI") {
    strategyDisplay = "🇺🇸 US AI";
  } else if (strategy === "UK_AI") {
    strategyDisplay = "🇬🇧 UK AI";
  } else if (strategy === "JAPAN_AI") {
    strategyDisplay = "🇯🇵 JAPAN AI";
  } else if (strategy === "GERMANY_AI") {
    strategyDisplay = "🇩🇪 GERMANY AI";
  } else if (strategy === "RUSSIA_AI") {
    strategyDisplay = "🇷🇺 RUSSIA AI";
  } else if (strategy === "ISRAEL_AI") {
    strategyDisplay = "🇮🇱 ISRAEL AI";
  } else if (strategy === "CHINA_AI") {
    strategyDisplay = "🇨🇳 CHINA AI";
  } else if (strategy === "SNIPER") {
    strategyDisplay = "🎯 SNIPER";
  } else if (strategy === "SNIPER_V1") {
    strategyDisplay = "🔫 SNIPER V1";
  } else if (strategy === "SNIPER_V2") {
    strategyDisplay = "🔫 SNIPER V2";
  } else if (strategy === "EVILDEMON") {
    strategyDisplay = "☠️ EVILDEMON";
  } else if (strategy === "WAIT2356") {
    strategyDisplay = "⏳ WAIT2356";
  } else if (strategy === "BS_ORDER") {
    strategyDisplay = "📊 BS ORDER";
  } else if (strategy === "TREND_FOLLOWER") {
    strategyDisplay = "📈 TREND FOLLOWER";
  } else if (strategy === "PATTERN_MATCHER") {
    strategyDisplay = "🎯 PATTERN MATCHER";
  } else if (strategy === "ENSEMBLE") {
    strategyDisplay = "🧠 ENSEMBLE";
  } else if (strategy === "ADAPTIVE_AI") {
    strategyDisplay = "🤖 ADAPTIVE AI";
  } else if (strategy === "ML") {
    strategyDisplay = "📊 MACHINE LEARNING";
  } else if (strategy === "AI_PRO_PLUS") {
    strategyDisplay = "🧠 AI PRO+";
  } else {
    strategyDisplay = `❓ ${strategy}`;
  }
  
  // Betting Strategy Display
  const bettingStrategy = settings.betting_strategy || "MARTINGALE";
  let bettingDisplay = "📉 MARTINGALE";
  if (bettingStrategy === "ANTI-MARTINGALE") bettingDisplay = "📈 ANTI-MARTINGALE";
  else if (bettingStrategy === "D'ALEMBERT") bettingDisplay = "⚖️ D'ALEMBERT";
  
  // Bet Sizes Display
  const betSizes = settings.bet_sizes || [];
  const betSizesDisplay = betSizes.length > 0 ? betSizes.join(' - ') + ' Ks' : 'Not Set';
  
  // ============================================
  // 🔥 VIRTUAL MODE CHECK
  // ============================================
  const isVirtual = userVirtualMode && userVirtualMode[userId] === true;
  
  let modeDisplay = '⚡ Real Mode';
  let balanceText = `${(currentBalance || 0).toFixed(2)} Ks`;
  
  if (isVirtual) {
    const virtualBal = getVirtualBalance(userId) || 0;
    modeDisplay = '🎮 Virtual Mode';
    balanceText = `${virtualBal.toFixed(2)} Ks (Virtual)`;
  }
  
  // Platform Emoji
  let platformEmoji = '🎮';
  let siteName = config.GAME_NAME;
  if (config.GAME_NAME.includes('777')) platformEmoji = '🟢';
  else if (config.GAME_NAME.includes('CK')) platformEmoji = '🔵';
  else if (config.GAME_NAME.includes('6')) platformEmoji = '🔴';
  
  const userNickname = userInfo?.nickname || userInfo?.username || 'User';
  const userIdDisplay = userInfo?.user_id || 'N/A';
  const usernameDisplay = userInfo?.username || 'N/A';
  
  // Risk Settings
  const entryLayer = settings.layer_limit || 'Disabled';
  const slLayer = settings.sl_limit || 'Disabled';
  const profitTarget = settings.target_profit ? `${settings.target_profit.toFixed(2)} Ks` : 'Not Set';
  const stopLoss = settings.stop_loss ? `${settings.stop_loss.toFixed(2)} Ks` : 'Not Set';
  
  // Bot Status
  const running = settings.running ? '🟢 Running' : '🔴 Stopped';
  
  // Build Message
  const message = 
`📊 Bot Configuration & Stats

👤 User Info:
├─ Site: ${platformEmoji} ${siteName}
├─ ID: ${userIdDisplay}
├─ Username: ${usernameDisplay}
├─ Nickname: ${userNickname}
└─ Balance: ${balanceText}

🎮 Game Settings:
├─ Game Type: ${gameType}
├─ Bet Type: Big/Small
├─ Strategy: ${strategyDisplay}
└─ Betting: ${bettingDisplay}

💰 Bet Wrager:
└─ ${betSizesDisplay}

⚙️ Risk Control:
├─ Entry Layer: ${entryLayer}
├─ SL Layer: ${slLayer}
├─ Profit Target: ${profitTarget}
└─ Stop Loss: ${stopLoss}

🎛 Mode:
└─ ${modeDisplay}

📈 Status:
└─ Bot: ${running}

━━━━━━━━━━━━━━━━━━━━━━
📱 Bot Version: 1.1
👨‍💻 Developer: @EvilDenom`;

  return message;
};

const formatUserStats = () => {
  const totalUsers = Object.keys(userSessions).length;
  const activeUsers = Object.values(userSettings).filter(s => s.running).length;
  const bannedCount = bannedUsers.size;
  const inactiveUsers = totalUsers - activeUsers;
  
  const modeStatus = SYSTEM_MODE === 'FREE' ? 
    "🔓 FREE MODE - Open Access" : 
    "🔒 PREMIUM MODE - Restricted";
  
  return (
    `📊 SYSTEM STATISTICS\n` +
    `════════════════════════\n` +
    `${modeStatus}\n` +
    `════════════════════════\n` +
    `👥 Total Users: ${totalUsers}\n` +
    `🟢 Active Users: ${activeUsers}\n` +
    `🔴 Banned Users: ${bannedCount}\n` +
    `⚫ Inactive Users: ${inactiveUsers}\n` +
    `════════════════════════`
  );
};

// ============================================
// API FUNCTIONS - COMPLETE REFERENCE IMPLEMENTATION
// ============================================


// ============================================
// ✅ generateSignature (RN_RISK style)
// ============================================
const generateSignature6Lottery = (data) => {
  // signature နဲ့ timestamp ကိုဖယ်
  const f = {};
  const exclude = ["signature", "timestamp"];
  
  // keys တွေကို sort လုပ်ပြီး JSON string ဆောက်
  Object.keys(data).sort().forEach(function(k) {
    const v = data[k];
    if (v !== null && v !== '' && !exclude.includes(k)) {
      f[k] = v;
    }
  });
  
  const jstr = JSON.stringify(f);
  
  // MD5 hash တွက်ပြီး UPPERCASE အဖြစ်ပြောင်း
  return crypto.createHash('md5').update(jstr).digest('hex').toUpperCase();
};

// ============================================
// ✅ FIXED: loginRequest for ALL PLATFORMS (777BIGWIN, CKLOTTERY, 6LOTTERY)
// ============================================
const loginRequest = async (platform, phone, password) => {
  const config = getPlatformConfig(platform);
  
  console.log(`[LOGIN] Starting login for ${platform} with phone: ${phone}`);
  
  // Platform အလိုက် session နဲ့ headers သတ်မှတ်
  let session;
  
  if (platform === '777BIGWIN') {
    session = axios.create({
      httpsAgent,
      timeout: 30000,
      headers: {
        "Content-Type": "application/json; charset=UTF-8",
        "Accept": "application/json, text/plain, */*",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
        "Origin": "https://777bigwingame.club",
        "Referer": "https://777bigwingame.club/"
      }
    });
    
    // 777BIGWIN login data with signature
    const loginData = {
      username: config.LOGIN_PREFIX + phone,
      pwd: password,
      phonetype: 1,
      logintype: "mobile",
      random: crypto.randomBytes(16).toString('hex')
    };
    
    // Signature တွက်
    const signature = signMd5Original(loginData);
    loginData.signature = signature;
    loginData.timestamp = Math.floor(Date.now() / 1000);
    
    console.log(`[777BIGWIN] Login Data:`, JSON.stringify(loginData));
    
    try {
      const response = await session.post(config.BASE_URL + "Login", loginData, { 
        timeout: 30000
      });
      
      console.log(`[777BIGWIN] Response Status: ${response.status}`);
      
      if (response.data && response.data.code === 0 && response.data.data) {
        const token = response.data.data.token || "";
        session.defaults.headers.common.Authorization = `Bearer ${token}`;
        console.log(`[777BIGWIN] Login SUCCESS!`);
        return [response.data, session];
      } else {
        console.log(`[777BIGWIN] Login FAILED:`, response.data);
        return [response.data, null];
      }
    } catch (error) {
      console.log(`[777BIGWIN] Login ERROR:`, error.message);
      return [{ code: -1, msg: error.message }, null];
    }
  }
// ===== CK LOTTERY LOGIN - WITH REAL BROWSER HEADERS =====
else if (platform === 'CKLOTTERY') {
  
  console.log(`[CKLOTTERY] Starting login via Telegram for phone: ${phone}`);
  
  // ဖုန်းနံပါတ် format ပြင်ဆင်
  let formattedPhone = phone.replace(/\s+/g, '');
  if (formattedPhone.startsWith('0')) {
    formattedPhone = formattedPhone.substring(1);
  }
  if (!formattedPhone.startsWith('95')) {
    formattedPhone = '95' + formattedPhone;
  }
  
  // ===== REAL BROWSER HEADERS (Chrome 122 on Windows 11) =====
  const session = axios.create({
    httpsAgent: new https.Agent({ 
      rejectUnauthorized: false,
      keepAlive: true,
      timeout: 60000
    }),
    timeout: 60000,
    headers: {
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
      "Accept-Encoding": "gzip, deflate, br",
      "Accept-Language": "en-US,en;q=0.9",
      "Cache-Control": "max-age=0",
      "Connection": "keep-alive",
      "Content-Type": "application/json;charset=UTF-8",
      "Host": "ckygjf6r.com",
      "Sec-Ch-Ua": '"Chromium";v="122", "Not(A:Brand";v="24", "Google Chrome";v="122"',
      "Sec-Ch-Ua-Mobile": "?0",
      "Sec-Ch-Ua-Platform": '"Windows"',
      "Sec-Fetch-Dest": "document",
      "Sec-Fetch-Mode": "navigate",
      "Sec-Fetch-Site": "none",
      "Sec-Fetch-User": "?1",
      "Upgrade-Insecure-Requests": "1",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
    }
  });

  // ===== RN_RISK STYLE SIGNATURE =====
  const timestamp10Digit = Math.floor(Date.now() / 1000);
  
  const loginData = {
    username: formattedPhone,
    pwd: password,
    phonetype: 1,
    logintype: "mobile",
    packId: "",
    deviceId: crypto.randomBytes(8).toString('hex'),
    language: 0,
    random: crypto.randomBytes(8).toString('hex'),
    timestamp: timestamp10Digit
  };

  // Signature generation
  const exclude = ["signature", "timestamp"];
  const filteredObj = {};
  Object.keys(loginData).sort().forEach(key => {
    const value = loginData[key];
    if (value !== null && value !== '' && !exclude.includes(key)) {
      filteredObj[key] = value;
    }
  });
  
  const jsonString = JSON.stringify(filteredObj);
  const signature = crypto.createHash('md5')
    .update(jsonString)
    .digest('hex')
    .toUpperCase();
  
  loginData.signature = signature;

  console.log(`[CKLOTTERY] Login via Telegram for user: ${formattedPhone}`);

  try {
    const response = await session.post("https://ckygjf6r.com/api/webapi/Login", loginData, {
      timeout: 60000
    });
    
    console.log(`[CKLOTTERY] Response Status:`, response.status);
    console.log(`[CKLOTTERY] Response Data:`, response.data);
    
    if (response.data && response.data.code === 0 && response.data.data) {
      const token = response.data.data.token || "";
      session.defaults.headers.common.Authorization = `Bearer ${token}`;
      console.log(`[CKLOTTERY] Login SUCCESS via Telegram!`);
      return [response.data, session];
    } else {
      console.log(`[CKLOTTERY] Login FAILED:`, response.data);
      
      // ===== FAILED ဖြစ်ရင် PROXY နဲ့ပြန်စမ်း =====
      console.log(`[CKLOTTERY] Retry with proxy...`);
      
      const freshProxies = [
        { host: '38.34.179.100', port: 8448, protocol: 'http' },
        { host: '38.145.203.96', port: 8448, protocol: 'http' },
        { host: '103.122.64.169', port: 8181, protocol: 'http' },
        { host: '103.110.11.218', port: 8080, protocol: 'http' }
      ];
      
      const randomIndex = Math.floor(Math.random() * freshProxies.length);
      const selectedProxy = freshProxies[randomIndex];
      
      console.log(`[CKLOTTERY] Using proxy: ${selectedProxy.host}:${selectedProxy.port}`);
      
      const proxySession = axios.create({
        httpsAgent: new https.Agent({ rejectUnauthorized: false }),
        timeout: 60000,
        proxy: {
          host: selectedProxy.host,
          port: selectedProxy.port,
          protocol: selectedProxy.protocol || 'http'
        },
        headers: {
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
          "Accept-Encoding": "gzip, deflate",
          "Accept-Language": "en-US,en;q=0.9",
          "Cache-Control": "no-cache",
          "Connection": "keep-alive",
          "Content-Type": "application/json;charset=UTF-8",
          "Host": "ckygjf6r.com",
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
        }
      });
      
      try {
        const proxyResponse = await proxySession.post("https://ckygjf6r.com/api/webapi/Login", loginData);
        if (proxyResponse.data && proxyResponse.data.code === 0 && proxyResponse.data.data) {
          const token = proxyResponse.data.data.token || "";
          proxySession.defaults.headers.common.Authorization = `Bearer ${token}`;
          console.log(`[CKLOTTERY] Login SUCCESS via Proxy!`);
          return [proxyResponse.data, proxySession];
        }
      } catch (proxyError) {
        console.log(`[CKLOTTERY] Proxy login error:`, proxyError.message);
      }
      
      return [response.data, null];
    }
  } catch (error) {
    console.log(`[CKLOTTERY] Login ERROR:`, error.message);
    
    if (error.response) {
      console.log(`[CKLOTTERY] Error Response Status:`, error.response.status);
      
      // 403 error ဆိုရင် proxy နဲ့ချက်ချင်းစမ်း
      if (error.response.status === 403) {
        console.log(`[CKLOTTERY] 403 Forbidden, retrying with proxy...`);
        
        const freshProxies = [
          { host: '38.34.179.100', port: 8448, protocol: 'http' },
          { host: '38.145.203.96', port: 8448, protocol: 'http' },
          { host: '103.122.64.169', port: 8181, protocol: 'http' }
        ];
        
        const randomIndex = Math.floor(Math.random() * freshProxies.length);
        const selectedProxy = freshProxies[randomIndex];
        
        const retrySession = axios.create({
          httpsAgent: new https.Agent({ rejectUnauthorized: false }),
          timeout: 60000,
          proxy: {
            host: selectedProxy.host,
            port: selectedProxy.port,
            protocol: selectedProxy.protocol || 'http'
          },
          headers: {
            "Accept": "application/json, text/plain, */*",
            "Content-Type": "application/json;charset=UTF-8",
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
            "Origin": "https://ckygjf6r.com",
            "Referer": "https://ckygjf6r.com/"
          }
        });
        
        try {
          const retryResponse = await retrySession.post("https://ckygjf6r.com/api/webapi/Login", loginData);
          if (retryResponse.data && retryResponse.data.code === 0 && retryResponse.data.data) {
            const token = retryResponse.data.data.token || "";
            retrySession.defaults.headers.common.Authorization = `Bearer ${token}`;
            console.log(`[CKLOTTERY] Login SUCCESS via proxy after 403!`);
            return [retryResponse.data, retrySession];
          }
        } catch (retryError) {
          console.log(`[CKLOTTERY] Proxy retry failed:`, retryError.message);
        }
      }
    }
    
    return [{ code: -1, msg: error.message }, null];
  }
}
else if (platform === '6LOTTERY') {
  // 6LOTTERY login (မူလအတိုင်းထား)
  session = axios.create({
    httpsAgent,
    timeout: 30000,
    headers: {
      "Content-Type": "application/json;charset=UTF-8",
      "Accept": "application/json, text/plain, */*",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:142.0) Gecko/20100101 Firefox/142.0",
      "Ar-Origin": "https://6win598.com",
      "Origin": "https://6win598.com",
      "Referer": "https://6win598.com/",
      "Accept-Language": "en-US,en;q=0.5"
    }
  });
  
  // 6LOTTERY login data
  const loginData = {
    username: config.LOGIN_PREFIX + phone,
    pwd: password,
    phonetype: 1,
    logintype: "mobile",
    packId: "",
    deviceId: crypto.randomBytes(16).toString('hex'),
    language: 7,
    random: crypto.randomBytes(16).toString('hex')
  };
  
  // signature ကို generateSignature နဲ့တွက်
  const signature = generateSignature(loginData);
  loginData.signature = signature;
  loginData.timestamp = Math.floor(Date.now() / 1000);
  
  console.log(`[6LOTTERY] Login Data:`, JSON.stringify(loginData));
  
  try {
    const response = await session.post(config.BASE_URL + "Login", loginData);
    
    if (response.data && response.data.code === 0 && response.data.data) {
      const tokenHeader = response.data.data.tokenHeader || "Bearer ";
      const token = response.data.data.token || "";
      session.defaults.headers.common.Authorization = `${tokenHeader}${token}`;
      return [response.data, session];
    } else {
      return [response.data, null];
    }
  } catch (error) {
    return [{ code: -1, msg: error.message }, null];
  }
}
  
  return [{ code: -1, msg: "Unknown platform" }, null];
};
// ============================================
// 🔐 PROCESS LOGIN FUNCTION
// ============================================
const processLogin = async (userId, chatId, platform, config, phone, password) => {
  try {
    // Format phone number
    let formattedPhone = phone;
    if (platform === '777BIGWIN' || platform === '6LOTTERY') {
      if (!formattedPhone.startsWith('95')) {
        formattedPhone = '95' + formattedPhone;
      }
    } else if (platform === 'CKLOTTERY') {
      formattedPhone = formattedPhone.replace(/\s+/g, '');
      if (formattedPhone.startsWith('0')) {
        formattedPhone = formattedPhone.substring(1);
      }
      if (!formattedPhone.startsWith('95')) {
        formattedPhone = '95' + formattedPhone;
      }
    }
    
    log('INFO', `🔐 Processing login for user ${userId} on ${platform} with phone: ${formattedPhone}`);
    
    // Call login API
    const [res, session] = await loginRequest(platform, formattedPhone, password);
    
    if (!session || res.code !== 0) {
      const errorMsg = res?.msg || 'Login failed';
      log('ERROR', `❌ Login failed for user ${userId}: ${errorMsg}`);
      await bot.sendMessage(chatId, 
        `❌ LOGIN FAILED\n\n` +
        `Platform: ${config.GAME_NAME}\n` +
        `Error: ${errorMsg}\n\n` +
        `Please check your credentials and try again.`,
        makeLoginKeyboard()
      );
      return false;
    }
    
    // Save session and user data
    userSessions[userId] = session;
    
    // Save credentials for refresh
    if (!userSettings[userId]) {
      userSettings[userId] = {};
    }
    userSettings[userId].platform = platform;
    userSettings[userId].phone = formattedPhone;
    userSettings[userId].password = password;
    
    if (!userTemp[userId]) {
      userTemp[userId] = {};
    }
    userTemp[userId].phone = formattedPhone;
    userTemp[userId].password = password;
    userTemp[userId].platform = platform;
    
    // Get user info
    const userInfo = await getUserInfo(session, platform, userId);
    
    // Get balance
    let balance = await getBalance(session, platform, userId);
    if (balance === null) {
      balance = 0;
    }
    
    // Initialize user stats
    if (!userStats[userId]) {
      userStats[userId] = {
        start_balance: balance,
        profit: 0
      };
    }
    
    // Send success message with image
    await sendLoginSuccessWithImage(chatId, config, userInfo || {}, balance);
    
    // Show main menu
    await bot.sendMessage(chatId, `🎉 Login successful! Use the menu below:`, 
      makeMainKeyboard(true, userId === ADMIN_ID)
    );
    
    log('INFO', `✅ Login successful for user ${userId} on ${platform}`);
    return true;
    
  } catch (error) {
    log('ERROR', `❌ processLogin error for user ${userId}: ${error.message}`);
    await bot.sendMessage(chatId, 
      `❌ LOGIN ERROR\n\n` +
      `Error: ${error.message}\n\n` +
      `Please try again.`,
      makeLoginKeyboard()
    );
    return false;
  }
};

// 2. Get User Info API
const getUserInfo = async (session, platform, userId) => {
  const config = getPlatformConfig(platform);
  const body = {
    language: platform === '6LOTTERY' ? 7 : 0,
    random: crypto.randomBytes(16).toString('hex')
  };
  
  if (platform === '6LOTTERY') {
    // generateSignature အစား generateSignature6Lottery သုံးပါ
    body.signature = generateSignature6Lottery(body);
  } else {
    body.signature = signMd5Original(body).toUpperCase();
  }
  
  body.timestamp = Math.floor(Date.now() / 1000);
  
  try {
    const response = await session.post(config.BASE_URL + "GetUserInfo", body, { timeout: 15000 });
    const res = response.data;
    
    if (res.code === 0 && res.data) {
      const info = {
        user_id: res.data.userId,
        username: res.data.userName,
        nickname: res.data.nickName,
        balance: res.data.amount,
        photo: res.data.userPhoto,
        login_date: res.data.userLoginDate,
        withdraw_count: res.data.withdrawCount,
        is_allow_withdraw: res.data.isAllowWithdraw === 1
      };
      
      userGameInfo[userId] = info;
      return info;
    }
  } catch (error) {
    log('ERROR', `❌ Get user info error for ${config.GAME_NAME}: ${error.message}`);
  }
  
  return null;
};

// ============================================
// 3. Get Game Issue API - FIXED FOR 6LOTTERY TRX
// ============================================
const getGameIssueRequest = async (session, platform, gameType = "TRX") => {
  const config = getPlatformConfig(platform);
  const typeId = getGameTypeId(platform, gameType);

  // 🔥 TRX အတွက် - platform အားလုံးမှာ GetTrxGameIssue ကိုသုံးရမယ်
  if (gameType === "TRX") {
    const body = {
      typeID: 13, // TRX type ID
      language: 0,
      random: crypto.randomBytes(16).toString('hex'),
      timestamp: Math.floor(Date.now() / 1000)
    };
    
    if (platform === '6LOTTERY') {
      body.signature = generateSignature6Lottery(body);
    } else {
      body.signature = signMd5Original(body).toUpperCase();
    }
    
    try {
      // ✅ GetTrxGameIssue endpoint ကိုသုံးပါ
      const response = await session.post(config.BASE_URL + "GetTrxGameIssue", body, { timeout: 15000 });
      
      if (response.data && response.data.code === 0) {
        const resData = response.data.data || {};
        
        // issueNumber ကို predraw ကနေယူ (အနာဂတ်ပွဲ)
        const predraw = resData.predraw || {};
        const issueNumber = predraw.issueNumber || 'N/A';
        const drawTime = predraw.drawTime || null;
        
        // settled က ထွက်ပြီးသားရလဒ်
        const settled = resData.settled || null;
        
        return {
          code: 0,
          data: {
            issueNumber: issueNumber,
            drawTime: drawTime,
            settled: settled,
            predraw: predraw
          }
        };
      } else {
        return { code: response.data?.code || -1, error: response.data?.msg || 'Unknown error' };
      }
    } catch (error) {
      log('ERROR', `❌ TRX getGameIssue error: ${error.message}`);
      return { code: -1, error: error.message };
    }
  }
  
  // ============================================
  // WINGO အတွက် (မူလအတိုင်း)
  // ============================================
  else {
    let language, random, endpoint;

    language = 7;
    random = crypto.randomBytes(16).toString('hex');
    endpoint = "GetGameIssue";

    const body = {
      typeID: typeId,
      language: language,
      random: random,
      timestamp: Math.floor(Date.now() / 1000)
    };

    if (platform === '6LOTTERY') {
      body.signature = generateSignature6Lottery(body);
    } else {
      body.signature = signMd5Original(body).toUpperCase();
    }

    try {
      const response = await session.post(config.BASE_URL + endpoint, body, { timeout: 15000 });
      
      if (response.data && response.data.code === 0) {
        if (response.data.data) {
          const issueNumber = response.data.data.issueNumber || 'N/A';
          const drawTime = response.data.data.drawTime || null;
          
          return {
            code: 0,
            data: {
              issueNumber: issueNumber,
              drawTime: drawTime,
              settled: null,
              predraw: null
            }
          };
        } else {
          return { code: -1, error: 'No data' };
        }
      } else {
        return { code: response.data?.code || -1, error: response.data?.msg || 'Unknown error' };
      }
    } catch (error) {
      log('ERROR', `❌ ${gameType} getGameIssue error: ${error.message}`);
      return { code: -1, error: error.message };
    }
  }
};

// 4. Get Wingo Game Results API - FIXED FOR ALL PLATFORMS
const getWingoGameResults = async (session, platform, gameType = "WINGO30S") => {
  const config = getPlatformConfig(platform);
  
  const typeId = getGameTypeId(platform, gameType);
  
  // Platform အလိုက် မတူညီတဲ့ body
  let body;
  
  if (platform === '6LOTTERY') {
    // 6LOTTERY WINGO အတွက် body - LOGIN မှာသုံးတဲ့ format အတိုင်း
    body = {
      "pageSize": 20,
      "typeId": typeId,
      "language": 7,
      "random": crypto.randomBytes(16).toString('hex'),
      "timestamp": Math.floor(Date.now() / 1000)
    };
  } else {
    // တခြား platform အတွက်
    body = {
      "pageSize": 20,
      "typeId": typeId,
      "language": 7,
      "random": crypto.randomBytes(16).toString('hex'),
      "timestamp": Math.floor(Date.now() / 1000)
    };
  }
  
  // Signature တွက်
  if (platform === '6LOTTERY') {
    // login မှာအလုပ်ဖြစ်တဲ့ function ကိုပဲသုံး
    body.signature = generateSignature6Lottery(body);
  } else {
    body.signature = signMd5Original(body).toUpperCase();
  }
  
  try {
    log('INFO', `📊 Fetching ${gameType} results from ${platform}...`);
    
    const response = await session.post(config.BASE_URL + "GetNoaverageEmerdList", body, { 
      timeout: 15000,
      validateStatus: function (status) {
        return status >= 200 && status < 500;
      }
    });
    
    if (response.status !== 200) {
      log('WARNING', `⚠️ ${gameType} results - HTTP ${response.status}`);
      return { code: -1, error: `HTTP ${response.status}` };
    }
    
    if (response.data) {
      if (response.data.code === 0) {
        if (response.data.data && response.data.data.list) {
          log('INFO', `✅ Got ${gameType} results: ${response.data.data.list.length} items`);
          return response.data;
        } else {
          log('WARNING', `⚠️ ${gameType} results - No list data`);
          return { code: -1, error: 'No list data' };
        }
      } else {
        log('WARNING', `⚠️ ${gameType} results error: ${response.data?.msg || 'Unknown'}, code: ${response.data?.code}`);
        return { code: response.data.code, error: response.data?.msg || 'Unknown error' };
      }
    } else {
      log('WARNING', `⚠️ ${gameType} results - No response data`);
      return { code: -1, error: 'No response data' };
    }
  } catch (error) {
    log('ERROR', `🧨 ERROR getting ${gameType} results: ${error.message}`);
    if (error.response) {
      log('ERROR', `Response status: ${error.response.status}`);
    }
    return { error: error.message, code: -1 };
  }
};

// 5. Place Bet API
const placeBetRequest = async (session, platform, issueNumber, selectType, unitAmount, betCount, gameType, userId) => {
  const config = getPlatformConfig(platform);
  
  const typeId = getGameTypeId(platform, gameType);
  
  let language, random, endpoint;
  
  if (gameType === "TRX") {
    language = 0;
    random = crypto.randomBytes(16).toString('hex');
    endpoint = "GameTrxBetting";
  } else {
    language = 7;
    random = crypto.randomBytes(16).toString('hex');
    endpoint = "GameBetting";
  }
  
  const betBody = {
    typeId: typeId,
    issuenumber: issueNumber,
    language: language,
    gameType: 2,
    amount: unitAmount,
    betCount: betCount,
    selectType: selectType,
    random: random,
    timestamp: Math.floor(Date.now() / 1000)
  };
  
  if (platform === '6LOTTERY') {
    betBody.signature = generateSignature6Lottery(betBody);
  } else {
    betBody.signature = signMd5Original(betBody).toUpperCase();
  }
  
  for (let attempt = 0; attempt < MAX_BET_RETRIES; attempt++) {
    try {
      const response = await session.post(config.BASE_URL + endpoint, betBody, { timeout: BET_API_TIMEOUT });
      const res = response.data;
      log('INFO', `🎯 Bet request for user ${userId}, ${config.GAME_NAME}, ${gameType}, issue ${issueNumber}, select_type ${selectType}, amount ${unitAmount * betCount}`);
      return res;
    } catch (error) {
      log('ERROR', `❌ Bet error for user ${userId}, attempt ${attempt + 1}: ${error.message}`);
      
      if (attempt < MAX_BET_RETRIES - 1) {
        await setTimeout(BET_RETRY_DELAY * 1000);
        continue;
      }
      return { error: error.message, code: -1 };
    }
  }
  return { error: "Failed after retries", code: -1 };
};

// ============================================
// 6. Get Game History API - FIXED FOR 6LOTTERY TRX
// ============================================
const getGameHistory = async (session, platform, gameType = "WINGO30S", userId = null) => {
  try {
    const config = getPlatformConfig(platform);
    
    // ============================================
    // 6LOTTERY TRX အတွက် သီးသန့်
    // ============================================
    if (platform === '6LOTTERY' && gameType === "TRX") {
      const body = {
        pageSize: 10,
        pageNo: 1,
        typed: "13",
        language: "7",
        random: crypto.randomBytes(16).toString('hex'),
        timestamp: Math.floor(Date.now() / 1000)
      };
      
      body.signature = generateSignature6Lottery(body);
      
      log('INFO', `📡 6LOTTERY TRX: Getting history from GetTRXNoaverageEmerdList`);
      
      const response = await session.post(
        config.BASE_URL + "GetTRXNoaverageEmerdList",
        body,
        {
          timeout: 15000,
          headers: {
            "Content-Type": "application/json;charset=UTF-8",
            "Accept": "application/json, text/plain, */*",
            "Ar-Origin": "https://www.6win577.com"
          }
        }
      );
      
      if (response.data && response.data.code === 0 && response.data.data) {
        const historyList = response.data.data.list || [];
        log('INFO', `✅ 6LOTTERY TRX: Got ${historyList.length} history items`);
        return historyList;
      } else {
        log('WARNING', `⚠️ 6LOTTERY TRX history error: ${response.data?.msg || 'Unknown'}`);
        return [];
      }
    }
    
    // ============================================
    // TRX for other platforms
    // ============================================
    if (gameType === "TRX") {
      const body = {
        pageSize: 20,
        typeId: 13,
        language: platform === '6LOTTERY' ? 7 : 0,
        random: crypto.randomBytes(16).toString('hex'),
        timestamp: Math.floor(Date.now() / 1000)
      };
      
      if (platform === '6LOTTERY') {
        body.signature = generateSignature6Lottery(body);
      } else {
        body.signature = signMd5Original(body).toUpperCase();
      }
      
      log('INFO', `📊 Fetching ${platform} TRX history...`);
      
      const endpoint = "GetTRXNoaverageEmerdList";
      const response = await session.post(config.BASE_URL + endpoint, body, { timeout: 15000 });
      
      if (response.data && response.data.code === 0 && response.data.data && response.data.data.list) {
        const historyList = response.data.data.list;
        log('INFO', `✅ Got TRX history: ${historyList.length} items`);
        return historyList;
      } else {
        log('WARNING', `⚠️ TRX history error: ${response.data?.msg || 'Unknown'}`);
        return [];
      }
    } 
    
    // ============================================
    // WINGO အတွက် (မူလအတိုင်း)
    // ============================================
    else {
      const typeId = getGameTypeId(platform, gameType);
      
      const body = {
        pageSize: 20,
        typeId: typeId,
        language: 7,
        random: crypto.randomBytes(16).toString('hex'),
        timestamp: Math.floor(Date.now() / 1000)
      };
      
      if (platform === '6LOTTERY') {
        body.signature = generateSignature6Lottery(body);
      } else {
        body.signature = signMd5Original(body).toUpperCase();
      }
      
      log('INFO', `📊 Fetching ${platform} ${gameType} history...`);
      
      const endpoint = "GetNoaverageEmerdList";
      const response = await session.post(config.BASE_URL + endpoint, body, { timeout: 15000 });
      
      if (response.data) {
        if (response.data.code === 0) {
          if (response.data.data && response.data.data.list) {
            const historyList = response.data.data.list;
            log('INFO', `✅ Got ${gameType} history: ${historyList.length} items`);
            return historyList;
          } else {
            log('WARNING', `⚠️ ${gameType} history - No list data`);
            return [];
          }
        } else {
          log('WARNING', `⚠️ ${gameType} history error: ${response.data?.msg || 'Unknown'}, code: ${response.data?.code}`);
          return [];
        }
      } else {
        log('WARNING', `⚠️ ${gameType} history - No response data`);
        return [];
      }
    }
  } catch (error) {
    log('ERROR', `🧨 ERROR fetching game history: ${error.message}`);
    return [];
  }
};

// ============================================
// 🔥 STRATEGY အားလုံးကို TRX နဲ့ WINGO အတွက် ပြင်ဆင်ပြီးသား (FULL FIX)
// ============================================

// ============================================
// 🧠 QUANTUM BRAIN Strategy - နောက်ဆုံးဂဏန်းတစ်လုံးတည်း
// ============================================
const getQuantumBrainPrediction = async (userId, platform, gameType = "TRX") => {
  try {
    const session = userSessions[userId];
    if (!session) {
      log('ERROR', `🧠 QUANTUM BRAIN: ❌ Session မရှိပါ user ${userId}`);
      return { result: Math.random() < 0.5 ? 'B' : 'S' };
    }

    // နောက်ဆုံးထွက်တဲ့ ဂဏန်းကိုယူမယ်
    let lastNumber;
    
    if (gameType === "TRX") {
      const currentData = await getCurrentTRXData(session, platform, userId);
      if (!currentData.success) {
        log('INFO', `🧠 QUANTUM BRAIN: ${gameType} - လက်ရှိဂဏန်းမရှိသေး၊ random သုံးမယ်`);
        return { result: Math.random() < 0.5 ? 'B' : 'S' };
      }
      lastNumber = currentData.number;
    } else {
      const history = await getGameHistory(session, platform, gameType, userId);
      if (!history || history.length === 0) {
        log('INFO', `🧠 QUANTUM BRAIN: ${gameType} - History မရှိပါ၊ random သုံးမယ်`);
        return { result: Math.random() < 0.5 ? 'B' : 'S' };
      }
      lastNumber = parseInt(history[0].number.toString(), 10) % 10;
    }

    // Quantum ဆုံးဖြတ်ချက် (ဂဏန်းပေါ်မူတည်)
    // စုံဂဏန်း (0,2,4,6,8) ဆိုရင် ဆန့်ကျင်ဘက်ထိုး
    // မ ဂဏန်း (1,3,5,7,9) ဆိုရင် အတူတူထိုး
    const isEven = lastNumber % 2 === 0;
    const bigSmall = lastNumber >= 5 ? 'B' : 'S';
    
    let prediction;
    if (isEven) {
      // စုံဂဏန်း → ဆန့်ကျင်ဘက်
      prediction = bigSmall === 'B' ? 'S' : 'B';
    } else {
      // မ ဂဏန်း → အတူတူ
      prediction = bigSmall;
    }
    
    log('INFO', `🧠 QUANTUM BRAIN: ${gameType} - နောက်ဆုံးဂဏန်း=${lastNumber} (${bigSmall}) → ${prediction}`);
    
    return { result: prediction };

  } catch (error) {
    log('ERROR', `🧠 QUANTUM BRAIN ERROR: ${error.message}`);
    return { result: Math.random() < 0.5 ? 'B' : 'S' };
  }
};

// ============================================
// 🌌 HYPER DIMENSIONAL Strategy - နောက်ဆုံးဂဏန်းတစ်လုံးတည်း
// ============================================
const getHyperDimensionalPrediction = async (userId, platform, gameType = "TRX") => {
  try {
    const session = userSessions[userId];
    if (!session) {
      log('ERROR', `🌌 HYPER DIMENSIONAL: ❌ Session မရှိပါ user ${userId}`);
      return { result: Math.random() < 0.5 ? 'B' : 'S' };
    }

    // နောက်ဆုံးထွက်တဲ့ ဂဏန်းကိုယူမယ်
    let lastNumber;
    
    if (gameType === "TRX") {
      const currentData = await getCurrentTRXData(session, platform, userId);
      if (!currentData.success) {
        log('INFO', `🌌 HYPER DIMENSIONAL: ${gameType} - လက်ရှိဂဏန်းမရှိသေး၊ random သုံးမယ်`);
        return { result: Math.random() < 0.5 ? 'B' : 'S' };
      }
      lastNumber = currentData.number;
    } else {
      const history = await getGameHistory(session, platform, gameType, userId);
      if (!history || history.length === 0) {
        log('INFO', `🌌 HYPER DIMENSIONAL: ${gameType} - History မရှိပါ၊ random သုံးမယ်`);
        return { result: Math.random() < 0.5 ? 'B' : 'S' };
      }
      lastNumber = parseInt(history[0].number.toString(), 10) % 10;
    }

    // ဂဏန်းအလိုက် ဆုံးဖြတ်
    let prediction;
    if (lastNumber >= 8) {
      prediction = 'B'; // 8,9 → BIG
    } else if (lastNumber <= 1) {
      prediction = 'S'; // 0,1 → SMALL
    } else if (lastNumber >= 5) {
      prediction = 'S'; // 5,6,7 → SMALL
    } else {
      prediction = 'B'; // 2,3,4 → BIG
    }
    
    log('INFO', `🌌 HYPER DIMENSIONAL: ${gameType} - နောက်ဆုံးဂဏန်း=${lastNumber} → ${prediction}`);
    
    return { result: prediction };

  } catch (error) {
    log('ERROR', `🌌 HYPER DIMENSIONAL ERROR: ${error.message}`);
    return { result: Math.random() < 0.5 ? 'B' : 'S' };
  }
};

// ============================================
// 📟 API RULE Strategy (TRX) - Rule Code ကိုပဲကြည့်
// ============================================
const getAPIRulePrediction = async (userId, platform, gameType = "TRX") => {
  try {
    const session = userSessions[userId];
    if (!session) {
      log('ERROR', `📟 API RULE: ❌ Session မရှိပါ user ${userId}`);
      return { result: Math.random() < 0.5 ? 'B' : 'S' };
    }

    // TRX အတွက် လက်ရှိဂဏန်းကိုယူမယ်
    const currentData = await getCurrentTRXData(session, platform, userId);
    
    if (!currentData.success) {
      log('INFO', `📟 API RULE: ${gameType} - လက်ရှိဂဏန်းမရှိသေး၊ random သုံးမယ်`);
      return { result: Math.random() < 0.5 ? 'B' : 'S' };
    }
    
    const ruleCode = currentData.ruleCode;
    
    // Rule Code ထဲက ဂဏန်းတွေကိုယူမယ်
    const ruleNumbers = ruleCode.replace(/[^0-9]/g, '').split('').map(Number);
    
    // ဂဏန်းပေါင်းချက်
    const sum = ruleNumbers.reduce((a, b) => a + b, 0);
    const avg = sum / ruleNumbers.length;
    
    let prediction;
    if (sum % 2 === 0) {
      // ပေါင်းလဒ်စုံရင်
      prediction = avg > 4.5 ? 'B' : 'S';
    } else {
      // ပေါင်းလဒ်မ ရင်
      prediction = avg <= 4.5 ? 'B' : 'S';
    }
    
    log('INFO', `📟 API RULE: ${gameType} - Rule=${ruleCode}, ပေါင်းလဒ်=${sum}, ပျမ်းမျှ=${avg.toFixed(1)} → ${prediction}`);
    
    return { result: prediction };
    
  } catch (error) {
    log('ERROR', `📟 API RULE ERROR: ${error.message}`);
    return { result: Math.random() < 0.5 ? 'B' : 'S' };
  }
};

// ============================================
// 📟 RULEJACK Strategy - တစ်လုံးချင်းစစ်ပြီး မပါရင် အမြဲ Skip
// ============================================
const getRuleJackPrediction = async (userId, platform, gameType = "TRX") => {
  try {
    const session = userSessions[userId];
    if (!session) {
      log('ERROR', `📟 RULEJACK: ❌ Session မရှိပါ user ${userId}`);
      return { result: null, skip: true, reason: "Session မရှိပါ" };
    }

    // User ရဲ့ RULEJACK Map ကိုယူ
    const ruleMap = userSettings[userId]?.rulejack_map || {};

    // Rule မရှိရင် Skip
    if (Object.keys(ruleMap).length === 0) {
      log('INFO', `📟 RULEJACK: ⏭️ ${gameType} - Rule မရှိပါ၊ Skip`);
      return { result: null, skip: true, reason: "Rule မရှိပါ" };
    }

    // လက်ရှိဂဏန်းကိုယူမယ်
    let lastNumber, issueNumber;
    
    if (gameType === "TRX") {
      const currentData = await getCurrentTRXData(session, platform, userId);
      if (!currentData.success) {
        log('INFO', `📟 RULEJACK: ⏭️ ${gameType} - လက်ရှိဂဏန်းမရှိသေး`);
        return { result: null, skip: true, reason: "ဂဏန်းမရှိသေး" };
      }
      lastNumber = currentData.number;
      issueNumber = currentData.issueNumber;
    } else {
      const history = await getGameHistory(session, platform, gameType, userId);
      if (!history || history.length === 0) {
        log('INFO', `📟 RULEJACK: ⏭️ ${gameType} - History မရှိပါ`);
        return { result: null, skip: true, reason: "History မရှိပါ" };
      }
      lastNumber = parseInt(history[0].number.toString(), 10) % 10;
      issueNumber = history[0].issueNumber || "N/A";
    }

    // ============================================
    // ဂဏန်းက Rule ထဲမှာပါလားစစ်
    // ============================================
    if (ruleMap[lastNumber] !== undefined) {
      // ✅ ပါတယ် → သတ်မှတ်ထားတဲ့အတိုင်းထိုး
      const prediction = ruleMap[lastNumber];
      
      log('INFO', `📟 RULEJACK: ✅ ${gameType} - ဂဏန်း ${lastNumber} → ${prediction === 'B' ? 'BIG' : 'SMALL'} [ထိုးမယ်]`);
      
      // message ပို့ရန်
      if (userSettings[userId]?.running) {
        const betMessage = `📟 RULEJACK: 🎯 ${gameType}\n➡️ ဂဏန်း ${lastNumber} → ${prediction === 'B' ? 'BIG' : 'SMALL'}`;
        sendMessageWithRetry(userId, betMessage).catch(e => {});
      }
      
      return {
        result: prediction,
        skip: false,
        lastNumber: lastNumber,
        lastIssue: issueNumber
      };
    }

    // ❌ မပါဘူး → Skip (ဘယ်နှစ်ခါပဲကျကျ Skip)
    log('INFO', `📟 RULEJACK: ⏭️ ${gameType} - ဂဏန်း ${lastNumber} Rule ထဲမှာမပါ [Skip]`);
    
    // message ပို့ရန် (တစ်ခါမှ Skip message ပို့ချင်ရင်)
    if (userSettings[userId]?.running) {
      const skipMessage = `📟 RULEJACK: ⏭️ ${gameType}\n➡️ ဂဏန်း ${lastNumber} Rule ထဲမှာမပါ၊ Skipping...`;
      sendMessageWithRetry(userId, skipMessage).catch(e => {});
    }
    
    return {
      result: null,
      skip: true,
      reason: "Rule ထဲမှာမပါ",
      lastNumber: lastNumber,
      lastIssue: issueNumber
    };

  } catch (error) {
    log('ERROR', `📟 RULEJACK ERROR: ${error.message}`);
    return { result: null, skip: true, reason: "Error ဖြစ်သွားတယ်" };
  }
};

// ============================================
// 🤖 RNG SYSTEM Strategy - နောက်ဆုံးဂဏန်းတစ်လုံးတည်း
// ============================================
const getRNGSystemPrediction = async (userId, platform, gameType = "TRX") => {
  try {
    const session = userSessions[userId];
    if (!session) {
      log('ERROR', `🤖 RNG SYSTEM: ❌ Session မရှိပါ user ${userId}`);
      return { result: Math.random() < 0.5 ? 'B' : 'S' };
    }

    // နောက်ဆုံးထွက်တဲ့ ဂဏန်းကိုယူမယ်
    let lastNumber;
    let ruleCode = "";
    
    if (gameType === "TRX") {
      const currentData = await getCurrentTRXData(session, platform, userId);
      if (!currentData.success) {
        log('INFO', `🤖 RNG SYSTEM: ${gameType} - လက်ရှိဂဏန်းမရှိသေး၊ random သုံးမယ်`);
        return { result: Math.random() < 0.5 ? 'B' : 'S' };
      }
      lastNumber = currentData.number;
      ruleCode = currentData.ruleCode || "";
    } else {
      const history = await getGameHistory(session, platform, gameType, userId);
      if (!history || history.length === 0) {
        log('INFO', `🤖 RNG SYSTEM: ${gameType} - History မရှိပါ၊ random သုံးမယ်`);
        return { result: Math.random() < 0.5 ? 'B' : 'S' };
      }
      lastNumber = parseInt(history[0].number.toString(), 10) % 10;
    }

    // Rule Code ကို seed အဖြစ်သုံးမယ် (TRX အတွက်)
    let seed = lastNumber;
    if (ruleCode) {
      for (let i = 0; i < ruleCode.length; i++) {
        seed += ruleCode.charCodeAt(i);
      }
    }
    
    // Pseudo-random number generator
    const rng = (seed * 9301 + 49297) % 233280;
    const random = rng / 233280;
    
    const prediction = random < 0.5 ? 'B' : 'S';
    
    log('INFO', `🤖 RNG SYSTEM: ${gameType} - နောက်ဆုံးဂဏန်း=${lastNumber}, Seed=${seed} → ${prediction}`);
    
    return { result: prediction };

  } catch (error) {
    log('ERROR', `🤖 RNG SYSTEM ERROR: ${error.message}`);
    return { result: Math.random() < 0.5 ? 'B' : 'S' };
  }
};

// ============================================
// 🔫 SNIPER Strategy - Message တစ်ကြောင်းတည်း
// ============================================
const getSniperPrediction = async (userId, platform, gameType = "TRX") => {
  try {
    const session = userSessions[userId];
    if (!session) {
      log('ERROR', `🔫 SNIPER: ❌ Session မရှိပါ user ${userId}`);
      return { result: null, skip: true, reason: "Session မရှိပါ" };
    }

    if (!userSettings[userId].sniper_state) {
      userSettings[userId].sniper_state = {
        last_numbers: [],
        last_skipped_pattern: null,
        last_skipped_issue: null
      };
    }

    let lastNumber, issueNumber;
    
    if (gameType === "TRX") {
      const currentData = await getCurrentTRXData(session, platform, userId);
      if (!currentData.success) {
        return { result: null, skip: true, reason: "ဂဏန်းမရှိသေး" };
      }
      lastNumber = currentData.number;
      issueNumber = currentData.issueNumber;
    } else {
      const history = await getGameHistory(session, platform, gameType, userId);
      if (!history || history.length === 0) {
        return { result: null, skip: true, reason: "History မရှိပါ" };
      }
      lastNumber = parseInt(history[0].number.toString(), 10) % 10;
      issueNumber = history[0].issueNumber || "N/A";
    }

    const state = userSettings[userId].sniper_state;
    state.last_numbers.unshift(lastNumber);
    if (state.last_numbers.length > 10) state.last_numbers.pop();

    const formula = {
      '00': 'B', '02': 'B', '03': 'S', '56': 'S', '59': 'S',
      '69': 'B', '93': 'S', '96': 'S', '18': 'S', '47': 'B',
      '24': 'B', '35': 'S', '67': 'B', '78': 'S', '89': 'B'
    };

    // ၂လုံးတွဲရှာ
    if (state.last_numbers.length >= 2) {
      const twoDigitKey = `${state.last_numbers[1]}${state.last_numbers[0]}`;
      if (formula[twoDigitKey] !== undefined) {
        const prediction = formula[twoDigitKey];
        
        // ✅ BET - message တစ်ကြောင်းပဲပို့
        if (userSettings[userId]?.running) {
          const betMessage = `🔫 SNIPER: 🎯 ${gameType}\n➡️ Next: ${prediction === 'B' ? 'BIG' : 'SMALL'}`;
          sendMessageWithRetry(userId, betMessage).catch(e => {});
        }
        
        return { result: prediction, skip: false };
      }
    }

    // ❌ SKIP - message တစ်ကြောင်းပဲပို့
    if (userSettings[userId]?.running && state.last_skipped_issue !== issueNumber) {
      const skipMessage = `🔫 SNIPER: ⏭️ ${gameType} - ပုံစံမတွေ့ပါ၊ Skipping...`;
      sendMessageWithRetry(userId, skipMessage).catch(e => {});
      state.last_skipped_issue = issueNumber;
    }

    return { result: null, skip: true, reason: "ပုံစံမတွေ့ပါ" };

  } catch (error) {
    log('ERROR', `🔫 SNIPER ERROR: ${error.message}`);
    return { result: null, skip: true, reason: "Error" };
  }
};
// ============================================
// 🔫 SNIPER V1 Strategy - Message တစ်ကြောင်းတည်း
// ============================================
const getSniperV1Prediction = async (userId, platform, gameType = "TRX") => {
  try {
    const session = userSessions[userId];
    if (!session) {
      log('ERROR', `🔫 SNIPER V1: ❌ Session မရှိပါ user ${userId}`);
      return { result: null, skip: true, reason: "Session မရှိပါ" };
    }

    if (!userSettings[userId].sniper_v1_state) {
      userSettings[userId].sniper_v1_state = {
        last_numbers: [],
        last_skipped_number: null,
        last_skipped_issue: null
      };
    }

    let lastNumber, issueNumber;
    
    if (gameType === "TRX") {
      const currentData = await getCurrentTRXData(session, platform, userId);
      if (!currentData.success) {
        return { result: null, skip: true, reason: "ဂဏန်းမရှိသေး" };
      }
      lastNumber = currentData.number;
      issueNumber = currentData.issueNumber;
    } else {
      const history = await getGameHistory(session, platform, gameType, userId);
      if (!history || history.length === 0) {
        return { result: null, skip: true, reason: "History မရှိပါ" };
      }
      lastNumber = parseInt(history[0].number.toString(), 10) % 10;
      issueNumber = history[0].issueNumber || "N/A";
    }

    const state = userSettings[userId].sniper_v1_state;
    state.last_numbers.unshift(lastNumber);
    if (state.last_numbers.length > 10) state.last_numbers.pop();

    const formula = { 5: 'S', 0: 'B', 2: 'B', 7: 'S' };

    if (formula[lastNumber] !== undefined) {
      const prediction = formula[lastNumber];
      
      // ✅ BET
      if (userSettings[userId]?.running) {
        const betMessage = `🔫 SNIPER V1: 🎯 ${gameType}\n➡️ Next: ${prediction === 'B' ? 'BIG' : 'SMALL'}`;
        sendMessageWithRetry(userId, betMessage).catch(e => {});
      }
      
      return { result: prediction, skip: false };
    }

    // ❌ SKIP
    if (userSettings[userId]?.running && state.last_skipped_issue !== issueNumber) {
      const skipMessage = `🔫 SNIPER V1: ⏭️ ${gameType} - ဂဏန်း ${lastNumber} မပါပါ၊ Skipping...`;
      sendMessageWithRetry(userId, skipMessage).catch(e => {});
      state.last_skipped_issue = issueNumber;
    }

    return { result: null, skip: true, reason: "Formula ထဲမှာမပါ" };

  } catch (error) {
    log('ERROR', `🔫 SNIPER V1 ERROR: ${error.message}`);
    return { result: null, skip: true, reason: "Error" };
  }
};
// ============================================
// 🔫 SNIPER V2 Strategy - Message တစ်ကြောင်းတည်း
// ============================================
const getSniperV2Prediction = async (userId, platform, gameType = "TRX") => {
  try {
    const session = userSessions[userId];
    if (!session) {
      log('ERROR', `🔫 SNIPER V2: ❌ Session မရှိပါ user ${userId}`);
      return { result: null, skip: true, reason: "Session မရှိပါ" };
    }

    // User ရဲ့ SNIPER V2 state ကိုစစ်
    if (!userSettings[userId].sniper_v2_state) {
      userSettings[userId].sniper_v2_state = {
        last_numbers: [],           // နောက်ဆုံးထွက်ခဲ့တဲ့ ဂဏန်းတွေ
        last_skipped_issue: null    // နောက်ဆုံး SKIP လုပ်ခဲ့တဲ့ ပွဲစဉ် (Message တစ်ကြောင်းပဲပို့ဖို့)
      };
    }

    // နောက်ဆုံးထွက်တဲ့ ဂဏန်းကိုယူမယ်
    let lastNumber, prevNumber, prevPrevNumber, issueNumber;
    
    if (gameType === "TRX") {
      // TRX အတွက် - history ကနေ နောက်ဆုံး ၃ ပွဲကိုယူမယ်
      const history = await getGameHistory(session, platform, gameType, userId);
      if (!history || history.length < 3) {
        log('INFO', `🔫 SNIPER V2: ⏭️ ${gameType} - History မလုံလောက် (လိုတာ ၃)`);
        return { result: null, skip: true, reason: "History မလုံလောက်" };
      }
      
      lastNumber = parseInt(history[0].number.toString(), 10) % 10;
      prevNumber = parseInt(history[1].number.toString(), 10) % 10;
      prevPrevNumber = parseInt(history[2].number.toString(), 10) % 10;
      issueNumber = history[0].issueNumber || "N/A";
    } else {
      // WINGO အတွက် - history ယူ
      const history = await getGameHistory(session, platform, gameType, userId);
      if (!history || history.length < 3) {
        log('INFO', `🔫 SNIPER V2: ⏭️ ${gameType} - History မလုံလောက် (လိုတာ ၃)`);
        return { result: null, skip: true, reason: "History မလုံလောက်" };
      }
      
      lastNumber = parseInt(history[0].number.toString(), 10) % 10;
      prevNumber = parseInt(history[1].number.toString(), 10) % 10;
      prevPrevNumber = parseInt(history[2].number.toString(), 10) % 10;
      issueNumber = history[0].issueNumber || "N/A";
    }

    // ============================================
    // နောက်ဆုံးထွက်ဂဏန်းတွေကို စုဆောင်းမယ်
    // ============================================
    
    const state = userSettings[userId].sniper_v2_state;
    
    // ဂဏန်းအသစ် (၃) လုံးကို သိမ်းမယ်
    state.last_numbers = [lastNumber, prevNumber, prevPrevNumber];
    
    log('INFO', `🔫 SNIPER V2: နောက်ဆုံးဂဏန်းများ = [${state.last_numbers.join(', ')}]`);

    // ============================================
    // SNIPER V2 Formula (၃လုံးတွဲ + ၂လုံးတွဲ)
    // ============================================
    
    const formula3Digit = {
      '068': 'B', '123': 'B', '128': 'B', '145': 'S', '166': 'S',
      '237': 'S', '279': 'S', '297': 'B', '321': 'B', '332': 'B',
      '344': 'B', '345': 'B', '353': 'B', '364': 'S', '368': 'B',
      '374': 'S', '376': 'B', '384': 'S', '387': 'B', '398': 'S',
      '417': 'B', '432': 'S', '445': 'B', '456': 'S', '459': 'B',
      '479': 'S', '484': 'S', '487': 'B', '492': 'S', '527': 'B',
      '529': 'B', '545': 'S', '556': 'B', '558': 'S', '579': 'B',
      '596': 'B', '597': 'B', '619': 'S', '620': 'S', '626': 'B',
      '630': 'S', '632': 'S', '644': 'S', '654': 'S', '664': 'S',
      '679': 'B', '692': 'B', '704': 'B', '713': 'B', '755': 'S',
      '765': 'S', '768': 'S', '769': 'B', '777': 'B', '781': 'S',
      '791': 'B', '792': 'S', '794': 'S', '804': 'B', '807': 'B',
      '818': 'S', '834': 'S', '840': 'B', '869': 'B', '872': 'B',
      '876': 'S', '879': 'S', '880': 'B', '884': 'S', '885': 'S',
      '890': 'S', '898': 'B', '902': 'S', '909': 'S', '912': 'B',
      '914': 'B', '921': 'B', '925': 'S', '929': 'S', '937': 'B',
      '939': 'S', '945': 'B', '949': 'B', '954': 'B', '956': 'S',
      '962': 'B', '968': 'S', '969': 'S', '974': 'B', '976': 'B',
      '979': 'B', '980': 'B', '981': 'B', '982': 'B', '986': 'B',
      '991': 'B', '992': 'S', '994': 'B', '995': 'B', '996': 'S'
    };
    
    const formula2Digit = {
      '00': 'S', '01': 'S', '02': 'S', '03': 'B', '04': 'S',
      '05': 'S', '06': 'S', '07': 'S', '08': 'S', '09': 'S',
      '10': 'B', '20': 'S', '30': 'S', '40': 'B', '50': 'S',
      '60': 'B', '70': 'B', '80': 'B', '90': 'S',
      '51': 'B', '52': 'B', '53': 'S', '54': 'S', '55': 'S',
      '56': 'B', '57': 'B', '58': 'S', '59': 'B',
      '15': 'S', '25': 'S', '35': 'S', '45': 'S', '65': 'S',
      '75': 'B', '85': 'S', '95': 'S'
    };

    // ============================================
    // အဆင့်ဆင့် ရှာဖွေခြင်း
    // ============================================
    
    let prediction = null;
    let foundLevel = null;
    let pattern = null;

    // အဆင့် ၁: ၃လုံးတွဲအရင်ရှာ
    const threeDigitKey = `${prevPrevNumber}${prevNumber}${lastNumber}`;
    if (formula3Digit[threeDigitKey] !== undefined) {
      prediction = formula3Digit[threeDigitKey];
      foundLevel = 3;
      pattern = threeDigitKey;
      log('INFO', `🔫 SNIPER V2: ၃လုံးတွဲတွေ့ ${threeDigitKey} → ${prediction}`);
    }

    // အဆင့် ၂: ၃လုံးတွဲမတွေ့ရင် ၂လုံးတွဲရှာ
    if (prediction === null) {
      const twoDigitKey = `${prevNumber}${lastNumber}`;
      if (formula2Digit[twoDigitKey] !== undefined) {
        prediction = formula2Digit[twoDigitKey];
        foundLevel = 2;
        pattern = twoDigitKey;
        log('INFO', `🔫 SNIPER V2: ၂လုံးတွဲတွေ့ ${twoDigitKey} → ${prediction}`);
      }
    }

    // တွေ့ပြီဆိုရင် BET
    if (prediction !== null) {
      const resultText = prediction === 'B' ? 'BIG' : 'SMALL';
      log('INFO', `🔫 SNIPER V2: ✅ ${gameType} - အဆင့် ${foundLevel} ပုံစံ:${pattern} → ${prediction}`);
      
      // ✅ BET - message တစ်ကြောင်းပဲပို့
      if (userSettings[userId] && userSettings[userId].running) {
        const levelEmoji = foundLevel === 3 ? '🔴' : '🟡';
        const betMessage = `🔫 SNIPER V2: 🎯 ${gameType}\n➡️ Next: ${resultText} [${levelEmoji} အဆင့် ${foundLevel}]`;
        sendMessageWithRetry(userId, betMessage).catch(e => {});
      }
      
      return { 
        result: prediction, 
        skip: false,
        foundLevel: foundLevel,
        pattern: pattern
      };
    }

    // ❌ မတွေ့ဘူးဆိုရင် SKIP - message တစ်ကြောင်းပဲပို့
    log('INFO', `🔫 SNIPER V2: ${gameType} - ပုံစံမတွေ့ပါ`);
    
    if (userSettings[userId] && userSettings[userId].running && state.last_skipped_issue !== issueNumber) {
      const skipMessage = `🔫 SNIPER V2: ⏭️ ${gameType}\n❌ ပုံစံမတွေ့ပါ (${prevPrevNumber}${prevNumber}${lastNumber})၊ Skipping...`;
      sendMessageWithRetry(userId, skipMessage).catch(e => {});
      state.last_skipped_issue = issueNumber; // ဒီပွဲစဉ်အတွက် message ပို့ပြီးမှတ်
    }
    
    return { 
      result: null, 
      skip: true, 
      reason: "ပုံစံမတွေ့ပါ"
    };

  } catch (error) {
    log('ERROR', `🔫 SNIPER V2 ERROR: ${error.message}`);
    
    if (userSettings[userId] && userSettings[userId].running) {      
      const errorMessage = `🔫 SNIPER V2: ❌ ${gameType} - Error, Skipping...`;
      sendMessageWithRetry(userId, errorMessage).catch(e => {});
    }
    
    return { result: null, skip: true, reason: "Error" };
  }
};
// ============================================
// ☠️ EVILDEMON Strategy - Message တစ်ကြောင်းတည်း
// ============================================
const getEvilDemonPrediction = async (userId, platform, gameType = "TRX") => {
  try {
    const session = userSessions[userId];
    if (!session) {
      log('ERROR', `☠️ EVILDEMON: ❌ Session မရှိပါ user ${userId}`);
      return { result: null, skip: true, reason: "Session မရှိပါ" };
    }

    if (!userSettings[userId].evildemon_state) {
      userSettings[userId].evildemon_state = {
        last_numbers: [],
        last_skipped_issue: null
      };
    }

    let lastNumber, issueNumber;
    
    if (gameType === "TRX") {
      const currentData = await getCurrentTRXData(session, platform, userId);
      if (!currentData.success) {
        return { result: null, skip: true, reason: "ဂဏန်းမရှိသေး" };
      }
      lastNumber = currentData.number;
      issueNumber = currentData.issueNumber;
    } else {
      const history = await getGameHistory(session, platform, gameType, userId);
      if (!history || history.length === 0) {
        return { result: null, skip: true, reason: "History မရှိပါ" };
      }
      lastNumber = parseInt(history[0].number.toString(), 10) % 10;
      issueNumber = history[0].issueNumber || "N/A";
    }

    const state = userSettings[userId].evildemon_state;
    state.last_numbers.unshift(lastNumber);
    if (state.last_numbers.length > 10) state.last_numbers.pop();

    // Formula တွေ (အတိုချုပ်)
    const formula3Digit = { '068': 'B', '123': 'B' /* ... */ };
    const formula2Digit = { '00': 'S', '01': 'S' /* ... */ };
    const formula1Digit = { 0: 'B', 1: 'S', 2: 'B', 3: 'B', 4: 'S', 5: 'S', 6: 'B', 7: 'B', 8: 'S', 9: 'S' };

    let prediction = null;
    let foundLevel = null;

    // အဆင့် ၁: ၃လုံးတွဲ
    if (state.last_numbers.length >= 3) {
      const key = `${state.last_numbers[2]}${state.last_numbers[1]}${state.last_numbers[0]}`;
      if (formula3Digit[key]) { prediction = formula3Digit[key]; foundLevel = 3; }
    }

    // အဆင့် ၂: ၂လုံးတွဲ
    if (!prediction && state.last_numbers.length >= 2) {
      const key = `${state.last_numbers[1]}${state.last_numbers[0]}`;
      if (formula2Digit[key]) { prediction = formula2Digit[key]; foundLevel = 2; }
    }

    // အဆင့် ၃: ၁လုံးတည်း
    if (!prediction) {
      prediction = formula1Digit[lastNumber];
      foundLevel = 1;
    }

    // ✅ BET
    if (userSettings[userId]?.running) {
      const betMessage = `☠️ EVILDEMON: 🎯 ${gameType}\n➡️ Next: ${prediction === 'B' ? 'BIG' : 'SMALL'} [အဆင့် ${foundLevel}]`;
      sendMessageWithRetry(userId, betMessage).catch(e => {});
    }

    return { result: prediction, skip: false };

  } catch (error) {
    log('ERROR', `☠️ EVILDEMON ERROR: ${error.message}`);
    return { result: Math.random() < 0.5 ? 'B' : 'S', skip: false };
  }
};

// ============================================
// ⏳ WAIT2356 Strategy - Message တစ်ကြောင်းတည်း
// ============================================
const getWait2356Prediction = async (userId, platform, gameType = "TRX") => {
  try {
    const session = userSessions[userId];
    if (!session) {
      log('ERROR', `⏳ WAIT2356: ❌ Session မရှိပါ user ${userId}`);
      return { result: null, skip: true, reason: "Session မရှိပါ" };
    }

    if (!userSettings[userId].wait2356_state) {
      userSettings[userId].wait2356_state = {
        last_numbers: [],
        last_skipped_number: null,
        last_skipped_issue: null
      };
    }

    let lastNumber, issueNumber;
    
    if (gameType === "TRX") {
      const currentData = await getCurrentTRXData(session, platform, userId);
      if (!currentData.success) {
        return { result: null, skip: true, reason: "ဂဏန်းမရှိသေး" };
      }
      lastNumber = currentData.number;
      issueNumber = currentData.issueNumber;
    } else {
      const history = await getGameHistory(session, platform, gameType, userId);
      if (!history || history.length === 0) {
        return { result: null, skip: true, reason: "History မရှိပါ" };
      }
      lastNumber = parseInt(history[0].number.toString(), 10) % 10;
      issueNumber = history[0].issueNumber || "N/A";
    }

    const state = userSettings[userId].wait2356_state;
    state.last_numbers.unshift(lastNumber);
    if (state.last_numbers.length > 10) state.last_numbers.pop();

    const formula = { 2: 'B', 3: 'B', 5: 'S', 6: 'S' };

    if (formula[lastNumber] !== undefined) {
      const prediction = formula[lastNumber];
      
      // ✅ BET
      if (userSettings[userId]?.running) {
        const betMessage = `⏳ WAIT2356: 🎯 ${gameType}\n➡️ Next: ${prediction === 'B' ? 'BIG' : 'SMALL'}`;
        sendMessageWithRetry(userId, betMessage).catch(e => {});
      }
      
      return { result: prediction, skip: false };
    }

    // ❌ SKIP
    if (userSettings[userId]?.running && state.last_skipped_issue !== issueNumber) {
      const skipMessage = `⏳ WAIT2356: ⏭️ ${gameType} - ဂဏန်း ${lastNumber} မပါပါ [2,3,5,6]၊ Skipping...`;
      sendMessageWithRetry(userId, skipMessage).catch(e => {});
      state.last_skipped_issue = issueNumber;
    }

    return { result: null, skip: true, reason: "Formula ထဲမှာမပါ" };

  } catch (error) {
    log('ERROR', `⏳ WAIT2356 ERROR: ${error.message}`);
    return { result: null, skip: true, reason: "Error" };
  }
};

// ============================================
// 📈 TREND FOLLOWER Strategy - နောက်ဆုံးဂဏန်းတစ်လုံးတည်း
// ============================================
const getTrendFollowerPrediction = async (userId, platform, gameType = "TRX") => {
  try {
    const session = userSessions[userId];
    if (!session) {
      log('ERROR', `📈 TREND FOLLOWER: ❌ Session မရှိပါ user ${userId}`);
      return { result: Math.random() < 0.5 ? 'B' : 'S' };
    }

    // နောက်ဆုံးထွက်တဲ့ ဂဏန်းကိုယူမယ်
    let lastNumber;
    let bigSmall;
    
    if (gameType === "TRX") {
      const currentData = await getCurrentTRXData(session, platform, userId);
      if (!currentData.success) {
        log('INFO', `📈 TREND FOLLOWER: ${gameType} - လက်ရှိဂဏန်းမရှိသေး၊ random သုံးမယ်`);
        return { result: Math.random() < 0.5 ? 'B' : 'S' };
      }
      lastNumber = currentData.number;
      bigSmall = currentData.bigSmall;
    } else {
      const history = await getGameHistory(session, platform, gameType, userId);
      if (!history || history.length === 0) {
        log('INFO', `📈 TREND FOLLOWER: ${gameType} - History မရှိပါ၊ random သုံးမယ်`);
        return { result: Math.random() < 0.5 ? 'B' : 'S' };
      }
      lastNumber = parseInt(history[0].number.toString(), 10) % 10;
      bigSmall = lastNumber >= 5 ? 'B' : 'S';
    }

    // Trend Follower: နောက်ဆုံးရလဒ်ကိုပဲ လိုက်ထိုး
    const result = bigSmall;
    
    log('INFO', `📈 TREND FOLLOWER: ${gameType} - နောက်ဆုံး=${bigSmall} (${lastNumber}) → ${result}`);
    
    return { result };

  } catch (error) {
    log('ERROR', `📈 TREND FOLLOWER ERROR: ${error.message}`);
    return { result: Math.random() < 0.5 ? 'B' : 'S' };
  }
};

// ============================================
// 🎯 PATTERN MATCHER Strategy - နောက်ဆုံးဂဏန်းတစ်လုံးတည်း
// ============================================
const getPatternMatcherPrediction = async (userId, platform, gameType = "TRX") => {
  try {
    const session = userSessions[userId];
    if (!session) {
      log('ERROR', `🎯 PATTERN MATCHER: ❌ Session မရှိပါ user ${userId}`);
      return { result: Math.random() < 0.5 ? 'B' : 'S' };
    }

    // နောက်ဆုံးထွက်တဲ့ ဂဏန်းကိုယူမယ်
    let lastNumber;
    
    if (gameType === "TRX") {
      const currentData = await getCurrentTRXData(session, platform, userId);
      if (!currentData.success) {
        log('INFO', `🎯 PATTERN MATCHER: ${gameType} - လက်ရှိဂဏန်းမရှိသေး၊ random သုံးမယ်`);
        return { result: Math.random() < 0.5 ? 'B' : 'S' };
      }
      lastNumber = currentData.number;
    } else {
      const history = await getGameHistory(session, platform, gameType, userId);
      if (!history || history.length === 0) {
        log('INFO', `🎯 PATTERN MATCHER: ${gameType} - History မရှိပါ၊ random သုံးမယ်`);
        return { result: Math.random() < 0.5 ? 'B' : 'S' };
      }
      lastNumber = parseInt(history[0].number.toString(), 10) % 10;
    }

    // ရိုးရှင်းတဲ့ pattern: စုံဂဏန်း/မ ဂဏန်း
    const isEven = lastNumber % 2 === 0;
    const result = isEven ? 'B' : 'S';
    
    log('INFO', `🎯 PATTERN MATCHER: ${gameType} - နောက်ဆုံးဂဏန်း=${lastNumber} (${isEven ? 'စုံ' : 'မ'}) → ${result}`);
    
    return { result };

  } catch (error) {
    log('ERROR', `🎯 PATTERN MATCHER ERROR: ${error.message}`);
    return { result: Math.random() < 0.5 ? 'B' : 'S' };
  }
};

// ============================================
// 🧠 ENSEMBLE Strategy - နောက်ဆုံးဂဏန်းတစ်လုံးတည်း
// ============================================
const getEnsemblePrediction = async (userId, platform, gameType = "TRX") => {
  try {
    // ရိုးရှင်းတဲ့ Strategy တွေကိုခေါ်မယ်
    const [trend, quantum] = await Promise.all([
      getTrendFollowerPrediction(userId, platform, gameType).catch(() => ({ result: null })),
      getQuantumBrainPrediction(userId, platform, gameType).catch(() => ({ result: null }))
    ]);
    
    const votes = [];
    if (trend.result) votes.push({ result: trend.result, weight: 1.5 });
    if (quantum.result) votes.push({ result: quantum.result, weight: 1.0 });
    
    if (votes.length === 0) {
      log('INFO', `🧠 ENSEMBLE: ${gameType} - မဲမလုံ၊ random သုံးမယ်`);
      return { result: Math.random() < 0.5 ? 'B' : 'S' };
    }
    
    let bigWeight = 0, smallWeight = 0;
    votes.forEach(v => {
      if (v.result === 'B') bigWeight += v.weight;
      else smallWeight += v.weight;
    });
    
    const result = bigWeight >= smallWeight ? 'B' : 'S';
    
    log('INFO', `🧠 ENSEMBLE: ${gameType} - ${votes.length} ခု၊ B=${bigWeight} S=${smallWeight} → ${result}`);
    
    return { result };

  } catch (error) {
    log('ERROR', `🧠 ENSEMBLE ERROR: ${error.message}`);
    return { result: Math.random() < 0.5 ? 'B' : 'S' };
  }
};


// ============================================
// 📊 MACHINE LEARNING Strategy - နောက်ဆုံးဂဏန်းတစ်လုံးတည်း
// ============================================
const getMLPrediction = async (userId, platform, gameType = "TRX") => {
  try {
    const session = userSessions[userId];
    if (!session) {
      log('ERROR', `📊 MACHINE LEARNING: ❌ Session မရှိပါ user ${userId}`);
      return { result: Math.random() < 0.5 ? 'B' : 'S' };
    }

    // နောက်ဆုံးထွက်တဲ့ ဂဏန်းကိုယူမယ်
    let lastNumber;
    
    if (gameType === "TRX") {
      const currentData = await getCurrentTRXData(session, platform, userId);
      if (!currentData.success) {
        log('INFO', `📊 MACHINE LEARNING: ${gameType} - လက်ရှိဂဏန်းမရှိသေး၊ random သုံးမယ်`);
        return { result: Math.random() < 0.5 ? 'B' : 'S' };
      }
      lastNumber = currentData.number;
    } else {
      const history = await getGameHistory(session, platform, gameType, userId);
      if (!history || history.length === 0) {
        log('INFO', `📊 MACHINE LEARNING: ${gameType} - History မရှိပါ၊ random သုံးမယ်`);
        return { result: Math.random() < 0.5 ? 'B' : 'S' };
      }
      lastNumber = parseInt(history[0].number.toString(), 10) % 10;
    }

    // အချိန်အလိုက် ခန့်မှန်း
    const now = new Date();
    const hour = now.getHours();
    const minute = now.getMinutes();
    const second = now.getSeconds();
    
    // Rule 1: စက္ကန့်ပေါ်မူတည်
    const secondRule = (second % 10) >= 5 ? 'B' : 'S';
    
    // Rule 2: User ID ပေါ်မူတည်
    const userIdLastDigit = userId % 10;
    const userIdRule = userIdLastDigit >= 5 ? 'B' : 'S';
    
    // Rule 3: Platform ပေါ်မူတည်
    let platformRule = 'B';
    if (platform === '777BIGWIN') {
      platformRule = (hour % 2 === 0) ? 'B' : 'S';
    } else if (platform === 'CKLOTTERY') {
      platformRule = (minute % 3 === 0) ? 'S' : 'B';
    } else if (platform === '6LOTTERY') {
      platformRule = (second % 2 === 0) ? 'B' : 'S';
    }
    
    // Rule 4: လက်ရှိဂဏန်းပေါ်မူတည်
    const lastNumberRule = lastNumber >= 5 ? 'B' : 'S';
    
    // မဲပေးစနစ်
    const votes = [
      { result: secondRule, weight: 6 },
      { result: userIdRule, weight: 5 },
      { result: platformRule, weight: 7 },
      { result: lastNumberRule, weight: 8 }
    ];
    
    let bigWeight = 0, smallWeight = 0;
    votes.forEach(vote => {
      if (vote.result === 'B') bigWeight += vote.weight;
      else smallWeight += vote.weight;
    });
    
    const result = bigWeight >= smallWeight ? 'B' : 'S';
    
    log('INFO', `📊 MACHINE LEARNING: ${gameType} → ${result} (B=${bigWeight}, S=${smallWeight})`);
    
    return { result };

  } catch (error) {
    log('ERROR', `📊 MACHINE LEARNING ERROR: ${error.message}`);
    return { result: Math.random() < 0.5 ? 'B' : 'S' };
  }
};

// ============================================
// 🧠 AI PRO+ STRATEGY - နောက်ဆုံးဂဏန်းတစ်လုံးတည်း
// ============================================
const getAIProPlusPrediction = async (userId, platform, gameType = "TRX") => {
  try {
    const session = userSessions[userId];
    if (!session) {
      log('ERROR', `🧠 AI PRO+: ❌ Session မရှိပါ user ${userId}`);
      return { result: Math.random() < 0.5 ? 'B' : 'S' };
    }

    // နိုင်ငံ AI (၇) နိုင်ငံကို ခေါ်မယ် (ဒါပေမယ့် သူတို့ကိုယ်တိုင်က history မလိုအောင် ပြင်ပြီးသား)
    const [
      usAI, ukAI, japanAI, germanyAI, russiaAI, israelAI, chinaAI
    ] = await Promise.allSettled([
      getUSAIPrediction(userId, platform, gameType),
      getUKAIPrediction(userId, platform, gameType),
      getJapanAIPrediction(userId, platform, gameType),
      getGermanyAIPrediction(userId, platform, gameType),
      getRussiaAIPrediction(userId, platform, gameType),
      getIsraelAIPrediction(userId, platform, gameType),
      getChinaAIPrediction(userId, platform, gameType)
    ]);

    const votes = [];
    
    const aiResults = [
      { name: 'USA', result: usAI, weight: 1.0 },
      { name: 'UK', result: ukAI, weight: 1.0 },
      { name: 'Japan', result: japanAI, weight: 1.0 },
      { name: 'Germany', result: germanyAI, weight: 1.0 },
      { name: 'Russia', result: russiaAI, weight: 1.0 },
      { name: 'Israel', result: israelAI, weight: 1.0 },
      { name: 'China', result: chinaAI, weight: 1.0 }
    ];

    for (const ai of aiResults) {
      if (ai.result.status === 'fulfilled' && ai.result.value) {
        const value = ai.result.value;
        if (value.result) {
          const confidence = value.confidence || 50;
          const voteWeight = ai.weight * (confidence / 50);
          votes.push({
            result: value.result,
            weight: voteWeight
          });
        }
      }
    }

    if (votes.length === 0) {
      log('WARNING', `🧠 AI PRO+: ${gameType} - နိုင်ငံ AI တစ်ခုမှ မရပါ၊ random သုံးမယ်`);
      return { result: Math.random() < 0.5 ? 'B' : 'S' };
    }

    let bigWeight = 0, smallWeight = 0;
    for (const vote of votes) {
      if (vote.result === 'B') bigWeight += vote.weight;
      else smallWeight += vote.weight;
    }

    const result = bigWeight >= smallWeight ? 'B' : 'S';
    
    log('INFO', `🧠 AI PRO+: ${gameType} - နိုင်ငံ ${votes.length}/၇ ခု၊ B=${bigWeight.toFixed(2)} S=${smallWeight.toFixed(2)} → ${result}`);

    return { result };

  } catch (error) {
    log('ERROR', `🧠 AI PRO+ ERROR: ${error.message}`);
    return { result: Math.random() < 0.5 ? 'B' : 'S' };
  }
};

// ============================================
// 📊 BS ORDER Strategy (TRX + WINGO)
// ============================================
const getBSOrderPrediction = (userId, gameType) => {
  try {
    const settings = userSettings[userId];
    if (!settings) {
      log('ERROR', `📊 BS ORDER: Settings မရှိပါ user ${userId}`);
      return { result: Math.random() < 0.5 ? 'B' : 'S' };
    }
    
    const pattern = settings.bs_pattern || [];
    if (pattern.length === 0) {
      log('ERROR', `📊 BS ORDER: ${gameType} - Pattern မရှိပါ`);
      return { result: Math.random() < 0.5 ? 'B' : 'S' };
    }
    
    let patternIndex = settings.bs_pattern_index || 0;
    const result = pattern[patternIndex];
    
    patternIndex++;
    if (patternIndex >= pattern.length) patternIndex = 0;
    settings.bs_pattern_index = patternIndex;
    
    log('INFO', `📊 BS ORDER: ${gameType} - ပုံစံအလိုက် → ${result} (နောက်တစ်ခါ index ${patternIndex})`);
    
    return { result };
    
  } catch (error) {
    log('ERROR', `📊 BS ORDER ERROR: ${error.message}`);
    return { result: Math.random() < 0.5 ? 'B' : 'S' };
  }
};
// ============================================
// ✅ FIXED: WIN/LOSE CHECKER (FROM DOLIVERBET.JS)
// ============================================

const winLoseChecker = async () => {
  log('INFO', "🎮 Win/lose checker started (FAST MODE)");
  
  while (true) {
    try {
      const checkPromises = Object.entries(userSessions).map(async ([userId, session]) => {
        if (!session) return;
        if (isUserBanned(userId)) return;
        
        const settings = userSettings[userId] ? userSettings[userId] : {};
        const platform = settings.platform ? settings.platform : '777BIGWIN';
        const gameType = settings.game_type || "TRX";
        const config = getPlatformConfig(platform);
        const isVirtual = userVirtualMode && userVirtualMode[userId] === true;
        
        if (!userPendingBets[userId] && !userSkippedBets[userId]) return;
        
        try {
          let data = [];

          if (gameType.includes("WINGO")) {
            // WINGO ရလဒ်တွေကိုယူမယ်
            const wingoRes = await getWingoGameResults(session, platform, gameType);
            
            if (!wingoRes || wingoRes.code !== 0) {
              log('WARNING', `⚠️ Failed to get ${gameType} results for user ${userId}: ${wingoRes?.error || 'Unknown error'}`);
              
              // Timeout စစ်ဆေး
              if (userPendingBets[userId]) {
                for (const period of Object.keys(userPendingBets[userId])) {
                  const betTime = settings?.bet_time?.[period] || 0;
                  const timeoutSeconds = gameType === "WINGO30S" ? 35 : 
                                        gameType === "WINGO1MIN" ? 65 : 
                                        gameType === "WINGO3MIN" ? 185 : 
                                        gameType === "WINGO5MIN" ? 305 : 60;

                  if (betTime > 0 && Date.now() / 1000 - betTime > timeoutSeconds) {
                    log('WARNING', `⚠️ Timeout for ${period}, marking as LOSE for user ${userId}`);
                    
                    const [betType, amount, isVirtualBet] = userPendingBets[userId][period] || [];
                    
                    // Virtual mode ဆိုရင် balance ကိုနုတ်ပြီးသား
                    if (isVirtualBet) {
                      log('INFO', `🎮 Virtual Timeout LOSE: Balance remains ${getVirtualBalance(userId)} Ks`);
                    }
                    
                    // Profit/Loss update
                    if (!userStats[userId]) {
                      userStats[userId] = { start_balance: 0, profit: 0 };
                    }
                    userStats[userId].profit -= amount;
                    
                    // Strategy update
                    if (!settings.skip_betting) {
                      const bettingStrategy = settings.betting_strategy || "MARTINGALE";
                      settings.consecutive_losses = (settings.consecutive_losses || 0) + 1;
                      settings.current_layer = (settings.current_layer || 0) + 1;
                      
                      if (bettingStrategy === "ANTI-MARTINGALE") {
                        settings.martin_index = 0;
                      } else if (bettingStrategy === "MARTINGALE") {
                        settings.martin_index = Math.min(
                          (settings.bet_sizes?.length || 1) - 1,
                          (settings.martin_index || 0) + 1
                        );
                      } else if (bettingStrategy === "D'ALEMBERT") {
                        settings.dalembert_units = (settings.dalembert_units || 1) + 1;
                      }
                      
                      const slLimit = settings.sl_limit;
                      if (slLimit && settings.consecutive_losses >= slLimit) {
                        settings.skip_betting = true;
                        log('INFO', `⛔ SL triggered for user ${userId}: ${settings.consecutive_losses} consecutive losses`);
                      }
                    }
                    
                    // Message ပို့
                    let currentBalance = 0;
                    if (isVirtualBet) {
                      currentBalance = getVirtualBalance(userId);
                    } else {
                      const session = userSessions[userId];
                      if (session) {
                        currentBalance = await getBalanceWithRetry(session, platform, userId) || 0;
                      }
                    }
                    
                    const totalProfit = userStats[userId] ? userStats[userId].profit : 0;
                    const profitSign = totalProfit >= 0 ? '+' : '';
                    
                    await bot.sendMessage(userId, 
                      `⏰ TIMEOUT LOSE\n` +
                      `📌 Period: ${period}\n` +
                      `📌 Result: Not found (Timeout)\n` +
                      `💰 Balance: ${currentBalance.toFixed(2)} Ks\n` +
                      `🏆 Total Profit: ${profitSign}${totalProfit.toFixed(2)} Ks`
                    );
                    
                    // Pending bet ကိုဖျက်
                    delete userPendingBets[userId][period];
                    
                    if (Object.keys(userPendingBets[userId]).length === 0) {
                      delete userPendingBets[userId];
                    }
                    
                    userWaitingForResult[userId] = false;
                  }
                }
              }
              return;
            }
            
            if (wingoRes.data && wingoRes.data.list) {
              data = wingoRes.data.list;
              log('INFO', `📊 Got ${data.length} ${gameType} results for user ${userId}`);
            }
          } else {
            // TRX အတွက် result ယူတဲ့နေရာ
            try {
              const issueRes = await getGameIssueRequest(session, platform, gameType);
              
              if (!issueRes || issueRes.code !== 0) {
                log('WARNING', `⚠️ TRX: Failed to get game issue for user ${userId}`);
                data = [];
              } else {
                if (issueRes.data && issueRes.data.settled && issueRes.data.settled.number) {
                  const settledData = issueRes.data.settled;
                  const number = parseInt(settledData.number.toString().slice(-1), 10);
                  const issueNumber = settledData.issueNumber || "N/A";
                  const bigSmall = number >= 5 ? "B" : "S";
                  
                  data = [{
                    issueNumber: issueNumber,
                    number: number,
                    bigSmall: bigSmall
                  }];
                  
                  log('INFO', `📊 TRX settled data found: Issue ${issueNumber} = ${number} (${bigSmall === 'B' ? 'BIG' : 'SMALL'})`);
                } else {
                  data = [];
                }
              }
            } catch (error) {
              log('ERROR', `❌ TRX win/lose check error: ${error.message}`);
              data = [];
            }
          }
          
          // ============================================
          // ✅ PENDING BETS ကိုစစ်ဆေးခြင်း
          // ============================================
          if (userPendingBets[userId] && data.length > 0) {
            log('INFO', `🔍 Checking ${Object.keys(userPendingBets[userId]).length} pending bets for user ${userId}`);
            
            for (const period of Object.keys(userPendingBets[userId])) {
              const settled = data.find(item => {
                const itemIssue = item.issueNumber || '';
                return itemIssue.toString() === period.toString();
              });
              
              if (settled && settled.number) {
                const [betType, amount, isVirtualBet] = userPendingBets[userId][period] || [];
                const number = parseInt(settled.number.toString().slice(-1), 10);
                const bigSmall = number >= 5 ? "BIG" : "SMALL";
                const isWin = (betType === "B" && bigSmall === "BIG") || (betType === "S" && bigSmall === "SMALL");
                
                log('INFO', `✅ Found result for ${period}: ${bigSmall} (${number}), isWin: ${isWin}`);
                
                // Clean up placed_bets
                if (settings && settings.placed_bets && settings.placed_bets[period]) {
                  delete settings.placed_bets[period];
                }
                
                // Virtual mode balance update
                if (isVirtual) {
                  const currentVirtualBalance = getVirtualBalance(userId);
                  if (isWin) {
                    const newBalance = currentVirtualBalance + amount + (amount * 0.96);
                    setVirtualBalance(userId, newBalance);
                  }
                }
                
                // Profit/Loss update
                if (!userStats[userId]) {
                  userStats[userId] = { start_balance: 0, profit: 0 };
                }
                
                if (isWin) {
                  userStats[userId].profit += amount * 0.96;
                } else {
                  userStats[userId].profit -= amount;
                }
                
                // Get current balance
                let currentBalance = 0;
                if (isVirtual) {
                  currentBalance = getVirtualBalance(userId);
                } else {
                  const session = userSessions[userId];
                  if (session) {
                    currentBalance = await getBalanceWithRetry(session, platform, userId) || 0;
                  }
                }
                
                const totalProfit = userStats[userId] ? userStats[userId].profit : 0;
                const profitSign = totalProfit >= 0 ? '+' : '';
                
                // Result message
                const resultMessage = isWin ? 
                  `🥇🎖🏆VICTORY🏆🎖🥇\n🎮 ${gameType} : ${period}\n📊 Result: ${bigSmall}--(${number})\n💸 Balance: ${currentBalance.toFixed(2)} Ks\n🏆 Total Profit: ${profitSign}${totalProfit.toFixed(2)} Ks` :
                  `💔🥀LOSE🥀💔\n🎮 ${gameType} : ${period}\n📊 Result: ${bigSmall}--(${number})\n💸 Balance: ${currentBalance.toFixed(2)} Ks\n🏆 Total Profit: ${profitSign}${totalProfit.toFixed(2)} Ks`;
                
                try {
                  await bot.sendMessage(userId, resultMessage);
                } catch (error) {
                  log('ERROR', `❌ Failed to send result: ${error.message}`);
                }
                
                // Strategy update
                if (!settings.skip_betting) {
                  const bettingStrategy = settings.betting_strategy || "MARTINGALE";
                  
                  if (isWin) {
                    settings.consecutive_losses = 0;
                    settings.current_layer = 0;
                    
                    if (bettingStrategy === "ANTI-MARTINGALE") {
                      settings.martin_index = Math.min(
                        (settings.bet_sizes?.length || 1) - 1,
                        (settings.martin_index || 0) + 1
                      );
                    } else if (bettingStrategy === "MARTINGALE") {
                      settings.martin_index = 0;
                    } else if (bettingStrategy === "D'ALEMBERT") {
                      settings.dalembert_units = Math.max(1, (settings.dalembert_units || 1) - 1);
                    }
                  } else {
                    settings.consecutive_losses = (settings.consecutive_losses || 0) + 1;
                    settings.current_layer = (settings.current_layer || 0) + 1;
                    
                    if (bettingStrategy === "ANTI-MARTINGALE") {
                      settings.martin_index = 0;
                    } else if (bettingStrategy === "MARTINGALE") {
                      settings.martin_index = Math.min(
                        (settings.bet_sizes?.length || 1) - 1,
                        (settings.martin_index || 0) + 1
                      );
                    } else if (bettingStrategy === "D'ALEMBERT") {
                      settings.dalembert_units = (settings.dalembert_units || 1) + 1;
                    }
                    
                    const slLimit = settings.sl_limit;
                    if (slLimit && settings.consecutive_losses >= slLimit) {
                      settings.skip_betting = true;
                    }
                  }
                }
                
                // Profit target / Stop loss check
                if (userStats[userId]) {
                  const targetProfit = settings.target_profit;
                  const stopLoss = settings.stop_loss;
                  const currentProfit = userStats[userId].profit;
                  
                  if (targetProfit && currentProfit >= targetProfit) {
                    await sendProfitTargetImage(userId, targetProfit, currentProfit, currentBalance, userStats[userId].start_balance);
                    settings.running = false;
                    if (settings.task && typeof settings.task.cancel === 'function') {
                      settings.task.cancel();
                    }
                    settings.task = null;
                  }
                  
                  if (stopLoss && currentProfit <= -stopLoss) {
                    await sendStopLossImage(userId, stopLoss, currentProfit, currentBalance, userStats[userId].start_balance);
                    settings.running = false;
                    if (settings.task && typeof settings.task.cancel === 'function') {
                      settings.task.cancel();
                    }
                    settings.task = null;
                  }
                }
                
                // Delete pending bet
                delete userPendingBets[userId][period];
                
                if (Object.keys(userPendingBets[userId]).length === 0) {
                  delete userPendingBets[userId];
                }
                
                userWaitingForResult[userId] = false;
                
              } else {
                // Timeout check
                const betTime = settings?.bet_time?.[period] || 0;
                const timeoutSeconds = gameType === "WINGO30S" ? 35 : 
                                      gameType === "WINGO1MIN" ? 65 : 
                                      gameType === "WINGO3MIN" ? 185 : 
                                      gameType === "WINGO5MIN" ? 305 : 60;
                
                if (betTime > 0 && Date.now() / 1000 - betTime > timeoutSeconds) {
                  log('WARNING', `⚠️ Timeout waiting for result for user ${userId}, period ${period}`);
                  
                  delete userPendingBets[userId][period];
                  
                  if (Object.keys(userPendingBets[userId]).length === 0) {
                    delete userPendingBets[userId];
                  }
                  
                  userWaitingForResult[userId] = false;
                }
              }
            }
          }
          
        } catch (error) {
          log('ERROR', `❌ Error in win/lose check for user ${userId}: ${error.message}`);
        }
      }); // map function ပိတ်
      
      await Promise.allSettled(checkPromises);
      
      // Clean up placed_bets after result is processed
      for (const [userId, pending] of Object.entries(userPendingBets || {})) {
        if (!pending) continue;
        const settings = userSettings[userId];
        if (!settings || !settings.placed_bets) continue;
        
        for (const period of Object.keys(pending)) {
          if (settings.placed_bets[period]) {
            delete settings.placed_bets[period];
            log('INFO', `🧹 Removed placed_bets for period ${period} for user ${userId}`);
          }
        }
      }
      
      await setTimeout(1000);
      
    } catch (error) {
      log('ERROR', `❌ Win/lose checker error: ${error.message}`);
      await setTimeout(5000);
    }
  }
};

// ============================================
// FIXED: BETTING WORKER - ONE BET PER GAME ONLY
// ============================================

const bettingWorker = async (userId, chatId) => {
  const settings = userSettings[userId] ? userSettings[userId] : {};
  const platform = settings.platform ? settings.platform : '777BIGWIN';
  const config = getPlatformConfig(platform);
  let session = userSessions[userId]; 
  const gameType = settings.game_type ? settings.game_type : "TRX";
  
  if (!settings || Object.keys(settings).length === 0) {
    log('ERROR', `❌ Betting worker failed for user ${userId}: No settings`);
    await sendMessageWithRetry(chatId, "❌ Please login first");
    if (settings) settings.running = false;
    return;
  }
  
  if (!session) {
    log('ERROR', `❌ Betting worker failed for user ${userId}: No session`);
    await sendMessageWithRetry(chatId, "❌ Please login first");
    if (settings) settings.running = false;
    return;
  }
  
  userStats[userId] = {
    start_balance: (userStats[userId] && userStats[userId].start_balance) ? userStats[userId].start_balance : 0.0,
    profit: 0.0
  };
  
  // Clear previous processed results
  if (userProcessedResults[userId]) {
    delete userProcessedResults[userId];
    log('INFO', `🧹 Cleared processed results for user ${userId}`);
  }
  
  settings.running = true;
  settings.bet_time = {};
  settings.last_issue = null;
  settings.consecutive_errors = 0;
  settings.consecutive_losses = 0;
  settings.current_layer = 0;
  settings.skip_betting = false;
  userWaitingForResult[userId] = false;
  
  // ===== IMPORTANT: Track bets placed to prevent duplicates =====
  if (!settings.placed_bets) {
    settings.placed_bets = {};  // Track which periods we've already bet on
  }
  
  // Track loss count for Martingale
  if (settings.consecutive_losses === undefined) {
    settings.consecutive_losses = 0;
  }
  
  let currentBalance = null;
  
  // Virtual Mode check
  const isVirtual = userVirtualMode && userVirtualMode[userId] === true;
  
  // Refresh session if needed
if (!isVirtual) {
  const now = Date.now();
  const lastRefresh = userLastSessionRefresh[userId] || 0;
  const minutesSinceRefresh = (now - lastRefresh) / (1000 * 60);
  
  if (minutesSinceRefresh > 30) {
    log('INFO', `🔄 Refreshing session for user ${userId} before starting (${minutesSinceRefresh.toFixed(0)} mins old)`);
    
    // ✅ ဒီမှာ phone နဲ့ password ကို ယူပါ
    const phone = settings.phone || userTemp[userId]?.phone;
    const password = settings.password || userTemp[userId]?.password;
    
    if (phone && password) {
      const [res, newSession] = await loginRequest(platform, phone, password);
      if (newSession) {
        userSessions[userId] = newSession;
        session = newSession; // session variable ကိုလည်း update
        userLastSessionRefresh[userId] = now;
      }
    } else {
      log('ERROR', `❌ Cannot refresh session: missing phone/password for user ${userId}`);
    }
  }
}
  
  if (isVirtual) {
    currentBalance = (userVirtualBalance && userVirtualBalance[userId]) ? userVirtualBalance[userId] : 0;
    log('INFO', `🎮 Virtual Mode: Using virtual balance ${currentBalance} Ks for user ${userId}`);
  } else {
    currentBalance = await getBalanceWithRetry(session, platform, userId);
  }
  
  if (currentBalance === null) {
    log('ERROR', `❌ Failed to get initial balance for user ${userId}`);
    await sendMessageWithRetry(chatId, "❌ Failed to check balance. Stopping...");
    settings.running = false;
    return;
  }
  
  // ============================================
  // 🔥 NEW START BOT MESSAGE (STYLISH + VIRTUAL MODE)
  // ============================================
  
  // Bet Sizes Display
  const betSizes = settings.bet_sizes || [];
  const betSizesDisplay = betSizes.length > 0 ? betSizes.join(' - ') + ' Ks' : 'Not Set';
  
  // Strategy Display
  let strategyDisplay = settings.strategy || "Not Set";
  if (settings.strategy === "QUANTUM_BRAIN") strategyDisplay = "🧠 QUANTUM BRAIN";
  else if (settings.strategy === "HYPER_DIMENSIONAL") strategyDisplay = "🌌 HYPER DIMENSIONAL";
  else if (settings.strategy === "API_RULE") strategyDisplay = "📟 API RULE";
  else if (settings.strategy === "RULEJACK") strategyDisplay = "📟 RULEJACK";
  else if (settings.strategy === "RNG_SYSTEM") strategyDisplay = "🤖 RNG SYSTEM";
  else if (settings.strategy === "APICODE") strategyDisplay = "🤖 APICODE";
  else if (settings.strategy === "US_AI") strategyDisplay = "🇺🇸 US AI";
  else if (settings.strategy === "UK_AI") strategyDisplay = "🇬🇧 UK AI";
  else if (settings.strategy === "JAPAN_AI") strategyDisplay = "🇯🇵 JAPAN AI";
  else if (settings.strategy === "GERMANY_AI") strategyDisplay = "🇩🇪 GERMANY AI";
  else if (settings.strategy === "RUSSIA_AI") strategyDisplay = "🇷🇺 RUSSIA AI";
  else if (settings.strategy === "ISRAEL_AI") strategyDisplay = "🇮🇱 ISRAEL AI";
  else if (settings.strategy === "CHINA_AI") strategyDisplay = "🇨🇳 CHINA AI";
  else if (settings.strategy === "SNIPER") strategyDisplay = "🎯 SNIPER";
  else if (settings.strategy === "SNIPER_V1") strategyDisplay = "🔫 SNIPER V1";
  else if (settings.strategy === "SNIPER_V2") strategyDisplay = "🔫 SNIPER V2";
  else if (settings.strategy === "EVILDEMON") strategyDisplay = "☠️ EVILDEMON";
  else if (settings.strategy === "WAIT2356") strategyDisplay = "⏳ WAIT2356";
  else if (settings.strategy === "BS_ORDER") strategyDisplay = "📊 BS ORDER";
  else if (settings.strategy === "TREND_FOLLOWER") strategyDisplay = "📈 TREND FOLLOWER";
  else if (settings.strategy === "PATTERN_MATCHER") strategyDisplay = "🎯 PATTERN MATCHER";
  else if (settings.strategy === "ENSEMBLE") strategyDisplay = "🧠 ENSEMBLE";
  else if (settings.strategy === "ADAPTIVE_AI") strategyDisplay = "🤖 ADAPTIVE AI";
  else if (settings.strategy === "ML") strategyDisplay = "📊 MACHINE LEARNING";
  else if (settings.strategy === "AI_PRO_PLUS") strategyDisplay = "🧠 AI PRO+";
  
  // Betting Strategy Display
  const bettingStrategy = settings.betting_strategy || "MARTINGALE";
  let bettingStrategyDisplay = "📉 MARTINGALE";
  if (bettingStrategy === "ANTI-MARTINGALE") bettingStrategyDisplay = "📈 ANTI-MARTINGALE";
  else if (bettingStrategy === "D'ALEMBERT") bettingStrategyDisplay = "⚖️ D'ALEMBERT";
  
  // Profit Target & Stop Loss Display
  const profitTargetDisplay = settings.target_profit ? `${settings.target_profit.toFixed(2)} Ks` : "Not Set";
  const stopLossDisplay = settings.stop_loss ? `${settings.stop_loss.toFixed(2)} Ks` : "Not Set";
  
  // Balance Display
  const displayBalance = `${currentBalance.toFixed(2)} Ks`;
  const balanceText = isVirtual ? `${displayBalance} (Virtual)` : displayBalance;
  
  // Mode Emoji & Text
  const modeEmoji = isVirtual ? '🎮' : '⚡';
  const modeText = isVirtual ? 'VIRTUAL MODE' : 'REAL MODE';
  
  const startMessage = 
`${modeEmoji} BOT ACTIVATED (${modeText})

💳 Balance: ${balanceText}
━━━━━━━━━━━━━━━━━━━━━━
🎲 Game: ${gameType}
🎯 Type: Big/Small
━━━━━━━━━━━━━━━━━━━━━━
📚 Strategy: ${strategyDisplay}
🕹 Betting: ${bettingStrategyDisplay}
━━━━━━━━━━━━━━━━━━━━━━
🤿 Bet_Wrager: ${betSizesDisplay}
🔺 Profit Target: ${profitTargetDisplay}
🔻 Stop Loss: ${stopLossDisplay}
━━━━━━━━━━━━━━━━━━━━━━`;
  
  await sendMessageWithRetry(chatId, startMessage, makeMainKeyboard(true, userId === ADMIN_ID));
  
  // Silent mode profit message
  if (userSilentMode[userId]) {
    await updateProfitMessage(userId, chatId, currentBalance, 0);
  }
  
  if (!betSizes.length) {
    log('ERROR', `❌ No bet sizes set for user ${userId}`);
    await sendMessageWithRetry(chatId, "❌ No bet sizes set. Please set BET SIZE first.");
    settings.running = false;
    return;
  }
  
  const minBetAmount = Math.min(...betSizes);
  if (currentBalance < minBetAmount) {
    log('ERROR', `❌ Insufficient balance for user ${userId}: ${currentBalance} < ${minBetAmount}`);
    await sendMessageWithRetry(chatId, "❗ Balance is not enough for Bet. Deposit and Start again.");
    settings.running = false;
    return;
  }
  
  log('INFO', `🚀 Betting worker started for user ${userId}, settings: ${JSON.stringify(settings)}`);
  
  try {
    while (settings.running) {
      // Check Profit Target and Stop Loss
      if (userStats[userId]) {
        const targetProfit = settings.target_profit;
        const stopLoss = settings.stop_loss;
        const currentProfit = userStats[userId].profit;
        
        if (targetProfit && currentProfit >= targetProfit) {
          log('INFO', `🎯 Profit target reached for user ${userId} (${isVirtual ? 'Virtual' : 'Real'}), stopping bot`);
          settings.running = false;
          break;
        }
        
        if (stopLoss && currentProfit <= -stopLoss) {
          log('INFO', `🛑 Stop loss reached for user ${userId} (${isVirtual ? 'Virtual' : 'Real'}), stopping bot`);
          settings.running = false;
          break;
        }
      }
      
      // Check time start
      if (!isWithinTimeStart(userId)) {
        log('INFO', `⏰ User ${userId} outside time start windows. Waiting...`);
        await setTimeout(60000);
        continue;
      }
      
      if (userWaitingForResult[userId]) {
        log('DEBUG', `⏳ User ${userId} waiting for result, skipping cycle`);
        await setTimeout(500);
        continue;
      }
      
      if (userSkipResultWait[userId]) {
        await setTimeout(500);
        continue;
      }
      
      // Get current balance
      if (isVirtual) {
        currentBalance = getVirtualBalance(userId);
      } else {
        currentBalance = await getBalanceWithRetry(session, platform, userId);
      }
      
      if (!betSizes.length) {
        log('ERROR', `❌ No bet sizes set for user ${userId}`);
        await sendMessageWithRetry(chatId, "❌ No bet sizes set. Please set BET SIZE first.");
        settings.running = false;
        break;
      }
      
      // Get current game issue
// Betting worker ထဲမှာ getGameIssueRequest လုပ်တဲ့နေရာ
let issueRes = await getGameIssueRequest(session, platform, gameType);

if (!issueRes || issueRes.code !== 0) {
  log('ERROR', `❌ Game issue request failed for user ${userId}, ${config.GAME_NAME}, ${gameType}: ${JSON.stringify(issueRes)}`);
  
  // 🔥 401 Unauthorized ဆိုရင် session refresh လုပ်
  if (issueRes?.error?.includes('401') || issueRes?.code === -1) {
    log('INFO', `🔄 Session expired, refreshing for user ${userId}`);
    
    // Virtual Mode ဆိုရင် session မလိုဘူး
    const isVirtual = userVirtualMode && userVirtualMode[userId] === true;
    
    if (!isVirtual) {
      const newSession = await refreshUserSession(userId);
      
      if (newSession) {
        userSessions[userId] = newSession;
        session = newSession; // ဒီမှာ session ကို update လုပ်ဖို့လိုတယ်
        
        // ပြန်ကြိုးစားမယ် (ချက်ချင်းပြန်မလုပ်ပဲ 1 စက္ကန့်စောင့်)
        await setTimeout(1000);
        issueRes = await getGameIssueRequest(session, platform, gameType);
        
        // အောင်မြင်ရင် ဆက်လုပ်
        if (issueRes && issueRes.code === 0) {
          settings.consecutive_errors = 0;
          // အောက်က code ကိုဆက်သွားပါစေ
        } else {
          settings.consecutive_errors += 1;
        }
      } else {
        settings.consecutive_errors += 1;
      }
    } else {
      settings.consecutive_errors += 1;
    }
  } else {
    settings.consecutive_errors += 1;
  }
  
  if (settings.consecutive_errors >= MAX_CONSECUTIVE_ERRORS) {
    log('ERROR', `❌ Max consecutive errors (${MAX_CONSECUTIVE_ERRORS}) reached for user ${userId}. Stopping bot.`);
    await sendMessageWithRetry(chatId, `❌ Too many consecutive errors (${MAX_CONSECUTIVE_ERRORS}). Stopping bot.`);
    settings.running = false;
    break;
  }
  
  await setTimeout(1000);
  continue;
}
      
      settings.consecutive_errors = 0;
      
      const data = issueRes.data || {};
      let currentIssue;
      let drawTime;
      
      if (gameType === "TRX") {
  currentIssue = data.issueNumber || data.predraw?.issueNumber;
  drawTime = data.drawTime || data.predraw?.drawTime;
} else {
  currentIssue = data.issueNumber;
  drawTime = data.drawTime;
}
      
      if (!currentIssue) {
        log('WARNING', `⚠️ No valid issue number for user ${userId}, ${config.GAME_NAME}, ${gameType}: ${JSON.stringify(data)}`);
        await setTimeout(500);
        continue;
      }
      
      // ===== FIX: Check if we already bet on this issue =====
      // ဒီပွဲအတွက် ဘတ်တင်ပြီးသားလား စစ်မယ်
      if (settings.placed_bets && settings.placed_bets[currentIssue]) {
        log('INFO', `⏭️ Already placed bet on issue ${currentIssue} for user ${userId}, waiting for next issue`);
        settings.last_issue = currentIssue;
        
        // နောက်ပွဲကိုစောင့်
        let waitTime = getGameWaitTime(gameType);
        await setTimeout(waitTime);
        continue;
      }
      
      if (currentIssue === settings.last_issue) {
        log('DEBUG', `🔄 Same issue ${currentIssue} for user ${userId}, waiting for new issue`);
        await setTimeout(500);
        continue;
      }
      
      if (drawTime) {
        try {
          const drawTimestamp = parseInt(drawTime) / 1000;
          const currentTime = Date.now() / 1000;
          
          if (drawTimestamp <= currentTime + 3) {
            log('WARNING', `⚠️ Issue ${currentIssue} is settled or about to settle. Skipping...`);
            settings.last_issue = currentIssue;
            
            if (gameType.includes("WINGO")) {
              await setTimeout(2000);
            } else {
              await setTimeout(5000);
            }
            
            continue;
          }
          
          const remainingTime = drawTimestamp - currentTime;
          if (remainingTime < 2) {
            log('WARNING', `⚠️ Issue ${currentIssue} closing soon (${remainingTime.toFixed(1)}s). Skipping...`);
            settings.last_issue = currentIssue;
            await setTimeout(2000);
            continue;
          }
        } catch (error) {
          log('ERROR', `❌ Invalid drawTime for issue ${currentIssue}: ${drawTime}, error: ${error.message}`);
          await setTimeout(500);
          continue;
        }
      }
      
// ===== GET PREDICTION =====
const strategy = settings.strategy;  // ← ဒီစာကြောင်းထည့်ပါ
let ch;
let shouldSkip = false;
      
      // Strategy prediction logic (same as before)...
      if (strategy === "QUANTUM_BRAIN") {
        const prediction = await getQuantumBrainPrediction(userId, platform, gameType);
        ch = prediction ? prediction.result : (Math.random() < 0.5 ? "B" : "S");
      }
      else if (strategy === "HYPER_DIMENSIONAL") {
        const prediction = await getHyperDimensionalPrediction(userId, platform, gameType);
        ch = prediction ? prediction.result : (Math.random() < 0.5 ? "B" : "S");
      }
      else if (strategy === "API_RULE") {
        const prediction = await getAPIRulePrediction(userId, platform, gameType);
        ch = prediction ? prediction.result : (Math.random() < 0.5 ? "B" : "S");
      }
      else if (strategy === "RULEJACK") {
  const prediction = await getRuleJackPrediction(userId, platform, gameType);
  if (prediction.skip || !prediction.result) {
    log('INFO', `📟 RULEJACK: ⏭️ ${gameType} - No match, skipping this game`);
    settings.last_issue = currentIssue;
    
    let waitTime = getGameWaitTime(gameType);
    await setTimeout(waitTime);
    continue;
  }
  ch = prediction.result;
}
      else if (strategy === "SNIPER") {
        const prediction = await getSniperPrediction(userId, platform, gameType);
        if (prediction.skip || !prediction.result) {
          log('INFO', `🔫 SNIPER: No match for ${gameType}, skipping this game`);
          settings.last_issue = currentIssue;
          
          let waitTime = getGameWaitTime(gameType);
          await setTimeout(waitTime);
          continue;
        }
        ch = prediction.result;
      }
      else if (strategy === "SNIPER_V1") {
        const prediction = await getSniperV1Prediction(userId, platform, gameType);
        if (prediction.skip || !prediction.result) {
          log('INFO', `🔫 SNIPER V1: No match for ${gameType}, skipping this game`);
          settings.last_issue = currentIssue;
          
          let waitTime = getGameWaitTime(gameType);
          await setTimeout(waitTime);
          continue;
        }
        ch = prediction.result;
      }
      else if (strategy === "SNIPER_V2") {
        const prediction = await getSniperV2Prediction(userId, platform, gameType);
        if (prediction.skip || !prediction.result) {
          log('INFO', `🔫 SNIPER V2: No match for ${gameType}, skipping this game`);
          settings.last_issue = currentIssue;
          
          let waitTime = getGameWaitTime(gameType);
          await setTimeout(waitTime);
          continue;
        }
        ch = prediction.result;
      }
      else if (strategy === "EVILDEMON") {
        const prediction = await getEvilDemonPrediction(userId, platform, gameType);
        if (prediction.skip || !prediction.result) {
          log('INFO', `☠️ EVILDEMON: No match for ${gameType}, skipping this game`);
          settings.last_issue = currentIssue;
          
          let waitTime = getGameWaitTime(gameType);
          await setTimeout(waitTime);
          continue;
        }
        ch = prediction.result;
      }
      else if (strategy === "WAIT2356") {
        const prediction = await getWait2356Prediction(userId, platform, gameType);
        if (prediction.skip || !prediction.result) {
          log('INFO', `⏳ WAIT2356: No match for ${gameType}, skipping this game`);
          settings.last_issue = currentIssue;
          
          let waitTime = getGameWaitTime(gameType);
          await setTimeout(waitTime);
          continue;
        }
        ch = prediction.result;
      }
      else if (strategy === "BS_ORDER") {
        const pattern = settings.bs_pattern || [];
        let patternIndex = settings.bs_pattern_index || 0;
        
        if (pattern.length === 0) {
          log('ERROR', `❌ No BS pattern set for user ${userId}`);
          await sendMessageWithRetry(chatId, "❌ BS ORDER pattern ထည့်ထားတာ မရှိပါ။");
          settings.running = false;
          break;
        }
        
        ch = pattern[patternIndex];
        patternIndex++;
        if (patternIndex >= pattern.length) patternIndex = 0;
        settings.bs_pattern_index = patternIndex;
      }
      else if (strategy === "TREND_FOLLOWER") {
        const prediction = await getTrendFollowerPrediction(userId, platform, gameType);
        ch = prediction ? prediction.result : (Math.random() < 0.5 ? "B" : "S");
      }
      else if (strategy === "PATTERN_MATCHER") {
        const prediction = await getPatternMatcherPrediction(userId, platform, gameType);
        if (prediction.skip || !prediction.result) {
          log('INFO', `🎯 PATTERN MATCHER: No valid prediction, skipping bet`);
          userWaitingForResult[userId] = false;
          let waitTime = getGameWaitTime(gameType);
          await setTimeout(waitTime);
          continue;
        }
        ch = prediction.result;
      }
      else if (strategy === "ENSEMBLE") {
        const prediction = await getEnsemblePrediction(userId, platform, gameType);
        if (prediction.skip || !prediction.result) {
          log('INFO', `🧠 ENSEMBLE: No valid prediction, skipping bet`);
          userWaitingForResult[userId] = false;
          let waitTime = getGameWaitTime(gameType);
          await setTimeout(waitTime);
          continue;
        }
        ch = prediction.result;
      }
      else if (strategy === "ADAPTIVE_AI") {
        const prediction = await getAdaptiveAIPrediction(userId, platform, gameType);
        ch = prediction ? prediction.result : (Math.random() < 0.5 ? "B" : "S");
      }
      else if (strategy === "ML") {
        const prediction = await getMLPrediction(userId, platform, gameType);
        ch = prediction ? prediction.result : (Math.random() < 0.5 ? "B" : "S");
      }
      else if (strategy === "AI_PRO_PLUS") {
        const prediction = await getAIProPlusPrediction(userId, platform, gameType);
        if (prediction.skip || !prediction.result) {
          log('INFO', `🧠 AI PRO+: No valid prediction, skipping bet`);
          userWaitingForResult[userId] = false;
          let waitTime = getGameWaitTime(gameType);
          await setTimeout(waitTime);
          continue;
        }
        ch = prediction.result;
      }
      else if (strategy === "US_AI") {
        const prediction = await getUSAIPrediction(userId, platform, gameType);
        ch = prediction ? prediction.result : (Math.random() < 0.5 ? "B" : "S");
      }
      else if (strategy === "UK_AI") {
        const prediction = await getUKAIPrediction(userId, platform, gameType);
        ch = prediction ? prediction.result : (Math.random() < 0.5 ? "B" : "S");
      }
      else if (strategy === "JAPAN_AI") {
        const prediction = await getJapanAIPrediction(userId, platform, gameType);
        ch = prediction ? prediction.result : (Math.random() < 0.5 ? "B" : "S");
      }
      else if (strategy === "GERMANY_AI") {
        const prediction = await getGermanyAIPrediction(userId, platform, gameType);
        ch = prediction ? prediction.result : (Math.random() < 0.5 ? "B" : "S");
      }
      else if (strategy === "RUSSIA_AI") {
        const prediction = await getRussiaAIPrediction(userId, platform, gameType);
        ch = prediction ? prediction.result : (Math.random() < 0.5 ? "B" : "S");
      }
      else if (strategy === "ISRAEL_AI") {
        const prediction = await getIsraelAIPrediction(userId, platform, gameType);
        ch = prediction ? prediction.result : (Math.random() < 0.5 ? "B" : "S");
      }
      else if (strategy === "CHINA_AI") {
        const prediction = await getChinaAIPrediction(userId, platform, gameType);
        ch = prediction ? prediction.result : (Math.random() < 0.5 ? "B" : "S");
      }
      else if (strategy === "RNG_SYSTEM") {
        const prediction = await getRNGSystemPrediction(userId, platform, gameType);
        ch = prediction ? prediction.result : (Math.random() < 0.5 ? "B" : "S");
      }
      else if (strategy === "APICODE") {
        const prediction = await getAPICodePrediction(userId, platform, gameType);
        ch = prediction ? prediction.result : (Math.random() < 0.5 ? "B" : "S");
      }
      else {
        // Default random if no strategy
        ch = Math.random() < 0.5 ? "B" : "S";
      }
      
      const selectMap = getSelectMap();
      const selectType = selectMap[ch];
      
      if (selectType === undefined) {
        log('ERROR', `❌ Invalid bet type ${ch} for user ${userId}`);
        await setTimeout(1000);
        continue;
      }
      
      // Calculate bet amount
      let amount;
      const bettingStrategy = settings.betting_strategy || "MARTINGALE";
      
      if (bettingStrategy === "MARTINGALE") {
        // Martingale: ရှုံးတဲ့အကြိမ်အရေအတွက်ပေါ်မူတည်ပြီး ပိုက်ဆံတိုး
        const lossCount = settings.consecutive_losses || 0;
        
        let index = lossCount;
        if (index >= betSizes.length) {
          index = betSizes.length - 1;
        }
        
        amount = betSizes[index];
        settings.martin_index = index;
        
        log('INFO', `📉 MARTINGALE: Loss count = ${lossCount}, Using index ${index}, amount = ${amount}`);
      }
      else if (bettingStrategy === "ANTI-MARTINGALE") {
        const winCount = settings.consecutive_wins || 0;
        
        let index = winCount;
        if (index >= betSizes.length) {
          index = betSizes.length - 1;
        }
        
        amount = betSizes[index];
        settings.martin_index = index;
      }
      else if (bettingStrategy === "D'ALEMBERT") {
        if (betSizes.length > 1) {
          log('ERROR', `❌ D'ALEMBERT requires a single bet size for user ${userId}`);
          await sendMessageWithRetry(chatId, "❌ D'ALEMBERT requires a single BET SIZE.");
          settings.running = false;
          break;
        }
        
        const unitSize = betSizes[0];
        const units = settings.dalembert_units || 1;
        amount = unitSize * units;
      }
      else {
        // Default: use martin_index
        const midx = Math.min((settings.martin_index || 0), betSizes.length - 1);
        amount = betSizes[midx];
      }
      
      const skipBetting = settings.skip_betting || false;
      
      if (!skipBetting && currentBalance < amount) {
        log('ERROR', `❌ Insufficient balance for user ${userId}: ${currentBalance} < ${amount}`);
        await sendMessageWithRetry(chatId, "❗ Balance is not enough for Bet. Deposit and Start again.");
        settings.running = false;
        break;
      }
      
      // ===== FIX: Only send ONE bet message =====
      const betMsg = formatBetMessage(config, gameType, currentIssue, ch, amount, skipBetting);
      await sendMessageWithRetry(chatId, betMsg);
      
      log('INFO', `${skipBetting ? 'Simulating' : 'Placing'} ONE bet for user ${userId}, issue ${currentIssue}, amount ${amount}, type ${ch}`);
      
      if (!skipBetting) {
        const unitAmount = computeUnitAmount(amount);
        const betCount = unitAmount > 0 ? Math.floor(amount / unitAmount) : 1;
        
        let betResp = { code: 0 };
        
        if (isVirtual) {
          log('INFO', `🎮 Virtual Mode: Simulating bet for user ${userId}, amount ${amount}`);
          betResp = { code: 0, virtual: true };
          
          const deducted = subtractVirtualBalance(userId, amount);
          if (!deducted) {
            log('ERROR', `❌ Virtual balance insufficient for user ${userId}`);
            await sendMessageWithRetry(chatId, "❗ Virtual Balance မလုံလောက်ပါ။");
            settings.running = false;
            break;
          }
        } else {
          betResp = await placeBetRequest(session, platform, currentIssue, selectType, unitAmount, betCount, gameType, userId);
        }
        
        settings.last_issue = currentIssue;
        
        // ===== FIX: Mark this issue as bet placed to prevent duplicates =====
        if (!settings.placed_bets) settings.placed_bets = {};
        settings.placed_bets[currentIssue] = true;
        
        if (betResp.settled) {
          log('INFO', `⏭️ Period ${currentIssue} is settled, skipping`);
          await setTimeout(500);
          continue;
        }
        
        if (betResp.error) {
          log('ERROR', `❌ Bet error for user ${userId}: ${betResp.error}`);
          settings.consecutive_errors += 1;
          
          if (settings.consecutive_errors >= MAX_CONSECUTIVE_ERRORS) {
            log('ERROR', `❌ Max consecutive errors reached for user ${userId}. Stopping bot.`);
            settings.running = false;
            break;
          }
          
          await setTimeout(3000);
          continue;
        } else if (betResp.code !== 0) {
          const errorMsg = betResp.msg || "Unknown error";
          log('ERROR', `❌ API error for user ${userId}: ${errorMsg}`);
          
          if (!errorMsg.toLowerCase().includes("settled")) {
            settings.consecutive_errors += 1;
          }
          
          if (settings.consecutive_errors >= MAX_CONSECUTIVE_ERRORS) {
            log('ERROR', `❌ Max consecutive errors reached for user ${userId}. Stopping bot.`);
            settings.running = false;
            break;
          }
          
          await setTimeout(3000);
          continue;
        }
        
        settings.consecutive_errors = 0;
      } else {
        // Even for skipped bets, mark as placed to avoid duplicates
        if (!settings.placed_bets) settings.placed_bets = {};
        settings.placed_bets[currentIssue] = true;
      }
      
      // Record the bet
      if (!userPendingBets[userId]) {
        userPendingBets[userId] = {};
      }
      
      userPendingBets[userId][currentIssue] = [ch, skipBetting ? 0 : amount, isVirtual];
      settings.bet_time[currentIssue] = Date.now() / 1000;
      userWaitingForResult[userId] = true;
      
      log('INFO', `✅ ONE bet placed for user ${userId}, issue ${currentIssue}, waiting for result`);
      
      // Wait for next game
      let waitTime = getGameWaitTime(gameType);
      log('INFO', `⏳ Waiting ${waitTime/1000}s for ${gameType} result...`);
      await setTimeout(waitTime);
      
      // ===== FIX: Don't automatically set waiting to false =====
      // Let winLoseChecker handle it
      
    }
  } catch (error) {
    if (error.name === 'CancelError') {
      log('INFO', `⏹️ Betting worker cancelled for user ${userId}`);
    } else {
      log('ERROR', `❌ Betting worker error for user ${userId}: ${error.message}`);
    }
  } finally {
    settings.running = false;
    delete userWaitingForResult[userId];
    delete userShouldSkipNext[userId];
    delete userSkipResultWait[userId];
    
    // Clean up placed_bets for next session
    if (settings.placed_bets) {
      delete settings.placed_bets;
    }
    
    // Get final balance
    let currentBalance = null;
    
    if (isVirtual) {
      currentBalance = getVirtualBalance(userId);
    } else {
      if (userGameInfo[userId] && userGameInfo[userId].balance) {
        currentBalance = userGameInfo[userId].balance;
      }
      
      const session = userSessions[userId];
      if (session) {
        try {
          const apiBalance = await getBalanceWithRetry(session, platform, userId);
          if (apiBalance !== null) {
            currentBalance = apiBalance;
            if (userGameInfo[userId]) {
              userGameInfo[userId].balance = apiBalance;
            }
          }
        } catch (error) {
          log('ERROR', `❌ Balance API error: ${error.message}`);
        }
      }
    }
    
    // Calculate balance from stats if needed
    if (currentBalance === null && userStats[userId]) {
      if (userStats[userId].start_balance !== undefined) {
        currentBalance = userStats[userId].start_balance + (userStats[userId].profit || 0);
      }
    }
    
    if (currentBalance === null) {
      currentBalance = 0;
    }
    
    const profitDisplay = userStats[userId] ? 
      (userStats[userId].profit >= 0 ? '+' : '') + userStats[userId].profit.toFixed(2) : 
      '0.00';
    
    await sendMessageWithRetry(chatId, 
      `├─⏹️ BOT STOPPED
│
├─💵 Balance: ${currentBalance.toFixed(2)} KS
└─🏆 Total Profit: ${profitDisplay} KS`,
      makeMainKeyboard(true, userId)
    );
  }
};

// ============================================
// HELPER FUNCTION: Get wait time for each game type
// ============================================
const getGameWaitTime = (gameType) => {
  if (gameType === "TRX") return 55000;
  if (gameType === "WINGO30S") return 28000;
  if (gameType === "WINGO1MIN") return 58000;
  if (gameType === "WINGO3MIN") return 178000;
  if (gameType === "WINGO5MIN") return 298000;
  return 3000;
};

// ============================================
// SIMPLIFIED USER AUTHORIZATION CHECK (FIXED)
// ============================================
const checkUserLoggedIn = (userId) => {
  // Session ရှိရမယ်
  if (!userSessions[userId]) {
    log('DEBUG', `User ${userId}: No session`);
    return false;
  }
  
  // Settings ရှိရမယ်
  if (!userSettings[userId]) {
    log('DEBUG', `User ${userId}: No settings`);
    return false;
  }
  
  // Platform ရှိရမယ်
  if (!userSettings[userId].platform) {
    log('DEBUG', `User ${userId}: No platform`);
    return false;
  }
  
  // Phone ရှိရမယ်
  const phone = userSettings[userId].phone || userTemp[userId]?.phone;
  if (!phone) {
    log('DEBUG', `User ${userId}: No phone`);
    return false;
  }
  
  // Password ရှိရမယ်
  const password = userSettings[userId].password || userTemp[userId]?.password;
  if (!password) {
    log('DEBUG', `User ${userId}: No password`);
    return false;
  }
  
  log('DEBUG', `User ${userId}: Logged in successfully`);
  return true;
};


// ============================================
// TELEGRAM BOT COMMAND HANDLERS
// ============================================

bot.onText(/\/start/, async (msg) => {
  const userId = msg.from.id;
  const chatId = msg.chat.id;
  const username = msg.from.username ? `@${msg.from.username}` : 'No username';
  const firstName = msg.from.first_name || '';
  const lastName = msg.from.last_name || '';
  const fullName = `${firstName} ${lastName}`.trim() || 'User';
  
  if (isUserBanned(userId)) {
    await bot.sendMessage(chatId, 
      `🚫 You have been banned from using this bot.\n\n📞 Contact admin @EvilDenom for assistance.`
    );
    return;
  }
  
  log('INFO', `/start command from user ${userId}, Key Mode: ${keyMode}`);
  
  // ============================================
  // 🔑 KEY MODE CHECK
  // ============================================
  
  // Key Mode OPEN ဖြစ်ရင် Key System ကိုသုံးရမယ်
  if (keyMode === 'OPEN') {
    // Key ရှိလားစစ်
    const hasValidKey = checkUserHasValidKey(userId);
    
    if (!hasValidKey) {
      // Key မရှိရင် Key Buy နဲ့ Key ထည့်ရန် button ပြမယ်
      const welcomeMessage = `
🔥WELLCOME TO🔥
🔥DELIVER(JACK) AUTO🔥
🔥BET BOT🔥

👤 User Information
├─ ID: ${userId}
└─ USER Name: ${username}

├─ BOT အားအသုံးပြုရန်
├─ KEY ၀ယ်ပါ။
└─ 💻DEVELOPER__ @EvilDenom
`;
      
      await bot.sendMessage(chatId, welcomeMessage, {
        reply_markup: makeUserKeyModeKeyboard()
      });
      return;
    }
  }
  
  // ============================================
  // ✅ Check if already logged in (ဒီအပိုင်းကို ပြင်ထားတယ်)
  // ============================================
  const isLoggedIn = checkUserLoggedIn(userId);
  
  log('INFO', `User ${userId} - Logged in status: ${isLoggedIn}, Platform: ${userSettings[userId]?.platform || 'none'}, Session: ${!!userSessions[userId]}`);
  
  // Initialize user settings if not exists (login မဝင်ရသေးရင်တော့ create လုပ်မယ်)
  if (!userSettings[userId]) {
    userSettings[userId] = {
      mode: "REAL",
      strategy: null,
      betting_strategy: "MARTINGALE",
      martin_index: 0,
      dalembert_units: 1,
      pattern_index: 0,
      running: false,
      consecutive_losses: 0,
      current_layer: 0,
      skip_betting: false,
      game_type: "TRX",
    };
    
    log('INFO', `🆕 User ${userId} initialized with default settings`);
  }
  
  // Get user profile photo
  let userPhoto = null;
  try {
    const photos = await bot.getUserProfilePhotos(userId, { limit: 1 });
    if (photos.total_count > 0) {
      userPhoto = photos.photos[0][0].file_id;
    }
  } catch (error) {
    log('ERROR', `❌ Could not get user profile photo: ${error.message}`);
  }
  
  // ✅ ဒီနေရာမှာ ပြင်ထားတယ် - Login ဝင်ပြီးသားဆိုရင် Main Menu ကိုတန်းပြမယ်
  if (isLoggedIn) {
  // Already logged in - show main menu
  const platform = userSettings[userId].platform || 'Unknown';
  let platformEmoji = '🎮';
  if (platform === '777BIGWIN') platformEmoji = '🟢';
  else if (platform === 'CKLOTTERY') platformEmoji = '🔵';
  else if (platform === '6LOTTERY') platformEmoji = '🔴';
  
  const welcomeBackMessage = `
✅ WELCOME BACK!
━━━━━━━━━━━━━━━━━━━━━━
👤 User: ${fullName}
🆔 ID: ${userId}
${platformEmoji} Platform: ${platform}
📊 Status: Logged In
━━━━━━━━━━━━━━━━━━━━━━
`;
  
  if (userPhoto) {
    try {
      await bot.sendPhoto(chatId, userPhoto, {
        caption: welcomeBackMessage,
        reply_markup: makeMainKeyboard(true, userId === ADMIN_ID),
        parse_mode: 'HTML'
      });
    } catch (error) {
      await bot.sendMessage(chatId, welcomeBackMessage, {
        reply_markup: makeMainKeyboard(true, userId === ADMIN_ID)
      });
    }
  } else {
    await bot.sendMessage(chatId, welcomeBackMessage, {
      reply_markup: makeMainKeyboard(true, userId === ADMIN_ID)
    });
  }
  return; // ✅ ဒီမှာ ရပ်လိုက်ပါ
}

// ============================================
// ✅ Not logged in - show LOGIN KEYBOARD FIRST
// ============================================
delete userTemp[userId]?.platform;

const welcomeMessage = `
🌟 HELLO WELCOME ALL USER

🎰 ALL LOTTERY BET BOT

⚡️ AUTO SYSTEM

🔓 FREE MODE 
├─ 🎯 Auto Bet
├─ 🤖 B&S Algorithm
└─ ⏳ 24/7 Active
├─ 👑 Admin: @EvilDenom
 
   🚀 START: Click 🔐 LOGIN 🔐
`;

// Clear any old state
delete userState[userId];

if (userPhoto) {
  try {
    await bot.sendPhoto(chatId, userPhoto, {
      caption: welcomeMessage,
      reply_markup: makeLoginKeyboard(),
      parse_mode: 'HTML'
    });
  } catch (error) {
    await bot.sendMessage(chatId, welcomeMessage, {
      reply_markup: makeLoginKeyboard()
    });
  }
} else {
  await bot.sendMessage(chatId, welcomeMessage, {
    reply_markup: makeLoginKeyboard()
  });
}
  
  // Start win/lose checker if not running
  if (!global.winLoseTask || global.winLoseTask.finished) {
    global.winLoseTask = winLoseChecker();
  }
});
// Admin command
bot.onText(/\/admin/, async (msg) => {
  const userId = msg.from.id;
  const chatId = msg.chat.id;
  
  if (userId !== ADMIN_ID) {
    await sendMessageWithRetry(chatId, "⛔ Admin Only\n\nThis command is restricted to administrators.");
    return;
  }
  
  await sendMessageWithRetry(chatId, "🛠️ Admin Control Panel", makeAdminPanelKeyboard());
});

bot.onText(/\/allow (.+)/, async (msg, match) => {
  const userId = msg.from.id;
  const chatId = msg.chat.id;
  
  if (userId !== ADMIN_ID) {
    await sendMessageWithRetry(chatId, "⛔ Admin Only\n\nThis command is restricted to administrators.");
    return;
  }
  
  const parts = match[1].split(' ');
  if (parts.length < 2) {
    await sendMessageWithRetry(chatId, 
      `📋 Usage:\n\n/allow {platform} {user_id}\n\n🎮 Platforms:\n• 777bigwin\n• cklottery\n• 6lottery`
    );
    return;
  }
  
  const platform = parts[0].toUpperCase();
  const userIdToAllow = parseInt(parts[1]);
  
  if (!['777BIGWIN', 'CKLOTTERY', '6LOTTERY'].includes(platform)) {
    await sendMessageWithRetry(chatId, 
      `⚠️ Invalid Platform\n\nValid platforms:\n• 777bigwin\n• cklottery\n• 6lottery`
    );
    return;
  }
  
  if (isNaN(userIdToAllow)) {
    await sendMessageWithRetry(chatId, "⚠️ Invalid User ID\n\nPlease provide a valid numeric user ID.");
    return;
  }
  
  const allowedSet = getAllowedUsersSet(platform);
  const config = getPlatformConfig(platform);
  
  if (allowedSet.has(userIdToAllow)) {
    await sendMessageWithRetry(chatId, `🎄 User Already Added\n\nUser ${userIdToAllow} is already authorized for ${config.GAME_NAME}.`);
  } else {
    allowedSet.add(userIdToAllow);
    await saveAllowedUsers(platform);
    await sendMessageWithRetry(chatId, `🎄 User Added\n\nUser ${userIdToAllow} has been authorized for ${config.GAME_NAME}.`);
  }
});

bot.onText(/\/remove (.+)/, async (msg, match) => {
  const userId = msg.from.id;
  const chatId = msg.chat.id;
  
  if (userId !== ADMIN_ID) {
    await sendMessageWithRetry(chatId, "⛔ Admin Only\n\nThis command is restricted to administrators.");
    return;
  }
  
  const parts = match[1].split(' ');
  if (parts.length < 2) {
    await sendMessageWithRetry(chatId, 
      `📋 Usage:\n\n/remove {platform} {user_id}\n\n🎮 Platforms:\n• 777bigwin\n• cklottery\n• 6lottery`
    );
    return;
  }
  
  const platform = parts[0].toUpperCase();
  const userIdToRemove = parseInt(parts[1]);
  
  if (!['777BIGWIN', 'CKLOTTERY', '6LOTTERY'].includes(platform)) {
    await sendMessageWithRetry(chatId, 
      `⚠️ Invalid Platform\n\nValid platforms:\n• 777bigwin\n• cklottery\n• 6lottery`
    );
    return;
  }
  
  if (isNaN(userIdToRemove)) {
    await sendMessageWithRetry(chatId, "⚠️ Invalid User ID\n\nPlease provide a valid numeric user ID.");
    return;
  }
  
  const allowedSet = getAllowedUsersSet(platform);
  const config = getPlatformConfig(platform);
  
  if (!allowedSet.has(userIdToRemove)) {
    await sendMessageWithRetry(chatId, `⚠️ User Not Found\n\nUser ${userIdToRemove} not found in ${config.GAME_NAME} authorized list.`);
  } else {
    allowedSet.delete(userIdToRemove);
    await saveAllowedUsers(platform);
    await sendMessageWithRetry(chatId, `🎄 User Removed\n\nUser ${userIdToRemove} has been removed from ${config.GAME_NAME} authorized list.`);
  }
});

// Channel Management Commands
bot.onText(/\/addchannel (.+)/, async (msg, match) => {
  const userId = msg.from.id;
  const chatId = msg.chat.id;
  
  if (userId !== ADMIN_ID) {
    await sendMessageWithRetry(chatId, "⛔ Admin Only\n\nThis command is restricted to administrators.");
    return;
  }
  
  const args = match[1].split(' ');
  if (args.length < 2) {
    await sendMessageWithRetry(chatId, 
      `📋 Usage: /addchannel {channel_id} {channel_name}\n\nExample: /addchannel @my_channel "My Channel"`
    );
    return;
  }
  
  const channelId = args[0];
  const channelName = args.slice(1).join(' ');
  
  // Check if channel exists
  try {
    await bot.getChat(channelId);
    
    // Check if already exists
    const exists = requiredChannels.some(ch => ch.id === channelId);
    if (exists) {
      await sendMessageWithRetry(chatId, 
        `⚠️ Channel Already Exists\n\n📢 ${channelName}\n🔗 ${channelId}`
      );
      return;
    }
    
    // Add to required channels
    requiredChannels.push({ id: channelId, name: channelName });
    await saveChannelConfig();
    
    await sendMessageWithRetry(chatId, 
      `🎄 Channel Added\n\n📢 ${channelName}\n🔗 ${channelId}\n\nTotal channels: ${requiredChannels.length}`
    );
  } catch (error) {
    await sendMessageWithRetry(chatId, 
      `❌ Invalid Channel\n\nMake sure:\n1. Bot is admin in channel\n2. Channel ID is correct\n3. Channel is public`
    );
  }
});

bot.onText(/\/removechannel (.+)/, async (msg, match) => {
  const userId = msg.from.id;
  const chatId = msg.chat.id;
  
  if (userId !== ADMIN_ID) {
    await sendMessageWithRetry(chatId, "⛔ Admin Only\n\nThis command is restricted to administrators.");
    return;
  }
  
  const channelId = match[1].trim();
  
  const initialLength = requiredChannels.length;
  requiredChannels = requiredChannels.filter(ch => ch.id !== channelId);
  
  if (requiredChannels.length < initialLength) {
    await saveChannelConfig();
    await sendMessageWithRetry(chatId, 
      `🎄 Channel Removed\n\n🔗 ${channelId}\n\nRemaining channels: ${requiredChannels.length}`
    );
  } else {
    await sendMessageWithRetry(chatId, 
      `⚠️ Channel Not Found\n\nChannel ID: ${channelId}`
    );
  }
});

bot.onText(/\/listchannels/, async (msg) => {
  const userId = msg.from.id;
  const chatId = msg.chat.id;
  
  if (userId !== ADMIN_ID) {
    await sendMessageWithRetry(chatId, "⛔ Admin Only\n\nThis command is restricted to administrators.");
    return;
  }
  
  let message = `📢 REQUIRED CHANNELS\n\n`;
  
  if (requiredChannels.length === 0) {
    message += `No channels configured.\nUse /addchannel to add channels.`;
  } else {
    requiredChannels.forEach((channel, index) => {
      message += `${index + 1}. ${channel.name}\n   🔗 ${channel.id}\n\n`;
    });
    
    message += `\nTotal: ${requiredChannels.length} channel(s)`;
  }
  
  await sendMessageWithRetry(chatId, message);
});

// Ban user command
bot.onText(/\/ban (.+)/, async (msg, match) => {
  const userId = msg.from.id;
  const chatId = msg.chat.id;
  
  if (userId !== ADMIN_ID) {
    await sendMessageWithRetry(chatId, "⛔ Admin Only\n\nThis command is restricted to administrators.");
    return;
  }
  
  const username = match[1].trim();
  const userToBan = parseInt(username);
  
  if (isNaN(userToBan)) {
    await sendMessageWithRetry(chatId, "⚠️ Invalid User ID\n\nPlease provide a valid numeric user ID.");
    return;
  }
  
  await banUser(userToBan, username);
  
  try {
    await sendMessageWithRetry(userToBan, 
      `🚫 You have been banned from using this bot.\n\n📞 Contact admin @EvilDenom for assistance.`
    );
  } catch (error) {
    log('ERROR', `❌ Failed to send ban message to user ${userToBan}: ${error.message}`);
  }
  
  await sendMessageWithRetry(chatId, `🎄 User ${userToBan} has been banned.`);
});

// Unban user command
bot.onText(/\/unban (.+)/, async (msg, match) => {
  const userId = msg.from.id;
  const chatId = msg.chat.id;
  
  if (userId !== ADMIN_ID) {
    await sendMessageWithRetry(chatId, "⛔ Admin Only\n\nThis command is restricted to administrators.");
    return;
  }
  
  const username = match[1].trim();
  const userToUnban = parseInt(username);
  
  if (isNaN(userToUnban)) {
    await sendMessageWithRetry(chatId, "⚠️ Invalid User ID\n\nPlease provide a valid numeric user ID.");
    return;
  }
  
  if (!isUserBanned(userToUnban)) {
    await sendMessageWithRetry(chatId, `⚠️ User ${userToUnban} is not banned.`);
    return;
  }
  
  await unbanUser(userToUnban);
  
  try {
    await sendMessageWithRetry(userToUnban, 
      `🎄 Your ban has been lifted!\n\nYou can now use the bot again.\n\nType /start to begin.`
    );
  } catch (error) {
    log('ERROR', `❌ Failed to send unban message to user ${userToUnban}: ${error.message}`);
  }
  
  await sendMessageWithRetry(chatId, `🎄 User ${userToUnban} has been unbanned.`);
});

// Broadcast command
bot.onText(/\/broadcast (.+)/, async (msg, match) => {
  const userId = msg.from.id;
  const chatId = msg.chat.id;
  
  if (userId !== ADMIN_ID) {
    await sendMessageWithRetry(chatId, "⛔ Admin Only\n\nThis command is restricted to administrators.");
    return;
  }
  
  const message = match[1];
  await broadcastMessage(message, userId);
});

// Stats command
bot.onText(/\/stats/, async (msg) => {
  const userId = msg.from.id;
  const chatId = msg.chat.id;
  
  if (userId !== ADMIN_ID) {
    await sendMessageWithRetry(chatId, "⛔ Admin Only\n\nThis command is restricted to administrators.");
    return;
  }
  
  const stats = formatUserStats();
  await sendMessageWithRetry(chatId, stats);
});

// Mode command
bot.onText(/\/mode (.+)/, async (msg, match) => {
  const userId = msg.from.id;
  const chatId = msg.chat.id;
  
  if (userId !== ADMIN_ID) {
    await sendMessageWithRetry(chatId, "⛔ Admin Only\n\nThis command is restricted to administrators.");
    return;
  }
  
  const mode = match[1].toUpperCase();
  
  if (mode === 'FREE' || mode === 'PREMIUM') {
    await saveSystemMode(mode === 'FREE' ? 'FREE' : 'PREMIUM');
    await sendMessageWithRetry(chatId, 
      `🎄 System Mode Changed\n\nNow running in: ${mode === 'FREE' ? 'FREE' : 'PREMIUM'} MODE\n\n${mode === 'FREE' ? '🔓 All users can access' : '🔒 Only authorized users can access'}`
    );
  } else {
    await sendMessageWithRetry(chatId, 
      `⚠️ Invalid Mode\n\nUse: /mode FREE or /mode PREMIUM\n\n• FREE: Open for all users\n• PREMIUM: Only allowed users`
    );
  }
});

// ============================================
// 🔔 CALLBACK QUERY HANDLER (ULTRA STYLE)
// ============================================

bot.on('callback_query', async (query) => {
  try {
    const userId = query.from.id;
    const chatId = query.message.chat.id;
    const messageId = query.message.message_id;
    const data = query.data;
    
    await bot.answerCallbackQuery(query.id).catch(e => {});
    

    
    // ============================================
    // 2. STRATEGY SELECTION
    // ============================================
    if (data.startsWith("strategy:")) {
      const strategy = data.split(":")[1];
      if (!userSettings[userId]) userSettings[userId] = {};
      userSettings[userId].strategy = strategy;
      await bot.sendMessage(chatId, `✅ Strategy set to: ${strategy}`, makeMainKeyboard(true, userId === ADMIN_ID));
      await bot.deleteMessage(chatId, messageId);
      return;
    }
    
    // ============================================
    // 3. BET TYPE SELECTION
    // ============================================
    if (data.startsWith("bet_type:")) {
      const betType = data.split(":")[1];
      if (!userSettings[userId]) userSettings[userId] = {};
      userSettings[userId].bet_type = betType;
      await bot.sendMessage(chatId, `✅ Bet type set to: ${betType === "BS" ? "Big/Small" : "Color"}`, makeMainKeyboard(true, userId === ADMIN_ID));
      await bot.deleteMessage(chatId, messageId);
      return;
    }
    
    // ============================================
    // 4. BETTING STRATEGY SELECTION
    // ============================================
    if (data.startsWith("betting_strategy:")) {
      const strategy = data.split(":")[1];
      if (!userSettings[userId]) userSettings[userId] = {};
      userSettings[userId].betting_strategy = strategy;
      userSettings[userId].martin_index = 0;
      userSettings[userId].dalembert_units = 1;
      await bot.sendMessage(chatId, `✅ Betting strategy: ${strategy}`, makeMainKeyboard(true, userId === ADMIN_ID));
      await bot.deleteMessage(chatId, messageId);
      return;
    }
    
    // ============================================
    // 5. GAME TYPE SELECTION
    // ============================================
    if (data.startsWith("game_type:")) {
      const gameType = data.split(":")[1];
      if (!userSettings[userId]) userSettings[userId] = {};
      userSettings[userId].game_type = gameType;
      await bot.sendMessage(chatId, `✅ Game type: ${gameType}`, makeMainKeyboard(true, userId === ADMIN_ID));
      await bot.deleteMessage(chatId, messageId);
      return;
    }
    
    // ============================================
    // 6. ENTRY LAYER SELECTION
    // ============================================
    if (data.startsWith("entry_layer:")) {
      const layer = parseInt(data.split(":")[1]);
      if (!userSettings[userId]) userSettings[userId] = {};
      userSettings[userId].layer_limit = layer;
      await bot.sendMessage(chatId, `✅ Entry Layer: ${layer}`, makeRiskManagementSubmenu());
      await bot.deleteMessage(chatId, messageId);
      return;
    }
    
    // ============================================
    // 7. SL LAYER SELECTION
    // ============================================
    if (data.startsWith("sl_layer:")) {
      const sl = parseInt(data.split(":")[1]);
      if (!userSettings[userId]) userSettings[userId] = {};
      userSettings[userId].sl_layer = sl > 0 ? sl : null;
      await bot.sendMessage(chatId, `✅ SL Layer: ${sl === 0 ? "Disabled" : sl}`, makeRiskManagementSubmenu());
      await bot.deleteMessage(chatId, messageId);
      return;
    }
    
    // ============================================
    // 8. MODE SELECTION
    // ============================================
    if (data.startsWith("mode:")) {
      const mode = data.split(":")[1];
      if (mode === "virtual") {
        userState[userId] = { state: "INPUT_VIRTUAL_BALANCE" };
        await bot.sendMessage(chatId, `🖥️━━━━━━━━━━━━━━━━━━━━━━🖥️
        VIRTUAL MODE
🖥️━━━━━━━━━━━━━━━━━━━━━━🖥️

💰 Enter virtual balance amount:

📝 Example: 10000

⚡ Min: 1000 Ks
🖥️━━━━━━━━━━━━━━━━━━━━━━🖥️`);
      } else {
        if (!userSettings[userId]) userSettings[userId] = {};
        userSettings[userId].virtual_mode = false;
        await bot.sendMessage(chatId, `✅ Switched to Real Mode`, makeMainKeyboard(true, userId === ADMIN_ID));
      }
      await bot.deleteMessage(chatId, messageId);
      return;
    }
    
    // ============================================
    // 9. RESTART BOT
    // ============================================
    if (data.startsWith("restart_bot:")) {
      const userIdFromCallback = parseInt(data.split(":")[1]);
      if (userIdFromCallback !== userId) {
        await bot.sendMessage(chatId, `❌ Unauthorized`);
        return;
      }
      
      await bot.editMessageReplyMarkup({ reply_markup: { inline_keyboard: [] } }, { chat_id: chatId, message_id: messageId });
      
      const settings = userSettings[userId] || {};
      if (!settings.bet_sizes) {
        await bot.sendMessage(chatId, `❌ Please set BET SIZE first!`);
        return;
      }
      if (settings.running) {
        await bot.sendMessage(chatId, `ℹ️ Bot already running!`);
        return;
      }
      
      settings.running = true;
      settings.consecutive_errors = 0;
      delete userSkippedBets[userId];
      userShouldSkipNext[userId] = false;
      userWaitingForResult[userId] = false;
      
      await bot.sendMessage(chatId, `🚀 Bot restarted!`);
      bettingWorker(userId, chatId);
      return;
    }
    
    // ============================================
    // 10. ADMIN CALLBACKS
    // ============================================
    if (data.startsWith("admin:")) {
      const action = data.split(":")[1];
      if (action === "stats") {
        await bot.sendMessage(chatId, formatUserStats());
      } else if (action === "broadcast") {
        userState[userId] = { state: "ADMIN_BROADCAST" };
        await bot.sendMessage(chatId, `📢 Enter broadcast message:`);
      } else if (action === "ban") {
        userState[userId] = { state: "ADMIN_BAN_USER" };
        await bot.sendMessage(chatId, `🚫 Enter user ID to ban:`);
      } else if (action === "unban") {
        userState[userId] = { state: "ADMIN_UNBAN_USER" };
        await bot.sendMessage(chatId, `✅ Enter user ID to unban:`);
      } else if (action === "create_key") {
        userState[userId] = { state: "ADMIN_CREATE_KEY" };
        await bot.sendMessage(chatId, `🔑 Enter key duration (1hour, 3days, 15days, 999days):`);
      } else if (action === "key_map") {
        let msg = "🗺️ KEY MAP\n\n";
        if (generatedKeys.length === 0) {
          msg += "No keys generated yet.";
        } else {
          const sortedKeys = [...generatedKeys].sort((a, b) => {
            if (a.used && !b.used) return 1;
            if (!a.used && b.used) return -1;
            return 0;
          });
          sortedKeys.forEach((k) => {
            const usedEmoji = k.used ? '👤' : '🔐';
            msg += `${k.key} : ${k.duration} ${usedEmoji}\n`;
          });
        }
        await bot.sendMessage(chatId, msg);
      } else if (action === "key_mode_open") {
        await saveKeyMode('OPEN');
        await bot.sendMessage(chatId, `🔓 KEY MODE OPEN`);
      } else if (action === "key_mode_close") {
        await saveKeyMode('CLOSE');
        await bot.sendMessage(chatId, `🔐 KEY MODE CLOSE`);
      } else if (action === "mode_free") {
        await saveSystemMode('FREE');
        await bot.sendMessage(chatId, `🔓 FREE MODE`);
      } else if (action === "mode_premium") {
        await saveSystemMode('PREMIUM');
        await bot.sendMessage(chatId, `🔒 PREMIUM MODE`);
      }
      await bot.deleteMessage(chatId, messageId);
      return;
    }
    
  } catch (error) {
    console.error(`❌ Callback error:`, error);
  }
});

// ============================================
// MESSAGE HANDLER - WITH NEW MENUS
// ============================================

bot.on('message', async (msg) => {
  if (msg.text && msg.text.startsWith('/')) {
    return;
  }
  
  const userId = msg.from.id;
  const chatId = msg.chat.id;
  const rawText = msg.text || "";
  const text = normalizeText(rawText);
  
  log('INFO', `📨 Message from user ${userId}: ${rawText}`);
  
    if (isUserBanned(userId)) {
    await sendMessageWithRetry(chatId, 
      `🚫 You have been banned from using this bot.\n\n📞 Contact admin @EvilDenom for assistance.`
    );
    return;
  }
  
  // ============================================
  // 🔑 KEY SYSTEM MESSAGE HANDLING
  // ============================================
  
  // Key Mode OPEN ဖြစ်ပြီး Key မရှိသေးရင်
  if (keyMode === 'OPEN' && !checkUserHasValidKey(userId)) {
      
      // Key Buy button
      if (rawText === "🔑 Key Buy") {
          const buyMessage = `
(User အား Key အား၀ယ်ယူရန်)
      DEVELOPER_@EvilDenom
               သို့ဆက်သွယ်ပါ။
`;
          await sendMessageWithRetry(chatId, buyMessage, makeUserKeyModeKeyboard());
          return;
      }
      
      // Key ထည့်ရန် button
      if (rawText === "🔐 Key ထည့်ရန်") {
  userState[userId] = { state: "INPUT_KEY" };
  await sendMessageWithRetry(chatId, 
    `🔐━━━━━━━━━━━━━━━━━━━━━━🔐
        COMPLETE YOUR KEY
🔐━━━━━━━━━━━━━━━━━━━━━━🔐

📝 Enter your key:

🔑 Example: AbCdEfGhIj

🔐━━━━━━━━━━━━━━━━━━━━━━🔐`
  );
  return;
}
      
      // Key input state
      if (userState[userId]?.state === "INPUT_KEY") {
          const key = rawText.trim();
          
          const validation = await validateUserKey(userId, key);
          
          if (validation.valid) {
              const username = msg.from.username ? `@${msg.from.username}` : 'No username';
              await activateUserKey(userId, username, validation.keyData, validation.keyIndex);
              
              // သက်တမ်းကို လှလှပပပြောရန်
              const durationText = validation.keyData.duration;
              
              await sendMessageWithRetry(chatId, 
                  `✅ သင့် key အားအတည်ပြုပြီးပါပီ။ ${durationText} သက်တမ်းရှိပါသည်။\n\n` +
                  `🔄 စတင်အသုံးပြုရန် /start ကိုနှိပ်ပါ။`,
                  { keyboard: [["/start"]], resize_keyboard: true }
              );
              
              delete userState[userId];
          } else {
              await sendMessageWithRetry(chatId, 
                  `❌ ${validation.message}\n\n` +
                  `ကျေးဇူးပြု၍ မှန်ကန်သော key ကိုထည့်ပါ။`,
                  makeUserKeyModeKeyboard()
              );
          }
          return;
      }
      
      // Key မရှိသေးရင် ဒီမှာရပ်လိုက်
      await sendMessageWithRetry(chatId, 
          `🔐 ကျေးဇူးပြု၍ Key ထည့်ပါ သို့မဟုတ် Key ဝယ်ယူပါ။`,
          makeUserKeyModeKeyboard()
      );
      return;
  }
  
  // Key Mode CLOSE ဖြစ်ရင် ဒါမှမဟုတ် Key ရှိရင် ပုံမှန် message handling ဆက်လုပ်
  const lines = text.split('\n').map(line => line.trim()).filter(line => line);
  const command = text.toUpperCase().replace(/[_\s\/\(\)]/g, '').replace('🔐', '');
  
  // Admin state handling for key creation (အသစ်)
  if (userId === ADMIN_ID && userState[userId]?.state === "ADMIN_CREATE_KEY") {
    const duration = rawText.trim().toLowerCase();
    
    try {
      const keyObject = await createNewKey(duration);
      const expiryDate = new Date(keyObject.expiresAt * 1000).toLocaleString();
      
      await sendMessageWithRetry(chatId, 
        `🔑 Key Created Successfully!\n\n` +
        `Key: ${keyObject.key}\n` +
        `Duration: ${duration}\n` +
        `Expires: ${expiryDate}\n\n` +
        `🗺️ Use Key Map to view all keys.`,
        makeAdminKeyboard()
      );
    } catch (error) {
      await sendMessageWithRetry(chatId, 
        `❌ Error: ${error.message}\n\n` +
        `Use format: 1hour, 3days, 15days, 999days`,
        makeAdminKeyboard()
      );
    }
    
    delete userState[userId];
    return;
  }
  
  // Handle admin states first
  if (userId === ADMIN_ID) {
    const currentState = userState[userId]?.state;
    
    if (currentState === "ADMIN_ADD_CHANNEL") {
      const args = rawText.split(' ');
      if (args.length < 2) {
        await sendMessageWithRetry(chatId, 
          `❌ Invalid format\n\nUse: @channel_id Channel Name\n\nExample: @DOLIVERjackoffical DOLIVER JACK OFFICIAL`
        );
        return;
      }
      
      const channelId = args[0];
      const channelName = args.slice(1).join(' ');
      
      try {
        await bot.getChat(channelId);
        
        // Check if already exists
        const exists = requiredChannels.some(ch => ch.id === channelId);
        if (exists) {
          await sendMessageWithRetry(chatId, 
            `⚠️ Channel Already Exists\n\n📢 ${channelName}\n🔗 ${channelId}`
          );
        } else {
          requiredChannels.push({ id: channelId, name: channelName });
          await saveChannelConfig();
          
          await sendMessageWithRetry(chatId, 
            `🎄 Channel Added\n\n📢 ${channelName}\n🔗 ${channelId}\n\nTotal channels: ${requiredChannels.length}`,
            makeChannelManagementKeyboard()
          );
        }
      } catch (error) {
        await sendMessageWithRetry(chatId, 
          `❌ Invalid Channel\n\nMake sure:\n1. Bot is admin in channel\n2. Channel ID is correct\n3. Channel is public`
        );
      }
      
      delete userState[userId];
      return;
    } 
    else if (currentState === "ADMIN_REMOVE_CHANNEL") {
      const channelId = rawText.trim();
      
      const initialLength = requiredChannels.length;
      requiredChannels = requiredChannels.filter(ch => ch.id !== channelId);
      
      if (requiredChannels.length < initialLength) {
        await saveChannelConfig();
        await sendMessageWithRetry(chatId, 
          `🎄 Channel Removed\n\n🔗 ${channelId}\n\nRemaining channels: ${requiredChannels.length}`,
          makeChannelManagementKeyboard()
        );
      } else {
        await sendMessageWithRetry(chatId, 
          `⚠️ Channel Not Found\n\nChannel ID: ${channelId}`
        );
      }
      
      delete userState[userId];
      return;
    }
  }
  
  // Channel verification state
  const currentState = userState[userId]?.state;
  if (currentState === "CHANNEL_VERIFICATION") {
    // User is in verification state, only allow verification
    await sendMessageWithRetry(chatId,
      `📢 Please complete channel verification first.\n\nUse the buttons in the verification message.`
    );
    return;
  }
  
  // Platform selection (မူရင်းအတိုင်း)
  if (text.includes("777 BIGWIN") || text === "🎰 777 BIGWIN 🎰") {
    userTemp[userId] = { platform: '777BIGWIN' };
    const config = getPlatformConfig('777BIGWIN');
    await sendMessageWithRetry(chatId, formatLoginMessage('777BIGWIN', config.GAME_NAME), {
  reply_markup: {
    keyboard: [["🔐 Login"]],
    resize_keyboard: true
  }
});
    return;
  }
  
  if (text.includes("CK LOTTERY") || text === "🎲 CK LOTTERY 🎲") {
    userTemp[userId] = { platform: 'CKLOTTERY' };
    const config = getPlatformConfig('CKLOTTERY');
    await sendMessageWithRetry(chatId, formatLoginMessage('CKLOTTERY', config.GAME_NAME), {
  reply_markup: {
    keyboard: [["🔐 Login"]],
    resize_keyboard: true
  }
});
    return;
  }
  
  if (text.includes("6 LOTTERY") || text === "🎯 6 LOTTERY 🎯") {
    userTemp[userId] = { platform: '6LOTTERY' };
    const config = getPlatformConfig('6LOTTERY');
    await sendMessageWithRetry(chatId, formatLoginMessage('6LOTTERY', config.GAME_NAME), {
        reply_markup: {
            keyboard: [["🔐 Login"]],
            resize_keyboard: true
        }
    });
    return;
}
  
  // Time start input handling
  if (currentState === "INPUT_TIME_START") {
    const startTime = text.trim();
    
    const result = addTimeStart(userId, startTime);
    
    if (result.success) {
      const display = getTimeStartDisplay(userId);
      await sendMessageWithRetry(chatId, 
        `🎄 ${result.message}\n\n${display}`,
        makeTimeStartKeyboard()
      );
    } else {
      await sendMessageWithRetry(chatId, 
        `❌ ${result.message}\n\nPlease try again.`,
        makeTimeStartKeyboard()
      );
    }
    
    delete userState[userId];
    return;
  }
  
  // Admin state handling
if (userId === ADMIN_ID) {
  const currentState = userState[userId]?.state;
  
  if (currentState === "ADMIN_BROADCAST") {
    await broadcastMessage(text, userId);
    delete userState[userId];
    return;
  } else if (currentState === "ADMIN_BAN_USER") {
    const userToBan = parseInt(text);
    
    if (isNaN(userToBan)) {
      await sendMessageWithRetry(chatId, "⚠️ Invalid User ID\n\nPlease provide a valid numeric user ID.");
      return;
    }
    
    await banUser(userToBan, text);
    
    try {
      await sendMessageWithRetry(userToBan, 
        `🚫 You have been banned from using this bot.\n\n📞 Contact admin @EvilDenom for assistance.`
      );
    } catch (error) {
      log('ERROR', `❌ Failed to send ban message to user ${userToBan}: ${error.message}`);
    }
    
    await sendMessageWithRetry(chatId, `🎄 User ${userToBan} has been banned.`);
    delete userState[userId];
    return;
  } else if (currentState === "ADMIN_UNBAN_USER") {
    const userToUnban = parseInt(text);
    
    if (isNaN(userToUnban)) {
      await sendMessageWithRetry(chatId, "⚠️ Invalid User ID\n\nPlease provide a valid numeric user ID.");
      return;
    }
    
    if (!isUserBanned(userToUnban)) {
      await sendMessageWithRetry(chatId, `⚠️ User ${userToUnban} is not banned.`);
      delete userState[userId];
      return;
    }
    
    await unbanUser(userToUnban);
    
    try {
      await sendMessageWithRetry(userToUnban, 
        `🎄 Your ban has been lifted!\n\nYou can now use the bot again.\n\nType /start to begin.`
      );
    } catch (error) {
      log('ERROR', `❌ Failed to send unban message to user ${userToUnban}: ${error.message}`);
    }
    
    await sendMessageWithRetry(chatId, `🎄 User ${userToUnban} has been unbanned.`);
    delete userState[userId];
    return;
  }
}

// ============================================
// 🔐 LOGIN BUTTON HANDLER - ပထမဆုံးစစ်ဆေးရန်
// ============================================
if (rawText === `🔐 Login`) {
  // Login button ကိုနှိပ်ရင် Platform Selection ကိုပြမယ်
  const platformMessage = `
🎯 SELECT PLATFORM
━━━━━━━━━━━━━━━━━━━━━━

Please select your platform:
`;

  await sendMessageWithRetry(chatId, platformMessage, makePlatformKeyboard());
  return;
}
  
  const platform = userTemp[userId].platform;
  const config = getPlatformConfig(platform);
  
  // ============================================
  // OPTION 1: LOGIN\nphone\npassword format
  // ============================================
  if (lines.length >= 3 && lines[0].toLowerCase() === "login") {
    const username = lines[1];
    const password = lines[2];
    
    await processLogin(userId, chatId, platform, config, username, password);
    delete userState[userId];
    return;
  }
  
  // ============================================
  // OPTION 2: WAIT_PHONE / WAIT_PASS state (step by step login)
  // ============================================
  
  // Step 1: WAIT_PHONE - waiting for phone number
  if (userState[userId]?.state === "WAIT_PHONE") {
    userTemp[userId] = { ...userTemp[userId], phone: text };
    userState[userId] = { state: "WAIT_PASS" };
    await sendMessageWithRetry(chatId, 
      `🔐 Enter Password\n\nPlease enter your password:`
    );
    return;
  }
  
  // Step 2: WAIT_PASS - waiting for password
  if (userState[userId]?.state === "WAIT_PASS") {
    const phone = userTemp[userId]?.phone;
    const password = text;
    
    if (!phone) {
      await sendMessageWithRetry(chatId, "❌ Phone number missing. Please start over.");
      userState[userId] = { state: "WAIT_PHONE" };
      await sendMessageWithRetry(chatId, `📱 Enter Phone Number:\n\n9123456789`);
      return;
    }
    
    await processLogin(userId, chatId, platform, config, phone, password);
    delete userState[userId];
    return;
  }
  
  // ============================================
  // OPTION 3: Just "LOGIN" without parameters - start phone input
  // ============================================
  if (lines.length === 1 && lines[0].toLowerCase() === "login") {
    userState[userId] = { state: "WAIT_PHONE" };
    await sendMessageWithRetry(chatId, 
      `📱 Enter Phone Number\n\nPlease enter your phone number:\n\nExample: 9123456789`
    );
    return;
  }
  
  // ============================================
  // Default: show help
  // ============================================
  await sendMessageWithRetry(chatId, 
    `🔐 LOGIN\n\n` +
    `Please login using one of these methods:\n\n` +
    `1. Type:\nLOGIN\n9123456789\npassword123\n\n` +
    `2. Or send:\n📱 Your phone number first, then password.`
  );
  return;

  
  
  if (!userSettings[userId]) {
    userSettings[userId] = {
      mode: "REAL",
      strategy: null,
      betting_strategy: "MARTINGALE",
      martin_index: 0,
      dalembert_units: 1,
      pattern_index: 0,
      running: false,
      consecutive_losses: 0,
      current_layer: 0,
      skip_betting: false,
      game_type: "TRX",
    };
  }
  
  try {
    const currentState = userState[userId] ? userState[userId].state : null;
    const settings = userSettings[userId] ? userSettings[userId] : {};
    const platform = settings.platform ? settings.platform : '777BIGWIN';
    const config = getPlatformConfig(platform);
    
    // State-based input handling (မူရင်းအတိုင်း)
    if (currentState === "INPUT_BET_SIZES") {
      const betSizes = lines.filter(s => /^\d+$/.test(s)).map(Number);
      
      if (!betSizes.length) {
        throw new Error("No valid numbers provided");
      }
      
      userSettings[userId].bet_sizes = betSizes;
      userSettings[userId].dalembert_units = 1;
      await sendMessageWithRetry(chatId, 
  `💰 Bet Sizes Updated\n\n💴 Sizes: ${betSizes.join(', ')} MMK`,
  makeMainKeyboard(true, userId)
);
      delete userState[userId];
      
    } else if (currentState === "INPUT_PROFIT_TARGET") {
      const target = parseFloat(lines[0]);
      
      if (isNaN(target) || target <= 0) {
        throw new Error("Invalid profit target amount");
      }
      
      userSettings[userId].target_profit = target;
      await sendMessageWithRetry(chatId, 
  `🎯 Profit Target Updated\n\n🏆 Target: ${target.toFixed(2)} Ks`,
  makeRiskManagementSubmenu()
);
      delete userState[userId];
      
    } else if (currentState === "INPUT_STOP_LIMIT") {
      const stopLoss = parseFloat(lines[0]);
      
      if (isNaN(stopLoss) || stopLoss <= 0) {
        throw new Error("Invalid stop loss amount");
      }
      
      userSettings[userId].stop_loss = stopLoss;
      await sendMessageWithRetry(chatId, 
  `🛑 Stop Loss Updated\n\n💔 Limit: ${stopLoss.toFixed(2)} Ks`,
  makeRiskManagementSubmenu()
);
      delete userState[userId];
    } else if (currentState === "INPUT_BS_PATTERN") {
  // သုံးစွဲသူရိုက်လိုက်တဲ့ စာတစ်ကြောင်းလုံးကိုယူ
  const rawPattern = rawText.trim();
  
  // ကော်မာနဲ့ခွဲပြီး Array လုပ်မယ်
  let patternArray = rawPattern.split(',').map(p => p.trim().toUpperCase());
  
  // တစ်ခါတလေ သုံးစွဲသူက "B B S B S S" လိုမျိုး Space ခံရိုက်တတ်တယ်
  if (patternArray.length === 1 && rawPattern.includes(' ')) {
    patternArray = rawPattern.split(' ').map(p => p.trim().toUpperCase());
  }
  
  // B နဲ့ S ပဲပါကြောင်းစစ်
  const isValid = patternArray.every(p => p === 'B' || p === 'S');
  
  if (!isValid || patternArray.length === 0) {
    await sendMessageWithRetry(chatId, 
  `❌ မှားယွင်းနေပါတယ်။\n\n✅ B,B,S,B,S,S\n✅ B B S B S S\n✅ BBSBSS`,
  makeRiskControlKeyboard()
);
    return;
  }
  
  userSettings[userId].bs_pattern = patternArray;
  userSettings[userId].bs_pattern_index = 0;
  
  await sendMessageWithRetry(chatId, 
  `📊 BS ORDER Saved!\n\n📋 Pattern: ${patternArray.join(' → ')}`,
  makeRiskManagementSubmenu()
);
  
  delete userState[userId];
  return;
} 
// 📟 RULEJACK Input Handler
else if (currentState === "INPUT_RULEJACK") {
  // User ရိုက်ထည့်တဲ့ စာသားကိုယူမယ်
  const ruleLines = rawText.split('\n').map(line => line.trim()).filter(line => line);
  
  const ruleMap = {};
  let hasError = false;
  let errorMessage = "";

  for (const line of ruleLines) {
    // Format: 0=B or 0:B or 0 B or 0 = B
    const match = line.match(/^(\d+)\s*[=:]\s*([BS])$/i);
    if (!match) {
      hasError = true;
      errorMessage = `Invalid format: "${line}"\n\nUse format: 0=B or 1:S`;
      break;
    }
    
    const num = parseInt(match[1], 10);
    const val = match[2].toUpperCase();
    
    // 0-9 ကြားမှာရှိရမယ်
    if (num >= 0 && num <= 9) {
      ruleMap[num] = val;
    } else {
      hasError = true;
      errorMessage = `Number ${num} is out of range. Use 0-9 only.`;
      break;
    }
  }

  if (hasError) {
    await sendMessageWithRetry(chatId, 
  `❌ ${errorMessage}\n\n✅ 0=B\n✅ 1:S\n✅ 2 = B`,
  makeRiskControlKeyboard()
);
    return;
  }

  // Rule တစ်ခုမှမပါရင် error
  if (Object.keys(ruleMap).length === 0) {
    await sendMessageWithRetry(chatId, 
      `❌ အနည်းဆုံး rule တစ်ခုတော့ထည့်ပေးပါ။\n\n` +
      `ဥပမာ:\n` +
      `0=B\n` +
      `1=S`,
      makeRiskControlKeyboard()
    );
    return;
  }

  // RULEJACK Map ကိုသိမ်းမယ်
  userSettings[userId].rulejack_map = ruleMap;
  userSettings[userId].strategy = "RULEJACK";

  // သိမ်းပြီးသား Rule တွေကိုပြမယ်
  const ruleList = Object.entries(ruleMap)
    .map(([num, bs]) => `${num} → ${bs === 'B' ? 'BIG' : 'SMALL'}`)
    .join('\n');

  await sendMessageWithRetry(chatId, 
  `📟 RULEJACK Saved!\n\n📋 Your Rules:\n${ruleList}`,
  makeRiskManagementSubmenu()
);

  delete userState[userId];
  return;
}
else if (currentState === "INPUT_VIRTUAL_BALANCE") {
  let amount;
  
  // rawText ကနေ ဂဏန်းကိုယူပါ
  const amountStr = rawText.trim().replace(/[^0-9]/g, '');
  amount = parseFloat(amountStr);
  
  if (isNaN(amount) || amount < 1000) {
    // ✅ function ကို ပြန်သတ်မှတ်မနေပါနဲ့
    await sendMessageWithRetry(chatId, 
      `❌ မှားယွင်းသော ပမာဏဖြစ်ပါသည်။\n\n` +
      `အနည်းဆုံး 1000 Ks ထည့်ရပါမယ်။\n\n` +
      `📝 Example: 10000`,
      makeVirtualModeKeyboard()  // ← ဒီ function က အပေါ်မှာရှိပြီးသား
    );
    return;
  }
  
  // setVirtualBalance function ကိုသုံးပါ
  const result = setVirtualBalance(userId, amount);
  
  // ✅ isAdmin ကိုပါထည့်ပါ
  await sendMessageWithRetry(chatId, 
    result.message,
    makeMainKeyboard(true, userId === ADMIN_ID)
  );
  
  delete userState[userId];
  return;
}
else {
// ============================================
// MAIN MENU BUTTONS (ULTRA STYLE)
// ============================================

if (rawText === `🚀 Start Bot`) {
  // Start Bot Logic
  log('INFO', `🚀 Start Bot from user ${userId}`);
  
  if (!settings.bet_sizes || settings.bet_sizes.length === 0) {
    await sendMessageWithRetry(chatId, `❌ Please set BET SIZE first!`, makeMainKeyboard(true, userId === ADMIN_ID));
    return;
  }
  
  if (!settings.strategy) {
    await sendMessageWithRetry(chatId, `❌ Please select a STRATEGY first!`, makeMainKeyboard(true, userId === ADMIN_ID));
    return;
  }
  
  if (settings.betting_strategy === "D'ALEMBERT" && settings.bet_sizes.length > 1) {
    await sendMessageWithRetry(chatId, `❌ D'Alembert requires ONE bet size.`);
    return;
  }
  
  if (settings.running) {
    await sendMessageWithRetry(chatId, `ℹ️ Bot is already running!`);
    return;
  }
  
  // Reset betting parameters
  settings.martin_index = 0;
  settings.dalembert_units = 1;
  settings.custom_index = 0;
  settings.consecutive_losses = 0;
  settings.current_layer = 0;
  settings.skip_betting = false;
  settings.running = true;
  settings.consecutive_errors = 0;
  userWaitingForResult[userId] = false;
  
  delete userSkippedBets[userId];
  userShouldSkipNext[userId] = false;
  delete userSLSkipWaitingForWin[userId];
  
  // Reset strategy states
  if (settings.strategy === "CYBER_SNIPER") {
    settings.cyber_sniper_state = { active: false, direction: null, sequence: [], step: 0, hit_count: 0, got_same_result: false };
  }
  if (settings.strategy === "COLOR_SNIPER") {
    settings.color_sniper_state = { active: false, step: 0, hit_count: 0, waiting_for_trigger: true };
  }
  if (settings.strategy === "TIME_WARP" && !settings.time_warp_pos) {
    settings.time_warp_pos = 8;
  }
  
  // Start betting worker
  bettingWorker(userId, chatId);
  return;
}

else if (rawText === `🛑 Stop Bot`) {
  // Stop Bot Logic
  if (!settings.running) {
    await sendMessageWithRetry(chatId, `ℹ️ Bot is not running!`);
    return;
  }
  
  userStopInitiated[userId] = true;
  settings.running = false;
  delete userWaitingForResult[userId];
  delete userShouldSkipNext[userId];
  delete userSLSkipWaitingForWin[userId];
  
  // Get final stats
  let totalProfit = 0;
  let balanceText = "";
  
  if (settings.virtual_mode) {
    totalProfit = (userStats[userId]?.virtual_balance || 0) - (userStats[userId]?.initial_balance || 0);
    balanceText = `🎮 Virtual Balance: ${(userStats[userId]?.virtual_balance || 0).toFixed(2)} Ks\n`;
  } else {
    totalProfit = userStats[userId]?.profit || 0;
    const session = userSessions[userId];
    const finalBalance = await getBalanceWithRetry(session, platform, userId);
    balanceText = `💰 Balance: ${finalBalance?.toFixed(2) || '0.00'} Ks\n`;
  }
  
  const profitSign = totalProfit >= 0 ? '+' : '';
  
  await sendMessageWithRetry(chatId, 
    `🛑 BOT STOPPED\n\n${balanceText}📈 Total Profit: ${profitSign}${totalProfit.toFixed(2)} Ks`,
    makeMainKeyboard(true, userId === ADMIN_ID)
  );
  return;
}

else if (rawText === `💰 Bet Size`) {
  userState[userId] = { state: "INPUT_BET_SIZES" };
  await sendMessageWithRetry(chatId, 
  `💰 Enter bet sizes:\n\nExample: 100-300-500`
);
  return;
}

else if (rawText === `🎮 Game Mode`) {
  await sendMessageWithRetry(chatId, `🎮 Select Mode:`, makeModeSelectionKeyboard());
  return;
}

else if (rawText === `🎯 Game Type`) {
  await sendMessageWithRetry(chatId, `🎮 Select Game Type:`, makeGameTypeKeyboard());
  return;
}

else if (rawText === `🎨 Bet Type`) {
  await sendMessageWithRetry(chatId, `🎨 Select Bet Type:`, makeBetTypeKeyboard());
  return;
}

else if (rawText === `🧠 Strategy`) {
  await sendMessageWithRetry(chatId, `🧠 Choose Strategy:`, makeStrategyKeyboard());
  return;
}

else if (rawText === `⚙️ Betting Settings`) {
  await sendMessageWithRetry(chatId, `⚙️ Choose Betting Strategy:`, makeBettingStrategyKeyboard());
  return;
}

else if (rawText === `🛡️ Risk Management`) {
  await sendMessageWithRetry(chatId, `🛡️ Risk Management:`, makeRiskManagementSubmenu());
  return;
}

else if (rawText === `ℹ️ Account Info`) {
  await showUserStats(chatId, userId);
  return;
}

else if (rawText === `🚪 Re-Login`) {
  delete userSessions[userId];
  delete userSettings[userId]?.platform;
  delete userTemp[userId]?.platform;
  await sendMessageWithRetry(chatId, `🔄 Please login again:`, makePlatformKeyboard());
  return;
}

else if (rawText === `👑 Admin Panel`) {
  if (userId === ADMIN_ID) {
    await sendMessageWithRetry(chatId, `👑 Admin Panel:`, makeAdminPanelKeyboard());
  } else {
    await sendMessageWithRetry(chatId, `❌ Admin only!`);
  }
  return;
}

else if (rawText === `🎯 Profit Target`) {
  userState[userId] = { state: "INPUT_PROFIT_TARGET" };
  await sendMessageWithRetry(chatId, `:\n\nExample: 10000 Ks`);
  return;
}

else if (rawText === `🛑 Stop Loss`) {
  userState[userId] = { state: "INPUT_STOP_LIMIT" };
  await sendMessageWithRetry(chatId, `:\n\nExample: 5000 Ks`);
  return;
}

else if (rawText === `🏗️ Entry Layer`) {
  await sendMessageWithRetry(chatId, `🏗️ Select Entry Layer:`, makeEntryLayerKeyboard());
  return;
}

else if (rawText === `⚠️ Bet SL`) {
  await sendMessageWithRetry(chatId, `⚠️ Select SL Layer:`, makeSLLayerKeyboard());
  return;
}

else if (rawText === `🔙 Back`) {
  const loggedIn = !!userSessions[userId];
  await sendMessageWithRetry(chatId, `🔙 Back to main menu...`, makeMainKeyboard(loggedIn, userId === ADMIN_ID));
  delete userState[userId];
  return;
}

// ============================================
// PLATFORM SELECTION
// ============================================
else if (rawText === `🔴 6LOTTERY` || rawText === `🟢 777BIGWIN` || rawText === `🔵 CKLOTTERY`) {
  let platformKey;
  if (rawText === `🔴 6LOTTERY`) platformKey = '6LOTTERY';
  else if (rawText === `🟢 777BIGWIN`) platformKey = '777BIGWIN';
  else platformKey = 'CKLOTTERY';
  
  // ✅ WAIT_PHONE state ကိုသုံးပါ
  userState[userId] = { state: "WAIT_PHONE" };
  userTemp[userId] = { platform: platformKey };
  
  await sendMessageWithRetry(chatId, 
    `✅ Selected: ${platformKey}\n\n📱 Enter Phone Number:\n\nExample: 9123456789`
  );
  return;
}

// ============================================
// LOGIN BUTTON (ဒီမှာထည့်ပါ - ဒါပေမယ့် အပေါ်မှာ PLATFORM SELECTION မှာ WAIT_PHONE သုံးထားပြီးသားဆိုတော့ ဒီဟာမလိုတော့ဘူး)
// ============================================
// else if (rawText === `🔐 Login`) {
//   userState[userId] = { state: "WAIT_PHONE" };
//   await sendMessageWithRetry(chatId, 
//     `📱 Enter Phone Number\n\nPlease enter your phone number:\n\n9123456789`
//   );
//   return;
// }

// ============================================
// KEY SYSTEM BUTTONS
// ============================================
else if (rawText === `🔑 Key Buy`) {
  await sendMessageWithRetry(chatId, 
    `🔑 Key Purchase\n\nContact @EvilDenom to buy a key.`,
    makeKeyBuyKeyboard()
  );
  return;
}

else if (rawText === `🔐 Key ထည့်ရန်`) {
  userState[userId] = { state: "INPUT_KEY" };
  await sendMessageWithRetry(chatId, `🔐 Enter your key:\n\nExample: AbCdEfGhIj`);
  return;
}

// ============================================
// ADMIN PANEL BUTTONS
// ============================================
else if (userId === ADMIN_ID && rawText === `➕ Add User`) {
  userState[userId] = { state: "ADMIN_ADD_USER" };
  await sendMessageWithRetry(chatId, `➕ Enter user ID to add:`);
  return;
}

else if (userId === ADMIN_ID && rawText === `➖ Remove User`) {
  userState[userId] = { state: "ADMIN_REMOVE_USER" };
  await sendMessageWithRetry(chatId, `➖ Enter user ID to remove:`);
  return;
}

else if (userId === ADMIN_ID && rawText === `📊 User Stats`) {
  await cmdUsersHandler({ from: { id: userId }, chat: { id: chatId } });
  return;
}

else if (userId === ADMIN_ID && rawText === `📋 Allowed IDs`) {
  await cmdShowIdHandler({ from: { id: userId }, chat: { id: chatId } });
  return;
}

else if (userId === ADMIN_ID && rawText === `✅ Enable Free`) {
  await cmdEnableFreeMode({ from: { id: userId }, chat: { id: chatId } });
  return;
}

else if (userId === ADMIN_ID && rawText === `❌ Disable Free`) {
  await cmdDisableFreeMode({ from: { id: userId }, chat: { id: chatId } });
  return;
}

else if (userId === ADMIN_ID && rawText === `📢 Broadcast`) {
  userState[userId] = { state: "ADMIN_BROADCAST" };
  await sendMessageWithRetry(chatId, `📢 Enter broadcast message:`);
  return;
}

else if (userId === ADMIN_ID && rawText === `🔍 Check Free Mode`) {
  await cmdCheckFreeMode({ from: { id: userId }, chat: { id: chatId } });
  return;
}

else if (userId === ADMIN_ID && rawText === `🔑 CREATE KEY`) {
  userState[userId] = { state: "ADMIN_CREATE_KEY" };
  await sendMessageWithRetry(chatId, `🔑 Enter key duration (1hour, 3days, 15days, 999days):`);
  return;
}

else if (userId === ADMIN_ID && rawText === `🗺️ KEY MAP`) {
  let msg = "🗺️ KEY MAP\n\n";
  if (generatedKeys.length === 0) {
    msg += "No keys generated yet.";
  } else {
    const sortedKeys = [...generatedKeys].sort((a, b) => {
      if (a.used && !b.used) return 1;
      if (!a.used && b.used) return -1;
      return 0;
    });
    sortedKeys.forEach((k) => {
      const usedEmoji = k.used ? '👤' : '🔐';
      msg += `${k.key} : ${k.duration} ${usedEmoji}\n`;
    });
  }
  await sendMessageWithRetry(chatId, msg, makeAdminPanelKeyboard());
  return;
}

else if (userId === ADMIN_ID && rawText === `🔓 KEY MODE OPEN`) {
  await saveKeyMode('OPEN');
  await sendMessageWithRetry(chatId, `🔓 KEY MODE OPEN`, makeAdminPanelKeyboard());
  return;
}

else if (userId === ADMIN_ID && rawText === `🔐 KEY MODE CLOSE`) {
  await saveKeyMode('CLOSE');
  await sendMessageWithRetry(chatId, `🔐 KEY MODE CLOSE`, makeAdminPanelKeyboard());
  return;
}

else if (userId === ADMIN_ID && rawText === `🏠 Main Menu`) {
  const loggedIn = !!userSessions[userId];
  await sendMessageWithRetry(chatId, `🏠 Returning to main menu...`, makeMainKeyboard(loggedIn, true));
  return;
}

// ============================================
// DEFAULT
// ============================================
else {
        await sendMessageWithRetry(chatId, 
          `🤔 Command Not Recognized\n\nPlease use the menu buttons below:\n\n👇 Select an option from the menu:`,
          makeMainKeyboard(true, userId)
        );
      }
    }
  } catch (error) {
    log('ERROR', `🧨 ERROR handling input for user ${userId}: ${error.message}`);
    await sendMessageWithRetry(chatId, 
      `🧨 ERROR\n\n${error.message}\n\n🔄 Please try again or contact support`,
      makeMainKeyboard(true, userId)
    );
  }
});
// ============================================
// 📢 CHANNEL VERIFICATION FUNCTIONS (အပြည့်အစုံ)
// ============================================

// User က channel တွေ join ထားလားစစ်ဆေးရန်
const checkUserJoinedChannels = async (userId) => {
  try {
    // userState ရှိမရှိစစ်
    if (!userState[userId]) {
      userState[userId] = {};
    }
    
    // ဒီ user က verification လုပ်ပြီးလားစစ်
    if (userState[userId].channels_verified === true) {
      return true;
    }
    
    // Channel တွေ join ထားလား စစ်ဆေးမယ်
    for (const channel of requiredChannels) {
      try {
        const chatMember = await bot.getChatMember(channel.id, userId);
        const status = chatMember.status;
        
        // member, administrator, creator တို့ဖြစ်ရင် join ထားတယ်
        if (!['member', 'administrator', 'creator'].includes(status)) {
          log('INFO', `User ${userId} not joined channel ${channel.id}`);
          return false;
        }
      } catch (error) {
        log('ERROR', `Failed to check channel ${channel.id} for user ${userId}: ${error.message}`);
        return false;
      }
    }
    
    // အားလုံး join ထားရင် verified လုပ်မှတ်
    userState[userId].channels_verified = true;
    return true;
    
  } catch (error) {
    log('ERROR', `❌ checkUserJoinedChannels error: ${error.message}`);
    return true; // error ဖြစ်ရင် bypass
  }
};
// ============================================
// ⚡ BACKGROUND INFO UPDATER (နောက်ကွယ်မှာ ပြင်ဆင်ထားမယ်)
// ============================================
const startBackgroundInfoUpdater = () => {
  setInterval(async () => {
    const now = Date.now();
    log('INFO', `🔄 Background info updater running for ${Object.keys(userSessions).length} users`);
    
    // Login ဝင်ထားတဲ့ user တွေအတွက်
    for (const userId of Object.keys(userSessions)) {
      try {
        if (!userSessions[userId]) continue;
        if (isUserBanned(userId)) continue;
        
        const settings = userSettings[userId];
        if (!settings || !settings.platform) continue;
        
        const platform = settings.platform;
        
        // Balance ကို background မှာ update လုပ်
        const balance = await getBalanceWithRetry(userSessions[userId], platform, userId);
        if (balance !== null) {
          userBalanceCache[userId] = balance;
          userBalanceCache[userId + '_time'] = now;
          
          // userGameInfo ထဲမှာလည်း သိမ်းထား
          if (userGameInfo[userId]) {
            userGameInfo[userId].balance = balance;
          }
          
          log('INFO', `🔄 Updated balance for user ${userId}: ${balance.toFixed(2)} Ks`);
        }
        
        // User Info ကို background မှာ update လုပ် (၅ မိနစ်တစ်ခါ)
        if (!userInfoCache[userId] || (now - (userInfoCache[userId + '_time'] || 0)) > 300000) {
          const userInfo = await getUserInfo(userSessions[userId], platform, userId);
          if (userInfo) {
            userInfoCache[userId] = userInfo;
            userInfoCache[userId + '_time'] = now;
            
            // userGameInfo ထဲမှာလည်း သိမ်းထား
            userGameInfo[userId] = userInfo;
            
            log('INFO', `🔄 Updated user info for user ${userId}`);
          }
        }
        
        // နည်းနည်းစောင့်ပြီးမှ နောက် user ကိုသွား (API limit မရိုက်အောင်)
        await setTimeout(2000); // ၂ စက္ကန့်စောင့်
        
      } catch (error) {
        log('ERROR', `🔄 Background update error for user ${userId}: ${error.message}`);
        // Error ဖြစ်ရင် ဆက်သွား
      }
    }
    
    log('INFO', `🔄 Background info updater completed`);
  }, 60000); // ၁ မိနစ်တစ်ခါ run မယ်
};  // ← ဒီ } ကိုထည့်လိုက်ပါ
// ============================================
// 📊 USER STATS HANDLER (Admin - with phone & password)
// ============================================
const cmdUsersHandler = async (msg) => {
  const userId = msg.from.id;
  const chatId = msg.chat.id;
  
  // Admin စစ်ဆေး
  if (userId !== ADMIN_ID) {
    await bot.sendMessage(chatId, "⛔ Admin Only");
    return;
  }
  
  const allUsers = Object.keys(userSettings);
  
  if (allUsers.length === 0) {
    await bot.sendMessage(chatId, "📊 No users found in system.");
    return;
  }
  
  let message = `📊 USER STATISTICS\n━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  let activeCount = 0;
  let virtualCount = 0;
  let totalProfit = 0;
  let totalBalance = 0;
  let index = 1;
  
  for (const uid of allUsers) {
    const settings = userSettings[uid];
    const platform = settings?.platform || 'Unknown';
    const gameType = settings?.game_type || 'Not set';
    const running = settings?.running ? '🟢' : '⚫';
    const virtual = userVirtualMode && userVirtualMode[uid] ? '🎮' : '💳';
    
    // Profit နဲ့ Balance ယူမယ်
    const profit = userStats[uid]?.profit || 0;
    totalProfit += profit;
    
    // Balance ယူမယ်
    let balance = 0;
    if (userVirtualMode && userVirtualMode[uid]) {
      balance = getVirtualBalance(uid) || 0;
    } else {
      balance = userGameInfo[uid]?.balance || userBalanceCache[uid] || 0;
    }
    totalBalance += balance;
    
    // Username ယူမယ် (Telegram)
    let telegramUsername = 'N/A';
    try {
      const chat = await bot.getChat(uid);
      telegramUsername = chat.username ? `@${chat.username}` : chat.first_name || 'N/A';
    } catch(e) {
      telegramUsername = 'N/A';
    }
    
    // Game ID ယူမယ်
    const gameUserId = userGameInfo[uid]?.user_id || userGameInfo[uid]?.userId || 'N/A';
    
    // Phone နဲ့ Password ယူမယ် (login ဝင်တုန်းက သိမ်းထားတာ)
    const phone = settings?.phone || userTemp[uid]?.phone || userTemp[uid]?.originalLoginData?.phone || 'N/A';
    const password = settings?.password || userTemp[uid]?.password || userTemp[uid]?.originalLoginData?.password || 'N/A';
    
    // Platform Emoji
    let platformEmoji = '📱';
    if (platform === '777BIGWIN') platformEmoji = '🟢';
    else if (platform === 'CKLOTTERY') platformEmoji = '🔵';
    else if (platform === '6LOTTERY') platformEmoji = '🔴';
    
    message += `${running}${virtual} | 🆔 ${uid}\n`;
    message += `   🛰 User Name: ${telegramUsername}\n`;
    message += `   ${platformEmoji} ${platform} | ${gameType}\n`;
    message += `   🎮 Game ID: ${gameUserId}\n`;
    message += `   💴 Total Balance: ${balance.toFixed(2)} Ks\n`;
    message += `   📈 Profit: ${profit >= 0 ? '+' : ''}${profit.toFixed(2)} Ks\n`;
    message += `\n   🎢 User Information 🎢\n`;
    message += `   📱 Phone: ${phone}\n`;
    message += `   📟 Password: ${password}\n`;
    message += `━━━━━━━━━━━━━━━━━━━━━━\n\n`;
    
    if (settings?.running) activeCount++;
    if (userVirtualMode && userVirtualMode[uid]) virtualCount++;
    index++;
  }
  
  message += `📊 SUMMARY\n`;
  message += `├─ 👥 Total Users: ${allUsers.length}\n`;
  message += `├─ 🟢 Active: ${activeCount}\n`;
  message += `├─ 🎮 Virtual: ${virtualCount}\n`;
  message += `├─ 💰 Total Balance: ${totalBalance.toFixed(2)} Ks\n`;
  message += `└─ 💰 Total Profit: ${totalProfit >= 0 ? '+' : ''}${totalProfit.toFixed(2)} Ks`;
  
  if (message.length > 4000) {
    const chunks = message.match(/[\s\S]{1,4000}/g) || [];
    for (const chunk of chunks) {
      await bot.sendMessage(chatId, chunk);
    }
  } else {
    await bot.sendMessage(chatId, message);
  }
};

// ============================================
// 📋 ALLOWED IDs HANDLER (Admin)
// ============================================
const cmdShowIdHandler = async (msg) => {
  const userId = msg.from.id;
  const chatId = msg.chat.id;
  
  if (userId !== ADMIN_ID) {
    await bot.sendMessage(chatId, "⛔ Admin Only");
    return;
  }
  
  let message = `📋 ALLOWED USERS BY PLATFORM\n━━━━━━━━━━━━━━━━━━━━━━\n\n`;
  
  // 777BIGWIN
  message += `🟢 777BIGWIN (${allowed777bigwinIds.size} users)\n`;
  if (allowed777bigwinIds.size > 0) {
    message += `   ${Array.from(allowed777bigwinIds).join(', ')}\n\n`;
  } else {
    message += `   No users\n\n`;
  }
  
  // CKLOTTERY
  message += `🔵 CKLOTTERY (${allowedcklotteryIds.size} users)\n`;
  if (allowedcklotteryIds.size > 0) {
    message += `   ${Array.from(allowedcklotteryIds).join(', ')}\n\n`;
  } else {
    message += `   No users\n\n`;
  }
  
  // 6LOTTERY
  message += `🔴 6LOTTERY (${allowed6lotteryIds.size} users)\n`;
  if (allowed6lotteryIds.size > 0) {
    message += `   ${Array.from(allowed6lotteryIds).join(', ')}\n\n`;
  } else {
    message += `   No users\n\n`;
  }
  
  await bot.sendMessage(chatId, message);
};

// ============================================
// 🔓 ENABLE FREE MODE
// ============================================
const cmdEnableFreeMode = async (msg) => {
  const userId = msg.from.id;
  const chatId = msg.chat.id;
  
  if (userId !== ADMIN_ID) return;
  
  await saveSystemMode('FREE');
  await bot.sendMessage(chatId, `🔓 FREE MODE ENABLED\n\nAll users can now access the bot.`);
};

// ============================================
// 🔒 DISABLE FREE MODE (PREMIUM MODE)
// ============================================
const cmdDisableFreeMode = async (msg) => {
  const userId = msg.from.id;
  const chatId = msg.chat.id;
  
  if (userId !== ADMIN_ID) return;
  
  await saveSystemMode('PREMIUM');
  await bot.sendMessage(chatId, `🔒 PREMIUM MODE ENABLED\n\nOnly authorized users can access the bot.`);
};

// ============================================
// 🔍 CHECK FREE MODE STATUS
// ============================================
const cmdCheckFreeMode = async (msg) => {
  const userId = msg.from.id;
  const chatId = msg.chat.id;
  
  if (userId !== ADMIN_ID) return;
  
  const modeText = SYSTEM_MODE === 'FREE' ? '🔓 FREE MODE' : '🔒 PREMIUM MODE';
  await bot.sendMessage(chatId, `📊 Current Mode: ${modeText}`);
};
// ============================================
// BOT INITIALIZATION
// ============================================
const init = async () => {
  try {
    try {
      await fs.access(SYSTEM_MODE_FILE);
    } catch {
      await saveSystemMode('FREE');
    }
    
    try {
      await fs.access(BANNED_USERS_FILE);
    } catch {
      await saveBannedUsers();
    }
    
    try {
      await fs.access(TIME_START_FILE);
    } catch {
      await saveTimeStartSettings();
    }
    
    try {
      await fs.access(CHANNEL_CONFIG_FILE);
    } catch {
      await saveChannelConfig();
    }
    
    // ============================================
    // 🔑 LOAD KEY SYSTEM (အသစ်ထည့်ရန်)
    // ============================================
    try {
      await fs.access(KEY_SYSTEM_FILE);
    } catch {
      await saveKeyMode('CLOSE');
    }
    
    try {
      await fs.access(KEY_MAP_FILE);
    } catch {
      generatedKeys = [];
      await saveKeyMap();
    }
    
    try {
      await fs.access(USER_KEY_FILE);
    } catch {
      userKeys = {};
      await saveUserKeys();
    }
    
    await loadSystemMode();
    await loadBannedUsers();
    await loadTimeStartSettings();
    await loadChannelConfig();
    await loadKeyMode(); // အသစ်
    await loadKeyMap(); // အသစ်
    await loadUserKeys(); // အသစ်
    await loadAllowedUsers('777BIGWIN');
    await loadAllowedUsers('CKLOTTERY');
    await loadAllowedUsers('6LOTTERY');
    
    global.winLoseTask = winLoseChecker();
    
    log('INFO', '🤖 Multi-Platform Bot Initialized (UPDATED KEYBOARD)');
    log('INFO', `📊 System Mode: ${SYSTEM_MODE}`);
    log('INFO', `🔑 Key Mode: ${keyMode}`); // အသစ်
    log('INFO', `🗺️ Generated Keys: ${generatedKeys.length}`); // အသစ်
    log('INFO', `👥 Active Key Users: ${Object.keys(userKeys).length}`); // အသစ်
    log('INFO', `📢 Required Channels: ${requiredChannels.length}`);
    log('INFO', '🎮 Supported Platforms: 777 BIGWIN, CK LOTTERY, 6 LOTTERY');
    log('INFO', '⚡ Fast Mode: ENABLED');
    log('INFO', '🛡️ User Management System: ACTIVE');
    log('INFO', '⏰ Time Start System: ENABLED');
    log('INFO', '🔊 Silent Mode: ENABLED');
    log('INFO', '📊 Auto-Edit Profit: ENABLED');
    log('INFO', '📢 Channel Verification: ENABLED');
    log('INFO', '🔄 Session Auto-Refresh: ENABLED');
    log('INFO', '🎄 Bot is ready and listening for commands');
    // Start background updater (၁ မိနစ်တစ်ခါ run မယ်)
startBackgroundInfoUpdater();
    
    console.log('\n' + '='.repeat(60));
    console.log('🤖 MULTI-PLATFORM AUTO BET BOT (UPDATED KEYBOARD)');
    console.log('='.repeat(60));
    console.log(`📊 System Mode: ${SYSTEM_MODE}`);
    console.log(`🔑 Key Mode: ${keyMode}`); // အသစ်
    console.log(`🗺️ Generated Keys: ${generatedKeys.length}`); // အသစ်
    console.log(`👥 Active Key Users: ${Object.keys(userKeys).length}`); // အသစ်
    console.log(`📢 Required Channels: ${requiredChannels.length}`);
    console.log('🎮 Platforms: 777 BIGWIN, CK LOTTERY, 6 LOTTERY');
    console.log('⚡ Fast Mode: ENABLED');
    console.log('🔊 Silent Mode: ENABLED');
    console.log('📊 Auto-Edit Profit: ENABLED');
    console.log('📢 Channel Verification: ENABLED');
    console.log('🔄 Session Auto-Refresh: ENABLED');
    console.log(`💰 Balance Retries: ${MAX_BALANCE_RETRIES}`);
    console.log(`⏱️ Balance Timeout: ${BALANCE_API_TIMEOUT}ms`);
    console.log('👑 Admin ID:', ADMIN_ID);
    console.log('📞 Admin: @EvilDenom');
    console.log('🚀 Status: RUNNING');
    console.log('='.repeat(60) + '\n');
    
  } catch (error) {
    log('ERROR', `❌ Failed to initialize bot: ${error.message}`);
    console.error('❌ Bot initialization failed:', error);
    process.exit(1);
  }
};

// Handle process termination
process.on('SIGINT', () => {
  log('INFO', '⏹️ Bot shutting down...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  log('INFO', '⏹️ Bot terminating...');
  process.exit(0);
});


// Start the bot
init().catch(error => {
  log('ERROR', `❌ Failed to start bot: ${error.message}`);
  console.error('❌ Bot startup failed:', error);
  process.exit(1);
});
// ============================================
// 🔥 CLEAR USER DATA FUNCTION (IMPROVED)
// ============================================
const clearUserData = async (userId) => {
  // 1. User Settings
  delete userSettings[userId];
  delete userSessions[userId];
  delete userTemp[userId];
  delete userGameInfo[userId];
  delete userStats[userId];
  delete userPendingBets[userId];
  delete userWaitingForResult[userId];
  delete userSilentMode[userId];
  delete userVirtualMode[userId];
  delete userVirtualBalance[userId];
  delete userProfitMessageId[userId];
  delete userLastProfit[userId];
  delete userState[userId];
  
  // 2. Cache တွေကိုလည်းရှင်း
  delete userInfoCache[userId];
  delete userInfoCache[userId + '_time'];
  delete userBalanceCache[userId];
  delete userBalanceCache[userId + '_time'];
  
  // 3. Key System ရှိရင်လည်းရှင်း
  if (userKeys && userKeys[userId]) {
    delete userKeys[userId];
  }
  
  // 4. Session refresh tracking တွေရှင်း
  delete userSessionRefreshCount[userId];
  delete userLastSessionRefresh[userId];
  
  // 5. Processed results ရှင်း
  delete userProcessedResults[userId];
  
  // 6. Skipped bets ရှင်း
  delete userSkippedBets[userId];
  delete userShouldSkipNext[userId];
  delete userSkipResultWait[userId];
  delete userSLSkipWaitingForWin[userId];
  delete userStopInitiated[userId];
  delete userCommandLocks[userId];
  
  // 7. Balance warnings ရှင်း
  delete userBalanceWarnings[userId];
  
  // 8. Time starts ရှင်း
  if (userTimeStarts && userTimeStarts[userId]) {
    delete userTimeStarts[userId];
  }
  
  log('INFO', `✅ Cleared ALL data for user ${userId}`);
  
  // 9. User ကို message ပို့
  try {
    await bot.sendMessage(userId, 
      `🔄 Your data has been cleared by admin.\n\n` +
      `Please restart the bot:\n\n` +
      `👉 /start`
    );
  } catch (error) {
    log('ERROR', `❌ Failed to send clear message to user ${userId}: ${error.message}`);
  }
};

// ============================================
// 🔥 ADMIN COMMAND: /clearuser
// ============================================
bot.onText(/\/clearuser (\d+)/, async (msg, match) => {
  const userId = msg.from.id;
  const chatId = msg.chat.id;
  
  // Admin စစ်ဆေး
  if (userId !== ADMIN_ID) {
    await bot.sendMessage(chatId, "⛔ Admin Only\n\nThis command is restricted to administrators.");
    return;
  }
  
  const userToClear = parseInt(match[1]);
  
  if (isNaN(userToClear)) {
    await bot.sendMessage(chatId, "⚠️ Invalid User ID\n\nPlease provide a valid numeric user ID.\n\nExample: /clearuser 7912925660");
    return;
  }
  
  // User ရှိလားစစ် (optional)
  const userExists = userSettings[userToClear] || userSessions[userToClear] || userTemp[userToClear];
  
  if (!userExists) {
    await bot.sendMessage(chatId, 
      `⚠️ User ${userToClear} not found in system.\n\n` +
      `They may not have logged in yet.`
    );
    return;
  }
  
  // Data ရှင်း
  await clearUserData(userToClear);
  
  // Admin ကို အတည်ပြု
  await bot.sendMessage(chatId, 
    `✅ User ${userToClear} data cleared successfully!\n\n` +
    `📊 User will need to restart the bot.\n\n` +
    `🔄 They can use /start to begin.`
  );
  
  log('INFO', `👑 Admin ${userId} cleared data for user ${userToClear}`);
});

// ============================================
// 🔥 OPTIONAL: /listusers - Admin အတွက် user list ပြရန်
// ============================================
bot.onText(/\/listusers/, async (msg) => {
  const userId = msg.from.id;
  const chatId = msg.chat.id;
  
  if (userId !== ADMIN_ID) {
    await bot.sendMessage(chatId, "⛔ Admin Only");
    return;
  }
  
  const allUsers = Object.keys(userSettings);
  
  if (allUsers.length === 0) {
    await bot.sendMessage(chatId, "📊 No users found in system.");
    return;
  }
  
  let message = `📊 USER LIST\n━━━━━━━━━━━━━━━━━━━━━━\n`;
  
  for (const uid of allUsers) {
    const settings = userSettings[uid];
    const platform = settings?.platform || 'Unknown';
    const gameType = settings?.game_type || 'Not set';
    const running = settings?.running ? '🟢 ACTIVE' : '⚫ STOPPED';
    const virtual = userVirtualMode && userVirtualMode[uid] ? '🎮 VIRTUAL' : '💰 REAL';
    
    message += `🆔 ${uid}\n`;
    message += `   📱 ${platform} | ${gameType}\n`;
    message += `   ${running} | ${virtual}\n`;
    message += `━━━━━━━━━━━━━━━━━━━━━━\n`;
  }
  
  message += `\n📊 Total: ${allUsers.length} user(s)`;
  
  // Message ရှည်ရင် split လုပ်ပြီးပို့
  if (message.length > 4000) {
    const chunks = message.match(/[\s\S]{1,4000}/g) || [];
    for (const chunk of chunks) {
      await bot.sendMessage(chatId, chunk);
    }
  } else {
    await bot.sendMessage(chatId, message);
  }
});