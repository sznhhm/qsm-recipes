'use strict';

(() => {
  const CATS = [
    { key: 'meat_dish', label: '荤菜', emoji: '🍖' },
    { key: 'vegetable_dish', label: '素菜', emoji: '🥬' },
    { key: 'staple', label: '主食', emoji: '🍚' },
    { key: 'soup', label: '汤羹', emoji: '🥣' },
    { key: 'breakfast', label: '早餐', emoji: '🍳' },
    { key: 'aquatic', label: '水产', emoji: '🦐' },
    { key: 'dessert', label: '甜点', emoji: '🍰' },
    { key: 'drink', label: '饮品', emoji: '🥤' },
    { key: 'condiment', label: '调料', emoji: '🧂' },
    { key: 'semi-finished', label: '半成品', emoji: '🥟' },
  ];
  const CAT_LABEL = Object.fromEntries(CATS.map((c) => [c.key, c.label]));
  const CAT_EMOJI = Object.fromEntries(CATS.map((c) => [c.key, c.emoji]));
  const MEAL_WEIGHTS = {
    meat_dish: 4, vegetable_dish: 3, staple: 2.2, soup: 1.6, aquatic: 1.5, 'semi-finished': 0.8,
  };
  const MEALS = [
    { key: 'breakfast', label: '早餐', emoji: '🍳', hint: '慢慢醒来', weights: { breakfast: 1 } },
    { key: 'lunch', label: '午餐', emoji: '🍚', hint: '好好吃饭', weights: MEAL_WEIGHTS },
    { key: 'dinner', label: '晚餐', emoji: '🥢', hint: '辛苦一天了', weights: MEAL_WEIGHTS },
  ];
  const KEYS = { today: 'qsm.today.v1', fav: 'qsm.fav.v1', recent: 'qsm.recent.v1' };
  const ICON = {
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.6-4.3L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.6 4.3L20 16"/><path d="M20 20v-4h-4"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>',
    heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.4A4.1 4.1 0 0 1 12 7.1a4.1 4.1 0 0 1 7.5 3c0 5.8-7.5 10.4-7.5 10.4Z"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.3 4.3L19 6.8"/></svg>',
  };

  const $ = (selector, root = document) => root.querySelector(selector);
  const view = $('#view');
  const tabbar = $('#tabbar');
  const sheetEl = $('#sheet');
  const toastEl = $('#toast');
  const memory = {};
  const state = {
    recipes: [],
    byId: new Map(),
    counts: {},
    fav: new Set(),
    recent: [],
    explore: { q: '', cat: 'all', limit: 24 },
    detail: { id: null, ing: new Set(), steps: new Set() },
  };
  let toastTimer = 0;

  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const displayDate = (d = new Date()) => `${d.getMonth() + 1}月${d.getDate()}日 · ${WEEK[d.getDay()]}`;

  function load(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw != null) return JSON.parse(raw);
    } catch (_) { /* storage may be unavailable */ }
    return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : fallback;
  }
  function save(key, value) {
    memory[key] = value;
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) { /* memory fallback */ }
  }
  function hashStr(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }
  function setActiveTab(tab) {
    tabbar.querySelectorAll('.tab-item').forEach((el) => {
      const on = el.dataset.tab === tab;
      el.classList.toggle('is-active', on);
      if (on) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current');
    });
  }
  function coverHtml(recipe) {
    if (recipe.cover) {
      return `<img class="cover-img" src="${esc(recipe.cover)}" alt="${esc(recipe.name)} 成品图" loading="lazy" decoding="async">`;
    }
    return `<div class="cover-fallback" data-cat="${esc(recipe.category)}" role="img" aria-label="${esc(recipe.name)}"><span aria-hidden="true">${CAT_EMOJI[recipe.category] || '🍽️'}</span></div>`;
  }
  function stars(recipe) {
    return `<span class="stars" aria-label="难度 ${recipe.difficulty} 星，满分 5 星">${'★'.repeat(recipe.difficulty)}</span>`;
  }

  function weightedPick(mealKey, exclude, rand) {
    const meal = MEALS.find((m) => m.key === mealKey);
    const pool = state.recipes.filter((r) => meal.weights[r.category] && !exclude.has(r.id));
    if (!pool.length) return null;
    let total = 0;
    for (const r of pool) total += meal.weights[r.category];
    let x = rand() * total;
    for (const r of pool) {
      x -= meal.weights[r.category];
      if (x <= 0) return r;
    }
    return pool[pool.length - 1];
  }
  function currentMealKey() {
    const h = new Date().getHours();
    if (h < 10) return 'breakfast';
    if (h < 15) return 'lunch';
    return 'dinner';
  }
  function getToday() {
    const key = dayKey();
    let today = load(KEYS.today, null);
    const allValid = today && today.date === key && today.meals && MEALS.every((m) => state.byId.has(today.meals[m.key]));
    if (allValid) return today;
    today = { date: key, meals: {} };
    const rand = mulberry32(hashStr(key));
    const used = new Set();
    for (const meal of MEALS) {
      let dish = weightedPick(meal.key, used, rand);
      if (!dish) dish = weightedPick(meal.key, new Set(), rand);
      if (dish) {
        today.meals[meal.key] = dish.id;
        used.add(dish.id);
      }
    }
    save(KEYS.today, today);
    return today;
  }
  function rerollMeal(mealKey) {
    const today = getToday();
    const used = new Set();
    for (const meal of MEALS) if (meal.key !== mealKey) used.add(today.meals[meal.key]);
    used.add(today.meals[mealKey]);
    let dish = weightedPick(mealKey, used, Math.random);
    if (!dish) {
      used.delete(today.meals[mealKey]);
      dish = weightedPick(mealKey, used, Math.random);
    }
    if (!dish) dish = weightedPick(mealKey, new Set(), Math.random);
    if (!dish) return;
    today.meals[mealKey] = dish.id;
    save(KEYS.today, today);
    renderToday();
    const meal = MEALS.find((m) => m.key === mealKey);
    showToast(`${meal.label}换成了「${dish.name}」`);
  }
  function rerollAll() {
    const today = getToday();
    const previous = new Set(Object.values(today.meals));
    const used = new Set();
    const next = {};
    for (const meal of MEALS) {
      let dish = weightedPick(meal.key, new Set([...used, ...previous]), Math.random);
      if (!dish) dish = weightedPick(meal.key, used, Math.random);
      if (!dish) dish = weightedPick(meal.key, new Set(), Math.random);
      if (!dish) return;
      next[meal.key] = dish.id;
      used.add(dish.id);
    }
    today.meals = next;
    save(KEYS.today, today);
    renderToday();
    showToast('今日菜单换了一批');
  }

  function renderToday() {
    const today = getToday();
    const curKey = currentMealKey();
    const curMeal = MEALS.find((m) => m.key === curKey);
    const hero = state.byId.get(today.meals[curKey]);
    if (!hero) return;
    const others = MEALS.filter((m) => m.key !== curKey).map((meal) => ({ meal, recipe: state.byId.get(today.meals[meal.key]) }));
    document.body.classList.remove('is-detail');
    view.className = 'view';
    setActiveTab('today');
    const quickCats = ['meat_dish', 'vegetable_dish', 'staple', 'soup', 'breakfast', 'aquatic', 'dessert', 'drink'];
    view.innerHTML = `
      <header class="topbar">
        <div class="brand">
          <div class="brand-mark"><img src="icons/icon-192.png" alt=""></div>
          <div><p class="eyebrow">${displayDate()}</p><h1>今天吃什么</h1></div>
        </div>
        <button class="round-btn" type="button" data-action="reroll-all" aria-label="换一批今日菜单" title="换一批">${ICON.refresh}</button>
      </header>
      <article class="hero-card" aria-label="${curMeal.label}推荐：${esc(hero.name)}">
        <div class="hero-media">
          <a class="hero-media-link" href="#/recipe/${hero.id}" aria-label="查看${esc(hero.name)}做法">${coverHtml(hero)}</a>
          <span class="meal-badge">${curMeal.emoji} ${curMeal.label} · 今日推荐</span>
          <button class="hero-shuffle" type="button" data-action="reroll" data-meal="${curKey}" aria-label="换一个${curMeal.label}推荐">${ICON.refresh}<span>换一换</span></button>
        </div>
        <div class="hero-body">
          <a class="hero-title-link" href="#/recipe/${hero.id}"><h2>${esc(hero.name)}</h2><span class="arrow-circle" aria-hidden="true">→</span></a>
          <div class="meta-row">${stars(hero)}<span class="dot">·</span><span>${hero.calories} 千卡</span><span class="dot">·</span><span>${esc(hero.categoryLabel)}</span></div>
          <p class="hero-desc">${esc(hero.desc)}</p>
          <div class="hero-cta"><a class="primary-btn" href="#/recipe/${hero.id}">看做法</a><small>${curMeal.hint}，<br>从这一口开始。</small></div>
        </div>
      </article>
      <div class="section-head"><h2>今天的另外两顿</h2><span>点圆圈换一换</span></div>
      <div class="meal-list">${others.map(({ meal, recipe }) => `
        <div class="meal-card">
          <a class="meal-link" href="#/recipe/${recipe.id}">
            <span class="meal-thumb">${coverHtml(recipe)}</span>
            <span class="meal-info"><span class="meal-kicker">${meal.emoji} ${meal.label}</span><span class="meal-name">${esc(recipe.name)}</span><span class="meal-meta">${stars(recipe)} · ${recipe.calories} 千卡</span></span>
          </a>
          <button class="swap-btn" type="button" data-action="reroll" data-meal="${meal.key}" aria-label="换一个${meal.label}推荐">${ICON.refresh}</button>
        </div>`).join('')}</div>
      <div class="section-head"><h2>按分类逛逛</h2><span>共 ${state.recipes.length} 道</span></div>
      <div class="chip-row">${quickCats.map((key) => `<button class="chip" type="button" data-action="go-cat" data-cat="${key}">${CAT_EMOJI[key]} ${CAT_LABEL[key]}<span class="chip-count">${state.counts[key] || 0}</span></button>`).join('')}</div>
      <p class="credit-line">菜谱来自开源项目 <a href="https://github.com/Anduin2017/HowToCook" target="_blank" rel="noopener noreferrer">HowToCook · 程序员做饭指南</a><br>所有数据都在你的手机本地，离线也能看。</p>
    `;
  }

  function catChipsHtml(active) {
    const all = [{ key: 'all', label: '全部' }, ...CATS];
    return all.map((c) => {
      const count = c.key === 'all' ? state.recipes.length : (state.counts[c.key] || 0);
      return `<button class="chip${c.key === active ? ' is-active' : ''}" type="button" data-action="set-cat" data-cat="${c.key}">${c.emoji ? c.emoji + ' ' : ''}${c.label}<span class="chip-count">${count}</span></button>`;
    }).join('');
  }
  function recipeCardHtml(r) {
    return `<a class="recipe-card" href="#/recipe/${r.id}">
      <div class="card-cover">${coverHtml(r)}<span class="cat-tag">${esc(r.categoryLabel)}</span></div>
      <div class="card-body"><h3>${esc(r.name)}</h3><div class="card-meta">${stars(r)} · ${r.calories} 千卡</div></div>
    </a>`;
  }
  function renderRecipes() {
    document.body.classList.remove('is-detail');
    view.className = 'view';
    setActiveTab('recipes');
    const ex = state.explore;
    view.innerHTML = `
      <header class="page-head">
        <p class="eyebrow">菜谱库 · ${state.recipes.length} 道</p>
        <h1>想吃点什么？</h1>
        <p class="lede">来自《程序员做饭指南》，搜菜名或食材都能找到。</p>
      </header>
      <label class="search-box">${ICON.search}<input id="searchInput" type="search" value="${esc(ex.q)}" placeholder="搜菜名或食材，比如 番茄、鸡蛋" autocomplete="off" enterkeyhint="search" aria-label="搜索菜名或食材"></label>
      <div class="chip-row" id="catChips">${catChipsHtml(ex.cat)}</div>
      <div class="results-head"><span id="resultCount"></span></div>
      <div class="recipe-grid" id="recipeGrid"></div>
      <div class="load-more-wrap" id="loadMoreWrap"></div>
    `;
    renderRecipesResults();
  }
  function filteredRecipes() {
    const ex = state.explore;
    let list = ex.cat === 'all' ? state.recipes : state.recipes.filter((r) => r.category === ex.cat);
    const q = ex.q.trim().toLowerCase();
    if (q) {
      const terms = q.split(/\s+/);
      list = list.filter((r) => terms.every((term) => r._hay.includes(term)));
      list = list.slice().sort((a, b) => {
        const an = a.name.toLowerCase();
        const bn = b.name.toLowerCase();
        const score = (n) => (n.startsWith(q) ? 0 : n.includes(q) ? 1 : 2);
        return score(an) - score(bn) || a.name.localeCompare(b.name, 'zh-Hans-CN');
      });
    }
    return list;
  }
  function renderRecipesResults() {
    const list = filteredRecipes();
    const ex = state.explore;
    const visible = list.slice(0, ex.limit);
    const count = $('#resultCount');
    if (count) {
      const q = ex.q.trim();
      count.textContent = q ? `“${q}” · 找到 ${list.length} 道` : `${ex.cat === 'all' ? '全部' : CAT_LABEL[ex.cat]} · ${list.length} 道`;
    }
    const grid = $('#recipeGrid');
    if (grid) {
      grid.innerHTML = visible.length ? visible.map(recipeCardHtml).join('') : `<div class="empty-card" style="grid-column:1/-1"><div class="empty-emoji">🥣</div><h3>没有找到相关菜谱</h3><p>换个关键词试试，或者清空搜索看看全部菜谱。</p><button class="ghost-btn" type="button" data-action="clear-search">清空搜索</button></div>`;
    }
    const more = $('#loadMoreWrap');
    if (more) more.innerHTML = list.length > visible.length ? `<button class="ghost-btn" type="button" data-action="more">显示更多（还有 ${list.length - visible.length} 道）</button>` : '';
  }

  function favRowHtml(r) {
    return `<div class="fav-row">
      <a class="fav-link" href="#/recipe/${r.id}">
        <span class="fav-thumb">${coverHtml(r)}</span>
        <span class="fav-info"><h3>${esc(r.name)}</h3><p>${esc(r.categoryLabel)} · ${r.calories} 千卡 · ${'★'.repeat(r.difficulty)}</p></span>
      </a>
      <button class="icon-btn" type="button" data-action="fav" data-fav-id="${r.id}" aria-pressed="true" aria-label="取消收藏 ${esc(r.name)}">${ICON.heart}</button>
    </div>`;
  }
  function renderMine() {
    document.body.classList.remove('is-detail');
    view.className = 'view';
    setActiveTab('mine');
    const favs = Array.from(state.fav).reverse().map((id) => state.byId.get(id)).filter(Boolean);
    const recent = state.recent.map((id) => state.byId.get(id)).filter(Boolean).slice(0, 12);
    view.innerHTML = `
      <header class="page-head">
        <p class="eyebrow">我的小厨房</p>
        <h1>把想吃的都收好</h1>
        <p class="lede">收藏和浏览记录只保存在这台手机上。</p>
      </header>
      <div class="stat-row">
        <div class="stat-card"><strong>${favs.length}</strong><span>我的收藏</span></div>
        <div class="stat-card"><strong>${recent.length}</strong><span>最近看过</span></div>
        <div class="stat-card"><strong>${state.recipes.length}</strong><span>全部菜谱</span></div>
      </div>
      <div class="section-head"><h2>我的收藏</h2><span>${favs.length ? favs.length + ' 道' : ''}</span></div>
      ${favs.length ? `<div class="fav-list">${favs.map(favRowHtml).join('')}</div>` : `<div class="empty-card"><div class="empty-emoji">🍳</div><h3>还没有收藏</h3><p>看到想做的菜，点一下 ♡ 就会出现在这里。</p><a class="primary-btn" href="#/recipes">去逛菜谱</a></div>`}
      ${recent.length ? `<div class="section-head"><h2>最近看过</h2><span>${recent.length} 道</span></div><div class="recent-scroll">${recent.map((r) => `<a class="recent-item" href="#/recipe/${r.id}"><div class="recent-cover">${coverHtml(r)}</div><p class="recent-name">${esc(r.name)}</p></a>`).join('')}</div>` : ''}
      <div class="about-card">
        <h2>🍚 关于菜谱</h2>
        <p>菜谱文字与图片来自开源项目 <a href="https://github.com/Anduin2017/HowToCook" target="_blank" rel="noopener noreferrer">HowToCook · 程序员做饭指南</a>，遵循 Unlicense。每日推荐、搜索、收藏与「今天吃什么」由本应用提供。</p>
        <div class="about-meta"><span>${state.recipes.length} 道菜谱</span><span>${state.recipes.filter((r) => r.cover).length} 张实拍图</span><span>数据版本 2026-12-28</span></div>
      </div>
    `;
  }

  function addRecent(id) {
    state.recent = [id, ...state.recent.filter((x) => x !== id)].slice(0, 12);
    save(KEYS.recent, state.recent);
  }
  function updateStepProgress() {
    const detail = state.detail;
    const recipe = state.byId.get(detail.id);
    if (!recipe) return;
    let total = 0;
    let done = 0;
    recipe.steps.forEach((step, i) => {
      if (!step.heading) {
        total++;
        if (detail.steps.has(i)) done++;
      }
    });
    const bar = $('#stepBar');
    const count = $('#stepCount');
    if (bar) bar.style.width = total ? `${Math.round((done / total) * 100)}%` : '0%';
    if (count) count.textContent = `${done} / ${total}`;
  }
  function renderDetail(id) {
    const r = state.byId.get(id);
    if (!r) {
      document.body.classList.remove('is-detail');
      view.className = 'view';
      setActiveTab(null);
      view.innerHTML = `<div class="empty-card" style="margin-top:24px"><div class="empty-emoji">🥢</div><h3>没找到这道菜</h3><p>它可能从菜单里走丢了，回车谱库再逛逛吧。</p><a class="primary-btn" href="#/recipes">回车谱库</a></div>`;
      return;
    }
    if (state.detail.id !== id) state.detail = { id, ing: new Set(), steps: new Set() };
    addRecent(id);
    document.body.classList.add('is-detail');
    view.className = 'view view--detail';
    setActiveTab(null);
    const fav = state.fav.has(id);
    let stepNumber = 0;
    const stepsHtml = r.steps.map((step, i) => {
      if (step.heading) return `<h3 class="step-heading">${esc(step.heading)}</h3>`;
      stepNumber++;
      const notes = step.notes && step.notes.length ? `<span class="step-notes">${step.notes.map((n) => `<span>${esc(n)}</span>`).join('')}</span>` : '';
      return `<button class="step-item" type="button" data-action="check-step" data-i="${i}" aria-pressed="${state.detail.steps.has(i)}"><span class="step-num">${stepNumber}</span><span class="step-content"><span class="step-text">${esc(step.text)}</span>${notes}</span></button>`;
    }).join('');
    const stepsTotal = r.steps.filter((s) => !s.heading).length;
    view.innerHTML = `
      <article class="detail">
        <div class="detail-hero">
          ${coverHtml(r)}
          <div class="detail-topbar">
            <button class="round-btn round-btn--glass" type="button" data-action="back" aria-label="返回">${ICON.back}</button>
            <button class="round-btn round-btn--glass" type="button" data-action="fav" data-fav-id="${r.id}" aria-pressed="${fav}" aria-label="${fav ? '取消收藏' : '收藏'}">${ICON.heart}</button>
          </div>
        </div>
        <div class="detail-body">
          <span class="detail-kicker">${CAT_EMOJI[r.category] || '🍽️'} ${esc(r.categoryLabel)}</span>
          <h1 class="detail-title">${esc(r.name)}</h1>
          <div class="detail-meta">${stars(r)}<span>难度 ${r.difficulty}/5</span><span class="dot">·</span><span>${r.calories} 千卡</span></div>
          <p class="detail-desc">${esc(r.desc)}</p>
          <section class="detail-section">
            <h2>必备原料和工具 <small>${r.ingredients.length} 项</small></h2>
            <div class="check-list">${r.ingredients.map((item, i) => `<button class="check-row" type="button" data-action="check-ing" data-i="${i}" aria-pressed="${state.detail.ing.has(i)}"><span class="check-box">${ICON.check}</span><span class="check-text">${esc(item)}</span></button>`).join('')}</div>
          </section>
          <section class="detail-section">
            <h2>用量参考</h2>
            <div class="calc-list">${r.calc.map((line) => `<p>${esc(line)}</p>`).join('')}</div>
          </section>
          <section class="detail-section">
            <h2>做法步骤 <small>${stepsTotal} 步</small></h2>
            <div class="steps-progress"><span>跟着做</span><div class="progress-track"><span id="stepBar"></span></div><span id="stepCount">0 / ${stepsTotal}</span></div>
            ${stepsHtml}
          </section>
          ${r.tips.length ? `<section class="detail-section"><h2>小贴士</h2><ul class="tip-list">${r.tips.map((tip) => `<li>${esc(tip)}</li>`).join('')}</ul></section>` : ''}
          <p class="source-line">菜谱原文：<a href="${esc(r.sourceUrl)}" target="_blank" rel="noopener noreferrer">HowToCook · ${esc(r.name)} ↗</a></p>
        </div>
        <div class="detail-actions">
          <button class="btn-ghost" type="button" data-action="fav" data-fav-id="${r.id}" aria-pressed="${fav}" aria-label="${fav ? '取消收藏' : '收藏'}">${ICON.heart}<span class="fav-text">${fav ? '已收藏' : '收藏'}</span></button>
          <button class="btn-primary" type="button" data-action="open-sheet">加入今日菜单</button>
        </div>
      </article>
    `;
    updateStepProgress();
  }

  function toggleFav(id) {
    if (state.fav.has(id)) state.fav.delete(id); else state.fav.add(id);
    save(KEYS.fav, Array.from(state.fav));
    const on = state.fav.has(id);
    document.querySelectorAll(`[data-fav-id="${id}"]`).forEach((btn) => {
      btn.setAttribute('aria-pressed', String(on));
      btn.setAttribute('aria-label', on ? '取消收藏' : '收藏');
      const text = btn.querySelector('.fav-text');
      if (text) text.textContent = on ? '已收藏' : '收藏';
    });
    showToast(on ? '已收藏，可在「我的」里找到' : '已取消收藏');
    if (routeKind() === 'mine') renderMine();
  }
  function toggleCheck(kind, index) {
    const set = kind === 'ing' ? state.detail.ing : state.detail.steps;
    if (set.has(index)) set.delete(index); else set.add(index);
    const el = view.querySelector(`[data-action="${kind === 'ing' ? 'check-ing' : 'check-step'}"][data-i="${index}"]`);
    if (el) el.setAttribute('aria-pressed', String(set.has(index)));
    if (kind === 'step') {
      updateStepProgress();
      const recipe = state.byId.get(state.detail.id);
      if (recipe) {
        const total = recipe.steps.filter((s) => !s.heading).length;
        const done = recipe.steps.reduce((n, s, i) => n + (!s.heading && set.has(i) ? 1 : 0), 0);
        if (total > 0 && done === total) showToast('全部步骤打卡完成，开饭啦 🎉');
      }
    }
  }
  function openMealSheet() {
    const id = state.detail.id;
    const recipe = state.byId.get(id);
    if (!recipe) return;
    const today = getToday();
    sheetEl.innerHTML = `
      <div class="sheet-backdrop" data-action="close-sheet"></div>
      <div class="sheet-panel" role="dialog" aria-modal="true" aria-labelledby="sheetTitle">
        <div class="sheet-handle" aria-hidden="true"></div>
        <h2 class="sheet-title" id="sheetTitle">加入今天的哪一餐？</h2>
        <p class="sheet-sub">「${esc(recipe.name)}」会替换掉对应餐次的推荐。</p>
        <div class="sheet-list">${MEALS.map((m) => {
          const cur = state.byId.get(today.meals[m.key]);
          return `<button class="sheet-option" type="button" data-action="assign-meal" data-meal="${m.key}"><span class="sheet-option-icon" aria-hidden="true">${m.emoji}</span><span class="sheet-option-main"><strong>${m.label}</strong><span class="sheet-option-current">现在：${esc(cur ? cur.name : '未选择')}</span></span><span class="sheet-option-arrow" aria-hidden="true">→</span></button>`;
        }).join('')}</div>
        <button class="sheet-cancel" type="button" data-action="close-sheet">先不用了</button>
      </div>`;
    sheetEl.hidden = false;
    document.body.classList.add('sheet-open');
    toastEl.classList.remove('show');
    const first = sheetEl.querySelector('.sheet-option');
    if (first) first.focus({ preventScroll: true });
  }
  function closeSheet() {
    sheetEl.hidden = true;
    sheetEl.innerHTML = '';
    document.body.classList.remove('sheet-open');
  }
  function assignMeal(mealKey) {
    const id = state.detail.id;
    const today = getToday();
    today.meals[mealKey] = id;
    save(KEYS.today, today);
    const meal = MEALS.find((m) => m.key === mealKey);
    closeSheet();
    showToast(`已设为今天的${meal.label}`);
  }

  function routeKind() {
    const h = location.hash || '#/today';
    if (h.startsWith('#/recipe/')) return 'detail';
    if (h.startsWith('#/recipes')) return 'recipes';
    if (h.startsWith('#/mine')) return 'mine';
    return 'today';
  }
  function router() {
    if (routeKind() === 'detail') {
      renderDetail(decodeURIComponent(location.hash.slice('#/recipe/'.length)));
    } else if (routeKind() === 'recipes') {
      renderRecipes();
    } else if (routeKind() === 'mine') {
      renderMine();
    } else {
      renderToday();
    }
  }

  view.addEventListener('click', (event) => {
    const el = event.target.closest('[data-action]');
    if (!el) return;
    const action = el.dataset.action;
    if (action === 'reroll') rerollMeal(el.dataset.meal);
    else if (action === 'reroll-all') rerollAll();
    else if (action === 'go-cat') {
      state.explore = { q: '', cat: el.dataset.cat, limit: 24 };
      if (routeKind() === 'recipes') renderRecipes(); else location.hash = '#/recipes';
    } else if (action === 'set-cat') {
      state.explore.cat = el.dataset.cat;
      state.explore.limit = 24;
      const chips = $('#catChips');
      if (chips) chips.innerHTML = catChipsHtml(state.explore.cat);
      renderRecipesResults();
    } else if (action === 'more') {
      state.explore.limit += 24;
      renderRecipesResults();
    } else if (action === 'clear-search') {
      state.explore.q = '';
      state.explore.limit = 24;
      const input = $('#searchInput');
      if (input) input.value = '';
      renderRecipesResults();
      if (input) input.focus();
    } else if (action === 'fav') {
      toggleFav(el.dataset.favId);
    } else if (action === 'check-ing') {
      toggleCheck('ing', Number(el.dataset.i));
    } else if (action === 'check-step') {
      toggleCheck('step', Number(el.dataset.i));
    } else if (action === 'back') {
      if (history.length > 1) history.back(); else location.hash = '#/recipes';
    } else if (action === 'open-sheet') {
      openMealSheet();
    } else if (action === 'close-sheet') {
      closeSheet();
    } else if (action === 'assign-meal') {
      assignMeal(el.dataset.meal);
    }
  });
  view.addEventListener('input', (event) => {
    if (event.target && event.target.id === 'searchInput') {
      state.explore.q = event.target.value;
      state.explore.limit = 24;
      renderRecipesResults();
    }
  });
  sheetEl.addEventListener('click', (event) => {
    const el = event.target.closest('[data-action]');
    if (!el) return;
    if (el.dataset.action === 'close-sheet') closeSheet();
    else if (el.dataset.action === 'assign-meal') assignMeal(el.dataset.meal);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !sheetEl.hidden) closeSheet();
  });
  window.addEventListener('hashchange', () => {
    closeSheet();
    window.scrollTo(0, 0);
    router();
  });

  async function init() {
    try {
      const response = await fetch('data/recipes.json');
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      state.recipes = await response.json();
    } catch (error) {
      view.innerHTML = `<div class="empty-card" style="margin-top:24px"><div class="empty-emoji">🍳</div><h3>菜单加载失败</h3><p>请确认是用网页服务器打开本应用，或检查 data/recipes.json 是否存在，然后刷新重试。</p><button class="primary-btn" type="button" onclick="location.reload()">再试一次</button></div>`;
      return;
    }
    state.recipes.forEach((r) => {
      state.byId.set(r.id, r);
      state.counts[r.category] = (state.counts[r.category] || 0) + 1;
      r._hay = `${r.name} ${r.categoryLabel} ${r.desc} ${r.ingredients.join(' ')} ${r.calc.join(' ')}`.toLowerCase();
    });
    state.fav = new Set(load(KEYS.fav, []).filter((id) => state.byId.has(id)));
    state.recent = load(KEYS.recent, []).filter((id) => state.byId.has(id)).slice(0, 12);
    if (!location.hash || location.hash === '#/' || location.hash === '#') history.replaceState(null, '', '#/today');
    router();
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }
  init();
})();
