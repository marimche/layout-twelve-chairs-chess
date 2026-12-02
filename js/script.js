'use strict';

(() => {
  const mobileMedia = window.matchMedia('(max-width: 700px)');
  const motionMedia = window.matchMedia('(prefers-reduced-motion: reduce)');

  // ====== Участники турнира ======
  const participantsSection = document.querySelector('.participants');
  const participantsViewport = document.querySelector('.participants-list');
  const participantsTrack = document.querySelector('.participants-list__slides');
  const participantCards = Array.from(participantsTrack.children);
  const previousParticipants = document.querySelector('[data-participants-prev]');
  const nextParticipants = document.querySelector('[data-participants-next]');
  const participantsCounter = document.querySelector('[data-participants-current]');
  const counterRegion = document.getElementById('slider-buttons__content');

  const participantState = {
    firstIndex: 0,
    position: 0,
    visibleCount: 0,
    cloneCount: 0,
    stride: 0,
    width: 0,
    animating: false,
    hovered: false,
    touching: false,
    timer: null,
    transitionTimer: null
  };

  participantCards.forEach((card, index) => {
    card.dataset.participantIndex = String(index);
  });

  function readGap(track) {
    return parseFloat(window.getComputedStyle(track).columnGap) || 0;
  }

  function readVisibleCount() {
    const value = window.getComputedStyle(participantsViewport)
      .getPropertyValue('--slides-visible');

    return Math.min(participantCards.length, parseInt(value, 10) || 1);
  }

  function stopAutoPlay() {
    window.clearInterval(participantState.timer);
    participantState.timer = null;
  }

  function updateAutoPlay() {
    stopAutoPlay();

    const hasFocus = participantsSection.contains(document.activeElement);
    const shouldPause = motionMedia.matches
      || document.hidden
      || participantState.hovered
      || participantState.touching
      || participantState.animating
      || hasFocus
      || participantCards.length <= participantState.visibleCount;

    if (shouldPause) {
      return;
    }

    participantState.timer = window.setInterval(() => {
      moveParticipants(1, false);
    }, 4000);
  }

  function updateParticipantVisibility() {
    Array.from(participantsTrack.children).forEach((card, index) => {
      const visible = index >= participantState.position
        && index < participantState.position + participantState.visibleCount;

      card.inert = !visible;
      card.setAttribute('aria-hidden', String(!visible));
    });
  }

  function updateCounter(manual = false) {
    counterRegion.setAttribute('aria-live', manual ? 'polite' : 'off');
    participantsCounter.textContent = String(
      Math.min(
        participantState.firstIndex + participantState.visibleCount,
        participantCards.length
      )
    );
  }

  function placeParticipants(animate = false) {
    participantsTrack.style.transition = animate && !motionMedia.matches
      ? ''
      : 'none';
    participantsTrack.style.transform = 'translateX('
      + (-participantState.position * participantState.stride)
      + 'px)';

    if (!animate) {
      // Cкачок между одинаковыми копиями без видимой анимации.
      void participantsTrack.offsetWidth;
    }

    updateParticipantVisibility();
  }

  function finishParticipantTransition() {
    window.clearTimeout(participantState.transitionTimer);

    if (!participantState.animating) {
      return;
    }

    const firstPosition = participantState.cloneCount;
    const lastPosition = firstPosition + participantCards.length;
    let needsJump = false;

    if (participantState.position >= lastPosition) {
      participantState.position -= participantCards.length;
      needsJump = true;
    } else if (participantState.position < firstPosition) {
      participantState.position += participantCards.length;
      needsJump = true;
    }

    if (needsJump) {
      placeParticipants(false);
    }

    participantState.animating = false;
    updateAutoPlay();
  }

  function makeClone(card) {
    const clone = card.cloneNode(true);
    clone.dataset.carouselClone = 'true';
    clone.inert = true;
    clone.setAttribute('aria-hidden', 'true');
    return clone;
  }

  function rebuildParticipants() {
    stopAutoPlay();
    window.clearTimeout(participantState.transitionTimer);
    participantState.animating = false;

    participantsTrack.querySelectorAll('[data-carousel-clone]').forEach(clone => {
      clone.remove();
    });

    participantState.visibleCount = readVisibleCount();
    participantState.cloneCount = participantCards.length > participantState.visibleCount
      ? participantState.visibleCount
      : 0;

    participantState.firstIndex = Math.floor(
      participantState.firstIndex / participantState.visibleCount
    ) * participantState.visibleCount;

    const leading = document.createDocumentFragment();
    const trailing = document.createDocumentFragment();
    const cloneCount = participantState.cloneCount;

    if (cloneCount > 0) {
      participantCards.slice(-cloneCount).forEach(card => {
        leading.appendChild(makeClone(card));
      });
      participantCards.slice(0, cloneCount).forEach(card => {
        trailing.appendChild(makeClone(card));
      });
    }

    participantsTrack.prepend(leading);
    participantsTrack.append(trailing);

    participantState.position = cloneCount + participantState.firstIndex;
    participantState.width = participantsViewport.getBoundingClientRect().width;
    participantState.stride = participantCards[0].getBoundingClientRect().width
      + readGap(participantsTrack);

    const noScrolling = participantCards.length <= participantState.visibleCount;
    previousParticipants.disabled = noScrolling;
    nextParticipants.disabled = noScrolling;

    placeParticipants(false);
    updateCounter();
    updateAutoPlay();
  }

  function moveParticipants(direction, manual = true) {
    if (participantState.animating || participantState.cloneCount === 0) {
      return;
    }

    stopAutoPlay();
    participantState.animating = true;
    participantState.position += direction * participantState.visibleCount;
    participantState.firstIndex = (
      participantState.position - participantState.cloneCount + participantCards.length
    ) % participantCards.length;

    updateCounter(manual);
    placeParticipants(true);

    if (motionMedia.matches) {
      finishParticipantTransition();
    } else {
      // Запасной путь нужен, если вкладку скрыли во время перехода.
      participantState.transitionTimer = window.setTimeout(
        finishParticipantTransition,
        450
      );
    }
  }

  participantsTrack.addEventListener('transitionend', event => {
    if (event.target === participantsTrack && event.propertyName === 'transform') {
      finishParticipantTransition();
    }
  });

  previousParticipants.addEventListener('click', () => {
    moveParticipants(-1);
  });

  nextParticipants.addEventListener('click', () => {
    moveParticipants(1);
  });

  participantsSection.addEventListener('mouseenter', () => {
    participantState.hovered = true;
    updateAutoPlay();
  });

  participantsSection.addEventListener('mouseleave', () => {
    participantState.hovered = false;
    updateAutoPlay();
  });

  participantsSection.addEventListener('focusin', stopAutoPlay);
  participantsSection.addEventListener('focusout', () => {
    window.setTimeout(updateAutoPlay, 0);
  });

  document.addEventListener('visibilitychange', updateAutoPlay);

  // ====== Этапы преображения Васюков ======
  const transformationViewport = document.querySelector('.transformation-list');
  const transformationTrack = document.querySelector('.transformation-list__slides');
  const transformationGroups = Array.from(transformationTrack.children);
  const previousTransformation = document.getElementById('transformation__prev');
  const nextTransformation = document.getElementById('transformation__next');
  const transformationPoints = Array.from(
    document.querySelectorAll('[data-stage-index]')
  );
  let transformationIndex = 0;

  function renderTransformation() {
    const isMobile = mobileMedia.matches;
    const stride = transformationGroups[0].getBoundingClientRect().width
      + readGap(transformationTrack);

    transformationTrack.style.transition = isMobile && !motionMedia.matches
      ? ''
      : 'none';
    transformationTrack.style.transform = isMobile
      ? 'translateX(' + (-transformationIndex * stride) + 'px)'
      : '';
    transformationViewport.tabIndex = isMobile ? 0 : -1;

    if (isMobile) {
      transformationViewport.setAttribute('aria-roledescription', 'карусель');
    } else {
      transformationViewport.removeAttribute('aria-roledescription');
    }

    transformationGroups.forEach((group, index) => {
      const hidden = isMobile && index !== transformationIndex;
      group.inert = hidden;
      group.setAttribute('aria-hidden', String(hidden));
    });

    transformationPoints.forEach((point, index) => {
      const active = index === transformationIndex;
      point.classList.toggle('active', active);

      if (active) {
        point.setAttribute('aria-current', 'true');
      } else {
        point.removeAttribute('aria-current');
      }
    });

    previousTransformation.disabled = transformationGroups.length < 2;
    nextTransformation.disabled = transformationGroups.length < 2;
  }

  function goToTransformation(index) {
    // Нормализуем индекс, затем обновляем слайд и индикаторы.
    transformationIndex = (
      (index % transformationGroups.length) + transformationGroups.length
    ) % transformationGroups.length;
    renderTransformation();
  }

  previousTransformation.addEventListener('click', () => {
    goToTransformation(transformationIndex - 1);
  });

  nextTransformation.addEventListener('click', () => {
    goToTransformation(transformationIndex + 1);
  });

  transformationPoints.forEach(point => {
    point.addEventListener('click', () => {
      goToTransformation(Number(point.dataset.stageIndex));
    });
  });

  // ====== Свайпы и клавиатура ======
  function addSliderNavigation(viewport, previous, next, isEnabled = () => true) {
    let touchStart = null;
    let suppressClickUntil = 0;

    viewport.addEventListener('touchstart', event => {
      if (event.touches.length !== 1 || !isEnabled()) {
        touchStart = null;
        return;
      }

      touchStart = {
        x: event.touches[0].clientX,
        y: event.touches[0].clientY
      };

      if (viewport === participantsViewport) {
        participantState.touching = true;
        stopAutoPlay();
      }
    }, { passive: true });

    viewport.addEventListener('touchend', event => {
      if (touchStart && isEnabled()) {
        const deltaX = event.changedTouches[0].clientX - touchStart.x;
        const deltaY = event.changedTouches[0].clientY - touchStart.y;

        if (Math.abs(deltaX) > 45 && Math.abs(deltaX) > Math.abs(deltaY)) {
          if (deltaX > 0) {
            previous();
          } else {
            next();
          }

          suppressClickUntil = performance.now() + 350;
        }
      }

      touchStart = null;
      participantState.touching = false;
      updateAutoPlay();
    }, { passive: true });

    viewport.addEventListener('touchcancel', () => {
      touchStart = null;
      participantState.touching = false;
      updateAutoPlay();
    }, { passive: true });

    viewport.addEventListener('click', event => {
      if (performance.now() < suppressClickUntil) {
        event.preventDefault();
        event.stopPropagation();
      }
    }, true);

    viewport.addEventListener('keydown', event => {
      if (event.target !== viewport || !isEnabled()) {
        return;
      }

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        previous();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        next();
      }
    });
  }

  addSliderNavigation(
    participantsViewport,
    () => moveParticipants(-1),
    () => moveParticipants(1)
  );

  addSliderNavigation(
    transformationViewport,
    () => goToTransformation(transformationIndex - 1),
    () => goToTransformation(transformationIndex + 1),
    () => mobileMedia.matches
  );

  // ====== Пересчёт после изменения размеров ======
  let resizeFrame = null;

  function refreshSliders() {
    window.cancelAnimationFrame(resizeFrame);
    resizeFrame = window.requestAnimationFrame(() => {
      const width = participantsViewport.getBoundingClientRect().width;
      const visibleCount = readVisibleCount();

      if (Math.abs(width - participantState.width) > 0.1
        || visibleCount !== participantState.visibleCount) {
        rebuildParticipants();
      }

      renderTransformation();
    });
  }

  const resizeObserver = new ResizeObserver(refreshSliders);
  resizeObserver.observe(participantsViewport);
  resizeObserver.observe(transformationViewport);

  mobileMedia.addEventListener('change', refreshSliders);
  motionMedia.addEventListener('change', () => {
    rebuildParticipants();
    renderTransformation();
  });

  rebuildParticipants();
  renderTransformation();
})();
