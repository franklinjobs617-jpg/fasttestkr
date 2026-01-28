/**
 * 리더보드(랭킹) 시스템 - 사용자 점수 및 순위 관리
 */
class LeaderboardManager extends BaseModule {
  constructor(moduleSystem) {
    super(moduleSystem);
    
    // 리더보드 설정
    this.leaderboardConfig = {
      maxEntries: 100,          // 최대 랭킹 항목 수
      modes: ['standard'],      // 지원하는 모드
      cacheTimeout: 300000,     // 5분 캐시 타임아웃
      autoUpdateInterval: 60000 // 1분마다 자동 갱신
    };
    
    // 로컬 리더보드 데이터
    this.localLeaderboard = {
      standard: [],
      speed: [],
      consistency: []
    };
    
    this.lastUpdate = 0;
  }

  async initialize() {
    await super.initialize();
    this.log('log', 'LeaderboardManager 초기화 중');
    
    // 초기 리더보드 로드
    this._loadLocalLeaderboard();
    
    // 이벤트 리스너 바인딩
    this._bindEvents();
    
    // 자동 업데이트 시작
    this._startAutoUpdate();
    
    this.log('log', 'LeaderboardManager 초기화 성공');
  }

  /**
   * 테스트 결과를 기반으로 리더보드 업데이트
   * @param {Object} testResult - 테스트 결과
   * @param {string} userId - 사용자 ID
   */
  async updateLeaderboard(testResult, userId) {
    const userProfile = this.getModule('DataManager').getUserProfile();
    const entry = {
      userId: userId || userProfile.id,
      nickname: userProfile.nickname,
      score: testResult.average,
      bestScore: testResult.best,
      consistency: testResult.consistency,
      date: new Date().toISOString(),
      deviceInfo: testResult.deviceInfo || {},
      precisionTimerUsed: testResult.precisionTimerUsed || false
    };
    
    // 표준 모드 리더보드 업데이트
    this._addEntryToLeaderboard('standard', entry);
    
    // 속도 기반 리더보드 업데이트
    this._addEntryToLeaderboard('speed', {
      ...entry,
      score: testResult.best // 최고 점수를 기준으로
    });
    
    // 일관성 기반 리더보드 업데이트
    this._addEntryToLeaderboard('consistency', {
      ...entry,
      score: testResult.consistency // 일관성 점수를 기준으로
    });
    
    // 로컬 저장
    this._saveLocalLeaderboard();
    
    this.log('log', '리더보드 업데이트 완료', entry);
  }

  /**
   * 리더보드 항목 추가
   * @private
   */
  _addEntryToLeaderboard(mode, entry) {
    if (!this.localLeaderboard[mode]) {
      this.localLeaderboard[mode] = [];
    }
    
    // 동일한 사용자의 이전 기록 제거 (갱신 목적)
    this.localLeaderboard[mode] = this.localLeaderboard[mode].filter(
      item => item.userId !== entry.userId
    );
    
    // 새 항목 추가
    this.localLeaderboard[mode].push(entry);
    
    // 정렬 (속도 모드는 낮은 점수가 좋음, 일관성 모드는 높은 점수가 좋음)
    if (mode === 'consistency') {
      // 일관성 모드: 높은 점수가 좋음
      this.localLeaderboard[mode].sort((a, b) => b.score - a.score);
    } else {
      // 그 외 모드 (표준, 속도): 낮은 점수가 좋음
      this.localLeaderboard[mode].sort((a, b) => a.score - b.score);
    }
    
    // 최대 항목 수 제한
    if (this.localLeaderboard[mode].length > this.leaderboardConfig.maxEntries) {
      this.localLeaderboard[mode] = this.localLeaderboard[mode].slice(0, this.leaderboardConfig.maxEntries);
    }
  }

  /**
   * 특정 모드의 리더보드 가져오기
   * @param {string} mode - 모드 이름
   * @param {number} limit - 가져올 항목 수 제한
   * @returns {Array} 리더보드 항목 배열
   */
  getLeaderboard(mode = 'standard', limit = 10) {
    if (!this.localLeaderboard[mode]) {
      return [];
    }
    
    const leaderboard = this.localLeaderboard[mode].slice(0, limit);
    
    // 순위 정보 추가
    return leaderboard.map((entry, index) => ({
      ...entry,
      rank: index + 1,
      isPersonalBest: entry.userId === this.getModule('DataManager').getUserProfile().id
    }));
  }

  /**
   * 사용자 순위 가져오기
   * @param {string} mode - 모드 이름
   * @param {string} userId - 사용자 ID
   * @returns {Object} 순위 정보
   */
  getUserRank(mode = 'standard', userId) {
    if (!this.localLeaderboard[mode]) {
      return { rank: -1, total: 0 };
    }
    
    const index = this.localLeaderboard[mode].findIndex(entry => entry.userId === userId);
    
    if (index === -1) {
      return { rank: -1, total: this.localLeaderboard[mode].length };
    }
    
    return {
      rank: index + 1,
      total: this.localLeaderboard[mode].length
    };
  }

  /**
   * 사용자 개인 기록 가져오기
   * @param {string} mode - 모드 이름
   * @param {string} userId - 사용자 ID
   * @returns {Array} 사용자 기록 배열
   */
  getUserRecords(mode = 'standard', userId) {
    if (!this.localLeaderboard[mode]) {
      return [];
    }
    
    return this.localLeaderboard[mode].filter(entry => entry.userId === userId);
  }

  /**
   * 리더보드 통계 가져오기
   * @param {string} mode - 모드 이름
   * @returns {Object} 통계 정보
   */
  getLeaderboardStats(mode = 'standard') {
    if (!this.localLeaderboard[mode] || this.localLeaderboard[mode].length === 0) {
      return {
        totalEntries: 0,
        topScore: null,
        averageScore: 0,
        lastUpdated: null
      };
    }
    
    const entries = this.localLeaderboard[mode];
    const scores = entries.map(entry => entry.score);
    
    return {
      totalEntries: entries.length,
      topScore: mode === 'consistency' ? Math.max(...scores) : Math.min(...scores),
      averageScore: scores.reduce((sum, score) => sum + score, 0) / scores.length,
      lastUpdated: new Date(this.lastUpdate).toISOString()
    };
  }

  /**
   * 리더보드 필터링
   * @param {string} mode - 모드
   * @param {Object} filters - 필터 객체
   * @returns {Array} 필터링된 리더보드
   */
  getFilteredLeaderboard(mode = 'standard', filters = {}) {
    let filtered = [...this.localLeaderboard[mode] || []];
    
    // 날짜 범위 필터
    if (filters.dateFrom) {
      const fromDate = new Date(filters.dateFrom);
      filtered = filtered.filter(entry => new Date(entry.date) >= fromDate);
    }
    
    if (filters.dateTo) {
      const toDate = new Date(filters.dateTo);
      filtered = filtered.filter(entry => new Date(entry.date) <= toDate);
    }
    
    // 점수 범위 필터
    if (filters.scoreMin !== undefined) {
      filtered = filtered.filter(entry => entry.score >= filters.scoreMin);
    }
    
    if (filters.scoreMax !== undefined) {
      filtered = filtered.filter(entry => entry.score <= filters.scoreMax);
    }
    
    // 정렬
    if (mode === 'consistency') {
      filtered.sort((a, b) => b.score - a.score);
    } else {
      filtered.sort((a, b) => a.score - b.score);
    }
    
    // 제한
    if (filters.limit) {
      filtered = filtered.slice(0, filters.limit);
    }
    
    // 순위 정보 추가
    return filtered.map((entry, index) => ({
      ...entry,
      rank: index + 1
    }));
  }

  /**
   * 로컬 리더보드 로드
   * @private
   */
  _loadLocalLeaderboard() {
    try {
      const saved = localStorage.getItem('reactionTest_leaderboard');
      if (saved) {
        const data = JSON.parse(saved);
        this.localLeaderboard = {
          ...this.localLeaderboard,
          ...data
        };
        this.lastUpdate = Date.now();
      }
    } catch (error) {
      this.log('error', '리더보드 로드 실패', error);
      // 오류 발생 시 기본값 유지
    }
  }

  /**
   * 로컬 리더보드 저장
   * @private
   */
  _saveLocalLeaderboard() {
    try {
      const dataToSave = {};
      for (const [mode, entries] of Object.entries(this.localLeaderboard)) {
        // 너무 오래된 항목 제거 (30일 이상된 항목)
        const thirtyDaysAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
        dataToSave[mode] = entries.filter(entry => 
          new Date(entry.date).getTime() > thirtyDaysAgo
        );
      }
      
      localStorage.setItem('reactionTest_leaderboard', JSON.stringify(dataToSave));
      this.lastUpdate = Date.now();
    } catch (error) {
      this.log('error', '리더보드 저장 실패', error);
    }
  }

  /**
   * 자동 업데이트 시작
   * @private
   */
  _startAutoUpdate() {
    setInterval(() => {
      this._saveLocalLeaderboard();
    }, this.leaderboardConfig.autoUpdateInterval);
  }

  /**
   * 이벤트 리스너 바인딩
   * @private
   */
  _bindEvents() {
    // 테스트 완료 시 리더보드 업데이트
    this.on('test:completed', async (results) => {
      const userProfile = this.getModule('DataManager').getUserProfile();
      await this.updateLeaderboard(results, userProfile.id);
      
      // 리더보드 업데이트 이벤트 발생
      this.emit('leaderboard:updated', {
        mode: 'standard',
        userId: userProfile.id,
        score: results.average
      });
    });
    
    // 사용자 프로필 변경 시 닉네임 업데이트
    this.on('data:userProfileUpdated', (profile) => {
      // 모든 리더보드에서 사용자 닉네임 업데이트
      for (const mode in this.localLeaderboard) {
        const entries = this.localLeaderboard[mode];
        for (const entry of entries) {
          if (entry.userId === profile.id) {
            entry.nickname = profile.nickname;
          }
        }
      }
      
      this._saveLocalLeaderboard();
    });
  }
}

// 모듈 등록
window.LeaderboardManager = LeaderboardManager;