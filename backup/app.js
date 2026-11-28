const $ = id => document.getElementById(id);
let poems = [];
let currentIndex = -1; // Keeps track of which poem is open

async function loadPoems() {
  try {
    const res = await fetch('data/poems.json');
    poems = (await res.json()).poems;
    renderList();
  } catch (err) {
    console.error("Error loading poems:", err);
  }
}

function renderList() {
  $('poem-list').innerHTML = '';
  poems.forEach((p, index) => {
    const a = document.createElement('a');
    a.href = '#' + p.id;
    a.textContent = p.title;
    
    a.addEventListener('click', () => {
       if (window.innerWidth <= 600) {
           document.body.classList.add('reading-mode');
       }
    });

    const li = document.createElement('li');
    li.appendChild(a);
    $('poem-list').appendChild(li);
  });
}

function showPoem(id) {
  id = decodeURIComponent(id);
  currentIndex = poems.findIndex(x => x.id === id);
  if (currentIndex === -1) return showList();

  const p = poems[currentIndex];

  $('poem-title').textContent = p.title;
  $('poem-author').textContent = p.author || '';
  $('poem-body').textContent = p.body;
  
  // Check this part carefully:
  const card = document.querySelector('.poem-card');
  if (p.bg) {
    card.style.backgroundImage = `linear-gradient(rgba(255, 255, 255, 0.7), rgba(255, 255, 255, 0.7)), url('${p.bg}')`;
  } else {
    card.style.backgroundImage = 'none';
  }

  $('prev-btn').disabled = (currentIndex === 0);
  $('next-btn').disabled = (currentIndex === poems.length - 1);

  $('empty-state').hidden = true;
  $('detail-view').hidden = false;
  
  $('detail-view').scrollIntoView({ behavior: 'smooth' });
}

function showList() {
  $('empty-state').hidden = false;
  $('detail-view').hidden = true;
  document.body.classList.remove('reading-mode');
  currentIndex = -1; // Reset index
}

// Button Listeners
$('back-btn').addEventListener('click', () => { location.hash = ''; });

$('next-btn').addEventListener('click', () => {
  if (currentIndex < poems.length - 1) {
    location.hash = poems[currentIndex + 1].id;
  }
});

$('prev-btn').addEventListener('click', () => {
  if (currentIndex > 0) {
    location.hash = poems[currentIndex - 1].id;
  }
});

window.addEventListener('hashchange', () => {
  const id = location.hash.slice(1);
  id ? showPoem(id) : showList();
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

// Initialize
loadPoems().then(() => {
  const id = location.hash.slice(1);
  if (id) showPoem(id);
});