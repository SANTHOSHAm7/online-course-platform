// Project is run with VS Code Live Server; keep backend fixed to XAMPP Apache.
const API_BASE = 'http://localhost/online-course-platform/backend';

function getYouTubeEmbedUrl(url) {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase();

    const buildEmbed = (id) => {
      if (!id) return null;
      const params = new URLSearchParams({
        rel: '0',
        modestbranding: '1',
        playsinline: '1',
        origin: window.location.origin
      });
      return `https://www.youtube-nocookie.com/embed/${id}?${params.toString()}`;
    };

    if (host === 'youtu.be') {
      const id = u.pathname.replace('/', '').trim();
      return buildEmbed(id);
    }

    if (host.includes('youtube.com')) {
      if (u.pathname.startsWith('/embed/')) {
        const id = u.pathname.replace('/embed/', '').split('/')[0]?.trim();
        return buildEmbed(id);
      }
      if (u.pathname.startsWith('/shorts/')) {
        const id = u.pathname.replace('/shorts/', '').split('/')[0]?.trim();
        return buildEmbed(id);
      }
      const id = u.searchParams.get('v');
      return buildEmbed(id);
    }
  } catch {
    // Not a valid URL
  }
  return null;
}

function renderCourseMedia(videoUrl) {
  const container = document.getElementById('courseMedia');
  if (!container) return;

  container.innerHTML = '';

  const url = (videoUrl || '').trim();
  if (!url) {
    container.innerHTML = '<p>No video added for this course yet.</p>';
    return;
  }

  const ytEmbed = getYouTubeEmbedUrl(url);
  if (ytEmbed) {
    const iframe = document.createElement('iframe');
    iframe.width = '600';
    iframe.height = '338';
    iframe.src = ytEmbed;
    iframe.title = 'Course video';
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
    iframe.referrerPolicy = 'origin-when-cross-origin';
    iframe.loading = 'lazy';
    iframe.allowFullscreen = true;
    container.appendChild(iframe);

    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Open video in new tab';
    link.style.display = 'inline-block';
    link.style.marginTop = '10px';
    link.style.textAlign = 'center';
    container.appendChild(link);
    return;
  }

  const video = document.createElement('video');
  video.width = 600;
  video.controls = true;
  video.playsInline = true;

  const source = document.createElement('source');
  source.src = url;
  // Simple heuristic; browser can usually infer
  if (url.toLowerCase().endsWith('.mp4')) source.type = 'video/mp4';
  video.appendChild(source);
  video.load();

  container.appendChild(video);

  const link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = 'Open video in new tab';
  link.style.display = 'inline-block';
  link.style.marginTop = '10px';
  link.style.textAlign = 'center';
  container.appendChild(link);
}

function getQueryParam(name) {
  const url = new URL(window.location.href);
  return url.searchParams.get(name);
}

function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem('coursehub_user'));
  } catch {
    return null;
  }
}

function setCurrentUser(user) {
  localStorage.setItem('coursehub_user', JSON.stringify(user));
}

function setLastCourseId(courseId) {
  if (!courseId) return;
  localStorage.setItem('coursehub_last_course_id', String(courseId));
}

function getLastCourseId() {
  return localStorage.getItem('coursehub_last_course_id');
}

async function apiJson(path, options) {
  const baseCandidates = [API_BASE];
  if (API_BASE !== '../backend') baseCandidates.push('../backend');

  let lastError = null;

  for (const base of baseCandidates) {
    try {
      const res = await fetch(`${base}/${path}`, options);
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const msg = (data && data.message) ? data.message : `Request failed (${res.status})`;
        throw new Error(msg);
      }
      return data;
    } catch (e) {
      lastError = e;
    }
  }

  throw lastError || new Error('Request failed');
}

function setupCourseLearningTracking(courseId) {
  const user = getCurrentUser();
  if (!user || !user.id) return;
  if (!courseId) return;

  const existing = window.__coursehub_learningTracker;
  if (existing && existing.userId === user.id && existing.courseId === String(courseId)) {
    return;
  }
  if (existing && typeof existing.stop === 'function') {
    existing.stop();
  }

  const state = {
    userId: user.id,
    courseId: String(courseId),
    pendingSeconds: 0,
    lastTs: Date.now(),
    intervalId: null,
    stopped: false
  };

  const postSeconds = async (seconds) => {
    if (!seconds || seconds <= 0) return;
    const body = new URLSearchParams({ user_id: String(user.id), seconds: String(seconds) }).toString();
    try {
      await apiJson('learning.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body
      });
    } catch {
      // ignore transient network errors
    }
  };

  const flush = async () => {
    const toSend = state.pendingSeconds;
    state.pendingSeconds = 0;
    await postSeconds(toSend);
  };

  const tick = () => {
    if (state.stopped) return;
    const now = Date.now();

    // If the tab is hidden, don't count time.
    if (document.hidden) {
      state.lastTs = now;
      return;
    }

    const delta = Math.floor((now - state.lastTs) / 1000);
    state.lastTs = now;
    if (delta <= 0) return;

    // Cap per tick so sleep/resume doesn't add huge time.
    state.pendingSeconds += Math.min(delta, 30);

    if (state.pendingSeconds >= 30) {
      void flush();
    }
  };

  const onHiddenOrUnload = () => {
    // When leaving, send what we have.
    void flush();
  };

  state.intervalId = window.setInterval(tick, 5000);
  document.addEventListener('visibilitychange', onHiddenOrUnload);
  window.addEventListener('beforeunload', onHiddenOrUnload);

  state.stop = () => {
    if (state.stopped) return;
    state.stopped = true;
    if (state.intervalId) window.clearInterval(state.intervalId);
    document.removeEventListener('visibilitychange', onHiddenOrUnload);
    window.removeEventListener('beforeunload', onHiddenOrUnload);
    void flush();
  };

  window.__coursehub_learningTracker = state;
}

async function loadCourses() {
  const container = document.getElementById("courses");
  if (!container) return;

  container.innerHTML = "";

  try {
    const data = await apiJson('courses.php');
    const courses = data.courses || [];

    courses.forEach(course => {
      const card = document.createElement('div');
      card.className = 'course-card';
      card.innerHTML = `
        <h3>${course.title}</h3>
        <p>${course.description || ''}</p>
        <a href="course.html?id=${course.id}">Open course</a>
      `;
      container.appendChild(card);
    });
  } catch (e) {
    container.innerHTML = `<div class="course-card">${e.message}</div>`;
  }
}

// Login
async function login() {
  const emailEl = document.getElementById("email");
  const passwordEl = document.getElementById("password");
  if (!emailEl || !passwordEl) return;

  const email = emailEl.value.trim();
  const password = passwordEl.value;

  try {
    const body = new URLSearchParams({ email, password }).toString();
    const data = await apiJson('login.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body
    });

    if (data.user) setCurrentUser(data.user);
    alert(data.message || 'Login success');
    window.location.href = 'dashboard.html';
  } catch (e) {
    alert(e.message);
  }
}

// Register
async function register() {
  const nameEl = document.getElementById("name");
  const emailEl = document.getElementById("email");
  const passwordEl = document.getElementById("password");
  if (!nameEl || !emailEl || !passwordEl) return;

  const name = nameEl.value.trim();
  const email = emailEl.value.trim();
  const password = passwordEl.value;

  try {
    const body = new URLSearchParams({ name, email, password }).toString();
    const data = await apiJson('register.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body
    });

    alert(data.message || 'Registered');
    window.location.href = 'login.html';
  } catch (e) {
    alert(e.message);
  }
}

async function loadCourseDetailAndComments() {
  const courseId = getQueryParam('id');
  if (!courseId) return;

  const titleEl = document.getElementById('courseTitle');
  const descEl = document.getElementById('courseDescription');
  const commentsEl = document.getElementById('comments');

  try {
    const data = await apiJson(`courses.php?id=${encodeURIComponent(courseId)}`);
    const course = data.course;
    setLastCourseId(courseId);
    if (titleEl) titleEl.textContent = course.title;
    if (descEl) descEl.textContent = course.description || '';

    renderCourseMedia(course.video_url);
    setupCourseLearningTracking(courseId);

    if (commentsEl) {
      const commentsData = await apiJson(`comments.php?course_id=${encodeURIComponent(courseId)}`);
      const comments = commentsData.comments || [];
      commentsEl.innerHTML = comments.length
        ? comments.map(c => `<div class="course-card"><b>${c.user}:</b> ${c.text}</div>`).join('')
        : '<p>No comments yet.</p>';
    }
  } catch (e) {
    if (commentsEl) commentsEl.innerHTML = `<p>${e.message}</p>`;
  }
}

// Add Comment
async function addComment() {
  const textEl = document.getElementById("comment");
  if (!textEl) return;

  const courseId = getQueryParam('id');
  const text = textEl.value.trim();
  if (!courseId) {
    alert('Missing course id');
    return;
  }
  if (!text) {
    alert('Write a comment first');
    return;
  }

  const user = getCurrentUser();
  const userName = user?.name || 'Student';

  try {
    const body = new URLSearchParams({ user: userName, course_id: courseId, text }).toString();
    const data = await apiJson('comments.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body
    });

    textEl.value = '';
    alert(data.message || 'Comment added');
    await loadCourseDetailAndComments();
  } catch (e) {
    alert(e.message);
  }
}

async function getProgress(userId, courseId) {
  const data = await apiJson(`progress.php?user_id=${encodeURIComponent(userId)}&course_id=${encodeURIComponent(courseId)}`);
  return data.progress?.completed ? 1 : 0;
}

async function loadDashboard() {
  const dashboardContainer = document.getElementById('dashboardCourses');
  const userPill = document.getElementById('userPill');
  const sidebarNav = document.getElementById('sidebarNav');
  const logoutBtn = document.getElementById('logoutBtn');
  const statCompleted = document.getElementById('statCompleted');
  const statCertificates = document.getElementById('statCertificates');
  const certCount = document.getElementById('certCount');
  const statHours = document.getElementById('statHours');
  const statStreak = document.getElementById('statStreak');
  const continueTitle = document.getElementById('continueTitle');
  const continueSub = document.getElementById('continueSub');
  const continueBtn = document.getElementById('continueBtn');
  const continueProgress = document.getElementById('continueProgress');
  const resumeBtn = document.getElementById('resumeBtn');
  const startLearningBtn = document.getElementById('startLearningBtn');
  const fireSub = document.getElementById('fireSub');
  const learningMeta = document.getElementById('learningMeta');

  // Legacy (3-week) bars
  const barW1 = document.getElementById('barW1');
  const barW2 = document.getElementById('barW2');
  const barW3 = document.getElementById('barW3');

  // New (7-day) bars
  const dayBars = [
    document.getElementById('barD1'),
    document.getElementById('barD2'),
    document.getElementById('barD3'),
    document.getElementById('barD4'),
    document.getElementById('barD5'),
    document.getElementById('barD6'),
    document.getElementById('barD7')
  ];
  const dayLabels = [
    document.getElementById('barDL1'),
    document.getElementById('barDL2'),
    document.getElementById('barDL3'),
    document.getElementById('barDL4'),
    document.getElementById('barDL5'),
    document.getElementById('barDL6'),
    document.getElementById('barDL7')
  ];
  const dashboardSearch = document.getElementById('dashboardSearch');

  const formatHours = (hours) => {
    const h = Number(hours || 0);
    if (!Number.isFinite(h)) return '0h';
    if (h < 1) {
      const mins = Math.round(h * 60);
      return `${mins}m`;
    }
    const rounded = Math.round(h * 10) / 10;
    return `${rounded % 1 === 0 ? rounded.toFixed(0) : rounded.toFixed(1)}h`;
  };

  if (sidebarNav) {
    const links = Array.from(sidebarNav.querySelectorAll('a.nav-item'));
    const setActive = (hash) => {
      const h = (hash || '').trim();
      links.forEach(a => {
        const href = a.getAttribute('href') || '';
        const isActive = href.startsWith('#') && href === h;
        a.classList.toggle('active', isActive);
      });
    };

    const scrollToId = (id) => {
      if (!id) return;
      const el = document.getElementById(id);
      if (!el) return;
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    links.forEach(a => {
      const href = a.getAttribute('href') || '';
      if (!href.startsWith('#')) return;

      a.addEventListener('click', (e) => {
        e.preventDefault();
        history.replaceState(null, '', href);
        setActive(href);
        scrollToId(href.slice(1));
      });
    });

    window.addEventListener('hashchange', () => {
      const h = window.location.hash || '#dashboard';
      setActive(h);
    });

    setActive(window.location.hash || '#dashboard');
  }

  if (!dashboardContainer || !userPill) return;

  const user = getCurrentUser();
  if (!user || !user.id) {
    userPill.textContent = 'Not logged in';
    if (logoutBtn) logoutBtn.style.display = 'none';
    if (learningMeta) learningMeta.textContent = 'Login to see your study time.';

    // Keep the day chart visually neutral when logged out
    const hasDayChart = dayBars.every(Boolean) && dayLabels.every(Boolean);
    if (hasDayChart) {
      dayBars.forEach(b => { b.style.height = '8%'; });
      dayLabels.forEach(l => { l.textContent = '-'; });
    }

    dashboardContainer.innerHTML = '<div class="course-card">Please <a href="login.html">login</a> to view your dashboard.</div>';
    return;
  }

  userPill.textContent = `${user.name}`;
  if (logoutBtn) {
    logoutBtn.style.display = '';
    logoutBtn.onclick = () => {
      localStorage.removeItem('coursehub_user');
      window.location.href = 'login.html';
    };
  }

  const lastCourseId = getLastCourseId();
  const goToCourse = (courseId) => {
    if (!courseId) return;
    window.location.href = `course.html?id=${encodeURIComponent(courseId)}`;
  };

  if (resumeBtn) {
    resumeBtn.onclick = () => {
      if (lastCourseId) {
        goToCourse(lastCourseId);
      } else {
        window.location.href = 'index.html';
      }
    };
  }
  if (startLearningBtn) {
    startLearningBtn.onclick = () => {
      if (lastCourseId) {
        goToCourse(lastCourseId);
      } else {
        window.location.href = 'index.html';
      }
    };
  }

  try {
    const coursesData = await apiJson('courses.php');
    const courses = coursesData.courses || [];

    // Load completion state (1 request per course)
    const completionById = {};
    await Promise.all(
      courses.map(async (course) => {
        try {
          completionById[String(course.id)] = await getProgress(user.id, course.id);
        } catch {
          completionById[String(course.id)] = 0;
        }
      })
    );

    const completedCount = courses.reduce((acc, c) => acc + (completionById[String(c.id)] ? 1 : 0), 0);
    const certificates = Math.floor(completedCount / 2);
    // Fallback values (overridden by tracked learning data if available)
    let hoursLearned = completedCount === 0 ? 0 : (completedCount * 2.5);
    let streakDays = Math.min(completedCount, 7);

    if (statCompleted) statCompleted.textContent = String(completedCount);
    if (statCertificates) statCertificates.textContent = String(certificates);
    if (certCount) certCount.textContent = String(certificates);
    if (statHours) statHours.textContent = String(hoursLearned % 1 === 0 ? hoursLearned.toFixed(0) : hoursLearned.toFixed(1));
    if (statStreak) statStreak.textContent = String(streakDays);

    // Real learning tracking (daily seconds per user)
    // Fallback chart bars based on completed count (simple visualization)
    const fw1 = Math.min(100, 20 + completedCount * 7);
    const fw2 = Math.min(100, 30 + completedCount * 9);
    const fw3 = Math.min(100, 40 + completedCount * 11);
    if (barW1) barW1.style.height = `${fw1}%`;
    if (barW2) barW2.style.height = `${fw2}%`;
    if (barW3) barW3.style.height = `${fw3}%`;

    try {
      const learning = await apiJson(`learning.php?user_id=${encodeURIComponent(user.id)}`);
      const totalSeconds = Number(learning.total_seconds || 0);
      const totalHours = Math.round((totalSeconds / 3600) * 10) / 10;
      if (!Number.isNaN(totalHours)) hoursLearned = totalHours;

      // Build map for last 21 days
      const days = Array.isArray(learning.days) ? learning.days : [];
      const secondsByDay = new Map(days.map(d => [String(d.day), Number(d.seconds || 0)]));

      const today = new Date();
      const dayKey = (dt) => {
        const y = dt.getFullYear();
        const m = String(dt.getMonth() + 1).padStart(2, '0');
        const d = String(dt.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
      };

      const weekdayShort = (dt) => {
        const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        return names[dt.getDay()] || '';
      };

      // Streak: consecutive days including today where seconds > 0
      let streak = 0;
      for (let i = 0; i < 21; i++) {
        const dt = new Date(today);
        dt.setDate(today.getDate() - i);
        const key = dayKey(dt);
        const sec = secondsByDay.get(key) || 0;
        if (sec > 0) streak += 1;
        else break;
      }
      streakDays = streak;

      // Week buckets (oldest->newest): 0-6, 7-13, 14-20 days ago
      const weekSeconds = [0, 0, 0];
      for (let i = 20; i >= 0; i--) {
        const dt = new Date(today);
        dt.setDate(today.getDate() - i);
        const key = dayKey(dt);
        const sec = secondsByDay.get(key) || 0;
        const idxFromOldest = 20 - i;
        const bucket = Math.floor(idxFromOldest / 7);
        weekSeconds[bucket] += sec;
      }
      const weekHours = weekSeconds.map(s => s / 3600);
      const maxH = Math.max(0.25, ...weekHours);
      const pct = (h) => Math.max(8, Math.min(100, Math.round((h / maxH) * 100)));

      // Dashboard chart:
      // - Prefer the new 7-day chart if present
      // - Else fall back to the existing 3-week W1/W2/W3 bars
      const hasDayChart = dayBars.every(Boolean) && dayLabels.every(Boolean);
      if (hasDayChart) {
        const last7 = [];
        for (let i = 6; i >= 0; i--) {
          const dt = new Date(today);
          dt.setDate(today.getDate() - i);
          const key = dayKey(dt);
          const sec = secondsByDay.get(key) || 0;
          last7.push({ dt, key, sec });
        }

        const maxSec = Math.max(60, ...last7.map(d => d.sec));
        last7.forEach((d, idx) => {
          const percent = Math.max(8, Math.min(100, Math.round((d.sec / maxSec) * 100)));
          dayBars[idx].style.height = `${percent}%`;
          dayLabels[idx].textContent = weekdayShort(d.dt);
        });

        const last7Seconds = last7.reduce((acc, d) => acc + d.sec, 0);
        const todayKey = dayKey(today);
        const todaySeconds = secondsByDay.get(todayKey) || 0;

        if (learningMeta) {
          learningMeta.textContent = `Total: ${formatHours(totalSeconds / 3600)} | Last 7 days: ${formatHours(last7Seconds / 3600)} | Today: ${formatHours(todaySeconds / 3600)}`;
        }
      } else {
        if (barW1) barW1.style.height = `${pct(weekHours[0])}%`;
        if (barW2) barW2.style.height = `${pct(weekHours[1])}%`;
        if (barW3) barW3.style.height = `${pct(weekHours[2])}%`;
        if (learningMeta) {
          learningMeta.textContent = `Total: ${formatHours(totalSeconds / 3600)} (last 21 days chart)`;
        }
      }
    } catch {
      // keep fallback values
    }

    if (statHours) statHours.textContent = String(hoursLearned % 1 === 0 ? hoursLearned.toFixed(0) : hoursLearned.toFixed(1));
    if (statStreak) statStreak.textContent = String(streakDays);

    if (fireSub) {
      fireSub.textContent = streakDays > 0
        ? `You've learned for ${streakDays} day${streakDays === 1 ? '' : 's'} in a row.`
        : 'Start a course today to build a streak.';
    }

    // Continue learning: prefer last opened, else first incomplete, else first course
    const courseById = new Map(courses.map(c => [String(c.id), c]));
    let continueCourse = null;
    if (lastCourseId && courseById.has(String(lastCourseId))) {
      continueCourse = courseById.get(String(lastCourseId));
    } else {
      continueCourse = courses.find(c => !completionById[String(c.id)]) || courses[0] || null;
    }

    if (continueCourse) {
      if (continueTitle) continueTitle.textContent = continueCourse.title;
      if (continueSub) {
        continueSub.textContent = completionById[String(continueCourse.id)]
          ? 'Completed - review anytime.'
          : 'Next up - keep going.';
      }
      if (continueBtn) {
        continueBtn.textContent = 'Resume Course';
        continueBtn.href = `course.html?id=${encodeURIComponent(continueCourse.id)}`;
      }
      if (continueProgress) {
        const pct = completionById[String(continueCourse.id)] ? 100 : 35;
        continueProgress.style.width = `${pct}%`;
      }
    }

    const renderCards = (list, query) => {
      const q = (query || '').trim().toLowerCase();
      const visible = q ? list.filter(c => (c.title || '').toLowerCase().includes(q)) : list;
      dashboardContainer.innerHTML = '';
      visible.slice(0, 6).forEach(course => {
        const done = !!completionById[String(course.id)];
        const card = document.createElement('div');
        card.className = 'course-card';
        card.innerHTML = `
          <div class="tag">CODING</div>
          <h3>${course.title}</h3>
          <p>${course.description || ''}</p>
          <div class="card-row">
            <a href="course.html?id=${course.id}">Open course</a>
            ${done ? '<span class="chip done">Completed</span>' : '<span class="chip">In progress</span>'}
          </div>
        `;
        dashboardContainer.appendChild(card);
      });
    };

    renderCards(courses, dashboardSearch ? dashboardSearch.value : '');
    if (dashboardSearch) {
      dashboardSearch.addEventListener('input', () => renderCards(courses, dashboardSearch.value));
    }
  } catch (e) {
    dashboardContainer.innerHTML = `<div class="course-card">${e.message}</div>`;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  loadCourses();
  loadCourseDetailAndComments();
  loadDashboard();
});

// Expose functions for inline onclick handlers
window.login = login;
window.register = register;
window.addComment = addComment;