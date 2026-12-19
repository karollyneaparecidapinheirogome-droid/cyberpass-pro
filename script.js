const passwordInput = document.getElementById('passwordInput');
const lengthSlider = document.getElementById('lengthSlider');
const lengthValue = document.getElementById('lengthValue');
const sliderLabel = document.getElementById('sliderLabel');
const includeUpper = document.getElementById('includeUpper');
const includeLower = document.getElementById('includeLower');
const includeNumbers = document.getElementById('includeNumbers');
const includeSymbols = document.getElementById('includeSymbols');
const randomOptions = document.getElementById('randomOptions');
const generateBtn = document.getElementById('generateBtn');
const copyBtn = document.getElementById('copyBtn');
const strengthText = document.getElementById('strengthText');
const strengthBar = document.getElementById('strengthBar');
const entropyValue = document.getElementById('entropyValue');
const crackTime = document.getElementById('crackTime');
const feedbackList = document.getElementById('feedbackList');
const breachStatus = document.getElementById('breachStatus');
const modeRandomBtn = document.getElementById('modeRandomBtn');
const modePassphraseBtn = document.getElementById('modePassphraseBtn');

let currentMode = 'random';
let breachTimer = null;

const CHARSETS = {
    upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    lower: 'abcdefghijklmnopqrstuvwxyz',
    numbers: '0123456789',
    symbols: '!@#$%^&*()_+-=[]{}|;:,.<>?'
};

const WORDS = [
    'Tigre', 'Nuvem', 'Foguete', 'Oceano', 'Vulcao', 'Relampago', 'Cristal', 'Escudo',
    'Falcao', 'Galaxia', 'Horizonte', 'Trovao', 'Esmeralda', 'Cometa', 'Pantera', 'Sombra',
    'Ciclone', 'Tempestade', 'Abismo', 'Satelite', 'Quasar', 'Dragao', 'Cobalto', 'Titaneo',
    'Aurora', 'Sentinel', 'Vortex', 'Prisma', 'Enigma', 'Infinito', 'Nebulosa', 'Estrela'
];

modeRandomBtn.addEventListener('click', () => {
    currentMode = 'random';
    modeRandomBtn.classList.add('active');
    modePassphraseBtn.classList.remove('active');
    randomOptions.style.display = 'grid';
    sliderLabel.textContent = 'Tamanho da Senha:';
    lengthSlider.min = 6; lengthSlider.max = 64; lengthSlider.value = 16;
    lengthValue.textContent = 16;
    generatePassword();
});

modePassphraseBtn.addEventListener('click', () => {
    currentMode = 'passphrase';
    modePassphraseBtn.classList.add('active');
    modeRandomBtn.classList.remove('active');
    randomOptions.style.display = 'none';
    sliderLabel.textContent = 'Quantidade de Palavras:';
    lengthSlider.min = 3; lengthSlider.max = 8; lengthSlider.value = 4;
    lengthValue.textContent = 4;
    generatePassword();
});

lengthSlider.addEventListener('input', () => {
    lengthValue.textContent = lengthSlider.value;
});

function getSecureRandomInt(max) {
    const array = new Uint32Array(1);
    window.crypto.getRandomValues(array);
    return array[0] % max;
}

function generatePassword() {
    let password = '';
    const count = parseInt(lengthSlider.value);

    if (currentMode === 'random') {
        let pool = '';
        if (includeUpper.checked) pool += CHARSETS.upper;
        if (includeLower.checked) pool += CHARSETS.lower;
        if (includeNumbers.checked) pool += CHARSETS.numbers;
        if (includeSymbols.checked) pool += CHARSETS.symbols;

        if (!pool) return alert('Selecione pelo menos um tipo de caractere!');

        for (let i = 0; i < count; i++) {
            password += pool[getSecureRandomInt(pool.length)];
        }
    } else {
        const chosen = [];
        for (let i = 0; i < count; i++) {
            chosen.push(WORDS[getSecureRandomInt(WORDS.length)]);
        }
        password = chosen.join('-') + '-' + (getSecureRandomInt(90) + 10);
    }

    passwordInput.value = password;
    analyzePassword(password);
}

function analyzePassword(pwd) {
    feedbackList.innerHTML = '';
    if (!pwd) { clearTimeout(breachTimer);
        strengthText.textContent = 'Aguardando senha...';
        strengthBar.style.width = '0%';
        entropyValue.textContent = '0 bits';
        crackTime.textContent = '-';
        breachStatus.className = 'breach-box';
        breachStatus.textContent = '🔍 Aguardando análise de vazamentos...';
        return;
    }

    let poolSize = 0;
    if (/[A-Z]/.test(pwd)) poolSize += 26;
    if (/[a-z]/.test(pwd)) poolSize += 26;
    if (/[0-9]/.test(pwd)) poolSize += 10;
    if (/[^A-Za-z0-9]/.test(pwd)) poolSize += 32;

    let entropy = Math.round(pwd.length * Math.log2(poolSize || 1));
    const warnings = [];

    if (pwd.length < 8) warnings.push('⚠️ Curta demais (use 12+ caracteres).');
    if (/(.)\1{2,}/.test(pwd)) {
        entropy -= 15;
        warnings.push('⚠️ Evite repetir o mesmo caractere várias vezes.');
    }
    if (/1234|abcd|qwerty|senha|admin|2026/i.test(pwd)) {
        entropy -= 25;
        warnings.push('⚠️ Sequência ou palavra comum detectada.');
    }

    entropy = Math.max(0, entropy);
    entropyValue.textContent = `${entropy} bits`;
    crackTime.textContent = estimateCrackTime(entropy);

    let level = 'Muito Fraca', color = '#ef4444', width = '20%';
    if (entropy >= 100) { level = 'Inquebrável'; color = '#00f0ff'; width = '100%'; }
    else if (entropy >= 75) { level = 'Muito Forte'; color = '#10b981'; width = '80%'; }
    else if (entropy >= 50) { level = 'Forte'; color = '#84cc16'; width = '60%'; }
    else if (entropy >= 30) { level = 'Média'; color = '#f59e0b'; width = '40%'; }

    strengthText.textContent = level;
    strengthText.style.color = color;
    strengthBar.style.width = width;
    strengthBar.style.backgroundColor = color;

    warnings.forEach(w => {
        const li = document.createElement('li');
        li.textContent = w;
        feedbackList.appendChild(li);
    });

    clearTimeout(breachTimer);
    breachStatus.className = 'breach-box';
    breachStatus.textContent = '⏳ Verificando vazamentos na internet...';
    breachTimer = setTimeout(() => checkPwnedPassword(pwd), 500);
}

async function checkPwnedPassword(pwd) {
    try {
        const msgBuffer = new TextEncoder().encode(pwd);
        const hashBuffer = await crypto.subtle.digest('SHA-1', msgBuffer);
        const hashHex = Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
        
        const prefix = hashHex.slice(0, 5);
        const suffix = hashHex.slice(5);

        const url = ['https://api', 'pwnedpasswords', 'com/range/' + prefix].join('.');
        const response = await fetch(url);
        const text = await response.text();
        
        const match = text.split('\n').find(line => line.startsWith(suffix));
        if (match) {
            const count = parseInt(match.split(':')[1]).toLocaleString('pt-BR');
            breachStatus.className = 'breach-box breach-danger';
            breachStatus.textContent = `🚨 PERIGO: Senha exposta em ${count} vazamentos reais!`;
        } else {
            breachStatus.className = 'breach-box breach-safe';
            breachStatus.textContent = '✅ Limpa: Nenhuma exposição encontrada em vazamentos conhecidos.';
        }
    } catch (e) {
        breachStatus.className = 'breach-box';
        breachStatus.textContent = '⚠️ Offline: Não foi possível consultar a base de vazamentos.';
    }
}

function estimateCrackTime(bits) {
    const combinations = Math.pow(2, bits);
    const seconds = combinations / 1e11;
    if (seconds < 1) return 'Instantâneo';
    if (seconds < 60) return `${Math.round(seconds)} segundos`;
    if (seconds < 3600) return `${Math.round(seconds / 60)} minutos`;
    if (seconds < 86400) return `${Math.round(seconds / 3600)} horas`;
    if (seconds < 31536000) return `${Math.round(seconds / 86400)} dias`;
    const years = seconds / 31536000;
    if (years > 1e9) return 'Bilhões de anos';
    if (years > 1e6) return 'Milhões de anos';
    if (years > 1000) return `${Math.round(years / 1000)} mil anos`;
    return `${Math.round(years)} anos`;
}

generateBtn.addEventListener('click', generatePassword);
passwordInput.addEventListener('input', () => analyzePassword(passwordInput.value));

copyBtn.addEventListener('click', () => {
    if (!passwordInput.value) return;
    navigator.clipboard.writeText(passwordInput.value);
    copyBtn.textContent = 'Copiado!';
    setTimeout(() => copyBtn.textContent = 'Copiar', 1500);
});

generatePassword();

