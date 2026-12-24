require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// 캐시 저장소
let cache = {
  streams: [],
  updatedAt: null,
  mode: 'demo', // 'live' | 'demo'
  sources: {
    chzzk: false,
    soop: false
  }
};

// 데모 데이터 (API 키 등록 전 즉시 동작 확인용)
const DEMO_STREAMS = [
  {
    id: 'demo-chzzk-1',
    platform: 'chzzk',
    streamerName: '새벽감성코딩',
    title: '비전공자 첫 웹서비스 배포 도전기 (질문 대환영!)',
    category: '코딩/개발',
    tags: ['코딩', '웹개발', '초보환영', '소통'],
    viewers: 2,
    startedAt: new Date(Date.now() - 22 * 60 * 1000).toISOString(),
    thumbnailUrl: '',
    liveUrl: 'https://chzzk.naver.com',
    avatarColor: '#00ffa3'
  },
  {
    id: 'demo-soop-1',
    platform: 'soop',
    streamerName: '하늘별빛v',
    title: '첫 방송입니다! 들어오셔서 인사 한 번만 해주세요 ㅠㅠ',
    category: '저스트채팅/소통',
    tags: ['신입', '첫방송', '새벽소통', '라디오'],
    viewers: 0,
    startedAt: new Date(Date.now() - 14 * 60 * 1000).toISOString(),
    thumbnailUrl: '',
    liveUrl: 'https://www.sooplive.co.kr',
    avatarColor: '#3b82f6'
  },
  {
    id: 'demo-chzzk-2',
    platform: 'chzzk',
    streamerName: '루나테일_VT',
    title: '【버튜버】 아기자기 인디게임 엔딩 볼 때까지 안 끔',
    category: '버튜버',
    tags: ['버튜버', '인디게임', '목소리좋음', '하꼬'],
    viewers: 7,
    startedAt: new Date(Date.now() - 48 * 60 * 1000).toISOString(),
    thumbnailUrl: '',
    liveUrl: 'https://chzzk.naver.com',
    avatarColor: '#a855f7'
  },
  {
    id: 'demo-soop-2',
    platform: 'soop',
    streamerName: '기타치는민수',
    title: '신청곡 다 불러드립니다 | 통기타 어쿠스틱 라이브',
    category: '노래/음악',
    tags: ['노래방', '신청곡', '통기타', '힐링'],
    viewers: 14,
    startedAt: new Date(Date.now() - 95 * 60 * 1000).toISOString(),
    thumbnailUrl: '',
    liveUrl: 'https://www.sooplive.co.kr',
    avatarColor: '#f59e0b'
  },
  {
    id: 'demo-chzzk-3',
    platform: 'chzzk',
    streamerName: '망손드로잉',
    title: '자캐 러프 그리기 작업방 (BGM 잔잔함 / 잡담 O)',
    category: '그림/작업',
    tags: ['그림방송', '작업방', '일러스트', '소통'],
    viewers: 4,
    startedAt: new Date(Date.now() - 35 * 60 * 1000).toISOString(),
    thumbnailUrl: '',
    liveUrl: 'https://chzzk.naver.com',
    avatarColor: '#ec4899'
  },
  {
    id: 'demo-chzzk-4',
    platform: 'chzzk',
    streamerName: '고전게임장인',
    title: '스팀 찜목록 털기 1일차 - 공포게임 비명 주의',
    category: '종합게임',
    tags: ['종합게임', '공포게임', '스팀', '리액션'],
    viewers: 23,
    startedAt: new Date(Date.now() - 130 * 60 * 1000).toISOString(),
    thumbnailUrl: '',
    liveUrl: 'https://chzzk.naver.com',
    avatarColor: '#10b981'
  },
  {
    id: 'demo-soop-3',
    platform: 'soop',
    streamerName: '새벽라면먹방',
    title: '야식 참으려다 결국 끓였습니다... 같이 수다 떨어요',
    category: '저스트채팅/소통',
    tags: ['먹방', '야식', '소통방송', '편안함'],
    viewers: 1,
    startedAt: new Date(Date.now() - 9 * 60 * 1000).toISOString(),
    thumbnailUrl: '',
    liveUrl: 'https://www.sooplive.co.kr',
    avatarColor: '#06b6d4'
  },
  {
    id: 'demo-chzzk-5',
    platform: 'chzzk',
    streamerName: '포근한모카',
    title: '오늘 하루 어땠나요? 잠들기 전 30분 ASMR 라디오',
    category: '저스트채팅/소통',
    tags: ['라디오', '수면방송', '힐링', '신입'],
    viewers: 11,
    startedAt: new Date(Date.now() - 52 * 60 * 1000).toISOString(),
    thumbnailUrl: '',
    liveUrl: 'https://chzzk.naver.com',
    avatarColor: '#8b5cf6'
  }
];

function getDemoStreams() {
  return DEMO_STREAMS.map((s) => {
    const delta = Math.floor(Math.random() * 3) - 1; // -1, 0, +1 변동
    return {
      ...s,
      viewers: Math.max(0, s.viewers + delta)
    };
  }).sort((a, b) => a.viewers - b.viewers);
}

// 치지직 Open API 수집 (시청자 100명 이하 필터링)
async function fetchChzzkLowViewerStreams() {
  const clientId = process.env.CHZZK_CLIENT_ID;
  const clientSecret = process.env.CHZZK_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;

  const collected = [];
  let nextCursor = null;
  const MAX_PAGES = 30; // 최대 600개 라이브 탐색하여 하위 시청자 방송 확보

  try {
    for (let page = 0; page < MAX_PAGES; page++) {
      const url = new URL('https://openapi.chzzk.naver.com/open/v1/lives');
      url.searchParams.set('size', '20');
      if (nextCursor) url.searchParams.set('next', nextCursor);

      const res = await fetch(url.toString(), {
        headers: {
          'Client-Id': clientId,
          'Client-Secret': clientSecret,
          'Content-Type': 'application/json'
        }
      });

      if (!res.ok) {
        console.error('[CHZZK API Error]', res.status);
        break;
      }

      const json = await res.json();
      const content = json.content || {};
      const list = content.data || [];

      for (const item of list) {
        const viewers = Number(item.concurrentUserCount ?? 0);
        if (viewers <= 100) {
          const channelId = item.channel?.channelId || item.channelId || '';
          const rawThumb = item.liveImageUrl || item.defaultThumbnailImageUrl || '';
          const thumb = rawThumb ? rawThumb.replace('{type}', '480') : '';

          collected.push({
            id: `chzzk-${item.liveId || channelId}`,
            platform: 'chzzk',
            streamerName: item.channel?.channelName || item.channelName || '치지직 스트리머',
            title: item.liveTitle || '제목 없음',
            category: item.liveCategoryValue || item.categoryType || '기타',
            tags: Array.isArray(item.tags) ? item.tags : [],
            viewers,
            startedAt: item.openDate ? new Date(item.openDate).toISOString() : new Date().toISOString(),
            thumbnailUrl: thumb,
            liveUrl: channelId ? `https://chzzk.naver.com/live/${channelId}` : 'https://chzzk.naver.com',
            avatarColor: '#00ffa3'
          });
        }
      }

      nextCursor = content.page?.next || null;
      if (!nextCursor || list.length === 0) break;
    }

    return collected;
  } catch (err) {
    console.error('[CHZZK Fetch Exception]', err.message);
    return null;
  }
}

// SOOP Open API 수집 (시청자 100명 이하 필터링)
async function fetchSoopLowViewerStreams() {
  const clientId = process.env.SOOP_CLIENT_ID;
  if (!clientId) return null;

  const collected = [];
  const MAX_PAGES = 25;

  try {
    for (let pageNo = 1; pageNo <= MAX_PAGES; pageNo++) {
      const url = new URL('https://openapi.sooplive.co.kr/broad/list');
      url.searchParams.set('client_id', clientId);
      url.searchParams.set('order_type', 'view_cnt');
      url.searchParams.set('page_no', String(pageNo));

      const res = await fetch(url.toString());
      if (!res.ok) {
        console.error('[SOOP API Error]', res.status);
        break;
      }

      const json = await res.json();
      const list = json.broad || json.data || [];
      if (!Array.isArray(list) || list.length === 0) break;

      for (const item of list) {
        const viewers = Number(item.total_view_cnt ?? 0);
        if (viewers <= 100) {
          const userId = item.user_id || '';
          const broadNo = item.broad_no || '';
          collected.push({
            id: `soop-${broadNo || userId}`,
            platform: 'soop',
            streamerName: item.user_nick || userId || 'SOOP 스트리머',
            title: item.broad_title || '제목 없음',
            category: item.broad_cate_name || '라이브',
            tags: item.hash_tags ? String(item.hash_tags).split(',').filter(Boolean) : [],
            viewers,
            startedAt: item.broad_start ? new Date(item.broad_start).toISOString() : new Date().toISOString(),
            thumbnailUrl: item.broad_thumb || '',
            liveUrl: userId && broadNo
              ? `https://play.sooplive.co.kr/${userId}/${broadNo}`
              : 'https://www.sooplive.co.kr',
            avatarColor: '#3b82f6'
          });
        }
      }
    }

    return collected;
  } catch (err) {
    console.error('[SOOP Fetch Exception]', err.message);
    return null;
  }
}

// 전체 데이터 갱신
async function refreshStreams() {
  const [chzzkData, soopData] = await Promise.all([
    fetchChzzkLowViewerStreams(),
    fetchSoopLowViewerStreams()
  ]);

  const hasChzzk = Array.isArray(chzzkData);
  const hasSoop = Array.isArray(soopData);

  if (hasChzzk || hasSoop) {
    const merged = [...(chzzkData || []), ...(soopData || [])].sort(
      (a, b) => a.viewers - b.viewers
    );

    cache = {
      streams: merged.length > 0 ? merged : getDemoStreams(),
      updatedAt: new Date().toISOString(),
      mode: merged.length > 0 ? 'live' : 'demo',
      sources: { chzzk: hasChzzk, soop: hasSoop }
    };
  } else {
    cache = {
      streams: getDemoStreams(),
      updatedAt: new Date().toISOString(),
      mode: 'demo',
      sources: { chzzk: false, soop: false }
    };
  }
}

// 초기 실행 및 60초마다 백그라운드 갱신
refreshStreams();
setInterval(refreshStreams, 60 * 1000);

// API 엔드포인트
app.get('/api/streams', (req, res) => {
  res.json({
    ok: true,
    mode: cache.mode,
    sources: cache.sources,
    updatedAt: cache.updatedAt,
    count: cache.streams.length,
    streams: cache.streams
  });
});

// 모든 경로는 프론트엔드 index.html 반환
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Hakko Finder server running on port ${PORT} (mode: ${cache.mode})`);
});
