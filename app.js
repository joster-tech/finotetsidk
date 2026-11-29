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
        // Only keep poems that are NOT marked as hidden
    poems = data.poems.filter(p => p.status !== "hidden");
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
    // Replace **አዝ** with just አዝ for the normal view
  $('poem-body').textContent = (poem.body ?? '').replace(/\*\*አዝ\*\*/g, 'አዝ');

  // --- AUDIO LOGIC ---
  const audioPlayer = $('poem-audio');
  const audioContainer = $('audio-container');
  const audioPath = `audio/${poem.id}.mp3`;
  
  audioPlayer.src = audioPath;
  audioContainer.hidden = false; 
  
  // Stop audio from playing if you switch poems
  audioPlayer.pause();
  audioPlayer.currentTime = 0;

  // Check if the audio file actually exists. If not, hide the player!
  fetch(audioPath, { method: 'HEAD' })
    .then(response => {
      if (response.ok) {
        audioContainer.hidden = false; // File exists, show player
      } else {
        audioContainer.hidden = true;  // File not found, hide player
      }
    })
    .catch(() => {
      audioContainer.hidden = true;    // Offline or error, hide player
    });
  // -----------------------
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
  
  // 1. Split the poem into blocks based on "አዝ" OR "****"
  // The regex captures both markers so we know where the chorus starts.
  const blocks = fullText.split(/(\*\*አዝ\*\*|አዝ|\*\*\*\*)/);
  
  let chunks = [];
  let currentVerse = "";

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    
    // If we hit a chorus marker (either አዝ or ****)
    if (block === 'አዝ' || block === '**አዝ**' || block === '****') {
      
      // 1. Push the verse we just collected (split into 4-line chunks)
      if (currentVerse.trim()) {
        const verseLines = currentVerse.trim().split('\n').filter(l => l.trim() !== '');
        for (let j = 0; j < verseLines.length; j += 4) {
          chunks.push(verseLines.slice(j, j + 4).join('\n'));
        }
        currentVerse = ""; // Reset for the next verse
      }
      
      // 2. Now handle the Chorus (the text AFTER the marker)
      let chorusText = blocks[i + 1] ? blocks[i + 1] : "";
      i++; // Skip the next block since we handle it here
      
      const chorusLines = chorusText.trim().split('\n').filter(l => l.trim() !== '');
      
      if (chorusLines.length > 0) {
        // We split the chorus into chunks of 4 lines so it fits the screen perfectly
        for (let k = 0; k < chorusLines.length; k += 4) {
          chunks.push(chorusLines.slice(k, k + 4).join('\n'));
        }
      }
    } else {
      // This is just verse text. Accumulate it.
      currentVerse += block;
    }
  }

  // 3. Push any remaining verse text (if the poem ends without a chorus)
  if (currentVerse.trim()) {
    const verseLines = currentVerse.trim().split('\n').filter(l => l.trim() !== '');
    for (let j = 0; j < verseLines.length; j += 4) {
      chunks.push(verseLines.slice(j, j + 4).join('\n'));
    }
  }

  // Clean up any empty chunks
  return chunks.filter(c => c.trim() !== '');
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
// --- Audio Sync Mode Logic ---
let isSyncing = false;
const audioElement = document.getElementById('poem-audio');

// ⚠️ SETUP YOUR TIMINGS HERE ⚠️
// This is where you tell the app when to change slides for each poem.
// The array [0, 15, 30, 45] means: 
// Slide 1 starts at 0s, Slide 2 at 15s, Slide 3 at 30s, etc.
const audioTimelines = {
  "poem-1": [0, 10, 25, 40, 55], 
  "poem-2": [0, 15, 35],         
  "poem-3": [0, 20, 45, 60]
  // Add as many poems as you want here!
};

$('sync-btn').addEventListener('click', () => {
  if (isSyncing) {
    // Turn off sync
    isSyncing = false;
    $('sync-btn').style.color = '#60a5fa';
    $('sync-btn').textContent = '⏱ Sync';
    audioElement.ontimeupdate = null;
  } else {
    // Turn on sync
    const poemId = poems[currentIndex].id;
    
    if (!audioTimelines[poemId]) {
      alert("የዚህ መዝሙር ሰዓት አልተዘጋጀም (No timeline set for this poem yet)");
      return;
    }

    isSyncing = true;
    $('sync-btn').style.color = '#4ade80'; // Green color when active
    $('sync-btn').textContent = '⏱ Syncing';
    
    // Ensure audio is playing
    audioElement.play();

    // Listen to the audio time and change slides
    audioElement.ontimeupdate = () => {
      if (!isSyncing) return;
      
      const timings = audioTimelines[poemId];
      const currentTime = audioElement.currentTime;
      
      // Find which slide should be showing based on the current time
      let targetStanza = 0;
      for (let i = 0; i < timings.length; i++) {
        if (currentTime >= timings[i]) {
          targetStanza = i;
        }
      }
      
      // If the time matches a new slide, update the screen
      if (currentStanza !== targetStanza) {
        currentStanza = targetStanza;
        updateProjectorSlide();
      }
    };
  }
});
// --- Continuous Audio Playback ---
audioElement.addEventListener('ended', () => {
  const nextIndex = currentIndex + 1;
  
  if (nextIndex < poems.length) {
    // Move to the next poem in the list
    location.hash = encodeURIComponent(poems[nextIndex].id);
    
    // If the Projector Mode is open, advance the projector to the next poem
    if (!$('projector-mode').hidden) {
      currentStanza = 0;
      setTimeout(() => {
        updateProjectorSlide();
      }, 100); // Very short delay to let the new poem load
    }

    // Automatically play the next audio
    setTimeout(() => {
      const newAudio = document.getElementById('poem-audio');
      newAudio.play().catch(err => {
        console.log("Auto-play blocked:", err);
      });
    }, 500); 
  }
});
loadPoems();