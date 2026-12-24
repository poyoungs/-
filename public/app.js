let allStreams = [];
let currentPlatform = 'all';
let currentCategory = 'all';
let bookmarks = JSON.parse(localStorage.getItem('hakko_bookmarks') || '[]');

const CATEGORY_KEYWORDS = {
  talk: ['talk', '소통', '라디오', '토크', '저스트', '캠방', '수다', '먹방', '야방', '잡담'],
  game: ['게임', 'game', '롤', '발로란트', '배그', '마크', '마인크래프트', '메이플', '스팀', '인디', '공포', '로아', '오버워치', '철권', 'tft'],
  vtuber: ['버튜버', '버추얼', 'virtual', 'vtuber', '브이튜버', '아바타'],
  music: ['노래', '음악', 'music', '보컬', '기타', '피아노', '작곡', '신청곡', '커버', '싱잉'],
  art: ['그림', '작업', '일러스트', '드로잉', '아트', 'art', '스케치', '클튜', '모델링', '디자인'],
  dev: ['코딩', '개발', '프로그래밍', 'dev', '웹개발', '파이썬', '자바', '공부']
};

function formatUptime(iso) {
  const min = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  return min < 60 ? `방송 ${min}분째` : `방송 ${Math.floor(min / 60)}시간 ${min % 60}분째`;
}

function isWithinOneHour(iso) {
  return (Date.now() - new Date(iso).getTime()) <= 3600000;
}

function updatePlatformTabs(data) {
  const chzzkBtn = document.querySelector('.platform-btn[data-platform="chzzk"]');
  const soopBtn = document.querySelector('.platform-btn[data-platform="soop"]');
  if (!chzzkBtn || !soopBtn) return;

  if (data.mode === 'live' && data.sources) {
    chzzkBtn.style.display = data.sources.chzzk ? 'flex' : 'none';
    soopBtn.style.display = data.sources.soop ? 'flex' : 'none';

    if ((currentPlatform === 'soop' && !data.sources.soop) || (currentPlatform === 'chzzk' && !data.sources.chzzk)) {
      setPlatform('all');
    }
  } else {
    chzzkBtn.style.display = 'flex';
    soopBtn.style.display = 'flex';
  }
}

async function fetchStreams() {
  try {
    const res = await fetch('/api/streams');
    const data = await res.json();
    allStreams = data.streams || [];

    updatePlatformTabs(data);

    const badge = document.getElementById('modeBadge');
    if (data.mode === 'live') {
      badge.textContent = '🟢 실시간 API 연동됨';
      badge.className = 'text-[10px] sm:text-[11px] font-semibold px-1.5 sm:px-2 py-0.5 rounded-full bg-emerald-500/15 text-[#00ffa3] border border-emerald-500/30 whitespace-nowrap shrink-0';
    } else {
      badge.textContent = '🟡 데모 모드 (API 키 대기)';
      badge.className = 'text-[10px] sm:text-[11px] font-semibold px-1.5 sm:px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 whitespace-nowrap shrink-0';
    }

    const now = new Date();
    document.getElementById('lastUpdatedText').textContent =
      `최근 갱신: ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    renderStreams();
  } catch (e) {
    console.error('데이터 로딩 오류:', e);
  }
}

function setPlatform(platform) {
  currentPlatform = platform;
  document.querySelectorAll('.platform-btn').forEach((btn) => {
    const active = btn.dataset.platform === platform;
    btn.className = active
      ? 'platform-btn px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold bg-slate-700 text-white flex items-center gap-1.5 whitespace-nowrap'
      : 'platform-btn px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold text-slate-400 flex items-center gap-1.5 whitespace-nowrap';
  });
  renderStreams();
}

function setCategory(cat) {
  currentCategory = cat;
  document.querySelectorAll('.cat-btn').forEach((btn) => {
    const active = btn.dataset.cat === cat;
    btn.className = active
      ? 'cat-btn shrink-0 px-3 py-1 rounded-full text-xs font-semibold bg-white text-slate-950'
      : 'cat-btn shrink-0 px-3 py-1 rounded-full text-xs font-semibold bg-slate-800 text-slate-300';
  });
  renderStreams();
}

function syncSliders(changed) {
  const minEl = document.getElementById('minViewers');
  const maxEl = document.getElementById('maxViewers');
  let minVal = Number(minEl.value);
  let maxVal = Number(maxEl.value);

  if (changed === 'min' && minVal > maxVal) maxEl.value = maxVal = minVal;
  if (changed === 'max' && maxVal < minVal) minEl.value = minVal = maxVal;

  document.getElementById('minLabel').textContent = minVal;
  document.getElementById('maxLabel').textContent = maxVal;
  renderStreams();
}

function applyPreset(min, max, excludeZero) {
  document.getElementById('minViewers').value = min;
  document.getElementById('maxViewers').value = max;
  document.getElementById('minLabel').textContent = min;
  document.getElementById('maxLabel').textContent = max;
  document.getElementById('excludeZero').checked = excludeZero;
  renderStreams();
}

function resetAllFilters() {
  document.getElementById('searchInput').value = '';
  document.getElementById('onlyNewLive').checked = false;
  document.getElementById('onlyBookmarked').checked = false;
  setPlatform('all');
  setCategory('all');
  applyPreset(0, 50, false);
}

function toggleBookmark(id) {
  bookmarks = bookmarks.includes(id) ? bookmarks.filter((b) => b !== id) : [...bookmarks, id];
  localStorage.setItem('hakko_bookmarks', JSON.stringify(bookmarks));
  renderStreams();
}

function searchByTag(tag) {
  document.getElementById('searchInput').value = tag.replace(/^#/, '');
  renderStreams();
}

function matchesCategory(stream, catKey) {
  if (catKey === 'all') return true;
  const keywords = CATEGORY_KEYWORDS[catKey] || [catKey];
  const combined = `${stream.category} ${stream.title} ${(stream.tags || []).join(' ')}`.toLowerCase();
  return keywords.some((kw) => combined.includes(kw));
}

function getFilteredStreams() {
  const minV = Number(document.getElementById('minViewers').value);
  const maxV = Number(document.getElementById('maxViewers').value);
  const excludeZero = document.getElementById('excludeZero').checked;
  const onlyNew = document.getElementById('onlyNewLive').checked;
  const onlyFav = document.getElementById('onlyBookmarked').checked;
  const kw = document.getElementById('searchInput').value.trim().toLowerCase().replace(/^#/, '');

  return allStreams.filter((s) => {
    if (currentPlatform !== 'all' && s.platform !== currentPlatform) return false;
    if (!matchesCategory(s, currentCategory)) return false;
    if (excludeZero && s.viewers === 0) return false;
    if (s.viewers < minV || s.viewers > maxV) return false;
    if (onlyNew && !isWithinOneHour(s.startedAt)) return false;
    if (onlyFav && !bookmarks.includes(s.id)) return false;
    if (kw && !`${s.title} ${s.streamerName} ${s.category} ${(s.tags || []).join(' ')}`.toLowerCase().includes(kw)) return false;
    return true;
  }).sort((a, b) => a.viewers - b.viewers);
}

function buildThumbnailHtml(s) {
  const isChzzk = s.platform === 'chzzk';
  const fallback = `<div style="display:${s.thumbnailUrl ? 'none' : 'flex'}" class="w-full h-full bg-gradient-to-br from-slate-800 to-slate-950 flex-col items-center justify-center p-4 text-center"><span class="text-2xl mb-1">${isChzzk ? '⚡' : '🌊'}</span><span class="text-xs font-bold text-slate-300">${s.category}</span></div>`;
  if (!s.thumbnailUrl) return fallback;
  return `<img src="${s.thumbnailUrl}" alt="${s.title}" referrerpolicy="no-referrer" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" class="w-full h-full object-cover" loading="lazy" />${fallback}`;
}

function renderStreams() {
  const list = getFilteredStreams();
  const grid = document.getElementById('streamGrid');
  const empty = document.getElementById('emptyState');
  document.getElementById('resultCount').textContent = list.length;

  if (list.length === 0) {
    grid.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');

  grid.innerHTML = list.map((s) => {
    const isChzzk = s.platform === 'chzzk';
    const badge = isChzzk
      ? '<span class="px-2 py-0.5 rounded text-[10px] font-extrabold bg-[#00ffa3] text-slate-950">CHZZK</span>'
      : '<span class="px-2 py-0.5 rounded text-[10px] font-extrabold bg-blue-500 text-white">SOOP</span>';
    const tags = (s.tags || []).slice(0, 3).map((rawTag) => {
      const cleanTag = String(rawTag).replace(/^#/, '');
      const safeTag = cleanTag.replace(/'/g, "\\'");
      return `<button onclick="searchByTag('${safeTag}')" class="text-[11px] px-2 py-0.5 rounded-md bg-slate-800 text-slate-300">#${cleanTag}</button>`;
    }).join('');

    return `
      <article class="bg-[#141923] border border-slate-800 rounded-2xl overflow-hidden flex flex-col shadow-lg">
        <a href="${s.liveUrl}" target="_blank" rel="noopener noreferrer" class="relative aspect-video bg-slate-900 overflow-hidden block">
          ${buildThumbnailHtml(s)}
          <div class="absolute top-2.5 left-2.5 flex gap-1.5"><span class="px-2 py-0.5 rounded text-[10px] font-black bg-rose-600 text-white">LIVE</span>${badge}</div>
          <div class="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-black/80 text-xs font-extrabold text-[#00ffa3]">👁️ ${s.viewers}명</div>
          <div class="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded bg-black/70 text-[10px] text-slate-300">${formatUptime(s.startedAt)}</div>
        </a>
        <div class="p-3.5 flex-1 flex flex-col justify-between space-y-3">
          <div class="space-y-2">
            <div class="flex items-start justify-between gap-2">
              <a href="${s.liveUrl}" target="_blank" rel="noopener noreferrer" class="font-bold text-sm text-white line-clamp-2">${s.title}</a>
              <button onclick="toggleBookmark('${s.id}')" class="text-base p-1">${bookmarks.includes(s.id) ? '❤️' : '🤍'}</button>
            </div>
            <div class="flex items-center gap-2">
              <div class="w-6 h-6 rounded-full flex items-center justify-center text-xs font-black text-slate-950" style="background:${s.avatarColor || '#00ffa3'}">${s.streamerName.slice(0, 1)}</div>
              <span class="text-xs font-semibold text-slate-300 truncate">${s.streamerName}</span>
              <span class="text-[11px] text-slate-500 truncate">· ${s.category}</span>
            </div>
          </div>
          <div class="space-y-2.5">
            <div class="flex flex-wrap gap-1">${tags}</div>
            <a href="${s.liveUrl}" target="_blank" rel="noopener noreferrer" class="block w-full text-center py-2 rounded-xl bg-slate-800 hover:bg-[#00ffa3] text-slate-200 hover:text-slate-950 font-bold text-xs transition">방송 보러가기 ↗</a>
          </div>
        </div>
      </article>`;
  }).join('');
}

function openRandomModal() {
  document.getElementById('randomModal').classList.remove('hidden');
  pickRandomStream();
}

function closeRandomModal() {
  document.getElementById('randomModal').classList.add('hidden');
}

function pickRandomStream() {
  const pool = getFilteredStreams().length > 0 ? getFilteredStreams() : allStreams;
  if (pool.length === 0) return;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  document.getElementById('randomWatchLink').href = pick.liveUrl;
  document.getElementById('randomCardBody').innerHTML = `
    <div class="bg-[#0e121a] rounded-xl border border-slate-800 overflow-hidden">
      <div class="relative aspect-video bg-slate-900">
        ${buildThumbnailHtml(pick)}
      </div>
      <div class="p-4 space-y-2">
        <div class="flex items-center justify-between">
          <span class="text-xs font-bold px-2 py-0.5 rounded ${pick.platform === 'chzzk' ? 'bg-[#00ffa3] text-slate-950' : 'bg-blue-500 text-white'}">${pick.platform.toUpperCase()}</span>
          <span class="text-xs font-extrabold text-[#00ffa3]">현재 ${pick.viewers}명 시청 중</span>
        </div>
        <h3 class="font-bold text-base text-white">${pick.title}</h3>
        <p class="text-xs text-slate-400">${pick.streamerName} · ${pick.category} · ${formatUptime(pick.startedAt)}</p>
      </div>
    </div>`;
}

fetchStreams();
setInterval(fetchStreams, 30000);
