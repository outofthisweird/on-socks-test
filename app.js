/* On Socks Concentric Archive & Curved Arc Showcase
 * - All 33 color variants laid out radially across 4 static concentric category rings
 * - Compact sock scale, zero shadows, toe pointing toward ring center
 * - Click any ring or sock -> smooth zoom into curved product arc (White/Ivory default)
 * - Circular color chips below flip in 3D to reveal scannable SKU QR
 * - Horizontal drag / swipe / wheel / arrow keys to explore; tap outside or Esc to return
 */
(function () {
  'use strict';

  const { categories } = window.SOCK_CATALOG;
  const { createQrSvg } = window.SockQr;

  const appEl = document.getElementById('app');
  const stageEl = document.getElementById('stage');
  const ringsSvg = document.getElementById('rings-svg');
  const socksLayer = document.getElementById('socks-layer');
  const sideCatList = document.getElementById('side-cat-list');

  const activeHeader = document.getElementById('active-header');
  const activeName = document.getElementById('active-name');
  const activeColor = document.getElementById('active-color');

  const arcNav = document.getElementById('arc-nav');
  const btnArcPrev = document.getElementById('btn-arc-prev');
  const btnArcNext = document.getElementById('btn-arc-next');

  const swatchDock = document.getElementById('swatch-dock');
  const swatchRow = document.getElementById('swatch-row');
  const liveAnnouncer = document.getElementById('live-announcer');

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = reducedMotionQuery.matches;
  reducedMotionQuery.addEventListener('change', (e) => {
    reducedMotion = e.matches;
  });

  // Radial layout indexed by ringIndex (0 = innermost, 3 = outermost)
  // Smaller, gallery-like scale with clean equal ring intervals and ultra-slow turntable rotation
  const RING_RADIUS_FRACS = [0.105, 0.198, 0.295, 0.395];
  const RING_SOCK_SCALES = [0.052, 0.055, 0.059, 0.063];
  const RING_BASE_ANGLES = [0, Math.PI / 3, 0, 0];
  // Calm, uniform clockwise drift (rad/s — ~4 to 5 minutes per full revolution)
  const RING_ORBIT_SPEEDS = [0.026, 0.023, 0.020, 0.017];

  let vw = window.innerWidth;
  let vh = window.innerHeight;
  let stageCx = vw * 0.5;
  let stageCy = vh * 0.5;
  let minDim = Math.min(vw, vh);

  function updateViewport() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    stageCx = vw * 0.5;
    stageCy = vh * 0.505;
    minDim = Math.min(vw, vh);
  }
  updateViewport();

  const state = {
    mode: 'overview', // 'overview' | 'arc'
    zoom: 0,
    zoomTarget: 0,
    activeCatIdx: 0,
    hoveredCatIdx: -1,

    ringAngles: categories.map((cat) => RING_BASE_ANGLES[cat.ringIndex] || 0),

    arcPos: 0,
    arcTarget: 0,
    arcVelocity: 0,
    isDragging: false,
    snappedProdIdx: 0,

    selectedVariantByProduct: new Map(),
    flippedVariantIdx: -1,
  };

  function getSelectedVariantIdx(product) {
    return state.selectedVariantByProduct.get(product.id) ?? 0;
  }

  function wrapIndex(i, n) {
    return ((i % n) + n) % n;
  }

  function shortestLoopDelta(idx, pos, n) {
    if (n <= 1) return 0;
    let d = (idx - pos) % n;
    if (d > n / 2) d -= n;
    if (d < -n / 2) d += n;
    if (n === 2 && Math.abs(Math.abs(d) - 1) < 1e-6) {
      d = 1;
    }
    return d;
  }

  function normalizeAngle(rad) {
    let a = rad % (Math.PI * 2);
    if (a > Math.PI) a -= Math.PI * 2;
    if (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function announce(msg) {
    liveAnnouncer.textContent = '';
    requestAnimationFrame(() => {
      liveAnnouncer.textContent = msg;
    });
  }

  // ---------------- Build Scene DOM ----------------
  const svgNS = 'http://www.w3.org/2000/svg';
  const ringTrackEls = [];
  const ringHitEls = [];
  const arcGuideEl = document.createElementNS(svgNS, 'circle');
  arcGuideEl.setAttribute('class', 'ring-track is-arc-guide');
  arcGuideEl.style.opacity = '0';

  const sideCatBtns = [];
  // All 33 variant nodes laid out in overview; variantIdx === 0 doubles as the product hero in arc mode
  const sockNodes = [];
  // Per-category total variant count for even radial distribution
  const catVariantTotals = [];

  function buildSceneDom() {
    // 1. SVG Rings (outer to inner so inner hit bands take priority)
    const sortedForHit = categories
      .map((cat, catIdx) => ({ cat, catIdx }))
      .sort((a, b) => b.cat.ringIndex - a.cat.ringIndex);

    for (const { catIdx } of sortedForHit) {
      const track = document.createElementNS(svgNS, 'circle');
      track.setAttribute('class', 'ring-track');
      ringsSvg.appendChild(track);
      ringTrackEls[catIdx] = track;

      const hit = document.createElementNS(svgNS, 'circle');
      hit.setAttribute('class', 'ring-hit');
      hit.dataset.catIdx = String(catIdx);
      hit.addEventListener('pointerenter', () => setHoveredCat(catIdx));
      hit.addEventListener('pointerleave', () => {
        if (state.hoveredCatIdx === catIdx) setHoveredCat(-1);
      });
      hit.addEventListener('click', (e) => {
        if (state.mode !== 'overview') return;
        e.stopPropagation();
        enterCategory(catIdx, pickClosestTopProduct(catIdx));
      });
      ringsSvg.appendChild(hit);
      ringHitEls[catIdx] = hit;
    }
    ringsSvg.appendChild(arcGuideEl);

    // 2. Sock sprite buttons — one node per color variant (all 33 socks visible in overview)
    categories.forEach((cat, catIdx) => {
      let ringSlot = 0;
      const totalVariants = cat.products.reduce((sum, p) => sum + p.variants.length, 0);
      catVariantTotals[catIdx] = totalVariants;

      cat.products.forEach((product, prodIdx) => {
        product.variants.forEach((variant, variantIdx) => {
          const slotIdx = ringSlot++;
          const isPrimary = variantIdx === 0;

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'sock-node';
          btn.setAttribute('aria-label', `${product.name} — ${variant.color} (${cat.name})`);

          const img = document.createElement('img');
          img.className = 'sock-img';
          img.src = variant.image;
          img.alt = `${product.name} — ${variant.color}`;
          img.draggable = false;
          img.decoding = 'async';

          btn.appendChild(img);
          socksLayer.appendChild(btn);

          const node = {
            catIdx,
            prodIdx,
            variantIdx,
            slotIdx,
            totalInRing: totalVariants,
            isPrimary,
            product,
            variant,
            el: btn,
            img,
          };
          sockNodes.push(node);

          btn.addEventListener('pointerenter', () => {
            if (state.mode === 'overview') setHoveredCat(catIdx);
          });
          btn.addEventListener('pointerleave', () => {
            if (state.mode === 'overview' && state.hoveredCatIdx === catIdx) {
              setHoveredCat(-1);
            }
          });
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (dragMoved) return;
            if (state.mode === 'overview') {
              enterCategory(catIdx, prodIdx);
            } else if (state.activeCatIdx === catIdx && isPrimary) {
              const n = cat.products.length;
              const currentIdx = wrapIndex(Math.round(state.arcTarget), n);
              if (prodIdx !== currentIdx) {
                const delta = shortestLoopDelta(prodIdx, state.arcTarget, n);
                state.arcTarget += delta;
                state.arcVelocity = 0;
                updateSnappedProduct(prodIdx, true);
              }
            }
          });
        });
      });
    });

    // 3. Left category list
    categories.forEach((cat, catIdx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cat-rail-btn';
      btn.textContent = cat.name;
      btn.addEventListener('pointerenter', () => {
        if (state.mode === 'overview') setHoveredCat(catIdx);
      });
      btn.addEventListener('pointerleave', () => {
        if (state.mode === 'overview' && state.hoveredCatIdx === catIdx) setHoveredCat(-1);
      });
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        selectCategoryFromNav(catIdx);
      });
      sideCatList.appendChild(btn);
      sideCatBtns[catIdx] = btn;
    });
  }

  function setHoveredCat(catIdx) {
    state.hoveredCatIdx = catIdx;
    categories.forEach((_, i) => {
      const isHov = i === catIdx && state.mode === 'overview';
      ringTrackEls[i].classList.toggle('is-hovered', isHov);
      sideCatBtns[i].classList.toggle('is-hovered', isHov);
    });
  }

  function pickClosestTopProduct(catIdx) {
    const baseAngle = state.ringAngles[catIdx];
    const total = catVariantTotals[catIdx] || 1;
    let bestProdIdx = 0;
    let bestDist = Infinity;
    for (const node of sockNodes) {
      if (node.catIdx !== catIdx) continue;
      const a = normalizeAngle(baseAngle + (node.slotIdx * Math.PI * 2) / total);
      const dist = Math.abs(a);
      if (dist < bestDist) {
        bestDist = dist;
        bestProdIdx = node.prodIdx;
      }
    }
    return bestProdIdx;
  }

  // ---------------- Mode & Category Transitions ----------------
  function enterCategory(catIdx, focusProdIdx = 0) {
    setHoveredCat(-1);

    // Restore previous category's primary images back to default variant 0
    resetCategoryPrimaryImages(state.activeCatIdx);

    const cat = categories[catIdx];
    state.activeCatIdx = catIdx;
    state.mode = 'arc';
    state.zoomTarget = 1;
    state.arcPos = focusProdIdx;
    state.arcTarget = focusProdIdx;
    state.arcVelocity = 0;
    state.snappedProdIdx = focusProdIdx;
    state.flippedVariantIdx = -1;

    // Default to White/Ivory (variant index 0) when entering arc mode
    resetCategoryPrimaryImages(catIdx);

    appEl.dataset.mode = 'arc';
    updateChromeUi();
    renderActiveProductUi();
    announce(`${cat.name} ${cat.products[focusProdIdx].name}`);
  }

  function resetCategoryPrimaryImages(catIdx) {
    const cat = categories[catIdx];
    if (!cat) return;
    cat.products.forEach((p) => {
      state.selectedVariantByProduct.set(p.id, 0);
      syncProductImage(catIdx, p, 0, false);
    });
  }

  function exitToOverview() {
    if (state.mode === 'overview') return;
    // Restore default variant 0 on primary nodes so overview shows every colorway once cleanly
    resetCategoryPrimaryImages(state.activeCatIdx);

    state.mode = 'overview';
    state.zoomTarget = 0;
    state.flippedVariantIdx = -1;
    state.arcVelocity = 0;
    appEl.dataset.mode = 'overview';
    updateChromeUi();
    activeHeader.classList.remove('is-visible');
    activeHeader.setAttribute('aria-hidden', 'true');
    swatchDock.classList.remove('is-visible');
    swatchDock.setAttribute('aria-hidden', 'true');
    arcNav.classList.remove('is-visible');
    arcNav.setAttribute('aria-hidden', 'true');
    announce('전체 동심원 보기');
  }

  function selectCategoryFromNav(catIdx) {
    if (state.mode === 'overview') {
      enterCategory(catIdx, 0);
      return;
    }
    if (catIdx === state.activeCatIdx) return;

    state.zoom = Math.min(state.zoom, 0.32);
    enterCategory(catIdx, 0);
  }

  function updateChromeUi() {
    const isArc = state.mode === 'arc';
    sideCatBtns.forEach((btn, i) => {
      btn.classList.toggle('is-active', isArc && i === state.activeCatIdx);
      btn.setAttribute('aria-current', isArc && i === state.activeCatIdx ? 'true' : 'false');
    });
  }

  // ---------------- Active Product & Color Chip 3D Flip QR ----------------
  function swatchBackground(colors) {
    if (!colors || colors.length === 0) return '#e5e5e5';
    if (colors.length === 1) return colors[0];
    if (colors.length === 2) {
      return `linear-gradient(135deg, ${colors[0]} 0% 50%, ${colors[1]} 50% 100%)`;
    }
    return `linear-gradient(135deg, ${colors[0]} 0% 34%, ${colors[1]} 34% 67%, ${colors[2]} 67% 100%)`;
  }

  function syncProductImage(catIdx, product, variantIdx, animateSwap = true) {
    const node = sockNodes.find(
      (n) => n.catIdx === catIdx && n.isPrimary && n.product.id === product.id
    );
    if (!node) return;
    const variant = product.variants[variantIdx] || product.variants[0];
    if (node.img.getAttribute('src') === variant.image) return;

    if (!animateSwap || reducedMotion) {
      node.img.src = variant.image;
      node.img.alt = `${product.name} — ${variant.color}`;
      return;
    }

    node.img.classList.add('is-swapping');
    window.setTimeout(() => {
      node.img.src = variant.image;
      node.img.alt = `${product.name} — ${variant.color}`;
      node.img.classList.remove('is-swapping');
    }, 85);
  }

  function updateSnappedProduct(prodIdx, resetFlip) {
    const cat = categories[state.activeCatIdx];
    const safeIdx = wrapIndex(prodIdx, cat.products.length);
    const changed = safeIdx !== state.snappedProdIdx;
    state.snappedProdIdx = safeIdx;
    if (changed || resetFlip) {
      state.flippedVariantIdx = -1;
      const prod = cat.products[safeIdx];
      if (changed) {
        state.selectedVariantByProduct.set(prod.id, 0);
        syncProductImage(state.activeCatIdx, prod, 0, false);
      }
      renderActiveProductUi();
    }
  }

  function renderActiveProductUi() {
    if (state.mode !== 'arc') return;
    const cat = categories[state.activeCatIdx];
    const product = cat.products[state.snappedProdIdx];
    const selectedVarIdx = getSelectedVariantIdx(product);
    const variant = product.variants[selectedVarIdx] || product.variants[0];

    activeName.textContent = product.name;
    activeColor.textContent = variant.color;

    activeHeader.classList.add('is-visible');
    activeHeader.setAttribute('aria-hidden', 'false');
    swatchDock.classList.add('is-visible');
    swatchDock.setAttribute('aria-hidden', 'false');

    const hasSiblings = cat.products.length > 1;
    arcNav.classList.toggle('is-visible', hasSiblings);
    arcNav.setAttribute('aria-hidden', hasSiblings ? 'false' : 'true');

    swatchRow.innerHTML = '';
    product.variants.forEach((v, vIdx) => {
      const isSelected = vIdx === selectedVarIdx;
      const isFlipped = vIdx === state.flippedVariantIdx;

      const chipBtn = document.createElement('button');
      chipBtn.type = 'button';
      chipBtn.className = `chip-btn${isSelected ? ' is-selected' : ''}${isFlipped ? ' is-flipped' : ''}`;
      chipBtn.setAttribute('aria-pressed', isFlipped ? 'true' : 'false');
      chipBtn.setAttribute(
        'aria-label',
        isFlipped ? `${v.color} QR (${v.sku})` : `${v.color} 선택 및 QR (${v.sku})`
      );

      const inner = document.createElement('span');
      inner.className = 'chip-inner';

      const front = document.createElement('span');
      front.className = 'chip-face chip-front';
      const swatch = document.createElement('span');
      swatch.className = 'chip-swatch';
      swatch.style.background = swatchBackground(v.swatch);
      front.appendChild(swatch);

      const back = document.createElement('span');
      back.className = 'chip-face chip-back';
      const qrBox = document.createElement('span');
      qrBox.className = 'chip-qr';
      qrBox.innerHTML = createQrSvg(v.sku, `${product.name} ${v.color} SKU ${v.sku}`);
      back.appendChild(qrBox);

      inner.appendChild(front);
      inner.appendChild(back);
      chipBtn.appendChild(inner);

      chipBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        handleChipClick(product, vIdx);
      });

      swatchRow.appendChild(chipBtn);
    });
  }

  function handleChipClick(product, vIdx) {
    const prevSelected = getSelectedVariantIdx(product);
    const wasFlipped = state.flippedVariantIdx === vIdx;

    state.selectedVariantByProduct.set(product.id, vIdx);
    syncProductImage(state.activeCatIdx, product, vIdx, prevSelected !== vIdx);

    if (prevSelected !== vIdx) {
      state.flippedVariantIdx = vIdx;
    } else {
      state.flippedVariantIdx = wasFlipped ? -1 : vIdx;
    }

    const v = product.variants[vIdx];
    activeColor.textContent = v.color;

    const chipBtns = swatchRow.querySelectorAll('.chip-btn');
    chipBtns.forEach((el, idx) => {
      const sel = idx === vIdx;
      const flp = idx === state.flippedVariantIdx;
      el.classList.toggle('is-selected', sel);
      el.classList.toggle('is-flipped', flp);
      el.setAttribute('aria-pressed', flp ? 'true' : 'false');
    });

    announce(state.flippedVariantIdx === vIdx ? `${v.color} SKU ${v.sku} QR` : v.color);
  }

  // ---------------- Arc Controls & Pointer Interaction ----------------
  btnArcPrev.addEventListener('click', (e) => {
    e.stopPropagation();
    stepArc(-1);
  });

  btnArcNext.addEventListener('click', (e) => {
    e.stopPropagation();
    stepArc(1);
  });

  function stepArc(dir) {
    if (state.mode !== 'arc') return;
    const cat = categories[state.activeCatIdx];
    if (cat.products.length <= 1) return;
    state.arcTarget = Math.round(state.arcTarget) + dir;
    state.arcVelocity = 0;
    updateSnappedProduct(state.arcTarget, true);
  }

  let pointerDown = false;
  let pointerId = null;
  let downX = 0;
  let downY = 0;
  let lastX = 0;
  let lastTime = 0;
  let dragMoved = false;
  let downStartedOnBackdrop = false;

  stageEl.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (
      e.target.closest('.swatch-dock') ||
      e.target.closest('.arc-arrow') ||
      e.target.closest('.top-bar')
    ) {
      return;
    }

    pointerDown = true;
    pointerId = e.pointerId;
    downX = e.clientX;
    downY = e.clientY;
    lastX = e.clientX;
    lastTime = performance.now();
    dragMoved = false;
    downStartedOnBackdrop = !e.target.closest('.sock-node');

    if (state.mode === 'arc') {
      state.isDragging = true;
      state.arcVelocity = 0;
      stageEl.classList.add('is-dragging');
    }
  });

  window.addEventListener('pointermove', (e) => {
    if (!pointerDown || e.pointerId !== pointerId) return;
    const dxTotal = e.clientX - downX;
    const dyTotal = e.clientY - downY;
    if (Math.hypot(dxTotal, dyTotal) > 8) {
      dragMoved = true;
    }

    if (state.mode === 'arc') {
      const cat = categories[state.activeCatIdx];
      if (cat.products.length > 1) {
        const now = performance.now();
        const dt = Math.max(0.004, (now - lastTime) / 1000);
        const dx = e.clientX - lastX;
        const stepPx = Math.max(210, Math.min(vw * 0.28, 340));
        const deltaIdx = -dx / stepPx;

        state.arcPos += deltaIdx;
        state.arcTarget = state.arcPos;
        state.arcVelocity = deltaIdx / dt;

        lastX = e.clientX;
        lastTime = now;

        const nearest = wrapIndex(Math.round(state.arcPos), cat.products.length);
        if (nearest !== state.snappedProdIdx) {
          updateSnappedProduct(nearest, false);
        }
      }
    }
  });

  window.addEventListener('pointerup', (e) => {
    if (!pointerDown || e.pointerId !== pointerId) return;
    pointerDown = false;
    pointerId = null;

    if (state.mode === 'arc') {
      state.isDragging = false;
      stageEl.classList.remove('is-dragging');

      if (!dragMoved && downStartedOnBackdrop) {
        exitToOverview();
        return;
      }

      if (dragMoved) {
        const cat = categories[state.activeCatIdx];
        if (cat.products.length > 1) {
          const momentum = Math.max(-1.6, Math.min(1.6, state.arcVelocity * 0.16));
          state.arcTarget = Math.round(state.arcPos + momentum);
          state.arcVelocity = 0;
          updateSnappedProduct(state.arcTarget, false);
        }
        window.setTimeout(() => {
          dragMoved = false;
        }, 0);
      }
    }
  });

  window.addEventListener('pointercancel', () => {
    pointerDown = false;
    pointerId = null;
    state.isDragging = false;
    stageEl.classList.remove('is-dragging');
  });

  let wheelSnapTimer = null;
  stageEl.addEventListener(
    'wheel',
    (e) => {
      if (state.mode !== 'arc') return;
      const cat = categories[state.activeCatIdx];
      if (cat.products.length <= 1) return;
      e.preventDefault();

      const dominant = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      state.arcTarget += dominant / 340;
      const nearest = wrapIndex(Math.round(state.arcTarget), cat.products.length);
      if (nearest !== state.snappedProdIdx) {
        updateSnappedProduct(nearest, false);
      }

      clearTimeout(wheelSnapTimer);
      wheelSnapTimer = window.setTimeout(() => {
        state.arcTarget = Math.round(state.arcTarget);
        updateSnappedProduct(state.arcTarget, false);
      }, 140);
    },
    { passive: false }
  );

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.mode === 'arc') {
      exitToOverview();
      return;
    }
    if (state.mode === 'arc') {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepArc(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepArc(-1);
      }
    }
  });

  window.addEventListener('resize', updateViewport);

  // ---------------- Animation Loop ----------------
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpAngleDeg(fromDeg, toDeg, t) {
    const diff = ((((toDeg - fromDeg) % 360) + 540) % 360) - 180;
    return fromDeg + diff * t;
  }

  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  let prevTs = performance.now();

  function tick(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - prevTs) / 1000));
    prevTs = ts;

    const zoomRate = reducedMotion ? 22 : 8.2;
    const zoomAlpha = 1 - Math.exp(-zoomRate * dt);
    state.zoom += (state.zoomTarget - state.zoom) * zoomAlpha;
    if (Math.abs(state.zoom - state.zoomTarget) < 0.0008) {
      state.zoom = state.zoomTarget;
    }

    // Ultra-slow, calm clockwise rotation in overview (fades smoothly to a halt while zooming)
    const orbitFactor = 1 - smoothstep(0, 0.45, state.zoom);
    if (!reducedMotion && orbitFactor > 0.001) {
      categories.forEach((cat, i) => {
        const hoverSlow = state.hoveredCatIdx === i ? 0.25 : 1;
        const speed = RING_ORBIT_SPEEDS[cat.ringIndex] || 0.02;
        state.ringAngles[i] += speed * hoverSlow * orbitFactor * dt;
      });
    }

    if (!state.isDragging) {
      const arcRate = reducedMotion ? 24 : 11.5;
      const arcAlpha = 1 - Math.exp(-arcRate * dt);
      state.arcPos += (state.arcTarget - state.arcPos) * arcAlpha;
      if (Math.abs(state.arcPos - state.arcTarget) < 0.0005) {
        state.arcPos = state.arcTarget;
      }
    }

    renderFrame();
    requestAnimationFrame(tick);
  }

  function renderFrame() {
    const z = state.zoom;
    const zEase = smoothstep(0, 1, z);
    const activeCat = categories[state.activeCatIdx];
    const activeRingIdx = activeCat.ringIndex;

    const arcCenterX = vw * 0.5;
    const arcTopY = vh * 0.485;
    const arcRadius = Math.max(vw * 0.88, vh * 1.18, 860);
    const arcStepAngle = Math.min(0.32, Math.max(0.22, (Math.min(vw, 1380) * 0.235) / arcRadius));

    const centerSockPx = Math.min(350, vh * 0.41, vw * 0.52);
    const centerScale = centerSockPx / 240;

    // 1. Concentric SVG rings
    const overviewAlpha = 1 - smoothstep(0.05, 0.55, z);
    const hitBand = Math.max(36, minDim * 0.09);

    categories.forEach((cat, catIdx) => {
      const baseR = minDim * RING_RADIUS_FRACS[cat.ringIndex];
      let ringR = baseR;
      let ringCy = stageCy;
      let ringOpacity = overviewAlpha;

      if (z > 0.001) {
        if (catIdx === state.activeCatIdx) {
          ringR = lerp(baseR, arcRadius, zEase);
          ringCy = lerp(stageCy, arcTopY + arcRadius, zEase);
          ringOpacity = lerp(1, 0, smoothstep(0.45, 0.95, z));
        } else {
          const isInner = cat.ringIndex < activeRingIdx;
          ringR = lerp(baseR, isInner ? baseR * 0.32 : baseR * 1.95, zEase);
          ringOpacity = 1 - smoothstep(0.0, 0.42, z);
        }
      }

      const track = ringTrackEls[catIdx];
      track.setAttribute('cx', stageCx.toFixed(1));
      track.setAttribute('cy', ringCy.toFixed(1));
      track.setAttribute('r', Math.max(1, ringR).toFixed(1));
      track.style.opacity = ringOpacity.toFixed(3);

      const hit = ringHitEls[catIdx];
      hit.setAttribute('cx', stageCx.toFixed(1));
      hit.setAttribute('cy', stageCy.toFixed(1));
      hit.setAttribute('r', baseR.toFixed(1));
      hit.setAttribute('stroke-width', hitBand.toFixed(1));
    });

    arcGuideEl.setAttribute('cx', arcCenterX.toFixed(1));
    arcGuideEl.setAttribute('cy', (arcTopY + arcRadius + centerSockPx * 0.08).toFixed(1));
    arcGuideEl.setAttribute('r', arcRadius.toFixed(1));
    arcGuideEl.style.opacity = (smoothstep(0.55, 1, z) * 0.85).toFixed(3);

    // 2. Position all 33 sock variant nodes
    const hasOverviewHover = state.mode === 'overview' && state.hoveredCatIdx !== -1;

    for (const node of sockNodes) {
      const { catIdx, prodIdx, slotIdx, totalInRing, isPrimary, el } = node;
      const cat = categories[catIdx];
      const baseR = minDim * RING_RADIUS_FRACS[cat.ringIndex];

      // Even radial spacing for every colorway on its category ring, toe pointing to center
      const orbitAngle = state.ringAngles[catIdx] + (slotIdx * Math.PI * 2) / totalInRing;
      const ovX = stageCx + Math.sin(orbitAngle) * baseR;
      const ovY = stageCy - Math.cos(orbitAngle) * baseR;
      const ovScale = (minDim * RING_SOCK_SCALES[cat.ringIndex]) / 240;
      const radialRotDeg = (orbitAngle * 180) / Math.PI;
      // Subtle focus dimming instead of harsh ring strokes when hovering a category
      const ovHoverOpacity = hasOverviewHover && state.hoveredCatIdx !== catIdx ? 0.28 : 1;

      if (catIdx !== state.activeCatIdx) {
        const isInner = cat.ringIndex < activeRingIdx;
        const exitScaleFactor = lerp(1, isInner ? 0.35 : 1.75, zEase);
        const exitR = baseR * exitScaleFactor;
        const x = stageCx + Math.sin(orbitAngle) * exitR;
        const y = stageCy - Math.cos(orbitAngle) * exitR;
        const s = ovScale * lerp(1, isInner ? 0.55 : 1.35, zEase);
        const op = (1 - smoothstep(0.0, 0.42, z)) * ovHoverOpacity;

        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${radialRotDeg.toFixed(2)}deg) scale(${s.toFixed(4)})`;
        el.style.opacity = op.toFixed(3);
        el.style.zIndex = String(5 + cat.ringIndex);
        el.classList.toggle('is-hidden', op < 0.05);
        el.tabIndex = state.mode === 'overview' ? 0 : -1;
        continue;
      }

      // Active category: calculate product's arc destination
      const nProd = cat.products.length;
      const d = shortestLoopDelta(prodIdx, state.arcPos, nProd);
      const absD = Math.abs(d);
      const thetaArc = d * arcStepAngle;

      const arcX = arcCenterX + Math.sin(thetaArc) * arcRadius;
      const arcY = arcTopY + (1 - Math.cos(thetaArc)) * arcRadius * 1.15;

      let arcScale;
      if (absD <= 1) {
        arcScale = lerp(centerScale, centerScale * 0.55, smoothstep(0, 1, absD));
      } else if (absD <= 2) {
        arcScale = lerp(centerScale * 0.55, centerScale * 0.43, smoothstep(1, 2, absD));
      } else {
        arcScale = centerScale * 0.34;
      }

      const arcYAdjusted = arcY + Math.min(absD, 1.4) * centerSockPx * 0.04;
      const arcRotDeg = (thetaArc * 180) / Math.PI * 0.38;

      if (!isPrimary) {
        // Alternate color variants gracefully fold toward their product's arc slot and fade out on zoom
        const x = lerp(ovX, arcX, zEase);
        const y = lerp(ovY, arcYAdjusted, zEase);
        const s = lerp(ovScale, arcScale * 0.72, zEase);
        const rot = lerpAngleDeg(radialRotDeg, arcRotDeg, zEase);
        const op = (1 - smoothstep(0.0, 0.42, z)) * ovHoverOpacity;

        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${s.toFixed(4)})`;
        el.style.opacity = op.toFixed(3);
        el.style.zIndex = String(Math.round(18 - absD * 3));
        el.classList.toggle('is-hidden', op < 0.05);
        el.tabIndex = state.mode === 'overview' ? 0 : -1;
        continue;
      }

      let arcOpacity = 1;
      if (absD > 2.35) {
        arcOpacity = 1 - smoothstep(2.35, 3.1, absD);
      } else if (absD > 0.6) {
        arcOpacity = lerp(1, 0.88, smoothstep(0.6, 2.0, absD));
      }

      const x = lerp(ovX, arcX, zEase);
      const y = lerp(ovY, arcYAdjusted, zEase);
      const s = lerp(ovScale, arcScale, zEase);
      const rot = lerpAngleDeg(radialRotDeg, arcRotDeg, zEase);
      const op = lerp(ovHoverOpacity, arcOpacity, zEase);

      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${s.toFixed(4)})`;
      el.style.opacity = op.toFixed(3);
      el.style.zIndex = String(Math.round(30 - absD * 5));
      el.classList.toggle('is-hidden', op < 0.05);
      el.tabIndex = op < 0.15 ? -1 : 0;
    }
  }

  buildSceneDom();
  updateChromeUi();
  requestAnimationFrame(tick);
})();
