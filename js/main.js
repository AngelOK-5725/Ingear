// --- Гамбургер-меню ---
const hamburger = document.getElementById('hamburgerBtn');
const navMenu = document.getElementById('navMenu');
const navOverlay = document.getElementById('navOverlay');

function toggleMenu() {
    hamburger.classList.toggle('active');
    navMenu.classList.toggle('active');
    navOverlay.classList.toggle('active');
    document.body.style.overflow = navMenu.classList.contains('active') ? 'hidden' : '';
}

function closeMenu() {
    hamburger.classList.remove('active');
    navMenu.classList.remove('active');
    navOverlay.classList.remove('active');
    document.body.style.overflow = '';
}

hamburger.addEventListener('click', toggleMenu);
navOverlay.addEventListener('click', closeMenu);

// Закрывать меню при клике на ссылку
document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', closeMenu);
});

// Закрывать по Escape
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && navMenu.classList.contains('active')) {
        closeMenu();
    }
});

// --- Меню: волна под активным пунктом (codepen.io/kevinleedrum/pen/gOjqzOe) ---
const navLinksBox = document.querySelector('.nav-links');
const squigglePath = document.querySelector('.nav-squiggle path');
const navLinks = navLinksBox ? navLinksBox.querySelectorAll('.nav-link') : [];
let activeNavIndex = 0;

function moveSquiggle(index) {
    if (!squigglePath || !navLinksBox || !navLinks[index]) return;
    const box = navLinksBox.getBoundingClientRect();
    const link = navLinks[index].getBoundingClientRect();
    const length = squigglePath.getTotalLength();
    const start = length * ((link.left - box.left) / box.width);
    const end = length * ((link.right - box.left) / box.width);
    squigglePath.style.setProperty('--factor', Math.max(1, Math.abs(index - activeNavIndex)));
    activeNavIndex = index;
    squigglePath.setAttribute('stroke-dasharray', `${end - start}, ${length}`);
    squigglePath.setAttribute('stroke-dashoffset', String(-start));
}

navLinks.forEach(function (link, i) {
    link.addEventListener('click', function () {
        navLinks.forEach(function (l) { l.classList.remove('active'); });
        link.classList.add('active');
        moveSquiggle(i);
    });
});

if (navLinks.length) moveSquiggle(0);
window.addEventListener('resize', function () { moveSquiggle(activeNavIndex); });

// --- Скролл к форме ---
function scrollToForm() {
    document.getElementById("form").scrollIntoView({ behavior: "smooth" });
}

document.getElementById("contactForm").addEventListener("submit", function(e) {
    e.preventDefault();
    document.getElementById("formMessage").innerText = 
        "Спасибо! Мы свяжемся с вами в ближайшее время.";
});

// --- X-ray: круг следует за курсором (по мотивам codepen.io/jamestodd/pen/JjbxJqy) ---
const xrayStage = document.querySelector('.xray-stage');
const xrayCircle = document.getElementById('xrayCircle');
if (xrayStage && xrayCircle) {
    const moveCircle = function (clientX, clientY) {
        const rect = xrayStage.getBoundingClientRect();
        const x = clientX - rect.left;
        const y = clientY - rect.top;
        xrayCircle.style.left = x + 'px';
        xrayCircle.style.top = y + 'px';
        // обводка показывается только внутри кружка
        xrayStage.style.setProperty('--xray-x', x + 'px');
        xrayStage.style.setProperty('--xray-y', y + 'px');
    };
    xrayStage.addEventListener('pointermove', function (e) {
        moveCircle(e.clientX, e.clientY);
    });
}

// --- Преимущества: клик раскрывает одну карточку, другую закрывает ---
const advCards = document.querySelectorAll('.adv-card');
advCards.forEach(function (card) {
    card.addEventListener('click', function () {
        advCards.forEach(function (other) {
            if (other !== card) other.classList.remove('is-open');
        });
        card.classList.toggle('is-open');
    });
    card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            card.click();
        }
    });
});

// --- Галерея работ: раскрытие карточек при скролле (CardSpreadPosition.js) ---
// https://codepen.io/wakana-k/pen/QWPraav
if (typeof cardSpreadPosition !== 'undefined' && document.querySelector('.work-card')) {
    cardSpreadPosition.run({
        element: '.work-card',
        rangeAngle: 20,
        rangeX: 15,
        rangeY: 10,
        randomOrder: true
    });
}
