const $ = (id) => document.getElementById(id);
let poems = [];
let currentIndex = -1;
let poemFontSize = 1.28;

async function loadPoems() {
  try {
    const response = await fetch('data/poems.json');
    if (!response.ok) throw new Error(`Poems request failed (${response.status})`);
    const data = await response.json();
    if (!Array.isArray(data.poems)) throw new Error('Expected poems array in poems.json');
    poems = data.poems;
    renderList();
    $('load-error').hidden = true;
    const id = decodeURIComponent(location.hash.slice(1));
    if (id) showPoem(id);
  } catch (error) {
    console.error('Could not load poems:', error);
    $('load-error').hidden = false;
    $('empty-state').hidden = true;
    $('detail-view').hidden = true;
  }
}

function renderList(filter = '') {
  const list = $('poem-list');
  list.innerHTML = '';
  const query = filter.trim().toLocaleLowerCase();
  let visibleCount = 0;
  poems.forEach((poem, index) => {
    const title = String(poem.title ?? '');
    if (query && !title.toLocaleLowerCase().includes(query)) return;
    visibleCount++;
    const link = document.createElement('a');
    link.href = `#${encodeURIComponent(poem.id)}`;
    link.textContent = title;
    link.dataset.poemId = poem.id;
    if (index === currentIndex) {
      link.classList.add('active');
      link.setAttribute('aria-current', 'page');
    }
    link.addEventListener('click', () => {
      if (window.matchMedia('(max-width: 700px)').matches) document.body.classList.add('reading-mode');
    });
    const item = document.createElement('li');
    item.appendChild(link);
    list.appendChild(item);
  });
  $('no-results').hidden = visibleCount !== 0;
}

function showPoem(id) {
  const safeId = String(id);
  currentIndex = poems.findIndex(poem => String(poem.id) === safeId);
  if (currentIndex < 0) return showList();
  const poem = poems[currentIndex];
  
  $('poem-title').textContent = poem.title ?? '';
  $('poem-author').textContent = poem.author ?? '';
  $('poem-body').textContent = poem.body ?? '';
  
  const card = document.querySelector('.poem-card');
  if (poem.bg) {
    const bg = String(poem.bg).replace(/[\\']/g, '\\$&');
    const isDark = document.body.classList.contains('dark-mode');
    const overlayColor = isDark ? 'rgba(15, 23, 42, 0.85)' : 'rgba(255, 253, 250, 0.86)';
    card.style.backgroundImage = `linear-gradient(${overlayColor}, ${overlayColor}), url('${bg}')`;
  } else {
    card.style.backgroundImage = 'none';
  }
  
  $('prev-btn').disabled = currentIndex === 0;
  $('next-btn').disabled = currentIndex === poems.length - 1;
  $('poem-count').textContent = `${currentIndex + 1} / ${poems.length}`;
  
  $('empty-state').hidden = true;
  $('load-error').hidden = true;
  $('detail-view').hidden = false;
  
  document.body.classList.toggle('reading-mode', window.matchMedia('(max-width: 700px)').matches);
  renderList($('poem-search').value);
  $('poem-body').style.fontSize = `${poemFontSize}rem`;
  
  if (!$('projector-mode').hidden) {
    currentStanza = 0; 
    updateProjectorSlide();
  }
}

function showList() {
  $('empty-state').hidden = false;
  $('detail-view').hidden = true;
  $('load-error').hidden = true;
  document.body.classList.remove('reading-mode');
  currentIndex = -1;
  renderList($('poem-search').value);
}

function changePoem(direction) {
  const target = currentIndex + direction;
  if (target >= 0 && target < poems.length) location.hash = encodeURIComponent(poems[target].id);
}

function changeFontSize(delta) {
  poemFontSize = Math.min(2, Math.max(.9, +(poemFontSize + delta).toFixed(2)));
  $('poem-body').style.fontSize = `${poemFontSize}rem`;
}

// --- Standard Navigation ---
$('back-btn').addEventListener('click', () => { location.hash = ''; });
$('next-btn').addEventListener('click', () => changePoem(1));
$('prev-btn').addEventListener('click', () => changePoem(-1));
$('font-down').addEventListener('click', () => changeFontSize(-.1));
$('font-up').addEventListener('click', () => changeFontSize(.1));
$('font-reset').addEventListener('click', () => { poemFontSize = 1.28; $('poem-body').style.fontSize = `${poemFontSize}rem`; });
$('poem-search').addEventListener('input', (event) => renderList(event.target.value));

window.addEventListener('hashchange', () => {
  const id = decodeURIComponent(location.hash.slice(1));
  if (id) showPoem(id); else showList();
});
window.addEventListener('resize', () => {
  if (currentIndex >= 0) document.body.classList.toggle('reading-mode', window.matchMedia('(max-width: 700px)').matches);
});


// --- Projector Mode Logic ---
let autoPlayInterval = null;
let isAutoPlaying = false;
let currentStanza = 0;
let poemStanzas = [];
const LINES_PER_SLIDE = 4; // <--- Change this number to adjust how many lines per slide

function openProjector() {
  if (currentIndex < 0) return alert("እባክዎ መጀመሪያ መዝሙር ይምረጡ። (Please select a poem first)");
  currentStanza = 0;
  updateProjectorSlide();
  $('projector-mode').hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeProjector() {
  $('projector-mode').hidden = true;
  document.body.style.overflow = '';
  stopAutoPlay();
}

function getStanzas(poem) {
  const fullText = poem.body || '';
  
  // Check if the poem contains the chorus marker "አዝ"
  const hasChorus = fullText.includes('አዝ');
  
  if (hasChorus) {
    // 1. Split the poem by the "አዝ" marker. 
    // The regex captures the "አዝ" (and any asterisks around it) so we can keep it.
    const parts = fullText.split(/(\*\*አዝ\*\*|አዝ)/);
    
    const chunks = [];
    let currentChunk = "";
    
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      
      // If the part is the chorus marker
      if (part === 'አዝ' || part === '**አዝ**') {
        // We push the current verse (if it has text) to the list
        if (currentChunk.trim()) {
          chunks.push(currentChunk.trim());
        }
        // We make the "አዝ" its own slide
        chunks.push("**አዝ**");
        currentChunk = "";
      } else {
        // Otherwise, it's a verse, so we add it to the current chunk
        currentChunk += part;
      }
    }
    
    // Push any remaining text at the end
    if (currentChunk.trim()) {
      chunks.push(currentChunk.trim());
    }
    
    return chunks;
  } else {
    // Fallback: If there is no "አዝ", split by chunks of 4 lines
    const lines = fullText.split('\n');
    const chunks = [];
    for (let i = 0; i < lines.length; i += 4) {
      chunks.push(lines.slice(i, i + 4).join('\n'));
    }
    return chunks;
  }
}

function updateProjectorSlide() {
  const p = poems[currentIndex];
  if (!p) return;
  
  poemStanzas = getStanzas(p);

  if (currentStanza >= poemStanzas.length) currentStanza = 0;

  $('proj-title').textContent = p.title;
  $('proj-author').textContent = p.author || '';
  $('proj-body').textContent = poemStanzas[currentStanza] || p.body;
  
  if (poemStanzas.length > 1) {
    $('proj-page').textContent = `ክፍል ${currentStanza + 1} / ${poemStanzas.length}`;
    $('proj-page').style.display = 'block';
  } else {
    $('proj-page').style.display = 'none';
  }
  
  document.querySelector('.projector-body').scrollTop = 0;
}

function changeProjSlide(direction) {
  if (direction === 1) {
    // If there are more stanzas in this poem, go to the next stanza
    if (currentStanza < poemStanzas.length - 1) {
      currentStanza++;
      updateProjectorSlide();
      return;
    }
    // If it's the last stanza, go to the next poem
    const target = currentIndex + 1;
    if (target < poems.length) {
      currentIndex = target;
      currentStanza = 0;
      location.hash = encodeURIComponent(poems[currentIndex].id);
      updateProjectorSlide();
    } else {
      stopAutoPlay(); 
    }
  } else if (direction === -1) {
    // If we are on the first stanza, go back to the previous poem's last stanza
    if (currentStanza > 0) {
      currentStanza--;
      updateProjectorSlide();
      return;
    }
    const target = currentIndex - 1;
    if (target >= 0) {
      currentIndex = target;
      location.hash = encodeURIComponent(poems[currentIndex].id);
      
      const p = poems[currentIndex];
      poemStanzas = getStanzas(p);
      
      currentStanza = poemStanzas.length - 1; 
      updateProjectorSlide();
    }
  }
}

function toggleAutoPlay() {
  if (isAutoPlaying) {
    stopAutoPlay();
  } else {
    isAutoPlaying = true;
    $('auto-play-btn').classList.add('active');
    $('auto-play-btn').textContent = '⏸ Stop';
    
    // Change slide every 20 seconds
    autoPlayInterval = setInterval(() => {
      changeProjSlide(1);
    }, 20000); 
  }
}

function stopAutoPlay() {
  isAutoPlaying = false;
  clearInterval(autoPlayInterval);
  $('auto-play-btn').classList.remove('active');
  $('auto-play-btn').textContent = '▶ Auto';
}

$('slide-btn').addEventListener('click', openProjector);
$('proj-close').addEventListener('click', closeProjector);
$('proj-prev').addEventListener('click', () => { stopAutoPlay(); changeProjSlide(-1); });
$('proj-next').addEventListener('click', () => { stopAutoPlay(); changeProjSlide(1); });
$('auto-play-btn').addEventListener('click', toggleAutoPlay);

document.addEventListener('keydown', (e) => {
  if ($('projector-mode').hidden) return;
  if (e.key === 'ArrowRight' || e.key === ' ') { stopAutoPlay(); changeProjSlide(1); }
  if (e.key === 'ArrowLeft') { stopAutoPlay(); changeProjSlide(-1); }
  if (e.key === 'Escape') closeProjector();
});

// --- Dark Mode Logic ---
const themeToggle = $('theme-toggle');
const currentTheme = localStorage.getItem('theme');

if (currentTheme === 'dark') {
  document.body.classList.add('dark-mode');
  themeToggle.textContent = '☀️';
}

themeToggle.addEventListener('click', () => {
  document.body.classList.toggle('dark-mode');
  if (document.body.classList.contains('dark-mode')) {
    localStorage.setItem('theme', 'dark');
    themeToggle.textContent = '☀️';
  } else {
    localStorage.setItem('theme', 'light');
    themeToggle.textContent = '🌑';
  }
  if (currentIndex >= 0) showPoem(poems[currentIndex].id); 
});

// --- Service Worker ---
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(err => console.warn('Service worker not registered:', err)));
}

loadPoems();