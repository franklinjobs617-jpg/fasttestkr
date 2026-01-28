/**
 * 成就管理系统 - 管理成就的解锁、检测和展示
 */
class AchievementManager extends BaseModule {
  constructor(moduleSystem) {
    super(moduleSystem);
    
    // 预定义的成就列表
    this.achievementDefinitions = {
      'first_test': {
        id: 'first_test',
        name: '初次挑战',
        description: '完成第一次反应速度测试',
        points: 10,
        category: 'starter',
        icon: 'fa-running',
        requirements: {
          type: 'test_completed',
          condition: { count: 1 }
        },
        hidden: false
      },
      'five_tests': {
        id: 'five_tests',
        name: '连续挑战',
        description: '完成5次反应速度测试',
        points: 20,
        category: 'starter',
        icon: 'fa-medal',
        requirements: {
          type: 'test_completed',
          condition: { count: 5 }
        },
        hidden: false
      },
      'sub_200': {
        id: 'sub_200',
        name: '闪电反应',
        description: '获得低于200ms的平均反应时间',
        points: 30,
        category: 'speed',
        icon: 'fa-bolt',
        requirements: {
          type: 'score_achieved',
          condition: { average: 200, operator: 'less_than' }
        },
        hidden: false
      },
      'sub_150': {
        id: 'sub_150',
        name: '神速反应',
        description: '获得低于150ms的平均反应时间',
        points: 50,
        category: 'speed',
        icon: 'fa-tachometer-alt',
        requirements: {
          type: 'score_achieved',
          condition: { average: 150, operator: 'less_than' }
        },
        hidden: false
      },
      'perfect_consistency': {
        id: 'perfect_consistency',
        name: '稳定如山',
        description: '达到90%以上的反应时间一致性',
        points: 40,
        category: 'consistency',
        icon: 'fa-bullseye',
        requirements: {
          type: 'consistency_achieved',
          condition: { percentage: 90, operator: 'greater_than_equal' }
        },
        hidden: false
      },
      'streak_7_days': {
        id: 'streak_7_days',
        name: '坚持不懈',
        description: '连续7天进行测试',
        points: 60,
        category: 'streak',
        icon: 'fa-calendar-day',
        requirements: {
          type: 'streak_achieved',
          condition: { days: 7 }
        },
        hidden: false
      },
      'all_tests_mode': {
        id: 'all_tests_mode',
        name: '全模式大师',
        description: '在所有测试模式中都取得好成绩',
        points: 70,
        category: 'completion',
        icon: 'fa-crown',
        requirements: {
          type: 'mode_master',
          condition: { modes: ['standard', 'advanced', 'custom'] }
        },
        hidden: false
      }
    };

    // 当前用户的已解锁成就
    this.unlockedAchievements = [];
  }

  async initialize() {
    await super.initialize();
    this.log('log', 'Initializing AchievementManager');
    
    // 加载已解锁的成就
    this._loadUnlockedAchievements();
    
    // 绑定事件监听器
    this._bindEvents();
    
    this.log('log', 'AchievementManager initialized successfully');
  }

  /**
   * 检查成就条件是否满足
   * @param {string} eventType - 事件类型
   * @param {Object} eventData - 事件数据
   */
  checkAchievements(eventType, eventData) {
    // 遍历所有成就定义，检查哪些条件被满足
    for (const [achievementId, definition] of Object.entries(this.achievementDefinitions)) {
      // 如果成就已解锁，则跳过
      if (this.isAchievementUnlocked(achievementId)) {
        continue;
      }

      if (this._checkAchievementCondition(definition, eventType, eventData)) {
        this.unlockAchievement(achievementId);
      }
    }
  }

  /**
   * 检查特定成就条件
   * @private
   */
  _checkAchievementCondition(definition, eventType, eventData) {
    const { type, condition } = definition.requirements;
    
    switch (type) {
      case 'test_completed':
        if (eventType === 'test:completed') {
          const userStats = this.getModule('DataManager').getStatistics();
          return userStats.totalTests >= condition.count;
        }
        break;
        
      case 'score_achieved':
        if (eventType === 'test:completed' && eventData.average) {
          if (condition.operator === 'less_than') {
            return eventData.average < condition.average;
          }
        }
        break;
        
      case 'consistency_achieved':
        if (eventType === 'test:completed' && eventData.consistency) {
          if (condition.operator === 'greater_than_equal') {
            return eventData.consistency >= condition.percentage;
          }
        }
        break;
        
      case 'streak_achieved':
        if (eventType === 'test:completed') {
          const userProfile = this.getModule('DataManager').getUserProfile();
          return userProfile.currentStreak >= condition.days;
        }
        break;
        
      default:
        this.log('warn', `Unknown achievement requirement type: ${type}`);
        break;
    }
    
    return false;
  }

  /**
   * 解锁成就
   * @param {string} achievementId - 成就ID
   */
  unlockAchievement(achievementId) {
    const definition = this.achievementDefinitions[achievementId];
    if (!definition) {
      this.log('error', `Unknown achievement ID: ${achievementId}`);
      return false;
    }

    // 检查是否已解锁
    if (this.isAchievementUnlocked(achievementId)) {
      return false;
    }

    // 创建成就实例
    const achievement = new Achievement({
      id: achievementId,
      name: definition.name,
      description: definition.description,
      points: definition.points,
      category: definition.category,
      icon: definition.icon,
      requirements: definition.requirements,
      hidden: definition.hidden
    });

    // 解锁成就
    achievement.unlock();
    this.unlockedAchievements.push(achievement);

    // 保存到数据管理器
    this.getModule('DataManager').unlockAchievement(achievementId, {
      name: definition.name,
      description: definition.description,
      points: definition.points,
      unlockedAt: achievement.unlockedAt
    });

    // 触发成就解锁事件
    this.emit('achievement:unlocked', {
      achievement: achievement.toJSON(),
      totalPoints: this.getTotalAchievementPoints()
    });

    this.log('log', `Achievement unlocked: ${achievementId}`, achievement);

    return true;
  }

  /**
   * 检查成就是否已解锁
   * @param {string} achievementId - 成就ID
   */
  isAchievementUnlocked(achievementId) {
    return this.unlockedAchievements.some(ach => ach.id === achievementId);
  }

  /**
   * 获取所有成就定义
   */
  getAllAchievementDefinitions() {
    return { ...this.achievementDefinitions };
  }

  /**
   * 获取用户已解锁的成就
   */
  getUnlockedAchievements() {
    return this.unlockedAchievements.map(ach => ach.toJSON());
  }

  /**
   * 获取用户锁定的成就
   */
  getLockedAchievements() {
    return Object.entries(this.achievementDefinitions)
      .filter(([id]) => !this.isAchievementUnlocked(id))
      .map(([id, def]) => ({ ...def }));
  }

  /**
   * 获取成就总数
   */
  getTotalAchievementCount() {
    return Object.keys(this.achievementDefinitions).length;
  }

  /**
   * 获取已解锁成就数
   */
  getUnlockedAchievementCount() {
    return this.unlockedAchievements.length;
  }

  /**
   * 获取总成就点数
   */
  getTotalAchievementPoints() {
    return this.unlockedAchievements.reduce((total, ach) => total + ach.points, 0);
  }

  /**
   * 获取成就进度
   */
  getAchievementProgress() {
    return {
      total: this.getTotalAchievementCount(),
      unlocked: this.getUnlockedAchievementCount(),
      locked: this.getTotalAchievementCount() - this.getUnlockedAchievementCount(),
      points: this.getTotalAchievementPoints(),
      percentage: Math.round((this.getUnlockedAchievementCount() / this.getTotalAchievementCount()) * 100)
    };
  }

  /**
   * 绑定事件监听器
   * @private
   */
  _bindEvents() {
    // 监听测试完成事件
    this.on('test:completed', (results) => {
      this.checkAchievements('test:completed', results);
    });

    // 监听测试轮次完成事件
    this.on('test:roundCompleted', (data) => {
      this.checkAchievements('test:roundCompleted', data);
    });

    // 监听统计更新事件
    this.on('test:statsUpdated', (stats) => {
      this.checkAchievements('test:statsUpdated', stats);
    });
  }

  /**
   * 加载已解锁的成就
   * @private
   */
  _loadUnlockedAchievements() {
    try {
      const dataManager = this.getModule('DataManager');
      const savedAchievements = dataManager.getAchievements();

      // 将保存的成就转换为Achievement实例
      this.unlockedAchievements = savedAchievements.map(saved => 
        new Achievement(saved)
      );

      this.log('log', `Loaded ${this.unlockedAchievements.length} unlocked achievements`);
    } catch (error) {
      this.log('error', 'Failed to load unlocked achievements', error);
      this.unlockedAchievements = [];
    }
  }
}

// 注册模块
window.AchievementManager = AchievementManager;