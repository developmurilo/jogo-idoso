/* Vida do Idoso — lógica do jogo
 *
 * Regras (iguais às do jogo de tabuleiro original):
 *  1. Na sua vez, o jogador lança o dado numérico (1–6) e anda casa a casa.
 *  2. Se parar em uma casa com carta, lança o dado de cor:
 *     azul = situação favorável (avança), vermelho = situação difícil (volta).
 *  3. Depois do efeito da carta a vez passa (não há efeito em cadeia).
 *  4. Casas livres não têm efeito. Vence quem chegar primeiro à última casa.
 */
(() => {
  'use strict';

  // ---------- Constantes ----------
  const START = 0;
  const FINISH = locationNames.length - 1; // 25
  const PLAYER_DEFS = [
    { defaultName: 'Vovô', pawn: 'images/Peão-Vôvo.svg', className: 'p1' },
    { defaultName: 'Vovó', pawn: 'images/Peão-Vovó.svg', className: 'p2' }
  ];
  const MAX_LOG = 40;
  const STORAGE_SOUND = 'vidaIdoso.sound';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const portraitQuery = window.matchMedia('(max-width: 760px) and (orientation: portrait)');

  const sleep = (ms) => new Promise((r) => setTimeout(r, reduceMotion.matches ? Math.min(ms, 120) : ms));
  const $ = (id) => document.getElementById(id);
  const randInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
  const plural = (n, s, p) => `${n} ${n === 1 ? s : p}`;

  // ---------- Elementos ----------
  const el = {
    board: $('board'),
    pawnLayer: $('pawnLayer'),
    turnName: $('turnName'),
    status: $('statusText'),
    numberBtn: $('numberDieBtn'),
    numberDie: $('numberDie'),
    colorBtn: $('colorDieBtn'),
    colorDie: $('colorDie'),
    playerList: $('playerList'),
    logList: $('logList'),
    soundBtn: $('soundBtn'),
    setupDialog: $('setupDialog'),
    setupForm: $('setupForm'),
    rulesDialog: $('rulesDialog'),
    cardDialog: $('cardDialog'),
    winDialog: $('winDialog'),
    confetti: $('confetti')
  };

  // ---------- Estado ----------
  // phase: 'setup' | 'roll' | 'busy' | 'color' | 'over'
  const state = {
    players: [],
    current: 0,
    phase: 'setup',
    turnToken: 0 // invalida animações pendentes ao reiniciar
  };
  let cellEls = [];

  const currentPlayer = () => state.players[state.current];
  const cardAt = (pos) => cards[locationNames[pos]] || null;

  // ---------- Som ----------
  const Sound = (() => {
    const files = {
      music: 'sounds/background-music.mp3',
      dice: 'sounds/dice-roll.mp3',
      step: 'sounds/player-move.mp3',
      good: 'sounds/win-sound.mp3',
      bad: 'sounds/fail-sound.mp3',
      victory: 'sounds/victory.mp3'
    };
    const cache = {};
    let enabled = true;
    let musicWanted = false;
    try { enabled = localStorage.getItem(STORAGE_SOUND) !== 'off'; } catch (_) { /* sem storage */ }

    function get(name) {
      if (!cache[name]) {
        const a = new Audio(files[name]);
        a.preload = 'auto';
        if (name === 'music') { a.loop = true; a.volume = 0.3; }
        if (name === 'step') a.volume = 0.6;
        cache[name] = a;
      }
      return cache[name];
    }
    function play(name) {
      if (name === 'music') musicWanted = true;
      if (!enabled) return;
      const a = get(name);
      if (name !== 'music') a.currentTime = 0;
      const p = a.play();
      if (p && p.catch) p.catch(() => { /* autoplay bloqueado: ignora */ });
    }
    function stop(name) {
      if (name === 'music') musicWanted = false;
      if (cache[name]) cache[name].pause();
    }
    function preload() { Object.keys(files).forEach(get); }
    function setEnabled(on) {
      enabled = on;
      try { localStorage.setItem(STORAGE_SOUND, on ? 'on' : 'off'); } catch (_) { /* ok */ }
      if (!on) Object.values(cache).forEach((a) => a.pause());
      else if (musicWanted) play('music');
    }
    return { play, stop, preload, setEnabled, isEnabled: () => enabled };
  })();

  function renderSoundButton() {
    const on = Sound.isEnabled();
    el.soundBtn.setAttribute('aria-pressed', String(on));
    el.soundBtn.querySelector('[aria-hidden]').textContent = on ? '🔊' : '🔈';
    el.soundBtn.querySelector('.chip-label').textContent = on ? 'Som ligado' : 'Som desligado';
  }

  // ---------- Tabuleiro ----------
  // Percurso em volta do tabuleiro, no sentido horário a partir do canto superior esquerdo.
  function perimeterPath(cols, rows) {
    const path = [];
    for (let c = 1; c <= cols; c++) path.push([1, c]);
    for (let r = 2; r <= rows; r++) path.push([r, cols]);
    for (let c = cols - 1; c >= 1; c--) path.push([rows, c]);
    for (let r = rows - 1; r >= 2; r--) path.push([r, 1]);
    return path;
  }

  function buildBoard() {
    cellEls.forEach((c) => c.remove());
    const frag = document.createDocumentFragment();
    cellEls = locationNames.map((name, i) => {
      const card = cards[name];
      const special = specialCells[name];
      const cell = document.createElement('div');
      let kind = 'card';
      if (i === START) kind = 'start';
      else if (i === FINISH) kind = 'finish';
      else if (!card) kind = 'free';
      cell.className = `cell cell-${kind}`;
      cell.dataset.index = String(i);

      const label = card ? card.title : special.label;
      const icon = card ? card.icon : special.icon;
      cell.setAttribute('role', 'img');
      cell.setAttribute('aria-label', `Casa ${i + 1}: ${label}`);
      cell.title = `Casa ${i + 1} — ${label}`;
      cell.innerHTML = `
        <span class="cell-num">${i + 1}</span>
        <span class="cell-icon" aria-hidden="true">${icon}</span>
        <span class="cell-name"></span>`;
      cell.querySelector('.cell-name').textContent = label;
      frag.appendChild(cell);
      return cell;
    });
    el.board.insertBefore(frag, el.pawnLayer);
    applyLayout();
  }

  function applyLayout() {
    const portrait = portraitQuery.matches;
    const cols = portrait ? 6 : 9;
    const rows = portrait ? 9 : 6;
    const path = perimeterPath(cols, rows);
    el.board.style.setProperty('--cols', cols);
    el.board.style.setProperty('--rows', rows);
    el.board.classList.toggle('is-portrait', portrait);
    const center = el.board.querySelector('.board-center');
    center.style.gridRow = `2 / ${rows}`;
    center.style.gridColumn = `2 / ${cols}`;
    cellEls.forEach((cell, i) => {
      const [r, c] = path[i];
      cell.style.gridRow = String(r);
      cell.style.gridColumn = String(c);
      // Direção do percurso (para a setinha que indica o caminho)
      const next = path[i + 1];
      let dir = '';
      if (next) dir = next[0] > r ? 'down' : next[0] < r ? 'up' : next[1] > c ? 'right' : 'left';
      cell.dataset.dir = dir;
    });
    placeAllPawns(false);
  }

  // ---------- Peões ----------
  function createPawns() {
    el.pawnLayer.innerHTML = '';
    state.players.forEach((p) => {
      const pawn = document.createElement('div');
      pawn.className = `pawn ${p.className}`;
      const img = document.createElement('img');
      img.src = p.pawnSrc;
      img.alt = '';
      img.draggable = false;
      pawn.appendChild(img);
      el.pawnLayer.appendChild(pawn);
      p.el = pawn;
    });
  }

  // Coordenadas (em px, relativas ao tabuleiro) do peão na casa em que está.
  function pawnXY(player) {
    const cell = cellEls[player.position];
    if (!cell || !player.el) return { x: 0, y: 0 };
    const sharing = state.players.filter((p) => p.position === player.position);
    const w = cell.offsetWidth;
    const h = cell.offsetHeight;
    const pw = player.el.offsetWidth;
    const ph = player.el.offsetHeight;
    let cx = cell.offsetLeft + w / 2;
    if (sharing.length > 1) cx += (sharing.indexOf(player) === 0 ? -1 : 1) * w * 0.2;
    const cy = cell.offsetTop + h * 0.58;
    return { x: Math.round(cx - pw / 2), y: Math.round(cy - ph / 2) };
  }

  function setPawn(player, xy) {
    player.xy = xy;
    player.el.style.transform = `translate(${xy.x}px, ${xy.y}px)`;
  }

  function placeAllPawns(animate = true) {
    state.players.forEach((p) => {
      if (!p.el || p.el.classList.contains('hopping')) return;
      p.el.classList.toggle('no-anim', !animate);
      setPawn(p, pawnXY(p));
    });
    highlightCells();
  }

  async function hop(player, from, to) {
    const pawn = player.el;
    const dur = reduceMotion.matches ? 80 : 320;
    const lift = reduceMotion.matches ? 0 : Math.max(16, pawn.offsetHeight * 0.5);
    pawn.classList.add('hopping');
    player.xy = to;
    pawn.style.transform = `translate(${to.x}px, ${to.y}px)`;
    if (pawn.animate) {
      const anim = pawn.animate([
        { transform: `translate(${from.x}px, ${from.y}px) scale(1)` },
        { transform: `translate(${(from.x + to.x) / 2}px, ${(from.y + to.y) / 2 - lift}px) scale(1.08)`, offset: 0.5 },
        { transform: `translate(${to.x}px, ${to.y}px) scale(1)` }
      ], { duration: dur, easing: 'ease-in-out' });
      try { await anim.finished; } catch (_) { /* cancelada */ }
    }
    pawn.classList.remove('hopping');
  }

  // Move o jogador casa a casa (steps pode ser negativo). Retorna false se o jogo foi reiniciado no meio.
  async function moveBy(player, steps) {
    const token = state.turnToken;
    const target = Math.max(START, Math.min(FINISH, player.position + steps));
    const dir = Math.sign(target - player.position);
    while (player.position !== target) {
      if (token !== state.turnToken) return false;
      const from = player.xy || pawnXY(player);
      player.position += dir;
      Sound.play('step');
      await hop(player, from, pawnXY(player));
      placeAllPawns(); // reacomoda peões que dividem casa
      await sleep(70);
    }
    renderPlayers();
    return token === state.turnToken;
  }

  function highlightCells() {
    const cur = currentPlayer();
    cellEls.forEach((c, i) => c.classList.toggle('is-current', !!cur && state.phase !== 'over' && cur.position === i));
  }

  // ---------- Dados ----------
  async function rollNumberDie() {
    Sound.play('dice');
    el.numberDie.classList.add('rolling');
    const spins = reduceMotion.matches ? 1 : 9;
    let value = 1;
    for (let i = 0; i < spins; i++) {
      let v;
      do { v = randInt(1, 6); } while (v === value);
      value = v;
      el.numberDie.dataset.value = String(value);
      await sleep(70);
    }
    value = randInt(1, 6);
    el.numberDie.dataset.value = String(value);
    el.numberDie.classList.remove('rolling');
    el.numberBtn.setAttribute('aria-label', `Dado numérico: ${value}`);
    return value;
  }

  async function rollColorDie() {
    Sound.play('dice');
    el.colorDie.classList.add('rolling');
    el.colorDie.dataset.color = '';
    const spins = reduceMotion.matches ? 1 : 8;
    for (let i = 0; i < spins; i++) {
      el.colorDie.dataset.color = i % 2 ? 'red' : 'blue';
      await sleep(90);
    }
    const color = Math.random() < 0.5 ? 'red' : 'blue';
    el.colorDie.classList.remove('rolling');
    setColorDie(color);
    return color;
  }

  function setColorDie(color) {
    el.colorDie.dataset.color = color || '';
    el.colorDie.querySelector('.color-die-text').textContent = color === 'blue' ? 'Azul' : color === 'red' ? 'Vermelho' : '';
    el.colorBtn.setAttribute('aria-label', color ? `Dado de cor: ${color === 'blue' ? 'azul' : 'vermelho'}` : 'Dado de cor');
  }

  // ---------- Interface ----------
  function setPhase(phase) {
    state.phase = phase;
    el.numberBtn.disabled = phase !== 'roll';
    el.colorBtn.disabled = phase !== 'color';
    el.numberBtn.classList.toggle('is-ready', phase === 'roll');
    el.colorBtn.classList.toggle('is-ready', phase === 'color');
    document.body.dataset.phase = phase;
    if (phase === 'roll' || phase === 'color') {
      const btn = phase === 'roll' ? el.numberBtn : el.colorBtn;
      const openDlg = document.querySelector('dialog[open]');
      if (!openDlg) btn.focus({ preventScroll: true });
      else openDlg.addEventListener('close', () => {
        if (state.phase === phase && !btn.disabled) btn.focus({ preventScroll: true });
      }, { once: true });
    }
    highlightCells();
  }

  function setStatus(text) { el.status.textContent = text; }

  function renderTurn() {
    const p = currentPlayer();
    el.turnName.textContent = p ? p.name : '—';
    el.turnName.className = `turn-name ${p ? p.className : ''}`;
    document.body.dataset.turn = p ? p.className : '';
    renderPlayers();
  }

  function renderPlayers() {
    el.playerList.innerHTML = '';
    state.players.forEach((p, idx) => {
      const li = document.createElement('li');
      li.className = `player-card ${p.className}${idx === state.current && state.phase !== 'over' ? ' is-turn' : ''}`;
      const progress = Math.round((p.position / FINISH) * 100);
      li.innerHTML = `
        <img src="${p.pawnSrc}" alt="" class="player-pawn">
        <div class="player-info">
          <p class="player-name"></p>
          <p class="player-pos">Casa ${p.position + 1} de ${FINISH + 1}</p>
          <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}" aria-label="Progresso">
            <span style="width:${progress}%"></span>
          </div>
          <p class="player-stats"><span class="tag tag-blue" title="Situações favoráveis">● ${p.stats.blue}</span> <span class="tag tag-red" title="Situações difíceis">● ${p.stats.red}</span></p>
        </div>`;
      li.querySelector('.player-name').textContent = p.name;
      el.playerList.appendChild(li);
    });
  }

  function log(text, kind = '') {
    const li = document.createElement('li');
    li.className = `log-item ${kind}`;
    li.textContent = text;
    el.logList.prepend(li);
    while (el.logList.children.length > MAX_LOG) el.logList.lastElementChild.remove();
  }

  // Mostra a carta e espera o jogador clicar em "Continuar".
  function showCard(card, color) {
    const side = card[color];
    const n = Math.abs(side.movement);
    el.cardDialog.dataset.color = color;
    $('cardIcon').textContent = card.icon;
    $('cardKind').textContent = color === 'blue' ? 'Situação favorável' : 'Situação difícil';
    $('cardTitle').textContent = card.title;
    $('cardText').textContent = side.description;
    $('cardMove').textContent = side.movement > 0
      ? `Avance ${plural(n, 'casa', 'casas')}`
      : `Volte ${plural(n, 'casa', 'casas')}`;
    return openDialog(el.cardDialog, { lockEscape: true });
  }

  function openDialog(dialog, { lockEscape = false } = {}) {
    return new Promise((resolve) => {
      const onCancel = (e) => { if (lockEscape) e.preventDefault(); };
      const onClose = () => {
        dialog.removeEventListener('cancel', onCancel);
        resolve(dialog.returnValue);
      };
      dialog.addEventListener('cancel', onCancel);
      dialog.addEventListener('close', onClose, { once: true });
      dialog.returnValue = '';
      if (!dialog.open) dialog.showModal();
    });
  }

  // ---------- Fluxo do jogo ----------
  async function onRollNumber() {
    if (state.phase !== 'roll') return;
    const token = state.turnToken;
    const p = currentPlayer();
    setPhase('busy');
    setColorDie('');
    const n = await rollNumberDie();
    if (token !== state.turnToken) return;
    setStatus(`${p.name} tirou ${n}!`);
    await sleep(250);
    if (!(await moveBy(p, n))) return;

    if (p.position === FINISH) {
      log(`${p.name} tirou ${n}.`);
      return win(p);
    }

    const card = cardAt(p.position);
    if (card) {
      log(`${p.name} tirou ${n} e foi para ${card.title}.`);
      setStatus(`${p.name} chegou em ${card.icon} ${card.title}. Lance o dado de cor!`);
      setPhase('color');
    } else {
      log(`${p.name} tirou ${n} e parou em uma casa livre.`);
      setStatus(`${p.name} parou em uma casa livre. Sem efeito.`);
      await sleep(700);
      if (token === state.turnToken) nextTurn();
    }
  }

  async function onRollColor() {
    if (state.phase !== 'color') return;
    const token = state.turnToken;
    const p = currentPlayer();
    const card = cardAt(p.position);
    if (!card) { nextTurn(); return; }
    setPhase('busy');
    const color = await rollColorDie();
    if (token !== state.turnToken) return;
    p.stats[color]++;
    renderPlayers();
    Sound.play(color === 'blue' ? 'good' : 'bad');
    await sleep(350);
    await showCard(card, color);
    if (token !== state.turnToken) return;

    const mv = card[color].movement;
    const n = Math.abs(mv);
    log(`${card.title}: ${color === 'blue' ? 'azul' : 'vermelho'} — ${p.name} ${mv > 0 ? 'avança' : 'volta'} ${plural(n, 'casa', 'casas')}.`, color);
    setStatus(`${p.name} ${mv > 0 ? 'avança' : 'volta'} ${plural(n, 'casa', 'casas')}.`);
    if (!(await moveBy(p, mv))) return;
    if (p.position === FINISH) return win(p);
    await sleep(400);
    if (token === state.turnToken) nextTurn();
  }

  function nextTurn() {
    state.current = (state.current + 1) % state.players.length;
    renderTurn();
    setStatus(`${currentPlayer().name}, lance o dado numérico.`);
    setPhase('roll');
  }

  function win(player) {
    setPhase('over');
    renderPlayers();
    Sound.stop('music');
    Sound.play('victory');
    log(`🏆 ${player.name} chegou ao fim e venceu!`, 'win');
    setStatus(`${player.name} venceu!`);

    $('winTitle').textContent = `${player.name} venceu!`;
    const summary = $('winSummary');
    summary.innerHTML = '';
    state.players.forEach((p) => {
      const row = document.createElement('div');
      row.className = `win-row ${p.className}`;
      row.innerHTML = `<img src="${p.pawnSrc}" alt=""><div><strong></strong><span></span></div>`;
      row.querySelector('strong').textContent = p.name;
      row.querySelector('span').textContent =
        `${plural(p.stats.blue, 'situação favorável', 'situações favoráveis')} e ${plural(p.stats.red, 'situação difícil', 'situações difíceis')}`;
      summary.appendChild(row);
    });
    burstConfetti();
    openDialog(el.winDialog).then((v) => {
      if (state.phase !== 'over') return;
      if (v === 'new') openSetup();
      else startGame(state.players.map((p) => p.name));
    });
  }

  function burstConfetti() {
    if (reduceMotion.matches) return;
    const colors = ['#2f7de1', '#e2453c', '#f5b81c', '#3bb273', '#9b5de5'];
    el.confetti.innerHTML = '';
    for (let i = 0; i < 80; i++) {
      const s = document.createElement('span');
      s.style.left = `${Math.random() * 100}%`;
      s.style.background = colors[i % colors.length];
      s.style.animationDelay = `${Math.random() * 0.6}s`;
      s.style.animationDuration = `${2.2 + Math.random() * 1.6}s`;
      s.style.setProperty('--drift', `${(Math.random() - 0.5) * 220}px`);
      s.style.setProperty('--spin', `${Math.random() * 720 - 360}deg`);
      el.confetti.appendChild(s);
    }
    setTimeout(() => { el.confetti.innerHTML = ''; }, 4500);
  }

  function startGame(names) {
    state.turnToken++;
    state.players = PLAYER_DEFS.map((def, i) => ({
      name: (names[i] || '').trim() || def.defaultName,
      pawnSrc: def.pawn,
      className: def.className,
      position: START,
      stats: { blue: 0, red: 0 },
      xy: null,
      el: null
    }));
    // Evita nomes iguais (fica confuso saber de quem é a vez)
    if (state.players[0].name.toLowerCase() === state.players[1].name.toLowerCase()) {
      state.players[1].name += ' 2';
    }
    state.current = 0;
    el.logList.innerHTML = '';
    el.numberDie.dataset.value = '1';
    setColorDie('');
    createPawns();
    placeAllPawns(false);
    renderTurn();
    log(`Começou! ${state.players.map((p) => p.name).join(' × ')}`);
    setStatus(`${currentPlayer().name}, lance o dado numérico.`);
    Sound.preload();
    Sound.play('music');
    setPhase('roll');
  }

  function openSetup() {
    state.turnToken++;
    setPhase('setup');
    if (state.players.length) {
      $('player1Name').value = state.players[0].name;
      $('player2Name').value = state.players[1].name;
    }
    openDialog(el.setupDialog, { lockEscape: true });
    setTimeout(() => $('player1Name').focus(), 50);
  }

  // ---------- Eventos ----------
  el.numberBtn.addEventListener('click', onRollNumber);
  el.colorBtn.addEventListener('click', onRollColor);

  el.setupForm.addEventListener('submit', () => {
    // method="dialog" fecha o diálogo sozinho
    startGame([$('player1Name').value, $('player2Name').value]);
  });

  $('rulesBtn').addEventListener('click', () => openDialog(el.rulesDialog));
  document.querySelectorAll('[data-open-rules]').forEach((b) =>
    b.addEventListener('click', () => {
      // Diálogos modais empilham: as regras abrem por cima da tela inicial
      el.rulesDialog.showModal();
    }));

  $('restartBtn').addEventListener('click', () => {
    if (state.phase === 'setup') return;
    const ok = state.phase === 'over' || window.confirm('Reiniciar a partida? O progresso atual será perdido.');
    if (!ok) return;
    if (el.cardDialog.open) el.cardDialog.close();
    if (el.winDialog.open) el.winDialog.close();
    openSetup();
  });

  $('newPlayersBtn').addEventListener('click', () => el.winDialog.close('new'));

  el.soundBtn.addEventListener('click', () => {
    Sound.setEnabled(!Sound.isEnabled());
    renderSoundButton();
  });

  // Espaço / Enter lançam o dado da vez (quando o foco não está em outro controle)
  document.addEventListener('keydown', (e) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    if (document.querySelector('dialog[open]')) return;
    if (e.target.closest && e.target.closest('button, input, a, textarea, select')) return;
    e.preventDefault();
    if (state.phase === 'roll') onRollNumber();
    else if (state.phase === 'color') onRollColor();
  });

  // Recalcula posições quando o tamanho do tabuleiro muda
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => placeAllPawns(false)).observe(el.board);
  } else {
    window.addEventListener('resize', () => placeAllPawns(false));
  }
  const onLayoutChange = () => applyLayout();
  if (portraitQuery.addEventListener) portraitQuery.addEventListener('change', onLayoutChange);
  else portraitQuery.addListener(onLayoutChange);

  // ---------- Início ----------
  renderSoundButton();
  buildBoard();
  openSetup();
})();
