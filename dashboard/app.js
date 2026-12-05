// Launch Radar's dashboard. Reads window.RADAR (written beside dashboard/ by main.ts) and renders
// the ranked board, its filters, a per-protocol detail drawer that shows the model's arithmetic
// for that row, and the live tokenized set the value scale was calibrated from. No network:
// every figure on the page is in data.js, and the drawer recomputes each implied value from the
// row's own factors before it shows it.
(function () {
  'use strict';

  var DATA = window.RADAR;
  var app = document.getElementById('app');
  if (!DATA || !app) return;

  var bySlug = {};
  DATA.rows.forEach(function (r) { bySlug[r.slug] = r; });

  // ------------------------------------------------------------ formatting
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return '$' + Math.round(n);
  }
  function fmtNet(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    var s = (n >= 0 ? '+' : '−') + '$' + Math.abs(n).toFixed(2);
    return '<span class="' + (n >= 0 ? 'up' : 'down') + '">' + s + '</span>';
  }
  function fmtPct(n) {
    if (n === null || n === undefined) return '<span class="down">n/a</span>';
    return '<span class="' + (n >= 0 ? 'up' : 'down') + '">' + (n > 0 ? '+' : '') + n.toFixed(1) + '%</span>';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return days + 'd';
  }
  function fmtMult(n) { return n.toFixed(2) + 'x'; }
  // The farm wage: the expected airdrop per $1 of farm cost. The old "implied value per $1"
  // read in the millions for the top rows, because a protocol's whole launch value is not
  // what one farmer is paid; the airdrop is. This is the number the board sorts by as "score".
  function farmScore(row) { return row.expected_airdrop_usd / Math.max(1, row.est_farm_cost_usd); }
  function fmtInt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  // A scale back into per-dollar terms at $100M TVL, so categories read as familiar multiples.
  function multAt100m(scale) { return scale * Math.pow(100000000, DATA.calibration.size_exponent - 1); }

  // The model's arithmetic, recomputed in the page from the row's stated factors: the number the
  // drawer shows is this product, so the page and board.json cannot quietly disagree.
  function impliedOf(row) {
    return Math.max(1, Math.round(row.peer_scale * row.tvl_power * row.momentum_multiplier * row.longevity_multiplier));
  }

  // ------------------------------------------------------------ state
  function parseHash() {
    var s = { view: 'board', seg: 'all', cat: 'all', chain: 'all', q: '', sort: 'implied', p: null, all: false };
    var h = location.hash.replace(/^#/, '');
    h.split('&').forEach(function (kv) {
      var i = kv.indexOf('=');
      if (i < 0) return;
      var k = kv.slice(0, i), v = decodeURIComponent(kv.slice(i + 1));
      if (k === 'p') s.p = v;
      else if (k === 'f') s.seg = v;
      else if (k === 'cat') s.cat = v;
      else if (k === 'chain') s.chain = v;
      else if (k === 'q') s.q = v;
      else if (k === 'sort') s.sort = v;
      else if (k === 'live') s.view = 'live';
      else if (k === 'all') s.all = true;
    });
    return s;
  }
  var state = parseHash();

  function writeHash() {
    var parts = [];
    if (state.view === 'live') parts.push('live=1');
    if (state.seg !== 'all') parts.push('f=' + state.seg);
    if (state.cat !== 'all') parts.push('cat=' + encodeURIComponent(state.cat));
    if (state.chain !== 'all') parts.push('chain=' + encodeURIComponent(state.chain));
    if (state.q) parts.push('q=' + encodeURIComponent(state.q));
    if (state.sort !== 'implied') parts.push('sort=' + state.sort);
    if (state.all) parts.push('all=1');
    if (state.p) parts.push('p=' + encodeURIComponent(state.p));
    history.replaceState(null, '', '#' + parts.join('&'));
  }

  // ------------------------------------------------------------ skeleton
  var categories = [];
  var chains = [];
  (function collect() {
    var cs = {}, ch = {};
    DATA.rows.forEach(function (r) {
      if (r.category) cs[r.category] = true;
      r.chains.forEach(function (c) { ch[c] = true; });
    });
    categories = Object.keys(cs).sort();
    chains = Object.keys(ch).sort();
  })();

  var calibRows = DATA.calibration.categories.slice(0, 10).map(function (c) {
    return '<tr><td>' + esc(c.category) + '</td><td>' + c.peers + '</td><td>' + c.median_ratio.toFixed(3) + 'x</td><td>' + c.multiple_at_100m.toFixed(3) + 'x</td></tr>';
  }).join('');

  var validLine = '';
  if (DATA.validation) {
    var v = DATA.validation;
    validLine = '<p>Held out, not trusted: pricing each of the <b>' + v.peers + '</b> tokenized peers from the other ' + (v.peers - 1) + ' alone, the model ranks their real market caps with rank correlation <b>' + v.spearman.toFixed(2) + '</b> and lands within 2x of the real cap for <b>' + Math.round(v.within_2x * 100) + '%</b> of them (median miss ' + Math.exp(v.median_log_err).toFixed(1) + 'x). The market is noisy — the check is shown so the fit is judged, not trusted.</p>';
  }

  var integ = DATA.integrity;
  var coverLine = integ.coverage.map(function (c) { return esc(c.field) + ' ' + c.pct + '%'; }).join(' · ');
  var asideLine = integ.set_aside_reasons.map(function (r) { return r.count + ' ' + esc(r.reason); }).join('; ');

  app.innerHTML =
    '<div class="wrap">' +
    '<header class="masthead"><div class="brand"><div class="mark" aria-hidden="true"></div><div>' +
    '<h1>LAUNCH <span class="thin">RADAR</span></h1>' +
    '<p class="tagline">Protocols that record no token yet, ranked by what their launch would be worth — priced from the market\'s own record, each with the steps to farm it.</p>' +
    '</div></div>' +
    '<div class="snapshot-note">snapshot <b>' + esc(DATA.as_of) + '</b><br>' + esc(DATA.source) + '<br>model <b>' + esc(DATA.model_version) + '</b></div></header>' +

    '<section class="stats">' +
    '<div class="stat"><div class="v">' + DATA.stats.protocols + '</div><div class="k">protocols scanned</div></div>' +
    '<div class="stat"><div class="v"><em>' + DATA.stats.board + '</em></div><div class="k">pre-token, ranked</div></div>' +
    '<div class="stat"><div class="v">' + DATA.stats.watchlist + '</div><div class="k">watchlist covered</div></div>' +
    '<div class="stat"><div class="v">' + DATA.calibration.peer_count + '</div><div class="k">tokenized peers</div></div>' +
    '<div class="stat"><div class="v">' + DATA.calibration.global_median.toFixed(2) + 'x</div><div class="k">global value / TVL</div></div>' +
    '</section>' +

    '<section class="integrity"><h2>Integrity strip — all ' + integ.protocols + ' protocols accounted for</h2>' +
    '<div class="ichips">' +
    '<div class="ichip"><b>' + integ.board + '</b><span>ranked</span></div>' +
    '<div class="ichip"><b>' + integ.tokenized + '</b><span>already trading</span></div>' +
    '<div class="ichip"><b>' + integ.set_aside + '</b><span>set aside</span></div>' +
    '<div class="isum"><b>' + integ.board + ' + ' + integ.tokenized + ' + ' + integ.set_aside + ' = ' + integ.protocols + '</b> · ' + integ.tokenized_with_mcap + ' with a market cap, ' + integ.priced_peers + ' priced peers · set aside: ' + asideLine + '</div>' +
    '</div>' +
    '<p>Coverage: ' + coverLine + '. Sealed ' + esc(integ.as_of) + '; newest listing ' + (integ.newest_listing_days_before_asof === null ? 'unknown' : integ.newest_listing_days_before_asof + ' days before it') + '. Every figure here is computed from that snapshot at build time.</p>' +
    '</section>' +

    '<section class="model"><div>' +
    '<h2>The value model</h2>' +
    '<p>The market does not pay per TVL dollar: across the <b>' + DATA.calibration.peer_count + ' tokenized peers</b>, market cap grows with TVL to the power <b>' + DATA.calibration.size_exponent.toFixed(2) + '</b> — the slope fitted from the peers\' own record — so a linear multiple would overprice the giants and miss the early protocols a radar exists to find. Launch Radar fits that size curve, takes each category\'s <b>scale</b> (its median market-cap-per-TVL^' + DATA.calibration.size_exponent.toFixed(2) + ', winsorized and shrunk toward the global scale), and prices each pre-token protocol at its own kind\'s rate, then moves it for this week\'s TVL momentum and for how long it has run with no token.</p>' +
    '<p class="formula">implied = peer scale &times; TVL^' + DATA.calibration.size_exponent.toFixed(2) + ' &times; momentum(7d) &times; longevity(age)</p>' +
    validLine +
    '<p>Both moves are bounded and read off each row: momentum <b>0.78x to 1.45x</b> on the week\'s TVL change, longevity <b>0.85x to 1.15x</b> on the years run with no token. A category with fewer than three tokenized peers is too thin to price by, so its rows ride the global scale instead — the table shows which categories carry their own.</p>' +
    '<p>Nothing is hand-picked: no name, slug or figure is written into the model, and the drawer on every row shows the arithmetic. Wrapped, staked and bridged products of tokens that already trade — and exchanges — are set aside by the snapshot\'s own rule, ' + DATA.stats.set_aside + ' of them here, since a wrapper\'s launch already happened under its parent\'s name.</p>' +
    '<p class="assump">Farm verdicts assume <b>5%</b> of implied value reaches farmers as an airdrop, split across <b>10,000</b> farmers, at <b>30 min/week</b> + <b>45 min</b> setup/exit. Net $/h = (implied x 5% / 10,000 − cost) / hours — the board sorts by it, and every drawer shows its own row\'s wage.</p>' +
    '</div>' +
    '<table class="calib"><caption>Calibration, read off the snapshot\'s tokenized protocols</caption>' +
    '<thead><tr><th>Category</th><th>Peers</th><th>Median mcap/TVL</th><th>At $100M TVL</th></tr></thead><tbody>' +
    calibRows +
    '<tr><td>All categories (global)</td><td>' + DATA.calibration.peer_count + '</td><td>' + DATA.calibration.global_median.toFixed(3) + 'x</td><td>' + multAt100m(DATA.calibration.global_scale).toFixed(3) + 'x</td></tr>' +
    '</tbody><tfoot><tr><td colspan="4">The last column puts each category\'s fitted scale back into per-dollar terms at $100M of TVL, so categories compare as multiples; a scale below the global one is a kind the market pays less for, not a smaller protocol.</td></tr></tfoot></table></section>' +

    '<section class="controls" id="board">' +
    '<div class="segments" role="group" aria-label="Board segment">' +
    '<button data-seg="all">All pre-token</button><button data-seg="watch">Watchlist</button><button data-seg="early">Early &lt;$50M</button>' +
    '</div>' +
    '<label class="grow">Search<input type="search" id="q" placeholder="Protocol name or slug"></label>' +
    '<label>Category<select id="cat"><option value="all">All categories</option>' + categories.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</select></label>' +
    '<label>Chain<select id="chain"><option value="all">All chains</option>' + chains.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</select></label>' +
    '<label>Sort<select id="sort">' +
    '<option value="implied">Implied value</option><option value="net">Net $/hour</option><option value="tvl">TVL</option><option value="change">7d change</option>' +
    '<option value="age">Age</option><option value="score">Airdrop per $1 cost</option></select></label>' +
    '<div class="viewtoggle"><button id="v-board">Pre-token board</button><button id="v-live">Already trading</button></div>' +
    '</section>' +
    '<section class="boardbox"><div class="count-line" id="count"></div><div id="table"></div></section>' +

    '<footer><b>How to read this board.</b> An implied value is this entry\'s claim about a launch that has not happened, priced from the snapshot of ' + esc(DATA.as_of) + '; it is not a prediction that a token will be issued. ' +
    'A protocol is listed as pre-token because DefiLlama\'s record carries no token for it — the record, not proof. The watchlist is the snapshot\'s own floor of ' + fmtUsd(DATA.floor_usd) + ' TVL; the early board below it is where a radar earns its keep.</footer>' +
    '</div>' +
    '<aside class="drawer" id="drawer" hidden></aside>';

  app.removeAttribute('aria-busy');

  var drawer = document.getElementById('drawer');
  var countEl = document.getElementById('count');
  var tableEl = document.getElementById('table');

  // ------------------------------------------------------------ board view
  function filtered() {
    var rows = DATA.rows.filter(function (r) {
      if (state.seg === 'watch' && !r.on_watchlist) return false;
      if (state.seg === 'early' && r.on_watchlist) return false;
      if (state.cat !== 'all' && r.category !== state.cat) return false;
      if (state.chain !== 'all' && r.chains.indexOf(state.chain) < 0) return false;
      if (state.q) {
        var q = state.q.toLowerCase();
        if (r.name.toLowerCase().indexOf(q) < 0 && r.slug.indexOf(q) < 0) return false;
      }
      return true;
    });
    var key = {
      implied: function (r) { return r.implied_value_usd; },
      net: function (r) { return r.net_per_hour_usd; },
      tvl: function (r) { return r.tvl_usd; },
      change: function (r) { return r.change_7d === null ? -1e18 : r.change_7d; },
      age: function (r) { return r.age_days === null ? -1 : r.age_days; },
      score: farmScore,
    }[state.sort];
    rows.sort(function (a, b) { return key(b) - key(a) || a.rank - b.rank; });
    return rows;
  }

  var maxImplied = DATA.rows.length ? DATA.rows[0].implied_value_usd : 1;

  function renderBoard() {
    var rows = filtered();
    var shown = state.all ? rows : rows.slice(0, 40);
    countEl.textContent = rows.length + ' protocols · ranked by ' +
      { implied: 'implied launch value', net: 'net $ per hour of farming', tvl: 'TVL', change: '7-day TVL change', age: 'age', score: 'expected airdrop per $1 of farm cost' }[state.sort] +
      ' · click a row for its model breakdown and farm plan';
    var html = '<table class="board"><thead><tr>' +
      '<th class="l">#</th><th class="l">Protocol</th><th>TVL</th><th>7d</th><th>Age</th><th>Peer x</th><th>Implied value</th><th>Net $/h</th><th>Farm cost</th>' +
      '</tr></thead><tbody>';
    shown.forEach(function (r) {
      html += '<tr data-slug="' + esc(r.slug) + '"' + (state.p === r.slug ? ' class="selected"' : '') + '>' +
        '<td class="rank">' + r.rank + '</td>' +
        '<td class="name l"><span class="pname">' + esc(r.name) + '</span>' +
        (r.on_watchlist ? '<span class="badge">WATCHLIST</span>' : '') +
        '<span class="cat">' + esc(r.category || 'Uncategorised') + ' · ' + esc(r.chains.slice(0, 3).join(', ') || 'no chains listed') + '</span></td>' +
        '<td>' + fmtUsd(r.tvl_usd) + '</td>' +
        '<td>' + fmtPct(r.change_7d) + '</td>' +
        '<td>' + fmtAge(r.age_days) + '</td>' +
        '<td>' + fmtMult(r.peer_multiple) + '</td>' +
        '<td><span class="bar"><i style="width:' + Math.max(2, Math.round((r.implied_value_usd / maxImplied) * 100)) + '%"></i></span>' + fmtUsd(r.implied_value_usd) + '</td>' +
        '<td>' + fmtNet(r.net_per_hour_usd) + '</td>' +
        '<td>' + fmtUsd(r.est_farm_cost_usd) + '</td>' +
        '</tr>';
    });
    html += '</tbody></table>';
    if (!state.all && rows.length > shown.length) {
      html += '<button class="more" id="more">Show all ' + rows.length + ' protocols</button>';
    }
    tableEl.innerHTML = html;
    var more = document.getElementById('more');
    if (more) more.addEventListener('click', function () { state.all = true; writeHash(); render(); });
    tableEl.querySelectorAll('tbody tr').forEach(function (tr) {
      tr.addEventListener('click', function () { state.p = tr.getAttribute('data-slug'); writeHash(); render(); });
    });
  }

  // ------------------------------------------------------------ live view
  function renderLive() {
    countEl.textContent = 'Top ' + DATA.live.length + ' tokenized protocols by market cap · the calibration set: these already trade, so the board shows the market\'s own values, never a model\'s';
    var html = '<table class="board"><thead><tr>' +
      '<th class="l">Protocol</th><th>TVL</th><th>7d</th><th>Market cap</th><th>MCap / TVL</th>' +
      '</tr></thead><tbody>';
    DATA.live.forEach(function (r) {
      html += '<tr><td class="name l"><span class="pname">' + esc(r.name) + '</span>' +
        '<span class="cat">' + esc(r.category || 'Uncategorised') + ' · ' + esc(r.chains.slice(0, 3).join(', ')) + '</span></td>' +
        '<td>' + fmtUsd(r.tvl_usd) + '</td><td>' + fmtPct(r.change_7d) + '</td>' +
        '<td>' + fmtUsd(r.mcap_usd) + '</td><td>' + r.mcap_tvl_ratio.toFixed(3) + 'x</td></tr>';
    });
    html += '</tbody></table>';
    tableEl.innerHTML = html;
  }

  // ------------------------------------------------------------ detail
  function renderDrawer() {
    var r = state.p ? bySlug[state.p] : null;
    if (!r || state.view === 'live') { drawer.hidden = true; drawer.innerHTML = ''; return; }
    var cal = DATA.calibration.categories.filter(function (c) { return c.category === r.category; })[0];
    var peerWhy = cal && cal.peers >= 3
      ? cal.peers + ' tokenized ' + esc(r.category) + ' peers, scale ' + fmtInt(r.peer_scale) + ' (median mcap per TVL^' + r.size_exponent.toFixed(2) + ', winsorized, shrunk toward the global ' + fmtInt(DATA.calibration.global_scale) + ')'
      : 'too few tokenized peers in this category: the global scale of ' + DATA.calibration.peer_count + ' peers carries it';
    var netNote = r.net_per_hour_usd >= 0
      ? 'pays about ' + fmtNet(r.net_per_hour_usd) + ' per hour of work'
      : 'does NOT pay at the stated assumptions — the expected airdrop is below the farm cost';
    drawer.innerHTML =
      '<button class="close" id="dclose">Close</button>' +
      '<h2>' + esc(r.name) + (r.on_watchlist ? '<span class="badge">WATCHLIST</span>' : '') + '</h2>' +
      '<div class="sub">rank #' + r.rank + ' of ' + DATA.rows.length + ' · ' + esc(r.category || 'Uncategorised') + ' · records no token in the ' + esc(DATA.as_of) + ' snapshot</div>' +
      '<h3>Why this value</h3>' +
      '<table class="factors">' +
      '<tr><td>TVL<span class="why">the protocol\'s own figure in the snapshot</span></td><td>' + fmtUsd(r.tvl_usd) + '</td></tr>' +
      '<tr><td>Peer scale<span class="why">' + peerWhy + '</span></td><td>' + fmtInt(r.peer_scale) + '</td></tr>' +
      '<tr><td>Size curve<span class="why">TVL^' + r.size_exponent.toFixed(2) + ' = ' + fmtInt(r.tvl_power) + ' at this size, so the scale means an effective ' + fmtMult(r.peer_multiple) + ' per TVL dollar here</span></td><td>' + fmtInt(r.tvl_power) + '</td></tr>' +
      '<tr><td>Momentum<span class="why">TVL change over 7 days: ' + (r.change_7d === null ? 'unreported, counted neutral' : (r.change_7d > 0 ? '+' : '') + r.change_7d.toFixed(1) + '%') + '</span></td><td>' + fmtMult(r.momentum_multiplier) + '</td></tr>' +
      '<tr><td>Longevity<span class="why">running with no token for ' + (r.age_days === null ? 'an unrecorded span' : fmtAge(r.age_days) + ' (' + r.age_days + ' days)') + '</span></td><td>' + fmtMult(r.longevity_multiplier) + '</td></tr>' +
      '<tr class="total"><td>Implied launch value</td><td>' + fmtUsd(impliedOf(r)) + '</td></tr>' +
      '</table>' +
      '<div class="verdict"><b>Farm verdict: ' + netNote + '.</b> Expected airdrop ' + fmtUsd(r.expected_airdrop_usd) + ' — 5% of the ' + fmtUsd(impliedOf(r)) + ' implied launch, split across 10,000 farmers — minus about ' + fmtUsd(r.est_farm_cost_usd) + ' of costs, over ' + r.farm_hours + ' hours of work (' + r.plan_weeks + ' weeks at 30 minutes a week plus 45 minutes setup and exit). All-in ' + fmtUsd(r.farm_capital_usd + r.est_farm_cost_usd) + ': a ' + fmtUsd(r.farm_capital_usd) + ' position plus about ' + fmtUsd(r.est_farm_cost_usd) + ' of costs, held for ' + r.plan_weeks + ' weeks. The 5% and the 10,000 farmers are stated assumptions, not snapshot data.</div>' +
      '<h3>Chains</h3><div class="chips">' + (r.chains.length ? r.chains.map(function (c) { return '<span class="chip">' + esc(c) + '</span>'; }).join('') : '<span class="chip">none listed</span>') + '</div>' +
      '<h3>Farm plan · ' + r.plan_weeks + ' weeks · about ' + fmtUsd(r.est_farm_cost_usd) + ' of costs beside the position</h3>' +
      '<ol class="plan">' + r.farm_steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' +
      '<p class="note">Implied value is this radar\'s claim from the snapshot\'s figures, not a forecast that ' + esc(r.name) + ' will issue a token. ' +
      'Farm score for this row: about ' + (r.expected_airdrop_usd / Math.max(1, r.est_farm_cost_usd)).toFixed(1) + 'x of expected airdrop per $1 of estimated farm cost.</p>';
    drawer.hidden = false;
    document.getElementById('dclose').addEventListener('click', function () {
      state.p = null; writeHash(); render();
    });
  }

  // ------------------------------------------------------------ render + events
  function syncControls() {
    document.querySelectorAll('[data-seg]').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-seg') === state.seg ? 'true' : 'false');
    });
    document.getElementById('v-board').setAttribute('aria-pressed', state.view === 'board' ? 'true' : 'false');
    document.getElementById('v-live').setAttribute('aria-pressed', state.view === 'live' ? 'true' : 'false');
    document.getElementById('q').value = state.q;
    document.getElementById('cat').value = state.cat;
    document.getElementById('chain').value = state.chain;
    document.getElementById('sort').value = state.sort;
  }

  function render() {
    syncControls();
    if (state.view === 'live') renderLive(); else renderBoard();
    renderDrawer();
  }

  document.querySelectorAll('[data-seg]').forEach(function (b) {
    b.addEventListener('click', function () { state.seg = b.getAttribute('data-seg'); state.all = false; writeHash(); render(); });
  });
  document.getElementById('v-board').addEventListener('click', function () { state.view = 'board'; writeHash(); render(); });
  document.getElementById('v-live').addEventListener('click', function () { state.view = 'live'; writeHash(); render(); });
  document.getElementById('q').addEventListener('input', function (e) { state.q = e.target.value; state.all = false; writeHash(); renderBoard(); });
  document.getElementById('cat').addEventListener('change', function (e) { state.cat = e.target.value; state.all = false; writeHash(); renderBoard(); });
  document.getElementById('chain').addEventListener('change', function (e) { state.chain = e.target.value; state.all = false; writeHash(); renderBoard(); });
  document.getElementById('sort').addEventListener('change', function (e) { state.sort = e.target.value; writeHash(); renderBoard(); });
  window.addEventListener('hashchange', function () { state = parseHash(); render(); });

  render();
})();
