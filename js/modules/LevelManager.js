/**
 * 등급 및 경험치 관리 시스템 - 사용자 등급, 경험치 및 진행 상황 관리
 */
class LevelManager extends BaseModule {
  constructor(moduleSystem) {
    super(moduleSystem);
    
    // 등급 설정
    this.levelConfig = {
      baseExp: 100,           // 1레벨업에 필요한 기본 경험치
      expMultiplier: 1.5,     // 각 레벨에 필요한 경험치 증가 배수
      expSources: {
        testCompletion: 10,   // 테스트 완료 시 경험치
        highScore: 20,        // 고득점 달성 시 경험치
        consistencyBonus: 15, // 높은 일관성 보너스 경험치
        streakBonus: 25,      // 연속 테스트 보너스 경험치
        achievementBonus: 50  // 업적 달성 보너스 경험치
      }
    };
  }

  async initialize() {
    await super.initialize();
    this.log('log', 'LevelManager 초기화 중');
    
    // 이벤트 리스너 바인딩
    this._bindEvents();
    
    this.log('log', 'LevelManager 초기화 성공');
  }

  /**
   * 특정 레벨에 필요한 총 경험치 계산
   * @param {number} level - 레벨
   * @returns {number} 필요한 경험치
   */
  getExpForLevel(level) {
    if (level <= 1) return this.levelConfig.baseExp;
    
    let totalExp = this.levelConfig.baseExp;
    for (let i = 2; i <= level; i++) {
      totalExp += Math.floor(this.levelConfig.baseExp * Math.pow(this.levelConfig.expMultiplier, i - 1));
    }
    
    return totalExp;
  }

  /**
   * 현재 경험치로 가능한 레벨 계산
   * @param {number} currentExp - 현재 경험치
   * @returns {number} 가능한 레벨
   */
  getLevelFromExp(currentExp) {
    let level = 1;
    let expForNextLevel = this.getExpForLevel(level);
    
    while (currentExp >= expForNextLevel) {
      level++;
      expForNextLevel = this.getExpForLevel(level);
    }
    
    return level;
  }

  /**
   * 현재 레벨에서 다음 레벨까지 필요한 경험치 계산
   * @param {number} currentExp - 현재 경험치
   * @returns {Object} 레벨 정보 {currentLevel, expToNextLevel, currentLevelExp, progressPercentage}
   */
  getLevelProgress(currentExp) {
    const currentLevel = this.getLevelFromExp(currentExp);
    const expForCurrentLevel = this.getExpForLevel(currentLevel - 1) || 0;
    const expForNextLevel = this.getExpForLevel(currentLevel);
    
    const expInCurrentLevel = currentExp - expForCurrentLevel;
    const expNeededForNextLevel = expForNextLevel - expForCurrentLevel;
    const progressPercentage = expNeededForNextLevel > 0 
      ? Math.min(100, Math.round((expInCurrentLevel / expNeededForNextLevel) * 100)) 
      : 100;
    
    return {
      currentLevel,
      expToNextLevel: expForNextLevel,
      currentLevelExp: expInCurrentLevel,
      neededForNextLevel: expNeededForNextLevel,
      progressPercentage
    };
  }

  /**
   * 테스트 완료 시 경험치 계산
   * @param {Object} testResult - 테스트 결과
   * @returns {number} 획득 경험치
   */
  calculateTestExp(testResult) {
    let exp = this.levelConfig.expSources.testCompletion;
    
    // 고득점 보너스
    if (testResult.average < 200) {
      exp += this.levelConfig.expSources.highScore;
    } else if (testResult.average < 250) {
      exp += 10; // 중간 고득점 보너스
    }
    
    // 일관성 보너스
    if (testResult.consistency > 90) {
      exp += this.levelConfig.expSources.consistencyBonus;
    } else if (testResult.consistency > 75) {
      exp += 10; // 중간 일관성 보너스
    }
    
    // 최고 기록 보너스
    const dataManager = this.getModule('DataManager');
    const userProfile = dataManager.getUserProfile();
    if (userProfile.bestScore && testResult.average < userProfile.bestScore) {
      exp += 30; // 신기록 보너스
    }
    
    return Math.floor(exp);
  }

  /**
   * 연속 테스트 보너스 계산
   * @param {number} streakCount - 연속 일수
   * @returns {number} 보너스 경험치
   */
  calculateStreakExp(streakCount) {
    if (streakCount >= 7) {
      return this.levelConfig.expSources.streakBonus * 2; // 1주일 이상 보너스
    } else if (streakCount >= 3) {
      return this.levelConfig.expSources.streakBonus; // 3일 이상 보너스
    }
    return 0;
  }

  /**
   * 업적 달성 보너스 경험치
   * @param {number} achievementPoints - 업적 포인트
   * @returns {number} 보너스 경험치
   */
  calculateAchievementExp(achievementPoints) {
    return Math.floor(achievementPoints * 0.5); // 업적 포인트의 절반을 경험치로 환산
  }

  /**
   * 사용자 레벨 업데이트
   * @param {number} additionalExp - 추가 경험치
   */
  async updateUserLevel(additionalExp = 0) {
    const dataManager = this.getModule('DataManager');
    const userProfile = dataManager.getUserProfile();
    
    // 새로운 경험치 계산
    const newExp = userProfile.experience + additionalExp;
    const oldLevel = userProfile.level;
    const newLevel = this.getLevelFromExp(newExp);
    
    // 사용자 프로필 업데이트
    const updates = {
      experience: newExp,
      level: newLevel
    };
    
    // 레벨 업 조건 확인
    if (newLevel > oldLevel) {
      updates.level = newLevel;
      
      // 레벨 업 이벤트 발생
      this.emit('level:upgraded', {
        oldLevel,
        newLevel,
        experience: newExp
      });
      
      this.log('log', `사용자 레벨 업: ${oldLevel} -> ${newLevel}`);
    }
    
    dataManager.updateUserProfile(updates);
  }

  /**
   * 레벨 텍스트 가져오기
   * @param {number} level - 레벨
   * @returns {string} 레벨 텍스트
   */
  getLevelText(level) {
    if (level >= 100) return '그랜드마스터';
    if (level >= 80) return '마스터';
    if (level >= 60) return '다이아몬드';
    if (level >= 40) return '플래티넘';
    if (level >= 25) return '골드';
    if (level >= 10) return '실버';
    return '브론즈';
  }

  /**
   * 레벨 색상 가져오기
   * @param {number} level - 레벨
   * @returns {string} 색상 클래스
   */
  getLevelColor(level) {
    if (level >= 100) return 'text-yellow-500 bg-yellow-50 border-yellow-200';
    if (level >= 80) return 'text-purple-500 bg-purple-50 border-purple-200';
    if (level >= 60) return 'text-blue-500 bg-blue-50 border-blue-200';
    if (level >= 40) return 'text-gray-600 bg-gray-50 border-gray-200';
    if (level >= 25) return 'text-yellow-700 bg-yellow-50 border-yellow-200';
    if (level >= 10) return 'text-gray-500 bg-gray-50 border-gray-200';
    return 'text-gray-400 bg-gray-100 border-gray-200';
  }

  /**
   * 이벤트 리스너 바인딩
   * @private
   */
  _bindEvents() {
    // 테스트 완료 시 경험치 추가
    this.on('test:completed', async (results) => {
      const expGain = this.calculateTestExp(results);
      await this.updateUserLevel(expGain);
      
      // 경험치 획득 이벤트 발생
      this.emit('exp:gained', {
        amount: expGain,
        reason: 'test_completion',
        total: this.getModule('DataManager').getUserProfile().experience
      });
    });

    // 업적 달성 시 보너스 경험치
    this.on('data:achievementUnlocked', async (achievement) => {
      const bonusExp = this.calculateAchievementExp(achievement.points || 10);
      await this.updateUserLevel(bonusExp);
      
      this.emit('exp:gained', {
        amount: bonusExp,
        reason: 'achievement_unlocked',
        achievementId: achievement.id,
        total: this.getModule('DataManager').getUserProfile().experience
      });
    });
  }
}

// 모듈 등록
window.LevelManager = LevelManager;