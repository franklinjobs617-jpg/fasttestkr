/**
 * 用户档案数据模型
 */
class UserProfile {
  constructor(data = {}) {
    this.id = data.id || this._generateId();
    this.createdAt = data.createdAt || new Date().toISOString();
    this.nickname = data.nickname || '게이머';
    this.level = data.level || 1;
    this.experience = data.experience || 0;
    this.totalTests = data.totalTests || 0;
    this.totalRounds = data.totalRounds || 0;
    this.bestScore = data.bestScore || null;
    this.currentStreak = data.currentStreak || 0;
    this.longestStreak = data.longestStreak || 0;
    this.lastTestDate = data.lastTestDate || null;
    this.statistics = data.statistics || new UserStatistics();
    this.preferences = data.preferences || new UserPreferences();
    this.achievements = data.achievements || [];
  }

  /**
   * 生成唯一ID
   * @private
   */
  _generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  /**
   * 更新用户档案
   * @param {Object} updates - 更新的字段
   */
  update(updates) {
    Object.assign(this, updates);
    this.updatedAt = new Date().toISOString();
  }

  /**
   * 获取序列化的用户数据
   */
  toJSON() {
    return {
      ...this,
      statistics: this.statistics instanceof UserStatistics ? 
        this.statistics.toJSON() : this.statistics,
      preferences: this.preferences instanceof UserPreferences ? 
        this.preferences.toJSON() : this.preferences
    };
  }
}

/**
 * 用户统计信息数据模型
 */
class UserStatistics {
  constructor(data = {}) {
    this.averageReactionTime = data.averageReactionTime || 0;
    this.bestReactionTime = data.bestReactionTime || null;
    this.consistency = data.consistency || 0;
    this.improvementRate = data.improvementRate || 0;
    this.favoriteMode = data.favoriteMode || 'standard';
    this.totalPlayTime = data.totalPlayTime || 0;
    this.testsCompleted = data.testsCompleted || 0;
    this.successfulRounds = data.successfulRounds || 0;
    this.accuracyRate = data.accuracyRate || 0;
    this.medianReactionTime = data.medianReactionTime || 0;
    this.topPercentile = data.topPercentile || null;
  }

  /**
   * 更新统计信息
   * @param {Object} updates - 更新的统计字段
   */
  update(updates) {
    Object.assign(this, updates);
  }

  /**
   * 获取序列化的统计数据
   */
  toJSON() {
    return { ...this };
  }
}

/**
 * 用户偏好设置数据模型
 */
class UserPreferences {
  constructor(data = {}) {
    this.soundEffects = data.soundEffects !== undefined ? data.soundEffects : false;
    this.hapticFeedback = data.hapticFeedback !== undefined ? data.hapticFeedback : true;
    this.animations = data.animations !== undefined ? data.animations : true;
    this.difficulty = data.difficulty || 'normal';
    this.language = data.language || 'ko';
    this.theme = data.theme || 'auto'; // auto, light, dark
    this.notificationEnabled = data.notificationEnabled !== undefined ? data.notificationEnabled : true;
    this.dataSharing = data.dataSharing !== undefined ? data.dataSharing : false;
  }

  /**
   * 更新偏好设置
   * @param {Object} updates - 更新的偏好字段
   */
  update(updates) {
    Object.assign(this, updates);
  }

  /**
   * 获取序列化的偏好数据
   */
  toJSON() {
    return { ...this };
  }
}

/**
 * 测试结果数据模型
 */
class TestResult {
  constructor(data = {}) {
    this.id = data.id || this._generateId();
    this.userId = data.userId || null;
    this.timestamp = data.timestamp || new Date().toISOString();
    this.mode = data.mode || 'standard';
    this.scores = data.scores || []; // 每轮的反应时间
    this.average = data.average || 0;
    this.best = data.best || 0;
    this.worst = data.worst || 0;
    this.consistency = data.consistency || 0;
    this.tier = data.tier || 'UNRANKED';
    this.duration = data.duration || 0; // 测试持续时间
    this.numberOfRounds = data.numberOfRounds || 0;
    this.deviceInfo = data.deviceInfo || this._getDeviceInfo();
    this.environment = data.environment || 'web';
    this.precisionTimerUsed = data.precisionTimerUsed || true; // 是否使用高精度计时器
  }

  /**
   * 生成唯一ID
   * @private
   */
  _generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  /**
   * 获取设备信息
   * @private
   */
  _getDeviceInfo() {
    return {
      userAgent: navigator.userAgent,
      platform: navigator.platform,
      hardwareConcurrency: navigator.hardwareConcurrency || null,
      deviceMemory: navigator.deviceMemory || null,
      screenResolution: `${screen.width}x${screen.height}`,
      viewportSize: `${window.innerWidth}x${window.innerHeight}`
    };
  }

  /**
   * 计算测试统计信息
   */
  calculateStats() {
    if (this.scores.length === 0) return;

    this.average = Math.round(this.scores.reduce((sum, score) => sum + score, 0) / this.scores.length);
    this.best = Math.min(...this.scores);
    this.worst = Math.max(...this.scores);
    this.numberOfRounds = this.scores.length;

    // 计算一致性
    const mean = this.average;
    const variance = this.scores.reduce((sum, score) => sum + Math.pow(score - mean, 2), 0) / this.scores.length;
    const stdDev = Math.sqrt(variance);
    this.consistency = Math.max(0, Math.min(100, 100 - (stdDev / mean) * 100));

    // 计算等级
    this.tier = this._calculateTier(this.average);
  }

  /**
   * 计算等级
   * @private
   */
  _calculateTier(average) {
    if (average <= 150) return 'CHALLENGER';
    if (average <= 180) return 'GRANDMASTER';
    if (average <= 220) return 'DIAMOND';
    if (average <= 260) return 'PLATINUM';
    if (average <= 300) return 'GOLD';
    if (average <= 350) return 'SILVER';
    return 'BRONZE';
  }

  /**
   * 获取序列化的测试结果
   */
  toJSON() {
    return { ...this };
  }
}

/**
 * 成就数据模型
 */
class Achievement {
  constructor(data = {}) {
    this.id = data.id || this._generateId();
    this.name = data.name || '';
    this.description = data.description || '';
    this.points = data.points || 10; // 成就点数
    this.category = data.category || 'general'; // general, speed, consistency, streak, etc.
    this.icon = data.icon || 'fa-trophy';
    this.unlockedAt = data.unlockedAt || null;
    this.requirements = data.requirements || {}; // 成就解锁条件
    this.hidden = data.hidden || false; // 是否为隐藏成就
  }

  /**
   * 生成唯一ID
   * @private
   */
  _generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  /**
   * 解锁成就
   */
  unlock() {
    if (!this.unlockedAt) {
      this.unlockedAt = new Date().toISOString();
      return true;
    }
    return false;
  }

  /**
   * 检查是否已解锁
   */
  isUnlocked() {
    return !!this.unlockedAt;
  }

  /**
   * 获取序列化的成就数据
   */
  toJSON() {
    return { ...this };
  }
}

/**
 * 数据验证和完整性检查工具
 */
class DataValidator {
  /**
   * 验证用户档案数据
   * @param {Object} profile - 用户档案数据
   * @returns {boolean} 是否有效
   */
  static validateUserProfile(profile) {
    if (!profile || typeof profile !== 'object') {
      return false;
    }

    // 必需字段检查
    const requiredFields = ['id', 'createdAt'];
    for (const field of requiredFields) {
      if (!(field in profile)) {
        return false;
      }
    }

    // 数据类型检查
    if (typeof profile.id !== 'string' || profile.id.length === 0) {
      return false;
    }

    // 日期格式检查
    const date = new Date(profile.createdAt);
    if (isNaN(date.getTime())) {
      return false;
    }

    return true;
  }

  /**
   * 验证测试结果数据
   * @param {Object} result - 测试结果数据
   * @returns {boolean} 是否有效
   */
  static validateTestResult(result) {
    if (!result || typeof result !== 'object') {
      return false;
    }

    // 必需字段检查
    const requiredFields = ['id', 'timestamp', 'scores'];
    for (const field of requiredFields) {
      if (!(field in result)) {
        return false;
      }
    }

    // scores 应该是一个数组
    if (!Array.isArray(result.scores)) {
      return false;
    }

    // 检查分数是否都是数字且在合理范围内
    for (const score of result.scores) {
      if (typeof score !== 'number' || score < 0 || score > 10000) { // 10秒作为上限
        return false;
      }
    }

    return true;
  }

  /**
   * 验证成就数据
   * @param {Object} achievement - 成就数据
   * @returns {boolean} 是否有效
   */
  static validateAchievement(achievement) {
    if (!achievement || typeof achievement !== 'object') {
      return false;
    }

    // 必需字段检查
    const requiredFields = ['id', 'name', 'description'];
    for (const field of requiredFields) {
      if (!(field in achievement)) {
        return false;
      }
    }

    return true;
  }
}

// 导出所有模型类
window.UserProfile = UserProfile;
window.UserStatistics = UserStatistics;
window.UserPreferences = UserPreferences;
window.TestResult = TestResult;
window.Achievement = Achievement;
window.DataValidator = DataValidator;