// =========================================================================
// 1. MODEL (モデル): データの保持、計算、データの永続化（LocalStorage）を担当
// =========================================================================
class ShinkyoModel {
    constructor() {
        this.currentState = 'input'; // 'input' (入力時) または 'healing' (癒やし/花火中)
        this.isSparkler = false;     // 線香花火フラグ (何も書かずボタンを押すとtrue)
        this.intensity = 1;          // 花火の勢い度合い (1~10)
        
        // アニメーション用のオブジェクト配列
        this.fireworks = [];
        this.particles = [];
        this.sparkles = [];
        this.launchTimer = 0;

        // ★ カスタマイズのヒント: ここを変えれば、花火の色を自由に増やせます
        this.pastelColors = [
            '#FFB7B2', // パステルピンク
            '#FFDAC1', // パステルオレンジ
            '#E2F0CB', // パステルグリーン
            '#B5EAD7', // パステルミント
            '#C7CEEA', // パステルブルー
            '#FFC6FF', // パステルパープル
            '#BDB2FF'  // パステルラベンダー
        ];

        // ★ カスタマイズのヒント: ここにメッセージを追記すれば、ランダムメッセージを増やせます
        this.messages = [
            "頑張るあなたを応援します。",
            "今日もお疲れ様でした。ゆっくり心を休めてくださいね。",
            "つらい気持ちを吐き出せてえらいです。明日はきっと軽くなりますよ。",
            "あなたの努力は、きっと誰かが見ていますよ。",
            "深呼吸をして、温かいものでも飲みましょう。",
            "無理しなくて大丈夫。あなたのペースで進みましょう。"
        ];
    }

    /**
     * ストレス・気分の入力文字数から、花火の「勢い(1~10)」を決定します。
     */
    calculateIntensity(stressText, moodText) {
        const totalLength = stressText.length + moodText.length;
        this.intensity = Math.min(10, Math.ceil(totalLength / 10)); // 10文字ごとに強度+1
        return this.intensity;
    }

    /**
     * メッセージリストから、ランダムに1つのメッセージを取得します。
     */
    getRandomMessage() {
        return this.messages[Math.floor(Math.random() * this.messages.length)];
    }

    /**
     * ローカルストレージに心境ログを新規保存します。
     */
    saveLog(stress, mood) {
        const logs = this.getLogs();
        const newLog = {
            id: Date.now(),
            date: new Date().toLocaleString('ja-JP', { 
                year: 'numeric', month: '2-digit', day: '2-digit', 
                hour: '2-digit', minute: '2-digit' 
            }),
            stress: stress,
            mood: mood
        };
        logs.unshift(newLog); // 最新のログを配列の最先頭に配置
        localStorage.setItem('shinkyo_hanabi_logs', JSON.stringify(logs));
    }

    /**
     * 保存されているログを取得します。
     */
    getLogs() {
        return JSON.parse(localStorage.getItem('shinkyo_hanabi_logs') || '[]');
    }

    /**
     * すべてのログをクリアします。
     */
    clearLogs() {
        localStorage.removeItem('shinkyo_hanabi_logs');
    }
}


// =========================================================================
// 2. VIEW (ビュー): 画面の見た目、HTML要素の操作、Canvasの描写準備などを担当
// =========================================================================
class ShinkyoView {
    constructor() {
        // DOM要素を一箇所にまとめてキャッシュ
        this.appContainer = document.querySelector('.app-container');
        this.formContainer = document.getElementById('form-container');
        this.messageContainer = document.getElementById('message-container');
        this.supportMessage = document.getElementById('support-message');
        this.actionBtn = document.getElementById('action-btn');
        this.stressInput = document.getElementById('stress-input');
        this.moodInput = document.getElementById('mood-input');
        this.historyList = document.getElementById('history-list');
        this.canvas = document.getElementById('fireworksCanvas');
        this.ctx = this.canvas.getContext('2d');
    }

    /**
     * Canvasサイズを画面全体にフィットさせます。
     */
    resizeCanvas() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }

    /**
     * 状態に応じた画面表示の切り替え（透過処理やカラーチェンジなど）を行います。
     */
    updateStateUI(state, isSparkler, message) {
        if (state === 'healing') {
            this.appContainer.classList.add('shrunk-opacity');
            this.messageContainer.classList.remove('hidden');
            this.supportMessage.textContent = message;
            this.actionBtn.textContent = 'ありがとう';
            this.actionBtn.classList.add('thanks-btn');
            document.body.classList.add('night-mode');
        } else {
            this.appContainer.classList.remove('shrunk-opacity');
            this.messageContainer.classList.add('hidden');
            this.actionBtn.textContent = '癒して';
            this.actionBtn.classList.remove('thanks-btn');
            document.body.classList.remove('night-mode');
            this.clearInputFields();
        }
    }

    /**
     * フォームの内容を空にします。
     */
    clearInputFields() {
        this.stressInput.value = '';
        this.moodInput.value = '';
    }

    /**
     * タブボタンのアクティブ状態と、コンテンツ表示を切り替えます。
     */
    updateTabUI(activeTabId) {
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.remove('active');
        });
        document.querySelectorAll('.tab-button').forEach(btn => {
            btn.classList.remove('active');
        });

        document.getElementById(activeTabId).classList.add('active');
        if (activeTabId === 'input-tab') {
            document.getElementById('tab-input').classList.add('active');
        } else {
            document.getElementById('tab-history').classList.add('active');
        }
    }

    /**
     * 履歴データをカード形式で画面に描画します。
     */
    renderHistory(logs) {
        if (logs.length === 0) {
            this.historyList.innerHTML = '<p class="no-history">履歴がありません。嫌なことがあったら、ここに吐き出してくださいね。</p>';
            return;
        }

        this.historyList.innerHTML = logs.map(log => `
            <div class="history-card">
                <div class="history-date">${log.date}</div>
                <div class="history-section">
                    <span class="history-label">嫌なこと：</span>
                    <p class="history-text">${this.escapeHtml(log.stress || '（未入力）')}</p>
                </div>
                <div class="history-section">
                    <span class="history-label">今の気分：</span>
                    <p class="history-text">${this.escapeHtml(log.mood || '（未入力）')}</p>
                </div>
            </div>
        `).join('');
    }

    /**
     * セキュリティ対策（XSS防止）のため、入力文字をHTMLエスケープします。
     */
    escapeHtml(str) {
        return str.replace(/&/g, '&amp;')
                  .replace(/</g, '&lt;')
                  .replace(/>/g, '&gt;')
                  .replace(/"/g, '&quot;')
                  .replace(/'/g, '&#039;');
    }

    /**
     * Canvas領域をきれいに初期化（クリア）します。
     */
    clearCanvas() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    /**
     * Canvasの合成モードを、光が重なる部分が明るく輝く「lighter」に設定します。
     */
    setLighterComposite() {
        this.ctx.globalCompositeOperation = 'lighter';
    }
}


// =========================================================================
// 3. CONTROLLER (コントローラー): アプリ全体の司令塔。イベント受付や処理フローを担当
// =========================================================================
class ShinkyoController {
    constructor(model, view) {
        this.model = model;
        this.view = view;
        this.animationId = null; // アニメーションのループID
    }

    /**
     * アプリ起動時の初期処理
     */
    init() {
        this.view.resizeCanvas();
        window.addEventListener('resize', () => this.view.resizeCanvas());
        this.view.renderHistory(this.model.getLogs());
    }

    /**
     * タブが切り替えられたとき
     */
    handleTabClick(tabId) {
        if (this.model.currentState === 'healing') return; // アニメーション実行中は操作を無視

        this.view.updateTabUI(tabId);
        
        if (tabId === 'history-tab') {
            this.view.renderHistory(this.model.getLogs());
        }
    }

    /**
     * 「癒して」ボタン or 「ありがとう」ボタンが押されたとき
     */
    handleAction() {
        if (this.model.currentState === 'input') {
            const stressText = this.view.stressInput.value.trim();
            const moodText = this.view.moodInput.value.trim();

            let message = '';

            if (stressText === '' && moodText === '') {
                // 【何も入力がない場合】：線香花火モード
                this.model.isSparkler = true;
                this.model.intensity = 0;
                message = '嫌なことを入力してくださいね。';
            } else {
                // 【入力がある場合】：打ち上げ花火モード
                this.model.isSparkler = false;
                this.model.calculateIntensity(stressText, moodText);
                this.model.saveLog(stressText, moodText);
                message = this.model.getRandomMessage();
            }

            // アプリの状態データを更新し、見た目に適用
            this.model.currentState = 'healing';
            this.view.updateStateUI(this.model.currentState, this.model.isSparkler, message);

            // アニメーションループ起動
            this.startAnimation();

        } else {
            // 【「ありがとう」で初期状態へ戻る場合】
            this.stopAnimation();
            this.model.currentState = 'input';
            this.view.updateStateUI(this.model.currentState);
        }
    }

    /**
     * 履歴クリアボタンが押されたとき
     */
    handleClearHistory() {
        if (confirm('すべての履歴を削除してもよろしいですか？')) {
            this.model.clearLogs();
            this.view.renderHistory([]);
        }
    }

    // --- Canvasアニメーションのループ制御 ---

    startAnimation() {
        if (this.animationId) return; // 二重ループ起動を防ぐ

        this.model.fireworks = [];
        this.model.particles = [];
        this.model.sparkles = [];
        this.model.launchTimer = 0;

        if (!this.model.isSparkler) {
            this.launchSingleFirework();
        }

        this.animationLoop();
    }

    stopAnimation() {
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
        this.view.clearCanvas();
    }

    /**
     * 毎フレーム1回動き続けるメインの描画制御ループです
     */
    animationLoop() {
        this.animationId = requestAnimationFrame(() => this.animationLoop());

        this.view.clearCanvas();
        this.view.setLighterComposite();

        const ctx = this.view.ctx;
        const canvas = this.view.canvas;

        if (this.model.isSparkler) {
            // 線香花火の制御
            this.drawSparkler(ctx, canvas);
        } else {
            // 打ち上げ花火の制御

            // 1. 打ち上げ玉の更新＆描写
            for (let i = this.model.fireworks.length - 1; i >= 0; i--) {
                const fw = this.model.fireworks[i];
                fw.update(i, this.model.fireworks, (x, y, color) => this.createBurstParticles(x, y, color));
                fw.draw(ctx);
            }

            // 2. 破裂後の火花（粒子）の更新＆描写
            for (let i = this.model.particles.length - 1; i >= 0; i--) {
                const p = this.model.particles[i];
                p.update(i, this.model.particles);
                p.draw(ctx);
            }

            // 3. 自動打ち上げ時間カウント
            this.model.launchTimer++;
            const threshold = Math.max(30, 100 - this.model.intensity * 7); 
            if (this.model.launchTimer >= threshold) {
                this.launchSingleFirework();
                this.model.launchTimer = 0;
            }
        }
    }

    /**
     * 打ち上げ玉を1つ生成
     */
    launchSingleFirework() {
        const canvas = this.view.canvas;
        const sx = canvas.width / 2 + random(-80, 80);
        const sy = canvas.height;
        const tx = random(canvas.width * 0.15, canvas.width * 0.85);
        const ty = random(canvas.height * 0.15, canvas.height * 0.45);
        const color = this.model.pastelColors[Math.floor(random(0, this.model.pastelColors.length))];
        
        this.model.fireworks.push(new Firework(sx, sy, tx, ty, color));
    }

    /**
     * 破裂後のパステル火花（粒子）を生成
     */
    createBurstParticles(x, y, color) {
        const count = 50 + this.model.intensity * 8; 
        for (let i = 0; i < count; i++) {
            this.model.particles.push(new Particle(x, y, color));
        }
    }

    /**
     * 線香花火を美しく描写（持ち手＋火の玉＋パチパチの火花）
     */
    drawSparkler(ctx, canvas) {
        // 線香花火の基準位置（中央のやや下）
        const cx = canvas.width / 2;
        const cy = canvas.height * 0.65;

        // 1. 持ち手（こより）を描画（火花の奥に見えるよう最初に描画）
        this.drawSparklerStick(ctx, cx, cy);

        // 2. 中心（オレンジの火の玉）
        ctx.beginPath();
        ctx.arc(cx, cy, 6 + Math.sin(Date.now() / 80) * 1.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(247, 127, 0, 0.9)'; // 火の玉を少し明るくクッキリ化
        ctx.fill();

        // 3. パチパチする火花を生成
        if (Math.random() < 0.4) {
            for (let i = 0; i < 3; i++) {
                this.model.sparkles.push(new Sparkle(cx, cy));
            }
        }

        // 4. 火花の更新・描写
        for (let i = this.model.sparkles.length - 1; i >= 0; i--) {
            const sp = this.model.sparkles[i];
            sp.update(i, this.model.sparkles);
            if (this.model.sparkles[i]) {
                this.model.sparkles[i].draw(ctx);
            }
        }
    }

    /**
     * ★ 線香花火の「持ち手（ねじり和紙のこより）」を描くメソッド
     */
    drawSparklerStick(ctx, cx, cy) {
        ctx.save();
        
        // 持ち手の長さと、少し斜め上に伸びる角度
        const stickLength = 180;
        const angle = -Math.PI / 2.3; // 少しだけ右斜め上へ
        const tx = cx + Math.cos(angle) * stickLength;
        const ty = cy + Math.sin(angle) * stickLength;
        
        // 焦げた火元近くから、上に向かうにつれてカラフルなパステルグラデーションになるよう指定
        const grad = ctx.createLinearGradient(cx, cy, tx, ty);
        grad.addColorStop(0, '#4A3325');   // 火元近辺（焦げ茶色）
        grad.addColorStop(0.12, '#A0522D'); // 焦げ（茶色）
        grad.addColorStop(0.25, '#FFB7B2'); // パステルピンク
        grad.addColorStop(0.5, '#B5EAD7');  // パステルミント
        grad.addColorStop(0.75, '#FFC6FF'); // パステルパープル
        grad.addColorStop(1.0, '#E2F0CB');  // 先端（パステルイエロー・グリーン）

        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(tx, ty);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 4; // こよりの太さ
        ctx.lineCap = 'round';
        ctx.stroke();
        
        ctx.restore();
    }
}


// =========================================================================
// 4. ENTITIES (エンティティ): 花火を構成する物理データオブジェクト（クラス）
// =========================================================================

/**
         * 打ち上げ玉オブジェクト
         */
class Firework {
    constructor(sx, sy, tx, ty, color) {
        this.x = sx;
        this.y = sy;
        this.sx = sx;
        this.sy = sy;
        this.tx = tx;
        this.ty = ty;
        this.distanceToTarget = calculateDistance(sx, sy, tx, ty);
        this.distanceTraveled = 0;
        this.coordinates = [];
        this.coordinateCount = 25; // 飛行機雲（トレイル）の長さ
        while (this.coordinateCount--) {
            this.coordinates.push([this.x, this.y]);
        }
        this.angle = Math.atan2(ty - sy, tx - sx);
        this.speed = 1.0; 
        this.acceleration = 1.018;  
        this.color = color;
    }

    update(index, parentArray, onArriveCallback) {
        this.coordinates.pop();
        this.coordinates.unshift([this.x, this.y]);
        this.speed *= this.acceleration;
        let vx = Math.cos(this.angle) * this.speed;
        let vy = Math.sin(this.angle) * this.speed;
        this.distanceTraveled = calculateDistance(this.sx, this.sy, this.x + vx, this.y + vy);

        if (this.distanceTraveled >= this.distanceToTarget) {
            onArriveCallback(this.tx, this.ty, this.color); 
            parentArray.splice(index, 1); 
        } else {
            this.x += vx;
            this.y += vy;
        }
    }

    draw(ctx) {
        // 上昇時の飛行機雲
        for (let i = 0; i < this.coordinates.length - 1; i++) {
            ctx.beginPath();
            ctx.moveTo(this.coordinates[i][0], this.coordinates[i][1]);
            ctx.lineTo(this.coordinates[i+1][0], this.coordinates[i+1][1]);
            
            let progress = i / this.coordinates.length;
            let alpha = (1 - progress) * 0.35; 
            let width = (1 - progress) * 4.0 + 0.5; 

            ctx.strokeStyle = `rgba(${hexToRgb(this.color)}, ${alpha})`;
            ctx.lineWidth = width;
            ctx.stroke();
        }
    }
}

/**
 * 爆発火花（散る小さな粒子）
 */
class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.coordinates = [];
        this.coordinateCount = 8; 
        while (this.coordinateCount--) {
            this.coordinates.push([this.x, this.y]);
        }
        this.angle = random(0, Math.PI * 2);
        this.speed = random(0.5, 3.5); 
        this.friction = 0.96;         
        this.gravity = 0.05;          
        this.alpha = 1;               
        this.decay = random(0.008, 0.015); 
        this.color = color;
    }

    update(index, parentArray) {
        this.coordinates.pop();
        this.coordinates.unshift([this.x, this.y]);
        this.speed *= this.friction;
        this.x += Math.cos(this.angle) * this.speed;
        this.y += Math.sin(this.angle) * this.speed + this.gravity;
        this.alpha -= this.decay;

        if (this.alpha <= 0) {
            parentArray.splice(index, 1);
        }
    }

    draw(ctx) {
        for (let i = 0; i < this.coordinates.length - 1; i++) {
            ctx.beginPath();
            ctx.moveTo(this.coordinates[i][0], this.coordinates[i][1]);
            ctx.lineTo(this.coordinates[i+1][0], this.coordinates[i+1][1]);
            
            let progress = i / this.coordinates.length;
            let alpha = (1 - progress) * this.alpha;

            ctx.strokeStyle = `rgba(${hexToRgb(this.color)}, ${alpha})`;
            ctx.lineWidth = (1 - progress) * 2.0 + 0.5;
            ctx.stroke();
        }
    }
}

/**
 * 線香花火用のパチパチ粒子
 */
class Sparkle {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.angle = random(0, Math.PI * 2);
        this.speed = random(0.5, 2.0); 
        this.friction = 0.94;
        this.gravity = 0.08;
        this.alpha = 1;
        this.decay = random(0.015, 0.03);
        this.color = ['#FFD166', '#F77F00', '#FCBF49', '#EAE2B7'][Math.floor(Math.random() * 4)];
        this.coordinates = [];
        this.coordinateCount = 3;
        while(this.coordinateCount--) {
            this.coordinates.push([this.x, this.y]);
        }
    }

    update(index, parentArray) {
        this.coordinates.pop();
        this.coordinates.unshift([this.x, this.y]);
        this.speed *= this.friction;
        this.x += Math.cos(this.angle) * this.speed;
        this.y += Math.sin(this.angle) * this.speed + this.gravity;
        this.alpha -= this.decay;

        if (this.alpha <= 0) {
            parentArray.splice(index, 1);
        }
    }

    draw(ctx) {
        ctx.beginPath();
        ctx.moveTo(this.coordinates[this.coordinates.length - 1][0], this.coordinates[this.coordinates.length - 1][1]);
        ctx.lineTo(this.x, this.y);
        ctx.strokeStyle = `rgba(${hexToRgb(this.color)}, ${this.alpha})`;
        ctx.lineWidth = random(1, 2);
        ctx.stroke();
    }
}


// =========================================================================
// 5. UTILS / GLOBAL BRIDGE (ユーティリティと仲介役)
// =========================================================================

// --- 共通ヘルパー関数群 ---
function random(min, max) { return Math.random() * (max - min) + min; }
function calculateDistance(x1, y1, x2, y2) { return Math.sqrt(Math.pow(x1 - x2, 2) + Math.pow(y1 - y2, 2)); }

// ヘックスカラー(#FFFFFF)を「R, G, B」形式の文字列に変換
function hexToRgb(hex) {
    let shorthandRegex = /^#?([a-f\d])([a-f\d])([a-f\d])$/i;
    hex = hex.replace(shorthandRegex, (m, r, g, b) => r + r + g + g + b + b);
    let result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}` : '255, 255, 255';
}

// --- HTML上のonclick属性等からの架け橋（グローバル定義） ---
let appController;

// ページ読み込み完了時にMVCをスタート
window.addEventListener('DOMContentLoaded', () => {
    const model = new ShinkyoModel();
    const view = new ShinkyoView();
    appController = new ShinkyoController(model, view);
    appController.init();
});

// HTML側のonclickから安全にコントローラーを呼び出すためのブリッジ関数
function switchTab(tabId) { appController.handleTabClick(tabId); }
function handleAction() { appController.handleAction(); }
function clearHistory() { appController.handleClearHistory(); }