const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// UI Elements
const scoreEl = document.getElementById('score');
const levelEl = document.getElementById('level');
const ammoEl = document.getElementById('ammo');
const abilityEl = document.getElementById('ability-display');
const healthFill = document.getElementById('health-fill');

// Auth UI
const loginBtn = document.getElementById('login-btn');
const logoutBtn = document.getElementById('logout-btn');
const userProfile = document.getElementById('user-profile');
const userNameEl = document.getElementById('user-name');
const highScoreDisplay = document.getElementById('high-score-display');

// Firebase Vars
// Import the functions you need from the SDKs you need


// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
    apiKey: "AIzaSyCmvyTuTV5YLgMwn9c6kIQW3OxsgN9VFlU",
    authDomain: "game-58be1.firebaseapp.com",
    projectId: "game-58be1",
    storageBucket: "game-58be1.firebasestorage.app",
    messagingSenderId: "599969628560",
    appId: "1:599969628560:web:10464357b7be2ca8467315",
    measurementId: "G-KTD5SGY51J"
};

// Initialize Firebase


// Initialize Firebase (Waiting for modules to load)
let auth, db, provider;
let currentUser = null;

// Wait for modules to load from index.html
setTimeout(() => {
    if (window.firebaseModules) {
        const { initializeApp, getAuth, signInWithPopup, GoogleAuthProvider, signOut, onAuthStateChanged, getFirestore, doc, getDoc, setDoc } = window.firebaseModules;

        try {
            const app = initializeApp(firebaseConfig);
            auth = getAuth(app);
            db = getFirestore(app);
            provider = new GoogleAuthProvider();

            // Auth Listeners
            loginBtn.addEventListener('click', (e) => {
                e.stopPropagation(); // Stop click from firing game weapons

                // Check if user has replaced keys
                if (firebaseConfig.apiKey === "YOUR_API_KEY") {
                    alert("Action Required: You must replace 'YOUR_API_KEY' in game.js with your actual Firebase config to use Google Login.");
                    return;
                }

                signInWithPopup(auth, provider)
                    .catch(err => {
                        console.error(err);
                        alert("Login Failed: " + err.message);
                    });
            });

            logoutBtn.addEventListener('click', () => {
                signOut(auth);
            });

            onAuthStateChanged(auth, async (user) => {
                currentUser = user;
                if (user) {
                    loginBtn.style.display = 'none';
                    userProfile.style.display = 'flex';
                    userNameEl.innerText = user.displayName;

                    // Load High Score
                    await loadUserData(user.uid);
                } else {
                    loginBtn.style.display = 'inline-block';
                    userProfile.style.display = 'none';
                    state.highScore = 0;
                    state.maxLevel = 1;
                }
            });

        } catch (e) {
            console.log("Firebase not configured correctly yet.");
        }
    }
}, 1000);

async function loadUserData(uid) {
    const { doc, getDoc } = window.firebaseModules;
    try {
        const docRef = doc(db, "users", uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
            const data = docSnap.data();
            state.highScore = data.highScore || 0;
            state.maxSavedLevel = data.maxLevel || 1;
            highScoreDisplay.innerText = ` | Best: ${state.highScore}`;
        }
    } catch (e) { console.error("Error loading data:", e); }
}

async function saveUserData() {
    if (!currentUser || !db) return;
    const { doc, setDoc } = window.firebaseModules;

    try {
        if (state.score > state.highScore) {
            state.highScore = state.score;
            state.maxSavedLevel = Math.max(state.maxSavedLevel, state.level);

            // Optimistic Update: Show new score immediately
            highScoreDisplay.innerText = ` | Best: ${state.highScore}`;

            await setDoc(doc(db, "users", currentUser.uid), {
                highScore: state.highScore,
                maxLevel: state.maxSavedLevel,
                lastLogin: new Date()
            });
        }
    } catch (e) {
        console.error("Error saving data:", e);
        if (e.code === 'permission-denied') {
            alert("Cloud Save Failed: Permission Denied. Check your Firestore Rules.");
        }
    }
}


// Game State
const state = {
    keys: {},
    mouse: { x: 0, y: 0, down: false },
    projectiles: [],
    enemies: [],
    particles: [],
    score: 0,
    kills: 0,
    level: 1,
    health: 100,
    gameOver: false,
    lastShotTime: 0,
    enemySpawnRatio: 1000, // ms
    ammo: 15,
    maxAmmo: 15,
    activeAbility: { type: null, endTime: 0 },
    // Persisted data
    highScore: 0,
    maxSavedLevel: 1
};

// Resize handling
function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

// Input handling
window.addEventListener('keydown', e => {
    state.keys[e.code] = true;
    if (e.code === 'KeyR') reload();
});
window.addEventListener('keyup', e => state.keys[e.code] = false);
window.addEventListener('mousemove', e => {
    state.mouse.x = e.clientX;
    state.mouse.y = e.clientY;
});
window.addEventListener('mousedown', () => state.mouse.down = true);
window.addEventListener('mouseup', () => state.mouse.down = false);

// Projectile Class
class Projectile {
    constructor(x, y, velocity) {
        this.x = x;
        this.y = y;
        this.velocity = velocity;
        this.radius = 5;
        this.color = '#f1c40f';
        this.speed = 10;
    }

    update() {
        this.x += this.velocity.x * this.speed;
        this.y += this.velocity.y * this.speed;
    }

    draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.fill();
    }
}

// Enemy Class
class Enemy {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.radius = 15;
        this.color = '#e74c3c';
        // Speed increases slightly with level
        this.baseSpeed = 2;
        this.speed = this.baseSpeed + (state.level * 0.2);
        this.velocity = { x: 0, y: 0 };
    }

    update() {
        // Move towards player
        const angle = Math.atan2(player.y - this.y, player.x - this.x);
        this.velocity = {
            x: Math.cos(angle),
            y: Math.sin(angle)
        };

        // Ability: Frozen Time
        let speedMultiplier = 1;
        if (state.activeAbility.type === 'slow' && Date.now() < state.activeAbility.endTime) {
            speedMultiplier = 0.5;
        }

        this.x += this.velocity.x * this.speed * speedMultiplier;
        this.y += this.velocity.y * this.speed * speedMultiplier;
    }

    draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        // Visual indicator for slow? (Optional, maybe color shift)
        if (state.activeAbility.type === 'slow' && Date.now() < state.activeAbility.endTime) {
            ctx.fillStyle = '#3498db'; // Ice blue
        } else {
            ctx.fillStyle = this.color;
        }
        ctx.fill();
    }
}

// Particle Class for explosions
class Particle {
    constructor(x, y, radius, color, velocity) {
        this.x = x;
        this.y = y;
        this.radius = radius;
        this.color = color;
        this.velocity = velocity;
        this.alpha = 1;
    }

    update() {
        this.velocity.x *= 0.98; // Friction
        this.velocity.y *= 0.98;
        this.x += this.velocity.x;
        this.y += this.velocity.y;
        this.alpha -= 0.02;
    }

    draw() {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.fill();
        ctx.restore();
    }
}


// Player Class
class Player {
    constructor() {
        this.x = 100;
        this.y = canvas.height / 2;
        this.radius = 20;
        this.speed = 5;
        this.color = '#3498db';
    }

    update() {
        if (state.keys['KeyW'] || state.keys['ArrowUp']) this.y -= this.speed;
        if (state.keys['KeyS'] || state.keys['ArrowDown']) this.y += this.speed;
        if (state.keys['KeyA'] || state.keys['ArrowLeft']) this.x -= this.speed;
        if (state.keys['KeyD'] || state.keys['ArrowRight']) this.x += this.speed;

        // Keep player in bounds
        this.x = Math.max(this.radius, Math.min(canvas.width - this.radius, this.x));
        this.y = Math.max(this.radius, Math.min(canvas.height - this.radius, this.y));

        // Shooting
        if (state.mouse.down) {
            const now = Date.now();

            // Ability: Rapid Fire
            let fireDelay = 150;
            if (state.activeAbility.type === 'rapid' && now < state.activeAbility.endTime) {
                fireDelay = 50;
            }

            if (now - state.lastShotTime > fireDelay && state.ammo > 0) { // Fire rate + Ammo
                this.shoot();
                state.lastShotTime = now;
            }
        }
    }

    shoot() {
        // Ability: Double Shot (Dual Machine Guns)
        if (state.activeAbility.type === 'double' && Date.now() < state.activeAbility.endTime) {
            const angle = Math.atan2(state.mouse.y - this.y, state.mouse.x - this.x);

            // Calculate perpendicular offset for two parallel guns
            // Offset distance from center
            const offsetDist = 10;

            // Perpendicular vector (-y, x)
            const px = Math.cos(angle + Math.PI / 2) * offsetDist;
            const py = Math.sin(angle + Math.PI / 2) * offsetDist;

            const velocity = {
                x: Math.cos(angle),
                y: Math.sin(angle)
            };

            // Left Gun
            state.projectiles.push(new Projectile(this.x + px, this.y + py, velocity));

            // Right Gun
            state.projectiles.push(new Projectile(this.x - px, this.y - py, velocity));

        } else {
            // Normal Shot
            const angle = Math.atan2(state.mouse.y - this.y, state.mouse.x - this.x);
            const velocity = {
                x: Math.cos(angle),
                y: Math.sin(angle)
            };
            state.projectiles.push(new Projectile(this.x, this.y, velocity));
        }

        state.ammo--;
        updateUI();
    }

    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);

        // Rotate towards mouse
        const angle = Math.atan2(state.mouse.y - this.y, state.mouse.x - this.x);
        ctx.rotate(angle);

        // Body
        // Visual indicator for ability
        if (state.activeAbility.type === 'rapid' && Date.now() < state.activeAbility.endTime) ctx.fillStyle = '#e67e22';
        else if (state.activeAbility.type === 'double' && Date.now() < state.activeAbility.endTime) ctx.fillStyle = '#9b59b6';
        else ctx.fillStyle = this.color;

        ctx.beginPath();
        ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
        ctx.fill();

        // Guns
        ctx.fillStyle = '#95a5a6';

        if (state.activeAbility.type === 'double' && Date.now() < state.activeAbility.endTime) {
            // Draw two separate guns
            ctx.fillRect(0, -15, 30, 8); // Top gun
            ctx.fillRect(0, 7, 30, 8);  // Bottom gun
        } else {
            // Single gun
            ctx.fillRect(0, -5, 30, 10);
        }

        ctx.restore();
    }
}

const player = new Player();


function reload() {
    state.ammo = state.maxAmmo;
    updateUI();
}

function spawnEnemy() {
    // Spawn from expanding rectangular area on the right
    const baseX = canvas.width * 0.9;
    const centerY = canvas.height * 0.5;

    const expansionStep = Math.floor((state.level - 1) / 4);
    const regionWidth = 100 + (expansionStep * 50);
    const regionHeight = 150 + (expansionStep * 50);

    // Random position within rectangle
    // X: anywhere in [baseX - w/2, baseX + w/2]
    // Y: anywhere in [centerY - h/2, centerY + h/2]

    const halfW = regionWidth / 2;
    const halfH = regionHeight / 2;

    let x = baseX - halfW + Math.random() * regionWidth;
    let y = centerY - halfH + Math.random() * regionHeight;

    // Ensure within canvas bounds
    x = Math.max(15, Math.min(canvas.width - 15, x));
    y = Math.max(15, Math.min(canvas.height - 15, y));

    state.enemies.push(new Enemy(x, y));

    if (!state.gameOver) {
        let nextSpawnTime = Math.max(200, 1000 - (state.level * 50));
        state.spawnTimeout = setTimeout(spawnEnemy, nextSpawnTime);
    }
}

// Start spawing
spawnEnemy();

function activateRandomAbility() {
    // Weighted change? Or just simple random?
    // Let's add 'heal' to the pool
    const types = ['slow', 'rapid', 'double', 'heal'];
    const type = types[Math.floor(Math.random() * types.length)];
    const duration = 5000; // 5 seconds

    // Instant effect for heal
    if (type === 'heal') {
        state.health = Math.min(100, state.health + 30); // Heal 30
        updateUI();
        // Set a short "ability" duration just for UI display, or handle separately
        state.activeAbility = { type: 'heal', endTime: Date.now() + 2000 };
    } else {
        state.activeAbility = { type: type, endTime: Date.now() + duration };
    }

    let name = "";
    if (type === 'slow') name = "FROZEN TIME!";
    if (type === 'rapid') name = "RAPID FIRE!";
    if (type === 'double') name = "DUAL GUNS!";
    if (type === 'heal') {
        name = "HEALTH REPAIR!";
        abilityEl.style.color = "#2ecc71"; // Green for health
        abilityEl.style.textShadow = "0 0 10px #2ecc71";
    } else {
        // Reset color for others
        abilityEl.style.color = "#00ffea";
        abilityEl.style.textShadow = "0 0 10px #00ffea";
    }

    abilityEl.innerText = name;
    abilityEl.style.opacity = 1;

    setTimeout(() => {
        abilityEl.style.opacity = 0;
    }, type === 'heal' ? 2000 : duration);
}

function updateUI() {
    scoreEl.innerText = `Score: ${state.score}`;
    levelEl.innerText = `Level: ${state.level}`;
    ammoEl.innerText = `Ammo: ${state.ammo} / ${state.maxAmmo}`;
    healthFill.style.width = `${state.health}%`;
}


function resetGame() {
    state.score = 0;
    state.kills = 0;
    state.level = 1;
    state.health = 100;
    state.gameOver = false;
    state.projectiles = [];
    state.enemies = [];
    state.particles = [];
    state.lastShotTime = 0;
    state.ammo = 15;
    state.maxAmmo = 15;
    state.activeAbility = { type: null, endTime: 0 };
    abilityEl.style.opacity = 0;

    // Clear any pending spawn to prevent double chains
    clearTimeout(state.spawnTimeout);

    // Reset Entity settings if needed
    player.x = 100;
    player.y = canvas.height / 2;

    updateUI();
    loop();
    spawnEnemy();
}

// Add global listener for restart
window.addEventListener('mousedown', (e) => {
    if (state.gameOver && state.playAgainBtn) {
        const rect = canvas.getBoundingClientRect();
        const clickX = e.clientX - rect.left;
        const clickY = e.clientY - rect.top;

        const btn = state.playAgainBtn;
        if (clickX >= btn.x && clickX <= btn.x + btn.w &&
            clickY >= btn.y && clickY <= btn.y + btn.h) {
            resetGame();
        }
    }
});

window.addEventListener('keydown', (e) => {
    if (state.gameOver && e.code === 'Enter') resetGame();
});


// Main Loop
function loop() {
    if (state.gameOver) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = 'white';
        ctx.font = '50px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('GAME OVER', canvas.width / 2, canvas.height / 2);
        ctx.font = '24px Arial';
        ctx.fillText(`Final Score: ${state.score}`, canvas.width / 2, canvas.height / 2 + 50);

        // Save if logged in
        if (currentUser && state.score >= state.highScore) {
            ctx.fillStyle = '#2ecc71';
            ctx.fillText('New High Score Saved!', canvas.width / 2, canvas.height / 2 + 80);
            saveUserData();
        }

        ctx.fillStyle = '#f1c40f';
        // Draw Button
        const btnW = 200;
        const btnH = 50;
        const btnX = canvas.width / 2 - btnW / 2;
        const btnY = canvas.height / 2 + 100;

        ctx.fillStyle = '#3498db';
        ctx.fillRect(btnX, btnY, btnW, btnH);

        ctx.fillStyle = 'white';
        ctx.font = '24px Arial';
        ctx.fillText('Play Again', canvas.width / 2, btnY + 33);

        // Store button bounds for click handler
        state.playAgainBtn = { x: btnX, y: btnY, w: btnW, h: btnH };

        return; // Stop loop
    }

    requestAnimationFrame(loop);

    // Level Up Logic
    // Level up every 500 points
    const newLevel = Math.floor(state.score / 500) + 1;
    if (newLevel > state.level) {
        state.level = newLevel;
        // Increase max ammo: 15 + (level-1)*10
        // e.g. Lvl 2 = 15 + 10 = 25.
        state.maxAmmo = 15 + (state.level - 1) * 10;
        state.ammo = state.maxAmmo; // Free refill on level up!

        updateUI();
        // Maybe visual effect for level up?
    }

    // Draw Background
    ctx.fillStyle = '#2c3e50'; // Background
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw Grid
    ctx.strokeStyle = '#34495e';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < canvas.width; i += 50) { ctx.moveTo(i, 0); ctx.lineTo(i, canvas.height); }
    for (let i = 0; i < canvas.height; i += 50) { ctx.moveTo(0, i); ctx.lineTo(canvas.width, i); }
    ctx.stroke();

    // Draw Spawn Area Indicator
    // Rectangle Logic
    // Center X is further right: 90% of width
    const baseX = canvas.width * 0.9;
    const centerY = canvas.height * 0.5;

    // Expansion increases size
    const expansionStep = Math.floor((state.level - 1) / 4);

    // Width grows towards the left (player is on left)
    // Base width 100, adds 50 per step
    const regionWidth = 100 + (expansionStep * 50);
    // Height grows vertically
    const regionHeight = 150 + (expansionStep * 50);

    // Top-Left corner of rectangle
    const rectX = baseX - (regionWidth / 2);
    const rectY = centerY - (regionHeight / 2);

    ctx.save();
    ctx.strokeStyle = 'rgba(231, 76, 60, 0.3)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 10]);
    ctx.strokeRect(rectX, rectY, regionWidth, regionHeight);

    // Label
    ctx.fillStyle = 'rgba(231, 76, 60, 0.3)';
    ctx.textAlign = 'center';
    ctx.font = '12px Arial';
    ctx.fillText("DANGER ZONE", baseX, rectY - 10);
    ctx.restore();

    // Update
    player.update();

    // Update Projectiles
    state.projectiles.forEach((p, index) => {
        p.update();
        // Remove off-screen
        if (p.x < 0 || p.x > canvas.width || p.y < 0 || p.y > canvas.height) {
            state.projectiles.splice(index, 1);
        }
    });

    // Update Enemies & Collision
    state.enemies.forEach((enemy, eIndex) => {
        enemy.update();

        // Enemy touches player
        const distToPlayer = Math.hypot(player.x - enemy.x, player.y - enemy.y);
        if (distToPlayer - enemy.radius - player.radius < 1) {
            state.health -= 10;
            updateUI();
            state.enemies.splice(eIndex, 1);
            if (state.health <= 0) state.gameOver = true;
        }

        // Turret collision? (Optional: Enemies shouldn't hurt turret for now)
        // const distToTurret = Math.hypot(turret.x - enemy.x, turret.y - enemy.y);
        // ...

        // Projectile hits enemy
        state.projectiles.forEach((projectile, pIndex) => {
            const dist = Math.hypot(projectile.x - enemy.x, projectile.y - enemy.y);
            if (dist - enemy.radius - projectile.radius < 1) {
                // Hit!
                // Create particles
                for (let i = 0; i < 8; i++) {
                    state.particles.push(new Particle(enemy.x, enemy.y, Math.random() * 3, enemy.color, {
                        x: (Math.random() - 0.5) * 6,
                        y: (Math.random() - 0.5) * 6
                    }));
                }

                state.enemies.splice(eIndex, 1);
                state.projectiles.splice(pIndex, 1);
                state.score += 100;

                // Kills & Ability logic
                state.kills++;
                if (state.kills % 10 === 0) {
                    activateRandomAbility();
                }

                updateUI();
            }
        });
    });

    // Update Particles
    state.particles.forEach((part, index) => {
        part.update();
        if (part.alpha <= 0) state.particles.splice(index, 1);
    });

    // Draw
    state.projectiles.forEach(p => p.draw());
    state.enemies.forEach(e => e.draw());
    state.particles.forEach(p => p.draw());
    player.draw();
}

loop();

