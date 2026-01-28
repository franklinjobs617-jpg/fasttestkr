/**
 * 数据管理模块 - 处理用户数据存储、统计和分析
 */
class DataManager extends BaseModule {
  constructor(moduleSystem) {
    super(moduleSystem);
    
    this.storageKeys = {
      userProfile: 'reactionTest_userProfile',
      testHistory: 'reactionTest_testHistory',
      achievements: 'reactionTest_achievements',
      settings: 'reactionTest_settings',
      highScore: 'reactionHighScore' // 保持向后兼容
    };
    
    this.userProfile = null;
    this.testHistory = [];
    this.achievements = [];
    this.maxHistoryEntries = 1000;
  }

  async initialize() {
    await super.initialize();
    
    this.log('log', 'Initializing DataManager');
    
    // 加载用户数据
    this._loadUserData();
    
    // 绑定事件监听器
    this._bindEvents();
    
    // 初始化用户配置文件（如果不存在）
    if (!this.userProfile) {
      this._createUserProfile();
    }
    
    // 数据迁移（从旧版本）
    this._migrateOldData();
    
    // 启动数据完整性定时检查
    this._startDataIntegrityCheck();
    
    this.log('log', 'DataManager initialized successfully');
  }
  
  /**
   * 启动数据完整性定时检查
   * @private
   */
  _startDataIntegrityCheck() {
    // 每隔一段时间检查数据完整性
    setInterval(() => {
      this._performDataIntegrityCheck();
    }, 30 * 60 * 1000); // 每30分钟检查一次
  }
  
  /**
   * 执行数据完整性检查
   * @private
   */
  _performDataIntegrityCheck() {
    this.log('log', 'Performing data integrity check');
    
    // 检查用户配置文件
    if (this.userProfile && !DataValidator.validateUserProfile(this.userProfile)) {
      this.log('error', 'User profile failed integrity check, recreating');
      this._createUserProfile();
    }
    
    // 检查测试历史
    const validHistory = [];
    for (const result of this.testHistory) {
      if (DataValidator.validateTestResult(result)) {
        validHistory.push(result);
      } else {
        this.log('warn', 'Invalid test result detected, removing', result);
      }
    }
    
    if (validHistory.length !== this.testHistory.length) {
      this.log('warn', `Removed ${this.testHistory.length - validHistory.length} invalid test results`);
      this.testHistory = validHistory;
      this._saveTestHistory();
    }
    
    // 检查成就数据
    const validAchievements = [];
    for (const achievement of this.achievements) {
      if (DataValidator.validateAchievement(achievement)) {
        validAchievements.push(achievement);
      } else {
        this.log('warn', 'Invalid achievement detected, removing', achievement);
      }
    }
    
    if (validAchievements.length !== this.achievements.length) {
      this.log('warn', `Removed ${this.achievements.length - validAchievements.length} invalid achievements`);
      this.achievements = validAchievements;
      this._saveAchievements();
    }
  }

  /**
   * 获取用户配置文件
   * @returns {Object} 用户配置文件
   */
  getUserProfile() {
    return { ...this.userProfile };
  }

  /**
   * 更新用户配置文件
   * @param {Object} updates - 更新的字段
   */
  updateUserProfile(updates) {
    this.userProfile = { ...this.userProfile, ...updates };
    this._saveUserProfile();
    
    this.emit('data:userProfileUpdated', this.userProfile);
    this.log('log', 'User profile updated', updates);
  }

  /**
   * 保存测试结果
   * @param {Object} testResult - 测试结果对象
   */
  saveTestResult(testResult) {
    // 使用TestResult模型创建标准化的测试结果对象
    const result = new TestResult({
      ...testResult,
      userId: this.userProfile?.id || null,
      precisionTimerUsed: true
    });
    
    // 计算统计信息
    result.calculateStats();

    // 添加到历史记录
    this.testHistory.unshift(result);
    
    // 限制历史记录数量
    if (this.testHistory.length > this.maxHistoryEntries) {
      this.testHistory = this.testHistory.slice(0, this.maxHistoryEntries);
    }
    
    // 更新用户统计
    this._updateUserStatistics(result);
    
    // 保存数据
    this._saveTestHistory();
    this._saveUserProfile();
    
    this.emit('data:testResultSaved', result);
    this.log('log', 'Test result saved', result);
    
    return result.id;
  }

  /**
   * 获取测试历史
   * @param {Object} options - 查询选项
   * @returns {Array} 测试历史数组
   */
  getTestHistory(options = {}) {
    let history = [...this.testHistory];
    
    // 按模式筛选
    if (options.mode) {
      history = history.filter(test => test.mode === options.mode);
    }
    
    // 按日期范围筛选
    if (options.startDate) {
      const startDate = new Date(options.startDate);
      history = history.filter(test => new Date(test.timestamp) >= startDate);
    }
    
    if (options.endDate) {
      const endDate = new Date(options.endDate);
      history = history.filter(test => new Date(test.timestamp) <= endDate);
    }
    
    // 限制数量
    if (options.limit) {
      history = history.slice(0, options.limit);
    }
    
    return history;
  }

  /**
   * 获取统计数据
   * @param {Object} options - 统计选项
   * @returns {Object} 统计数据对象
   */
  getStatistics(options = {}) {
    const history = this.getTestHistory(options);
    
    if (history.length === 0) {
      return this._getEmptyStatistics();
    }

    const reactionTimes = history.flatMap(test => test.scores || []);
    const averages = history.map(test => test.average).filter(avg => avg > 0);
    
    return {
      totalTests: history.length,
      totalRounds: reactionTimes.length,
      
      // 反应时间统计
      averageReactionTime: this._calculateMean(reactionTimes),
      bestReactionTime: Math.min(...reactionTimes),
      worstReactionTime: Math.max(...reactionTimes),
      medianReactionTime: this._calculateMedian(reactionTimes),
      
      // 测试平均值统计
      averageTestScore: this._calculateMean(averages),
      bestTestScore: Math.min(...averages),
      consistency: this._calculateConsistency(reactionTimes),
      
      // 改进趋势
      improvementTrend: this._calculateImprovementTrend(history),
      
      // 时间分布
      timeDistribution: this._calculateTimeDistribution(reactionTimes),
      
      // 最近表现
      recentPerformance: this._calculateRecentPerformance(history),
      
      // 等级信息
      currentTier: this._calculateTier(this._calculateMean(averages)),
      
      // 日期范围
      dateRange: {
        start: history[history.length - 1]?.timestamp,
        end: history[0]?.timestamp
      }
    };
  }

  /**
   * 获取成就列表
   * @returns {Array} 成就数组
   */
  getAchievements() {
    return [...this.achievements];
  }

  /**
   * 解锁成就
   * @param {string} achievementId - 成就ID
   * @param {Object} data - 成就数据
   */
  unlockAchievement(achievementId, data = {}) {
    // 检查是否已经解锁
    if (this.achievements.find(a => a.id === achievementId)) {
      return false;
    }

    const achievement = {
      id: achievementId,
      unlockedAt: new Date().toISOString(),
      ...data
    };

    this.achievements.push(achievement);
    this._saveAchievements();
    
    this.emit('data:achievementUnlocked', achievement);
    this.log('log', 'Achievement unlocked', achievement);
    
    return true;
  }

  /**
   * 导出用户数据
   * @param {string} format - 导出格式 ('json' 或 'csv')
   * @returns {string} 导出的数据
   */
  exportData(format = 'json') {
    const data = {
      userProfile: this.userProfile instanceof UserProfile ? this.userProfile.toJSON() : this.userProfile,
      testHistory: this.testHistory.map(item => item instanceof TestResult ? item.toJSON() : item),
      achievements: this.achievements.map(item => item instanceof Achievement ? item.toJSON() : item),
      exportedAt: new Date().toISOString(),
      version: APP_CONFIG.version,
      schemaVersion: '1.0'
    };

    if (format === 'csv') {
      return this._convertToCSV(this.testHistory);
    }
    
    return JSON.stringify(data, null, 2);
  }

  /**
   * 导入用户数据
   * @param {string} data - 导入的数据
   * @param {string} format - 数据格式
   * @returns {boolean} 导入是否成功
   */
  importData(data, format = 'json') {
    try {
      let importedData;
      
      if (format === 'json') {
        importedData = JSON.parse(data);
      } else {
        throw new Error('CSV import not yet supported');
      }
      
      // 验证数据结构
      if (!this._validateImportData(importedData)) {
        throw new Error('Invalid data structure');
      }
      
      // 备份当前数据
      this._backupCurrentData();
      
      // 导入数据
      if (importedData.userProfile) {
        this.userProfile = importedData.userProfile;
        this._saveUserProfile();
      }
      
      if (importedData.testHistory) {
        this.testHistory = importedData.testHistory;
        this._saveTestHistory();
      }
      
      if (importedData.achievements) {
        this.achievements = importedData.achievements;
        this._saveAchievements();
      }
      
      this.emit('data:dataImported', importedData);
      this.log('log', 'Data imported successfully');
      
      return true;
    } catch (error) {
      this.log('error', 'Failed to import data', error);
      return false;
    }
  }

  /**
   * 清除所有数据
   */
  clearAllData() {
    // 备份当前数据
    this._backupCurrentData();
    
    // 清除数据
    this.userProfile = null;
    this.testHistory = [];
    this.achievements = [];
    
    // 清除存储
    Object.values(this.storageKeys).forEach(key => {
      localStorage.removeItem(key);
    });
    
    // 重新创建用户配置文件
    this._createUserProfile();
    
    this.emit('data:allDataCleared');
    this.log('log', 'All data cleared');
  }

  /**
   * 获取数据大小信息
   * @returns {Object} 数据大小信息
   */
  getDataSize() {
    const sizes = {};
    let totalSize = 0;
    
    Object.entries(this.storageKeys).forEach(([key, storageKey]) => {
      const data = localStorage.getItem(storageKey);
      const size = data ? new Blob([data]).size : 0;
      sizes[key] = size;
      totalSize += size;
    });
    
    return {
      ...sizes,
      total: totalSize,
      formatted: {
        ...Object.fromEntries(
          Object.entries(sizes).map(([key, size]) => [key, this._formatBytes(size)])
        ),
        total: this._formatBytes(totalSize)
      }
    };
  }

  /**
   * 加载用户数据
   * @private
   */
  _loadUserData() {
    try {
      // 加载用户配置文件
      const profileData = localStorage.getItem(this.storageKeys.userProfile);
      if (profileData) {
        const parsedProfile = JSON.parse(profileData);
        // 使用UserProfile模型重建配置文件对象
        this.userProfile = new UserProfile(parsedProfile);
      }
      
      // 加载测试历史
      const historyData = localStorage.getItem(this.storageKeys.testHistory);
      if (historyData) {
        const parsedHistory = JSON.parse(historyData);
        // 使用TestResult模型重建测试历史
        this.testHistory = parsedHistory.map(item => new TestResult(item));
      }
      
      // 加载成就
      const achievementsData = localStorage.getItem(this.storageKeys.achievements);
      if (achievementsData) {
        const parsedAchievements = JSON.parse(achievementsData);
        // 使用Achievement模型重建成就
        this.achievements = parsedAchievements.map(item => new Achievement(item));
      }
      
      this.log('log', 'User data loaded successfully');
    } catch (error) {
      this.log('error', 'Failed to load user data', error);
      this._createUserProfile();
    }
  }

  /**
   * 创建新的用户配置文件
   * @private
   */
  _createUserProfile() {
    this.userProfile = new UserProfile();
    
    this._saveUserProfile();
    this.log('log', 'New user profile created');
  }

  /**
   * 绑定事件监听器
   * @private
   */
  _bindEvents() {
    this.on('test:completed', (results) => {
      this.saveTestResult(results);
    });
    
    this.on('test:roundCompleted', (data) => {
      // 可以在这里记录单轮数据用于更详细的分析
    });
  }

  /**
   * 更新用户统计信息
   * @private
   */
  _updateUserStatistics(testResult) {
    if (!this.userProfile) return;
    
    // 更新基本统计
    this.userProfile.totalTests++;
    this.userProfile.totalRounds += testResult.scores ? testResult.scores.length : 0;
    
    // 更新最佳成绩
    if (!this.userProfile.bestScore || testResult.average < this.userProfile.bestScore) {
      this.userProfile.bestScore = testResult.average;
    }
    
    // 更新连续测试天数
    const today = new Date().toDateString();
    const lastTestDate = this.userProfile.lastTestDate ? new Date(this.userProfile.lastTestDate).toDateString() : null;
    
    if (lastTestDate === today) {
      // 同一天，不更新连续天数
    } else if (lastTestDate === new Date(Date.now() - 86400000).toDateString()) {
      // 昨天测试过，连续天数+1
      this.userProfile.currentStreak++;
    } else {
      // 中断了连续测试
      this.userProfile.currentStreak = 1;
    }
    
    // 更新最长连续天数
    if (this.userProfile.currentStreak > this.userProfile.longestStreak) {
      this.userProfile.longestStreak = this.userProfile.currentStreak;
    }
    
    this.userProfile.lastTestDate = new Date().toISOString();
    
    // 更新经验值和等级
    this._updateExperienceAndLevel(testResult);
    
    // 重新计算统计数据
    const stats = this.getStatistics({ limit: 100 }); // 基于最近100次测试
    this.userProfile.statistics = {
      ...this.userProfile.statistics,
      averageReactionTime: stats.averageReactionTime || 0,
      bestReactionTime: stats.bestReactionTime || null,
      consistency: stats.consistency || 0
    };
  }

  /**
   * 更新经验值和等级
   * @private
   */
  _updateExperienceAndLevel(testResult) {
    // 基础经验值
    let exp = 10;
    
    // 根据表现给予额外经验
    if (testResult.average <= 200) exp += 20; // 优秀表现
    if (testResult.average <= 150) exp += 30; // 卓越表现
    if (testResult.consistency > 80) exp += 15; // 高一致性
    
    const oldLevel = this.userProfile.level;
    this.userProfile.experience += exp;
    
    // 计算新等级 (每级需要的经验值递增)
    const newLevel = Math.floor(Math.sqrt(this.userProfile.experience / 100)) + 1;
    
    if (newLevel > oldLevel) {
      this.userProfile.level = newLevel;
      this.emit('data:levelUp', {
        oldLevel,
        newLevel,
        experience: this.userProfile.experience
      });
    }
  }

  /**
   * 保存用户配置文件
   * @private
   */
  _saveUserProfile() {
    try {
      // 在保存前验证数据完整性
      if (!DataValidator.validateUserProfile(this.userProfile)) {
        this.log('error', 'User profile validation failed, recreating profile');
        this._createUserProfile();
        return;
      }
      
      localStorage.setItem(this.storageKeys.userProfile, JSON.stringify(this.userProfile));
    } catch (error) {
      this.log('error', 'Failed to save user profile', error);
    }
  }

  /**
   * 保存测试历史
   * @private
   */
  _saveTestHistory() {
    try {
      // 在保存前验证数据完整性
      const validHistory = this.testHistory.filter(result => 
        DataValidator.validateTestResult(result)
      );
      
      if (validHistory.length !== this.testHistory.length) {
        this.log('warn', `Filtered out ${this.testHistory.length - validHistory.length} invalid test results`);
        this.testHistory = validHistory;
      }
      
      localStorage.setItem(this.storageKeys.testHistory, JSON.stringify(this.testHistory));
    } catch (error) {
      this.log('error', 'Failed to save test history', error);
    }
  }

  /**
   * 保存成就数据
   * @private
   */
  _saveAchievements() {
    try {
      // 在保存前验证数据完整性
      const validAchievements = this.achievements.filter(achievement => 
        DataValidator.validateAchievement(achievement)
      );
      
      if (validAchievements.length !== this.achievements.length) {
        this.log('warn', `Filtered out ${this.achievements.length - validAchievements.length} invalid achievements`);
        this.achievements = validAchievements;
      }
      
      localStorage.setItem(this.storageKeys.achievements, JSON.stringify(this.achievements));
    } catch (error) {
      this.log('error', 'Failed to save achievements', error);
    }
  }

  /**
   * 迁移旧版本数据
   * @private
   */
  _migrateOldData() {
    // 迁移旧的最高分记录
    const oldHighScore = localStorage.getItem('reactionHighScore');
    if (oldHighScore && this.userProfile && !this.userProfile.bestScore) {
      this.userProfile.bestScore = parseInt(oldHighScore);
      this._saveUserProfile();
      this.log('log', 'Migrated old high score', oldHighScore);
    }
    
    // 迁移旧的测试历史数据到新模型格式
    this._migrateTestHistory();
    
    // 迁移旧的用户配置到新模型格式
    this._migrateUserProfile();
  }
  
  /**
   * 迁移测试历史数据到新模型格式
   * @private
   */
  _migrateTestHistory() {
    if (!this.testHistory || this.testHistory.length === 0) return;
    
    // 检查是否已经是新格式
    const isNewFormat = this.testHistory.some(item => item.precisionTimerUsed !== undefined);
    
    if (!isNewFormat) {
      // 转换旧格式数据到新TestResult模型
      this.testHistory = this.testHistory.map(oldResult => {
        return new TestResult({
          ...oldResult,
          precisionTimerUsed: false, // 旧数据标记为未使用高精度计时器
          deviceInfo: {
            userAgent: navigator.userAgent,
            platform: navigator.platform,
            screenResolution: `${screen.width}x${screen.height}`
          }
        });
      });
      
      this._saveTestHistory();
      this.log('log', `Migrated ${this.testHistory.length} test results to new format`);
    }
  }
  
  /**
   * 迁移用户配置到新模型格式
   * @private
   */
  _migrateUserProfile() {
    if (!this.userProfile) return;
    
    // 检查是否已经是新模型实例
    if (!(this.userProfile instanceof UserProfile)) {
      // 转换旧格式数据到新UserProfile模型
      this.userProfile = new UserProfile(this.userProfile);
      this._saveUserProfile();
      this.log('log', 'Migrated user profile to new format');
    }
  }

  /**
   * 计算平均值
   * @private
   */
  _calculateMean(values) {
    if (values.length === 0) return 0;
    return Math.round(values.reduce((sum, val) => sum + val, 0) / values.length);
  }

  /**
   * 计算中位数
   * @private
   */
  _calculateMedian(values) {
    if (values.length === 0) return 0;
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 0 
      ? Math.round((sorted[mid - 1] + sorted[mid]) / 2)
      : sorted[mid];
  }

  /**
   * 计算一致性
   * @private
   */
  _calculateConsistency(values) {
    if (values.length < 2) return 100;
    
    const mean = this._calculateMean(values);
    const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
    const standardDeviation = Math.sqrt(variance);
    
    return Math.max(0, Math.min(100, 100 - (standardDeviation / mean) * 100));
  }

  /**
   * 计算改进趋势
   * @private
   */
  _calculateImprovementTrend(history) {
    if (history.length < 2) return 0;
    
    const recent = history.slice(0, Math.min(10, history.length));
    const older = history.slice(-Math.min(10, history.length));
    
    const recentAvg = this._calculateMean(recent.map(t => t.average));
    const olderAvg = this._calculateMean(older.map(t => t.average));
    
    return olderAvg > 0 ? Math.round(((olderAvg - recentAvg) / olderAvg) * 100) : 0;
  }

  /**
   * 计算时间分布
   * @private
   */
  _calculateTimeDistribution(reactionTimes) {
    const bins = [
      { range: '< 150ms', min: 0, max: 150, count: 0 },
      { range: '150-200ms', min: 150, max: 200, count: 0 },
      { range: '200-250ms', min: 200, max: 250, count: 0 },
      { range: '250-300ms', min: 250, max: 300, count: 0 },
      { range: '300-400ms', min: 300, max: 400, count: 0 },
      { range: '> 400ms', min: 400, max: Infinity, count: 0 }
    ];
    
    reactionTimes.forEach(time => {
      const bin = bins.find(b => time >= b.min && time < b.max);
      if (bin) bin.count++;
    });
    
    return bins;
  }

  /**
   * 计算最近表现
   * @private
   */
  _calculateRecentPerformance(history) {
    const recent = history.slice(0, 5);
    if (recent.length === 0) return null;
    
    return {
      averageScore: this._calculateMean(recent.map(t => t.average)),
      trend: recent.length > 1 ? this._calculateImprovementTrend(recent) : 0,
      consistency: this._calculateConsistency(recent.flatMap(t => t.scores || []))
    };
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
   * 获取空统计数据
   * @private
   */
  _getEmptyStatistics() {
    return {
      totalTests: 0,
      totalRounds: 0,
      averageReactionTime: 0,
      bestReactionTime: null,
      worstReactionTime: null,
      medianReactionTime: 0,
      averageTestScore: 0,
      bestTestScore: null,
      consistency: 0,
      improvementTrend: 0,
      timeDistribution: [],
      recentPerformance: null,
      currentTier: 'UNRANKED',
      dateRange: { start: null, end: null }
    };
  }

  /**
   * 转换为CSV格式
   * @private
   */
  _convertToCSV(data) {
    if (data.length === 0) return '';
    
    const headers = ['timestamp', 'mode', 'average', 'best', 'worst', 'consistency', 'tier', 'scores'];
    const rows = data.map(test => [
      test.timestamp,
      test.mode,
      test.average,
      test.best,
      test.worst,
      Math.round(test.consistency || 0),
      test.tier,
      (test.scores || []).join(';')
    ]);
    
    return [headers, ...rows].map(row => row.join(',')).join('\n');
  }

  /**
   * 验证导入数据
   * @private
   */
  _validateImportData(data) {
    // 基本结构验证
    if (typeof data !== 'object') return false;
    
    // 验证用户配置文件
    if (data.userProfile && typeof data.userProfile !== 'object') return false;
    
    // 验证测试历史
    if (data.testHistory && !Array.isArray(data.testHistory)) return false;
    
    // 验证成就
    if (data.achievements && !Array.isArray(data.achievements)) return false;
    
    return true;
  }

  /**
   * 备份当前数据
   * @private
   */
  _backupCurrentData() {
    const backup = {
      userProfile: this.userProfile instanceof UserProfile ? this.userProfile.toJSON() : this.userProfile,
      testHistory: this.testHistory.map(item => item instanceof TestResult ? item.toJSON() : item),
      achievements: this.achievements.map(item => item instanceof Achievement ? item.toJSON() : item),
      backedUpAt: new Date().toISOString(),
      version: APP_CONFIG.version,
      schemaVersion: '1.0'
    };
    
    localStorage.setItem('reactionTest_backup', JSON.stringify(backup));
  }

  /**
   * 格式化字节大小
   * @private
   */
  _formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
}

// 注册模块
window.DataManager = DataManager;