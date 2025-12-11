// 游戏状态变量
const gameState = {
    isPlaying: false,
    isStarting: false,
    score: 0,
    highScore: 0,
    highScoreDate: null,
    timer: 60,
    targetCount: 0,
    maxTargets: 5,
    targetInterval: null,
    timerInterval: null,
    startTime: null,
    difficultyLevel: 1,
    localStorageAvailable: checkLocalStorage()
};

// 音频管理
const audioManager = {
    sounds: {},
    init() {
        // 使用Web Audio API 创建简单的音效
        try {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            this.context = new AudioContext();
        } catch (e) {
            console.warn('Web Audio API 不受支持，无法播放音效');
        }
    },
    playShootSound() {
        if (!this.context) return;
        
        const oscillator = this.context.createOscillator();
        const gainNode = this.context.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(this.context.destination);
        
        oscillator.type = 'sine';
        oscillator.frequency.value = 800;
        gainNode.gain.value = 0.3;
        
        oscillator.start();
        oscillator.stop(this.context.currentTime + 0.1);
        
        gainNode.gain.exponentialRampToValueAtTime(0.001, this.context.currentTime + 0.1);
    },
    playHitSound(isEnemy = true) {
        if (!this.context) return;
        
        const oscillator = this.context.createOscillator();
        const gainNode = this.context.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(this.context.destination);
        
        oscillator.type = 'sine';
        oscillator.frequency.value = isEnemy ? 1200 : 400;
        gainNode.gain.value = 0.3;
        
        oscillator.start();
        oscillator.stop(this.context.currentTime + 0.15);
        
        gainNode.gain.exponentialRampToValueAtTime(0.001, this.context.currentTime + 0.15);
    },
    playWarningSound() {
        if (!this.context) return;
        
        const oscillator = this.context.createOscillator();
        const gainNode = this.context.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(this.context.destination);
        
        oscillator.type = 'sawtooth';
        oscillator.frequency.value = 300;
        gainNode.gain.value = 0.2;
        
        oscillator.start();
        oscillator.stop(this.context.currentTime + 0.2);
        
        gainNode.gain.exponentialRampToValueAtTime(0.001, this.context.currentTime + 0.2);
    }
};

// 检查本地存储是否可用
function checkLocalStorage() {
    try {
        const testKey = '__test__';
        localStorage.setItem(testKey, testKey);
        localStorage.removeItem(testKey);
        return true;
    } catch (e) {
        return false;
    }
}

// DOM 元素
const elements = {
    gameArea: document.getElementById('game-area'),
    crosshair: document.getElementById('crosshair'),
    scoreDisplay: document.getElementById('score'),
    highScoreDisplay: document.getElementById('high-score'),
    timerDisplay: document.getElementById('timer'),
    startButton: document.getElementById('start-button'),
    restartButton: document.getElementById('restart-button'),
    gameOverModal: document.getElementById('game-over-modal'),
    finalScoreDisplay: document.getElementById('final-score'),
    displayHighScore: document.getElementById('display-high-score'),
    playAgainButton: document.getElementById('play-again-button'),
    targetInfo: document.getElementById('target-info') // 目标类型介绍面板
};

// 目标信息面板自动隐藏定时器变量
let targetInfoHideTimer = null;

// 初始化游戏
function initGame() {
    // 加载历史最佳成绩
    loadHighScore();
    
    // 初始化音频
    audioManager.init();
    
    // 设置事件监听器
    setupEventListeners();
    
    // 隐藏真实鼠标指针
    elements.gameArea.style.cursor = 'none';
    
    // 添加键盘支持
    document.addEventListener('keydown', handleKeyDown);
}

// 处理键盘事件
function handleKeyDown(e) {
    switch (e.code) {
        case 'Space':
            e.preventDefault();
            if (!gameState.isPlaying && !gameState.isStarting) {
                startGame();
            }
            break;
        case 'Escape':
            if (gameState.isPlaying) {
                pauseGame();
            }
            break;
    }
}

// 设置事件监听器
function setupEventListeners() {
    // 准星跟随鼠标移动
    elements.gameArea.addEventListener('mousemove', handleMouseMove);
    
    // 射击事件
    elements.gameArea.addEventListener('click', handleShoot);
    
    // 游戏控制按钮事件
    elements.startButton.addEventListener('click', startGame);
    elements.restartButton.addEventListener('click', restartGame);
    elements.playAgainButton.addEventListener('click', restartGame);
    
    // 当鼠标离开游戏区域时隐藏准星
    elements.gameArea.addEventListener('mouseleave', () => {
        elements.crosshair.style.display = 'none';
    });
    
    // 当鼠标进入游戏区域时显示准星
    elements.gameArea.addEventListener('mouseenter', () => {
        elements.crosshair.style.display = 'block';
    });
}

// 处理鼠标移动
function handleMouseMove(e) {
    const gameAreaRect = elements.gameArea.getBoundingClientRect();
    const x = e.clientX - gameAreaRect.left;
    const y = e.clientY - gameAreaRect.top;
    
    elements.crosshair.style.left = `${x}px`;
    elements.crosshair.style.top = `${y}px`;
}

// 开始游戏
function startGame() {
    // 重置游戏状态
    resetGame();
    gameState.isStarting = true;
    
    // 更新UI
    elements.startButton.classList.add('hidden');
    elements.restartButton.classList.remove('hidden');
    
    // 确保目标信息面板可见
    if (elements.targetInfo) {
        elements.targetInfo.style.display = 'block';
        elements.targetInfo.style.opacity = '1';
        elements.targetInfo.style.transition = 'opacity 0.5s ease';
        
        // 清除之前可能存在的定时器
        if (targetInfoHideTimer) {
            clearTimeout(targetInfoHideTimer);
        }
        
        // 设置10秒后自动隐藏目标信息面板
        targetInfoHideTimer = setTimeout(() => {
            if (elements.targetInfo && gameState.isPlaying) {
                // 使用淡入淡出效果
                elements.targetInfo.style.opacity = '0';
                // 完全隐藏元素
                setTimeout(() => {
                    if (elements.targetInfo && gameState.isPlaying) {
                        elements.targetInfo.style.display = 'none';
                    }
                }, 500); // 等待淡出动画完成
            }
        }, 10000); // 10秒后执行
    }
    
    // 显示3-2-1准备倒计时
    showCountdown();
}

// 显示游戏开始倒计时
function showCountdown() {
    const countdown = document.createElement('div');
    countdown.style.position = 'absolute';
    countdown.style.top = '50%';
    countdown.style.left = '50%';
    countdown.style.transform = 'translate(-50%, -50%)';
    countdown.style.fontSize = '80px';
    countdown.style.fontWeight = 'bold';
    countdown.style.color = '#ffffff';
    countdown.style.textShadow = '3px 3px 6px rgba(0, 0, 0, 0.8)';
    countdown.style.zIndex = '1000';
    countdown.style.pointerEvents = 'none';
    countdown.textContent = '3';
    
    elements.gameArea.appendChild(countdown);
    
    let count = 3;
    const interval = setInterval(() => {
        count--;
        if (count > 0) {
            countdown.textContent = count.toString();
            // 播放倒计时音效
            audioManager.playShootSound();
        } else {
            clearInterval(interval);
            countdown.textContent = '开始!';
            setTimeout(() => {
                elements.gameArea.removeChild(countdown);
                // 正式开始游戏
                gameState.isPlaying = true;
                gameState.isStarting = false;
                gameState.startTime = new Date();
                
                // 开始生成目标
                startTargetGeneration();
                
                // 开始倒计时
                startTimer();
            }, 500);
        }
    }, 1000);
}

// 暂停游戏（可选择实现）
function pauseGame() {
    // 这里可以实现暂停功能
    console.log('游戏暂停');
}

// 重置游戏
function resetGame() {
    gameState.score = 0;
    gameState.timer = 60;
    gameState.targetCount = 0;
    gameState.difficultyLevel = 1;
    gameState.isPlaying = false;
    gameState.isStarting = false;
    
    // 清除所有目标
    clearAllTargets();
    
    // 重置UI显示
    elements.scoreDisplay.textContent = '0';
    elements.timerDisplay.textContent = '60';
    elements.timerDisplay.style.color = '#00ff100';
    elements.timerDisplay.style.opacity = '1';
    elements.gameOverModal.classList.remove('visible');
    
    // 清除可能存在的计时器
    if (gameState.targetInterval) clearInterval(gameState.targetInterval);
    if (gameState.timerInterval) clearInterval(gameState.timerInterval);
    // 清除目标信息面板隐藏定时器
    if (targetInfoHideTimer) {
        clearTimeout(targetInfoHideTimer);
    }
    
    // 显示目标信息面板（如果存在）
    if (elements.targetInfo) {
        elements.targetInfo.style.display = 'block';
        elements.targetInfo.style.opacity = '1';
    }
}

// 清除所有目标
function clearAllTargets() {
    const targets = document.querySelectorAll('.target');
    targets.forEach(target => {
        // 清除目标的计时器和移动
        if (target.lifeTimer) clearTimeout(target.lifeTimer);
        if (target.moveInterval) clearInterval(target.moveInterval);
        
        elements.gameArea.removeChild(target);
    });
    gameState.targetCount = 0;
}

// 重新开始游戏
function restartGame() {
    startGame();
}

// 开始生成目标
function startTargetGeneration() {
    // 每1.5秒生成一个新目标
    gameState.targetInterval = setInterval(() => {
        if (gameState.targetCount < gameState.maxTargets && gameState.isPlaying) {
            spawnTarget();
        }
    }, 1500);
}

// 生成目标
function spawnTarget() {
    const target = document.createElement('div');
    target.classList.add('target');
    
    // 确定目标类型：敌人、人质或bonus
    let targetType = 'enemy';
    
    // 当难度达到5级或以上时，有几率生成黄色bonus目标
    if (gameState.difficultyLevel >= 5 && Math.random() < 0.15) { // 15%几率生成bonus目标
        targetType = 'bonus';
    } else {
        // 根据难度调整敌人概率
        const enemyProbability = Math.min(0.95, 0.8 + (gameState.difficultyLevel - 1) * 0.02);
        // 随机决定是敌人还是人质
        targetType = Math.random() < enemyProbability ? 'enemy' : 'hostage';
    }
    
    target.classList.add(targetType);
    target.dataset.type = targetType;
    
    // 根据目标类型和难度调整目标大小
    let baseSize = 60;
    let sizeReduction = Math.min(20, (gameState.difficultyLevel - 1) * 2);
    
    // bonus目标更小
    if (targetType === 'bonus') {
        baseSize = 40;
        sizeReduction = Math.min(10, (gameState.difficultyLevel - 1) * 1);
    }
    
    const targetSize = baseSize - sizeReduction;
    target.style.width = `${targetSize}px`;
    target.style.height = `${targetSize}px`;
    
    // 随机位置，确保目标不会超出游戏区域
    const gameAreaRect = elements.gameArea.getBoundingClientRect();
    const x = Math.random() * (gameAreaRect.width - targetSize);
    const y = Math.random() * (gameAreaRect.height - targetSize);
    
    target.style.left = `${x}px`;
    target.style.top = `${y}px`;
    
    // 添加到游戏区域
    elements.gameArea.appendChild(target);
    gameState.targetCount++;
    
    // 让目标移动（根据难度调整速度）
    startTargetMovement(target);
    
    // 设置目标的生命周期 (根据难度调整)
    const baseLifeTime = 3000;
    const lifeTimeReduction = Math.min(1500, (gameState.difficultyLevel - 1) * 100);
    const lifeTime = baseLifeTime - lifeTimeReduction + Math.random() * 2000;
    
    target.lifeTimer = setTimeout(() => {
        if (elements.gameArea.contains(target)) {
            // 添加消失动画
            target.style.transition = 'all 0.5s ease';
            target.style.opacity = '0';
            target.style.transform = 'scale(0)';
            
            setTimeout(() => {
                if (elements.gameArea.contains(target)) {
                    elements.gameArea.removeChild(target);
                    gameState.targetCount--;
                }
            }, 500);
        }
    }, lifeTime);
}

// 目标移动函数
function startTargetMovement(target) {
    // 根据难度调整移动速度，加快移动速度
    let baseSpeed = 1.5; // 提高基础速度
    let speedIncrease = Math.min(8, (gameState.difficultyLevel - 1) * 0.4); // 提高速度增长系数
    
    // bonus目标移动更快
    if (target.dataset.type === 'bonus') {
        baseSpeed = 2.5; // bonus目标基础速度更高
        speedIncrease = Math.min(12, (gameState.difficultyLevel - 1) * 0.6); // bonus目标速度增长更快
    }
    
    const speed = baseSpeed + speedIncrease;
    
    // 随机移动方向 - 使用let而不是const，因为需要修改方向来实现反弹
    let directionX = (Math.random() - 0.5) * 2;
    let directionY = (Math.random() - 0.5) * 2;
    
    const moveInterval = setInterval(() => {
        if (!elements.gameArea.contains(target) || !gameState.isPlaying) {
            clearInterval(moveInterval);
            return;
        }
        
        const gameAreaRect = elements.gameArea.getBoundingClientRect();
        const targetRect = target.getBoundingClientRect();
        
        let currentX = parseFloat(target.style.left);
        let currentY = parseFloat(target.style.top);
        
        // 计算新位置
        let newX = currentX + (directionX * speed);
        let newY = currentY + (directionY * speed);
        
        // 边缘反弹机制 - 左右边界
        if (newX <= 0 || newX >= gameAreaRect.width - targetRect.width) {
            directionX *= -1; // 反转X方向
            // 调整位置，确保不会卡在边界
            if (newX <= 0) newX = 0;
            if (newX >= gameAreaRect.width - targetRect.width) 
                newX = gameAreaRect.width - targetRect.width;
        }
        
        // 边缘反弹机制 - 上下边界
        if (newY <= 0 || newY >= gameAreaRect.height - targetRect.height) {
            directionY *= -1; // 反转Y方向
            // 调整位置，确保不会卡在边界
            if (newY <= 0) newY = 0;
            if (newY >= gameAreaRect.height - targetRect.height) 
                newY = gameAreaRect.height - targetRect.height;
        }
        
        // 应用新位置
        target.style.left = `${newX}px`;
        target.style.top = `${newY}px`;
    }, 25); // 减少间隔时间，使移动更流畅
    
    // 保存interval引用，方便后续清除
    target.moveInterval = moveInterval;
}

// 处理射击
function handleShoot(e) {
    if (!gameState.isPlaying || gameState.isStarting) return;
    
    // 播放射击音效
    audioManager.playShootSound();
    
    // 添加射击动画效果
    showShootEffect(e.clientX, e.clientY);
    
    const gameAreaRect = elements.gameArea.getBoundingClientRect();
    const clickX = e.clientX - gameAreaRect.left;
    const clickY = e.clientY - gameAreaRect.top;
    
    // 检查是否击中目标
    const targets = document.querySelectorAll('.target');
    let hit = false;
    
    targets.forEach(target => {
        const targetRect = target.getBoundingClientRect();
        const targetX = targetRect.left - gameAreaRect.left + targetRect.width / 2;
        const targetY = targetRect.top - gameAreaRect.top + targetRect.height / 2;
        
        // 计算点击位置与目标中心的距离
        const distance = Math.sqrt(
            Math.pow(clickX - targetX, 2) + Math.pow(clickY - targetY, 2)
        );
        
        // 如果距离小于目标半径，则视为击中
        if (distance < targetRect.width / 2) {
            hit = true;
            handleHit(target);
        }
    });
    
    // 如果没有击中任何目标，轻微扣分
    if (!hit && gameState.score >= 3) {
        updateScore(-3);
    }
    
    // 检查并更新难度
    updateDifficulty();
}

// 显示射击效果
function showShootEffect(x, y) {
    const shootEffect = document.createElement('div');
    shootEffect.style.position = 'fixed';
    shootEffect.style.left = `${x}px`;
    shootEffect.style.top = `${y}px`;
    shootEffect.style.width = '10px';
    shootEffect.style.height = '10px';
    shootEffect.style.backgroundColor = '#ffffff';
    shootEffect.style.borderRadius = '50%';
    shootEffect.style.pointerEvents = 'none';
    shootEffect.style.zIndex = '1000';
    shootEffect.style.transform = 'translate(-50%, -50%)';
    
    document.body.appendChild(shootEffect);
    
    // 添加扩散动画
    let radius = 5;
    const animation = setInterval(() => {
        radius += 2;
        shootEffect.style.width = `${radius * 2}px`;
        shootEffect.style.height = `${radius * 2}px`;
        shootEffect.style.opacity = 1 - (radius / 30);
        
        if (radius > 30) {
            clearInterval(animation);
            if (document.body.contains(shootEffect)) {
                document.body.removeChild(shootEffect);
            }
        }
    }, 10);
}

// 处理击中目标
function handleHit(target) {
    // 清除目标的计时器和移动
    if (target.lifeTimer) clearTimeout(target.lifeTimer);
    if (target.moveInterval) clearInterval(target.moveInterval);
    
    // 播放击中动画
    target.classList.add('shoot-effect');
    
    // 根据目标类型播放不同的音效
    const targetType = target.dataset.type;
    audioManager.playHitSound(targetType !== 'hostage'); // 人质是特殊音效
    
    // 根据目标类型更新分数
    if (targetType === 'enemy') {
        // 根据难度调整分数
        const scoreBonus = Math.floor(gameState.difficultyLevel * 2);
        updateScore(10 + scoreBonus); // 击中敌人加分，难度越高分数越多
    } else if (targetType === 'hostage') {
        // 根据难度调整扣分
        const penalty = Math.floor(gameState.difficultyLevel * 5);
        updateScore(-(20 + penalty)); // 击中人质扣分，难度越高扣分越多
    } else if (targetType === 'bonus') {
        // bonus目标加分更多
        const bonusPoints = 50 + Math.floor(gameState.difficultyLevel * 5); // 基础50分，随难度增加
        updateScore(bonusPoints);
        // 显示bonus分数特效
        showBonusEffect(target, bonusPoints);
    }
    
    // 添加粒子效果
    createParticles(target, targetType === 'enemy' ? '#f44336' : '#2196F3');
    
    // 移除目标
    setTimeout(() => {
        if (elements.gameArea.contains(target)) {
            elements.gameArea.removeChild(target);
            gameState.targetCount--;
        }
    }, 300);
}

// 创建粒子效果
function createParticles(target, color) {
    const particleCount = 8;
    const rect = target.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    
    for (let i = 0; i < particleCount; i++) {
        const particle = document.createElement('div');
        particle.style.position = 'fixed';
        particle.style.left = `${centerX}px`;
        particle.style.top = `${centerY}px`;
        particle.style.width = '4px';
        particle.style.height = '4px';
        particle.style.backgroundColor = color;
        particle.style.borderRadius = '50%';
        particle.style.pointerEvents = 'none';
        particle.style.zIndex = '1000';
        particle.style.transform = 'translate(-50%, -50%)';
        
        document.body.appendChild(particle);
        
        // 随机方向和速度
        const angle = (i / particleCount) * Math.PI * 2;
        const speed = 3 + Math.random() * 2;
        const vx = Math.cos(angle) * speed;
        const vy = Math.sin(angle) * speed;
        
        let x = 0;
        let y = 0;
        let opacity = 1;
        
        const animation = setInterval(() => {
            x += vx;
            y += vy;
            opacity -= 0.05;
            
            particle.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`;
            particle.style.opacity = opacity;
            
            if (opacity <= 0) {
                clearInterval(animation);
                if (document.body.contains(particle)) {
                    document.body.removeChild(particle);
                }
            }
        }, 16);
    }
}

// 显示bonus目标特效
function showBonusEffect(target, points) {
    // 创建BONUS文字效果
    const bonusText = document.createElement('div');
    bonusText.textContent = `BONUS +${points}`;
    bonusText.style.position = 'absolute';
    bonusText.style.left = target.style.left;
    bonusText.style.top = target.style.top;
    bonusText.style.transform = 'translate(-50%, -50%)';
    bonusText.style.fontSize = '24px';
    bonusText.style.fontWeight = 'bold';
    bonusText.style.color = '#FFD700';
    bonusText.style.textShadow = '2px 2px 4px rgba(0, 0, 0, 0.8)';
    bonusText.style.pointerEvents = 'none';
    bonusText.style.zIndex = '1000';
    bonusText.style.opacity = '0';
    
    elements.gameArea.appendChild(bonusText);
    
    // 动画效果：淡入、向上移动、放大
    setTimeout(() => {
        bonusText.style.transition = 'all 1s ease-out';
        bonusText.style.opacity = '1';
        bonusText.style.transform = 'translate(-50%, -150%) scale(1.5)';
        
        // 1秒后淡出并移除
        setTimeout(() => {
            bonusText.style.opacity = '0';
            setTimeout(() => {
                if (elements.gameArea.contains(bonusText)) {
                    elements.gameArea.removeChild(bonusText);
                }
            }, 1000);
        }, 1000);
    }, 10);
    
    // 创建额外的粒子效果
    createParticles(target, '#FFD700');
    createParticles(target, '#FFA500');
}

// 更新难度
function updateDifficulty() {
    // 加快难度提升速度，每50分升一级
    const newDifficulty = Math.floor(gameState.score / 50) + 1;
    
    if (newDifficulty > gameState.difficultyLevel) {
        gameState.difficultyLevel = newDifficulty;
        // 可以在这里添加难度提升的提示
        showDifficultyIncrease();
    }
}

// 显示难度提升提示
function showDifficultyIncrease() {
    const difficultyText = document.createElement('div');
    difficultyText.textContent = `难度提升！等级 ${gameState.difficultyLevel}`;
    difficultyText.style.position = 'absolute';
    difficultyText.style.top = '20px';
    difficultyText.style.right = '20px';
    difficultyText.style.backgroundColor = 'rgba(255, 215, 0, 0.8)';
    difficultyText.style.color = '#000000';
    difficultyText.style.padding = '8px 12px';
    difficultyText.style.borderRadius = '5px';
    difficultyText.style.fontWeight = 'bold';
    difficultyText.style.zIndex = '100';
    difficultyText.style.opacity = '0';
    difficultyText.style.transition = 'opacity 0.3s ease';
    
    elements.gameArea.appendChild(difficultyText);
    
    // 显示动画
    setTimeout(() => {
        difficultyText.style.opacity = '1';
        
        // 3秒后隐藏
        setTimeout(() => {
            difficultyText.style.opacity = '0';
            setTimeout(() => {
                if (elements.gameArea.contains(difficultyText)) {
                    elements.gameArea.removeChild(difficultyText);
                }
            }, 300);
        }, 2000);
    }, 100);
}

// 更新分数
function updateScore(points) {
    gameState.score = Math.max(0, gameState.score + points); // 确保分数不为负数
    elements.scoreDisplay.textContent = gameState.score.toString();
    
    // 添加分数变化的视觉反馈
    const scorePopup = document.createElement('div');
    scorePopup.style.position = 'absolute';
    scorePopup.style.left = `${elements.crosshair.offsetLeft}px`;
    scorePopup.style.top = `${elements.crosshair.offsetTop - 30}px`;
    scorePopup.style.fontSize = '18px';
    scorePopup.style.fontWeight = 'bold';
    scorePopup.style.color = points > 0 ? '#00ff00' : '#ff6b6b';
    scorePopup.style.pointerEvents = 'none';
    scorePopup.style.zIndex = '20';
    scorePopup.textContent = points > 0 ? `+${points}` : `${points}`;
    
    elements.gameArea.appendChild(scorePopup);
    
    // 添加动画效果
    let opacity = 1;
    let position = parseInt(scorePopup.style.top);
    const animation = setInterval(() => {
        opacity -= 0.05;
        position -= 5;
        scorePopup.style.opacity = opacity;
        scorePopup.style.top = `${position}px`;
        
        if (opacity <= 0) {
            clearInterval(animation);
            if (elements.gameArea.contains(scorePopup)) {
                elements.gameArea.removeChild(scorePopup);
            }
        }
    }, 50);
}

// 开始倒计时
function startTimer() {
    gameState.timerInterval = setInterval(() => {
        gameState.timer--;
        elements.timerDisplay.textContent = gameState.timer.toString();
        
        // 改变计时器颜色提醒玩家
        if (gameState.timer <= 10) {
            elements.timerDisplay.style.color = '#ff6b6b';
            // 时间不多时添加闪烁效果
            if (gameState.timer % 2 === 0) {
                elements.timerDisplay.style.opacity = '0.5';
            } else {
                elements.timerDisplay.style.opacity = '1';
            }
            // 最后5秒播放警告音效
            if (gameState.timer <= 5 && gameState.timer % 1 === 0) {
                audioManager.playWarningSound();
            }
        } else {
            elements.timerDisplay.style.color = '#00ff00';
            elements.timerDisplay.style.opacity = '1';
        }
        
        // 时间到，结束游戏
        if (gameState.timer <= 0) {
            endGame();
        }
    }, 1000);
}

// 结束游戏
function endGame() {
    gameState.isPlaying = false;
    
    // 清除计时器
    clearInterval(gameState.targetInterval);
    clearInterval(gameState.timerInterval);
    
    // 清除所有目标
    clearAllTargets();
    
    // 更新最佳成绩
    updateHighScore();
    
    // 显示游戏结束弹窗
    elements.finalScoreDisplay.textContent = gameState.score.toString();
    elements.displayHighScore.textContent = gameState.highScore.toString();
    elements.gameOverModal.classList.add('visible');
    
    // 更新UI
    elements.restartButton.classList.add('hidden');
    elements.startButton.classList.remove('hidden');
}

// 清除所有目标
function clearAllTargets() {
    const targets = document.querySelectorAll('.target');
    targets.forEach(target => {
        elements.gameArea.removeChild(target);
    });
    gameState.targetCount = 0;
}

// 加载历史最佳成绩
function loadHighScore() {
    if (!gameState.localStorageAvailable) {
        console.warn('本地存储不可用，无法保存高分记录');
        return;
    }
    
    try {
        const savedData = localStorage.getItem('shootingGameData');
        if (savedData) {
            const data = JSON.parse(savedData);
            gameState.highScore = data.score || 0;
            gameState.highScoreDate = data.date;
            elements.highScoreDisplay.textContent = gameState.highScore.toString();
            
            // 如果有高分日期，显示在旁边
            if (gameState.highScoreDate) {
                const dateElement = document.createElement('span');
                dateElement.textContent = ` (${formatDate(gameState.highScoreDate)})`;
                dateElement.style.fontSize = '0.8rem';
                dateElement.style.color = '#cccccc';
                dateElement.style.marginLeft = '5px';
                elements.highScoreDisplay.parentNode.appendChild(dateElement);
            }
        }
    } catch (e) {
        console.error('加载高分记录时出错:', e);
    }
}

// 格式化日期
function formatDate(dateString) {
    const date = new Date(dateString);
    return `${date.getMonth() + 1}/${date.getDate()} ${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`;
}

// 更新并保存最佳成绩
function updateHighScore() {
    if (!gameState.localStorageAvailable) {
        return;
    }
    
    if (gameState.score > gameState.highScore) {
        const isNewHighScore = true;
        gameState.highScore = gameState.score;
        gameState.highScoreDate = new Date().toISOString();
        
        try {
            // 保存到本地存储
            const gameData = {
                score: gameState.highScore,
                date: gameState.highScoreDate
            };
            localStorage.setItem('shootingGameData', JSON.stringify(gameData));
            
            // 更新UI
            elements.highScoreDisplay.textContent = gameState.highScore.toString();
            
            // 清除旧的日期元素
            const dateElements = elements.highScoreDisplay.parentNode.querySelectorAll('span');
            dateElements.forEach(el => el.remove());
            
            // 添加新的日期
            const dateElement = document.createElement('span');
            dateElement.textContent = ` (${formatDate(gameState.highScoreDate)})`;
            dateElement.style.fontSize = '0.8rem';
            dateElement.style.color = '#cccccc';
            dateElement.style.marginLeft = '5px';
            elements.highScoreDisplay.parentNode.appendChild(dateElement);
            
            // 显示新纪录动画
            showNewRecordAnimation();
        } catch (e) {
            console.error('保存高分记录时出错:', e);
        }
    }
}

// 显示新纪录动画
function showNewRecordAnimation() {
    const newRecordText = document.createElement('div');
    newRecordText.textContent = '新纪录！';
    newRecordText.style.position = 'absolute';
    newRecordText.style.top = '50%';
    newRecordText.style.left = '50%';
    newRecordText.style.transform = 'translate(-50%, -50%)';
    newRecordText.style.fontSize = '48px';
    newRecordText.style.fontWeight = 'bold';
    newRecordText.style.color = '#ffd700';
    newRecordText.style.textShadow = '2px 2px 4px rgba(0, 0, 0, 0.8)';
    newRecordText.style.zIndex = '1000';
    newRecordText.style.opacity = '0';
    newRecordText.style.animation = 'newRecord 2s ease-in-out';
    
    // 添加动画样式
    const style = document.createElement('style');
    style.textContent = `
        @keyframes newRecord {
            0% { opacity: 0; transform: translate(-50%, -50%) scale(0.5); }
            50% { opacity: 1; transform: translate(-50%, -50%) scale(1.2); }
            100% { opacity: 0; transform: translate(-50%, -50%) scale(1); }
        }
    `;
    document.head.appendChild(style);
    
    document.body.appendChild(newRecordText);
    
    // 动画结束后移除元素
    setTimeout(() => {
        if (document.body.contains(newRecordText)) {
            document.body.removeChild(newRecordText);
        }
        if (document.head.contains(style)) {
            document.head.removeChild(style);
        }
    }, 2000);
}

// 页面加载完成后初始化游戏
document.addEventListener('DOMContentLoaded', initGame);