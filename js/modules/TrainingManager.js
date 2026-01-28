/**
 * 훈련 및 능력 평가 관리자 - 사용자 능력 분석 및 맞춤형 훈련 제공
 */
class TrainingManager extends BaseModule {
  constructor(moduleSystem) {
    super(moduleSystem);
    
    // 훈련 설정
    this.trainingConfig = {
      assessmentTests: 5,        // 능력 평가를 위한 테스트 수
      minAssessmentTests: 3,    // 최소 평가 테스트 수
      adaptiveDifficulty: {
        minDelay: 500,          // 최소 지연 시간
        maxDelay: 5000,         // 최대 지연 시간
        adjustmentFactor: 0.1   // 난이도 조정 계수
      },
      trainingPlans: {
        beginner: {
          name: '입문자 훈련',
          description: '기초 반응 속도 훈련',
          sessions: 10,
          exercisesPerSession: 5,
          restInterval: 3000
        },
        intermediate: {
          name: '중급자 훈련',
          description: '일관성과 속도 향상 훈련',
          sessions: 15,
          exercisesPerSession: 7,
          restInterval: 2000
        },
        advanced: {
          name: '고급자 훈련',
          description: '정밀한 반응 속도 훈련',
          sessions: 20,
          exercisesPerSession: 10,
          restInterval: 1500
        }
      }
    };
    
    // 사용자 능력 평가 데이터
    this.abilityAssessment = {
      speed: 0,
      consistency: 0,
      accuracy: 0,
      improvementPotential: 0,
      recommendedPlan: 'beginner',
      lastAssessment: null
    };
    
    // 현재 훈련 상태
    this.currentTraining = {
      active: false,
      plan: null,
      session: 0,
      exercise: 0,
      results: []
    };
  }

  async initialize() {
    await super.initialize();
    this.log('log', 'TrainingManager 초기화 중');
    
    // 초기 능력 평가 로드
    this._loadAbilityAssessment();
    
    // 이벤트 리스너 바인딩
    this._bindEvents();
    
    this.log('log', 'TrainingManager 초기화 성공');
  }

  /**
   * 사용자 능력 평가 수행
   * @param {Array} testResults - 테스트 결과 배열
   * @returns {Object} 평가 결과
   */
  assessUserAbility(testResults) {
    if (!Array.isArray(testResults) || testResults.length < this.trainingConfig.minAssessmentTests) {
      this.log('warn', `평가를 위해 최소 ${this.trainingConfig.minAssessmentTests}개의 테스트 필요`);
      return this.abilityAssessment;
    }

    // 반응 속도 평가 (낮을수록 좋음)
    const speeds = testResults.map(result => result.average).filter(avg => avg > 0);
    const avgSpeed = speeds.reduce((sum, val) => sum + val, 0) / speeds.length;
    
    // 속도 등급 (100ms 이하 = 우수, 200ms 이하 = 좋음, 그 외 = 보통)
    if (avgSpeed <= 100) {
      this.abilityAssessment.speed = 95;
    } else if (avgSpeed <= 200) {
      this.abilityAssessment.speed = 80;
    } else if (avgSpeed <= 300) {
      this.abilityAssessment.speed = 60;
    } else {
      this.abilityAssessment.speed = 40;
    }

    // 일관성 평가 (높을수록 좋음)
    const consistencies = testResults.map(result => result.consistency).filter(c => c > 0);
    const avgConsistency = consistencies.reduce((sum, val) => sum + val, 0) / consistencies.length;
    
    this.abilityAssessment.consistency = Math.min(100, Math.max(0, avgConsistency));

    // 정확도 평가 (성공률 기반)
    const totalTests = testResults.length;
    const goodTests = testResults.filter(result => result.average < 300).length;
    this.abilityAssessment.accuracy = Math.round((goodTests / totalTests) * 100);

    // 개선 가능성 평가
    this.abilityAssessment.improvementPotential = this._calculateImprovementPotential(
      avgSpeed, 
      avgConsistency, 
      testResults.length
    );

    // 추천 훈련 계획 결정
    this.abilityAssessment.recommendedPlan = this._recommendTrainingPlan(
      this.abilityAssessment.speed,
      this.abilityAssessment.consistency,
      this.abilityAssessment.accuracy
    );

    this.abilityAssessment.lastAssessment = new Date().toISOString();

    // 평가 완료 이벤트 발생
    this.emit('training:assessmentCompleted', { ...this.abilityAssessment });

    this.log('log', '사용자 능력 평가 완료', this.abilityAssessment);

    return { ...this.abilityAssessment };
  }

  /**
   * 개선 가능성 계산
   * @private
   */
  _calculateImprovementPotential(speed, consistency, testCount) {
    // 더 많은 테스트를 한 사용자는 안정적인 데이터를 기반으로 판단
    const experienceFactor = Math.min(1.5, Math.max(1, testCount / 10));
    
    // 속도와 일관성이 낮을수록 개선 가능성 큼
    const potential = 100 - (speed * 0.4 + consistency * 0.3);
    
    return Math.round(potential * experienceFactor);
  }

  /**
   * 훈련 계획 추천
   * @private
   */
  _recommendTrainingPlan(speed, consistency, accuracy) {
    // 속도가 낮고 일관성도 낮으면 입문자 훈련 추천
    if (speed < 60 && consistency < 60) {
      return 'beginner';
    }
    
    // 속도는 괜찮지만 일관성이 낮으면 중급자 훈련 추천
    if (speed >= 60 && consistency < 70) {
      return 'intermediate';
    }
    
    // 속도와 일관성이 모두 좋으면 고급자 훈련 추천
    if (speed >= 70 && consistency >= 70) {
      return 'advanced';
    }
    
    // 그 외에는 중간 수준 추천
    return 'intermediate';
  }

  /**
   * 맞춤형 훈련 계획 생성
   * @param {string} planType - 훈련 계획 유형
   * @returns {Object} 훈련 계획
   */
  generateTrainingPlan(planType = null) {
    const type = planType || this.abilityAssessment.recommendedPlan;
    const basePlan = this.trainingConfig.trainingPlans[type];

    if (!basePlan) {
      this.log('error', `알 수 없는 훈련 계획 유형: ${planType}`);
      return null;
    }

    const plan = {
      id: this.generateId(),
      type,
      name: basePlan.name,
      description: basePlan.description,
      sessions: basePlan.sessions,
      exercisesPerSession: basePlan.exercisesPerSession,
      restInterval: basePlan.restInterval,
      startDate: new Date().toISOString(),
      estimatedDuration: this._estimateTrainingDuration(basePlan),
      goals: this._generateTrainingGoals(type),
      difficultyAdjustment: this._getDifficultyAdjustment(type)
    };

    this.log('log', '훈련 계획 생성 완료', plan);

    return plan;
  }

  /**
   * 훈련 소요 시간 예측
   * @private
   */
  _estimateTrainingDuration(plan) {
    // 세션당 평균 시간 예측 (운동 수 * 평균 운동 시간 + 휴식 시간)
    const avgExerciseTime = 3000; // 평균 3초 (지연 시간 포함)
    const sessionTime = (plan.exercisesPerSession * avgExerciseTime) + 
                       ((plan.exercisesPerSession - 1) * plan.restInterval);
    return sessionTime * plan.sessions;
  }

  /**
   * 훈련 목표 생성
   * @private
   */
  _generateTrainingGoals(planType) {
    const goals = [];

    switch (planType) {
      case 'beginner':
        goals.push(
          '반응 속도 300ms 이하 유지',
          '일관성 60% 이상 달성',
          '성공률 80% 이상 유지'
        );
        break;
      case 'intermediate':
        goals.push(
          '반응 속도 200ms 이하 유지',
          '일관성 75% 이상 달성',
          '성공률 90% 이상 유지'
        );
        break;
      case 'advanced':
        goals.push(
          '반응 속도 150ms 이하 유지',
          '일관성 90% 이상 달성',
          '성공률 95% 이상 유지'
        );
        break;
    }

    return goals;
  }

  /**
   * 난이도 조정 계산
   * @private
   */
  _getDifficultyAdjustment(planType) {
    switch (planType) {
      case 'beginner':
        return { minDelay: 2000, maxDelay: 4000 }; // 쉬움: 더 긴 대기 시간
      case 'advanced':
        return { minDelay: 500, maxDelay: 2000 };  // 어려움: 짧은 대기 시간
      default:
        return { minDelay: 1000, maxDelay: 3000 }; // 중간
    }
  }

  /**
   * 훈련 세션 시작
   * @param {Object} plan - 훈련 계획
   */
  startTrainingSession(plan) {
    if (!plan) {
      this.log('error', '훈련 계획 없음');
      return false;
    }

    this.currentTraining = {
      active: true,
      plan: plan,
      session: this.currentTraining.session + 1,
      exercise: 0,
      results: [],
      startTime: new Date().toISOString()
    };

    this.emit('training:sessionStarted', { ...this.currentTraining });

    this.log('log', '훈련 세션 시작', this.currentTraining);

    return true;
  }

  /**
   * 훈련 운동 완료
   * @param {Object} exerciseResult - 운동 결과
   */
  completeTrainingExercise(exerciseResult) {
    if (!this.currentTraining.active) {
      this.log('error', '활성 훈련 세션 없음');
      return false;
    }

    this.currentTraining.exercise++;
    this.currentTraining.results.push(exerciseResult);

    // 세션 완료 여부 확인
    if (this.currentTraining.exercise >= this.currentTraining.plan.exercisesPerSession) {
      this.completeTrainingSession();
    } else {
      // 운동 완료 이벤트 발생
      this.emit('training:exerciseCompleted', {
        session: this.currentTraining.session,
        exercise: this.currentTraining.exercise,
        result: exerciseResult,
        progress: (this.currentTraining.exercise / this.currentTraining.plan.exercisesPerSession) * 100
      });
    }

    return true;
  }

  /**
   * 훈련 세션 완료
   */
  completeTrainingSession() {
    if (!this.currentTraining.active) {
      return false;
    }

    const sessionSummary = {
      sessionId: this.currentTraining.session,
      planId: this.currentTraining.plan.id,
      exercisesCompleted: this.currentTraining.results.length,
      averageResponseTime: this._calculateAverage(this.currentTraining.results.map(r => r.responseTime)),
      averageConsistency: this._calculateAverage(this.currentTraining.results.map(r => r.consistency)),
      successRate: (this.currentTraining.results.filter(r => r.responseTime < 300).length / 
                   this.currentTraining.results.length) * 100,
      completedAt: new Date().toISOString()
    };

    this.emit('training:sessionCompleted', sessionSummary);

    // 훈련 완료 여부 확인
    if (this.currentTraining.session >= this.currentTraining.plan.sessions) {
      this.completeTrainingPlan(sessionSummary);
    }

    // 세션 초기화
    this.currentTraining.active = false;

    this.log('log', '훈련 세션 완료', sessionSummary);

    return sessionSummary;
  }

  /**
   * 훈련 계획 완료
   * @param {Object} finalSummary - 최종 요약
   */
  completeTrainingPlan(finalSummary) {
    this.emit('training:planCompleted', {
      plan: this.currentTraining.plan,
      finalSummary,
      completedAt: new Date().toISOString()
    });

    this.log('log', '훈련 계획 완료', this.currentTraining.plan);
  }

  /**
   * 자동 난이도 조정
   * @param {Object} currentPerformance - 현재 성능
   * @returns {Object} 조정된 난이도 파라미터
   */
  adjustDifficulty(currentPerformance) {
    const { average, consistency, best } = currentPerformance;
    
    // 기본 난이도 설정
    let minDelay = this.trainingConfig.adaptiveDifficulty.minDelay;
    let maxDelay = this.trainingConfig.adaptiveDifficulty.maxDelay;
    
    // 성능 기반 조정
    if (average < 150) {
      // 매우 좋은 성능 - 난이도 증가
      minDelay = Math.max(300, minDelay * 0.7);
      maxDelay = Math.max(1500, maxDelay * 0.7);
    } else if (average < 200) {
      // 좋은 성능 - 약간 난이도 증가
      minDelay = Math.max(500, minDelay * 0.85);
      maxDelay = Math.max(2000, maxDelay * 0.85);
    } else if (average > 350) {
      // 나쁜 성능 - 난이도 감소
      minDelay = Math.min(3000, minDelay * 1.3);
      maxDelay = Math.min(6000, maxDelay * 1.3);
    }
    
    // 일관성이 낮으면 더 긴 지연 시간 제공
    if (consistency < 60) {
      minDelay = Math.min(4000, minDelay * 1.2);
      maxDelay = Math.min(7000, maxDelay * 1.2);
    }
    
    return {
      minDelay: Math.round(minDelay),
      maxDelay: Math.round(maxDelay),
      adjustmentReason: this._getAdjustmentReason(average, consistency, best)
    };
  }

  /**
   * 난이도 조정 이유 가져오기
   * @private
   */
  _getAdjustmentReason(average, consistency, best) {
    const reasons = [];
    
    if (average < 150) reasons.push('우수한 반응 속도');
    if (average < 200) reasons.push('좋은 반응 속도');
    if (average > 350) reasons.push('개선이 필요한 반응 속도');
    if (consistency < 60) reasons.push('낮은 일관성');
    if (best < 120) reasons.push('최고 기록이 우수함');
    
    return reasons.join(', ');
  }

  /**
   * 평균 계산
   * @private
   */
  _calculateAverage(numbers) {
    if (numbers.length === 0) return 0;
    const validNumbers = numbers.filter(n => n > 0);
    if (validNumbers.length === 0) return 0;
    return validNumbers.reduce((sum, num) => sum + num, 0) / validNumbers.length;
  }

  /**
   * 능력 평가 데이터 로드
   * @private
   */
  _loadAbilityAssessment() {
    try {
      const saved = localStorage.getItem('reactionTest_training_assessment');
      if (saved) {
        const data = JSON.parse(saved);
        this.abilityAssessment = { ...this.abilityAssessment, ...data };
      }
    } catch (error) {
      this.log('error', '능력 평가 데이터 로드 실패', error);
    }
  }

  /**
   * 능력 평가 데이터 저장
   * @private
   */
  _saveAbilityAssessment() {
    try {
      localStorage.setItem('reactionTest_training_assessment', JSON.stringify(this.abilityAssessment));
    } catch (error) {
      this.log('error', '능력 평가 데이터 저장 실패', error);
    }
  }

  /**
   * 이벤트 리스너 바인딩
   * @private
   */
  _bindEvents() {
    // 테스트 완료 시 능력 평가 업데이트
    this.on('test:completed', (results) => {
      // 최근 테스트 결과만 사용하여 평가 (과거 데이터 너무 많으면 무시)
      const dataManager = this.getModule('DataManager');
      const recentTests = dataManager.getTestHistory({ limit: 20 });
      
      if (recentTests.length >= this.trainingConfig.minAssessmentTests) {
        this.assessUserAbility(recentTests);
        this._saveAbilityAssessment();
      }
    });
    
    // 훈련 관련 이벤트를 데이터 매니저와 연결
    this.on('training:assessmentCompleted', (assessment) => {
      // 필요 시 사용자 프로필에 능력 정보 업데이트
      const dataManager = this.getModule('DataManager');
      const userProfile = dataManager.getUserProfile();
      
      dataManager.updateUserProfile({
        ...userProfile,
        lastAssessment: assessment.lastAssessment,
        recommendedTrainingPlan: assessment.recommendedPlan
      });
    });
  }
}

// 모듈 등록
window.TrainingManager = TrainingManager;